import type { Router } from 'express';
import type { Contexte } from '../contexte';
import { creerGardes } from '../middlewares/authentification';
import { limitation } from '../middlewares/limitation';
import { creerRouteurAudit } from './audit/audit.routes';
import { creerRouteurAuth } from './auth/auth.routes';
import { CookiesSession } from './auth/cookies';
import { creerRouteurCompte } from './compte/compte.routes';
import { creerRouteurConfiguration } from './configuration/configuration.routes';
import { creerRouteurGestion } from './configuration/gestion.routes';
import { creerRouteurEquipe } from './equipe/equipe.routes';
import { creerRouteurAuthEquipe } from './equipe/equipeAuth.routes';
import { creerRouteurProfil } from './equipe/profil.routes';
import { creerRouteurSante } from './sante/sante.routes';

export interface ModuleApi {
  prefixe: string;
  routeur: Router;
}

export function creerModules(contexte: Contexte): ModuleApi[] {
  const { env, verifierBase } = contexte;
  const gardes = creerGardes(contexte);
  const cookies = new CookiesSession(env);
  // Un seul compteur pour toutes les routes qui vérifient ou envoient un secret.
  const limite = limitation(env.LIMITE_AUTHENTIFICATION_PAR_MINUTE);
  return [
    { prefixe: '/health', routeur: creerRouteurSante(verifierBase) },
    { prefixe: '/v1', routeur: creerRouteurConfiguration(contexte) },
    { prefixe: '/v1/configuration', routeur: creerRouteurGestion(contexte, gardes, limite) },
    { prefixe: '/v1/auth', routeur: creerRouteurAuth(contexte, cookies, limite) },
    { prefixe: '/v1/compte', routeur: creerRouteurCompte(contexte, gardes, limite) },
    { prefixe: '/v1/equipe/auth', routeur: creerRouteurAuthEquipe(contexte, cookies, limite) },
    { prefixe: '/v1/equipe/moi', routeur: creerRouteurProfil(contexte, gardes, limite) },
    { prefixe: '/v1/equipe', routeur: creerRouteurEquipe(contexte, gardes) },
    { prefixe: '/v1/audit', routeur: creerRouteurAudit(contexte, gardes) },
  ];
}
