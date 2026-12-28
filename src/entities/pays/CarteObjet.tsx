import { EtoilesObjet } from './EtoilesObjet';
import { COUT_OBJET, effetDe, type CarteObjet } from './objets';
import { SymboleObjet } from './SymboleObjet';
import styles from './CarteObjet.module.css';

type Props = {
  carte: CarteObjet;
  /** Étoiles : elles changent la force de l'objet et la couleur de sa carte. */
  etoiles?: number;
  badge?: string;
  className?: string;
  onSelection?: () => void;
};

/** Carte objet : couleur selon ses étoiles, un grand symbole, son effet, son coût et son numéro (O1 à O18). */
export function CarteObjetVue({ carte, etoiles = 0, badge, className, onSelection }: Props) {
  return (
    <article
      className={[styles.carte, className].filter(Boolean).join(' ')}
      data-etoiles={etoiles}
      data-cliquable={onSelection ? 'true' : undefined}
      aria-label={`Carte objet : ${carte.nom}`}
    >
      <div className={styles.interieur}>
        {badge && <span className={styles.badge}>{badge}</span>}
        <div className={styles.cadre}>
          <SymboleObjet id={carte.id} className={styles.symbole} />
        </div>
        <EtoilesObjet etoiles={etoiles} className={styles.etoiles} />
        <h3 className={styles.nom}>{carte.nom}</h3>
        <p className={styles.effet}>{effetDe(carte.id, etoiles)}</p>
        <p className={styles.pied}>
          <span>Objet · {COUT_OBJET} ⚡</span>
          <span>{carte.id}</span>
        </p>
      </div>
      {etoiles > 0 && <div className={styles.dorure} aria-hidden="true" />}
      {onSelection && (
        <button type="button" className={styles.selection} onClick={onSelection}>
          <span className="visuellement-cache">Voir la carte objet {carte.nom}</span>
        </button>
      )}
    </article>
  );
}
