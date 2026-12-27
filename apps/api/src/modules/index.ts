import type { Router } from 'express';
import { creerRouteurSante } from './sante/sante.routes';

export interface Dependances {
  /** Rejette si la base de données ne répond pas. */
  verifierBase: () => Promise<void>;
}

export interface ModuleApi {
  prefixe: string;
  routeur: Router;
}

export function creerModules({ verifierBase }: Dependances): ModuleApi[] {
  return [{ prefixe: '/health', routeur: creerRouteurSante(verifierBase) }];
}
