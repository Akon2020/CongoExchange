import { Op, QueryTypes, type Sequelize } from 'sequelize';
import {
  DocumentVerification,
  FACES,
  MembreEquipe,
  Pays,
  Utilisateur,
  VerificationIdentite,
  type Face,
  type StatutVerification,
} from '../../db/models';
import { ErreurMetier } from '../../lib/erreurs';
import type { InfosRequete } from '../../lib/requete';
import type { TachesDeFond } from '../../lib/tachesDeFond';
import type { ServiceAudit } from '../audit/audit.service';
import type { ServiceConfiguration } from '../configuration/configuration.service';
import type { ServiceFichiers } from '../fichiers/fichiers.service';
import type { Messagerie } from '../notifications/messagerie';
import { EXIGENCES, type DecisionIdentite, type FiltresVerifications } from './identite.schema';
import { presenterDemande } from './identite.service';

const A_TRAITER: StatutVerification[] = ['enAttente', 'enCours'];

const DECISIONS = {
  valider: { statut: 'validee', action: 'identite.validee', modele: 'identiteValidee' },
  refuser: { statut: 'refusee', action: 'identite.refusee', modele: 'identiteRefusee' },
  demanderDocument: {
    statut: 'nouveauDocumentDemande',
    action: 'identite.documentDemande',
    modele: 'identiteDocumentDemande',
  },
} as const;

interface Auteur {
  idMembre: string;
  infos: InfosRequete;
}

/** Vérification d'identité, côté équipe : file, examen et décision. */
export class ServiceExamenIdentite {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly fichiers: ServiceFichiers,
    private readonly configuration: ServiceConfiguration,
    private readonly messagerie: Messagerie,
    private readonly taches: TachesDeFond,
    private readonly audit: ServiceAudit,
  ) {}

  /** À traiter : la plus ancienne d'abord. Traitées : la plus récente d'abord. */
  async lister({ etat, idUtilisateur, curseur, limite }: FiltresVerifications) {
    const estFile = etat === 'aTraiter';
    const verifications = await VerificationIdentite.findAll({
      where: {
        statut: { [estFile ? Op.in : Op.notIn]: A_TRAITER },
        ...(idUtilisateur ? { idUtilisateur } : {}),
        ...(curseur ? { idVerificationIdentite: { [estFile ? Op.gt : Op.lt]: curseur } } : {}),
      },
      order: [['idVerificationIdentite', estFile ? 'ASC' : 'DESC']],
      limit: limite + 1,
    });
    const page = verifications.slice(0, limite);
    return {
      donnees: await presenter(page),
      curseurSuivant: verifications.length > limite ? (page.at(-1)?.idVerificationIdentite ?? null) : null,
    };
  }

  async resumer() {
    const [ligne] = await this.sequelize.query<Record<string, string | null>>(
      `SELECT SUM(statut IN ('enAttente', 'enCours')) AS enAttente,
              AVG(IF(dateDecision >= UTC_TIMESTAMP() - INTERVAL 30 DAY,
                     TIMESTAMPDIFF(MINUTE, dateSoumission, dateDecision), NULL)) AS delai,
              SUM(statut = 'validee' AND dateDecision >= UTC_DATE()) AS validees,
              SUM(statut = 'refusee' AND dateDecision >= UTC_DATE()) AS refusees
       FROM verificationsIdentite`,
      { type: QueryTypes.SELECT },
    );
    return {
      enAttente: Number(ligne?.enAttente ?? 0),
      delaiMoyenMinutes: ligne?.delai == null ? null : Math.round(Number(ligne.delai)),
      delaiCibleHeures: await this.configuration.lire('kyc.delaiCibleHeures'),
      valideesAujourdhui: Number(ligne?.validees ?? 0),
      refuseesAujourdhui: Number(ligne?.refusees ?? 0),
    };
  }

  async lire(idVerificationIdentite: string) {
    const verification = await VerificationIdentite.findByPk(idVerificationIdentite);
    if (!verification) throw introuvable();
    const [resume] = await presenter([verification]);
    if (!resume) throw introuvable();
    const documents = await DocumentVerification.findAll({ where: { idVerificationIdentite } });
    const presentes = new Set(documents.map(({ face }) => face));
    return {
      ...resume,
      nomDeclare: verification.nomDeclare,
      nomProfil: `${resume.client.prenom} ${resume.client.nom}`,
      dateNaissance: verification.dateNaissance,
      faces: FACES.filter((face) => presentes.has(face)),
      controlesAttendus: [...EXIGENCES[verification.typeDocument].controles],
      controles: verification.controles,
    };
  }

  /** Chaque consultation d'une pièce d'identité laisse une trace. */
  async lireImage(idVerificationIdentite: string, face: Face, { idMembre, infos }: Auteur) {
    const document = await DocumentVerification.findOne({ where: { idVerificationIdentite, face } });
    if (!document) throw introuvable();
    const image = await this.fichiers.lire(document.idFichier);
    await this.sequelize.transaction((transaction) =>
      this.audit.enregistrer(
        {
          acteur: { type: 'membre', id: idMembre },
          action: 'identite.imageConsultee',
          entite: 'verificationsIdentite',
          idEntite: idVerificationIdentite,
          apres: { face },
          infos,
        },
        transaction,
      ),
    );
    return image;
  }

  async decider(idVerificationIdentite: string, choix: DecisionIdentite, { idMembre, infos }: Auteur) {
    const { decision, controles, motif } = choix;
    const { statut, action, modele } = DECISIONS[decision];
    const client = await this.sequelize.transaction(async (transaction) => {
      const verrou = { transaction, lock: transaction.LOCK.UPDATE };
      const verification = await VerificationIdentite.findByPk(idVerificationIdentite, verrou);
      if (!verification) throw introuvable();
      if (!A_TRAITER.includes(verification.statut)) {
        throw new ErreurMetier(409, 'VERIFICATION_DEJA_TRAITEE', 'Cette demande a déjà reçu une décision.');
      }
      const manquants = EXIGENCES[verification.typeDocument].controles.filter((controle) => !controles[controle]);
      if (decision === 'valider' && manquants.length > 0) {
        throw new ErreurMetier(422, 'CONTROLES_INCOMPLETS', 'Tous les contrôles doivent être cochés pour valider.', {
          details: { controles: manquants },
        });
      }
      const utilisateur = await Utilisateur.findByPk(verification.idUtilisateur, {
        ...verrou,
        rejectOnEmpty: true,
      });
      const niveauAvant = utilisateur.niveauVerification;
      const niveau = decision === 'valider' ? Math.max(niveauAvant, verification.niveauDemande) : niveauAvant;
      await verification.update(
        {
          statut,
          controles,
          motifRefus: decision === 'valider' ? null : (motif ?? null),
          idMembreExaminateur: idMembre,
          dateDecision: new Date(),
        },
        { transaction },
      );
      await utilisateur.update({ niveauVerification: niveau }, { transaction });
      await this.audit.enregistrer(
        {
          acteur: { type: 'membre', id: idMembre },
          action,
          entite: 'verificationsIdentite',
          idEntite: idVerificationIdentite,
          avant: { niveau: niveauAvant },
          apres: { niveau, statut, controles },
          motif,
          infos,
        },
        transaction,
      );
      return utilisateur;
    });
    const { email, langue, idUtilisateur, prenom } = client;
    this.taches.lancer(modele, () =>
      this.messagerie.envoyer({
        modele,
        destinataire: email,
        langue,
        idUtilisateur,
        variables: { prenom, motif: motif ?? '' },
      }),
    );
    return this.lire(idVerificationIdentite);
  }
}

