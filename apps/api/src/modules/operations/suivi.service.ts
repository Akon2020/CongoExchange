import { QueryTypes, type Sequelize } from 'sequelize';
import { ControleOperation, type StatutOperation, type TypeOperation } from '../../db/models';
import { multiplier, normaliserDecimal, soustraire } from '../../lib/argent';
import { ErreurMetier } from '../../lib/erreurs';
import { masquerNumero } from '../../lib/masquage';
import { vrai } from '../../lib/sql';
import type { ServiceConfiguration } from '../configuration/configuration.service';
import type { CodeControle } from './controles';
import { JOUR_MS, MINUTE_MS } from './plafonds';
import type { FiltresSuivi } from './suivi.schema';

type Booleen = number | string;

interface Ligne {
  idOperation: string;
  reference: string;
  type: TypeOperation;
  statut: StatutOperation;
  symbole: string;
  decimales: number;
  codeReseau: string | null;
  nomReseau: string | null;
  urlExplorateur: string | null;
  confirmationsRequises: number | null;
  montantCrypto: string;
  montantFiat: string | null;
  codeDevise: string | null;
  coursApplique: string | null;
  pourcentageFrais: string;
  montantFrais: string;
  uniteFrais: string;
  montantTotal: string;
  idUtilisateur: string;
  prenom: string;
  nom: string;
  niveauVerification: number;
  dateInscription: Date;
  dateCreation: Date;
  dateArrivee: Date | null;
  dateFin: Date | null;
  motifEchec: string | null;
  adresse: string | null;
  txid: string | null;
  codeOperateur: string | null;
  nomOperateur: string | null;
  couleurMarque: string | null;
  numero: string | null;
  nomTitulaire: string | null;
  numeroMarchand: string | null;
  viaPortefeuille: Booleen | null;
  cryptosRecues: Booleen;
  idTransaction: string | null;
  dateDeclaration: Date | null;
  aPreuve: Booleen;
  confirmations: number | null;
  idMembreAssigne: string | null;
  nomAssigne: string | null;
  exigeSuperAdmin: Booleen | null;
  dateConfirmationCode: Date | null;
  idMembre1: string | null;
  nomMembre1: string | null;
  dateValidation1: Date | null;
  idMembre2: string | null;
  nomMembre2: string | null;
  dateValidation2: Date | null;
  idDestinataire: string | null;
  prenomDestinataire: string | null;
  nomDestinataire: string | null;
  niveauDestinataire: number | null;
  estBloque: Booleen | null;
  message: string | null;
}

/** Une opération entre dans la file quand le client a fini sa part : elle y attend depuis cette étape. */
const ARRIVEE = `(SELECT MIN(e.dateCreation) FROM etapesOperations e WHERE e.idOperation = o.idOperation
  AND e.statutNouveau IN ('paiementDeclare', 'enVerification'))`;

const TABLES = `
  FROM operations o
  JOIN utilisateurs u ON u.idUtilisateur = o.idUtilisateur
  JOIN cryptomonnaies c ON c.idCrypto = o.idCrypto
  LEFT JOIN cryptoReseaux cr ON cr.idCryptoReseau = o.idCryptoReseau
  LEFT JOIN reseaux r ON r.idReseau = cr.idReseau
  LEFT JOIN detailsAchats da ON da.idOperation = o.idOperation
  LEFT JOIN detailsVentes dv ON dv.idOperation = o.idOperation
  LEFT JOIN comptesMobileMoney cm ON cm.idCompteMobileMoney = COALESCE(da.idCompteMobileMoney, dv.idCompteMobileMoney)
  LEFT JOIN comptesMarchands ma ON ma.idCompteMarchand = COALESCE(da.idCompteMarchand, dv.idCompteMarchand)
  LEFT JOIN operateursPays op ON op.idOperateurPays = cm.idOperateurPays
  LEFT JOIN operateursMobileMoney om ON om.idOperateur = op.idOperateur
  LEFT JOIN membresEquipe mm ON mm.idMembre = o.idMembreAssigne
  LEFT JOIN detailsRetraits dr ON dr.idOperation = o.idOperation
  LEFT JOIN membresEquipe m1 ON m1.idMembre = dr.idMembreValidation1
  LEFT JOIN membresEquipe m2 ON m2.idMembre = dr.idMembreValidation2
  LEFT JOIN detailsEnvois de ON de.idOperation = o.idOperation
  LEFT JOIN utilisateurs ud ON ud.idUtilisateur = de.idUtilisateurDestinataire`;

