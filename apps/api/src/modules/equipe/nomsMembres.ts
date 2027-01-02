import { MembreEquipe } from '../../db/models';

/** Membres cités par des lignes, avec leur nom. */
export async function lireMembres(ids: (string | null)[]) {
  const membres = await MembreEquipe.findAll({ where: { idMembre: ids.filter((id) => id !== null) } });
  return new Map(membres.map(({ idMembre, nomComplet }) => [idMembre, { idMembre, nom: nomComplet }]));
}
