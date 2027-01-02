import { Op, QueryTypes, type Sequelize, type WhereOptions } from 'sequelize';
import {
  CompteMobileMoney,
  CryptoReseau,
  Litige,
  Operation,
  OperateurMobileMoney,
  OperateurPays,
  PieceLitige,
  Remboursement,
  Reseau,
  Utilisateur,
} from '../../db/models';
import { normaliserDecimal } from '../../lib/argent';
import { masquerNumero } from '../../lib/masquage';
import { chercherDossiers } from '../clients/rechercheDossiers';
import { lireMembres } from '../equipe/nomsMembres';
import { CONTROLES_LITIGE, type ControleLitige, type FiltresLitiges } from './litiges.schema';
import { avantCurseur, litigeIntrouvable, LITIGES_OUVERTS } from './litiges.service';

interface Somme {
  unite: string;
  montant: string;
  nombre: number | string;
}

const decimal = (valeur: string | null) => valeur && normaliserDecimal(valeur);

/** File, compteurs et détail des litiges. */
export class ServiceLectureLitiges {
  constructor(private readonly sequelize: Sequelize) {}

  async lister({ vue, recherche, curseur, limite }: FiltresLitiges, idMembre: string) {
    const conditions: WhereOptions[] = [
      { statut: vue === 'clos' ? { [Op.notIn]: LITIGES_OUVERTS } : LITIGES_OUVERTS },
      ...(vue === 'aMoi' ? [{ idMembreAssigne: idMembre }] : []),
      ...(recherche ? [{ [Op.or]: chercherDossiers(this.sequelize, recherche) }] : []),
      ...avantCurseur('idLitige', curseur),
    ];
    const litiges = await Litige.findAll({
      where: { [Op.and]: conditions },
      order: [['idLitige', 'DESC']],
      limit: limite + 1,
    });
    const page = litiges.slice(0, limite);
    return {
      donnees: await presenter(page),
      curseurSuivant: litiges.length > limite ? (page.at(-1)?.idLitige ?? null) : null,
    };
  }

  async resumer(idMembre: string, debutMois: Date) {
    const sommer = (condition: string) =>
      this.sequelize.query<Somme>(
        `SELECT unite, SUM(montant) AS montant, COUNT(*) AS nombre FROM remboursements
         WHERE ${condition} GROUP BY unite ORDER BY unite`,
        { type: QueryTypes.SELECT, replacements: { debutMois } },
      );
    const [ouverts, aMoi, aRembourser, rembourses, delais] = await Promise.all([
      Litige.count({ where: { statut: LITIGES_OUVERTS } }),
      Litige.count({ where: { statut: LITIGES_OUVERTS, idMembreAssigne: idMembre } }),
      sommer(`statut IN ('propose', 'valide')`),
      sommer(`statut = 'execute' AND dateExecution >= :debutMois`),
      this.sequelize.query<{ minutes: string | null }>(
        `SELECT AVG(TIMESTAMPDIFF(MINUTE, dateCreation, dateCloture)) AS minutes FROM litiges
         WHERE dateCloture >= :debutMois`,
        { type: QueryTypes.SELECT, replacements: { debutMois } },
      ),
    ]);
    const montants = (sommes: Somme[]) =>
      sommes.map(({ unite, montant }) => ({ unite, montant: normaliserDecimal(montant) }));
    const minutes = delais[0]?.minutes ?? null;
    return {
      ouverts,
      aMoi,
      aRembourser: montants(aRembourser),
      delaiMoyenHeures: minutes === null ? null : Math.round(Number(minutes) / 6) / 10,
      rembourses: {
        nombre: rembourses.reduce((total, { nombre }) => total + Number(nombre), 0),
        montants: montants(rembourses),
      },
    };
  }