const SELECTION = `
  SELECT o.idOperation, o.reference, o.type, o.statut, c.symbole, c.decimales, r.code AS codeReseau, r.nom AS nomReseau,
         r.urlExplorateur, cr.confirmationsRequises, o.montantCrypto, o.montantFiat, o.codeDevise, o.coursApplique,
         o.pourcentageFrais, o.montantFrais, o.uniteFrais, o.montantTotal,
         u.idUtilisateur, u.prenom, u.nom, u.niveauVerification, u.dateInscription,
         o.dateCreation, ${ARRIVEE} AS dateArrivee, o.dateFin, o.motifEchec,
         COALESCE(da.adresseReception, dv.adresseEnvoi, dr.adresseDestination) AS adresse,
         COALESCE(da.txidEnvoi, dv.txidReception, dr.txid) AS txid,
         om.code AS codeOperateur, om.nom AS nomOperateur, om.couleurMarque, cm.numero, cm.nomTitulaire,
         ma.numero AS numeroMarchand, COALESCE(da.versPortefeuilleInterne, dv.depuisPortefeuilleInterne) AS viaPortefeuille,
         (dv.depuisPortefeuilleInterne = 1 OR EXISTS (SELECT 1 FROM controlesOperations co
           WHERE co.idOperation = o.idOperation AND co.code = 'cryptosRecues' AND co.estValide = 1)) AS cryptosRecues,
         COALESCE(da.idTransactionMobileMoney, dv.idTransactionPaiement) AS idTransaction,
         da.dateDeclarationPaiement AS dateDeclaration,
         COALESCE(da.idFichierPreuve, dv.idFichierPreuve) IS NOT NULL AS aPreuve, dv.confirmations,
         o.idMembreAssigne, mm.nomComplet AS nomAssigne, dr.exigeSuperAdmin, dr.dateConfirmationCode,
         m1.idMembre AS idMembre1, m1.nomComplet AS nomMembre1, dr.dateValidation1,
         m2.idMembre AS idMembre2, m2.nomComplet AS nomMembre2, dr.dateValidation2,
         ud.idUtilisateur AS idDestinataire, ud.prenom AS prenomDestinataire, ud.nom AS nomDestinataire,
         ud.niveauVerification AS niveauDestinataire, de.estBloquePourControle AS estBloque, de.message
  ${TABLES}`;

const ORDRES_OUVERTS = `o.statut IN ('paiementDeclare', 'enVerification')`;
const DU_JOUR = 'o.dateFin >= :debutJour';
const VUES: Record<FiltresSuivi['vue'], string[]> = {
  aTraiter: [ORDRES_OUVERTS],
  aMoi: [ORDRES_OUVERTS, 'o.idMembreAssigne = :idMembre'],
  enRetard: [ORDRES_OUVERTS, `${ARRIVEE} < :limiteRetard`],
  aApprouver: [`o.statut = 'enVerification'`],
  aEnvoyer: [`o.statut = 'enTraitement'`],
  bloques: [`o.statut = 'enVerification'`],
  traites: [`o.statut IN ('termine', 'echoue')`, DU_JOUR],
  tous: [],
};
/** Une file se lit de la plus ancienne à la plus récente ; un historique, dans l'autre sens. */
const HISTORIQUES: readonly FiltresSuivi['vue'][] = ['traites', 'tous'];

