import { ErreurMetier } from '../../lib/erreurs';
import { lireReleve } from './lectureReleve';

// Le 3 juin à Lubumbashi (UTC+2) commence le 2 juin à 22 h UTC.
const DEBUT = new Date('2026-06-02T22:00:00.000Z');
const lire = (contenu: string) => lireReleve(contenu, '2026-06-03', DEBUT);
const ENTETE = 'idTransaction;date;montant;numeroPayeur';

describe("relevé d'un opérateur", () => {
  it('lit les colonnes dans tout ordre et rend les heures en UTC', () => {
    const { lignes, total } = lire(
      'Montant,Date,IDTRANSACTION\n52.5,2026-06-03 09:15,MP260641\n"1 000,25",2026-06-03T23:59:59,MP260658\n',
    );
    expect(total).toBe('1052.75');
    expect(lignes).toEqual([
      {
        idTransactionOperateur: 'MP260641',
        montant: '52.5',
        numeroPayeur: null,
        dateTransaction: new Date('2026-06-03T07:15:00.000Z'),
      },
      expect.objectContaining({ montant: '1000.25', dateTransaction: new Date('2026-06-03T21:59:59.000Z') }),
    ]);
  });

  it('accepte une journée sans transaction', () => {
    expect(lire(`${ENTETE}\n`)).toEqual({ lignes: [], total: '0' });
  });

  it.each([
    ['un montant nul', 'MP1234;2026-06-03 09:15;0;'],
    ['une sortie', 'MP1234;2026-06-03 09:15;-5;'],
    ['trois décimales', 'MP1234;2026-06-03 09:15;5,255;'],
    ['une date impossible', 'MP1234;2026-06-33 09:15;5;'],
    ['un autre format de date', 'MP1234;03/06/2026 09:15;5;'],
    ['un autre jour', 'MP1234;2026-06-04 00:00;5;'],
    ['un identifiant absent', ';2026-06-03 09:15;5;'],
    ['un doublon', 'MP0001;2026-06-03 09:15;5;'],
  ])('refuse %s, avec le numéro de la ligne', (_nom, ligne) => {
    const contenu = `${ENTETE}\nmp0001;2026-06-03 08:00;5;+243970000412\n${ligne}`;
    expect(() => lire(contenu)).toThrow(ErreurMetier);
    try {
      lire(contenu);
    } catch (erreur) {
      expect(erreur).toMatchObject({ code: 'RELEVE_ILLISIBLE', details: { ligne: 3 } });
    }
  });

  it('refuse un fichier sans les colonnes attendues', () => {
    expect(() => lire('a;b\n1;2')).toThrow('idTransaction, date, montant');
    expect(() => lire('')).toThrow(ErreurMetier);
  });
});
