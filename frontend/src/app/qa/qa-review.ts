import { afterNextRender, DestroyRef, inject, Injectable, signal } from '@angular/core';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationSkipped,
  NavigationStart,
  Router,
} from '@angular/router';
import type { QaConfig, QaPage } from './vendor/qa/index.mjs';
import { environment } from '../../environments/environment';

const TEST_ORIGIN = 'https://test.despensalista.lynxpardelle.com';

/** This optional layer never receives application state, user IDs or form values. */
@Injectable({ providedIn: 'root' })
export class QaReview {
  private readonly url = signal<string | null>(null);
  readonly report = this.url.asReadonly();

  constructor() {
    const router = inject(Router);
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      if (!environment.production || window.location.origin !== TEST_ORIGIN || window.self !== window.top) return;

      let generation = 0;
      let dispose: (() => void) | undefined;
      const clear = () => {
        generation++;
        dispose?.();
        dispose = undefined;
        this.url.set(null);
      };
      const eligible = () =>
        router.navigated &&
        window.location.search === '?qa=send' &&
        !window.location.hash &&
        router.url === window.location.pathname + '?qa=send';
      const refresh = async () => {
        clear();
        if (!eligible()) return;
        const current = generation;
        try {
          const [sdk, { default: pages }] = await Promise.all([
            import('./vendor/qa/index.mjs'),
            import('./pages.json'),
          ]);
          if (current !== generation || !eligible()) return;
          const config: QaConfig = {
            enabled: true,
            project: 'despensalista',
            origin: TEST_ORIGIN,
            portal: 'https://qa-test.zooberiahsystems.com',
            pages: pages as readonly QaPage[],
          };
          const url = sdk.reportUrl(config, window.location, window.innerWidth);
          if (!url) return;
          dispose = sdk.mountQa(config);
          this.url.set(url);
        } catch {
          // Preserve the original support flow if the optional chunks cannot load.
          if (current === generation) clear();
        }
      };
      const subscription = router.events.subscribe((event) => {
        if (event instanceof NavigationStart) clear();
        if (
          event instanceof NavigationEnd ||
          event instanceof NavigationCancel ||
          event instanceof NavigationError ||
          event instanceof NavigationSkipped
        ) void refresh();
      });
      const restore = (event: PageTransitionEvent) => {
        if (event.persisted) void refresh();
      };
      window.addEventListener('pagehide', clear);
      window.addEventListener('pageshow', restore);
      destroy.onDestroy(() => {
        subscription.unsubscribe();
        window.removeEventListener('pagehide', clear);
        window.removeEventListener('pageshow', restore);
        clear();
      });
      void refresh();
    });
  }
}
