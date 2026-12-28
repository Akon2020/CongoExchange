import type { Sequelize } from 'sequelize';
import type { Env } from './config/env';
import { creerConnexion, verifierConnexion } from './db/connexion';
import { initialiserModeles } from './db/models';
import { Coffre } from './lib/chiffrement';
import type { Journal } from './lib/journal';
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
import { ServiceSecuriteCompte } from './modules/compte/compte.service';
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
import { creerTransporteur, Messagerie, type Transporteur } from './modules/notifications/messagerie';
import { ServiceLectureOperations } from './modules/operations/lectureOperations.service';
import { ServicePortefeuille } from './modules/portefeuille/portefeuille.service';
import { controlerRegistre } from './modules/registre/controlerRegistre';
import { ServiceRegistre } from './modules/registre/registre.service';
import { ServiceTaches } from './modules/taches/taches.service';

export interface Remplacements {
  verifierBase?: () => Promise<void>;
  transporteur?: Transporteur;
  fournisseurCours?: FournisseurCours;
}

/** Assemble les services. Aucune connexion n'est ouverte avant la première requête SQL. */
export function creerContexte(env: Env, journal: Journal, remplacements: Remplacements = {}) {
  const sequelize: Sequelize = creerConnexion(env);
  initialiserModeles(sequelize);

  const coffre = new Coffre(env.CLE_CHIFFREMENT);
  const taches = new TachesDeFond(journal);
  const audit = new ServiceAudit();
  const configuration = new ServiceConfiguration();
  const messagerie = new Messagerie(remplacements.transporteur ?? creerTransporteur(env), journal);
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

  return {
    env,
    journal,
    sequelize,
    taches,
    audit,
    configuration,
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
    lectureOperations: new ServiceLectureOperations(sequelize),
    /** Une tâche absente d'ici n'est pas encore écrite, même si elle est prévue en base. */
    tachesPlanifiees: new ServiceTaches(sequelize, journal, {
      'cours.actualiser': () => cours.actualiser(),
      'cours.alleger': () => cours.alleger(),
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
