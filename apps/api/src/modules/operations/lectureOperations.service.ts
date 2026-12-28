import { QueryTypes, type Sequelize } from 'sequelize';
import type { z } from '../../lib/zod';
import { normaliserDecimal, soustraire } from '../../lib/argent';
import { ErreurMetier } from '../../lib/erreurs';
import { masquerNumero } from '../../lib/masquage';
import { vrai } from '../../lib/sql';
import type { FiltresOperations, schemaOperation } from './operations.schema';

type Contrat = z.output<typeof schemaOperation>;

interface Ligne {
  idOperation: string;
  reference: string;
  type: Contrat['type'];
  statut: Contrat['statut'];
  symbole: string;
  decimales: number;
  codeReseau: string | null;
  nomReseau: string | null;
  urlExplorateur: string | null;
  confirmationsRequises: number | null;
  montantCrypto: string;
  montantFiat: string | null;
  codeDevise: string | null;
  symboleCible: string | null;
  decimalesCible: number | null;
  montantCible: string | null;
  tauxConversion: string | null;
  coursApplique: string | null;
  pourcentageFrais: string;
  montantFrais: string;
  uniteFrais: string;
  montantTotal: string;
  operateur: string | null;
  numero: string | null;
  prenomDestinataire: string | null;
  nomDestinataire: string | null;
  prenomExpediteur: string;
  nomExpediteur: string;
  estRecu: number | string;
  viaPortefeuille: number | string | null;
  numeroMarchand: string | null;
  titulaireMarchand: string | null;
  instructionsPaiement: string | null;
  idTransaction: string | null;
  aPreuve: number | string;
  message: string | null;
  adresse: string | null;
  txid: string | null;
  confirmations: number | null;
  motifEchec: string | null;
  dateCreation: Date;
  dateExpiration: Date | null;
  dateFin: Date | null;
}

const SELECTION = `
  SELECT o.idOperation, o.reference, o.type, o.statut, c.symbole, c.decimales,
         r.code AS codeReseau, r.nom AS nomReseau, r.urlExplorateur, cr.confirmationsRequises,
         o.montantCrypto, o.montantFiat, o.codeDevise,
         cc.symbole AS symboleCible, cc.decimales AS decimalesCible, dc.montantCible, dc.tauxConversion,
         o.coursApplique, o.pourcentageFrais, o.montantFrais, o.uniteFrais, o.montantTotal,
         om.nom AS operateur, cm.numero, ud.prenom AS prenomDestinataire, ud.nom AS nomDestinataire, de.message,
         ue.prenom AS prenomExpediteur, ue.nom AS nomExpediteur, o.idUtilisateur <> :idUtilisateur AS estRecu,
         COALESCE(da.versPortefeuilleInterne, dv.depuisPortefeuilleInterne) AS viaPortefeuille,
         ma.numero AS numeroMarchand, ma.nomTitulaire AS titulaireMarchand, op.instructionsPaiement,
         da.idTransactionMobileMoney AS idTransaction, da.idFichierPreuve IS NOT NULL AS aPreuve,
         COALESCE(da.adresseReception, dv.adresseEnvoi, ad.adresse, dr.adresseDestination) AS adresse,
         COALESCE(da.txidEnvoi, dv.txidReception, dd.txid, dr.txid) AS txid,
         COALESCE(dv.confirmations, dd.confirmations) AS confirmations,
         o.motifEchec, o.dateCreation, o.dateExpiration, o.dateFin
  FROM operations o
  JOIN utilisateurs ue ON ue.idUtilisateur = o.idUtilisateur
  JOIN cryptomonnaies c ON c.idCrypto = o.idCrypto
  LEFT JOIN cryptoReseaux cr ON cr.idCryptoReseau = o.idCryptoReseau
  LEFT JOIN reseaux r ON r.idReseau = cr.idReseau
  LEFT JOIN detailsAchats da ON da.idOperation = o.idOperation
  LEFT JOIN detailsVentes dv ON dv.idOperation = o.idOperation
  LEFT JOIN comptesMobileMoney cm ON cm.idCompteMobileMoney = COALESCE(da.idCompteMobileMoney, dv.idCompteMobileMoney)
  LEFT JOIN comptesMarchands ma ON ma.idCompteMarchand = da.idCompteMarchand
  LEFT JOIN operateursPays op ON op.idOperateurPays = cm.idOperateurPays
  LEFT JOIN operateursMobileMoney om ON om.idOperateur = op.idOperateur
  LEFT JOIN detailsConversions dc ON dc.idOperation = o.idOperation
  LEFT JOIN cryptomonnaies cc ON cc.idCrypto = dc.idCryptoCible
  LEFT JOIN detailsEnvois de ON de.idOperation = o.idOperation
  LEFT JOIN utilisateurs ud ON ud.idUtilisateur = de.idUtilisateurDestinataire
  LEFT JOIN detailsDepots dd ON dd.idOperation = o.idOperation
  LEFT JOIN adressesDepotClients ad ON ad.idAdresseDepot = dd.idAdresseDepot
  LEFT JOIN detailsRetraits dr ON dr.idOperation = o.idOperation`;

