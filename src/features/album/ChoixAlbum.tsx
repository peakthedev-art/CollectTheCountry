import { Link } from 'react-router-dom';
import styles from './AlbumPuzzle.module.css';

/** Bascule entre l'album des cartes et celui des puzzles. */
export function ChoixAlbum({ actif }: { actif: 'cartes' | 'puzzles' }) {
  return (
    <nav className={styles.choix} aria-label="Choix de l’album">
      <Link to="/album" aria-current={actif === 'cartes' ? 'page' : undefined}>
        Album principal
      </Link>
      <Link to="/album?livre=puzzles" aria-current={actif === 'puzzles' ? 'page' : undefined}>
        Album puzzle
      </Link>
    </nav>
  );
}
