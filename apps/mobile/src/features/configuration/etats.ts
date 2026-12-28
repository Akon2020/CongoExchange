import type { components } from '@/services/api/schema';
import { comparerVersions } from '@/utils/version';

export type Configuration = components['schemas']['ConfigurationPublique'];

export type EtatMaintenance =
  | { type: 'enCours'; message: string; fin: Date | null }
  | { type: 'prevue'; debut: Date; fin: Date };

const lireDate = (valeur: unknown) => {
  const date = typeof valeur === 'string' && valeur !== '' ? new Date(valeur) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
};

/**
 * Le créneau ne sert qu'à prévenir : seule l'équipe ouvre et ferme la maintenance, qui peut donc commencer en
 * retard ou durer plus que prévu. Une heure de fin déjà passée n'est plus annoncée.
 */
export function etatMaintenance(
  { parametres }: Pick<Configuration, 'parametres'>,
  maintenant: Date,
): EtatMaintenance | null {
  const debut = lireDate(parametres['maintenance.debut']);
  const lue = lireDate(parametres['maintenance.fin']);
  const fin = lue && maintenant < lue ? lue : null;
  if (parametres['maintenance.active'] === true) {
    const message = parametres['maintenance.message'];
    return { type: 'enCours', message: typeof message === 'string' ? message.trim() : '', fin };
  }
  return debut && fin ? { type: 'prevue', debut, fin } : null;
}

export interface EtatVersion {
  type: 'obligatoire' | 'disponible';
  installee: string;
  minimale: string | null;
  derniere: string | null;
  message: string;
  nouveautes: string[];
}

/** Mise à jour à demander, ou `null` si la version installée convient. */
export function etatVersion(
  { parametres, versionsMobiles }: Configuration,
  plateforme: 'android' | 'ios',
  installee: string,
): EtatVersion | null {
  const publiee = versionsMobiles[plateforme];
  const derniere = publiee?.numeroVersion ?? null;
  const lue = parametres['mobile.versionMinimale'];
  const minimale = typeof lue === 'string' && lue !== '' ? lue : null;
  const message = parametres['mobile.messageMiseAJour'];

  const tropAncienne = minimale !== null && comparerVersions(installee, minimale) < 0;
  const depassee = derniere !== null && comparerVersions(installee, derniere) < 0;
  if (!tropAncienne && !depassee) return null;
  return {
    type: tropAncienne || parametres['mobile.miseAJourForcee'] === true ? 'obligatoire' : 'disponible',
    installee,
    minimale,
    derniere,
    message: typeof message === 'string' ? message.trim() : '',
    nouveautes: (publiee?.notes ?? '')
      .split('\n')
      .map((ligne) => ligne.trim())
      .filter(Boolean),
  };
}
