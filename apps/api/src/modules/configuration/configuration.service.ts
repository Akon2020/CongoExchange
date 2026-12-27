import { Parametre } from '../../db/models';
import { PARAMETRES, type Cle, type Valeur } from './parametres';

/** Durée courte : chaque processus de l'API garde son propre cache. */
const DUREE_CACHE_MS = 30_000;

const GLOBALE = 'global';

export class ServiceConfiguration {
  private cache?: { valeurs: Map<string, { valeur: unknown; estPublic: boolean }>; expiration: number };
  /** Change à chaque invalidation : une lecture commencée avant ne remplit pas le cache. */
  private generation = 0;

  private async charger() {
    if (this.cache && this.cache.expiration > Date.now()) return this.cache.valeurs;
    const { generation } = this;
    const lignes = await Parametre.findAll();
    const valeurs = new Map(
      lignes.map(({ cle, portee, valeur, estPublic }) => [`${portee}:${cle}`, { valeur, estPublic }]),
    );
    if (generation === this.generation) this.cache = { valeurs, expiration: Date.now() + DUREE_CACHE_MS };
    return valeurs;
  }

  /** Valeur propre au pays si elle existe, sinon valeur globale. */
  async lire<C extends Cle>(cle: C, { pays }: { pays?: string } = {}): Promise<Valeur<C>> {
    const valeurs = await this.charger();
    const parametre = (pays && valeurs.get(`${pays}:${cle}`)) || valeurs.get(`${GLOBALE}:${cle}`);
    const lecture = PARAMETRES[cle].safeParse(parametre?.valeur);
    if (!lecture.success) throw new Error(`Paramètre absent ou invalide : ${cle}`);
    return lecture.data as Valeur<C>;
  }

  async lirePublics(): Promise<Record<string, unknown>> {
    const publics = [...(await this.charger())].filter(
      ([cle, { estPublic }]) => estPublic && cle.startsWith(`${GLOBALE}:`),
    );
    return Object.fromEntries(publics.map(([cle, { valeur }]) => [cle.slice(GLOBALE.length + 1), valeur]));
  }

  /** À appeler après chaque modification appliquée, une fois la transaction validée. */
  invalider(): void {
    this.generation += 1;
    this.cache = undefined;
  }
}
