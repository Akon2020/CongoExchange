import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createTransport } from 'nodemailer';
import { fn, Op } from 'sequelize';
import type { Env } from '../../config/env';
import { Appareil, EnvoiMessage, ModeleMessage } from '../../db/models';
import type { Coffre } from '../../lib/chiffrement';
import type { Journal } from '../../lib/journal';
import { masquerEmail } from '../../lib/masquage';
import { z } from '../../lib/zod';
import type { CodeEvenement } from './evenements';

const schemaMessage = z.object({
  /** Adresse email, ou jeton d'un téléphone. */
  destinataire: z.string(),
  objet: z.string(),
  texte: z.string(),
  /** Lu par l'application mobile quand la notification est touchée. */
  donnees: z.record(z.string(), z.string()).optional(),
});
export type Message = z.output<typeof schemaMessage>;
export type Email = Message;

export type Transporteur = (message: Message) => Promise<{ idExterne?: string }>;
export type Canal = 'email' | 'push';

/** Refus qu'un nouvel essai ne changera pas. */
export class RefusDefinitif extends Error {
  override name = 'RefusDefinitif';
  constructor(readonly code: string) {
    super(code);
  }
}
/** L'application a été désinstallée, ou son jeton remplacé. */
export const APPAREIL_INCONNU = 'DeviceNotRegistered';

const DELAI_SMTP_MS = 10_000;
const MINUTE_MS = 60_000;
/** Attente après chaque échec. Au-delà, le message est abandonné. */
const ATTENTES_MINUTES = [1, 5, 30, 120];
/** Un message resté en file plus longtemps vient d'un processus arrêté pendant l'envoi. */
const ABANDON_ENVOI_MINUTES = 5;
/** Un message qui porte un code ou un lien se redemande : arrivé trop tard, il ne servirait plus. */
const LIMITES_MINUTES: Record<string, number> = {
  codeVerification: 3,
  codeRetrait: 3,
  codeNumeroMobileMoney: 3,
  reinitialisationMotDePasse: 3,
  invitationEquipe: 180,
};
/** Un message abandonné peut être relancé par l'équipe pendant ce délai, puis son texte est effacé. */
const CONSERVATION_ABANDONS_MS = 7 * 24 * 60 * MINUTE_MS;
const TAILLE_LOT = 50;
/** La tâche passe chaque minute : elle rend la main avant la suivante. */
const DUREE_RELANCE_MS = 50_000;
const USAGE = 'messages';

const dansMinutes = (minutes: number) => new Date(Date.now() + minutes * MINUTE_MS);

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

export const remplir = (texte: string, variables: Record<string, string>) =>
  texte.replace(/\{\{(\w+)\}\}/g, (_, nom: string) => {
    const valeur = variables[nom];
    if (valeur === undefined) throw new Error(`Variable de message absente : ${nom}`);
    return valeur;
  });

export interface Envoi {
  modele:
    | CodeEvenement
    | 'codeVerification'
    | 'codeRetrait'
    | 'codeNumeroMobileMoney'
    | 'reinitialisationMotDePasse'
    | 'invitationEquipe';
  destinataire: string;
  langue: string;
  variables: Record<string, string>;
  idUtilisateur?: string;
  idMembre?: string;
}

interface Modele {
  code: string;
  idModeleMessage: string;
  objet: string;
  contenu: string;
}

interface Proprietaire {
  idUtilisateur?: string;
  idMembre?: string;
}

interface Expedition extends Proprietaire {
  canal: Canal;
  modele: { code: string; idModeleMessage: string };
  message: Message;
  destinationMasquee: string;
}

/** Envoie les emails et les notifications des téléphones, garde leur suivi et relance les échecs. */
export class Messagerie {
  constructor(
    private readonly transporteurs: { email: Transporteur; push?: Transporteur },
    private readonly coffre: Coffre,
    private readonly journal: Journal,
  ) {}

