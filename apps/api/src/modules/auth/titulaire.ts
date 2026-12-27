/** Propriétaire d'une session, d'un code ou d'un code de secours : un client ou un membre de l'équipe. */
export interface Titulaire {
  type: 'client' | 'equipe';
  id: string;
}

export const cleTitulaire = ({ type, id }: Titulaire) =>
  type === 'client' ? { idUtilisateur: id } : { idMembre: id };

export const acteurAudit = ({ type, id }: Titulaire) =>
  ({ type: type === 'client' ? 'client' : 'membre', id }) as const;
