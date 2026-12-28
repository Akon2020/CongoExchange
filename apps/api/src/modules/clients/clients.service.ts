import { Op, QueryTypes, type Sequelize } from 'sequelize';
import {
  MembreEquipe,
  NoteInterne,
  TentativeConnexion,
  Utilisateur,
  type StatutVerification,
} from '../../db/models';
import { normaliserDecimal } from '../../lib/argent';
import { ErreurMetier } from '../../lib/erreurs';
import { masquerEmail, masquerIp, masquerNumero } from '../../lib/masquage';
import type { InfosRequete } from '../../lib/requete';
import type { ServiceAudit } from '../audit/audit.service';
import type { ServiceSessions } from '../auth/sessions.service';
import { etatIdentite } from '../identite/etatIdentite';
import type { ServiceRegistre } from '../registre/registre.service';
import type { FiltresClients, Page } from './clients.schema';

const DEVISE_REFERENCE = 'USD';

interface Ligne {
  idUtilisateur: string;
  prenom: string;
  nom: string;
  email: string;
  telephone: string | null;
  codePays: string;
  nomPays: string;
  niveauVerification: number;
  statutDemande: StatutVerification | null;
  statut: 'actif' | 'suspendu' | 'ferme';
  motifSuspension: string | null;
  idParrain: string | null;
  prenomParrain: string | null;
  nomParrain: string | null;
  dateInscription: Date;
  dateDerniereConnexion: Date | null;
  volumeUsd: string | null;
  nombreOrdres: string | number;
}

const TABLES = `
  FROM utilisateurs u
  JOIN pays p ON p.idPays = u.idPays
  LEFT JOIN verificationsIdentite v ON v.idVerificationIdentite =
    (SELECT MAX(d.idVerificationIdentite) FROM verificationsIdentite d WHERE d.idUtilisateur = u.idUtilisateur)`;

const SELECTION = `
  SELECT u.idUtilisateur, u.prenom, u.nom, u.email, u.telephone, p.codeIso2 AS codePays, p.nom AS nomPays,
         u.niveauVerification, v.statut AS statutDemande, u.statut, u.motifSuspension,
         u.idParrain, r.prenom AS prenomParrain, r.nom AS nomParrain, u.dateInscription, u.dateDerniereConnexion,
         (SELECT SUM(ROUND(o.montantCrypto * o.coursApplique, 2)) FROM operations o
          WHERE o.idUtilisateur = u.idUtilisateur AND o.type IN ('achat', 'vente')
            AND o.statut IN ('termine', 'confirme')) AS volumeUsd,
         (SELECT COUNT(*) FROM operations o
          WHERE o.idUtilisateur = u.idUtilisateur AND o.type IN ('achat', 'vente')) AS nombreOrdres
  ${TABLES}
  LEFT JOIN utilisateurs r ON r.idUtilisateur = u.idParrain`;

const CONDITIONS_ETAT: Record<FiltresClients['etat'], string | undefined> = {
  tous: undefined,
  verifies: 'u.niveauVerification > 0',
  enAttente: "v.statut IN ('enAttente', 'enCours')",
  suspendus: "u.statut = 'suspendu'",
};

interface Auteur {
  idMembre: string;
  infos: InfosRequete;
}

