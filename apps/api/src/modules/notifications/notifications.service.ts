import { Op } from 'sequelize';
import {
  Appareil,
  CATEGORIES_NOTIFICATION,
  Notification,
  Operation,
  PreferenceNotification,
  Session,
  Utilisateur,
  type CategorieNotification,
} from '../../db/models';
import { ErreurMetier, refuserChamp } from '../../lib/erreurs';
import type { TachesDeFond } from '../../lib/tachesDeFond';
import { EVENEMENTS, type CodeEvenement } from './evenements';
import { remplir, type Messagerie } from './messagerie';
import type { FiltresNotifications, ModificationPreference } from './notifications.schema';

interface Choix {
  parApplication: boolean;
  parEmail: boolean;
  parSms: boolean;
}

/** Réglages d'un client qui n'a rien choisi, d'après les maquettes. */
const PAR_DEFAUT: Record<CategorieNotification, Choix> = {
  operations: { parApplication: true, parEmail: true, parSms: false },
  securite: { parApplication: true, parEmail: true, parSms: false },
  parrainage: { parApplication: true, parEmail: false, parSms: false },
  annonces: { parApplication: false, parEmail: false, parSms: false },
};

/** Canaux qu'un client ne peut pas couper, pour sa sécurité. */
const OBLIGATOIRES: Record<CategorieNotification, (keyof Choix)[]> = {
  operations: ['parApplication'],
  securite: ['parApplication', 'parEmail'],
  parrainage: [],
  annonces: [],
};

const TITRE_MAXIMUM = 120;
const CONTENU_MAXIMUM = 500;

interface Annonce {
  variables?: Record<string, string>;
  operation?: Pick<Operation, 'idOperation' | 'reference'>;
  /** Demande d'assistance à ouvrir, à la place d'une opération. */
  ticket?: string;
}

/** Prévient les clients selon leurs préférences, et tient leur centre de notifications. */
export class ServiceNotifications {
  constructor(
    private readonly messagerie: Messagerie,
    private readonly taches: TachesDeFond,
  ) {}

  /** Prévient un client sans retarder la réponse. `variables` peut dépendre de sa langue. */
  annoncer(
    code: CodeEvenement,
    idUtilisateur: string,
    {
      variables,
      operation,
      ticket,
    }: Omit<Annonce, 'variables'> & { variables?: (client: Utilisateur) => Record<string, string> } = {},
  ): void {
    this.taches.lancer(code, async () => {
      const client = await Utilisateur.findByPk(idUtilisateur, { rejectOnEmpty: true });
      await this.prevenir(code, client, { variables: variables?.(client), operation, ticket });
    });
  }

  async prevenir(
    code: CodeEvenement,
    client: Utilisateur,
    { variables = {}, operation, ticket }: Annonce,
  ): Promise<void> {
    const { idUtilisateur, prenom, langue, email } = client;
    const { categorie, email: aUnEmail } = EVENEMENTS[code];
    const cible: Record<string, string> = operation ? { reference: operation.reference } : ticket ? { ticket } : {};
    const valeurs = { ...variables, prenom, ...cible };
    const choix = await this.lireChoix(idUtilisateur, categorie);
    if (choix.parApplication) {
      const { idModeleMessage, objet, contenu } = await this.messagerie.choisir(code, 'application', langue);
      const titre = remplir(objet, valeurs).slice(0, TITRE_MAXIMUM);
      const texte = remplir(contenu, valeurs).slice(0, CONTENU_MAXIMUM);
      await Notification.create({
        idUtilisateur,
        categorie,
        code,
        titre,
        contenu: texte,
        idOperation: operation?.idOperation,
        lien: ticket,
      });
      for (const { nom, jetonPush } of await this.trouverTelephones(idUtilisateur)) {
        await this.messagerie.poster({
          canal: 'push',
          modele: { code, idModeleMessage },
          message: {
            destinataire: jetonPush ?? '',
            objet: titre,
            texte,
            donnees: { code, ...cible },
          },
          destinationMasquee: nom,
          idUtilisateur,
        });
      }
    }
    if (aUnEmail && choix.parEmail) {
      await this.messagerie.envoyer({ modele: code, destinataire: email, langue, idUtilisateur, variables: valeurs });
    }
  }

