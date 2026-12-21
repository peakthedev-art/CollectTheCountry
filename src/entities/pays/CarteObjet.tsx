import { COUT_OBJET, type CarteObjet } from './objets';
import { SymboleObjet } from './SymboleObjet';
import styles from './CarteObjet.module.css';

type Props = {
  carte: CarteObjet;
  badge?: string;
  className?: string;
  onSelection?: () => void;
};

/** Carte objet : gris clair, un grand symbole, son effet, son coût et son numéro (O1 à O9). */
export function CarteObjetVue({ carte, badge, className, onSelection }: Props) {
  return (
    <article
      className={[styles.carte, className].filter(Boolean).join(' ')}
      data-cliquable={onSelection ? 'true' : undefined}
      aria-label={`Carte objet : ${carte.nom}`}
    >
      <div className={styles.interieur}>
        {badge && <span className={styles.badge}>{badge}</span>}
        <div className={styles.cadre}>
          <SymboleObjet id={carte.id} className={styles.symbole} />
        </div>
        <h3 className={styles.nom}>{carte.nom}</h3>
        <p className={styles.effet}>{carte.description}</p>
        <p className={styles.pied}>
          <span>Objet · {COUT_OBJET} ⚡</span>
          <span>{carte.id}</span>
        </p>
      </div>
      {onSelection && (
        <button type="button" className={styles.selection} onClick={onSelection}>
          <span className="visuellement-cache">Voir la carte objet {carte.nom}</span>
        </button>
      )}
    </article>
  );
}
