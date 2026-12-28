import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { CarteJeu, effetEtoiles, type CarteObjet, type Pays } from '@/entities/pays';
import { etoile } from '@/shared/etoile';
import { pluriel } from '@/shared/format';
import { sonRenfort } from '@/shared/sons';
import { obtenirDonnees } from './store';
import styles from './AnimationEtoile.module.css';

/** L'étoile touche la carte à cet instant, en ms (même durée que l'animation `chute`) : la carte change alors de niveau. */
const IMPACT = 900;
/** Éclats projetés à l'impact, répartis en cercle. */
const ECLATS = Array.from({ length: 16 }, (_, i) => ({ angle: i * 22.5 + ((i * 7) % 9), portee: 130 + ((i * 53) % 90) }));

/** Un objet ou une Ultime gagne une étoile : elle tombe sur sa carte, qui prend sa nouvelle couleur dans une gerbe d'éclats. */
export function AnimationEtoile({ carte, etoiles, onFermer }: { carte: CarteObjet | Pays; etoiles: number; onFermer: () => void }) {
  const dialogue = useRef<HTMLDialogElement>(null);
  const [touchee, setTouchee] = useState(false);

  useEffect(() => {
    const d = dialogue.current;
    if (d && !d.open) d.showModal();
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const minuteur = window.setTimeout(
      () => {
        setTouchee(true);
        if (obtenirDonnees().sons) sonRenfort();
      },
      reduit ? 0 : IMPACT,
    );
    return () => {
      window.clearTimeout(minuteur);
      d?.close();
    };
  }, []);

  return (
    <dialog
      ref={dialogue}
      className={styles.scene}
      data-etoiles={etoiles}
      data-touchee={touchee || undefined}
      style={{ '--impact': `${IMPACT}ms` } as CSSProperties}
      aria-labelledby="titre-etoile"
      onCancel={(e) => {
        e.preventDefault();
        onFermer();
      }}
    >
      <h2 id="titre-etoile" className={styles.titre}>
        {carte.nom} passe à {pluriel(etoiles, 'étoile')} !
      </h2>
      <div className={styles.socle}>
        <div className={styles.carte}>
          <CarteJeu carte={carte} etoiles={touchee ? etoiles : etoiles - 1} />
        </div>
        {touchee ? (
          <div className={styles.gerbe} aria-hidden="true">
            <span className={styles.onde} />
            {ECLATS.map((e, i) => (
              <span key={i} className={styles.eclat} style={{ '--angle': `${e.angle}deg`, '--portee': `${e.portee}px` } as CSSProperties} />
            ))}
          </div>
        ) : (
          <svg viewBox="0 0 100 100" className={styles.etoile} aria-hidden="true">
            <path d={etoile(50, 54, 46)} fill="#ffd54a" stroke="#4a3208" strokeWidth="5" strokeLinejoin="round" />
          </svg>
        )}
      </div>
      <p className={styles.effets}>
        <span>{effetEtoiles(carte.id, etoiles - 1)}</span>
        <span aria-label="devient">↓</span>
        <strong>{effetEtoiles(carte.id, etoiles)}</strong>
      </p>
      <button type="button" className={styles.fermer} onClick={onFermer} autoFocus>
        Continuer
      </button>
    </dialog>
  );
}
