import type { CSSProperties } from 'react';
import { nomRarete, rareteDe } from './rarete';
import type { Pays } from './types';
import styles from './CartePays.module.css';

type Props = {
  pays: Pays;
  /** Pastille en haut de la carte (« Nouvelle ! », « Doublon »…). */
  badge?: string;
  className?: string;
};

/** Carte d'un pays, format portrait 5 × 7. Toutes les tailles suivent la largeur de la carte. */
export function CartePays({ pays, badge, className }: Props) {
  const rarete = rareteDe(pays.pouvoir, pays.defense);
  return (
    <article
      className={[styles.carte, className].filter(Boolean).join(' ')}
      data-rarete={rarete}
      aria-label={`${pays.nom}, carte ${pays.id}, ${nomRarete(rarete)}`}
    >
      <div className={styles.cadre} aria-hidden="true" />
      <div className={styles.interieur}>
        {badge && <span className={styles.badge}>{badge}</span>}
        <div className={styles.drapeau}>
          <img src={`/drapeaux/${pays.code}.svg`} alt={`Drapeau : ${pays.nom}`} loading="lazy" decoding="async" />
        </div>
        <h3 className={styles.nom}>{pays.nom}</h3>
        <p className={styles.capitale}>{pays.capitale}</p>
        <dl className={styles.jauges}>
          <Jauge sigle="ATQ" titre="Pouvoir (attaque)" valeur={pays.pouvoir} />
          <Jauge sigle="DEF" titre="Défense" valeur={pays.defense} />
        </dl>
        <p className={styles.pied}>
          <span className={styles.rarete}>{nomRarete(rarete)}</span>
          <span className={styles.numero}>
            <span className="visuellement-cache">Numéro </span>
            {pays.id}
          </span>
        </p>
      </div>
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
          <span style={{ '--valeur': valeur / 100 } as CSSProperties} />
        </span>
        <span className={styles.valeur}>{valeur}</span>
      </dd>
    </div>
  );
}
