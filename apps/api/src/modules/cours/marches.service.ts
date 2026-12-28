import type { CoursCrypto } from '../../db/models';
import { Cryptomonnaie, Favori } from '../../db/models';
import { normaliserDecimal } from '../../lib/argent';
import { ErreurMetier } from '../../lib/erreurs';
import type { ServiceCours } from './cours.service';

const MINUTE = 60;
const HEURE = 60 * MINUTE;
const JOUR = 24 * HEURE;

/** Durée affichée et intervalle entre deux points, en secondes : une centaine de points par graphique. */
export const PERIODES = {
  '1h': { duree: HEURE, intervalle: MINUTE },
  '24h': { duree: JOUR, intervalle: 15 * MINUTE },
  '7j': { duree: 7 * JOUR, intervalle: 2 * HEURE },
  '1m': { duree: 30 * JOUR, intervalle: 8 * HEURE },
  '3m': { duree: 90 * JOUR, intervalle: JOUR },
  '1a': { duree: 365 * JOUR, intervalle: 4 * JOUR },
} as const;
export type Periode = keyof typeof PERIODES;

const COURBE = { duree: 7 * JOUR, intervalle: 6 * HEURE };
/** La liste est publique et très consultée : elle n'est relue que toutes les 15 secondes. */
const DUREE_CACHE_MS = 15_000;

const debutDe = (duree: number) => new Date(Date.now() - duree * 1000);
const decimal = (valeur: string | null | undefined) => (valeur == null ? null : normaliserDecimal(valeur));

export type Marche = Awaited<ReturnType<ServiceMarches['lister']>>[number];

export class ServiceMarches {
  private cache?: { donnees: ReturnType<ServiceMarches['charger']>; expiration: number };

  constructor(private readonly cours: ServiceCours) {}

  /** Toutes les cryptos, même sans opération ouverte : elles sont alors seulement suivies. */
  lister() {
    if (!this.cache || this.cache.expiration <= Date.now()) {
      const donnees = this.charger();
      this.cache = { donnees, expiration: Date.now() + DUREE_CACHE_MS };
      // Un échec n'est pas gardé.
      donnees.catch(() => this.invalider());
    }
    return this.cache.donnees;
  }

  invalider(): void {
    this.cache = undefined;
  }

  async lire(symbole: string) {
    const [crypto, derniers] = await Promise.all([this.trouver(symbole), this.cours.lireDerniers()]);
    const cours = derniers.find(({ idCrypto }) => idCrypto === crypto.idCrypto);
    return {
      ...presenter(crypto, cours),
      capitalisationUsd: decimal(cours?.capitalisationUsd),
      rangCapitalisation: cours?.rangCapitalisation ?? null,
      plusHaut24hUsd: decimal(cours?.plusHaut24hUsd),
      plusBas24hUsd: decimal(cours?.plusBas24hUsd),
    };
  }

  async lireHistorique(symbole: string, periode: Periode) {
    const { idCrypto } = await this.trouver(symbole);
    const { duree, intervalle } = PERIODES[periode];
    const points = await this.cours.echantillonner(debutDe(duree), intervalle, idCrypto);
    return points.map(({ dateCours, prixUsd }) => ({ date: dateCours, prixUsd: normaliserDecimal(prixUsd) }));
  }

  async listerFavoris(idUtilisateur: string): Promise<string[]> {
    const favoris = await Favori.findAll({ where: { idUtilisateur }, order: [['idFavori', 'ASC']] });
    const cryptos = await Cryptomonnaie.findAll({ where: { idCrypto: favoris.map(({ idCrypto }) => idCrypto) } });
    const symboles = new Map(cryptos.map(({ idCrypto, symbole }) => [idCrypto, symbole]));
    return favoris.map(({ idCrypto }) => symboles.get(idCrypto) ?? '');
  }

  async ajouterFavori(idUtilisateur: string, symbole: string): Promise<void> {
    const { idCrypto } = await this.trouver(symbole);
    await Favori.bulkCreate([{ idUtilisateur, idCrypto }], { ignoreDuplicates: true });
  }

  async retirerFavori(idUtilisateur: string, symbole: string): Promise<void> {
    const { idCrypto } = await this.trouver(symbole);
    await Favori.destroy({ where: { idUtilisateur, idCrypto } });
  }

  private async charger() {
    const [cryptos, derniers, points] = await Promise.all([
      Cryptomonnaie.findAll({ order: [['ordreAffichage', 'ASC'], ['idCrypto', 'ASC']] }),
      this.cours.lireDerniers(),
      this.cours.echantillonner(debutDe(COURBE.duree), COURBE.intervalle),
    ]);
    const parCrypto = new Map(derniers.map((cours) => [cours.idCrypto, cours]));
    return cryptos.map((crypto) => ({
      ...presenter(crypto, parCrypto.get(crypto.idCrypto)),
      courbe7j: points
        .filter(({ idCrypto }) => idCrypto === crypto.idCrypto)
        .map(({ prixUsd }) => normaliserDecimal(prixUsd)),
    }));
  }

  private async trouver(symbole: string): Promise<Cryptomonnaie> {
    const crypto = await Cryptomonnaie.findOne({ where: { symbole } });
    if (!crypto) throw new ErreurMetier(404, 'RESSOURCE_INTROUVABLE', 'Cette crypto est introuvable.');
    return crypto;
  }
}

function presenter(crypto: Cryptomonnaie, cours: CoursCrypto | undefined) {
  const { symbole, nom, decimales, achatActif, venteActive, depotActif, retraitActif } = crypto;
  return {
    symbole,
    nom,
    decimales,
    achatActif,
    venteActive,
    depotActif,
    retraitActif,
    prixUsd: decimal(cours?.prixUsd),
    variation24h: decimal(cours?.variation24h),
    volume24hUsd: decimal(cours?.volume24hUsd),
    dateCours: cours?.dateCours ?? null,
  };
}
