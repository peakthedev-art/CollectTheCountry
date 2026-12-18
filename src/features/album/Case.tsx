import { CartePays, type Pays } from '@/entities/pays';
import styles from './Album.module.css';

type Props = {
  pays: Pays;
  obtenu: boolean;
  /** Obtenu depuis la dernière visite : reflet animé « Nouveau ». */
  nouveau: boolean;
  /** Arrivée depuis un pack : la carte se pose dans sa case. */
  pose: boolean;
  onAgrandir: (pays: Pays) => void;
};

/** Case numérotée à place fixe : vide (silhouette grise) ou carte complète. */
export function Case({ pays, obtenu, nouveau, pose, onAgrandir }: Props) {
  if (!obtenu) {
    return (
      <div className={styles.caseVide} role="img" aria-label={`Case ${pays.id}, pays non obtenu`}>
        {pays.code === 'TUV' ? (
          <span className={styles.ilots} aria-hidden="true" />
        ) : (
          <img src={`/contours/${pays.code}.svg`} alt="" loading="lazy" decoding="async" className={styles.contour} />
        )}
        <span className={styles.numeroVide} aria-hidden="true">
          {pays.id}
        </span>
      </div>
    );
  }
  return (
    <div className={styles.case} data-nouveau={nouveau} data-pose={pose}>
      <CartePays pays={pays} badge={nouveau ? 'Nouveau' : undefined} />
      <button type="button" className={styles.agrandir} onClick={() => onAgrandir(pays)}>
        <span className="visuellement-cache">Agrandir la carte {pays.nom}</span>
      </button>
    </div>
  );
}
