import type { Env } from '../../config/env';
import { z } from '../../lib/zod';

export interface CoursLu {
  identifiant: string;
  prixUsd: string;
  variation24h: string | null;
  volume24hUsd: string | null;
  capitalisationUsd: string | null;
  plusHaut24hUsd: string | null;
  plusBas24hUsd: string | null;
  rangCapitalisation: number | null;
  dateCours: Date;
}

/** Source des cours. En changer ne demande qu'une nouvelle implémentation. */
export interface FournisseurCours {
  /** Un identifiant inconnu est absent de la réponse. */
  lire(identifiants: string[]): Promise<CoursLu[]>;
}

const DELAI_MS = 10_000;
const ADRESSE_COINGECKO = 'https://api.coingecko.com/api/v3/coins/markets';

const nombre = z.number().transform(String).nullable();
const reponseCoingecko = z.array(
  z.object({
    id: z.string(),
    current_price: z.number().positive().transform(String),
    price_change_percentage_24h: nombre,
    total_volume: nombre,
    market_cap: nombre,
    high_24h: nombre,
    low_24h: nombre,
    market_cap_rank: z.number().int().nullable(),
    last_updated: z.iso.datetime(),
  }),
);

class Coingecko implements FournisseurCours {
  constructor(private readonly cle?: string) {}

  async lire(identifiants: string[]): Promise<CoursLu[]> {
    const requete = new URLSearchParams({ vs_currency: 'usd', ids: identifiants.join(','), precision: 'full' });
    const reponse = await fetch(`${ADRESSE_COINGECKO}?${requete.toString()}`, {
      headers: { accept: 'application/json', ...(this.cle ? { 'x-cg-demo-api-key': this.cle } : {}) },
      signal: AbortSignal.timeout(DELAI_MS),
    });
    if (!reponse.ok) throw new Error(`Le fournisseur de cours a répondu ${reponse.status}`);
    return reponseCoingecko.parse(await reponse.json()).map((cours) => ({
      identifiant: cours.id,
      prixUsd: cours.current_price,
      variation24h: cours.price_change_percentage_24h,
      volume24hUsd: cours.total_volume,
      capitalisationUsd: cours.market_cap,
      plusHaut24hUsd: cours.high_24h,
      plusBas24hUsd: cours.low_24h,
      rangCapitalisation: cours.market_cap_rank,
      dateCours: new Date(cours.last_updated),
    }));
  }
}

/** Absent tant que COURS_FOURNISSEUR n'est pas renseigné. */
export function creerFournisseurCours(
  env: Pick<Env, 'COURS_FOURNISSEUR' | 'COURS_CLE_API'>,
): FournisseurCours | undefined {
  return env.COURS_FOURNISSEUR === 'coingecko' ? new Coingecko(env.COURS_CLE_API) : undefined;
}