const introuvable = () => new ErreurMetier(404, 'RESSOURCE_INTROUVABLE', 'Cette vérification est introuvable.');

async function presenter(verifications: VerificationIdentite[]) {
  const examinateurs = verifications.map((v) => v.idMembreExaminateur).filter((id) => id !== null);
  const [clients, pays, membres] = await Promise.all([
    Utilisateur.findAll({ where: { idUtilisateur: verifications.map((v) => v.idUtilisateur) } }),
    Pays.findAll(),
    MembreEquipe.findAll({ where: { idMembre: examinateurs } }),
  ]);
  const clientsParId = new Map(clients.map((client) => [client.idUtilisateur, client]));
  const paysParId = new Map(pays.map(({ idPays, codeIso2, nom }) => [idPays, { codeIso2, nom }]));
  const noms = new Map(membres.map(({ idMembre, nomComplet }) => [idMembre, nomComplet]));
  return verifications.flatMap((v) => {
    const client = clientsParId.get(v.idUtilisateur);
    const origine = client && paysParId.get(v.idPaysDocument ?? client.idPays);
    if (!origine) return [];
    const { idUtilisateur, prenom, nom } = client;
    return [
      {
        idVerificationIdentite: v.idVerificationIdentite,
        ...presenterDemande(v),
        client: { idUtilisateur, prenom, nom },
        pays: origine,
        examinateur: (v.idMembreExaminateur && noms.get(v.idMembreExaminateur)) ?? null,
      },
    ];
  });
}
