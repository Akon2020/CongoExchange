import { AdresseReserve, Cryptomonnaie, CryptoReseau, Reseau, Utilisateur, type CoursCrypto } from '../../db/models';
import { estAdresseValide } from '../../lib/adresses';
import { diviser, estSuperieur, multiplier, normaliserDecimal, sontEgaux, tronquer } from '../../lib/argent';
import { ErreurMetier, refuserChamp } from '../../lib/erreurs';
import type { ServiceConfiguration } from '../configuration/configuration.service';
import type { ServiceCours } from '../cours/cours.service';
import {
  calculerAchat,
  calculerConversion,
  calculerEnvoi,
  calculerRetrait,
  calculerVente,
  DEVISE_ORDRES,
} from './calculs';
import type { Attendu, DemandeCotation } from './cotations.schema';
import { lireCodePays } from './plafonds';

/** Les seuils et les plafonds des paramètres sont exprimés dans cette crypto. */
export const CRYPTO_REFERENCE = 'USDT';

export interface ReseauUtilise {
  cryptoReseau: CryptoReseau;
  reseau: Reseau;
}

export interface Devis {
  type: DemandeCotation['type'];
  crypto: Cryptomonnaie;
  cible: Cryptomonnaie | null;
  reseau: ReseauUtilise | null;
  montantCrypto: string;
  /** Montant de l'achat hors frais, ou montant payé au client pour une vente. */
  montantFiat: string | null;
  montantCible: string | null;
  tauxConversion: string | null;
  coursApplique: string;
  dateCours: Date;
  pourcentageFrais: string;
  montantFrais: string;
  uniteFrais: string;
  montantTotal: string;
  uniteTotal: string;
  montantRecu: string;
  uniteRecue: string;
  /** Valeur du montant demandé en USDT, à comparer aux seuils. */
  valeurReference: string;
}

const indisponible = (symbole: string) =>
  new ErreurMetier(409, 'OPERATION_INDISPONIBLE', `Cette opération n'est pas proposée pour ${symbole}.`);

function exigerMinimum(montant: string, minimum: string, unite: string): void {
  if (estSuperieur(minimum, montant)) {
    throw new ErreurMetier(422, 'MONTANT_TROP_FAIBLE', `Le montant minimum est de ${minimum} ${unite}.`, {
      details: { minimum, unite },
    });
  }
}

function exigerMaximum(montant: string, limite: string, unite: string): void {
  if (estSuperieur(montant, limite)) {
    throw new ErreurMetier(422, 'MONTANT_TROP_ELEVE', `Le montant maximum est de ${limite} ${unite}.`, {
      details: { maximum: limite, unite },
    });
  }
}

export const exigerLimites = (montant: string, minimum: string | null, limite: string | null, unite: string) => {
  if (minimum) exigerMinimum(montant, normaliserDecimal(minimum), unite);
  if (limite) exigerMaximum(montant, normaliserDecimal(limite), unite);
};

/** Le client a confirmé des montants : ils ne doivent pas avoir changé entre-temps. */
export function exigerAttendu({ montantTotal, montantRecu }: Devis, attendu: Attendu): void {
  if (!sontEgaux(montantTotal, attendu.montantTotal) || !sontEgaux(montantRecu, attendu.montantRecu)) {
    throw new ErreurMetier(409, 'COTATION_MODIFIEE', 'Le cours ou les frais ont changé. Vérifiez les nouveaux montants.');
  }
}

/** Calcule montants et frais avec les paramètres et les cours du moment. Rien n'est enregistré. */
export class ServiceCotations {
  constructor(
    private readonly configuration: ServiceConfiguration,
    private readonly cours: ServiceCours,
  ) {}

