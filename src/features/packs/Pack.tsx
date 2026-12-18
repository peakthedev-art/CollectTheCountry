import styles from './Pack.module.css';

/** Visuel d'un pack scellé ; `dechire` lance l'animation d'ouverture. */
export function Pack({ dechire = false, onAnimationFinie }: { dechire?: boolean; onAnimationFinie?: () => void }) {
  return (
    <div className={styles.pack} data-dechire={dechire} aria-hidden="true">
      <div className={styles.haut} />
      <div className={styles.corps} onAnimationEnd={onAnimationFinie}>
        <svg viewBox="0 0 64 64" className={styles.embleme}>
          <circle cx="32" cy="32" r="20" fill="none" stroke="currentColor" strokeWidth="3" />
          <path d="M12 32h40M32 12c-8 6-8 34 0 40M32 12c8 6 8 34 0 40" fill="none" stroke="currentColor" strokeWidth="2.5" />
        </svg>
        <span className={styles.titre}>Collect The Country</span>
        <span className={styles.contenu}>3 cartes</span>
      </div>
    </div>
  );
}
