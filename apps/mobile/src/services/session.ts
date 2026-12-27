import { create } from 'zustand';
import type { components } from './api/schema';
import { coffre } from './coffre';
import { clientRequetes } from './reseau';

type Jetons = components['schemas']['Jetons'];
type SessionOuverte = components['schemas']['SessionOuverte'];
export type FinSession = 'inactivite' | 'expiree';

interface EtatSession {
  etat: 'absente' | 'ouverte';
  verrouillee: boolean;
  biometrie: boolean;
  /** Raison d'une fermeture que la personne n'a pas demandée, à lui expliquer. */
  fin: FinSession | null;
  /** Vrai juste après une inscription. */
  bienvenue: boolean;
}

const FERMEE = { etat: 'absente', verrouillee: false, biometrie: false, bienvenue: false } as const;

export const useSession = create<EtatSession>()(() => ({ ...FERMEE, fin: null }));

// Les jetons restent hors de l'état partagé : aucun composant n'en a besoin.
let jetonAcces: string | null = null;
let rafraichissement: string | null = null;
let appareil: string | null = null;

export const lireJetonAcces = () => jetonAcces;
export const lireJetonRafraichissement = () => rafraichissement;
export const lireAppareil = () => appareil;

interface SessionEnregistree {
  jeton: string;
  dateExpiration: string;
}

async function enregistrer({ jetonRafraichissement, dateExpirationSession }: Jetons) {
  const valeur: SessionEnregistree = { jeton: jetonRafraichissement, dateExpiration: dateExpirationSession };
  await coffre.ecrire('session', JSON.stringify(valeur));
}

function lireEnregistree(valeur: string | null): SessionEnregistree | null {
  if (!valeur) return null;
  const session = JSON.parse(valeur) as SessionEnregistree;
  return new Date(session.dateExpiration).getTime() > Date.now() ? session : null;
}

/**
 * Relit la session gardée sur l'appareil. `gardee` est faux au premier lancement : iOS conserve le
 * stockage sécurisé après une désinstallation, et une ancienne session ne doit pas revenir.
 */
export async function restaurerSession(gardee: boolean): Promise<void> {
  try {
    appareil = await coffre.lire('appareil');
    const session = gardee ? lireEnregistree(await coffre.lire('session')) : null;
    if (session) {
      const biometrie = (await coffre.lire('biometrie')) !== null;
      rafraichissement = session.jeton;
      useSession.setState({ etat: 'ouverte', biometrie, verrouillee: biometrie });
      return;
    }
  } catch {
    // Stockage illisible, par exemple après une restauration du téléphone : il faut se reconnecter.
  }
  await fermerSession();
}

export async function ouvrirSession(resultat: SessionOuverte, bienvenue = false): Promise<void> {
  const { jetons, identifiantAppareil } = resultat;
  if (!jetons) throw new Error("L'API n'a pas renvoyé les jetons de la session.");
  if (identifiantAppareil) {
    appareil = identifiantAppareil;
    await coffre.ecrire('appareil', identifiantAppareil);
  }
  await enregistrer(jetons);
  jetonAcces = jetons.jetonAcces;
  rafraichissement = jetons.jetonRafraichissement;
  useSession.setState({ ...FERMEE, etat: 'ouverte', bienvenue, fin: null });
}

/** Remplace les jetons, sauf si la session a été fermée pendant le renouvellement. */
export async function remplacerJetons(ancien: string, jetons: Jetons): Promise<void> {
  if (rafraichissement !== ancien) return;
  jetonAcces = jetons.jetonAcces;
  rafraichissement = jetons.jetonRafraichissement;
  // Une écriture refusée ne coupe pas la session en cours : il faudra se reconnecter au prochain lancement.
  await enregistrer(jetons).catch(() => undefined);
}

/** Efface la session de l'appareil et les données du compte. L'identifiant de l'appareil est gardé. */
export async function fermerSession(fin: FinSession | null = null): Promise<void> {
  jetonAcces = null;
  rafraichissement = null;
  useSession.setState({ ...FERMEE, fin });
  // Les données du compte partent, les lectures publiques (paramètres, pays) restent valables.
  clientRequetes.removeQueries({ predicate: ({ meta }) => meta?.publique !== true });
  // Un effacement refusé par le système ne doit pas empêcher les autres.
  await Promise.allSettled((['session', 'activite', 'biometrie'] as const).map((cle) => coffre.effacer(cle)));
}

export async function reglerBiometrie(active: boolean): Promise<void> {
  if (active) await coffre.ecrire('biometrie', '1');
  else await coffre.effacer('biometrie');
  useSession.setState({ biometrie: active });
}
