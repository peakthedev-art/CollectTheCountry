import { aUnTalent, CarteJeu, CartePays, estCapitale, SymboleObjet, type CarteObjet, type CarteSpeciale, type Pays } from '@/entities/pays';
import { etoilesDe, etoilesObjets } from '@/entities/joueur/etoiles';
import { useJoueur } from '@/entities/joueur/useJoueur';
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
  const { ameliorations } = useJoueur();
  if (!obtenu) {
    return (
      <div className={styles.caseVide} role="img" aria-label={`Case ${pays.id}, ${estCapitale(pays) ? 'capitale non obtenue' : 'pays non obtenu'}`}>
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
      <CartePays
        pays={pays}
        etoiles={aUnTalent(pays.id) ? etoilesDe(etoilesObjets(ameliorations), pays.id) : undefined}
        badge={nouveau ? 'Nouveau' : undefined}
        onSelection={() => onAgrandir(pays)}
      />
    </div>
  );
}

/** Case d'un objet : symbole gris tant qu'on ne l'a pas, puis sa carte. */
export function CaseObjet({
  objet,
  obtenu,
  nouveau,
  pose,
  onAgrandir,
}: Omit<Props, 'pays' | 'onAgrandir'> & { objet: CarteObjet; onAgrandir: (objet: CarteObjet) => void }) {
  const { ameliorations } = useJoueur();
  if (!obtenu) {
    return (
      <div className={styles.caseVide} role="img" aria-label={`Case ${objet.id}, objet non obtenu`}>
        <SymboleObjet id={objet.id} className={styles.symboleVide} />
        <span className={styles.numeroVide} aria-hidden="true">
          {objet.id}
        </span>
      </div>
    );
  }
  return (
    <div className={styles.case} data-nouveau={nouveau} data-pose={pose}>
      <CarteJeu
        carte={objet}
        etoiles={etoilesDe(etoilesObjets(ameliorations), objet.id)}
        badge={nouveau ? 'Nouveau' : undefined}
        onSelection={() => onAgrandir(objet)}
      />
    </div>
  );
}

/** Case d'une carte spéciale : comment l'obtenir, ou un point d'interrogation si elle est secrète. */
export function CaseSpeciale({
  carte,
  obtenu,
  nouveau,
  pose,
  onAgrandir,
}: Omit<Props, 'pays' | 'onAgrandir'> & { carte: CarteSpeciale; onAgrandir: (carte: CarteSpeciale) => void }) {
  if (!obtenu) {
    return (
      <div className={`${styles.caseVide} ${styles.caseSpeciale}`}>
        <p>
          <strong aria-hidden="true">{carte.obtention ? '✦' : '?'}</strong>
          {carte.obtention ?? 'Carte secrète'}
        </p>
        <span className={styles.numeroVide} aria-hidden="true">
          {carte.id}
        </span>
      </div>
    );
  }
  return (
    <div className={styles.case} data-nouveau={nouveau} data-pose={pose}>
      <CarteJeu carte={carte} badge={nouveau ? 'Nouveau' : undefined} onSelection={() => onAgrandir(carte)} />
    </div>
  );
}
