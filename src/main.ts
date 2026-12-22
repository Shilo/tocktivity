import '@fontsource-variable/red-hat-text/wght.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/ui.css';
import './styles/lanes.css';
import { mount } from 'svelte';
import { init, registerLoader } from 'whisper-i18n/svelte';
import { LANGUAGE_KEY, SOURCE_LANGUAGE } from '$lib/i18n';
import App from './App.svelte';

// Each language is a chunk of its own and only the one shown is fetched, before the first paint.
registerLoader(import.meta.glob('./locales/*.json', { import: 'default' }));
await init({ fallback: SOURCE_LANGUAGE, persistKey: LANGUAGE_KEY });

mount(App, { target: document.getElementById('app')! });
