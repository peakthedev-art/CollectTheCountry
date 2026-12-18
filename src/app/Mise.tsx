import { Link, Outlet } from 'react-router-dom';
import { EnTete } from './EnTete';
import { useTheme } from './useTheme';
import styles from './Mise.module.css';

/** Mise en page commune : en-tête + page courante. */
export function Mise() {
  useTheme();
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
      </footer>
    </>
  );
}