/** Les opérations du client, et les envois qu'il a reçus. */
const VISIBLES = `(o.idUtilisateur = :idUtilisateur OR (o.statut = 'termine' AND o.idOperation IN
  (SELECT recu.idOperation FROM detailsEnvois recu WHERE recu.idUtilisateurDestinataire = :idUtilisateur)))`;

const decimal = (valeur: string | null) => valeur && normaliserDecimal(valeur);

/** Activité d'un client. Chaque lecture est limitée à ses opérations et à ses envois reçus. */
export class ServiceLectureOperations {
  constructor(private readonly sequelize: Sequelize) {}

  async lister(idUtilisateur: string, filtres: FiltresOperations) {
    const { type, statut, symbole, dateDebut, dateFin, recherche, curseur, limite } = filtres;
    const conditions = [
      VISIBLES,
      type && 'o.type IN (:type)',
      statut && 'o.statut IN (:statut)',
      symbole && 'c.symbole = :symbole',
      dateDebut && 'o.dateCreation >= :dateDebut',
      dateFin && 'o.dateCreation < :dateFin',
      recherche && '(o.reference LIKE :debutReference OR c.symbole = :recherche)',
    ].filter((condition) => condition !== undefined);
    const ou = conditions.join(' AND ');
    const replacements = { ...filtres, idUtilisateur, debutReference: `${recherche ?? ''}%`, nombre: limite + 1 };

    const [lignes, comptes] = await Promise.all([
      this.sequelize.query<Ligne>(
        `${SELECTION} WHERE ${ou} ${curseur ? 'AND o.idOperation < :curseur' : ''}
         ORDER BY o.idOperation DESC LIMIT :nombre`,
        { type: QueryTypes.SELECT, replacements },
      ),
      this.sequelize.query<{ total: string | number }>(
        `SELECT COUNT(*) AS total FROM operations o JOIN cryptomonnaies c ON c.idCrypto = o.idCrypto WHERE ${ou}`,
        { type: QueryTypes.SELECT, replacements },
      ),
    ]);
    const page = lignes.slice(0, limite);
    return {
      donnees: page.map(presenter),
      total: Number(comptes[0]?.total ?? 0),
      curseurSuivant: lignes.length > limite ? String(page.at(-1)?.idOperation) : null,
    };
  }

