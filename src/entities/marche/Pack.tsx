import type { RareteMutation } from '../pays/probabilites';
import styles from './Pack.module.css';

type Props = {
  /** Lance l'animation d'ouverture (déchirure). */
  dechire?: boolean;
  onAnimationFinie?: () => void;
  /** Pack muté : prend la couleur de cette rareté. */
  mutation?: RareteMutation | null;
  /** Joue la transformation (secousse, flash). */
  mute?: boolean;
  /** Décoration du pack (un pack muté garde la couleur de sa rareté). */
  skin?: string;
  /** Nombre de cartes écrit sur le pack. */
  cartes?: number;
  /** Pack continent : habillage océan et bronze, prime sur le skin. */
  continent?: boolean;
};

/** Visuel d'un pack scellé. */
export function Pack({
  dechire = false,
  onAnimationFinie,
  mutation = null,
  mute = false,
  skin,
  cartes = 3,
  continent = false,
}: Props) {
  return (
    <div
      className={styles.pack}
      data-dechire={dechire}
      data-mutation={mutation ?? undefined}
      data-mute={mute}
      data-skin={continent ? undefined : skin}
      data-continent={continent || undefined}
      aria-hidden="true"
    >
      <div className={styles.halo} />
      <div className={styles.haut} />
      <div
        className={styles.corps}
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget) onAnimationFinie?.();
        }}
      >
        <svg viewBox="0 0 64 64" className={styles.embleme}>
          <circle cx="32" cy="32" r="20" fill="none" stroke="currentColor" strokeWidth="3" />
          <path d="M12 32h40M32 12c-8 6-8 34 0 40M32 12c8 6 8 34 0 40" fill="none" stroke="currentColor" strokeWidth="2.5" />
        </svg>
        <span className={styles.titre}>{continent ? 'Continent' : 'Collect The Country'}</span>
        <span className={styles.contenu}>
          {cartes} {cartes > 1 ? 'cartes' : 'carte'}
        </span>
      </div>
      <div className={styles.reflet} />
      <div className={styles.flash} />
    </div>
  );
}
