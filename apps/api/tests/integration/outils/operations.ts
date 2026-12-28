import { randomUUID } from 'node:crypto';
import type request from 'supertest';
import { AdresseReserve, CompteMarchand, CompteMobileMoney, CoursCrypto, Cryptomonnaie } from '../../../src/db/models';
import type { z } from '../../../src/lib/zod';
import { schemaCotation } from '../../../src/modules/operations/cotations.schema';
import { schemaOperation } from '../../../src/modules/operations/operations.schema';
import { conforme, type Api } from './base';
import type { Client } from './client';

export type Operation = z.output<typeof schemaOperation>;

export const USDT = '1';
export const BTC = '2';
export const AIRTEL_RDC = '1';
export const RESERVE = 'TMuA6YqfCeX8EhbfYEg5y7S4DqzSJireY9';
export const ADRESSE_EXTERNE = 'TJRabPrwbZy45sbavfcjinPJC18kjpRTv8';
export const TXID = 'a'.repeat(64);
export const NUMERO = '+243970000412';

/** Cours, compte marchand et adresse de réserve : le minimum pour ouvrir les opérations. */
export async function ouvrirOperations(api: Api, cours: Record<string, string> = { USDT: '1', BTC: '40000' }) {
  for (const [symbole, prixUsd] of Object.entries(cours)) {
    const { idCrypto } = await Cryptomonnaie.findOne({ where: { symbole }, rejectOnEmpty: true });
    await CoursCrypto.create({ idCrypto, prixUsd, dateCours: new Date() });
  }
  api.contexte.marches.invalider();
  await CompteMarchand.create({ idOperateurPays: AIRTEL_RDC, numero: '+243990000210', nomTitulaire: 'Fold Company SARL' });
  await AdresseReserve.create({ idCryptoReseau: '1', adresse: RESERVE, libelle: 'Réserve' });
}

export const ajouterCompte = async ({ idUtilisateur }: Client, numero = NUMERO) =>
  (
    await CompteMobileMoney.create({
      idUtilisateur,
      idOperateurPays: AIRTEL_RDC,
      numero,
      nomTitulaire: 'Roland Rugenge',
      estParDefaut: true,
    })
  ).idCompteMobileMoney;

export const crediter = (api: Api, { idUtilisateur }: Client, idCrypto: string, montant: string) =>
  api.contexte.sequelize.transaction((transaction) =>
    api.contexte.registre.enregistrer(
      {
        libelle: 'Essai',
        lignes: [
          { compte: { type: 'reserveCrypto', idCrypto }, sens: 'debit', montant },
          { compte: { type: 'clientDisponible', idUtilisateur, idCrypto }, sens: 'credit', montant },
        ],
      },
      transaction,
    ),
  );

/** Demande une cotation, comme l'écran de confirmation. */
export async function coter({ site }: Client, requete: Record<string, string>) {
  const reponse = await site('get', `/v1/cotations?${new URLSearchParams(requete).toString()}`).expect(200);
  return conforme(schemaCotation, reponse.body);
}

/** Envoie une création avec sa clé d'idempotence, sans contrôler la réponse. */
export const demander = ({ site }: Client, chemin: string, corps: object, cle: string = randomUUID()): request.Test =>
  site('post', `/v1/operations/${chemin}`, corps).set('Idempotency-Key', cle);

/** Crée une opération et vérifie qu'elle respecte le contrat. */
export async function creer(client: Client, chemin: string, corps: object, cle?: string): Promise<Operation> {
  const reponse = await demander(client, chemin, corps, cle);
  if (reponse.status !== 201) throw new Error(`${chemin} : ${reponse.status} ${JSON.stringify(reponse.body)}`);
  return conforme(schemaOperation, reponse.body);
}

export const attendu = (montantTotal: string, montantRecu: string) => ({ montantTotal, montantRecu });

export const soldes = async (api: Api, { idUtilisateur }: Client) =>
  Object.fromEntries(
    (await api.contexte.registre.lireSoldesClient(idUtilisateur)).map(({ symbole, disponible, enAttente }) => [
      symbole,
      [disponible, enAttente],
    ]),
  );

export const registreSain = { comptesEnEcart: [], comptesNegatifs: [], transactionsDesequilibrees: [] };
