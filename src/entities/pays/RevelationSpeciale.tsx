import { useEffect, useRef, type CSSProperties } from 'react';
import { Piece } from '@/shared/Piece';
import { CarteSpecialeVue } from './CarteSpeciale';
import type { CarteSpeciale } from './objets';
import styles from './RevelationSpeciale.module.css';

/** Pluie de chiffres (Nerd originel), de neige (Noël), d'étincelles (Nouvel An) ou de pièces (Banque) : colonnes fixes, seul leur départ varie. */
const COLONNES = Array.from({ length: 18 }, (_, i) => ({
  place: (i * 100) / 18 + ((i * 37) % 5),
  retard: ((i * 53) % 30) / 10,
  duree: 3.5 + ((i * 29) % 25) / 10,
}));
const CHIFFRES = '3141592653589793238462643383279';

/** Une carte spéciale vient d'être gagnée : elle arrive de dos, tourne et se révèle en pleine page. */
export function RevelationSpeciale({ carte, texte, onFermer }: { carte: CarteSpeciale; texte: string; onFermer: () => void }) {
  const dialogue = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialogue.current;
    if (d && !d.open) d.showModal();
    return () => {
      d?.close();
    };
  }, []);
  return (
    <dialog
      ref={dialogue}
      className={styles.scene}
      data-speciale={carte.id}
      aria-labelledby="titre-revelation"
      onCancel={(e) => {
        e.preventDefault();
        onFermer();
      }}
    >
      <div className={styles.pluie} aria-hidden="true">
        {COLONNES.map((c, i) => (
          <span
            key={i}
            style={{ '--place': `${c.place}%`, '--retard': `${c.retard}s`, '--duree': `${c.duree}s` } as CSSProperties}
          >
            {carte.id === 'S2' ? CHIFFRES.slice(i % 12, (i % 12) + 14) : carte.id === 'S4' ? <Piece taille="1.8em" /> : carte.id === 'S3' ? '✦' : '❄'}
          </span>
        ))}
      </div>
      <span className={styles.rayons} aria-hidden="true" />
      <p className={styles.surtitre}>Carte spéciale débloquée</p>
      <h2 id="titre-revelation" className={styles.titre}>
        {carte.nom}
      </h2>
      <div className={styles.socle}>
        <div className={styles.pivot}>
          <div className={styles.dos} aria-hidden="true">
            ?
          </div>
          <div className={styles.face}>
            <CarteSpecialeVue carte={carte} />
          </div>
        </div>
      </div>
      <p className={styles.texte}>{texte}</p>
      <button type="button" className={styles.fermer} onClick={onFermer} autoFocus>
        Continuer
      </button>
    </dialog>
  );
}
