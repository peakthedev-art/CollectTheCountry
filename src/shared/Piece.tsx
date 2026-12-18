import styles from './Piece.module.css';

/** Icône de pièce (décorative : le nombre de pièces est toujours écrit à côté). */
export function Piece({ taille = '1em' }: { taille?: string }) {
  return (
    <svg className={styles.piece} viewBox="0 0 24 24" width={taille} height={taille} aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#e0b048" stroke="#8a6416" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="6.5" fill="none" stroke="#fff3c4" strokeWidth="1.2" opacity="0.8" />
      <path d="M9 12h6M12 8.5v7" stroke="#8a6416" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
