import { lazy, Suspense, useEffect } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { solderPartieAbandonnee } from '@/entities/joueur/defaites';
import { preparerSons } from '@/shared/sons';
import { EnTete } from './EnTete';
import { useReferencement } from './useReferencement';
import { useFond } from './useFond';
import { useTheme } from './useTheme';
import styles from './Mise.module.css';

/** Chargé seulement pour qui a choisi un fond acheté. */
const Fond = lazy(() => import('@/entities/marche/Fond').then((m) => ({ default: m.Fond })));

const VERSION = '1.0.0';

/** Mise en page commune : en-tête + page courante. */
export function Mise() {
  useTheme();
  const fond = useFond();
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
        <Outlet />
      </main>
      <footer className={styles.pied}>
        <Link to="/a-propos">À propos, sources et licences</Link>
        <span aria-hidden="true"> · </span>
        <Link to="/probabilites">Probabilités</Link>
        <span aria-hidden="true"> · </span>
        <span>version-{VERSION}</span>
      </footer>
    </>
  );
}
