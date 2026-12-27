import { DataTypes, Op, type Model, type ModelStatic, type Transaction, type WhereOptions } from 'sequelize';
import {
  AdresseReserve,
  CompteMarchand,
  Cryptomonnaie,
  CryptoReseau,
  Devise,
  NiveauVerification,
  OperateurMobileMoney,
  OperateurPays,
  Pays,
  Reseau,
  TauxChange,
} from '../../db/models';
import { estAdresseValide } from '../../lib/adresses';
import { estSuperieur, normaliserDecimal } from '../../lib/argent';
import { ErreurMetier } from '../../lib/erreurs';
import type { EntiteReferentiel } from './demandes.schema';
import type { Section } from './parametres';

export type Valeurs = Record<string, unknown>;

interface Etat {
  /** Vide pour une création. */
  idEntite: string | null;
  /** Ligne telle qu'elle sera une fois le changement appliqué. */
  ligne: Valeurs;
  changements: Valeurs;
}

interface Referentiel {
  modele: ModelStatic<Model>;
  cle: string;
  section: Section;
  permission: string;
  /** Lignes dont dépend une création : champ, modèle visé. */
  references?: Record<string, ModelStatic<Model>>;
  /** Champs dont la combinaison est unique. */
  unicite?: string[];
  /** Valeurs ajoutées à toute création. */
  initiales?: Valeurs;
  /** Données personnelles : absentes du journal d'audit, qui ne peut pas être corrigé. */
  champsMasques?: string[];
  nommer: (ligne: Valeurs, transaction?: Transaction) => Promise<string> | string;
  verifier?: (etat: Etat, transaction: Transaction) => Promise<void> | void;
  /** Effets sur d'autres lignes. Renvoie ce qui doit être ajouté au journal d'audit. */
  completer?: (idEntite: string, ligne: Valeurs, transaction: Transaction) => Promise<Valeurs>;
}

export const erreurValidation = (champ: string, message: string) =>
  new ErreurMetier(422, 'VALIDATION_ECHOUEE', 'Certaines informations sont invalides.', {
    details: { champs: { [champ]: [message] } },
  });

const id = (valeur: unknown) => String(valeur);

async function nommerOperateur(idOperateurPays: string, transaction?: Transaction): Promise<string> {
  const lien = await OperateurPays.findByPk(idOperateurPays, { transaction, rejectOnEmpty: true });
  return nommerLien(lien, transaction);
}

async function nommerLien(
  { idPays, idOperateur }: { idPays?: unknown; idOperateur?: unknown },
  transaction?: Transaction,
): Promise<string> {
  const pays = await Pays.findByPk(id(idPays), { transaction, rejectOnEmpty: true });
  const operateur = await OperateurMobileMoney.findByPk(id(idOperateur), { transaction, rejectOnEmpty: true });
  return `${operateur.nom} · ${pays.nom}`;
}

async function lireCouple(
  { idCrypto, idReseau }: { idCrypto?: unknown; idReseau?: unknown },
  transaction?: Transaction,
) {
  const crypto = await Cryptomonnaie.findByPk(id(idCrypto), { transaction, rejectOnEmpty: true });
  const reseau = await Reseau.findByPk(id(idReseau), { transaction, rejectOnEmpty: true });
  return { nom: `${crypto.symbole} · ${reseau.code}`, codeReseau: reseau.code };
}

const lireCryptoReseau = (idCryptoReseau: unknown, transaction?: Transaction) =>
  CryptoReseau.findByPk(id(idCryptoReseau), { transaction, rejectOnEmpty: true });

/** Un seul compte ou une seule adresse sert aux nouvelles opérations : l'ancien est désactivé. */
async function remplacer<M extends Model>(
  modele: ModelStatic<M>,
  cle: string,
  etat: string,
  groupe: string,
  idEntite: string,
  ligne: Valeurs,
  transaction: Transaction,
): Promise<Valeurs> {
  if (ligne[etat] !== true) return {};
  const where = { [groupe]: ligne[groupe], [etat]: true, [cle]: { [Op.ne]: idEntite } } as WhereOptions;
  const anciens = await modele.findAll({ where, transaction });
  for (const ancien of anciens) await ancien.update({ [etat]: false }, { transaction });
  return anciens.length > 0 ? { remplace: anciens.map((ancien) => String(ancien.get(cle))) } : {};
}

