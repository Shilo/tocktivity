import type en from './locales/en.json';
import type areas from './locales/areas/en.json';

declare module 'whisper-i18n' {
  interface Register {
    dictionary: typeof en & typeof areas;
  }
}
