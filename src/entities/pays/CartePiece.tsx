import { imagePiece, puzzleParId, type CartePiece } from './puzzles';
import styles from './CarteSpeciale.module.css';

type Props = {
  carte: CartePiece;
  badge?: string;
  className?: string;
  onSelection?: () => void;
};

/** Pièce de puzzle, présentée comme une carte à l'ouverture d'un pack et dans « Mes cartes ». */
export function CartePieceVue({ carte, badge, className, onSelection }: Props) {
  const puzzle = puzzleParId(carte.puzzle)!;
  return (
    <article
      className={[styles.carte, styles.piece, className].filter(Boolean).join(' ')}
      data-cliquable={onSelection ? 'true' : undefined}
      aria-label={carte.nom}
    >
      <div className={styles.interieur}>
        {badge && <span className={styles.badge}>{badge}</span>}
        <img src={imagePiece(carte)} alt="" decoding="async" className={styles.imagePiece} />
        <h3 className={styles.nom}>{puzzle.nom}</h3>
        <p className={styles.pied}>
          <span>Pièce de puzzle</span>
          <span>{carte.id}</span>
        </p>
      </div>
      {onSelection && (
        <button type="button" className={styles.selection} onClick={onSelection}>
          <span className="visuellement-cache">Voir en grand : {carte.nom}</span>
        </button>
      )}
    </article>
  );
}
