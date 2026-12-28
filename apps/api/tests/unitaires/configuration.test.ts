import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { estAdresseValide } from '../../src/lib/adresses';
import { estSuperieur, normaliserDecimal } from '../../src/lib/argent';
import { corpsDemande, variablesDe } from '../../src/modules/configuration/demandes.schema';
import { GROUPES, PARAMETRES, trouverIncoherence } from '../../src/modules/configuration/parametres';

const DOSSIER = join(__dirname, '../../src/db/seeders/sql');
const lignes = ['20261227090000-donnees-reference.sql', '20261227150000-donnees-identite.sql', '20261228150000-donnees-verification.sql'].flatMap((nom) => [
  ...readFileSync(join(DOSSIER, nom), 'utf8').matchAll(
    /^\('([a-z]\w*(?:\.\w+)+)', '(.*?)', '(?:nombre|texte|booleen|duree|montant|pourcentage)', (?:NULL|'[^']*'), '(\w+)'/gm,
  ),
]);

describe('argent', () => {
  it('normalise sans perdre de précision', () => {
    expect(normaliserDecimal('10.000000000000000000')).toBe('10');
    expect(normaliserDecimal('0.10')).toBe('0.1');
    expect(normaliserDecimal('123456789012345678.123456789012345678')).toBe('123456789012345678.123456789012345678');
    expect(normaliserDecimal('0.000000000000000001')).toBe('0.000000000000000001');
  });

  it('compare des montants, pas des textes', () => {
    expect(estSuperieur('9', '10')).toBe(false);
    expect(estSuperieur('10', '9.999')).toBe(true);
    expect(estSuperieur('5.0', '5')).toBe(false);
  });
});

describe('adresses', () => {
  it.each([
    ['TRC20', 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', true],
    ['TRC20', 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6T', false],
    ['TRC20', 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6', false],
    ['TRC20', '0x55d398326f99059fF775485246999027B3197955', false],
    ['BEP20', '0x55d398326f99059fF775485246999027B3197955', true],
    ['BEP20', '0x55d398326f99059fF775485246999027B319795', false],
    ['SOL', 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', true],
    ['SOL', 'adresse avec espaces 12345', false],
  ])('%s %s : %s', (reseau, adresse, attendu) => {
    expect(estAdresseValide(reseau, adresse)).toBe(attendu);
  });
});

describe('paramètres', () => {
  const valeurs = new Map(lignes.map(([, cle = '', valeur = '']) => [cle, JSON.parse(valeur) as unknown]));

  it('ont tous une règle de saisie, un écran et une valeur de référence valide', () => {
    expect([...valeurs.keys()].sort()).toEqual(Object.keys(PARAMETRES).sort());
    for (const [cle, schema] of Object.entries(PARAMETRES)) {
      expect({ cle, valide: schema.safeParse(valeurs.get(cle)).success }).toEqual({ cle, valide: true });
    }
    for (const [, , , groupe = ''] of lignes) expect(GROUPES).toHaveProperty(groupe);
  });

  it.each([
    ['frais.achat.pourcentage', '100.1'],
    ['frais.achat.pourcentage', '-1'],
    ['frais.achat.pourcentage', '4.1234'],
    ['frais.achat.pourcentage', 5],
    ['limites.achat.minimum', '1e3'],
    ['limites.achat.minimum', '10,5'],
    ['motDePasse.longueurMinimaleClient', 4],
    ['connexion.essaisMaximum', 0],
    ['connexion.essaisMaximum', 2.5],
    ['mobile.versionMinimale', '1.0'],
    ['assistance.whatsapp', '0990000001'],
    ['maintenance.debut', 'demain'],
    ['affichage.themeDefaut', 'rose'],
  ] as const)('refuse %s = %s', (cle, valeur) => {
    expect(PARAMETRES[cle].safeParse(valeur).success).toBe(false);
  });

  it('se contrôlent entre eux', () => {
    const avec = (changements: Record<string, unknown>) =>
      trouverIncoherence(new Map([...valeurs, ...Object.entries(changements)]));
    expect(avec({})).toBeUndefined();
    expect(avec({ 'limites.achat.minimum': '1000.5' })).toBe('limites.achat.maximum');
    const debut = '2026-12-28T02:00:00.000Z';
    expect(avec({ 'maintenance.debut': debut })).toBeUndefined();
    expect(avec({ 'maintenance.debut': debut, 'maintenance.fin': debut })).toBe('maintenance.fin');
  });
});

describe('demande de modification', () => {
  const lire = (demande: object) => corpsDemande.safeParse({ motif: 'Essai', ...demande }).success;
  const modifier = (entite: string, valeurs: object) => lire({ modifications: [{ entite, idEntite: '1', valeurs }] });

  it('refuse une demande vide, un champ inconnu et un identifiant modifié', () => {
    expect(lire({})).toBe(false);
    expect(modifier('pays', {})).toBe(false);
    expect(modifier('pays', { estActif: false })).toBe(true);
    expect(modifier('pays', { codeIso2: 'zz' })).toBe(false);
    expect(modifier('comptesMarchands', { numero: '+243990000001' })).toBe(false);
    expect(modifier('utilisateurs', { nom: 'x' })).toBe(false);
  });

  it("n'accepte dans les instructions que du texte et les deux variables", () => {
    const instructions = (instructionsPaiement: string) => modifier('operateursPays', { instructionsPaiement });
    expect(instructions('1. Saisissez **{{numero_marchand}}** et {{montant}}.')).toBe(true);
    expect(instructions('Votre code : {{code}}')).toBe(false);
    expect(instructions('<img src=x onerror=alert(1)>')).toBe(false);
    expect(variablesDe('{{a}} et {{ b }}')).toEqual(['a', ' b ']);
  });
});