  async coter(demande: DemandeCotation, pays: string): Promise<Devis> {
    const { type, symbole, montant } = demande;
    const lire = <C extends Parameters<ServiceConfiguration['lire']>[0]>(cle: C) =>
      this.configuration.lire(cle, { pays });
    const crypto = await this.trouverCrypto(symbole);
    const { decimales } = crypto;
    exigerPrecision(montant, type === 'achat' ? 2 : decimales);

    const prixDe = await this.lirePrix();
    const { prixUsd: cours, dateCours } = prixDe(crypto);
    const pourcentage = await lire(`frais.${type}.pourcentage`);
    const enReference = (valeur: string) =>
      symbole === CRYPTO_REFERENCE ? valeur : diviser(multiplier(valeur, cours), prixDe(CRYPTO_REFERENCE).prixUsd);
    const base = {
      type,
      crypto,
      cible: null,
      reseau: null,
      montantCrypto: montant,
      montantFiat: null,
      montantCible: null,
      tauxConversion: null,
      coursApplique: cours,
      dateCours,
      pourcentageFrais: pourcentage,
      uniteFrais: symbole,
      uniteTotal: symbole,
    };

    switch (type) {
      case 'achat': {
        if (!crypto.achatActif) throw indisponible(symbole);
        const [minimum, limite] = await Promise.all([lire('limites.achat.minimum'), lire('limites.achat.maximum')]);
        exigerLimites(montant, minimum, limite, DEVISE_ORDRES);
        const calcul = calculerAchat({ montantFiat: montant, cours, pourcentage, decimales });
        return {
          ...base,
          ...calcul,
          uniteFrais: DEVISE_ORDRES,
          uniteTotal: DEVISE_ORDRES,
          montantRecu: exigerPositif(calcul.montantCrypto),
          uniteRecue: symbole,
          valeurReference: enReference(calcul.montantCrypto),
        };
      }
      case 'vente': {
        if (!crypto.venteActive) throw indisponible(symbole);
        const valeurReference = enReference(montant);
        exigerMinimum(valeurReference, await lire('limites.vente.minimum'), CRYPTO_REFERENCE);
        const calcul = calculerVente({ montantCrypto: montant, cours, pourcentage });
        return {
          ...base,
          ...calcul,
          uniteFrais: DEVISE_ORDRES,
          montantRecu: exigerPositif(calcul.montantFiat),
          uniteRecue: DEVISE_ORDRES,
          valeurReference,
        };
      }
      case 'conversion': {
        const cible = await this.trouverCrypto(demande.symboleCible ?? '');
        if (cible.idCrypto === crypto.idCrypto) throw refuserChamp('symboleCible', 'Choisissez une autre crypto');
        if (!crypto.venteActive) throw indisponible(symbole);
        if (!cible.achatActif) throw indisponible(cible.symbole);
        const calcul = calculerConversion({
          montantCrypto: montant,
          cours,
          coursCible: prixDe(cible).prixUsd,
          pourcentage,
          decimales,
          decimalesCible: cible.decimales,
        });
        return {
          ...base,
          ...calcul,
          cible,
          montantRecu: exigerPositif(calcul.montantCible),
          uniteRecue: cible.symbole,
          valeurReference: enReference(montant),
        };
      }
      case 'envoi': {
        const calcul = calculerEnvoi({ montantCrypto: exigerPositif(montant), pourcentage, decimales });
        const valeurReference = enReference(montant);
        return { ...base, ...calcul, montantRecu: montant, uniteRecue: symbole, valeurReference };
      }
      case 'retrait': {
        if (!crypto.retraitActif) throw indisponible(symbole);
        const reseau = await this.trouverReseau(crypto, demande.reseau);
        const valeurReference = enReference(montant);
        const [minimum, fraisMinimum] = await Promise.all([lire('limites.retrait.minimum'), lire('frais.retrait.minimum')]);
        exigerMinimum(valeurReference, minimum, CRYPTO_REFERENCE);
        // Le minimum est en USDT : il est converti dans la crypto retirée.
        const parUnite = enReference('1');
        const calcul = calculerRetrait({
          montantCrypto: montant,
          pourcentage,
          decimales,
          minimum: tronquer(diviser(fraisMinimum, parUnite), decimales),
          fraisReseau: normaliserDecimal(reseau.cryptoReseau.fraisRetraitReseau),
        });
        return { ...base, ...calcul, reseau, montantRecu: exigerPositif(calcul.montantRecu), uniteRecue: symbole, valeurReference };
      }
    }
  }

