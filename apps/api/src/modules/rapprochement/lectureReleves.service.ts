import { Op, QueryTypes, type Sequelize } from 'sequelize';
import {
  CompteMarchand,
  LigneReleve,
  Litige,
  Operation,
  OperateurMobileMoney,
  OperateurPays,
  Pays,
  ReleveOperateur,
} from '../../db/models';
import { normaliserDecimal, sontEgaux } from '../../lib/argent';
import { ecrireCsv } from '../../lib/csv';
import { masquerNumero } from '../../lib/masquage';
import { lireMembres } from '../equipe/nomsMembres';
import { avantCurseur } from '../litiges/litiges.service';
import type { CAUSES_ECART, FiltresLignes, FiltresReleves } from './rapprochement.schema';
import { releveIntrouvable } from './rapprochement.service';

interface Compteurs {
  idReleve: string | number;
  ordres: string | number;
  montantOrdres: string | null;
  rapproches: string;
  ecarts: string;
  expliques: string;
}

/** Relevés, lignes et chiffres du rapprochement. */
export class ServiceLectureReleves {
  constructor(private readonly sequelize: Sequelize) {}

  async resumer() {
    const ouverts = await ReleveOperateur.findAll({
      where: { statut: { [Op.ne]: 'cloture' } },
      attributes: ['idReleve'],
    });
    const idReleve = ouverts.map((releve) => releve.idReleve);
    return { ecarts: await LigneReleve.count({ where: { idReleve, etat: 'ecart' } }), relevesOuverts: ouverts.length };
  }

  async lister({ idCompteMarchand, dateJournee, statut, curseur, limite }: FiltresReleves) {
    const releves = await ReleveOperateur.findAll({
      where: {
        [Op.and]: [
          ...(idCompteMarchand ? [{ idCompteMarchand }] : []),
          ...(dateJournee ? [{ dateJournee }] : []),
          ...(statut ? [{ statut }] : []),
          ...avantCurseur('idReleve', curseur),
        ],
      },
      order: [['idReleve', 'DESC']],
      limit: limite + 1,
    });
    const page = releves.slice(0, limite);
    return {
      donnees: await this.presenter(page),
      curseurSuivant: releves.length > limite ? (page.at(-1)?.idReleve ?? null) : null,
    };
  }

  async lire(idReleve: string) {
    const releve = await ReleveOperateur.findByPk(idReleve);
    const [vue] = releve ? await this.presenter([releve]) : [];
    if (!vue) throw releveIntrouvable();
    return vue;
  }

  async listerLignes(idReleve: string, { vue, curseur, limite }: FiltresLignes) {
    if (!(await ReleveOperateur.findByPk(idReleve))) throw releveIntrouvable();
    const lignes = await LigneReleve.findAll({
      where: {
        idReleve,
        ...(vue === 'ecarts' ? { etat: ['ecart', 'explique'] } : {}),
        ...(curseur ? { idLigneReleve: { [Op.gt]: curseur } } : {}),
      },
      order: [['idLigneReleve', 'ASC']],
      limit: limite + 1,
    });
    const page = lignes.slice(0, limite);
    return {
      donnees: await presenterLignes(page),
      curseurSuivant: lignes.length > limite ? (page.at(-1)?.idLigneReleve ?? null) : null,
    };
  }

  /** Toutes les lignes, pour un tableur. Les heures sont en UTC. */
  async exporter(idReleve: string) {
    const releve = await ReleveOperateur.findByPk(idReleve);
    if (!releve) throw releveIntrouvable();
    const lignes = await presenterLignes(
      await LigneReleve.findAll({ where: { idReleve }, order: [['idLigneReleve', 'ASC']] }),
    );
    const contenu = ecrireCsv([
      [
        'idTransaction',
        'dateUtc',
        'montant',
        'numeroPayeur',
        'ordre',
        'montantOrdre',
        'etat',
        'cause',
        'commentaire',
        'litige',
      ],
      ...lignes.map((l) => [
        l.idTransaction,
        l.dateTransaction.toISOString(),
        l.montant,
        l.numeroPayeur,
        l.ordre?.reference ?? null,
        l.ordre?.montant ?? null,
        l.etat,
        l.cause,
        l.commentaire,
        l.litige,
      ]),
    ]);
    return { nom: `rapprochement-${releve.dateJournee}-${idReleve}.csv`, contenu };
  }

