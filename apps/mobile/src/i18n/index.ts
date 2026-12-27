import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { usePreferences } from '@/services/preferences';
import en from './en.json';
import fr from './fr.json';

const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources: { fr: { translation: fr }, en: { translation: en } },
  lng: usePreferences.getState().langue,
  fallbackLng: 'fr',
  interpolation: { escapeValue: false },
});

usePreferences.subscribe(({ langue }) => {
  if (langue !== i18n.language) void i18n.changeLanguage(langue);
});

export default i18n;
