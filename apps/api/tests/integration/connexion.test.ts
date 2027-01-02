import { QueryTypes, type Sequelize } from 'sequelize';
import { chargerEnv } from '../../src/config/env';
import { creerConnexion, verifierConnexion } from '../../src/db/connexion';

const env = { ...chargerEnv(), BD_NOM: 'information_schema' };

describe('connexion à MySQL', () => {
  let sequelize: Sequelize;
  beforeAll(() => {
    sequelize = creerConnexion(env);
  });
  afterAll(() => sequelize.close());

  it('répond, en UTC et en mode strict', async () => {
    await expect(verifierConnexion(sequelize)).resolves.toBeUndefined();
    const [session] = await sequelize.query<{ fuseau: string; mode: string }>(
      'SELECT @@SESSION.time_zone AS fuseau, @@SESSION.sql_mode AS mode',
      { type: QueryTypes.SELECT },
    );
    expect(session?.fuseau).toBe('+00:00');
    expect(session?.mode).toContain('STRICT_ALL_TABLES');
  });

  it('lit les montants et les grands identifiants sans perte de précision', async () => {
    const [ligne] = await sequelize.query(
      `SELECT CAST('123456789012345678.123456789012345678' AS DECIMAL(36,18)) AS montant,
              CAST(9007199254740993 AS UNSIGNED) AS identifiant`,
      { type: QueryTypes.SELECT },
    );
    expect(ligne).toEqual({
      montant: '123456789012345678.123456789012345678',
      identifiant: '9007199254740993',
    });
  });

  it('écrit une date en UTC, à la milliseconde, quel que soit le fuseau du serveur', async () => {
    expect(new Date().getTimezoneOffset()).not.toBe(0);
    const date = new Date('2026-06-02T23:00:00.123Z');
    const essais: [string, unknown[] | Record<string, unknown>][] = [
      ['SELECT CAST(:date AS CHAR) AS lue', { date }],
      ['SELECT CAST(? AS CHAR) AS lue', [date]],
    ];
    for (const [requete, replacements] of essais) {
      const lignes = await sequelize.query(requete, { type: QueryTypes.SELECT, replacements });
      expect(lignes).toEqual([{ lue: '2026-06-02T23:00:00.123' }]);
    }
  });

  it('refuse les instructions SQL multiples', async () => {
    await expect(sequelize.query('SELECT 1; SELECT 2')).rejects.toThrow();
  });

  it('rejette quand la base ne répond pas', async () => {
    const injoignable = creerConnexion({ ...env, BD_PORT: 1 });
    await expect(verifierConnexion(injoignable)).rejects.toThrow();
    await injoignable.close();
  });
});
