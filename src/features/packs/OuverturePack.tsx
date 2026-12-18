import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { CartePays, rareteDe, type Pays } from '@/entities/pays';
import { pluriel } from '@/shared/format';
import { Pack } from './Pack';
import styles from './OuverturePack.module.css';

export type CarteTiree = { pays: Pays; nouvelle: boolean };

type Props = {
  /** null tant que le serveur n'a pas répondu. */
  cartes: CarteTiree[] | null;
  onFermer: () => void;
  /** Absent s'il ne reste aucun pack. */
  onSuivant?: () => void;
  /** Préférence : les 3 cartes se retournent ensemble dès leur apparition. */
  retournerTout?: boolean;
};

/** Fenêtre d'ouverture : déchirure du pack, cartes face cachée, retournement une par une, récapitulatif. */
export function OuverturePack({ cartes, onFermer, onSuivant, retournerTout = false }: Props) {
  const dialogue = useRef<HTMLDialogElement>(null);
  const [dechirureFinie, setDechirureFinie] = useState(false);
  const [retournees, setRetournees] = useState<boolean[]>([false, false, false]);
  const boutonsDos = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const d = dialogue.current;
    if (d && !d.open) d.showModal();
    return () => {
      d?.close();
    };
  }, []);

  const enCartes = dechirureFinie && cartes !== null;
  const toutesRetournees = enCartes && retournees.every(Boolean);

  useEffect(() => {
    if (!enCartes) return;
    if (!retournerTout) {
      boutonsDos.current[0]?.focus();
      return;
    }
    // Laisse les cartes se poser face cachée, puis les retourne ensemble.
    const minuteur = window.setTimeout(() => {
      setRetournees([true, true, true]);
    }, 350);
    return () => {
      window.clearTimeout(minuteur);
    };
  }, [enCartes, retournerTout]);

  function retourner(i: number) {
    setRetournees((r) => r.map((v, j) => v || j === i));
    const suivante = retournees.findIndex((v, j) => !v && j !== i);
    if (suivante >= 0) boutonsDos.current[suivante]?.focus();
  }

  const nouvelles = cartes?.filter((c) => c.nouvelle).length ?? 0;
  const cible = cartes?.find((c) => c.nouvelle) ?? cartes?.[0];

  return (
    <dialog
      ref={dialogue}
      className={styles.dialogue}
      aria-labelledby="titre-ouverture"
      onCancel={(e) => {
        e.preventDefault();
        if (cartes !== null) onFermer();
      }}
    >
      <h2 id="titre-ouverture" className={styles.titre}>
        {!enCartes ? 'Ouverture du pack…' : toutesRetournees ? 'Votre pack' : 'Retournez vos cartes'}
      </h2>

      {!enCartes && (
        // Un clic passe l'animation ; les cartes ne s'affichent qu'une fois enregistrées.
        <button type="button" className={styles.zonePack} onClick={() => setDechirureFinie(true)}>
          <span className={styles.pack}>
            <Pack dechire onAnimationFinie={() => setDechirureFinie(true)} />
          </span>
          <span className={styles.attente} aria-live="polite">
            {dechirureFinie ? 'Tirage en cours…' : <span className="visuellement-cache">Passer l’animation</span>}
          </span>
        </button>
      )}

      {enCartes && (
        <>
          <ul className={styles.cartes}>
            {cartes.map((c, i) => {
              const retournee = retournees[i] ?? false;
              return (
                <li
                  key={i}
                  className={styles.emplacement}
                  data-retournee={retournee}
                  data-rarete={rareteDe(c.pays.pouvoir, c.pays.defense)}
                  style={{ '--rang': i } as CSSProperties}
                >
                  <span className={styles.eclat} aria-hidden="true" />
                  <div className={styles.pivot}>
                    <button
                      type="button"
                      ref={(el) => {
                        boutonsDos.current[i] = el;
                      }}
                      className={styles.dos}
                      onClick={() => retourner(i)}
                      disabled={retournee}
                      aria-hidden={retournee}
                      tabIndex={retournee ? -1 : 0}
                    >
                      <svg viewBox="0 0 64 64" className={styles.embleme} aria-hidden="true">
                        <circle cx="32" cy="32" r="20" fill="none" stroke="currentColor" strokeWidth="2" />
                        <path
                          d="M12 32h40M32 12c-8 6-8 34 0 40M32 12c8 6 8 34 0 40"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        />
                      </svg>
                      <span className="visuellement-cache">Retourner la carte {i + 1}</span>
                    </button>
                    <div className={styles.face} aria-hidden={!retournee}>
                      <CartePays pays={c.pays} badge={c.nouvelle ? 'Nouvelle !' : 'Doublon'} />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className={styles.actions}>
            {!toutesRetournees ? (
              <button type="button" className={styles.secondaire} onClick={() => setRetournees([true, true, true])}>
                Tout retourner
              </button>
            ) : (
              <>
                <p className={styles.bilan} role="status">
                  {nouvelles > 0 ? pluriel(nouvelles, 'nouvelle carte', 'nouvelles cartes') : 'Aucune nouvelle carte'}
                  {cartes.length - nouvelles > 0 && `, ${pluriel(cartes.length - nouvelles, 'doublon')}`}
                </p>
                {cible && (
                  <Link className={styles.principal} to={`/album?carte=${cible.pays.id}`}>
                    Voir dans l’album
                  </Link>
                )}
                {onSuivant && (
                  <button type="button" className={styles.principal} onClick={onSuivant}>
                    Ouvrir le pack suivant
                  </button>
                )}
                <button type="button" className={styles.secondaire} onClick={onFermer}>
                  Fermer
                </button>
              </>
            )}
          </div>
        </>
      )}
    </dialog>
  );
}
