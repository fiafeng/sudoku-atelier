import { createSSRApp } from 'vue';
import App from './App.vue';

// #ifdef H5
if (import.meta.env.PROD && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  const registerServiceWorker = () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Offline support is an enhancement; keep the app usable if registration fails.
    });
  };
  if (document.readyState === 'complete') registerServiceWorker();
  else window.addEventListener('load', registerServiceWorker, { once: true });
}
// #endif

export function createApp() {
  const app = createSSRApp(App);
  return { app };
}
