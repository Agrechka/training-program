import { mount } from 'svelte';
import App from './App.svelte';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-600.css';
import './app.css';
import { watchErrors } from './lib/reports.ts';

watchErrors();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
}

export default mount(App, { target: document.getElementById('app')! });
