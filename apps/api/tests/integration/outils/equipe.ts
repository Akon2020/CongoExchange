import { setTimeout as attendre } from 'node:timers/promises';
import { MembreEquipe } from '../../../src/db/models';
import { schemaConnexionEquipe, schemaInvitationEnvoyee } from '../../../src/modules/equipe/equipe.schema';
import { codeTotp, conforme, lireCorps, lireJetonLien, navigateur, type Api } from './base';

export const MOT_DE_PASSE = 'Bukavu-2026!';
export const ADMIN = 'admin@exemple.test';

type Site = ReturnType<typeof navigateur>;

export interface Membre {
  site: Site;
  idMembre: string;
  secret: string;
  codesSecours: string[];
}

const DUREE_PAS_MS = 30_000;
const MARGE_MS = 2_000;

/** Le code de l'intervalle précédent est périmé dès que l'intervalle change : on ne le lit pas juste avant. */
async function eviterChangementDePas(): Promise<void> {
  const reste = DUREE_PAS_MS - (Date.now() % DUREE_PAS_MS);
  if (reste < MARGE_MS) await attendre(reste);
}

/** Lie une application d'authentification et ouvre la session. */
export async function activer(site: Site, email: string, corps: unknown): Promise<Membre> {
  const etape = conforme(schemaConnexionEquipe, corps);
  if (etape.etape !== 'activationTotp') throw new Error(`Étape inattendue : ${etape.etape}`);
  const { secret, jetonActivation } = etape.preparation;
  await eviterChangementDePas();
  const body = await lireCorps(site('post', '/v1/equipe/auth/totp/activation', {
    jetonEtape: etape.jetonEtape,
    jetonActivation,
    code: codeTotp(secret, -1),
  }).expect(200));
  const fin = conforme(schemaConnexionEquipe, body);
  if (fin.etape !== 'terminee') throw new Error(`Étape inattendue : ${fin.etape}`);
  const { idMembre } = await MembreEquipe.findOne({ where: { email }, rejectOnEmpty: true });
  return { site, idMembre, secret, codesSecours: fin.codesSecours ?? [] };
}

/** Crée le premier Super administrateur, qui peut ensuite inviter des membres connectés. */
export async function creerEquipe(api: Api) {
  const rejoindre = async (email: string, jeton: string): Promise<Membre> => {
    const site = navigateur(api.app, 'backoffice');
    const corps = { jeton, motDePasse: MOT_DE_PASSE };
    const body = await lireCorps(site('post', '/v1/equipe/auth/invitation/acceptation', corps).expect(200));
    return activer(site, email, body);
  };
  const lien = await api.contexte.invitations.inviterPremierSuperAdmin(ADMIN, 'Jonas Kabila');
  const admin = await rejoindre(ADMIN, lien.split('#jeton=')[1] ?? '');
  const inviter = async (email: string, codeRole: string, nomComplet = 'Didier Bisimwa'): Promise<Membre> => {
    const corps = { email, nomComplet, codeRole };
    const body = await lireCorps(admin.site('post', '/v1/equipe/invitations', corps).expect(201));
    expect(conforme(schemaInvitationEnvoyee, body).emailEnvoye).toBe(true);
    return rejoindre(email, lireJetonLien(await api.dernierEmail(email)));
  };
  return { admin, inviter };
}

export type Equipe = Awaited<ReturnType<typeof creerEquipe>>;
