import { QueryTypes, type Sequelize, type Transaction } from 'sequelize';
import { CompteRegistre, EcritureRegistre, SoldeCompte, TransactionRegistre, Verrou } from '../../db/models';
import { additionner, estMontantRegistre, estSuperieur, normaliserDecimal, oppose, sontEgaux } from '../../lib/argent';
import { ErreurMetier } from '../../lib/erreurs';

type Unite = { idCrypto: string } | { codeDevise: string };

/** Compte mouvementé. Il est ouvert à sa première écriture. */
export type RefCompte =
  | { type: 'clientDisponible' | 'clientBloque'; idUtilisateur: string; idCrypto: string }
  | { type: 'clientParrainage'; idUtilisateur: string; codeDevise: string }
  | { type: 'reserveCrypto'; idCrypto: string; idAdresseReserve?: string }
  | { type: 'reserveMobileMoney'; codeDevise: string; idCompteMarchand: string }
  | ({ type: 'revenusFrais' | 'fraisReseau' | 'attente' | 'compensation' } & Unite);

export interface LigneRegistre {
  compte: RefCompte;
  sens: 'debit' | 'credit';
  montant: string;
}

export interface Mouvement {
  /** Description lisible (« Achat CE-48213 »). */
  libelle: string;
  idOperation?: string;
  idAjustementSolde?: string;
  idRemboursement?: string;
  idParrainage?: string;
  lignes: LigneRegistre[];
}

export interface SoldeClient {
  symbole: string;
  disponible: string;
  enAttente: string;
}

export interface Anomalies {
  /** Comptes dont le solde enregistré diffère du solde recalculé. */
  comptesEnEcart: string[];
  /** Comptes clients dont le solde est négatif. */
  comptesNegatifs: string[];
  transactionsDesequilibrees: string[];
}

type Identite = Pick<
  CompteRegistre,
  'type' | 'idUtilisateur' | 'idCrypto' | 'codeDevise' | 'idCompteMarchand' | 'idAdresseReserve'
>;

const AUCUNE = { idUtilisateur: null, idCrypto: null, codeDevise: null, idCompteMarchand: null, idAdresseReserve: null };
const identifier = (compte: RefCompte): Identite => ({ ...AUCUNE, ...compte });
const cleCompte = (i: Identite) =>
  [i.type, i.idUtilisateur, i.idCrypto, i.codeDevise, i.idCompteMarchand, i.idAdresseReserve].join('|');
const cleUnite = ({ idCrypto, codeDevise }: Identite) => (idCrypto ? `crypto ${idCrypto}` : `devise ${codeDevise}`);

function grouper<T>(elements: T[], cle: (element: T) => string, valeur: (element: T) => string) {
  const totaux = new Map<string, string>();
  for (const element of elements) {
    totaux.set(cle(element), additionner(totaux.get(cle(element)) ?? '0', valeur(element)));
  }
  return totaux;
}

/**
 * Registre en partie double. Un solde vaut les crédits moins les débits : positif sur un compte client, il est
 * négatif sur un compte de réserve, qui porte ce que la plateforme détient pour ses clients.
 */
export class ServiceRegistre {
  constructor(private readonly sequelize: Sequelize) {}

