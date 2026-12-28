import { Utilisateur } from '../../../src/db/models';
import { lireCode, navigateur, type Api } from './base';

/** Inscrit un client de RDC et ouvre sa session. */
export async function creerClient(api: Api, email: string) {
  const site = navigateur(api.app);
  const inscription = await site('post', '/v1/auth/inscription', {
    prenom: 'Roland',
    nom: 'Rugenge',
    email,
    motDePasse: 'Kivu2026',
    pays: 'cd',
    telephone: '0812 345 678',
    accepteConditions: true,
  }).expect(201);
  const { jetonEtape } = inscription.body as { jetonEtape: string };
  const code = lireCode(await api.dernierEmail(email));
  await site('post', '/v1/auth/inscription/verification', { jetonEtape, code }).expect(200);
  const { idUtilisateur } = await Utilisateur.findOne({ where: { email }, rejectOnEmpty: true });
  return { site, idUtilisateur };
}
export type Client = Awaited<ReturnType<typeof creerClient>>;