  /** Cotation montrée au client avant qu'il ne confirme. */
  async coterPour(idUtilisateur: string, demande: DemandeCotation) {
    const client = await Utilisateur.findByPk(idUtilisateur, { rejectOnEmpty: true });
    const devis = await this.coter(demande, await lireCodePays(client));
    return {
      type: devis.type,
      symbole: devis.crypto.symbole,
      symboleCible: devis.cible?.symbole ?? null,
      reseau: devis.reseau?.reseau.code ?? null,
      montantCrypto: devis.montantCrypto,
      montantFiat: devis.montantFiat,
      coursApplique: devis.coursApplique,
      dateCours: devis.dateCours,
      tauxConversion: devis.tauxConversion,
      pourcentageFrais: devis.pourcentageFrais,
      montantFrais: devis.montantFrais,
      uniteFrais: devis.uniteFrais,
      montantTotal: devis.montantTotal,
      uniteTotal: devis.uniteTotal,
      montantRecu: devis.montantRecu,
      uniteRecue: devis.uniteRecue,
    };
  }

  /** Réseau ouvert pour cette crypto. */
  async trouverReseau(crypto: Cryptomonnaie, code: string | undefined): Promise<ReseauUtilise> {
    const reseau = code ? await Reseau.findOne({ where: { code } }) : null;
    const cryptoReseau =
      reseau &&
      (await CryptoReseau.findOne({
        where: { idCrypto: crypto.idCrypto, idReseau: reseau.idReseau, estActif: true },
      }));
    if (!cryptoReseau) throw refuserChamp('reseau', `Ce réseau n'est pas disponible pour ${crypto.symbole}`);
    return { cryptoReseau, reseau };
  }

  /** Contrôle une adresse du client. Une adresse de Congo Exchange est refusée : les cryptos tourneraient en rond. */
  async exigerAdresse({ reseau }: ReseauUtilise, adresse: string, champ: string): Promise<void> {
    if (!estAdresseValide(reseau.code, adresse)) {
      throw refuserChamp(champ, `Cette adresse n'est pas une adresse ${reseau.code} valide`);
    }
    if ((await AdresseReserve.count({ where: { adresse } })) > 0) {
      throw refuserChamp(champ, 'Cette adresse appartient à Congo Exchange');
    }
  }

  private async trouverCrypto(symbole: string): Promise<Cryptomonnaie> {
    const crypto = await Cryptomonnaie.findOne({ where: { symbole } });
    if (!crypto) throw new ErreurMetier(404, 'RESSOURCE_INTROUVABLE', 'Cette crypto est introuvable.');
    return crypto;
  }

  /** Un cours trop ancien n'est jamais utilisé : mieux vaut refuser l'opération. */
  private async lirePrix() {
    const [derniers, minutes, reference] = await Promise.all([
      this.cours.lireDerniers(),
      this.configuration.lire('cours.dureeValiditeMinutes'),
      Cryptomonnaie.findOne({ where: { symbole: CRYPTO_REFERENCE }, rejectOnEmpty: true }),
    ]);
    const limite = Date.now() - minutes * 60_000;
    return (crypto: Cryptomonnaie | typeof CRYPTO_REFERENCE): { prixUsd: string; dateCours: Date } => {
      const { idCrypto, symbole } = crypto === CRYPTO_REFERENCE ? reference : crypto;
      const cours: CoursCrypto | undefined = derniers.find((ligne) => ligne.idCrypto === idCrypto);
      if (!cours || cours.dateCours.getTime() < limite) {
        throw new ErreurMetier(503, 'COURS_INDISPONIBLE', `Le cours de ${symbole} n'est pas disponible. Réessayez plus tard.`);
      }
      return { prixUsd: normaliserDecimal(cours.prixUsd), dateCours: cours.dateCours };
    };
  }
}

function exigerPrecision(montant: string, decimales: number): void {
  if (!sontEgaux(tronquer(montant, decimales), montant)) {
    throw refuserChamp('montant', `${decimales} décimales au maximum`);
  }
}

function exigerPositif(montant: string): string {
  if (!estSuperieur(montant, '0')) throw new ErreurMetier(422, 'MONTANT_TROP_FAIBLE', 'Ce montant est trop faible.');
  return montant;
}