  /** `peutPayer` : le membre exécute les remboursements. Il lui faut le numéro complet, une fois la validation donnée. */
  async lire(reference: string, peutPayer: boolean) {
    const litige = await Litige.findOne({ where: { reference } });
    if (!litige) throw litigeIntrouvable();
    const { idLitige, idUtilisateur } = litige;
    const [[resume], pieces, comptes, remboursement] = await Promise.all([
      presenter([litige]),
      PieceLitige.findAll({ where: { idLitige }, order: [['idPieceLitige', 'ASC']] }),
      idUtilisateur ? CompteMobileMoney.findAll({ where: { idUtilisateur, dateRetrait: null } }) : [],
      Remboursement.findOne({ where: { idLitige }, order: [['idRemboursement', 'DESC']] }),
    ]);
    if (!resume) throw litigeIntrouvable();
    return {
      ...resume,
      description: litige.description,
      origine: litige.origine,
      controles: Object.fromEntries(
        CONTROLES_LITIGE.map((controle) => [controle, litige.controles?.[controle] ?? false]),
      ) as Record<ControleLitige, boolean>,
      pieces: pieces.map(({ idPieceLitige, description, dateCreation }) => ({
        idPieceLitige,
        description,
        dateCreation,
      })),
      comptes: await Promise.all(
        comptes.map(async (compte) => ({
          idCompteMobileMoney: compte.idCompteMobileMoney,
          ...(await presenterCompte(compte, false)),
        })),
      ),
      remboursement: remboursement && (await presenterRemboursement(remboursement, peutPayer)),
      decision: litige.decision,
      dateAssignation: litige.dateAssignation,
      dateCloture: litige.dateCloture,
    };
  }
}

async function presenterCompte({ idOperateurPays, numero, nomTitulaire }: CompteMobileMoney, estComplet: boolean) {
  const propose = await OperateurPays.findByPk(idOperateurPays, { rejectOnEmpty: true });
  const { nom } = await OperateurMobileMoney.findByPk(propose.idOperateur, { rejectOnEmpty: true });
  return { operateur: nom, numero: estComplet ? numero : masquerNumero(numero), nomTitulaire };
}

async function presenterRemboursement(r: Remboursement, peutPayer: boolean) {
  const [compte, liaison, membres] = await Promise.all([
    r.idCompteMobileMoney ? CompteMobileMoney.findByPk(r.idCompteMobileMoney) : null,
    r.idCryptoReseau ? CryptoReseau.findByPk(r.idCryptoReseau) : null,
    lireMembres([r.idMembreProposant, r.idMembreValidateur]),
  ]);
  const reseau = liaison && (await Reseau.findByPk(liaison.idReseau));
  return {
    statut: r.statut,
    montant: normaliserDecimal(r.montant),
    unite: r.unite,
    compte: compte && (await presenterCompte(compte, peutPayer && r.statut === 'valide')),
    adresse: r.adresseCrypto,
    reseau: reseau?.code ?? null,
    fraisOperateurACharge: r.fraisOperateurACharge,
    proposePar: membres.get(r.idMembreProposant) ?? null,
    validePar: (r.idMembreValidateur && membres.get(r.idMembreValidateur)) ?? null,
    idTransactionExterne: r.idTransactionExterne,
    motifRefus: r.motifRefus,
    dateProposition: r.dateCreation,
    dateValidation: r.dateValidation,
    dateExecution: r.dateExecution,
  };
}

async function presenter(litiges: Litige[]) {
  const [clients, operations, membres] = await Promise.all([
    lireClients(litiges.map(({ idUtilisateur }) => idUtilisateur)),
    Operation.findAll({
      where: { idOperation: litiges.map(({ idOperation }) => idOperation).filter((id) => id !== null) },
    }),
    lireMembres(litiges.map(({ idMembreAssigne }) => idMembreAssigne)),
  ]);
  const parId = new Map(
    operations.map(({ idOperation, reference, type, statut }) => [idOperation, { reference, type, statut }]),
  );
  return litiges.map((litige) => ({
    reference: litige.reference,
    motif: litige.motif,
    statut: litige.statut,
    client: (litige.idUtilisateur && clients.get(litige.idUtilisateur)) ?? null,
    operation: (litige.idOperation && parId.get(litige.idOperation)) ?? null,
    montantEnJeu: decimal(litige.montantEnJeu),
    uniteMontant: litige.uniteMontant,
    membre: (litige.idMembreAssigne && membres.get(litige.idMembreAssigne)) ?? null,
    dateCreation: litige.dateCreation,
  }));
}

export async function lireClients(ids: (string | null)[]) {
  const clients = await Utilisateur.findAll({ where: { idUtilisateur: ids.filter((id) => id !== null) } });
  return new Map(
    clients.map(({ idUtilisateur, prenom, nom }) => [idUtilisateur, { idUtilisateur, nom: `${prenom} ${nom}` }]),
  );
}
