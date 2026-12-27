export type Espace = 'client' | 'equipe';

interface DefinitionEspace {
  /** Cookie `httpOnly` posé par l'API : le site vérifie sa présence, jamais son contenu. */
  cookieSession: string;
  connexion: string;
  accueil: string;
  plateforme: 'web' | 'backoffice';
  racineAuth: '/v1/auth' | '/v1/equipe/auth';
}

export const ESPACES: Record<Espace, DefinitionEspace> = {
  client: {
    cookieSession: 'ce_rafraichissement',
    connexion: '/connexion',
    accueil: '/tableau-de-bord',
    plateforme: 'web',
    racineAuth: '/v1/auth',
  },
  equipe: {
    cookieSession: 'ce_equipe_rafraichissement',
    connexion: '/admin/connexion',
    accueil: '/admin',
    plateforme: 'backoffice',
    racineAuth: '/v1/equipe/auth',
  },
};

const PAGES_CLIENT = new Set([
  'tableau-de-bord',
  'marches',
  'acheter',
  'vendre',
  'convertir',
  'envoyer',
  'portefeuille',
  'activite',
  'deposer',
  'retirer',
  'parrainage',
  'notifications',
  'assistance',
  'profil',
]);
const PAGES_EQUIPE_OUVERTES = new Set(['connexion', 'rejoindre', 'mot-de-passe-oublie', 'reinitialisation']);

/** Espace auquel appartient une adresse sans préfixe de langue, ou `null` si elle est ouverte à tous. */
export function espaceProtege(chemin: string): Espace | null {
  const [premier = '', second = ''] = chemin.split('/').filter(Boolean);
  if (premier === 'admin') return PAGES_EQUIPE_OUVERTES.has(second) ? null : 'equipe';
  return PAGES_CLIENT.has(premier) ? 'client' : null;
}

/** Adresse où revenir après la connexion : seulement une page protégée du même espace. */
export function lireSuite(recherche: string, espace: Espace): string {
  const suite = new URLSearchParams(recherche).get('suite') ?? '';
  const { accueil } = ESPACES[espace];
  if (!/^\/[\w/-]*$/.test(suite) || suite.startsWith('//')) return accueil;
  return espaceProtege(suite) === espace ? suite : accueil;
}
