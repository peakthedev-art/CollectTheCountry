import { FenetreFin } from './FenetreFin';
import styles from './Partie.module.css';

const AUCUN_PACK = { article: undefined, tirage: null, ouvert: false, onFermer: () => undefined };

/** Fin de la partie d'entraînement : rien de gagné ni de perdu, place aux vraies parties. */
export function FinEntrainement({
  gagne,
  raison,
  onQuitter,
}: {
  gagne: boolean;
  raison: string | null;
  onQuitter: () => void;
}) {
  return (
    <FenetreFin
      gagne={gagne}
      icone={gagne ? 'medaille' : 'epees'}
      titre={gagne ? 'Entraînement réussi !' : 'Entraînement terminé'}
      onQuitter={onQuitter}
      pack={AUCUN_PACK}
    >
      {raison && <p>{raison}</p>}
      <p className={styles.cadeau}>
        Vous connaissez les bases. Les vraies parties contre le bot rapportent un <strong>Super pack</strong>, des{' '}
        <strong>pièces</strong> et des <strong>trophées</strong> à chaque victoire, avec une minute par tour.
      </p>
      <button type="button" className={styles.finBouton} onClick={onQuitter} autoFocus>
        Retour au menu
      </button>
    </FenetreFin>
  );
}