  /** Sans fournisseur réglé, rien n'est envoyé aux téléphones. */
  get envoieAuxTelephones(): boolean {
    return this.transporteurs.push !== undefined;
  }

  /** Texte actif d'un événement, dans la langue demandée ou à défaut en français. */
  async choisir(code: string, canal: ModeleMessage['canal'], langue: string): Promise<Modele> {
    const modeles = await ModeleMessage.findAll({ where: { code, canal, estActif: true, langue: [langue, 'fr'] } });
    const modele = modeles.find((candidat) => candidat.langue === langue) ?? modeles[0];
    if (!modele) throw new Error(`Modèle de message absent : ${code}`);
    const { idModeleMessage, objet, contenu } = modele;
    return { code, idModeleMessage, objet: objet ?? '', contenu };
  }

  /** Envoie un email. Un échec est tracé et relancé, jamais levé : `false` si le premier essai a échoué. */
  async envoyer({ modele: code, destinataire, langue, variables, ...proprietaire }: Envoi): Promise<boolean> {
    return this.expedier(await this.choisir(code, 'email', langue), destinataire, variables, proprietaire);
  }

  /** Envoie un texte déjà choisi. Le message d'essai d'un modèle passe aussi par ici. */
  expedier(
    modele: Modele,
    destinataire: string,
    variables: Record<string, string>,
    proprietaire: Proprietaire,
  ): Promise<boolean> {
    return this.poster({
      canal: 'email',
      modele,
      message: {
        destinataire,
        objet: remplir(modele.objet, variables),
        texte: remplir(modele.contenu, variables),
      },
      destinationMasquee: masquerEmail(destinataire),
      ...proprietaire,
    });
  }

  /** Met le message en file, puis l'envoie aussitôt. */
  async poster({ canal, modele, message, destinationMasquee, idUtilisateur, idMembre }: Expedition): Promise<boolean> {
    const limite = LIMITES_MINUTES[modele.code];
    const suivi = await EnvoiMessage.create({
      idModeleMessage: modele.idModeleMessage,
      canal,
      destinationMasquee,
      contenuChiffre: this.coffre.chiffrer(USAGE, JSON.stringify(message)),
      dateProchainEssai: dansMinutes(ABANDON_ENVOI_MINUTES),
      dateLimite: limite === undefined ? null : dansMinutes(limite),
      idUtilisateur,
      idMembre,
    });
    return this.tenter(suivi, message);
  }

  /** Tâche planifiée : reprend les messages en échec dont le prochain essai est arrivé. */
  async relancer(): Promise<void> {
    const fin = Date.now() + DUREE_RELANCE_MS;
    let lot: EnvoiMessage[];
    do {
      lot = await EnvoiMessage.findAll({
        where: { statut: ['enFile', 'echoue'], dateProchainEssai: { [Op.lte]: new Date() } },
        order: [['dateProchainEssai', 'ASC']],
        limit: TAILLE_LOT,
      });
      for (const suivi of lot) {
        if (Date.now() >= fin) return;
        const { contenuChiffre, dateLimite } = suivi;
        if (!contenuChiffre || (dateLimite && dateLimite.getTime() <= Date.now())) await this.abandonner(suivi);
        else await this.tenter(suivi, this.lire(contenuChiffre));
      }
    } while (lot.length === TAILLE_LOT);
    await EnvoiMessage.update(
      { contenuChiffre: null },
      {
        where: {
          statut: 'abandonne',
          contenuChiffre: { [Op.ne]: null },
          dateModification: { [Op.lt]: new Date(Date.now() - CONSERVATION_ABANDONS_MS) },
        },
      },
    );
  }