const minuit = () => new Date(new Date().setUTCHours(0, 0, 0, 0));

/** Opérations vues par l'équipe : files, chiffres et détail. */
export class ServiceSuiviOperations {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly configuration: ServiceConfiguration,
  ) {}

  listerOrdres = (filtres: FiltresSuivi, idMembre: string) =>
    this.lister(['achat', 'vente'], filtres, presenterOrdre, idMembre);
  listerRetraits = (filtres: FiltresSuivi) => this.lister(['retrait'], filtres, presenterRetrait);
  listerEnvois = (filtres: FiltresSuivi) => this.lister(['envoi'], filtres, presenterEnvoi);

  async resumerOrdres(idMembre: string, debutJour = minuit()) {
    const delaiCibleMinutes = await this.configuration.lire('ordres.delaiCibleMinutes');
    const veille = new Date(debutJour.getTime() - JOUR_MS);
    const delai = `TIMESTAMPDIFF(SECOND, ${ARRIVEE}, o.dateFin)`;
    const [ligne] = await this.sequelize.query<Record<string, string | null>>(
      `SELECT
         (SELECT COUNT(*) FROM operations o WHERE o.type IN ('achat', 'vente') AND ${VUES.aTraiter.join(' AND ')}) AS aTraiter,
         (SELECT COUNT(*) FROM operations o WHERE o.type IN ('achat', 'vente') AND ${VUES.aMoi.join(' AND ')}) AS aMoi,
         (SELECT COUNT(*) FROM operations o WHERE o.type IN ('achat', 'vente') AND ${VUES.enRetard.join(' AND ')}) AS enRetard,
         (SELECT COUNT(*) FROM operations o WHERE o.type IN ('achat', 'vente') AND ${VUES.traites.join(' AND ')}) AS traites,
         (SELECT AVG(${delai}) FROM operations o
          WHERE o.type IN ('achat', 'vente') AND ${VUES.traites.join(' AND ')}) AS delai,
         (SELECT AVG(${delai}) FROM operations o WHERE o.type IN ('achat', 'vente') AND o.statut IN ('termine', 'echoue')
          AND o.dateFin >= :veille AND o.dateFin < :debutJour) AS delaiVeille`,
      {
        type: QueryTypes.SELECT,
        replacements: { idMembre, debutJour, veille, limiteRetard: limiteRetard(delaiCibleMinutes) },
      },
    );
    const minutes = (secondes: string | null | undefined) =>
      secondes == null ? null : Math.round(Number(secondes) / 60);
    return {
      aTraiter: Number(ligne?.aTraiter ?? 0),
      aMoi: Number(ligne?.aMoi ?? 0),
      enRetard: Number(ligne?.enRetard ?? 0),
      traites: Number(ligne?.traites ?? 0),
      delaiMoyenMinutes: minutes(ligne?.delai),
      delaiMoyenVeilleMinutes: minutes(ligne?.delaiVeille),
      delaiCibleMinutes,
    };
  }

  async resumerRetraits() {
    const [ligne] = await this.sequelize.query<Record<string, string | null>>(
      `SELECT SUM(o.statut = 'enVerification') AS aApprouver, SUM(o.statut = 'enTraitement') AS aEnvoyer
       FROM operations o WHERE o.type = 'retrait' AND o.statut IN ('enVerification', 'enTraitement')`,
      { type: QueryTypes.SELECT },
    );
    return {
      aApprouver: Number(ligne?.aApprouver ?? 0),
      aEnvoyer: Number(ligne?.aEnvoyer ?? 0),
      seuilSuperAdmin: await this.configuration.lire('retraits.seuilSuperAdmin'),
    };
  }

  /** Les cryptos envoyées peuvent être différentes : volume et frais sont comptés en USD, au cours de chaque envoi. */
  async resumerEnvois(debutJour = minuit()) {
    const [ligne] = await this.sequelize.query<Record<string, string | null>>(
      `SELECT SUM(o.statut = 'termine') AS nombre,
              CAST(ROUND(SUM(IF(o.statut = 'termine', o.montantCrypto * o.coursApplique, 0)), 2) AS CHAR) AS volume,
              CAST(ROUND(SUM(IF(o.statut = 'termine', o.montantFrais * o.coursApplique, 0)), 2) AS CHAR) AS frais,
              SUM(o.statut = 'enVerification') AS bloques
       FROM operations o
       WHERE o.type = 'envoi' AND ((o.statut = 'termine' AND ${DU_JOUR}) OR o.statut = 'enVerification')`,
      { type: QueryTypes.SELECT, replacements: { debutJour } },
    );
    return {
      nombre: Number(ligne?.nombre ?? 0),
      volumeUsd: normaliserDecimal(ligne?.volume ?? '0'),
      fraisUsd: normaliserDecimal(ligne?.frais ?? '0'),
      bloques: Number(ligne?.bloques ?? 0),
      seuilControle: await this.configuration.lire('envois.seuilControle'),
    };
  }

  /** Le numéro complet n'est donné qu'à qui doit contrôler ou faire le paiement. */
  async lireOrdre(reference: string, avecNumero: boolean) {
    const ligne = await this.trouver(reference, ['achat', 'vente']);
    const { idOperation } = ligne;
    const [commun, controles, doublons] = await Promise.all([
      this.detailler(ligne),
      ControleOperation.findAll({ where: { idOperation }, order: [['idControleOperation', 'ASC']] }),
      this.chercherDoublons(ligne),
    ]);
    return {
      ...presenterOrdre(ligne),
      ...commun,
      numero: avecNumero ? ligne.numero : null,
      titulaire: ligne.nomTitulaire,
      numeroMarchand: ligne.numeroMarchand,
      idTransaction: ligne.idTransaction,
      dateDeclaration: ligne.dateDeclaration,
      preuvePresente: vrai(ligne.aPreuve),
      confirmations: ligne.adresse && ligne.type === 'vente' ? ligne.confirmations : null,
      confirmationsRequises: ligne.type === 'vente' ? ligne.confirmationsRequises : null,
      controles: controles.map(({ code, libelle, estValide }) => ({ code: code as CodeControle, libelle, estValide })),
      doublons,
    };
  }

  async lireRetrait(reference: string) {
    const ligne = await this.trouver(reference, ['retrait']);
    return {
      ...(await this.detailler(ligne)),
      ...presenterRetrait(ligne),
      dateConfirmationCode: ligne.dateConfirmationCode,
    };
  }

  async lireEnvoi(reference: string) {
    const ligne = await this.trouver(reference, ['envoi']);
    return { ...presenterEnvoi(ligne), ...(await this.detailler(ligne)), message: ligne.message };
  }

  private async lister<T>(
    types: TypeOperation[],
    filtres: FiltresSuivi,
    presenter: (ligne: Ligne) => T,
    idMembre?: string,
  ): Promise<{ donnees: T[]; curseurSuivant: string | null }> {
    const { vue, type, operateur, recherche, idUtilisateur, curseur, limite, debutJour = minuit() } = filtres;
    const estHistorique = HISTORIQUES.includes(vue);
    const conditions = [
      'o.type IN (:types)',
      ...VUES[vue],
      operateur && 'om.code = :operateur',
      idUtilisateur && 'o.idUtilisateur = :idUtilisateur',
      recherche &&
        `(o.reference LIKE :debut OR u.prenom LIKE :debut OR u.nom LIKE :debut OR u.email LIKE :debut
          OR CONCAT(u.prenom, ' ', u.nom) LIKE :debut
          OR :recherche IN (da.txidEnvoi, da.idTransactionMobileMoney, dv.txidReception, dv.idTransactionPaiement, dr.txid))`,
      curseur && `o.idOperation ${estHistorique ? '<' : '>'} :curseur`,
    ].filter((condition) => condition !== undefined && condition !== '');
    const lignes = await this.sequelize.query<Ligne>(
      `${SELECTION} WHERE ${conditions.join(' AND ')}
       ORDER BY o.idOperation ${estHistorique ? 'DESC' : 'ASC'} LIMIT :nombre`,
      {
        type: QueryTypes.SELECT,
        replacements: {
          types: type ? [type] : types,
          operateur,
          recherche,
          debut: `${(recherche ?? '').replace(/[\\%_]/g, '\\$&')}%`,
          idUtilisateur,
          idMembre,
          curseur,
          debutJour,
          limiteRetard: limiteRetard(await this.configuration.lire('ordres.delaiCibleMinutes')),
          nombre: limite + 1,
        },
      },
    );
    const page = lignes.slice(0, limite);
    return {
      donnees: page.map(presenter),
      curseurSuivant: lignes.length > limite ? String(page.at(-1)?.idOperation) : null,
    };
  }

  private async trouver(reference: string, types: TypeOperation[]): Promise<Ligne> {
    const [ligne] = await this.sequelize.query<Ligne>(
      `${SELECTION} WHERE o.reference = :reference AND o.type IN (:types)`,
      { type: QueryTypes.SELECT, replacements: { reference, types } },
    );
    if (!ligne) throw new ErreurMetier(404, 'RESSOURCE_INTROUVABLE', 'Cette opération est introuvable.');
    return ligne;
  }

  private async detailler(ligne: Ligne) {
    const { idOperation, idUtilisateur, txid, urlExplorateur } = ligne;
    const [etapes, chiffres] = await Promise.all([
      this.sequelize.query<{
        statut: StatutOperation;
        auteur: 'client' | 'membre' | 'systeme';
        nomMembre: string | null;
        commentaire: string | null;
        date: Date;
      }>(
        `SELECT e.statutNouveau AS statut, e.auteur, m.nomComplet AS nomMembre, e.commentaire, e.dateCreation AS date
         FROM etapesOperations e LEFT JOIN membresEquipe m ON m.idMembre = e.idMembre
         WHERE e.idOperation = :idOperation ORDER BY e.dateCreation, e.idEtapeOperation`,
        { type: QueryTypes.SELECT, replacements: { idOperation } },
      ),
      this.sequelize.query<Record<string, string | null>>(
        `SELECT SUM(statut IN ('termine', 'confirme')) AS termines, SUM(statut IN ('annule', 'echoue')) AS annules,
                CAST(ROUND(SUM(IF(statut IN ('termine', 'confirme'), montantCrypto * coursApplique, 0)), 2) AS CHAR) AS volume
         FROM operations WHERE idUtilisateur = :idUtilisateur AND type IN ('achat', 'vente')`,
        { type: QueryTypes.SELECT, replacements: { idUtilisateur } },
      ),
    ]);
    return {
      coursApplique: ligne.coursApplique && normaliserDecimal(ligne.coursApplique),
      pourcentageFrais: normaliserDecimal(ligne.pourcentageFrais),
      adresse: ligne.adresse,
      txid,
      lienExplorateur: txid && urlExplorateur ? `${urlExplorateur}${txid}` : null,
      synthese: {
        dateInscription: ligne.dateInscription,
        ordresTermines: Number(chiffres[0]?.termines ?? 0),
        ordresAnnules: Number(chiffres[0]?.annules ?? 0),
        volumeUsd: normaliserDecimal(chiffres[0]?.volume ?? '0'),
      },
      etapes: etapes.map(({ nomMembre, ...etape }) => ({ ...etape, membre: nomMembre && abreger(nomMembre) })),
    };
  }

  /** Un même paiement déclaré sur deux ordres est le signe d'une fraude ou d'une erreur. */
  private async chercherDoublons({ idOperation, type, idTransaction, txid }: Ligne): Promise<string[]> {
    if (!idTransaction && !txid) return [];
    const lignes = await this.sequelize.query<{ reference: string }>(
      type === 'achat'
        ? `SELECT o.reference FROM detailsAchats d JOIN operations o ON o.idOperation = d.idOperation
           WHERE d.idTransactionMobileMoney = :idTransaction AND o.idOperation <> :idOperation LIMIT 10`
        : `SELECT o.reference FROM detailsVentes d JOIN operations o ON o.idOperation = d.idOperation
           WHERE d.txidReception = :txid AND o.idOperation <> :idOperation LIMIT 10`,
      { type: QueryTypes.SELECT, replacements: { idTransaction, txid, idOperation } },
    );
    return lignes.map(({ reference }) => reference);
  }
}

