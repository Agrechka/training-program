import { mount } from 'svelte';
import App from './App.svelte';
import './app.css';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
}

export default mount(App, { target: document.getElementById('app')! });
