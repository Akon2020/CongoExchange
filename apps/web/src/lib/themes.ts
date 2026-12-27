/** Thèmes enregistrés par l'API et noms attendus par le site. */
export const THEMES_PROFIL = { systeme: 'system', clair: 'light', sombre: 'dark' } as const;
export type ThemeProfil = keyof typeof THEMES_PROFIL;
