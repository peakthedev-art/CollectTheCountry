import { Link } from 'react-router-dom';
import styles from './AlbumPuzzle.module.css';

/** Bascule entre l'album des cartes celui des capitales et celui des puzzles. */
export function ChoixAlbum({ actif }: { actif: 'cartes' | 'capitales' | 'puzzles' }) {
  return (
    <nav className={styles.choix} aria-label="Choix de l’album">
      <Link to="/album" aria-current={actif === 'cartes' ? 'page' : undefined}>
        Album principal
      </Link>
      <Link to="/album?livre=capitales" aria-current={actif === 'capitales' ? 'page' : undefined}>
        Album des capitales
      </Link>
      <Link to="/album?livre=puzzles" aria-current={actif === 'puzzles' ? 'page' : undefined}>
        Album puzzle
      </Link>
    </nav>
  );
}
