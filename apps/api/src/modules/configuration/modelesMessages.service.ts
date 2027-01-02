import type { Sequelize } from 'sequelize';
import { MembreEquipe, ModeleMessage } from '../../db/models';
import { ErreurMetier, refuserChamp } from '../../lib/erreurs';
import type { InfosRequete } from '../../lib/requete';
import type { ServiceAudit } from '../audit/audit.service';
import type { Messagerie } from '../notifications/messagerie';
import { variablesDe } from './demandes.schema';

export interface TexteModele {
  objet: string | null;
  contenu: string;
}

/** Valeurs fictives de l'aperçu et du message d'essai. */
const EXEMPLES: Record<string, string> = {
  appareil: 'Chrome · Windows',
  adresse: 'TJRabPrwbZy45sbavfcjinPJC18kjpRTv8',
  code: '482916',
  crypto: 'USDT',
  expediteur: 'Marie K.',
  heures: '48',
  invitant: 'Jonas Kabila',
  lien: 'https://congo-exchange.com/exemple',
  litige: 'L-0231',
  message: 'Votre second paiement vous est rendu.',
  minutes: '10',
  montant: '50,00',
  motif: 'photo illisible',
  numero: '+243970000412',
  prenom: 'Roland',
  reference: 'CE-48213',
  role: 'Agent de validation',
  sujet: 'Achat en vérification',
  ticket: 'T-1042',
  txid: '3b1f8a6e92c4',
  unite: 'USD',
};

/** Sans elles, le message ne sert plus à rien et bloque la connexion. */
const INDISPENSABLES = ['code', 'lien'];

export class ServiceModelesMessages {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly messagerie: Messagerie,
    private readonly audit: ServiceAudit,
  ) {}

  async lister() {
    const modeles = await ModeleMessage.findAll({ order: [['idModeleMessage', 'ASC']] });
    return modeles.map((modele) => this.presenter(modele));
  }

  /** Modification simple : appliquée aussitôt et tracée. */
  async modifier(id: string, texte: TexteModele, idMembre: string, infos: InfosRequete) {
    const modele = await this.sequelize.transaction(async (transaction) => {
      const ligne = await ModeleMessage.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
      if (!ligne) throw this.introuvable();
      this.verifier(ligne, texte);
      const avant = { code: ligne.code, objet: ligne.objet, contenu: ligne.contenu };
      await ligne.update({ ...texte, idMembreModificateur: idMembre }, { transaction });
      await this.audit.enregistrer(
        {
          acteur: { type: 'membre', id: idMembre },
          action: 'configuration.modeleModifie',
          entite: 'modelesMessages',
          idEntite: id,
          avant,
          apres: { code: ligne.code, ...texte },
          infos,
        },
        transaction,
      );
      return ligne;
    });
    return this.presenter(modele);
  }

  /** Envoie le texte en cours d'écriture, avec des valeurs fictives, à l'adresse du membre connecté. */
  async essayer(id: string, texte: TexteModele, idMembre: string): Promise<boolean> {
    const modele = await ModeleMessage.findByPk(id);
    if (!modele) throw this.introuvable();
    if (modele.canal !== 'email') {
      throw new ErreurMetier(409, 'CANAL_INDISPONIBLE', "Seuls les emails peuvent être essayés pour l'instant.");
    }
    this.verifier(modele, texte);
    const { email } = await MembreEquipe.findByPk(idMembre, { rejectOnEmpty: true });
    const { code, idModeleMessage } = modele;
    const objet = texte.objet ?? '';
    return this.messagerie.expedier(
      { code, idModeleMessage, objet, contenu: texte.contenu },
      email,
      EXEMPLES,
      { idMembre },
    );
  }

  private verifier(modele: ModeleMessage, { objet, contenu }: TexteModele): void {
    const autorisees = this.variables(modele);
    const inconnue = variablesDe(`${objet ?? ''} ${contenu}`).find((nom) => !autorisees.includes(nom));
    if (inconnue !== undefined) throw refuserChamp('contenu', `Variable inconnue : {{${inconnue}}}`);
    const presentes = variablesDe(contenu);
    const manquante = INDISPENSABLES.find((nom) => autorisees.includes(nom) && !presentes.includes(nom));
    if (manquante) throw refuserChamp('contenu', `Le message doit contenir {{${manquante}}}`);
    if (modele.canal === 'sms' ? objet !== null : !objet) {
      throw refuserChamp('objet', modele.canal === 'sms' ? "Un SMS n'a pas d'objet" : "L'objet est obligatoire");
    }
  }

  private variables({ variables }: ModeleMessage): string[] {
    return Array.isArray(variables) ? variables.map(String) : [];
  }

  private presenter(modele: ModeleMessage) {
    const { idModeleMessage, code, canal, langue, objet, contenu, dateModification } = modele;
    return {
      idModeleMessage,
      code,
      canal,
      langue,
      objet,
      contenu,
      variables: this.variables(modele).map((nom) => ({ nom, exemple: EXEMPLES[nom] ?? '' })),
      dateModification,
    };
  }

  private introuvable() {
    return new ErreurMetier(404, 'RESSOURCE_INTROUVABLE', 'Ce modèle est introuvable.');
  }
}