  /**
   * Écrit un mouvement équilibré et met les soldes à jour, dans la transaction de l'opération.
   * Un mouvement mal construit est une erreur de programmation ; un solde client insuffisant, une erreur métier.
   */
  async enregistrer({ lignes, ...origine }: Mouvement, transaction: Transaction): Promise<string> {
    const mouvements = lignes.map(({ compte, sens, montant }) => {
      if (!estMontantRegistre(montant)) throw new Error(`Montant refusé par le registre : ${montant}`);
      const identite = identifier(compte);
      return { identite, sens, montant, effet: sens === 'credit' ? montant : oppose(montant) };
    });
    const totaux = grouper(mouvements, ({ identite }) => cleUnite(identite), ({ effet }) => effet);
    if (mouvements.length < 2 || [...totaux.values()].some((total) => !sontEgaux(total, '0'))) {
      throw new Error(`Mouvement non équilibré : ${origine.libelle}`);
    }

    const comptes = await this.ouvrirComptes(mouvements.map(({ identite }) => identite), transaction);
    const idDe = (identite: Identite) => comptes.get(cleCompte(identite))?.idCompteRegistre ?? '';
    const effets = grouper(mouvements, ({ identite }) => idDe(identite), ({ effet }) => effet);
    // Toujours dans le même ordre : deux mouvements simultanés ne s'interbloquent pas.
    const soldes = await SoldeCompte.findAll({
      where: { idCompteRegistre: [...effets.keys()] },
      order: [['idCompteRegistre', 'ASC']],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (soldes.length !== effets.size) throw new Error('Solde absent pour un compte du registre');
    const typeDe = new Map([...comptes.values()].map(({ idCompteRegistre, type }) => [idCompteRegistre, type]));
    const nouveaux = soldes.map((ligne) => {
      const effet = effets.get(ligne.idCompteRegistre) ?? '0';
      const solde = additionner(ligne.solde, effet);
      // Un crédit reste possible sur un compte déjà négatif.
      if (typeDe.get(ligne.idCompteRegistre)?.startsWith('client') && estSuperieur('0', solde) && estSuperieur('0', effet)) {
        throw new ErreurMetier(409, 'SOLDE_INSUFFISANT', 'Votre solde est insuffisant pour cette opération.');
      }
      return { ligne, solde };
    });

    const { idTransactionRegistre } = await TransactionRegistre.create(origine, { transaction });
    await EcritureRegistre.bulkCreate(
      mouvements.map(({ identite, sens, montant }) => ({
        idTransactionRegistre,
        idCompteRegistre: idDe(identite),
        sens,
        montant,
      })),
      { transaction },
    );
    for (const { ligne, solde } of nouveaux) {
      await ligne.update({ solde, version: ligne.version + 1 }, { transaction });
    }
    return idTransactionRegistre;
  }

  /** Soldes d'un client, par crypto. Une crypto jamais reçue est absente. */
  async lireSoldesClient(idUtilisateur: string): Promise<SoldeClient[]> {
    const lignes = await this.sequelize.query<SoldeClient>(
      `SELECT k.symbole,
              SUM(IF(c.type = 'clientDisponible', s.solde, 0)) AS disponible,
              SUM(IF(c.type = 'clientBloque', s.solde, 0)) AS enAttente
       FROM comptesRegistre c
       JOIN soldesComptes s ON s.idCompteRegistre = c.idCompteRegistre
       JOIN cryptomonnaies k ON k.idCrypto = c.idCrypto
       WHERE c.idUtilisateur = :idUtilisateur AND c.type IN ('clientDisponible', 'clientBloque')
       GROUP BY k.symbole`,
      { type: QueryTypes.SELECT, replacements: { idUtilisateur } },
    );
    return lignes.map(({ symbole, disponible, enAttente }) => ({
      symbole,
      disponible: normaliserDecimal(disponible),
      enAttente: normaliserDecimal(enAttente),
    }));
  }

  /** Gains de parrainage disponibles, dans la devise demandée. */
  async lireGainsParrainage(idUtilisateur: string, codeDevise: string): Promise<string> {
    const [ligne] = await this.sequelize.query<{ solde: string }>(
      `SELECT s.solde FROM comptesRegistre c JOIN soldesComptes s ON s.idCompteRegistre = c.idCompteRegistre
       WHERE c.idUtilisateur = :idUtilisateur AND c.type = 'clientParrainage' AND c.codeDevise = :codeDevise`,
      { type: QueryTypes.SELECT, replacements: { idUtilisateur, codeDevise } },
    );
    return normaliserDecimal(ligne?.solde ?? '0');
  }

  /** Contrôle nocturne : les soldes tenus à jour doivent toujours se retrouver à partir des écritures. */
  async controler(): Promise<Anomalies> {
    const lire = async (sql: string) =>
      (await this.sequelize.query<{ id: string }>(sql, { type: QueryTypes.SELECT })).map(({ id }) => String(id));
    return {
      comptesEnEcart: await lire(
        `SELECT c.idCompteRegistre AS id FROM comptesRegistre c
         LEFT JOIN soldesComptes s ON s.idCompteRegistre = c.idCompteRegistre
         LEFT JOIN vueSoldesRecalcules v ON v.idCompteRegistre = c.idCompteRegistre
         WHERE COALESCE(s.solde, 0) <> COALESCE(v.soldeRecalcule, 0) ORDER BY id`,
      ),
      comptesNegatifs: await lire(
        `SELECT c.idCompteRegistre AS id FROM comptesRegistre c
         JOIN soldesComptes s ON s.idCompteRegistre = c.idCompteRegistre
         WHERE c.type IN ('clientDisponible', 'clientBloque', 'clientParrainage') AND s.solde < 0 ORDER BY id`,
      ),
      transactionsDesequilibrees: await lire(
        `SELECT DISTINCT e.idTransactionRegistre AS id FROM ecrituresRegistre e
         JOIN comptesRegistre c ON c.idCompteRegistre = e.idCompteRegistre
         GROUP BY e.idTransactionRegistre, c.idCrypto, c.codeDevise
         HAVING SUM(IF(e.sens = 'credit', e.montant, -e.montant)) <> 0 ORDER BY id`,
      ),
    };
  }

  /** Lit les comptes et ouvre ceux qui manquent. */
  private async ouvrirComptes(identites: Identite[], transaction: Transaction) {
    const comptes = new Map<string, CompteRegistre>();
    const lireManquants = async () => {
      const manquants: Identite[] = [];
      for (const identite of new Map(identites.map((i) => [cleCompte(i), i])).values()) {
        if (comptes.has(cleCompte(identite))) continue;
        const compte = await CompteRegistre.findOne({ where: { ...identite }, transaction });
        if (compte) comptes.set(cleCompte(identite), compte);
        else manquants.push(identite);
      }
      return manquants;
    };
    if ((await lireManquants()).length === 0) return comptes;

    // Une seule ouverture à la fois, avant tout verrou sur un solde : deux premières écritures simultanées
    // ne créent qu'un compte et ne s'interbloquent pas.
    await Verrou.findOne({
      where: { code: 'registre' },
      transaction,
      lock: transaction.LOCK.UPDATE,
      rejectOnEmpty: true,
    });
    for (const identite of await lireManquants()) {
      const compte = await CompteRegistre.create(identite, { transaction });
      await SoldeCompte.create({ idCompteRegistre: compte.idCompteRegistre }, { transaction });
      comptes.set(cleCompte(identite), compte);
    }
    return comptes;
  }
}
