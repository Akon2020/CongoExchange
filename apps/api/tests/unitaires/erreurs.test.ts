import { ErreurMetier } from '../../src/lib/erreurs';
import { z } from '../../src/lib/zod';
import { traduireErreur } from '../../src/middlewares/erreurs';

describe('traduireErreur', () => {
  it('garde une erreur métier telle quelle', () => {
    const erreur = new ErreurMetier(409, 'OPERATION_EXPIREE', 'Le délai de paiement est dépassé.');
    expect(traduireErreur(erreur)).toBe(erreur);
  });

  it('détaille les champs invalides en 422', () => {
    const { error } = z.object({ client: z.object({ email: z.email() }) }).safeParse({ client: { email: 'x' } });
    const erreur = traduireErreur(error);
    expect(erreur).toMatchObject({ statut: 422, code: 'VALIDATION_ECHOUEE' });
    expect(erreur.details).toEqual({ champs: { 'client.email': [expect.any(String)] } });
  });

  it("ne révèle pas le message d'une erreur inattendue", () => {
    const erreur = traduireErreur(new Error('mot de passe MySQL refusé'));
    expect(erreur).toMatchObject({ statut: 500, code: 'ERREUR_INTERNE' });
    expect(erreur.message).not.toContain('MySQL');
  });
});
