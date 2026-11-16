import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { NextUpService } from '../../features/parcours/next-up.service';

/** Écritures qui ne déplacent aucun patient : session, compte, notifications. */
const IGNORED = ['/portal/', '/flow', '/login', '/logout', '/unlock', '/password', '/me/'];

/** Une écriture du personnel a-t-elle pu faire avancer un patient ? (jamais une lecture, jamais le portail, jamais la session) */
export function movesPatients(method: string, url: string): boolean {
  return method !== 'GET' && url.includes('/api/') && !IGNORED.some((part) => url.includes(part));
}

/**
 * « Suivant » sans toucher aux écrans : après toute écriture réussie du personnel, le parcours est relu (une fois, après un court délai).
 * C'est ce qui permet de constater « étape terminée » sans qu'aucun écran d'action ne le signale lui-même.
 */
export const flowRefreshInterceptor: HttpInterceptorFn = (req, next) => {
  if (!movesPatients(req.method, req.url)) return next(req);
  const nextUp = inject(NextUpService);
  return next(req).pipe(tap((event) => {
    if (event instanceof HttpResponse && event.ok) nextUp.touch();
  }));
};
