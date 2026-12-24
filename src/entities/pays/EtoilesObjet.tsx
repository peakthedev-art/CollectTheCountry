import { etoile } from '@/shared/etoile';
import { ETOILES_OBJET_MAX } from './objets';

const RANGS = Array.from({ length: ETOILES_OBJET_MAX }, (_, i) => i);

/** Étoiles d'un objet : les gagnées en doré, les autres en creux. */
export function EtoilesObjet({ etoiles, className }: { etoiles: number; className?: string }) {
  return (
    <svg viewBox="0 0 100 20" className={className} role="img" aria-label={`${etoiles} étoile${etoiles > 1 ? 's' : ''} sur ${ETOILES_OBJET_MAX}`}>
      {RANGS.map((i) =>
        i < etoiles ? (
          <path key={i} d={etoile(10 + 20 * i, 10.8, 8.6)} fill="#ffd54a" stroke="#4a3208" strokeWidth="1.4" strokeLinejoin="round" />
        ) : (
          <path key={i} d={etoile(10 + 20 * i, 10.8, 7.8)} fill="currentColor" opacity="0.2" />
        ),
      )}
    </svg>
  );
}
