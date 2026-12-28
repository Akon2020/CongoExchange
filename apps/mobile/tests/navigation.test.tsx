import { onlineManager } from '@tanstack/react-query';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { StyleSheet } from 'react-native';
import { usePreferences } from '@/services/preferences';
import { darkColors, lightColors } from '@/theme';
import { connecter, simulerApi } from './apiSimulee';

async function ouvrir(initialUrl = '/') {
  await renderRouter('./app', { initialUrl });
  // L'application lit d'abord la session. renderRouter utilise des horloges simulées.
  await act(() => jest.advanceTimersByTimeAsync(50));
}
const appuyer = (role: string, name: string | RegExp) =>
  fireEvent.press(screen.getByRole(role as 'button', { name }));

// Le premier affichage charge et compile toute l'application : il a son propre délai,
// pour que chaque test garde celui de Jest.
beforeAll(async () => {
  simulerApi();
  await ouvrir();
}, 180_000);

beforeEach(async () => {
  await connecter();
  usePreferences.setState({ theme: 'clair', langue: 'fr', presentationVue: true });
});

afterEach(async () => {
  await act(() => onlineManager.setOnline(true));
});

describe('barre du bas', () => {
  it("passe d'un onglet à l'autre et signale celui qui est actif", async () => {
    await ouvrir();
    const onglet = (name: string) => screen.getByRole('tab', { name });
    expect(screen.getAllByRole('tab')).toHaveLength(4);
    expect(onglet('Accueil')).toBeSelected();

    await appuyer('tab', 'Portefeuille');
    expect(screen).toHavePathname('/portefeuille');
    expect(onglet('Portefeuille')).toBeSelected();
    expect(onglet('Accueil')).not.toBeSelected();
  });
});

describe('feuille Échanger', () => {
  it("propose six opérations et ouvre celle qui est choisie en plein écran", async () => {
    await ouvrir();
    expect(screen.queryByText('Que voulez-vous faire ?')).toBeNull();

    await appuyer('button', 'Échanger');
    expect(screen.getByText('Que voulez-vous faire ?')).toBeOnTheScreen();
    for (const nom of ['Acheter', 'Vendre', 'Convertir', 'Envoyer', 'Déposer', 'Retirer']) {
      expect(screen.getByRole('button', { name: new RegExp(`^${nom}, `) })).toBeEnabled();
    }

    await appuyer('button', /^Vendre, /);
    expect(screen).toHavePathname('/echanger/vendre');
    expect(screen.getByRole('header', { name: 'Vendre' })).toBeOnTheScreen();

    await appuyer('button', 'Retour');
    expect(screen).toHavePathname('/');
  });

  it('se ferme sans quitter l’écran, puis peut se rouvrir', async () => {
    await ouvrir('/marches');
    await appuyer('button', 'Échanger');
    await appuyer('button', 'Fermer');
    expect(screen.queryByText('Que voulez-vous faire ?')).toBeNull();
    expect(screen).toHavePathname('/marches');

    await appuyer('button', 'Échanger');
    expect(screen.getByText('Que voulez-vous faire ?')).toBeOnTheScreen();
  });

  it('bloque les six opérations hors connexion et en donne la raison', async () => {
    await ouvrir();
    await act(() => onlineManager.setOnline(false));
    expect(screen.getByText(/^Hors connexion/)).toBeOnTheScreen();

    // L'accueil donne déjà cette raison ; la feuille la répète au-dessus des opérations.
    const raisons = () => screen.getAllByText(/sont indisponibles hors connexion/);
    expect(raisons()).toHaveLength(1);
    await appuyer('button', 'Échanger');
    expect(raisons()).toHaveLength(2);
    expect(screen.getByRole('button', { name: /^Acheter, / })).toBeDisabled();

    await appuyer('button', /^Acheter, /);
    expect(screen).toHavePathname('/');
  });
});

describe('apparence et langue', () => {
  it('applique le thème et la langue tout de suite', async () => {
    await ouvrir('/profil/apparence');
    const couleurTitre = () => StyleSheet.flatten(screen.getByRole('header').props.style).color;
    expect(couleurTitre()).toBe(lightColors.text);

    await appuyer('radio', 'Sombre');
    expect(screen.getByRole('radio', { name: 'Sombre' })).toBeChecked();
    expect(couleurTitre()).toBe(darkColors.text);

    await appuyer('radio', 'English');
    expect(screen.getByRole('header', { name: 'Appearance and language' })).toBeOnTheScreen();
    expect(usePreferences.getState()).toMatchObject({ theme: 'sombre', langue: 'en' });
  });

  it("ramène à l'accueil quand l'écran a été ouvert par un lien", async () => {
    await ouvrir('/profil/apparence');
    await appuyer('button', 'Retour');
    expect(screen).toHavePathname('/');
  });
});

describe('liens incorrects', () => {
  it("affiche l'écran prévu et permet de revenir à l'accueil", async () => {
    await ouvrir('/page/inconnue');
    expect(screen.getByRole('header', { name: "Cette page n'existe pas" })).toBeOnTheScreen();
    await appuyer('button', "Retour à l'accueil");
    expect(screen).toHavePathname('/');
  });

  it("ramène à l'accueil pour une opération inconnue", async () => {
    await ouvrir('/echanger/inconnue');
    expect(screen).toHavePathname('/');
  });
});
