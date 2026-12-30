// ZooBeriah QA v1. All labels and aliases belong to the host's static catalog.
// No app credentials, dynamic route parameters, DOM content, or network discovery.
const alias = (value) => typeof value === 'string' && /^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(value);
const host = (value) =>
  typeof value === 'string' && /^https:\/\/(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/.test(value);
function screen(config, location) {
  if (
    config?.enabled !== true ||
    !location ||
    location.origin !== config.origin ||
    !host(config.origin) ||
    !host(config.portal) ||
    config.origin === config.portal ||
    typeof config.project !== 'string' ||
    !/^[a-z][a-z0-9-]{0,49}$/.test(config.project) ||
    !Array.isArray(config.pages) ||
    location.hash
  )
    return;
  const qa = new URLSearchParams(location.search).getAll('qa');
  if (qa.length !== 1 || qa[0] !== 'send') return;
  const pages = config.pages.filter((p) => p?.path === location.pathname);
  const page = pages[0];
  if (
    pages.length !== 1 ||
    !alias(page.id) ||
    page.id === 'intake' ||
    !/^(?:\/|(?:\/[a-z][a-z0-9-]*)+)$/.test(page.path) ||
    /(?:^|[\/-])(?:login|logout|mfa|otp|2fa|token|verificar|verify|signin|sign-in|sign-up|iniciar-sesion|register|captcha|usuarios?|auth|admin|cuenta|account|password|contrasena|checkout|pagos?|payment|perfil|profile|oauth|signin|signup|registro|recuperar|sesion|private|privado|billing|acceso|callback|reset|dashboard|carrito)(?=$|[\/-])|[0-9]{8}|[0-9a-f]{24}/i.test(
      page.path,
    ) ||
    !Array.isArray(page.controls) ||
    page.controls.length > 20 ||
    typeof page.title !== 'string' ||
    config.pages.filter((p) => p?.id === page.id).length !== 1
  )
    return;
  const seen = new Set(['page']);
  for (const c of page.controls) {
    if (
      !alias(c?.id) ||
      seen.has(c.id) ||
      typeof c.label !== 'string' ||
      !['button', 'text', 'link', 'interaction-scope'].includes(c.type)
    )
      return;
    seen.add(c.id);
  }
  return page;
}

export function reportUrl(config, location, width, target = 'page') {
  const page = screen(config, location);
  if (
    !page ||
    !Number.isInteger(width) ||
    width < 200 ||
    width > 10000 ||
    (target !== 'page' && !page.controls.some((c) => c.id === target))
  )
    return null;
  const url = new URL('/report', config.portal);
  url.search = new URLSearchParams({
    project: config.project,
    page: page.id,
    target,
    width: String(width),
  }).toString();
  return url.href;
}

function point(element, x, y) {
  const root = document.documentElement;
  const box = element?.getBoundingClientRect() ?? {
    left: -window.scrollX,
    top: -window.scrollY,
    width: root.scrollWidth,
    height: root.scrollHeight,
  };
  const w = Math.round(box.width),
    h = Math.round(box.height);
  if (w < 1 || h < 1 || w > 10000 || h > 200000) return;
  const ratio = (value) => Math.min(10000, Math.max(0, Math.round(value * 10000)));
  return {
    pinX: ratio((x - box.left) / box.width),
    pinY: ratio((y - box.top) / box.height),
    pinWidth: w,
    pinHeight: h,
  };
}

const css = `
:host {all:initial;color:#133635;font:16px/1.4 system-ui,sans-serif}
* {box-sizing:border-box}
button,a,select{font:inherit;min-height:44px;padding:10px 14px;border:1px solid #b6ccc8;border-radius:12px;background:white;color:#114943;cursor:pointer}
button,a{font-weight:650;text-align:center;text-decoration:none}
:focus-visible{outline:3px solid #cf6910;outline-offset:3px}
.primary{background:#005c50;color:white;border-color:#005c50}
#launch,#cancel{position:fixed;bottom:calc(16px + env(safe-area-inset-bottom));right:16px;z-index:2147483647;box-shadow:0 3px 15px #00292344;max-width:calc(100vw - 32px)}
dialog {width:min(390px,94vw);max-height:92dvh;padding:22px;border:0;border-radius:18px;color:#143a3a;overflow:auto;box-shadow:0 10px 40px #0a303754}
dialog::backdrop{background:#092b3159}
div{display:grid;gap:12px}
h2,p{margin:0;overflow-wrap:anywhere}
h2{font-size:22px}
small{font-size:14px;color:#365c5a}
select{width:100%}
#shield{position:fixed;inset:0;cursor:crosshair;touch-action:pan-x pan-y pinch-zoom;z-index:2147483646;box-shadow:inset 0 0 0 4px #006157}
#dot{position:fixed;pointer-events:none;z-index:2147483646;width:20px;height:20px;transform:translate(-50%,-50%);border:3px solid white;border-radius:50%;background:#ba480e;box-shadow:0 0 0 2px #502516}
[hidden]{display:none}
`;

export function mountQa(config) {
  const noop = () => {};
  if (
    typeof window === 'undefined' ||
    !document.body ||
    window.self !== window.top ||
    document.querySelector('[data-zoo-qa-launcher]')
  )
    return noop;
  const page = screen(config, window.location);
  if (!page || !reportUrl(config, window.location, window.innerWidth)) return noop;
  const host = document.createElement('div');
  host.setAttribute('data-zoo-qa-launcher', '');
  const root = host.attachShadow({ mode: 'open' });
  function add(tag, parent, text) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (tag === 'button') el.type = 'button';
    parent.append(el);
    return el;
  }
  add('style', root, css);
  const launch = add('button', root, 'Solicitar cambio');
  launch.id = 'launch';
  launch.className = 'primary';
  const dialog = add('dialog', root);
  dialog.setAttribute('aria-labelledby', 'heading');
  const body = add('div', dialog);
  add('h2', body, 'Solicitar cambio').id = 'heading';
  add('p', body, page.title);
  const pick = add('button', body, 'Señalar en la página');
  const label = add('label', body, 'Elemento');
  label.htmlFor = 'element';
  const select = add('select', body);
  select.id = 'element';
  for (const c of [{ id: 'page', label: 'Toda la página' }, ...page.controls])
    select.append(new Option(c.label, c.id));
  const help = add('small', body);
  const go = add('a', body, 'Abrir reporte');
  go.className = 'primary';
  go.target = '_blank';
  go.rel = 'noopener noreferrer';
  go.referrerPolicy = 'no-referrer';
  const close = add('button', body, 'Cerrar');
  const shield = add('div', root);
  shield.id = 'shield';
  const dot = add('span', root);
  dot.id = 'dot';
  const cancel = add('button', root, 'Toca el punto que quieres cambiar · Cancelar');
  cancel.id = 'cancel';
  cancel.className = 'primary';
  const events = new AbortController();
  const { signal } = events;
  let pin;
  function dispose() {
    events.abort();
    dialog.close();
    host.remove();
  }
  function current() {
    if (screen(config, window.location) === page) return true;
    dispose();
    return false;
  }
  function update() {
    const href = reportUrl(config, window.location, window.innerWidth, select.value);
    if (!current() || !href) {
      go.removeAttribute('href');
      return false;
    }
    const dest = new URL(href);
    if (pin) for (const [key, value] of Object.entries(pin)) dest.searchParams.set(key, String(value));
    go.href = dest.href;
    help.textContent = pin
      ? 'Punto marcado. Confirma el elemento y describe el cambio en el portal.'
      : 'El portal se abrirá en otra pestaña. Los datos del formulario se quedan aquí.';
    go.textContent = pin ? 'Confirmar y abrir reporte' : 'Abrir reporte';
    return true;
  }
  function idle() {
    shield.hidden = cancel.hidden = dot.hidden = true;
    launch.hidden = false;
    pin = undefined;
    go.removeAttribute('href');
  }
  function show() {
    if (!current()) return;
    shield.hidden = cancel.hidden = true;
    launch.hidden = true;
    if (update()) dialog.showModal();
    else idle();
  }
  launch.onclick = () => {
    select.value = 'page';
    show();
  };
  close.onclick = () => dialog.close();
  dialog.onclose = () => {
    if (shield.hidden && !dialog.open) {
      idle();
      launch.focus();
    }
  };
  pick.onclick = () => {
    if (!current()) return;
    pin = undefined;
    dot.hidden = true;
    go.removeAttribute('href');
    shield.hidden = cancel.hidden = false;
    dialog.close();
    cancel.focus({ preventScroll: true });
  };
  select.onchange = () => {
    pin = undefined;
    dot.hidden = true;
    update();
  };
  go.onclick = (e) => {
    if (!update()) e.preventDefault();
  };
  shield.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!current()) return;
    const elements = document.elementsFromPoint(e.clientX, e.clientY);
    const hit = elements.find(
      (el) => el !== host && page.controls.some((c) => c.id === el.getAttribute('data-qa-target')),
    );
    select.value = hit?.getAttribute('data-qa-target') ?? 'page';
    pin = point(hit, e.clientX, e.clientY);
    dot.hidden = !pin;
    dot.style.left = e.clientX + 'px';
    dot.style.top = e.clientY + 'px';
    show();
  };
  cancel.onclick = show;
  window.addEventListener(
    'keydown',
    (e) => {
      if (!shield.hidden && (e.key === 'Escape' || e.key === 'Tab')) {
        e.preventDefault();
        show();
      }
    },
    { signal, capture: true },
  );
  for (const name of ['pagehide', 'popstate', 'hashchange'])
    window.addEventListener(name, dispose, { signal });
  idle();
  document.body.append(host);
  return dispose;
}
