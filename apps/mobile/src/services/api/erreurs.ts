import type { components } from './schema';

type CorpsErreur = components['schemas']['Erreur'];

/** `RESEAU` : l'API n'a pas répondu. `REPONSE_INVALIDE` : la réponse ne suit pas le contrat. */
export class ErreurApi extends Error {
  constructor(
    readonly code: string,
    readonly statut: number,
    readonly details: Record<string, unknown> = {},
    readonly idRequete: string | null = null,
  ) {
    super(code);
    this.name = 'ErreurApi';
  }

  /** Une lecture peut être tentée de nouveau si l'API n'a pas répondu ou est indisponible. */
  get estPassagere(): boolean {
    return this.statut === 0 || this.statut >= 500;
  }
}

export function creerErreur(corps: unknown, reponse: Response): ErreurApi {
  const erreur = (corps as Partial<CorpsErreur> | null | undefined)?.erreur;
  const idRequete = erreur?.idRequete ?? reponse.headers.get('X-Request-Id');
  const code = typeof erreur?.code === 'string' ? erreur.code : 'REPONSE_INVALIDE';
  return new ErreurApi(code, reponse.status, erreur?.details, idRequete);
}
