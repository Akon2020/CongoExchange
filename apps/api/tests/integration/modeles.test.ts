import { QueryTypes, type ModelStatic, type Model } from 'sequelize';
import * as modeles from '../../src/db/models';
import { Parametre, Utilisateur } from '../../src/db/models';
import { preparerApi, type Api } from './outils/base';

describe('modèles', () => {
  let api: Api;
  beforeAll(async () => {
    api = await preparerApi('modeles');
  }, 120_000);
  afterAll(() => api.fermer());

  it('décrivent exactement les colonnes de leur table', async () => {
    const colonnes = await api.contexte.sequelize.query<{ nom: string; nullable: string; type: string }>(
      `SELECT CONCAT(TABLE_NAME, '.', COLUMN_NAME) AS nom, IS_NULLABLE AS nullable, COLUMN_TYPE AS type
       FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()
       ORDER BY TABLE_NAME, ORDINAL_POSITION`,
      { type: QueryTypes.SELECT },
    );
    // Sous Windows, MySQL enregistre les noms de tables en minuscules ; sous Linux, la casse est exacte.
    const [reglage] = await api.contexte.sequelize.query<{ casse: string | number }>(
      'SELECT @@lower_case_table_names AS casse',
      { type: QueryTypes.SELECT },
    );
    const types = new Map(colonnes.map(({ nom, type }) => [nom, type]));
    const classes = Object.values(modeles).filter(
      (valeur): valeur is ModelStatic<Model> & typeof valeur => 'getTableName' in valeur,
    );
    expect(classes.length).toBeGreaterThan(20);
    for (const modele of classes as ModelStatic<Model>[]) {
      const nomTable = modele.getTableName() as string;
      const table = Number(reglage?.casse) === 1 ? nomTable.toLowerCase() : nomTable;
      const attendues = colonnes.filter(({ nom }) => nom.startsWith(`${table}.`)).map(({ nom }) => nom);
      const attributs = Object.values(modele.getAttributes());
      expect(attributs.map(({ field }) => `${table}.${field}`)).toEqual(attendues);
      for (const { field, type } of attributs) {
        const enumeration = (type as { values?: string[] }).values;
        if (enumeration) {
          expect(types.get(`${table}.${field}`)).toBe(`enum(${enumeration.map((v) => `'${v}'`).join(',')})`);
        }
      }
    }
  });

  it('lisent les valeurs JSON avec leur type', async () => {
    const lire = async (cle: string) => (await Parametre.findOne({ where: { cle } }))?.valeur;
    expect(await lire('connexion.essaisMaximum')).toBe(3);
    expect(await lire('parrainage.gainParInscription')).toBe('0.05');
    expect(await lire('parrainage.actif')).toBe(true);
  });

  it('gardent les identifiants en chaînes et les booléens en booléens', async () => {
    const cree = await Utilisateur.create({
      prenom: 'Essai',
      nom: 'Essai',
      email: 'essai@exemple.test',
      idPays: '1',
      motDePasseHash: 'x',
      codeParrainage: 'CE-ESSAI',
    });
    const lu = await Utilisateur.findByPk(cree.idUtilisateur, { rejectOnEmpty: true });
    expect(cree.idUtilisateur).toBe(lu.idUtilisateur);
    expect(typeof cree.idUtilisateur).toBe('string');
    expect(lu.exigeCodeNouvelAppareil).toBe(true);
    expect(lu.dateInscription).toBeInstanceOf(Date);
  });
});
