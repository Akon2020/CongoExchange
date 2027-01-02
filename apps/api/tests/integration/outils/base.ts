import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Sequelize, type QueryInterface } from 'sequelize';
import request from 'supertest';
import { creerApp } from '../../../src/app';
import { chargerEnv } from '../../../src/config/env';
import { creerContexte, type Remplacements } from '../../../src/contexte';
import { creerJournal } from '../../../src/lib/journal';
import { calculerTotp, pasTotp } from '../../../src/lib/totp';
import type { z } from '../../../src/lib/zod';
import type { Email } from '../../../src/modules/notifications/messagerie';

interface Migration {
  up: (queryInterface: QueryInterface) => Promise<void>;
}

/** Crée une base propre au fichier de test, avec les migrations et les données de référence. */
export async function preparerApi(suffixe: string, remplacements: Remplacements = {}) {
  const env = chargerEnv();
  if (!env.BD_NOM.includes('test')) {
    throw new Error('BD_NOM doit contenir « test » : ces tests suppriment et recréent des bases.');
  }
  const base = `${env.BD_NOM}_${suffixe}`;
  const admin = new Sequelize('', env.BD_UTILISATEUR, env.BD_MOT_DE_PASSE, {
    dialect: 'mysql',
    host: env.BD_HOTE,
    port: env.BD_PORT,
    logging: false,
    dialectOptions: { multipleStatements: true },
    pool: { max: 1 },
  });
  await admin.query(
    `DROP DATABASE IF EXISTS \`${base}\`;
     CREATE DATABASE \`${base}\` DEFAULT CHARACTER SET utf8mb4 DEFAULT COLLATE utf8mb4_unicode_ci;
     USE \`${base}\`;`,
  );
  for (const dossier of ['migrations', 'seeders']) {
    const chemin = join(__dirname, '../../../src/db', dossier);
    for (const nom of readdirSync(chemin).filter((fichier) => fichier.endsWith('.ts')).sort()) {
      const { up } = (await import(join(chemin, nom))) as Migration;
      await up(admin.getQueryInterface());
    }
  }

  const emails: Email[] = [];
  /** Erreur rendue par le serveur de courrier, tant qu'elle est posée. */
  const courrier: { panne?: Error } = {};
  const contexte = creerContexte(
    { ...env, BD_NOM: base, LIMITE_AUTHENTIFICATION_PAR_MINUTE: 10_000, LIMITE_REQUETES_PAR_MINUTE: 10_000 },
    creerJournal({ NIVEAU_JOURNAL: 'silent' }),
    {
      ...remplacements,
      transporteur: (email) => {
        if (courrier.panne) return Promise.reject(courrier.panne);
        emails.push(email);
        return Promise.resolve({ idExterne: 'essai' });
      },
    },
  );
  return {
    app: creerApp(contexte),
    contexte,
    emails,
    courrier,
    /** Dernier email reçu, une fois les envois en arrière-plan terminés. */
    dernierEmail: async (destinataire: string) => {
      await contexte.taches.attendre();
      const recu = emails.filter((email) => email.destinataire === destinataire).at(-1);
      if (!recu) throw new Error(`Aucun email pour ${destinataire}`);
      return recu;
    },
    fermer: async () => {
      await contexte.fermer();
      await admin.query(`DROP DATABASE IF EXISTS \`${base}\``);
      await admin.close();
    },
  };
}

export type Api = Awaited<ReturnType<typeof preparerApi>>;

export const lireCode = ({ texte }: Email) => /\b\d{6}\b/.exec(texte)?.[0] ?? '';
export const lireJetonLien = ({ texte }: Email) => /#jeton=([\w-]+)/.exec(texte)?.[1] ?? '';
export const codeTotp = (secret: string, ecart = 0) => calculerTotp(secret, pasTotp(new Date()) + ecart);

/** Vérifie une réponse contre le contrat : types exacts et aucun champ non documenté. */
export function conforme<T extends z.ZodType>(schema: T, corps: unknown): z.output<T> {
  const lu = schema.parse(corps);
  expect(lu).toEqual(corps);
  return lu;
}

export const lireCorps = async (requete: request.Test): Promise<unknown> => (await requete).body;

export const codeErreur = (reponse: request.Response) =>
  (reponse.body as { erreur?: { code: string } }).erreur?.code;

type Methode = 'get' | 'post' | 'put' | 'patch' | 'delete';

/** Navigateur : garde ses cookies et annonce sa plateforme, comme le site. */
export function navigateur(app: Api['app'], plateforme: 'web' | 'backoffice' = 'web') {
  const agent = request.agent(app);
  return (methode: Methode, chemin: string, corps?: object) => {
    const requete = agent[methode](chemin)
      .set('X-Platform', plateforme)
      .set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36');
    return corps ? requete.send(corps) : requete;
  };
}
