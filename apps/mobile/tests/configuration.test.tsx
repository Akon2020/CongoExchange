// Ce module remplace expo-linking : il doit être chargé avant lui.
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import * as Linking from 'expo-linking';
import { etatMaintenance, etatVersion } from '@/features/configuration/etats';
import { usePreferences } from '@/services/preferences';
import { clientRequetes } from '@/services/reseau';
import { fermerSession, useSession } from '@/services/session';
import { comparerVersions } from '@/utils/version';
import { configuration, connecter, simulerApi } from './apiSimulee';

const regler = (...reglages: Parameters<typeof configuration>) =>
  simulerApi({ 'GET /v1/config/public': configuration(...reglages) });
const publier = (numeroVersion: string, notes: string | null = null) => ({
  android: null,
  ios: { numeroVersion, notes },
});

async function ouvrir(initialUrl = '/') {
  await renderRouter('./app', { initialUrl });
  await act(() => jest.advanceTimersByTimeAsync(50));
}
const appuyer = async (name: string | RegExp) => fireEvent.press(await screen.findByRole('button', { name }));

beforeAll(async () => {
  simulerApi();
  await ouvrir();
}, 180_000);

beforeEach(async () => {
  clientRequetes.clear();
  await act(() => fermerSession());
  await connecter();
  usePreferences.setState({ theme: 'clair', langue: 'fr', presentationVue: true, versionIgnoree: null });
});

describe('comparaison des versions', () => {
  it.each([
    ['1.0.0', '1.0.0', 0],
    ['1.9.0', '1.10.0', -1],
    ['2.0.0', '1.99.99', 1],
    ['1.0.1', '1.0.2', -1],
  ])('compare %s et %s', (a, b, signe) => {
    expect(Math.sign(comparerVersions(a, b))).toBe(signe);
  });
});

describe('version demandée', () => {
  const lire = (parametres: Record<string, unknown>, derniere: string | null, installee = '1.5.0') =>
    etatVersion(
      { parametres, versionsMobiles: { android: null, ios: derniere ? { numeroVersion: derniere, notes: null } : null } },
      'ios',
      installee,
    )?.type ?? null;

  it.each([
    ['sous la version minimale', { 'mobile.versionMinimale': '1.6.0' }, null, 'obligatoire'],
    ['à la version minimale', { 'mobile.versionMinimale': '1.5.0' }, null, null],
    ['avec une version plus récente publiée', { 'mobile.versionMinimale': '1.0.0' }, '1.6.0', 'disponible'],
    ['quand la mise à jour est forcée', { 'mobile.miseAJourForcee': true }, '1.6.0', 'obligatoire'],
    ['forcée, mais déjà à jour', { 'mobile.miseAJourForcee': true }, '1.5.0', null],
    ['forcée, sans version publiée', { 'mobile.miseAJourForcee': true }, null, null],
    ['sans réglage', {}, null, null],
  ])('%s', (_cas, parametres, derniere, attendu) => {
    expect(lire(parametres, derniere)).toBe(attendu);
  });

  it("ne tient pas compte de la version publiée sur l'autre store", () => {
    const versionsMobiles = { android: { numeroVersion: '9.0.0', notes: null }, ios: null };
    expect(etatVersion({ parametres: {}, versionsMobiles }, 'ios', '1.0.0')).toBeNull();
  });
});

describe('maintenance annoncée', () => {
  const creneau = {
    'maintenance.active': false,
    'maintenance.debut': '2026-06-07T02:00:00.000Z',
    'maintenance.fin': '2026-06-07T04:00:00.000Z',
  };
  const lire = (parametres: Record<string, unknown>, maintenant: string) =>
    etatMaintenance({ parametres }, new Date(maintenant));

  it('prévient avant la fin du créneau, sans jamais la déclarer en cours', () => {
    expect(lire(creneau, '2026-06-06T10:00:00Z')?.type).toBe('prevue');
    expect(lire(creneau, '2026-06-07T03:00:00Z')?.type).toBe('prevue');
    expect(lire(creneau, '2026-06-07T04:00:00Z')).toBeNull();
  });

  it("n'annonce pas une reprise déjà dépassée", () => {
    const active = { ...creneau, 'maintenance.active': true };
    expect(lire(active, '2026-06-07T03:00:00Z')).toMatchObject({ type: 'enCours', fin: expect.any(Date) });
    expect(lire(active, '2026-06-07T05:00:00Z')).toMatchObject({ type: 'enCours', fin: null });
  });

  it('ignore un créneau vide, incomplet ou illisible', () => {
    expect(lire({}, '2026-06-06T10:00:00Z')).toBeNull();
    expect(lire({ ...creneau, 'maintenance.fin': null }, '2026-06-06T10:00:00Z')).toBeNull();
    expect(lire({ ...creneau, 'maintenance.debut': 'demain' }, '2026-06-06T10:00:00Z')).toBeNull();
  });
});

