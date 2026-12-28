import { etoile } from '@/shared/etoile';
import { ETOILES_OBJET_MAX } from './objets';

type Props = {
  etoiles: number;
  /** Étoiles possibles : 5 pour un objet (par défaut), 3 pour une Ultime. */
  max?: number;
  className?: string;
};

/** Étoiles d'une carte, objet ou Ultime : les gagnées en doré, les autres en creux. */
export function EtoilesObjet({ etoiles, max = ETOILES_OBJET_MAX, className }: Props) {
  return (
    <svg viewBox={`0 0 ${20 * max} 20`} className={className} role="img" aria-label={`${etoiles} étoile${etoiles > 1 ? 's' : ''} sur ${max}`}>
      {Array.from({ length: max }, (_, i) =>
        i < etoiles ? (
          <path key={i} d={etoile(10 + 20 * i, 10.8, 8.6)} fill="#ffd54a" stroke="#4a3208" strokeWidth="1.4" strokeLinejoin="round" />
        ) : (
          <path key={i} d={etoile(10 + 20 * i, 10.8, 7.8)} fill="currentColor" opacity="0.2" />
        ),
      )}
    </svg>
  );
}
