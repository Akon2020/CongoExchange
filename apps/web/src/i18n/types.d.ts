import type messages from '../messages/fr.json';
import type { Langue } from './routing';

declare module 'next-intl' {
  interface AppConfig {
    Locale: Langue;
    Messages: typeof messages;
  }
}
