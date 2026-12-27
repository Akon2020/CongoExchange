import { UniqueConstraintError } from 'sequelize';
import { creerJournal } from '../../src/lib/journal';

function capturer(ecrire: (journal: ReturnType<typeof creerJournal>) => void): string {
  let sortie = '';
  ecrire(creerJournal({ NIVEAU_JOURNAL: 'info' }, { write: (ligne) => void (sortie += ligne) }));
  return sortie;
}

describe('creerJournal', () => {
  it('masque les données personnelles', () => {
    const sortie = capturer((journal) =>
      journal.info({ email: 'client@exemple.test', utilisateur: { telephone: '+243000000000' } }, 'essai'),
    );
    expect(sortie).not.toMatch(/client@exemple|243000000000/);
    expect(sortie).toContain('[masqué]');
  });

  it("n'écrit ni la requête ni les valeurs d'une erreur SQL", () => {
    const origine = Object.assign(new Error("Duplicate entry 'client@exemple.test' for key 'uq'"), {
      code: 'ER_DUP_ENTRY',
      sql: "INSERT INTO utilisateurs (email) VALUES ('client@exemple.test')",
    });
    const sortie = capturer((journal) =>
      journal.error({ err: new UniqueConstraintError({ parent: origine, message: origine.message }) }, 'essai'),
    );
    expect(sortie).toContain('ER_DUP_ENTRY');
    expect(sortie).not.toContain('client@exemple');
  });
});
