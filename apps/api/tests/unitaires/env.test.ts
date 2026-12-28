import { ErreurConfiguration, validerEnv } from '../../src/config/env';

const CLE = Buffer.alloc(32, 7).toString('base64');
const valide = {
  NODE_ENV: 'development',
  BD_HOTE: '127.0.0.1',
  BD_NOM: 'congoexchange',
  BD_UTILISATEUR: 'api',
  BD_MOT_DE_PASSE: 'secret-de-test',
  CORS_ORIGINES: 'http://localhost:3000, https://congo-exchange.com',
  JWT_SECRET_ACCES: 'a'.repeat(32),
  JWT_SECRET_RAFRAICHISSEMENT: 'b'.repeat(32),
  CLE_CHIFFREMENT: CLE,
  URL_WEB: 'http://localhost:3000/',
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

  it.each([
    ['JWT_SECRET_ACCES', 'trop-court'],
    ['CLE_CHIFFREMENT', Buffer.alloc(16).toString('base64')],
    ['JWT_SECRET_RAFRAICHISSEMENT', 'a'.repeat(32)],
  ])('refuse un secret faible ou réutilisé : %s', (nom, valeur) => {
    expect(() => validerEnv({ ...valide, [nom]: valeur })).toThrow(new RegExp(nom));
  });

  it.each(['fichiers', '/home/compte/public_html/fichiers', '/home/compte/www', undefined])(
    'refuse en production le dossier de fichiers « %s »',
    (dossier) => {
      const valider = () => validerEnv({ ...valide, NODE_ENV: 'production', STOCKAGE_DOSSIER: dossier });
      expect(valider).toThrow(/STOCKAGE_DOSSIER/);
    },
  );

  it("exige un serveur d'envoi des emails en production", () => {
    expect(() => validerEnv({ ...valide, NODE_ENV: 'production' })).toThrow(/SMTP_HOTE : variable manquante/);
  });
});