export const REFERENTIELS: Record<EntiteReferentiel, Referentiel> = {
  devises: {
    modele: Devise,
    cle: 'idDevise',
    section: 'tauxFrais',
    permission: 'configuration.fraisLimites',
    nommer: ({ nom }) => `1 USD · ${id(nom)}`,
    verifier: ({ ligne }) => {
      if (ligne.code === 'USD') throw erreurValidation('unitesParUsd', 'Le taux du dollar ne change pas');
    },
  },
  pays: {
    modele: Pays,
    cle: 'idPays',
    section: 'paysOperateurs',
    permission: 'configuration.paysReseaux',
    nommer: ({ nom }) => id(nom),
  },
  operateursMobileMoney: {
    modele: OperateurMobileMoney,
    cle: 'idOperateur',
    section: 'paysOperateurs',
    permission: 'configuration.paysReseaux',
    unicite: ['code'],
    nommer: ({ nom }) => id(nom),
  },
  operateursPays: {
    modele: OperateurPays,
    cle: 'idOperateurPays',
    section: 'paysOperateurs',
    permission: 'configuration.paysReseaux',
    references: { idPays: Pays, idOperateur: OperateurMobileMoney },
    unicite: ['idPays', 'idOperateur'],
    nommer: nommerLien,
    verifier: ({ ligne: { montantMinimum, montantMaximum } }) => {
      if (montantMinimum && montantMaximum && estSuperieur(id(montantMinimum), id(montantMaximum))) {
        throw erreurValidation('montantMaximum', 'Le maximum doit être supérieur au minimum');
      }
    },
  },
  comptesMarchands: {
    modele: CompteMarchand,
    cle: 'idCompteMarchand',
    section: 'moyensPaiement',
    permission: 'finance.moyensPaiement',
    references: { idOperateurPays: OperateurPays },
    unicite: ['idOperateurPays', 'numero'],
    champsMasques: ['nomTitulaire'],
    nommer: async ({ idOperateurPays, numero }, transaction) =>
      `${await nommerOperateur(id(idOperateurPays), transaction)} · ${id(numero)}`,
    completer: (...etat) =>
      remplacer(CompteMarchand, 'idCompteMarchand', 'estActif', 'idOperateurPays', ...etat),
  },
  cryptomonnaies: {
    modele: Cryptomonnaie,
    cle: 'idCrypto',
    section: 'cryptosReseaux',
    permission: 'configuration.paysReseaux',
    unicite: ['symbole'],
    nommer: ({ nom, symbole }) => `${id(nom)} (${id(symbole)})`,
  },
  reseaux: {
    modele: Reseau,
    cle: 'idReseau',
    section: 'cryptosReseaux',
    permission: 'configuration.paysReseaux',
    unicite: ['code'],
    nommer: ({ nom }) => id(nom),
  },
  cryptoReseaux: {
    modele: CryptoReseau,
    cle: 'idCryptoReseau',
    section: 'cryptosReseaux',
    permission: 'configuration.paysReseaux',
    references: { idCrypto: Cryptomonnaie, idReseau: Reseau },
    unicite: ['idCrypto', 'idReseau'],
    nommer: async (ligne, transaction) => (await lireCouple(ligne, transaction)).nom,
    verifier: async ({ idEntite, changements }, transaction) => {
      if (!idEntite || changements.estActif !== true) return;
      const adresse = await AdresseReserve.findOne({
        where: { idCryptoReseau: idEntite, estActive: true, dateDerniereVerification: { [Op.ne]: null } },
        transaction,
      });
      if (!adresse) {
        throw new ErreurMetier(
          409,
          'ADRESSE_RESERVE_REQUISE',
          'Activer un réseau exige une adresse de réserve active et testée.',
        );
      }
    },
  },
  adressesReserve: {
    modele: AdresseReserve,
    cle: 'idAdresseReserve',
    section: 'moyensPaiement',
    permission: 'finance.moyensPaiement',
    references: { idCryptoReseau: CryptoReseau },
    unicite: ['adresse'],
    initiales: { estActive: false },
    nommer: async ({ idCryptoReseau, libelle }, transaction) => {
      const { nom } = await lireCouple(await lireCryptoReseau(idCryptoReseau, transaction), transaction);
      return `${nom} · ${id(libelle)}`;
    },
    verifier: async ({ idEntite, ligne, changements }, transaction) => {
      const lien = await lireCryptoReseau(ligne.idCryptoReseau, transaction);
      const { codeReseau } = await lireCouple(lien, transaction);
      if (!idEntite && !estAdresseValide(codeReseau, id(ligne.adresse))) {
        throw erreurValidation('adresse', `Adresse invalide pour le réseau ${codeReseau}`);
      }
      if (changements.estActive === true && !ligne.dateDerniereVerification) {
        throw new ErreurMetier(
          409,
          'ADRESSE_NON_TESTEE',
          "Testez un envoi et une réception avec cette adresse avant de l'activer.",
        );
      }
      if (idEntite && changements.estActive === false && lien.estActif) {
        throw new ErreurMetier(
          409,
          'ADRESSE_EN_SERVICE',
          "Ce réseau est ouvert aux clients : activez une autre adresse, elle remplacera celle-ci.",
        );
      }
    },
    completer: (...etat) =>
      remplacer(AdresseReserve, 'idAdresseReserve', 'estActive', 'idCryptoReseau', ...etat),
  },
  niveauxVerification: {
    modele: NiveauVerification,
    cle: 'idNiveauVerification',
    section: 'reglesLimites',
    permission: 'configuration.fraisLimites',
    nommer: ({ libelle }) => `Plafonds · ${id(libelle)}`,
  },
};

/** Taux en vigueur d'une devise : le plus récent dont la date d'effet est passée. */
export const lireTaux = (idDevise: string, transaction?: Transaction) =>
  TauxChange.findOne({
    where: { idDevise, dateEffet: { [Op.lte]: new Date() } },
    order: [
      ['dateEffet', 'DESC'],
      ['idTauxChange', 'DESC'],
    ],
    transaction,
  });

const estDecimal = (modele: ModelStatic<Model>, champ: string) =>
  modele.getAttributes()[champ]?.type instanceof DataTypes.DECIMAL;

/** Lit toutes les valeurs d'une ligne, montants normalisés, et la verrouille. */
export async function lireLigne(
  entite: EntiteReferentiel,
  idEntite: string,
  transaction: Transaction,
): Promise<Valeurs | null> {
  const { modele } = REFERENTIELS[entite];
  const ligne = await modele.findByPk(idEntite, { transaction, lock: transaction.LOCK.UPDATE });
  if (!ligne) return null;
  const valeurs: Valeurs = Object.fromEntries(
    Object.keys(modele.getAttributes()).map((champ) => {
      const valeur: unknown = ligne.get(champ);
      return [champ, typeof valeur === 'string' && estDecimal(modele, champ) ? normaliserDecimal(valeur) : valeur];
    }),
  );
  if (entite === 'devises') {
    const taux = await lireTaux(idEntite, transaction);
    valeurs.unitesParUsd = taux && normaliserDecimal(taux.unitesParUsd);
  }
  return valeurs;
}
