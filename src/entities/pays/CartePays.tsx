import { useContext, type CSSProperties } from 'react';
import { RARETES, nomRarete, rareteDe, SCORE_MAX, scoresCombat } from './rarete';
import { EtoilesObjet } from './EtoilesObjet';
import { SkinCartes } from './skinCartes';
import { aUnTalent, ETOILES_ULTIME_MAX } from './talents';
import { Silhouette } from './Silhouette';
import { CONTINENTS, estCarteCapitale, type Continent, type Pays } from './types';
import styles from './CartePays.module.css';

/** Continent sous le nom d'un pays, en court pour tenir sur une ligne. */
const nomCourt = (id: Continent) => CONTINENTS.find((c) => c.id === id)?.nom.replace(' et centrale', '');

type Props = {
  pays: Pays;
  /** Étoiles d'une Ultime (absent : non affichées) ; dès la première, la carte prend un cadre doré. */
  etoiles?: number;
  /** Pastille en haut de la carte (« Nouvelle ! », « Doublon »…). */
  badge?: string;
  className?: string;
  /** Rend la carte cliquable (agrandir, voir les infos). */
  onSelection?: () => void;
};

/**
 * Carte d'un pays ou d'une capitale (drapeau de son pays derrière une silhouette de ville), format portrait 5 × 7. Chaque rareté a son propre habillage : matière du cadre,
 * fond, ornements, gemmes (1 à 5) et reflet ; le nom de la rareté reste écrit.
 */
export function CartePays({ pays, etoiles, badge, className, onSelection }: Props) {
  const skin = useContext(SkinCartes);
  const rarete = rareteDe(pays.pouvoir, pays.defense);
  const { pouvoir, defense } = scoresCombat(pays);
  const capitale = estCarteCapitale(pays.id);
  const rang = RARETES.findIndex((r) => r.id === rarete) + 1;
  return (
    <article
      className={[styles.carte, className].filter(Boolean).join(' ')}
      data-rarete={rarete}
      data-capitale={capitale || undefined}
      data-skin={skin ?? undefined}
      data-cliquable={onSelection ? 'true' : undefined}
      aria-label={`${pays.nom}, ${capitale ? 'capitale' : 'pays'}, carte ${pays.id}, ${nomRarete(rarete)}`}
    >
      <div className={styles.cadre} aria-hidden="true" />
      <div className={styles.interieur}>
        <div className={styles.decor} aria-hidden="true" />
        <div className={styles.ornements} aria-hidden="true" />
        <span className={styles.genre}>{capitale ? 'Capitale' : 'Pays'}</span>
        {badge && <span className={styles.badge}>{badge}</span>}
        <div className={styles.drapeau}>
          <img src={`/drapeaux/${pays.code}.svg`} alt={`Drapeau : ${capitale ? pays.capitale : pays.nom}`} loading="lazy" decoding="async" />
          {capitale && <Silhouette id={pays.id} className={styles.ville} />}
          {etoiles !== undefined && aUnTalent(pays.id) && <EtoilesObjet etoiles={etoiles} max={ETOILES_ULTIME_MAX} className={styles.etoiles} />}
        </div>
        <h3 className={styles.nom}>{pays.nom}</h3>
        {/* Pays d'une capitale, continent d'un pays : le nom d'une ville ferait croire à une carte capitale. */}
        <p className={styles.origine}>{capitale ? pays.capitale : nomCourt(pays.continent)}</p>
        <dl className={styles.jauges}>
          <Jauge sigle="ATQ" titre={capitale ? 'Pouvoir (attaque) : touristes par an' : 'Pouvoir (attaque)'} valeur={pouvoir} />
          <Jauge sigle="DEF" titre={capitale ? 'Défense : PIB de la ville' : 'Défense'} valeur={defense} />
        </dl>
        <p className={styles.pied}>
          <span className={styles.rarete}>
            <span className={styles.gemmes} aria-hidden="true">
              {'◆'.repeat(rang)}
            </span>
            {nomRarete(rarete)}
          </span>
          <span className={styles.numero}>
            <span className="visuellement-cache">Numéro </span>
            {pays.id}
          </span>
        </p>
      </div>
      <div className={styles.reflet} aria-hidden="true" />
      {!!etoiles && <div className={styles.dorure} aria-hidden="true" />}
      {onSelection && (
        <button type="button" className={styles.selection} onClick={onSelection}>
          <span className="visuellement-cache">Voir la carte {pays.nom}</span>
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
