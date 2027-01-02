import { resolve } from 'node:path';
import type { Sequelize } from 'sequelize';
import type { Env } from './config/env';
import { creerConnexion, verifierConnexion } from './db/connexion';
import { initialiserModeles } from './db/models';
import { Coffre } from './lib/chiffrement';
import type { Journal } from './lib/journal';
import { StockageDossier, type Stockage } from './lib/stockage';
import { TachesDeFond } from './lib/tachesDeFond';
import { ServiceAudit } from './modules/audit/audit.service';
import { ServiceLectureAudit } from './modules/audit/lectureAudit.service';
import { ServiceAppareils } from './modules/auth/appareils.service';
import { ServiceAuth } from './modules/auth/auth.service';
import { ServiceCodes } from './modules/auth/codes.service';
import { ServiceDoubleAuthentification } from './modules/auth/doubleAuthentification.service';
import { ServiceMotsDePasse } from './modules/auth/motsDePasse.service';
import { ServiceSessions } from './modules/auth/sessions.service';
import { ServiceTentatives } from './modules/auth/tentatives.service';
import { ServiceClients } from './modules/clients/clients.service';
import { ServiceSecuriteCompte } from './modules/compte/compte.service';
import { ServiceComptesMobileMoney } from './modules/comptesMobileMoney/comptesMobileMoney.service';
import { ServiceConfiguration } from './modules/configuration/configuration.service';
import { ServiceConsultation } from './modules/configuration/consultation.service';
import { ServiceModelesMessages } from './modules/configuration/modelesMessages.service';
import { ServiceModifications } from './modules/configuration/modifications.service';
import { ServiceCours } from './modules/cours/cours.service';
import { creerFournisseurCours, type FournisseurCours } from './modules/cours/fournisseurCours';
import { ServiceMarches } from './modules/cours/marches.service';
import { ServiceAuthEquipe } from './modules/equipe/equipeAuth.service';
import { ServiceInvitations } from './modules/equipe/invitations.service';
import { ServiceMembres } from './modules/equipe/membres.service';
import { ServicePermissions } from './modules/equipe/permissions.service';
import { ServiceFichiers } from './modules/fichiers/fichiers.service';
import { ServiceExamenIdentite } from './modules/identite/examen.service';
import { ServiceIdentite } from './modules/identite/identite.service';
import { ServiceAjustements } from './modules/litiges/ajustements.service';
import { ServiceLectureLitiges } from './modules/litiges/lectureLitiges.service';
import { ServiceLitiges } from './modules/litiges/litiges.service';
import { ServiceRemboursements } from './modules/litiges/remboursements.service';
import { creerPushExpo } from './modules/notifications/expoPush';
import { creerTransporteur, Messagerie, type Transporteur } from './modules/notifications/messagerie';
import { ServiceNotifications } from './modules/notifications/notifications.service';
import { ServiceAchatsVentes } from './modules/operations/achatsVentes.service';
import { ServiceControleEnvois } from './modules/operations/controleEnvois.service';
import { ServiceCotations } from './modules/operations/cotations.service';
import { ServiceEchanges } from './modules/operations/echanges.service';
import { ServiceLectureOperations } from './modules/operations/lectureOperations.service';
import { ServiceOperations } from './modules/operations/operations.service';
import { ServiceRetraits } from './modules/operations/retraits.service';
import { ServiceSuiviOperations } from './modules/operations/suivi.service';
import { ServiceTraitementOrdres } from './modules/operations/traitementOrdres.service';
import { ServiceValidationRetraits } from './modules/operations/validationRetraits.service';
import { ServicePortefeuille } from './modules/portefeuille/portefeuille.service';
import { controlerRegistre } from './modules/registre/controlerRegistre';
import { ServiceLectureReleves } from './modules/rapprochement/lectureReleves.service';
import { ServiceRapprochement } from './modules/rapprochement/rapprochement.service';
import { ServiceRegistre } from './modules/registre/registre.service';
import { ServiceSupport } from './modules/support/support.service';
import { ServiceTickets } from './modules/support/tickets.service';
import { ServiceTaches } from './modules/taches/taches.service';

export interface Remplacements {
  verifierBase?: () => Promise<void>;
  transporteur?: Transporteur;
  transporteurPush?: Transporteur;
  fournisseurCours?: FournisseurCours;
  stockage?: Stockage;
}

/** Dossier ignoré par Git. En production, validerEnv exige STOCKAGE_DOSSIER. */
const DOSSIER_DEVELOPPEMENT = resolve(__dirname, '../tmp/fichiers');

