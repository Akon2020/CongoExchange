import { Parametre } from '../../db/models';
import { z } from '../../lib/zod';

const entier = z.number().int().min(1);

/** Paramètres lus par l'API, avec le type attendu. Les valeurs viennent toujours de la base. */
const PARAMETRES = {
  'affichage.deviseDefaut': z.string().length(3),
  'affichage.langueDefaut': z.enum(['fr', 'en']),
  'affichage.themeDefaut': z.enum(['systeme', 'clair', 'sombre']),
  'codes.delaiRenvoiSecondes': entier,
  'codes.dureeValiditeMinutes': entier,
  'codes.envoisMaximumParHeure': entier,
  'codes.essaisMaximum': entier,
  'connexion.dureeBlocageMinutes': entier,
  'connexion.essaisMaximum': entier,
  'equipe.doubleAuthentificationObligatoire': z.boolean(),
  'invitations.dureeValiditeHeures': entier,
  'motDePasse.lienValiditeMinutes': entier,
  'motDePasse.longueurMinimaleClient': entier,
  'motDePasse.longueurMinimaleEquipe': entier,
  'parrainage.actif': z.boolean(),
  'parrainage.gainParInscription': z.string().regex(/^\d+(\.\d+)?$/),
  'sessions.dureeMaximaleJours': entier,
  'sessions.inactiviteClientMinutes': entier,
  'sessions.inactiviteEquipeMinutes': entier,
} as const;

type Cle = keyof typeof PARAMETRES;
type Valeur<C extends Cle> = z.infer<(typeof PARAMETRES)[C]>;

/** Durée courte : chaque processus de l'API garde son propre cache. */
const DUREE_CACHE_MS = 30_000;

export class ServiceConfiguration {
  private cache?: { valeurs: Map<string, { valeur: unknown; estPublic: boolean }>; expiration: number };

  private async charger() {
    if (this.cache && this.cache.expiration > Date.now()) return this.cache.valeurs;
    const lignes = await Parametre.findAll({ where: { portee: 'global' } });
    const valeurs = new Map(lignes.map(({ cle, valeur, estPublic }) => [cle, { valeur, estPublic }]));
    this.cache = { valeurs, expiration: Date.now() + DUREE_CACHE_MS };
    return valeurs;
  }

  async lire<C extends Cle>(cle: C): Promise<Valeur<C>> {
    const lecture = PARAMETRES[cle].safeParse((await this.charger()).get(cle)?.valeur);
    if (!lecture.success) throw new Error(`Paramètre absent ou invalide : ${cle}`);
    return lecture.data as Valeur<C>;
  }

  async lirePublics(): Promise<Record<string, unknown>> {
    const publics = [...(await this.charger())].filter(([, { estPublic }]) => estPublic);
    return Object.fromEntries(publics.map(([cle, { valeur }]) => [cle, valeur]));
  }

  /** À appeler après chaque modification approuvée. */
  invalider(): void {
    this.cache = undefined;
  }
}