/** Clients vus par l'équipe : liste, fiche, suspension et notes internes. */
export class ServiceClients {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly registre: ServiceRegistre,
    private readonly sessions: ServiceSessions,
    private readonly audit: ServiceAudit,
  ) {}

  async lister({ etat, pays, recherche, curseur, limite }: FiltresClients) {
    const conditions = [
      '1 = 1',
      CONDITIONS_ETAT[etat],
      pays && 'p.codeIso2 = :pays',
      recherche &&
        `(u.prenom LIKE :debut OR u.nom LIKE :debut OR u.email LIKE :debut
          OR CONCAT(u.prenom, ' ', u.nom) LIKE :debut)`,
    ].filter((condition) => condition !== undefined);
    const ou = conditions.join(' AND ');
    const debut = `${(recherche ?? '').replace(/[\\%_]/g, '\\$&')}%`;
    const replacements = { pays, debut, curseur, nombre: limite + 1 };
    const [lignes, comptes] = await Promise.all([
      this.sequelize.query<Ligne>(
        `${SELECTION} WHERE ${ou} ${curseur ? 'AND u.idUtilisateur < :curseur' : ''}
         ORDER BY u.idUtilisateur DESC LIMIT :nombre`,
        { type: QueryTypes.SELECT, replacements },
      ),
      this.sequelize.query<{ total: string | number }>(`SELECT COUNT(*) AS total ${TABLES} WHERE ${ou}`, {
        type: QueryTypes.SELECT,
        replacements,
      }),
    ]);
    const page = lignes.slice(0, limite);
    return {
      donnees: page.map(presenter),
      total: Number(comptes[0]?.total ?? 0),
      curseurSuivant: lignes.length > limite ? String(page.at(-1)?.idUtilisateur) : null,
    };
  }

  async lire(idUtilisateur: string) {
    const [ligne] = await this.sequelize.query<Ligne>(`${SELECTION} WHERE u.idUtilisateur = :idUtilisateur`, {
      type: QueryTypes.SELECT,
      replacements: { idUtilisateur },
    });
    if (!ligne) throw introuvable();
    const [soldes, gains] = await Promise.all([
      this.registre.lireSoldesClient(idUtilisateur),
      this.registre.lireGainsParrainage(idUtilisateur, DEVISE_REFERENCE),
    ]);
    const { telephone, idParrain, prenomParrain, nomParrain } = ligne;
    return {
      ...presenter(ligne),
      telephoneMasque: telephone && masquerNumero(telephone),
      niveauVerification: ligne.niveauVerification,
      motifSuspension: ligne.motifSuspension,
      parrain: idParrain
        ? { idUtilisateur: String(idParrain), nom: `${prenomParrain ?? ''} ${nomParrain?.charAt(0) ?? ''}.` }
        : null,
      dateInscription: ligne.dateInscription,
      dateDerniereConnexion: ligne.dateDerniereConnexion,
      gainsParrainage: { codeDevise: DEVISE_REFERENCE, montant: gains },
      soldes,
    };
  }

  async exiger(idUtilisateur: string): Promise<void> {
    if ((await Utilisateur.count({ where: { idUtilisateur } })) === 0) throw introuvable();
  }

  async listerConnexions(idUtilisateur: string, { curseur, limite }: Page) {
    await this.exiger(idUtilisateur);
    const tentatives = await TentativeConnexion.findAll({
      where: { idUtilisateur, ...(curseur ? { idTentative: { [Op.lt]: curseur } } : {}) },
      order: [['idTentative', 'DESC']],
      limit: limite + 1,
    });
    const page = tentatives.slice(0, limite);
    return {
      donnees: page.map((t) => ({
        idTentative: t.idTentative,
        date: t.dateCreation,
        estReussie: t.estReussie,
        motifEchec: t.motifEchec,
        adresseIpMasquee: masquerIp(t.adresseIp),
        nomAppareil: t.nomAppareil,
        ville: t.ville,
      })),
      curseurSuivant: tentatives.length > limite ? (page.at(-1)?.idTentative ?? null) : null,
    };
  }

  /** Une suspension ferme aussitôt toutes les sessions du client. */
  async changerStatut(
    idUtilisateur: string,
    statut: 'actif' | 'suspendu',
    motif: string,
    { idMembre, infos }: Auteur,
  ): Promise<void> {
    await this.sequelize.transaction(async (transaction) => {
      const client = await Utilisateur.findByPk(idUtilisateur, { transaction, lock: transaction.LOCK.UPDATE });
      if (!client) throw introuvable();
      const estSuspension = statut === 'suspendu';
      const avant = { statut: client.statut };
      if (client.statut !== (estSuspension ? 'actif' : 'suspendu')) {
        throw new ErreurMetier(409, 'STATUT_INCOMPATIBLE', 'Le statut de ce client ne permet pas cette action.');
      }
      await client.update({ statut, motifSuspension: estSuspension ? motif : null }, { transaction });
      if (estSuspension) await this.sessions.revoquer({ type: 'client', id: idUtilisateur }, {}, transaction);
      await this.audit.enregistrer(
        {
          acteur: { type: 'membre', id: idMembre },
          action: estSuspension ? 'client.suspendu' : 'client.reactive',
          entite: 'utilisateurs',
          idEntite: idUtilisateur,
          avant,
          apres: { statut },
          motif,
          infos,
        },
        transaction,
      );
    });
  }

  async listerNotes(idUtilisateur: string, { curseur, limite }: Page) {
    await this.exiger(idUtilisateur);
    const notes = await NoteInterne.findAll({
      where: { idUtilisateur, ...(curseur ? { idNoteInterne: { [Op.lt]: curseur } } : {}) },
      order: [['idNoteInterne', 'DESC']],
      limit: limite + 1,
    });
    const page = notes.slice(0, limite);
    const membres = await MembreEquipe.findAll({ where: { idMembre: page.map(({ idMembre }) => idMembre) } });
    const noms = new Map(membres.map(({ idMembre, nomComplet }) => [idMembre, nomComplet]));
    return {
      donnees: page.map(({ idNoteInterne, idMembre, contenu, dateCreation }) => ({
        idNoteInterne,
        auteur: noms.get(idMembre) ?? '',
        contenu,
        dateCreation,
      })),
      curseurSuivant: notes.length > limite ? (page.at(-1)?.idNoteInterne ?? null) : null,
    };
  }

  async ajouterNote(idUtilisateur: string, contenu: string, { idMembre, infos }: Auteur): Promise<void> {
    await this.exiger(idUtilisateur);
    await this.sequelize.transaction(async (transaction) => {
      const { idNoteInterne } = await NoteInterne.create({ idUtilisateur, idMembre, contenu }, { transaction });
      await this.audit.enregistrer(
        {
          acteur: { type: 'membre', id: idMembre },
          action: 'client.noteAjoutee',
          entite: 'notesInternes',
          idEntite: idNoteInterne,
          infos,
        },
        transaction,
      );
    });
  }
}

const introuvable = () => new ErreurMetier(404, 'RESSOURCE_INTROUVABLE', 'Ce client est introuvable.');

function presenter(l: Ligne) {
  return {
    idUtilisateur: String(l.idUtilisateur),
    prenom: l.prenom,
    nom: l.nom,
    emailMasque: masquerEmail(l.email),
    pays: { codeIso2: l.codePays, nom: l.nomPays },
    etatIdentite: etatIdentite(l.niveauVerification, l.statutDemande),
    statut: l.statut,
    volumeUsd: normaliserDecimal(l.volumeUsd ?? '0'),
    nombreOrdres: Number(l.nombreOrdres),
  };
}