const limiteRetard = (minutes: number) => new Date(Date.now() - minutes * MINUTE_MS);

/** « Grâce Mapendo » devient « Grâce M. ». */
function abreger(nomComplet: string): string {
  const [prenom = '', nom] = nomComplet.split(' ');
  return nom ? `${prenom} ${nom.charAt(0)}.` : prenom;
}

const presenterMembre = (idMembre: string | null, nom: string | null) =>
  idMembre && nom ? { idMembre: String(idMembre), nom: abreger(nom) } : null;

function presenterOperation(l: Ligne) {
  return {
    reference: l.reference,
    statut: l.statut,
    symbole: l.symbole,
    decimales: l.decimales,
    reseau: l.codeReseau && l.nomReseau ? { code: l.codeReseau, nom: l.nomReseau } : null,
    montantCrypto: normaliserDecimal(l.montantCrypto),
    montantFrais: normaliserDecimal(l.montantFrais),
    uniteFrais: l.uniteFrais,
    montantTotal: normaliserDecimal(l.montantTotal),
    client: {
      idUtilisateur: String(l.idUtilisateur),
      prenom: l.prenom,
      nom: l.nom,
      estVerifie: l.niveauVerification > 0,
    },
    dateCreation: l.dateCreation,
    dateArrivee: l.dateArrivee,
    dateFin: l.dateFin,
    motifEchec: l.motifEchec,
  };
}