  private async presenter(releves: ReleveOperateur[]) {
    if (releves.length === 0) return [];
    const [compteurs, comptes, membres] = await Promise.all([
      this.sequelize.query<Compteurs>(
        `SELECT l.idReleve, COUNT(o.idOperation) AS ordres, SUM(o.montantTotal) AS montantOrdres,
                SUM(l.etat = 'rapproche') AS rapproches, SUM(l.etat = 'ecart') AS ecarts,
                SUM(l.etat = 'explique') AS expliques
         FROM lignesReleves l LEFT JOIN operations o ON o.idOperation = l.idOperation
         WHERE l.idReleve IN (:ids) GROUP BY l.idReleve`,
        { type: QueryTypes.SELECT, replacements: { ids: releves.map(({ idReleve }) => idReleve) } },
      ),
      lireComptes(releves.map(({ idCompteMarchand }) => idCompteMarchand)),
      lireMembres(releves.flatMap((r) => [r.idMembreImport, r.idMembreCloture])),
    ]);
    return releves.map((r) => {
      const c = compteurs.find(({ idReleve }) => String(idReleve) === r.idReleve);
      return {
        idReleve: r.idReleve,
        compte: comptes.get(r.idCompteMarchand) ?? {
          idCompteMarchand: r.idCompteMarchand,
          operateur: '',
          pays: '',
          numero: '',
        },
        dateJournee: r.dateJournee,
        dateDebut: r.dateDebut,
        statut: r.statut,
        totalReleve: normaliserDecimal(r.totalReleve),
        nombreTransactions: r.nombreTransactions,
        ordres: { nombre: Number(c?.ordres ?? 0), montant: normaliserDecimal(c?.montantOrdres ?? '0') },
        rapproches: Number(c?.rapproches ?? 0),
        ecarts: Number(c?.ecarts ?? 0),
        expliques: Number(c?.expliques ?? 0),
        importePar: membres.get(r.idMembreImport) ?? null,
        cloturePar: (r.idMembreCloture && membres.get(r.idMembreCloture)) ?? null,
        dateImport: r.dateCreation,
        dateCloture: r.dateCloture,
      };
    });
  }
}

async function lireComptes(ids: string[]) {
  const comptes = await CompteMarchand.findAll({ where: { idCompteMarchand: ids } });
  const proposes = await OperateurPays.findAll({
    where: { idOperateurPays: comptes.map(({ idOperateurPays }) => idOperateurPays) },
  });
  const [operateurs, pays] = await Promise.all([
    OperateurMobileMoney.findAll({ where: { idOperateur: proposes.map(({ idOperateur }) => idOperateur) } }),
    Pays.findAll({ where: { idPays: proposes.map(({ idPays }) => idPays) } }),
  ]);
  return new Map(
    comptes.map(({ idCompteMarchand, idOperateurPays, numero }) => {
      const propose = proposes.find((p) => p.idOperateurPays === idOperateurPays);
      const operateur = operateurs.find((o) => o.idOperateur === propose?.idOperateur)?.nom ?? '';
      const nomPays = pays.find((p) => p.idPays === propose?.idPays)?.nom ?? '';
      return [idCompteMarchand, { idCompteMarchand, operateur, pays: nomPays, numero }];
    }),
  );
}

async function presenterLignes(lignes: LigneReleve[]) {
  const presents = (ids: (string | null)[]) => ids.filter((id) => id !== null);
  const [operations, litiges] = await Promise.all([
    Operation.findAll({ where: { idOperation: presents(lignes.map(({ idOperation }) => idOperation)) } }),
    Litige.findAll({ where: { idLitige: presents(lignes.map(({ idLitige }) => idLitige)) } }),
  ]);
  const parOperation = new Map(operations.map((operation) => [operation.idOperation, operation]));
  const parLitige = new Map(litiges.map(({ idLitige, reference }) => [idLitige, reference]));
  return lignes.map((l) => {
    const operation = l.idOperation ? parOperation.get(l.idOperation) : undefined;
    return {
      idLigneReleve: l.idLigneReleve,
      idTransaction: l.idTransactionOperateur,
      montant: normaliserDecimal(l.montant),
      numeroPayeur: l.numeroPayeur && masquerNumero(l.numeroPayeur),
      dateTransaction: l.dateTransaction,
      ordre: operation ? { reference: operation.reference, montant: normaliserDecimal(operation.montantTotal) } : null,
      etat: l.etat,
      cause: trouverCause(l, operation),
      commentaire: l.commentaire,
      litige: (l.idLitige && parLitige.get(l.idLitige)) ?? null,
    };
  });
}

function trouverCause(ligne: LigneReleve, operation: Operation | undefined): (typeof CAUSES_ECART)[number] | null {
  if (ligne.etat === 'rapproche') return null;
  if (!ligne.idTransactionOperateur) return 'absentDuReleve';
  if (!operation || sontEgaux(operation.montantTotal, ligne.montant)) return 'aucunOrdre';
  return 'montantDifferent';
}
