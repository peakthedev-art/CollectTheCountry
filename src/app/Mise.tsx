import { lazy, Suspense, useEffect } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { solderPartieAbandonnee } from '@/entities/joueur/defaites';
import { preparerSons } from '@/shared/sons';
import { EnTete } from './EnTete';
import { useReferencement } from './useReferencement';
import { useTheme } from './useTheme';
import styles from './Mise.module.css';

/** Panneau de développement : seulement avec `npm run dev`, absent des fichiers mis en ligne. */
const PanneauDev = import.meta.env.DEV ? lazy(() => import('./PanneauDev')) : null;

const VERSION = '1.0.0';

/** Mise en page commune : en-tête + page courante. */
export function Mise() {
  useTheme();
  useReferencement();
  // Une partie contre le bot laissée en cours (page rechargée ou fermée) compte comme une défaite.
  useEffect(() => {
    solderPartieAbandonnee();
  }, []);
  useEffect(() => {
    return preparerSons();
  }, []);
  return (
    <>
      <a href="#contenu" className={styles.evitement}>
        Aller au contenu
      </a>
      <EnTete />
      <main id="contenu" className={styles.contenu} tabIndex={-1}>
        <Outlet />
      </main>
      <footer className={styles.pied}>
        <Link to="/a-propos">À propos, sources et licences</Link>
        <span aria-hidden="true"> · </span>
        <Link to="/probabilites">Probabilités</Link>
        <span aria-hidden="true"> · </span>
        <span>version-{VERSION}</span>
      </footer>
      {PanneauDev && (
        <Suspense fallback={null}>
          <PanneauDev />
        </Suspense>
      )}
    </>
  );
}
