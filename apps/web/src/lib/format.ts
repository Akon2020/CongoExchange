/** Durée courte, par exemple `00:42`. */
export function formaterDuree(secondes: number): string {
  const minutes = Math.floor(secondes / 60);
  return [minutes, secondes % 60].map((valeur) => String(valeur).padStart(2, '0')).join(':');
}
