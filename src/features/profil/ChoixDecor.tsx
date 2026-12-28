import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { nombre } from '@/shared/format';
import { Cadenas, Coche } from '@/shared/Marques';
import { Piece } from '@/shared/Piece';
import styles from './Apparence.module.css';

type Decor = { id: string; nom: string; prix: number };

/** Fonds ou décorations : ceux du joueur, à choisir, puis à part ceux qui restent à acheter. */
export function ChoixDecor({
  nom,
  articles,
  possedes,
  actuel,
  large = false,
  apercu,
  onChoisir,
}: {
  /** Nom du groupe de boutons radio. */
  nom: string;
  articles: readonly Decor[];
  possedes: ReadonlySet<string>;
  actuel: string;
  /** Vignettes larges (fonds du site). */
  large?: boolean;
  apercu: (id: string) => ReactNode;
  onChoisir: (id: string) => void;
}) {
  const miens = articles.filter((a) => possedes.has(a.id));
  const aAcheter = articles.filter((a) => !possedes.has(a.id));
  const grille = large ? `${styles.skins} ${styles.fonds}` : styles.skins;
  return (
    <>
      <h3 className={styles.sousTitre}>
        À vous <span>{miens.length}</span>
      </h3>
      <ul className={grille}>
        {miens.map((a) => (
          <li key={a.id}>
            <label className={styles.skin}>
              <input type="radio" name={nom} value={a.id} checked={actuel === a.id} onChange={() => onChoisir(a.id)} />
              {apercu(a.id)}
              <span className={styles.nom}>{a.nom}</span>
              {actuel === a.id ? (
                <span className={styles.actif}>
                  <Coche /> Sélectionné
                </span>
              ) : (
                <span className={styles.utiliser}>Utiliser</span>
              )}
            </label>
          </li>
        ))}
      </ul>
      {aAcheter.length > 0 && (
        <>
          <h3 className={styles.sousTitre}>
            À prendre au Marché <span>{aAcheter.length}</span>
          </h3>
          <ul className={grille}>
            {aAcheter.map((a) => (
              <li key={a.id}>
                <Link to={`/marche?rayon=${large ? 'fonds' : 'skins'}`} className={`${styles.skin} ${styles.verrouille}`}>
                  {apercu(a.id)}
                  <span className={styles.nom}>{a.nom}</span>
                  <span className={styles.prix}>
                    <Cadenas />{' '}
                    {a.prix > 0 ? (
                      <>
                        {nombre(a.prix)} <Piece />
                      </>
                    ) : (
                      'Gratuit'
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
