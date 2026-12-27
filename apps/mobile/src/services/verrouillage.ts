import { AppState } from 'react-native';
import { api, lire } from './api/client';
import { coffre } from './coffre';
import { fermerSession, lireJetonRafraichissement, restaurerSession, useSession, type FinSession } from './session';

/** L'heure de la dernière activité est écrite au plus une fois par minute, et à chaque mise en arrière-plan. */
const INTERVALLE_ECRITURE_MS = 60_000;
const INTERVALLE_CONTROLE_MS = 15_000;

interface Activite {
  date: number;
  /** Délai d'inactivité du back-office, gardé pour être connu dès le lancement, même hors connexion. */
  minutes: number | null;
}

let activite: Activite = { date: Date.now(), minutes: null };
let derniereEcriture = 0;

export const lireDelaiInactivite = () => activite.minutes;

function ecrireActivite() {
  if (useSession.getState().etat !== 'ouverte') return;
  derniereEcriture = Date.now();
  // Une écriture refusée raccourcit seulement le délai au prochain lancement.
  coffre.ecrire('activite', JSON.stringify(activite)).catch(() => undefined);
}

export function signalerActivite() {
  // Pendant le verrouillage, toucher l'écran ne prolonge rien.
  if (useSession.getState().verrouillee) return;
  activite.date = Date.now();
  if (activite.date - derniereEcriture > INTERVALLE_ECRITURE_MS) ecrireActivite();
}

export function definirDelaiInactivite(minutes: unknown) {
  if (typeof minutes !== 'number' || minutes === activite.minutes) return;
  activite.minutes = minutes;
  ecrireActivite();
}

function estInactif({ date, minutes }: Activite): boolean {
  if (minutes === null) return false;
  const duree = Date.now() - date;
  // Une durée négative signifie que l'heure du téléphone a été reculée.
  return duree < 0 || duree > minutes * 60_000;
}

/** Après le délai : verrouille si la biométrie est active, sinon ferme la session. */
export function controlerInactivite() {
  const { etat, verrouillee, biometrie } = useSession.getState();
  if (etat !== 'ouverte' || verrouillee || !estInactif(activite)) return;
  if (biometrie) useSession.setState({ verrouillee: true });
  else void seDeconnecter('inactivite');
}

/** Au lancement : relit la session, et la ferme si l'application est restée fermée trop longtemps. */
export async function demarrerSession(gardee: boolean): Promise<void> {
  await restaurerSession(gardee);
  const { etat, biometrie } = useSession.getState();
  if (etat !== 'ouverte') return;
  const derniere = await coffre
    .lire('activite')
    .then((valeur) => (valeur ? (JSON.parse(valeur) as Activite) : null))
    .catch(() => null);
  if (derniere) activite.minutes = derniere.minutes;
  // Avec la biométrie, l'application est déjà verrouillée.
  if (biometrie) return;
  // Sans délai connu, on ne sait pas si la session peut continuer : il faut se reconnecter.
  if (!derniere || derniere.minutes === null || estInactif(derniere)) await seDeconnecter('inactivite');
  else signalerActivite();
}

export function deverrouiller() {
  useSession.setState({ verrouillee: false });
  signalerActivite();
}

/** Ferme la session sur l'appareil, puis côté API sans attendre sa réponse, si le réseau le permet. */
export async function seDeconnecter(fin: FinSession | null = null): Promise<void> {
  const jetonRafraichissement = lireJetonRafraichissement();
  await fermerSession(fin);
  if (!jetonRafraichissement) return;
  lire(api.POST('/v1/auth/deconnexion', { body: { jetonRafraichissement } })).catch(() => undefined);
}

/** Contrôle l'inactivité pendant l'utilisation et au retour de l'arrière-plan. */
export function suivreInactivite() {
  const abonnementEtat = AppState.addEventListener('change', (etat) => {
    if (etat === 'active') controlerInactivite();
    else ecrireActivite();
  });
  // Une session qui vient de s'ouvrir part d'une activité récente.
  const desabonnerSession = useSession.subscribe(({ etat }, precedent) => {
    if (etat === 'ouverte' && precedent.etat === 'absente') {
      activite.date = Date.now();
      ecrireActivite();
    }
  });
  const horloge = setInterval(controlerInactivite, INTERVALLE_CONTROLE_MS);
  return () => {
    abonnementEtat.remove();
    desabonnerSession();
    clearInterval(horloge);
  };
}
