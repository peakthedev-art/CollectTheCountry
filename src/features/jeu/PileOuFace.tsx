import { useEffect, useRef, useState } from 'react';
import { Embleme } from '@/shared/Logo';
import { BONUS_SECOND, type Camp } from './moteur';
import { CHUTE_PIECE } from './chutePiece';
import styles from './PileOuFace.module.css';

/** Temps pour lire le résultat avant que la partie démarre. */
const LECTURE = 1900;

/**
 * Pile ou face au lancement d'une partie : face, le joueur commence ; pile, l'adversaire.
 * Le résultat est déjà tiré (`premier`) : la pièce tourne et retombe dessus, puis `onFin` démarre la partie.
 */
export function PileOuFace({ premier, adversaire, onFin }: { premier: Camp; adversaire: string; onFin: () => void }) {
  const [tombee, setTombee] = useState(false);
  const fin = useRef(onFin);
  useEffect(() => {
    fin.current = onFin;
  });
  useEffect(() => {
    const chute = window.setTimeout(() => setTombee(true), CHUTE_PIECE);
    const depart = window.setTimeout(() => fin.current(), CHUTE_PIECE + LECTURE);
    return () => {
      window.clearTimeout(chute);
      window.clearTimeout(depart);
    };
  }, []);
  const face = premier === 'joueur';

  return (
    <div className={styles.fond}>
      <div className={styles.lancer} aria-hidden="true">
        <div className={styles.piece} data-resultat={face ? 'face' : 'pile'}>
          <span className={styles.cote} data-cote="face">
            <Embleme className={styles.embleme} />
            Face
          </span>
          <span className={styles.cote} data-cote="pile">
            <strong>1</strong>
            Pile
          </span>
        </div>
      </div>
      <span className={styles.ombre} aria-hidden="true" />

      <ul className={styles.regle}>
        <li data-gagne={(tombee && face) || undefined}>Face : vous commencez</li>
        <li data-gagne={(tombee && !face) || undefined}>Pile : {adversaire} commence</li>
      </ul>
      <p className={styles.resultat} role="status">
        {tombee && (
          <>
            <strong>{face ? 'Face ! À vous de commencer' : `Pile ! ${adversaire} commence`}</strong>
            <span>{face ? `${adversaire.charAt(0).toUpperCase()}${adversaire.slice(1)} reçoit` : 'Vous recevez'} {BONUS_SECOND} ⚡ pour jouer en second</span>
          </>
        )}
      </p>
    </div>
  );
}
