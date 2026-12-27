import { defineRouting } from 'next-intl/routing';

// Le français, langue par défaut, n'a pas de préfixe : /tarifs, puis /en/tarifs.
// La langue dépend de l'adresse seule : aucun cookie n'est posé.
export const routing = defineRouting({
  locales: ['fr', 'en'],
  defaultLocale: 'fr',
  localePrefix: 'as-needed',
  localeDetection: false,
  localeCookie: false,
});

export type Langue = (typeof routing.locales)[number];
