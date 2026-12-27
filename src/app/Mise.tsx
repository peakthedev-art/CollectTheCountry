import { lazy, Suspense, useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { noterPage } from '@/entities/joueur/chemin';
import { SkinCartes } from '@/entities/pays';
import { preparerSons } from '@/shared/sons';
import { VERSION } from '@/shared/version';
import { Avis } from './Avis';
import { EnTete } from './EnTete';
import { useReferencement } from './useReferencement';
import { useMiseAJour } from './useMiseAJour';
import { useFond } from './useFond';
import { useSkinCartes } from './useSkinCartes';
import { useTheme } from './useTheme';
import styles from './Mise.module.css';

/** Chargé seulement pour qui a choisi un fond acheté. */
const Fond = lazy(() => import('@/entities/marche/Fond').then((m) => ({ default: m.Fond })));


/** Mise en page commune : en-tête + page courante. */
export function Mise() {
  useTheme();
  const fond = useFond();
  const skinCartes = useSkinCartes();
  useReferencement();
  useMiseAJour();
  const { pathname } = useLocation();
  useEffect(() => {
    noterPage(pathname);
  }, [pathname]);
  useEffect(() => {
    return preparerSons();
  }, []);
  return (
    <>
      {fond && (
        <div className={styles.fond}>
          <Suspense>
            <Fond id={fond} />
          </Suspense>
        </div>
      )}
      <a href="#contenu" className={styles.evitement}>
        Aller au contenu
      </a>
      <EnTete />
      <main id="contenu" className={styles.contenu} tabIndex={-1}>
        <Avis />
        <SkinCartes value={skinCartes}>
          <Outlet />
        </SkinCartes>
      </main>
      <footer className={styles.pied}>
        <Link to="/a-propos">À propos, sources et licences</Link>
        <span aria-hidden="true"> · </span>
        <Link to="/probabilites">Probabilités</Link>
        <span aria-hidden="true"> · </span>
        <Link to="/mises-a-jour">Mises à jour</Link>
        <span aria-hidden="true"> · </span>
        <span>version-{VERSION}</span>
      </footer>
    </>
  );
}
