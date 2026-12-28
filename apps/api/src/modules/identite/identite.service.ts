import { Op, type Sequelize } from 'sequelize';
import {
  DocumentVerification,
  Fichier,
  Pays,
  Utilisateur,
  VerificationIdentite,
  type CategorieFichier,
  type Face,
} from '../../db/models';
import { ErreurMetier } from '../../lib/erreurs';
import { reconnaitreImage } from '../../lib/images';
import type { InfosRequete } from '../../lib/requete';
import type { ServiceAudit } from '../audit/audit.service';
import type { ServiceFichiers } from '../fichiers/fichiers.service';
import { etatIdentite } from './etatIdentite';
import { EXIGENCES, type DemandeIdentite } from './identite.schema';

const DUREE_PROVISOIRE_MS = 24 * 3_600_000;
/** De quoi reprendre chaque photo une fois sans remplir le stockage. */
const IMAGES_PROVISOIRES = 6;

const CATEGORIES: Record<Face, CategorieFichier> = {
  recto: 'pieceIdentite',
  verso: 'pieceIdentite',
  selfie: 'selfie',
  justificatif: 'justificatifDomicile',
};

/** Vérification d'identité, côté client : images, demande et suivi. */
export class ServiceIdentite {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly fichiers: ServiceFichiers,
    private readonly audit: ServiceAudit,
  ) {}

  async lire(idUtilisateur: string) {
    const { niveauVerification } = await Utilisateur.findByPk(idUtilisateur, { rejectOnEmpty: true });
    const demande = await derniereDemande(idUtilisateur);
    return {
      niveau: niveauVerification,
      etat: etatIdentite(niveauVerification, demande?.statut),
      demande: demande && presenterDemande(demande),
    };
  }

  /** Garde une image en attendant la demande. Sans demande, elle est effacée. */
  async envoyerImage(idUtilisateur: string, face: Face, contenu: unknown) {
    const typeMime = Buffer.isBuffer(contenu) ? reconnaitreImage(contenu) : null;
    if (!Buffer.isBuffer(contenu) || !typeMime) {
      throw new ErreurMetier(422, 'FORMAT_IMAGE_REFUSE', 'Envoyez une photo au format JPG ou PNG.');
    }
    const dateSuppressionPrevue = new Date(Date.now() + DUREE_PROVISOIRE_MS);
    const { idFichier, tailleOctets } = await this.fichiers.enregistrer({
      categorie: CATEGORIES[face],
      contenu,
      typeMime,
      idUtilisateur,
      dateSuppressionPrevue,
    });
    await this.fichiers.limiterProvisoires(idUtilisateur, IMAGES_PROVISOIRES);
    return { idFichier, face, typeMime, tailleOctets, dateSuppressionPrevue };
  }

  async demander(idUtilisateur: string, demande: DemandeIdentite, infos: InfosRequete) {
    const { typeDocument, codePays, dateNaissance, fichiers } = demande;
    const { niveau, faces } = EXIGENCES[typeDocument];
    await this.sequelize.transaction(async (transaction) => {
      // Le client est verrouillé : deux envois simultanés ne créent qu'une demande.
      const client = await Utilisateur.findByPk(idUtilisateur, {
        transaction,
        lock: transaction.LOCK.UPDATE,
        rejectOnEmpty: true,
      });
      const enCours = await VerificationIdentite.count({
        where: { idUtilisateur, statut: ['enAttente', 'enCours'] },
        transaction,
      });
      if (enCours > 0) {
        throw new ErreurMetier(409, 'VERIFICATION_EN_COURS', 'Vos documents sont déjà en cours de vérification.');
      }
      if (client.niveauVerification >= niveau) {
        throw new ErreurMetier(409, 'IDENTITE_DEJA_VERIFIEE', 'Votre identité est déjà vérifiée à ce niveau.');
      }
      if (client.niveauVerification < niveau - 1) {
        throw new ErreurMetier(409, 'IDENTITE_NON_VERIFIEE', "Vérifiez d'abord votre identité.");
      }
      const pays = await Pays.findOne({ where: { codeIso2: codePays }, transaction });
      if (!pays) throw refuserChamp('codePays', "Ce pays n'est pas pris en charge");

      const images = faces.map((face) => ({ face, idFichier: fichiers[face] ?? '' }));
      const ids = images.map(({ idFichier }) => idFichier);
      const trouves = await Fichier.findAll({
        where: { idFichier: ids, idUtilisateur, dateSuppressionPrevue: { [Op.gt]: new Date() } },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      const categories = new Map(trouves.map(({ idFichier, categorie }) => [idFichier, categorie]));
      const absente = images.find(
        ({ face, idFichier }, rang) =>
          categories.get(idFichier) !== CATEGORIES[face] || ids.indexOf(idFichier) !== rang,
      );
      if (absente) throw refuserChamp(`fichiers.${absente.face}`, 'Image introuvable ou expirée, renvoyez-la');

      const { idVerificationIdentite } = await VerificationIdentite.create(
        {
          idUtilisateur,
          niveauDemande: niveau,
          typeDocument,
          idPaysDocument: pays.idPays,
          nomDeclare: `${client.prenom} ${client.nom}`.slice(0, 160),
          dateNaissance: dateNaissance ?? null,
          dateSoumission: new Date(),
        },
        { transaction },
      );
      await DocumentVerification.bulkCreate(
        images.map((image) => ({ ...image, idVerificationIdentite })),
        { transaction },
      );
      await this.fichiers.conserver(ids, transaction);
      await this.audit.enregistrer(
        {
          acteur: { type: 'client', id: idUtilisateur },
          action: 'identite.demandee',
          entite: 'verificationsIdentite',
          idEntite: idVerificationIdentite,
          apres: { typeDocument, niveauDemande: niveau },
          infos,
        },
        transaction,
      );
    });
    return this.lire(idUtilisateur);
  }
}

const refuserChamp = (champ: string, message: string) =>
  new ErreurMetier(422, 'VALIDATION_ECHOUEE', 'Certaines informations sont invalides.', {
    details: { champs: { [champ]: [message] } },
  });

const derniereDemande = (idUtilisateur: string) =>
  VerificationIdentite.findOne({ where: { idUtilisateur }, order: [['idVerificationIdentite', 'DESC']] });

export const presenterDemande = (d: VerificationIdentite) => ({
  typeDocument: d.typeDocument,
  niveauDemande: d.niveauDemande,
  statut: d.statut,
  motif: d.motifRefus,
  dateSoumission: d.dateSoumission,
  dateDecision: d.dateDecision,
});