describe('mise à jour obligatoire', () => {
  it("bloque l'application sous la version minimale et ouvre le store", async () => {
    const ouvrirLien = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    regler({ 'mobile.versionMinimale': '1.9.0' }, publier('2.0.1'));
    await ouvrir('/portefeuille');
    expect(await screen.findByRole('header', { name: 'Mise à jour nécessaire' })).toBeOnTheScreen();
    for (const numero of ['1.0.0', '1.9.0', '2.0.1']) expect(screen.getByText(numero)).toBeOnTheScreen();
    // L'application derrière l'écran n'est plus accessible.
    expect(screen.queryByRole('tab')).toBeNull();
    await appuyer("Mettre à jour sur l'App Store");
    expect(ouvrirLien).toHaveBeenCalledWith('https://store.test/app');
  });

  it('bloque aussi une personne non connectée et une application verrouillée', async () => {
    regler({ 'mobile.versionMinimale': '1.0.1' });
    await act(() => useSession.setState({ verrouillee: true }));
    await ouvrir();
    expect(await screen.findByText('Mise à jour nécessaire')).toBeOnTheScreen();
    expect(screen.queryByText('Dernière version')).toBeNull();
    await act(() => fermerSession());
    expect(screen.getByText('Mise à jour nécessaire')).toBeOnTheScreen();
  });

  it("laisse entrer quand l'API ne répond pas", async () => {
    simulerApi({ 'GET /v1/config/public': [503] });
    await ouvrir();
    expect(screen.getAllByRole('tab')).toHaveLength(4);
  });
});

describe('mise à jour disponible', () => {
  it("se propose sur l'accueil, puis plus pour la même version", async () => {
    regler({ 'mobile.versionMinimale': '1.0.0' }, publier('1.1.0', 'Paiement plus rapide\n\nCorrections'));
    await ouvrir('/marches');
    await waitFor(() => expect(clientRequetes.getQueryData(['configuration'])).toBeDefined());
    expect(screen.queryByText('Nouvelle version 1.1.0')).toBeNull();

    await fireEvent.press(screen.getByRole('tab', { name: 'Accueil' }));
    expect(await screen.findByText('Nouvelle version 1.1.0')).toBeOnTheScreen();
    expect(screen.getByText('Paiement plus rapide')).toBeOnTheScreen();
    expect(screen.getByText('Corrections')).toBeOnTheScreen();
    await appuyer('Plus tard');
    expect(screen.queryByText('Nouvelle version 1.1.0')).toBeNull();
    expect(usePreferences.getState().versionIgnoree).toBe('1.1.0');
  });

  it('revient après un verrouillage qui a fermé la feuille', async () => {
    regler({}, publier('1.1.0'));
    await ouvrir();
    expect(await screen.findByText('Nouvelle version 1.1.0')).toBeOnTheScreen();
    await act(() => useSession.setState({ verrouillee: true }));
    expect(screen.queryByText('Nouvelle version 1.1.0')).toBeNull();
    expect(usePreferences.getState().versionIgnoree).toBeNull();
    await act(() => useSession.setState({ verrouillee: false }));
    expect(await screen.findByText('Nouvelle version 1.1.0')).toBeOnTheScreen();
  });
});

describe('maintenance', () => {
  it('laisse consulter le compte sans opération possible, puis disparaît à la reprise', async () => {
    regler({ 'maintenance.active': true, 'maintenance.message': '' });
    await ouvrir();
    expect(await screen.findByRole('header', { name: 'Maintenance en cours' })).toBeOnTheScreen();
    expect(screen.getByText(/Les achats, ventes, dépôts et retraits sont suspendus/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: "Contacter l'assistance" })).toBeOnTheScreen();

    await appuyer('Consulter mon portefeuille');
    expect(screen).toHavePathname('/portefeuille');
    expect(screen.getByText('Maintenance en cours. Les opérations sont suspendues.')).toBeOnTheScreen();
    await appuyer('Échanger');
    expect(screen.getByRole('button', { name: /^Acheter, / })).toBeDisabled();
    await appuyer('Fermer');

    regler();
    await act(() => jest.advanceTimersByTimeAsync(61_000));
    await waitFor(() => expect(screen.queryByText(/Maintenance en cours/)).toBeNull());
    await appuyer('Échanger');
    expect(screen.getByRole('button', { name: /^Acheter, / })).toBeEnabled();

    // Une nouvelle maintenance s'annonce à nouveau.
    regler({ 'maintenance.active': true, 'maintenance.message': 'Changement de serveur.' });
    await act(() => clientRequetes.refetchQueries({ queryKey: ['configuration'] }));
    expect(await screen.findByText(/^Changement de serveur\./)).toBeOnTheScreen();
  });

  it("annonce l'heure de reprise", async () => {
    const fin = new Date(Date.now() + 40 * 24 * 3600_000);
    regler({ 'maintenance.active': true, 'maintenance.fin': fin.toISOString() });
    await ouvrir();
    expect(await screen.findByText(/reprendront le/)).toHaveTextContent(new RegExp(`reprendront le ${fin.getDate()} .+ à \\d{2}:\\d{2}\\.$`));
  });

  it('prévient à la connexion et sur les onglets', async () => {
    const debut = new Date(2099, 5, 7, 2);
    const fin = new Date(2099, 5, 7, 4);
    regler({ 'maintenance.debut': debut.toISOString(), 'maintenance.fin': fin.toISOString() });
    const annonce = 'Maintenance prévue dimanche 7 juin, de 02:00 à 04:00. Les opérations seront suspendues.';
    await ouvrir();
    expect(await screen.findByText(annonce)).toBeOnTheScreen();
    await act(() => fermerSession());
    expect(await screen.findByText('Bon retour')).toBeOnTheScreen();
    expect(screen.getByText(annonce)).toBeOnTheScreen();
  });
});
