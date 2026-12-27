import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export const THEMES = ['systeme', 'clair', 'sombre'] as const;
export type ChoixTheme = (typeof THEMES)[number];

export const LANGUES = ['fr', 'en'] as const;
export type Langue = (typeof LANGUES)[number];

interface Preferences {
  theme: ChoixTheme;
  langue: Langue;
  /** Vrai quand les préférences enregistrées ont été lues, ou que leur lecture a échoué. */
  pretes: boolean;
}

/** Préférences d'affichage gardées sur l'appareil. Aucune donnée personnelle ici. */
export const usePreferences = create<Preferences>()(
  persist((): Preferences => ({ theme: 'systeme', langue: 'fr', pretes: false }), {
    name: 'preferences',
    version: 1,
    storage: createJSONStorage(() => AsyncStorage),
    partialize: ({ theme, langue }) => ({ theme, langue }),
    onRehydrateStorage: () => () => usePreferences.setState({ pretes: true }),
  }),
);
