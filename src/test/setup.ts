// Code that calls `t` finds the English words in memory, as it does in the running app.
import { addDictionary, init } from 'whisper-i18n/svelte';
import en from '../locales/en.json';
import areas from '../locales/areas/en.json';

addDictionary('en', en);
addDictionary('en', areas);
await init({ detect: false, devOverlay: false, fallback: 'en' });
