import { ErreurConfiguration, validerEnv } from '../../src/config/env';

const valide = {
  NODE_ENV: 'development',
  BD_HOTE: '127.0.0.1',
  BD_NOM: 'congoexchange',
  BD_UTILISATEUR: 'api',
  BD_MOT_DE_PASSE: 'secret-de-test',
  CORS_ORIGINES: 'http://localhost:3000, https://congo-exchange.com',
};

describe('validerEnv', () => {
  it('convertit les valeurs et applique les valeurs par défaut', () => {
    expect(validerEnv(valide)).toMatchObject({
      PORT: 4000,
      BD_PORT: 3306,
      CORS_ORIGINES: ['http://localhost:3000', 'https://congo-exchange.com'],
      NIVEAU_JOURNAL: 'info',
    });
  });

  it('cite les variables manquantes sans divulguer les valeurs', () => {
    const valider = () => validerEnv({ ...valide, BD_HOTE: undefined, PORT: 'port-secret' });
    expect(valider).toThrow(ErreurConfiguration);
    expect(valider).toThrow(/BD_HOTE : variable manquante/);
    expect(valider).toThrow(/PORT/);
    expect(valider).not.toThrow(/port-secret|secret-de-test/);
  });

  it.each(['*', 'congo-exchange.com', 'https://congo-exchange.com/chemin', ''])(
    "refuse l'origine CORS « %s »",
    (origine) => {
      expect(() => validerEnv({ ...valide, CORS_ORIGINES: origine })).toThrow(/CORS_ORIGINES/);
    },
  );

  it('exige un mot de passe de base de données en production', () => {
    expect(() => validerEnv({ ...valide, NODE_ENV: 'production', BD_MOT_DE_PASSE: '' })).toThrow(
      /BD_MOT_DE_PASSE/,
    );
  });
});
