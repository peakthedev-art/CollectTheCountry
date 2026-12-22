import type { CSSProperties } from 'react';
import { RENFORT_CONTINENT, type CarteContinent } from './cartesContinent';
import { SCORE_MAX } from './rarete';
import styles from './CarteContinent.module.css';

type Props = {
  carte: CarteContinent;
  badge?: string;
  className?: string;
  onSelection?: () => void;
};

/**
 * Carte continent : format paysage-boussole sur fond d'océan, carte du continent en relief,
 * rose des vents, liseré bronze. Pas d'attaque : une défense, et un renfort pour ses pays.
 */
export function CarteContinentVue({ carte, badge, className, onSelection }: Props) {
  return (
    <article
      className={[styles.carte, className].filter(Boolean).join(' ')}
      data-continent={carte.continent}
      data-cliquable={onSelection ? 'true' : undefined}
      aria-label={`Carte continent : ${carte.nom}`}
    >
      <div className={styles.interieur}>
        <p className={styles.type}>Carte continent</p>
        {badge && <span className={styles.badge}>{badge}</span>}
        <div className={styles.carto}>
          <img src={`/continents/${carte.continent}.svg`} alt="" loading="lazy" decoding="async" />
          <svg className={styles.rose} viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" r="17" fill="none" stroke="currentColor" strokeWidth="1" />
            <path d="M20 3 23 20 20 37 17 20Z" fill="currentColor" />
            <path d="M3 20 20 17 37 20 20 23Z" fill="currentColor" opacity="0.55" />
          </svg>
        </div>
        <h3 className={styles.nom}>{carte.nom}</h3>
        <p className={styles.sous}>+{RENFORT_CONTINENT * 100} % à ses pays en combat</p>
        <dl className={styles.jauges}>
          <Jauge sigle="DEF" titre="Défense" valeur={carte.defense} />
        </dl>
      </div>
      {onSelection && (
        <button type="button" className={styles.selection} onClick={onSelection}>
          <span className="visuellement-cache">Voir la carte continent {carte.nom}</span>
        </button>
      )}
    </article>
  );
}

function Jauge({ sigle, titre, valeur }: { sigle: string; titre: string; valeur: number }) {
  return (
    <div className={styles.jauge}>
      <dt>
        <abbr title={titre}>{sigle}</abbr>
      </dt>
      <dd>
        <span className={styles.barre} aria-hidden="true">
          {/* Jauge pleine à 200 (les Ultimes, au-delà, la remplissent). */}
          <span style={{ '--valeur': Math.min(1, valeur / SCORE_MAX) } as CSSProperties} />
        </span>
        <span className={styles.valeur}>{valeur}</span>
      </dd>
    </div>
  );
}
