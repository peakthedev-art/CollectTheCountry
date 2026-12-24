import type { RareteImposee } from './catalogue';
import { Embleme } from '@/shared/Logo';
import styles from './Pack.module.css';

type Props = {
  /** Lance l'animation d'ouverture (déchirure). */
  dechire?: boolean;
  onAnimationFinie?: () => void;
  /** Pack muté : prend la couleur de cette rareté. */
  mutation?: RareteImposee | null;
  /** Joue la transformation (secousse, flash). */
  mute?: boolean;
  /** Décoration du pack (un pack muté garde la couleur de sa rareté). */
  skin?: string;
  /** Nombre de cartes écrit sur le pack. */
  cartes?: number;
  /** Pack continent : habillage océan et bronze, prime sur le skin. */
  continent?: boolean;
  /** Pack évènement : habillage de ce puzzle, dont il contient des pièces. */
  puzzle?: string;
};

/** Titre des packs évènement. */
const VOEUX: Record<string, string> = { noel: 'Joyeux Noël', 'nouvel-an': 'Bonne année' };

/** Visuel d'un pack scellé. */
export function Pack({
  dechire = false,
  onAnimationFinie,
  mutation = null,
  mute = false,
  skin,
  cartes = 3,
  continent = false,
  puzzle,
}: Props) {
  return (
    <div
      className={styles.pack}
      data-dechire={dechire}
      data-mutation={mutation ?? undefined}
      data-mute={mute}
      data-skin={continent || puzzle ? undefined : skin}
      data-puzzle={puzzle}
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
        <Embleme className={styles.embleme} />
        <span className={styles.titre}>{puzzle ? (VOEUX[puzzle] ?? 'Puzzle') : continent ? 'Continent' : 'Collect The Country'}</span>
        <span className={styles.contenu}>
          {cartes} {puzzle ? 'pièces' : cartes > 1 ? 'cartes' : 'carte'}
        </span>
      </div>
      <div className={styles.reflet} />
      <div className={styles.flash} />
    </div>
  );
}
