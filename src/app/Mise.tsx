import { useEffect } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { solderPartieAbandonnee } from '@/entities/joueur/defaites';
import { EnTete } from './EnTete';
import { useTheme } from './useTheme';
import styles from './Mise.module.css';

/** Mise en page commune : en-tête + page courante. */
export function Mise() {
  useTheme();
  // Une partie contre le bot laissée en cours (page rechargée ou fermée) compte comme une défaite.
  useEffect(() => {
    solderPartieAbandonnee();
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
      </footer>
    </>
  );
}
