import { createBrowserRouter } from 'react-router-dom';
import { Mise } from './Mise';
import { PageIntrouvable } from './PageIntrouvable';
import { PageHome } from '@/features/packs/PageHome';
import { PageCartes } from '@/features/cartes/PageCartes';
import { PageAlbum } from '@/features/album/PageAlbum';
import { PageProfil } from '@/features/profil/PageProfil';
import { PageAPropos } from '@/features/apropos/PageAPropos';

export const routeur = createBrowserRouter([
  {
    element: <Mise />,
    children: [
      { path: '/', element: <PageHome /> },
      { path: '/cartes', element: <PageCartes /> },
      { path: '/album', element: <PageAlbum /> },
      { path: '/profil', element: <PageProfil /> },
      { path: '/a-propos', element: <PageAPropos /> },
      { path: '*', element: <PageIntrouvable /> },
    ],
  },
]);
