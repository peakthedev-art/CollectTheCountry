import { createBrowserRouter, Navigate } from 'react-router-dom';
import { Mise } from './Mise';
import { PageIntrouvable } from './PageIntrouvable';
import { ErreurRoute } from './ErreurRoute';
import { PageHome } from '@/features/packs/PageHome';

// Pages chargées à la demande : l'accueil s'affiche sans attendre l'album.
const chargeurs = {
  cartes: () => import('@/features/cartes/PageCartes').then((m) => ({ Component: m.PageCartes })),
  album: () => import('@/features/album/PageAlbum').then((m) => ({ Component: m.PageAlbum })),
  jeu: () => import('@/features/jeu/PageJeu').then((m) => ({ Component: m.PageJeu })),
  succes: () => import('@/features/succes/PageSucces').then((m) => ({ Component: m.PageSucces })),
  quetes: () => import('@/features/quetes/PageQuetes').then((m) => ({ Component: m.PageQuetes })),
  marche: () => import('@/features/packs/PageMarche').then((m) => ({ Component: m.PageMarche })),
  profil: () => import('@/features/profil/PageProfil').then((m) => ({ Component: m.PageProfil })),
  parametres: () => import('@/features/parametres/PageParametres').then((m) => ({ Component: m.PageParametres })),
  apropos: () => import('@/features/apropos/PageAPropos').then((m) => ({ Component: m.PageAPropos })),
  probabilites: () =>
    import('@/features/probabilites/PageProbabilites').then((m) => ({ Component: m.PageProbabilites })),
};

/** Charge les autres pages en arrière-plan, pour qu'elles restent consultables hors ligne. */
export function prechargerPages(): void {
  for (const charger of Object.values(chargeurs)) void charger().catch(() => undefined);
}

export const routeur = createBrowserRouter([
  {
    element: <Mise />,
    errorElement: <ErreurRoute />,
    children: [
      { path: '/', element: <PageHome /> },
      { path: '/cartes', lazy: chargeurs.cartes },
      { path: '/album', lazy: chargeurs.album },
      { path: '/jouer', lazy: chargeurs.jeu },
      { path: '/marche', lazy: chargeurs.marche },
      // Ancienne page de la route des trophées, désormais sur l'accueil.
      { path: '/trophees', element: <Navigate to="/" replace /> },
      { path: '/quetes', lazy: chargeurs.quetes },
      { path: '/succes', lazy: chargeurs.succes },
      { path: '/profil', lazy: chargeurs.profil },
      { path: '/parametres', lazy: chargeurs.parametres },
      { path: '/a-propos', lazy: chargeurs.apropos },
      { path: '/probabilites', lazy: chargeurs.probabilites },
      { path: '*', element: <PageIntrouvable /> },
    ],
  },
]);
