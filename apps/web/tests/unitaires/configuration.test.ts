import { describe, expect, it } from 'vitest';
import {
  analyserSaisie,
  composerCreation,
  composerModifications,
  enSaisie,
  estModifie,
  formeParametre,
  reglageChamp,
  reglageParametre,
  type Forme,
} from '@/components/configuration/reglages';
import { analyserDecimal, formaterDecimal, formaterMontant, formaterNumero } from '@/lib/format';
import { etatMaintenance } from '@/lib/maintenance';
import type { Parametre } from '@/lib/api/services';

const parametre = (cle: string, valeur: unknown, typeValeur: Parametre['typeValeur'], unite: string | null = null) =>
  reglageParametre({
    ...{ idParametre: '7', cle, valeur, typeValeur, unite, groupe: 'limites', section: 'reglesLimites' },
    ...{ libelle: cle, description: null, estSensible: true, estPublic: true, version: 1, dateEffet: '', modificateur: null },
  });

describe('nombres', () => {
  it("s'écrivent selon la langue, sans passer par un nombre flottant", () => {
    expect(formaterDecimal('1234567.5', 'fr', 2)).toBe('1\u202f234\u202f567,50');
    expect(formaterDecimal('1234567.5', 'en', 2)).toBe('1,234,567.50');
    expect(formaterDecimal('0.123456789012345678', 'fr')).toBe('0,123456789012345678');
    expect(formaterMontant('240000', 'FC', 'fr', 0)).toBe('240\u202f000\u00a0FC');
  });

  it('se relisent tels que la personne les tape', () => {
    for (const saisie of ['1 000,50', '1\u202f000,50', '1000.50', '1000,5']) {
      expect(analyserDecimal(saisie, 'fr'), saisie).toBe('1000.5');
    }
    expect(analyserDecimal('1,000.50', 'en')).toBe('1000.5');
    for (const saisie of ['', 'abc', '-5', '1,2,3', '1e5']) expect(analyserDecimal(saisie, 'fr'), saisie).toBeNull();
  });

  it('séparent les chiffres des numéros de téléphone', () => {
    expect(formaterNumero('+243990000210', '+243')).toBe('+243 99 000 0210');
    expect(formaterNumero('0992004501', '+243')).toBe('0992004501');
  });
});

describe('saisie des réglages', () => {
  const erreur = (forme: Forme, saisie: string) => analyserSaisie(forme, saisie, 'fr').erreur;

  it("refuse les valeurs que l'API refuserait", () => {
    expect(erreur({ type: 'pourcentage' }, '101')).toBe('pourcentage');
    expect(erreur({ type: 'montant' }, '10,123')).toBe('decimales');
    expect(erreur({ type: 'taux' }, '0')).toBe('positif');
    expect(erreur({ type: 'entier' }, '1,5')).toBe('entier');
    expect(erreur({ type: 'entier' }, '0')).toBe('horsLimites');
    expect(erreur({ type: 'texte' }, '  ')).toBe('requis');
    expect(erreur({ type: 'version' }, '1.2')).toBe('version');
    expect(erreur({ type: 'instructions' }, 'Envoyez <b>10</b>')).toBe('html');
    expect(erreur({ type: 'instructions' }, 'Envoyez {{solde}}')).toBe('variable');
    expect(erreur({ type: 'adresse' }, 'T-court')).toBe('adresseCrypto');
  });

  it('accepte une valeur vide seulement si le réglage est facultatif', () => {
    expect(analyserSaisie({ type: 'montant', vide: null }, '', 'fr')).toEqual({ valeur: null });
    expect(analyserSaisie(formeParametre({ cle: 'assistance.whatsapp', typeValeur: 'texte', unite: null }), '', 'fr')).toEqual({
      valeur: '',
    });
  });

  it('ne compte pas une autre écriture de la même valeur comme un changement', () => {
    const minimum = parametre('limites.achat.minimum', '10', 'montant', 'USD');
    expect(enSaisie(minimum, 'fr')).toBe('10,00');
    expect(estModifie(minimum, '10', 'fr')).toBe(false);
    expect(estModifie(minimum, '10,5', 'fr')).toBe(true);
    expect(estModifie(minimum, 'dix', 'fr')).toBe(true);
  });

  it('garde une date à la minute près', () => {
    const debut = parametre('maintenance.debut', '2027-01-03T02:00:00.000Z', 'texte');
    const saisie = enSaisie(debut, 'fr');
    expect(analyserSaisie(debut, saisie, 'fr')).toEqual({ valeur: '2027-01-03T02:00:00.000Z' });
  });
});

describe('demandes', () => {
  it("regroupent les champs d'une même ligne", () => {
    const champ = (nom: 'montantMinimum' | 'montantMaximum') => reglageChamp('operateursPays', '4', nom, nom, null);
    const demande = composerModifications(
      [
        { reglage: parametre('limites.achat.minimum', '10', 'montant'), saisie: '20' },
        { reglage: champ('montantMinimum'), saisie: '5' },
        { reglage: champ('montantMaximum'), saisie: '' },
      ],
      'Essai',
      'fr',
    );
    expect(demande).toEqual({
      motif: 'Essai',
      creations: [],
      modifications: [
        { entite: 'parametres', cle: 'limites.achat.minimum', valeur: '20' },
        { entite: 'operateursPays', idEntite: '4', valeurs: { montantMinimum: '5', montantMaximum: null } },
      ],
    });
  });

  it('créent une ligne avec ses valeurs connues et déduites', () => {
    const demande = composerCreation(
      { entite: 'operateursMobileMoney', valeurs: {}, completer: ({ nom }) => ({ code: String(nom).toLowerCase() }) },
      [{ reglage: reglageChamp('operateursMobileMoney', '', 'nom', 'Nom', ''), saisie: 'Wave' }],
      'Essai',
      'fr',
    );
    expect(demande.creations).toEqual([{ entite: 'operateursMobileMoney', valeurs: { nom: 'Wave', code: 'wave' } }]);
  });
});

describe('maintenance', () => {
  const creneau = { 'maintenance.debut': '2027-01-03T02:00:00.000Z', 'maintenance.fin': '2027-01-03T04:00:00.000Z' };

  it("n'annonce rien en temps normal ni après le créneau", () => {
    expect(etatMaintenance(undefined, new Date())).toBeNull();
    expect(etatMaintenance({ 'maintenance.active': false }, new Date())).toBeNull();
    expect(etatMaintenance(creneau, new Date('2027-01-03T04:00:00.000Z'))).toBeNull();
  });

  it("annonce le créneau prévu, puis la maintenance ouverte par l'équipe", () => {
    expect(etatMaintenance(creneau, new Date('2027-01-01T00:00:00.000Z'))?.type).toBe('prevue');
    expect(
      etatMaintenance({ ...creneau, 'maintenance.active': true, 'maintenance.message': ' Retour à 4 h. ' }, new Date()),
    ).toEqual({ type: 'enCours', message: 'Retour à 4 h.' });
  });
});
