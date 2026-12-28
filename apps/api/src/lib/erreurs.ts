interface OptionsErreur {
  details?: Record<string, unknown>;
  cause?: unknown;
}

/** Erreur prévue, dont le code et le message peuvent être montrés au client. */
export class ErreurMetier extends Error {
  override name = 'ErreurMetier';
  readonly details: Record<string, unknown>;

  constructor(
    readonly statut: number,
    readonly code: string,
    message: string,
    { details = {}, cause }: OptionsErreur = {},
  ) {
    super(message, { cause });
    this.details = details;
  }
}

/** Refus d'une valeur que le schéma seul ne peut pas juger, avec le même format que lui. */
export const refuserChamp = (champ: string, message: string): ErreurMetier =>
  new ErreurMetier(422, 'VALIDATION_ECHOUEE', 'Certaines informations sont invalides.', {
    details: { champs: { [champ]: [message] } },
  });