  /** L'opération d'un autre client est introuvable, comme une référence inconnue. */
  async lire(idUtilisateur: string, reference: string) {
    const [ligne] = await this.sequelize.query<Ligne>(
      `${SELECTION} WHERE ${VISIBLES} AND o.reference = :reference`,
      { type: QueryTypes.SELECT, replacements: { idUtilisateur, reference } },
    );
    if (!ligne) throw new ErreurMetier(404, 'RESSOURCE_INTROUVABLE', 'Cette opération est introuvable.');
    const etapes = await this.sequelize.query<Contrat['etapes'][number] & { date: Date }>(
      `SELECT statutNouveau AS statut, auteur, commentaire, dateCreation AS date FROM etapesOperations
       WHERE idOperation = :idOperation ORDER BY dateCreation, idEtapeOperation`,
      { type: QueryTypes.SELECT, replacements: { idOperation: ligne.idOperation } },
    );
    const { txid, urlExplorateur, numero, numeroMarchand, titulaireMarchand } = ligne;
    return {
      ...presenter(ligne),
      pourcentageFrais: vrai(ligne.estRecu) ? '0' : normaliserDecimal(ligne.pourcentageFrais),
      coursApplique: decimal(ligne.coursApplique),
      tauxConversion: decimal(ligne.tauxConversion),
      numeroMasque: numero && masquerNumero(numero),
      adresse: ligne.adresse,
      txid,
      lienExplorateur: txid && urlExplorateur ? urlExplorateur.replace('{txid}', encodeURIComponent(txid)) : null,
      confirmations: ligne.confirmations,
      confirmationsRequises: ligne.confirmations === null ? null : ligne.confirmationsRequises,
      message: ligne.message,
      viaPortefeuille: ligne.viaPortefeuille === null ? null : vrai(ligne.viaPortefeuille),
      paiement:
        numeroMarchand && titulaireMarchand
          ? {
              numeroMarchand,
              titulaire: titulaireMarchand,
              instructions: ligne.instructionsPaiement,
              idTransaction: ligne.idTransaction,
              preuveEnvoyee: vrai(ligne.aPreuve),
            }
          : null,
      dateFin: ligne.dateFin,
      etapes,
    };
  }
}

function presenter(l: Ligne) {
  const estRecu = vrai(l.estRecu);
  const abreger = (prenom: string, nom: string | null) => `${prenom} ${nom?.charAt(0) ?? ''}.`;
  const destinataire = l.prenomDestinataire && abreger(l.prenomDestinataire, l.nomDestinataire);
  const montantCrypto = normaliserDecimal(l.montantCrypto);
  // Celui qui reçoit ne paie pas de frais : ceux de l'expéditeur ne lui sont pas montrés.
  const montantFrais = estRecu ? '0' : normaliserDecimal(l.montantFrais);
  const montantTotal = estRecu ? montantCrypto : normaliserDecimal(l.montantTotal);
  const recu = {
    vente: { montantRecu: decimal(l.montantFiat) ?? '0', uniteRecue: l.codeDevise ?? '' },
    conversion: { montantRecu: decimal(l.montantCible) ?? '0', uniteRecue: l.symboleCible ?? '' },
    retrait: { montantRecu: soustraire(montantTotal, montantFrais), uniteRecue: l.symbole },
  };
  return {
    reference: l.reference,
    type: l.type,
    statut: l.statut,
    symbole: l.symbole,
    decimales: l.decimales,
    reseau: l.codeReseau && l.nomReseau ? { code: l.codeReseau, nom: l.nomReseau } : null,
    montantCrypto,
    montantFiat: decimal(l.montantFiat),
    codeDevise: l.codeDevise,
    cible:
      l.symboleCible && l.montantCible && l.decimalesCible !== null
        ? { symbole: l.symboleCible, decimales: l.decimalesCible, montant: normaliserDecimal(l.montantCible) }
        : null,
    montantFrais,
    uniteFrais: l.uniteFrais,
    montantTotal,
    ...(l.type === 'vente' || l.type === 'conversion' || l.type === 'retrait'
      ? recu[l.type]
      : { montantRecu: montantCrypto, uniteRecue: l.symbole }),
    estRecu,
    tiers: l.operateur ?? (estRecu ? abreger(l.prenomExpediteur, l.nomExpediteur) : destinataire),
    motifEchec: l.motifEchec,
    dateCreation: l.dateCreation,
    dateExpiration: l.dateExpiration,
  };
}
