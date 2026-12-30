// Offline acceptance. Every request is intercepted, including host and portal lookalikes.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { chromium, webkit } from '@playwright/test';

const origin = 'https://test.despensalista.lynxpardelle.com';
const portal = 'https://qa-test.zooberiahsystems.com';
const pages = JSON.parse(readFileSync('src/app/qa/pages.json', 'utf8'));
const root = resolve('dist/frontend/browser');
const assertBuilt = (dir) => assert.ok(existsSync(resolve(dir, 'index.html')), 'Build the app before exercising QA.');
assertBuilt(root);

async function serve(route, dir) {
  const request = route.request();
  const url = new URL(request.url());
  if (![origin, 'https://another.example.test'].includes(url.origin)) return route.abort();
  if (url.pathname.startsWith('/api/')) {
    if (url.pathname === '/api/auth/me') {
      return route.fulfill({ json: {
        id: 'synthetic', username: 'synthetic', status: 'active', email: 'test@example.test',
        createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-02T00:00:00Z',
      } });
    }
    return route.fulfill({ status: 404, json: {} });
  }
  const path = request.isNavigationRequest() ? 'index.html' : url.pathname.slice(1);
  const file = resolve(dir, path);
  if (!file.startsWith(dir + sep) || !existsSync(file) || !statSync(file).isFile()) {
    return route.fulfill({ status: 404, body: '' });
  }
  return route.fulfill({ path: file });
}

async function exercise(width) {
  const mobile = width < 600;
  const viewport = { width, height: 860 };
  const options = { serviceWorkers: 'block', hasTouch: mobile, isMobile: mobile };
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const browser = await engine.launch(engine === chromium ? { channel: 'chrome' } : {});
  const page = await browser.newPage({ ...options, viewport });
  try {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.name));
    page.setDefaultTimeout(15000);
    let dir = root;
    await page.route('**/*', (route) => serve(route, dir));
    const launcher = page.locator('[data-zoo-qa-launcher]');
    const shadow = (selector) => launcher.locator(selector);
    const open = async (href) => {
      await page.goto(href, { waitUntil: 'load' });
      await page.locator('app-root [data-qa-target="hero"]').waitFor();
    };
    await open(origin + '/');
    await page.locator('app-root .app-report-link').waitFor();
    assert.equal(await page.locator('.app-report-link').getAttribute('href'), '/feedback?source=website');
    for (const href of [origin + '/', origin + '/?qa=send&qa=send', origin + '/?qa=send#more',
      origin + '/?qa=send&extra=private', 'https://another.example.test/?qa=send']) {
      await open(href);
      assert.equal(await launcher.count(), 0);
    }
    for (const entry of pages) {
      await page.goto(origin + entry.path + '?qa=send', { waitUntil: 'load' });
      await shadow('#launch').waitFor();
      assert.equal(await launcher.count(), 1);
      const first = entry.controls[0].id;
      const target = page.locator('[data-qa-target="' + first + '"]');
      await target.waitFor();
      await target.scrollIntoViewIfNeeded();
      await shadow('#launch').click();
      for (const control of entry.controls) {
        const el = page.locator('[data-qa-target="' + control.id + '"]');
        assert.equal(await el.count(), 1, entry.id + ' / ' + control.id);
        await shadow('#element').selectOption(control.id);
        const url = new URL(await shadow('dialog a').getAttribute('href'));
        assert.equal(url.origin, portal);
        assert.equal(url.pathname, '/report');
        assert.deepEqual(Object.fromEntries(url.searchParams), {
          project: 'despensalista', page: entry.id, target: control.id, width: String(width),
        });
      }
      await shadow('dialog button').filter({ hasText: 'Señalar' }).click();
      await target.evaluate((el) => el.scrollIntoView({ behavior: 'instant', block: 'center' }));
      await target.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const box = await target.boundingBox();
      const x = Math.round(box.x + box.width / 2);
      const y = Math.round(box.y + box.height / 2);
      if (mobile) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
      await shadow('dialog a').waitFor();
      const link = new URL(await shadow('dialog a').getAttribute('href'));
      assert.equal(link.searchParams.get('target'), first);
      assert.ok(link.searchParams.has('pinX') && link.searchParams.has('pinY'));
      assert.equal(await shadow('dialog a').getAttribute('referrerpolicy'), 'no-referrer');
      await shadow('dialog button').filter({ hasText: 'Cerrar' }).click();
      assert.equal(await page.locator('.app-report-link').count(), 0);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    }
    await page.locator('[data-qa-target="profile"]').click();
    await page.waitForURL(origin + '/profile');
    assert.equal(await launcher.count(), 0);
    await page.locator('.app-report-link').waitFor();
    assert.equal(await page.locator('.app-report-link').getAttribute('href'), '/feedback?source=profile');
    assert.deepEqual(errors, []);
    console.log(engine.name(), width, 'QA portal checks passed');
  } finally {
    await browser.close();
  }
}

for (const width of [1440, 390]) await exercise(width);
