type EtatMaintenance = { type: 'enCours'; message: string } | { type: 'prevue'; debut: Date; fin: Date };

const lireDate = (valeur: unknown) => {
  const date = typeof valeur === 'string' && valeur !== '' ? new Date(valeur) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
};

/**
 * Maintenance à annoncer, d'après les paramètres publics. Le créneau ne sert qu'à prévenir : seule l'équipe
 * ouvre et ferme la maintenance, qui peut donc commencer en retard ou durer plus que prévu.
 */
export function etatMaintenance(
  parametres: Record<string, unknown> | undefined,
  maintenant: Date,
): EtatMaintenance | null {
  if (!parametres) return null;
  const message = parametres['maintenance.message'];
  if (parametres['maintenance.active'] === true) {
    return { type: 'enCours', message: typeof message === 'string' ? message.trim() : '' };
  }
  const debut = lireDate(parametres['maintenance.debut']);
  const fin = lireDate(parametres['maintenance.fin']);
  return debut && fin && maintenant < fin ? { type: 'prevue', debut, fin } : null;
}
