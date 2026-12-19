import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/inter';
import './styles/global.css';
import { prechargerPages, routeur } from './routes';

const racine = document.getElementById('root');
if (!racine) throw new Error('Élément #root introuvable');

createRoot(racine).render(
  <StrictMode>
    <RouterProvider router={routeur} />
  </StrictMode>,
);

// Hors ligne : service worker en production, puis préchargement des autres pages pour le remplir.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      // Sans service worker (navigateur qui le refuse, navigation privée), le jeu marche quand même,
      // seulement sans le mode hors ligne : rien à signaler dans la console.
      .catch(() => undefined)
      .finally(() => {
        const plusTard = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 2000));
        plusTard(() => {
          prechargerPages();
        });
      });
  });
}
