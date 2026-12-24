import { OBJETS_PAR_PARTIE, type CarteSpeciale } from './objets';
import { SymboleObjet } from './SymboleObjet';
import { PUZZLES } from './puzzles';
import styles from './CarteSpeciale.module.css';

type Props = {
  carte: CarteSpeciale;
  badge?: string;
  className?: string;
  onSelection?: () => void;
};

/** Carte spéciale : cadre doré, illustration pleine largeur (l'image de son puzzle, ou son dessin). */
export function CarteSpecialeVue({ carte, badge, className, onSelection }: Props) {
  const puzzle = PUZZLES.find((p) => p.carte === carte.id);
  return (
    <article
      className={[styles.carte, className].filter(Boolean).join(' ')}
      data-speciale={carte.id}
      data-cliquable={onSelection ? 'true' : undefined}
      aria-label={`Carte spéciale : ${carte.nom}`}
    >
      <div className={styles.interieur}>
        {badge && <span className={styles.badge}>{badge}</span>}
        <div className={styles.cadre}>
          {puzzle ? <img src={puzzle.image} alt="" className={styles.tableau} /> : <SymboleObjet id={carte.id} className={styles.symbole} />}
        </div>
        <h3 className={styles.nom}>{carte.nom}</h3>
        <p className={styles.effet}>{carte.description}</p>
        <p className={styles.pied}>
          <span>
            {carte.cout} ⚡ · {OBJETS_PAR_PARTIE} places
          </span>
          <span>{carte.id}</span>
        </p>
      </div>
      <span className={styles.lustre} aria-hidden="true" />
      {onSelection && (
        <button type="button" className={styles.selection} onClick={onSelection}>
          <span className="visuellement-cache">Voir la carte spéciale {carte.nom}</span>
        </button>
      )}
    </article>
  );
}