/** Assemble les services. Aucune connexion n'est ouverte avant la première requête SQL. */
export function creerContexte(env: Env, journal: Journal, remplacements: Remplacements = {}) {
  const sequelize: Sequelize = creerConnexion(env);
  initialiserModeles(sequelize);

  const coffre = new Coffre(env.CLE_CHIFFREMENT);
  const taches = new TachesDeFond(journal);
  const audit = new ServiceAudit();
  const configuration = new ServiceConfiguration();
  const messagerie = new Messagerie(
    {
      email: remplacements.transporteur ?? creerTransporteur(env),
      push: remplacements.transporteurPush ?? creerPushExpo(env),
    },
    coffre,
    journal,
  );
  const notifications = new ServiceNotifications(messagerie, taches);
  const codes = new ServiceCodes(coffre, configuration);
  const tentatives = new ServiceTentatives(configuration);
  const sessions = new ServiceSessions(env, sequelize, configuration);
  const motsDePasse = new ServiceMotsDePasse(configuration);
  const doubleAuthentification = new ServiceDoubleAuthentification(coffre);
  const permissions = new ServicePermissions();
  const invitations = new ServiceInvitations(sequelize, configuration, messagerie, audit, env.URL_WEB);
  const consultation = new ServiceConsultation(sequelize);
  const registre = new ServiceRegistre(sequelize);
  const cours = new ServiceCours(sequelize, remplacements.fournisseurCours ?? creerFournisseurCours(env));
  const marches = new ServiceMarches(cours);
  const stockage = remplacements.stockage ?? new StockageDossier(env.STOCKAGE_DOSSIER ?? DOSSIER_DEVELOPPEMENT);
  const fichiers = new ServiceFichiers(stockage, coffre);
  const cotations = new ServiceCotations(configuration, cours);
  const operations = new ServiceOperations(
    sequelize,
    configuration,
    registre,
    messagerie,
    notifications,
    taches,
    journal,
  );
  const echanges = new ServiceEchanges(sequelize, operations, cotations, configuration, registre);
  const comptesMobileMoney = new ServiceComptesMobileMoney(sequelize, codes, messagerie, taches, audit);

  const lectureOperations = new ServiceLectureOperations(sequelize);
  const tickets = new ServiceTickets(sequelize, fichiers, lectureOperations);
  const litiges = new ServiceLitiges(sequelize, fichiers, notifications, audit);

  return {
    env,
    journal,
    sequelize,
    taches,
    audit,
    configuration,
    messagerie,
    notifications,
    sessions,
    permissions,
    invitations,
    verifierBase: remplacements.verifierBase ?? (() => verifierConnexion(sequelize)),
    lectureAudit: new ServiceLectureAudit(),
    consultation,
    registre,
    cours,
    marches,
    portefeuille: new ServicePortefeuille(consultation, marches, registre),
    lectureOperations,
    tickets,
    support: new ServiceSupport(sequelize, tickets, fichiers, notifications, audit),
    litiges,
    rapprochement: new ServiceRapprochement(sequelize, fichiers, litiges, audit),
    lectureReleves: new ServiceLectureReleves(sequelize),
    lectureLitiges: new ServiceLectureLitiges(sequelize),
    remboursements: new ServiceRemboursements(sequelize, litiges, registre, notifications),
    ajustements: new ServiceAjustements(sequelize, registre, notifications, audit),
    comptesMobileMoney,
    cotations,
    operations,
    achatsVentes: new ServiceAchatsVentes(
      sequelize,
      operations,
      cotations,
      comptesMobileMoney,
      configuration,
      registre,
      fichiers,
    ),
    echanges,
    suiviOperations: new ServiceSuiviOperations(sequelize, configuration),
    traitementOrdres: new ServiceTraitementOrdres(sequelize, operations, registre, fichiers, audit),
    validationRetraits: new ServiceValidationRetraits(sequelize, operations, registre, permissions, audit),
    controleEnvois: new ServiceControleEnvois(sequelize, operations, echanges, registre, audit),
    retraits: new ServiceRetraits(sequelize, operations, cotations, configuration, registre, codes),
    fichiers,
    identite: new ServiceIdentite(sequelize, fichiers, audit),
    examenIdentite: new ServiceExamenIdentite(sequelize, fichiers, configuration, notifications, audit),
    clients: new ServiceClients(sequelize, registre, sessions, audit),
    /** Une tâche absente d'ici n'est pas encore écrite, même si elle est prévue en base. */
    tachesPlanifiees: new ServiceTaches(sequelize, journal, {
      'cours.actualiser': () => cours.actualiser(),
      'cours.alleger': () => cours.alleger(),
      'donnees.effacer': () => fichiers.effacerEchus(),
      'messages.relancer': () => messagerie.relancer(),
      'ordres.expirer': () => operations.expirer(),
      'registre.verifierSoldes': () => controlerRegistre(registre),
    }),
    modifications: new ServiceModifications(sequelize, configuration, permissions, audit),
    modelesMessages: new ServiceModelesMessages(sequelize, messagerie, audit),
    auth: new ServiceAuth(
      sequelize,
      coffre,
      configuration,
      codes,
      tentatives,
      sessions,
      new ServiceAppareils(),
      motsDePasse,
      doubleAuthentification,
      messagerie,
      notifications,
      taches,
      audit,
      env.URL_WEB,
    ),
    authEquipe: new ServiceAuthEquipe(
      sequelize,
      coffre,
      configuration,
      codes,
      tentatives,
      sessions,
      motsDePasse,
      doubleAuthentification,
      invitations,
      messagerie,
      taches,
      audit,
      env.URL_WEB,
    ),
    securite: new ServiceSecuriteCompte(
      sequelize,
      sessions,
      tentatives,
      motsDePasse,
      doubleAuthentification,
      audit,
    ),
    membres: new ServiceMembres(sequelize, configuration, permissions, sessions, doubleAuthentification, audit),
    /** Attend les tâches de fond, puis ferme les connexions. */
    fermer: async () => {
      await taches.attendre();
      await sequelize.close();
    },
  };
}

export type Contexte = ReturnType<typeof creerContexte>;
