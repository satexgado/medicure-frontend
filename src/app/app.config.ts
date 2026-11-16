import { ApplicationConfig, isDevMode, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideServiceWorker } from '@angular/service-worker';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';

import { routes } from './app.routes';
import { sessionInterceptor } from './core/interceptors/session.interceptor';
import { flowRefreshInterceptor } from './core/interceptors/flow-refresh.interceptor';
import { initGridLabels } from './shared/ui/dg-grid/grid-labels';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Libellés de colonne des « tableaux » en grille, pour leur repli en cartes sous 768 px.
    provideAppInitializer(() => initGridLabels()),
    // Les paramètres de route (`:code`) arrivent directement en `input()` des composants.
    provideRouter(routes, withComponentInputBinding()),
    // Le cookie XSRF-TOKEN de Sanctum est relayé automatiquement (même origine via le proxy).
    provideHttpClient(withInterceptors([sessionInterceptor, flowRefreshInterceptor])),
    // Application installable (PWA) : coque et ressources statiques en cache pour un démarrage sans réseau. Les réponses de l'API ne sont JAMAIS mises en cache
    // (aucun dossier patient ne reste sur un appareil partagé). Actif seulement dans le build de production.
    provideServiceWorker('/ngsw-worker.js', { enabled: !isDevMode(), registrationStrategy: 'registerWhenStable:30000', scope: '/' }),
  ],
};