  async lister(idUtilisateur: string, { categorie, nonLues, curseur, limite }: FiltresNotifications) {
    const [lignes, total] = await Promise.all([
      Notification.findAll({
        where: {
          idUtilisateur,
          ...(categorie ? { categorie } : {}),
          ...(nonLues ? { dateLecture: null } : {}),
          ...(curseur ? { idNotification: { [Op.lt]: curseur } } : {}),
        },
        order: [['idNotification', 'DESC']],
        limit: limite + 1,
      }),
      this.compterNonLues(idUtilisateur),
    ]);
    const page = lignes.slice(0, limite);
    const operations = await Operation.findAll({
      attributes: ['idOperation', 'reference'],
      where: { idOperation: page.map(({ idOperation }) => idOperation).filter((id) => id !== null) },
    });
    const references = new Map(operations.map(({ idOperation, reference }) => [idOperation, reference]));
    return {
      donnees: page.map((notification) => ({
        idNotification: notification.idNotification,
        code: notification.code,
        categorie: notification.categorie,
        titre: notification.titre,
        contenu: notification.contenu,
        reference: (notification.idOperation && references.get(notification.idOperation)) ?? null,
        ticket: notification.lien,
        estLue: notification.dateLecture !== null,
        dateCreation: notification.dateCreation,
      })),
      nonLues: total,
      curseurSuivant: lignes.length > limite ? (page.at(-1)?.idNotification ?? null) : null,
    };
  }

  compterNonLues(idUtilisateur: string): Promise<number> {
    return Notification.count({ where: { idUtilisateur, dateLecture: null } });
  }

  /** Marque comme lues celles qui sont citées, ou toutes. */
  async marquerLues(idUtilisateur: string, idNotifications?: string[]): Promise<number> {
    await Notification.update(
      { dateLecture: new Date() },
      { where: { idUtilisateur, dateLecture: null, ...(idNotifications ? { idNotification: idNotifications } : {}) } },
    );
    return this.compterNonLues(idUtilisateur);
  }

  async lirePreferences(idUtilisateur: string) {
    const choisies = await PreferenceNotification.findAll({ where: { idUtilisateur } });
    return {
      // Aucun fournisseur de SMS n'est branché.
      canaux: { application: true, email: true, sms: false },
      donnees: CATEGORIES_NOTIFICATION.map((categorie) => ({
        categorie,
        ...appliquer(
          categorie,
          choisies.find((choix) => choix.categorie === categorie),
        ),
        obligatoires: OBLIGATOIRES[categorie],
      })),
    };
  }

  async modifierPreference(idUtilisateur: string, { categorie, ...changements }: ModificationPreference) {
    for (const canal of OBLIGATOIRES[categorie]) {
      if (changements[canal] === false) throw refuserChamp(canal, 'Ce canal reste actif pour votre sécurité');
    }
    if (changements.parSms) throw refuserChamp('parSms', 'Les SMS ne sont pas encore disponibles');
    const actuels = await this.lireChoix(idUtilisateur, categorie);
    await PreferenceNotification.upsert({ ...actuels, ...changements, idUtilisateur, categorie });
    return this.lirePreferences(idUtilisateur);
  }

  /** Relie le téléphone de la session à ses notifications. Un jeton ne sert qu'à un compte à la fois. */
  async relierTelephone(idSession: string, jetonPush: string | null): Promise<void> {
    const session = await Session.findByPk(idSession, { rejectOnEmpty: true });
    const appareil = session.idAppareil ? await Appareil.findByPk(session.idAppareil) : null;
    if (!appareil || appareil.plateforme === 'web') {
      throw new ErreurMetier(409, 'APPAREIL_INCOMPATIBLE', "Seule l'application mobile reçoit ces notifications.");
    }
    if (jetonPush) {
      const autres = { jetonPush, idAppareil: { [Op.ne]: appareil.idAppareil } };
      await Appareil.update({ jetonPush: null }, { where: autres });
    }
    await appareil.update({ jetonPush });
  }

  private async lireChoix(idUtilisateur: string, categorie: CategorieNotification): Promise<Choix> {
    return appliquer(categorie, await PreferenceNotification.findOne({ where: { idUtilisateur, categorie } }));
  }

  /** Téléphones dont la session est ouverte : une déconnexion arrête aussi les notifications. */
  private async trouverTelephones(idUtilisateur: string): Promise<Appareil[]> {
    if (!this.messagerie.envoieAuxTelephones) return [];
    const sessions = await Session.findAll({
      attributes: ['idAppareil'],
      where: { idUtilisateur, dateRevocation: null, dateExpiration: { [Op.gt]: new Date() } },
    });
    const ouverts = sessions.map(({ idAppareil }) => idAppareil).filter((id) => id !== null);
    return Appareil.findAll({ where: { idAppareil: ouverts, jetonPush: { [Op.ne]: null } } });
  }
}

function appliquer(categorie: CategorieNotification, choisi?: Choix | null): Choix {
  const { parApplication, parEmail, parSms } = choisi ?? PAR_DEFAUT[categorie];
  const choix = { parApplication, parEmail, parSms };
  for (const canal of OBLIGATOIRES[categorie]) choix[canal] = true;
  return choix;
}
