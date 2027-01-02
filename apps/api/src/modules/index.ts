import type { Router } from 'express';
import type { Contexte } from '../contexte';
import { creerGardes } from '../middlewares/authentification';
import { limitation } from '../middlewares/limitation';
import { creerRouteurAudit } from './audit/audit.routes';
import { creerRouteurAuth } from './auth/auth.routes';
import { CookiesSession } from './auth/cookies';
import { creerRouteurClients } from './clients/clients.routes';
import { creerRouteurCompte } from './compte/compte.routes';
import { creerRouteurComptesMobileMoney } from './comptesMobileMoney/comptesMobileMoney.routes';
import { creerRouteurConfiguration } from './configuration/configuration.routes';
import { creerRouteurGestion } from './configuration/gestion.routes';
import { creerRouteurFavoris, creerRouteurMarches } from './cours/marches.routes';
import { creerRouteurEquipe } from './equipe/equipe.routes';
import { creerRouteurAuthEquipe } from './equipe/equipeAuth.routes';
import { creerRouteurProfil } from './equipe/profil.routes';
import { creerRouteurIdentite, creerRouteurVerifications } from './identite/identite.routes';
import { creerRouteurAjustements, creerRouteurLitiges } from './litiges/litiges.routes';
import { creerRouteurRapprochements } from './rapprochement/rapprochement.routes';
import { creerRouteurFiles, creerRouteurNotifications } from './notifications/notifications.routes';
import { creerRouteurCotations, creerRouteurOperations } from './operations/operations.routes';
import { creerRouteurEnvois, creerRouteurOrdres, creerRouteurRetraits } from './operations/suivi.routes';
import { creerRouteurPortefeuille } from './portefeuille/portefeuille.routes';
import { creerRouteurSupport, creerRouteurTickets } from './support/support.routes';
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
    { prefixe: '/v1/marches', routeur: creerRouteurMarches(contexte) },
    { prefixe: '/v1/favoris', routeur: creerRouteurFavoris(contexte, gardes) },
    { prefixe: '/v1/portefeuille', routeur: creerRouteurPortefeuille(contexte, gardes) },
    { prefixe: '/v1/cotations', routeur: creerRouteurCotations(contexte, gardes) },
    { prefixe: '/v1/operations', routeur: creerRouteurOperations(contexte, gardes, limite) },
    { prefixe: '/v1/ordres', routeur: creerRouteurOrdres(contexte, gardes) },
    { prefixe: '/v1/retraits', routeur: creerRouteurRetraits(contexte, gardes) },
    { prefixe: '/v1/envois', routeur: creerRouteurEnvois(contexte, gardes) },
    { prefixe: '/v1/comptes-mobile-money', routeur: creerRouteurComptesMobileMoney(contexte, gardes, limite) },
    { prefixe: '/v1/auth', routeur: creerRouteurAuth(contexte, cookies, limite) },
    { prefixe: '/v1/compte', routeur: creerRouteurCompte(contexte, gardes, limite) },
    { prefixe: '/v1/notifications', routeur: creerRouteurNotifications(contexte, gardes) },
    { prefixe: '/v1/tickets', routeur: creerRouteurTickets(contexte, gardes) },
    { prefixe: '/v1/support', routeur: creerRouteurSupport(contexte, gardes) },
    { prefixe: '/v1/litiges', routeur: creerRouteurLitiges(contexte, gardes) },
    { prefixe: '/v1/ajustements', routeur: creerRouteurAjustements(contexte, gardes) },
    { prefixe: '/v1/rapprochements', routeur: creerRouteurRapprochements(contexte, gardes) },
    { prefixe: '/v1/files-messages', routeur: creerRouteurFiles(contexte, gardes) },
    { prefixe: '/v1/identite', routeur: creerRouteurIdentite(contexte, gardes) },
    { prefixe: '/v1/verifications-identite', routeur: creerRouteurVerifications(contexte, gardes) },
    { prefixe: '/v1/clients', routeur: creerRouteurClients(contexte, gardes) },
    { prefixe: '/v1/equipe/auth', routeur: creerRouteurAuthEquipe(contexte, cookies, limite) },
    { prefixe: '/v1/equipe/moi', routeur: creerRouteurProfil(contexte, gardes, limite) },
    { prefixe: '/v1/equipe', routeur: creerRouteurEquipe(contexte, gardes) },
    { prefixe: '/v1/audit', routeur: creerRouteurAudit(contexte, gardes) },
  ];
}
