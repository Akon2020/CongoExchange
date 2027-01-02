import type { TFunction } from 'i18next';
import type { Langue } from '@/services/preferences';

/** Durée courte : 42 devient « 0:42 ». */
export const formaterDuree = (secondes: number) =>
  `${Math.floor(secondes / 60)}:${String(secondes % 60).padStart(2, '0')}`;

export const formaterHeure = (date: Date, langue: Langue) =>
  new Intl.DateTimeFormat(langue, { hour: '2-digit', minute: '2-digit' }).format(date);

export const formaterDate = (date: Date, langue: Langue) =>
  new Intl.DateTimeFormat(langue, { day: 'numeric', month: 'long', year: 'numeric' }).format(date);

/** « dimanche 7 juin ». */
export const formaterJour = (date: Date, langue: Langue) =>
  new Intl.DateTimeFormat(langue, { weekday: 'long', day: 'numeric', month: 'long' }).format(date);

/** « 7 juin à 02:00 ». */
export const formaterDateHeure = (date: Date, langue: Langue) =>
  `${new Intl.DateTimeFormat(langue, { day: 'numeric', month: 'long' }).format(date)}${langue === 'fr' ? ' à' : ','} ${formaterHeure(date, langue)}`;

export const estMemeJour = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** « Il y a 3 jours ». Les textes viennent des messages : le moteur mobile n'a pas `Intl.RelativeTimeFormat`. */
export function formaterAnciennete(date: Date, t: TFunction, maintenant = Date.now()): string {
  // L'horloge du téléphone peut retarder sur celle de l'API : la durée n'est jamais négative.
  const minutes = Math.max(0, Math.floor((maintenant - date.getTime()) / 60_000));
  const heures = Math.floor(minutes / 60);
  const jours = Math.floor(heures / 24);
  if (minutes < 1) return t('temps.instant');
  if (heures < 1) return t('temps.minutes', { count: minutes });
  if (jours < 1) return t('temps.heures', { count: heures });
  if (jours < 30) return t('temps.jours', { count: jours });
  return t('temps.mois', { count: Math.floor(jours / 30) });
}

export const initiales = (prenom: string, nom: string) =>
  `${[...prenom][0] ?? ''}${[...nom][0] ?? ''}`.toLocaleUpperCase();

/** « 31 oct. », avec l'année si elle est passée. */
export function formaterDateCourte(date: Date, langue: Langue, maintenant = new Date()): string {
  const autreAnnee = date.getFullYear() !== maintenant.getFullYear();
  return new Intl.DateTimeFormat(langue, {
    day: 'numeric',
    month: 'short',
    ...(autreAnnee && { year: 'numeric' }),
  }).format(date);
}

/** « mai 2026 ». */
export const formaterMois = (date: Date, langue: Langue) =>
  new Intl.DateTimeFormat(langue, { month: 'long', year: 'numeric' }).format(date);

/** « +243 81 234 5678 » : l'indicatif, puis le numéro par groupes. */
export function formaterNumero(numero: string, indicatif: string): string {
  if (!numero.startsWith(indicatif)) return numero;
  const local = numero.slice(indicatif.length);
  return [indicatif, local.slice(0, -7), local.slice(-7, -4), local.slice(-4)].filter(Boolean).join(' ');
}