  /** État des files, pour l'équipe. Les abandons comptés sont ceux qui peuvent encore être relancés. */
  async compterFiles() {
    const lignes = (await EnvoiMessage.findAll({
      attributes: ['canal', 'statut', [fn('COUNT', '*'), 'nombre']],
      where: {
        [Op.or]: [{ statut: ['enFile', 'echoue'] }, { statut: 'abandonne', contenuChiffre: { [Op.ne]: null } }],
      },
      group: ['canal', 'statut'],
      raw: true,
    })) as unknown as { canal: string; statut: string; nombre: string | number }[];
    const compter = (canal: Canal, statut: string) =>
      Number(lignes.find((ligne) => ligne.canal === canal && ligne.statut === statut)?.nombre ?? 0);
    return (['email', 'push'] as const).map((canal) => ({
      canal,
      enAttente: compter(canal, 'enFile'),
      echecs: compter(canal, 'echoue'),
      abandonnes: compter(canal, 'abandonne'),
    }));
  }

  /** Remet les échecs en tête de file : la tâche planifiée les envoie dans la minute. */
  async relancerEchecs(canal: Canal): Promise<number> {
    const [nombre] = await EnvoiMessage.update(
      { statut: 'echoue', nombreTentatives: 0, dateProchainEssai: new Date() },
      { where: { canal, statut: ['echoue', 'abandonne'], contenuChiffre: { [Op.ne]: null } } },
    );
    return nombre;
  }

  private lire(contenu: Buffer): Message {
    return schemaMessage.parse(JSON.parse(this.coffre.dechiffrer(USAGE, contenu)));
  }

  private async tenter(suivi: EnvoiMessage, message: Message): Promise<boolean> {
    const nombreTentatives = suivi.nombreTentatives + 1;
    try {
      const transporter = suivi.canal === 'push' ? this.transporteurs.push : this.transporteurs.email;
      if (!transporter) throw new RefusDefinitif('CANAL_ETEINT');
      const { idExterne } = await transporter(message);
      await suivi.update({
        statut: 'envoye',
        dateEnvoi: new Date(),
        idExterne: idExterne ?? null,
        nombreTentatives,
        contenuChiffre: null,
        dateProchainEssai: null,
      });
      return true;
    } catch (erreur) {
      // Le message d'un serveur SMTP peut citer l'adresse : seul le code est gardé.
      const motif = erreur instanceof Error && 'code' in erreur ? String(erreur.code) : 'erreur';
      this.journal.error(
        { idEnvoiMessage: suivi.idEnvoiMessage, canal: suivi.canal, motif },
        "échec de l'envoi d'un message",
      );
      await suivi.update({ nombreTentatives, derniereErreur: motif.slice(0, 255) });
      if (motif === APPAREIL_INCONNU) {
        await Appareil.update({ jetonPush: null }, { where: { jetonPush: message.destinataire } });
      }
      const attente = ATTENTES_MINUTES[nombreTentatives - 1];
      const prochain = attente === undefined ? null : dansMinutes(attente);
      const estTropTard = prochain && suivi.dateLimite && prochain > suivi.dateLimite;
      if (!prochain || estTropTard || estDefinitif(erreur)) await this.abandonner(suivi, estDefinitif(erreur));
      else await suivi.update({ statut: 'echoue', dateProchainEssai: prochain });
      return false;
    }
  }

  /** Le texte est gardé tant que le message peut être relancé, sauf un code ou un refus définitif. */
  private async abandonner(suivi: EnvoiMessage, estRefuse = false): Promise<void> {
    await suivi.update({
      statut: 'abandonne',
      dateProchainEssai: null,
      ...(estRefuse || suivi.dateLimite ? { contenuChiffre: null } : {}),
    });
  }
}

/** Adresse refusée par le serveur de courrier (5xx), ou téléphone inconnu. */
function estDefinitif(erreur: unknown): boolean {
  if (erreur instanceof RefusDefinitif) return true;
  const { code, responseCode } = erreur as { code?: unknown; responseCode?: unknown };
  return code === 'EENVELOPE' && typeof responseCode === 'number' && responseCode >= 500;
}
