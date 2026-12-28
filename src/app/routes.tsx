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
  trophees: () => import('@/features/packs/PageTrophees').then((m) => ({ Component: m.PageTrophees })),
  profil: () => import('@/features/profil/PageProfil').then((m) => ({ Component: m.PageProfil })),
  misesajour: () => import('@/features/misesajour/PageMisesAJour').then((m) => ({ Component: m.PageMisesAJour })),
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
      // Hors du menu : on y entre par la barre de l'accueil.
      { path: '/trophees', lazy: chargeurs.trophees },
      { path: '/quetes', lazy: chargeurs.quetes },
      { path: '/succes', lazy: chargeurs.succes },
      { path: '/profil', lazy: chargeurs.profil },
      // Anciens paramètres, désormais dans le profil.
      { path: '/parametres', element: <Navigate to="/profil#apparence" replace /> },
      { path: '/mises-a-jour', lazy: chargeurs.misesajour },
      { path: '/a-propos', lazy: chargeurs.apropos },
      { path: '/probabilites', lazy: chargeurs.probabilites },
      { path: '*', element: <PageIntrouvable /> },
    ],
  },
]);
