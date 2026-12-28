import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createTransport } from 'nodemailer';
import type { Env } from '../../config/env';
import { EnvoiMessage, ModeleMessage } from '../../db/models';
import type { Journal } from '../../lib/journal';
import { masquerEmail } from '../../lib/masquage';

export interface Email {
  destinataire: string;
  objet: string;
  texte: string;
}

export type Transporteur = (email: Email) => Promise<{ idExterne?: string }>;

const DELAI_SMTP_MS = 10_000;

export function creerTransporteur(env: Env): Transporteur {
  if (!env.SMTP_HOTE) return ecrireDansUnFichier;
  const smtp = createTransport({
    host: env.SMTP_HOTE,
    port: env.SMTP_PORT,
    // 465 : TLS dès la connexion. Autres ports : STARTTLS exigé.
    secure: env.SMTP_PORT === 465,
    requireTLS: true,
    auth: { user: env.SMTP_UTILISATEUR, pass: env.SMTP_MOT_DE_PASSE },
    connectionTimeout: DELAI_SMTP_MS,
    socketTimeout: DELAI_SMTP_MS,
  });
  return async ({ destinataire, objet, texte }) => {
    const { messageId } = await smtp.sendMail({
      from: env.SMTP_EXPEDITEUR,
      to: destinataire,
      subject: objet,
      text: texte,
    });
    return { idExterne: messageId };
  };
}

/** Développement seulement : validerEnv exige un serveur SMTP en production. */
const ecrireDansUnFichier: Transporteur = async ({ destinataire, objet, texte }) => {
  const dossier = resolve(__dirname, '../../../tmp/courriels');
  await mkdir(dossier, { recursive: true });
  const nom = `${new Date().toISOString().replaceAll(':', '-')}-${randomUUID().slice(0, 8)}.txt`;
  await writeFile(join(dossier, nom), `À : ${destinataire}\nObjet : ${objet}\n\n${texte}\n`);
  return {};
};

const remplir = (texte: string, variables: Record<string, string>) =>
  texte.replace(/\{\{(\w+)\}\}/g, (_, nom: string) => {
    const valeur = variables[nom];
    if (valeur === undefined) throw new Error(`Variable de message absente : ${nom}`);
    return valeur;
  });

export interface Envoi {
  modele:
    | 'codeVerification'
    | 'reinitialisationMotDePasse'
    | 'motDePasseModifie'
    | 'invitationEquipe'
    | 'identiteValidee'
    | 'identiteRefusee'
    | 'identiteDocumentDemande'
    | 'codeRetrait'
    | 'codeNumeroMobileMoney'
    | 'achatTermine'
    | 'venteTerminee'
    | 'envoiRecu'
    | 'retraitEnvoye'
    | 'operationRejetee'
    | 'precisionDemandee';
  destinataire: string;
  langue: string;
  variables: Record<string, string>;
  idUtilisateur?: string;
  idMembre?: string;
}

interface TexteEmail {
  code: string;
  idModeleMessage: string;
  objet: string;
  contenu: string;
}

export class Messagerie {
  constructor(
    private readonly transporter: Transporteur,
    private readonly journal: Journal,
  ) {}

  /** Envoie un email et en garde le suivi, sans son contenu. Un échec est tracé, jamais levé. */
  async envoyer({ modele: code, destinataire, langue, variables, ...proprietaire }: Envoi): Promise<boolean> {
    const modeles = await ModeleMessage.findAll({
      where: { code, canal: 'email', estActif: true, langue: [langue, 'fr'] },
    });
    const modele = modeles.find((candidat) => candidat.langue === langue) ?? modeles[0];
    if (!modele) throw new Error(`Modèle de message absent : ${code}`);

    const { idModeleMessage, objet, contenu } = modele;
    return this.expedier({ code, idModeleMessage, objet: objet ?? '', contenu }, destinataire, variables, proprietaire);
  }

  /** Envoie un texte déjà choisi. Le message d'essai d'un modèle passe aussi par ici. */
  async expedier(
    { code, idModeleMessage, objet, contenu }: TexteEmail,
    destinataire: string,
    variables: Record<string, string>,
    proprietaire: { idUtilisateur?: string; idMembre?: string },
  ): Promise<boolean> {
    const suivi = await EnvoiMessage.create({
      idModeleMessage,
      canal: 'email',
      destinationMasquee: masquerEmail(destinataire),
      nombreTentatives: 1,
      ...proprietaire,
    });
    try {
      const { idExterne } = await this.transporter({
        destinataire,
        objet: remplir(objet, variables),
        texte: remplir(contenu, variables),
      });
      await suivi.update({ statut: 'envoye', dateEnvoi: new Date(), idExterne: idExterne ?? null });
      return true;
    } catch (erreur) {
      // Le message d'un serveur SMTP peut citer l'adresse : seul le code est gardé.
      const motif = erreur instanceof Error && 'code' in erreur ? String(erreur.code) : 'erreur';
      this.journal.error({ modele: code, motif }, "échec de l'envoi d'un email");
      await suivi.update({ statut: 'echoue', derniereErreur: motif });
      return false;
    }
  }
}