function presenterOrdre(l: Ligne) {
  return {
    ...presenterOperation(l),
    type: l.type as 'achat' | 'vente',
    montantFiat: l.montantFiat && normaliserDecimal(l.montantFiat),
    codeDevise: l.codeDevise,
    operateur:
      l.codeOperateur && l.nomOperateur
        ? { code: l.codeOperateur, nom: l.nomOperateur, couleurMarque: l.couleurMarque }
        : null,
    numeroMasque: l.numero && masquerNumero(l.numero),
    viaPortefeuille: vrai(l.viaPortefeuille),
    cryptosRecues: vrai(l.cryptosRecues),
    assigneA: presenterMembre(l.idMembreAssigne, l.nomAssigne),
  };
}

function presenterRetrait(l: Ligne) {
  const validations = [
    { membre: presenterMembre(l.idMembre1, l.nomMembre1), date: l.dateValidation1 },
    { membre: presenterMembre(l.idMembre2, l.nomMembre2), date: l.dateValidation2 },
  ];
  return {
    ...presenterOperation(l),
    adresse: l.adresse ?? '',
    valeurUsd: multiplier(l.montantCrypto, l.coursApplique ?? '0'),
    montantEnvoye: soustraire(l.montantTotal, l.montantFrais),
    exigeSuperAdmin: vrai(l.exigeSuperAdmin),
    validations: validations.flatMap(({ membre, date }) => (membre && date ? [{ ...membre, date }] : [])),
  };
}

function presenterEnvoi(l: Ligne) {
  return {
    ...presenterOperation(l),
    destinataire: {
      idUtilisateur: String(l.idDestinataire),
      prenom: l.prenomDestinataire ?? '',
      nom: l.nomDestinataire ?? '',
      estVerifie: (l.niveauDestinataire ?? 0) > 0,
    },
    estBloque: vrai(l.estBloque) && l.statut === 'enVerification',
  };
}
