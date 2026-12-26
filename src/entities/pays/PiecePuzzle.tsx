import { CASE, contourPiece } from './formePiece';
import { piecesDe, type Puzzle } from './puzzles';

/**
 * Le puzzle entier, en un seul dessin léger : son image, puis un cache en pointillés sur chaque pièce qui manque.
 * Rien n'est découpé ici (voir scripts/generer-puzzles.ts).
 */
export function PlateauPuzzle({ puzzle, possedes, className }: { puzzle: Puzzle; possedes: ReadonlySet<string>; className?: string }) {
  const taille = puzzle.cote * CASE;
  const tracer = (trouvees: boolean) =>
    piecesDe(puzzle)
      .filter((p) => possedes.has(p.id) === trouvees)
      .map((p) => contourPiece(p.ligne, p.colonne, puzzle.cote))
      .join('');
  const manquantes = tracer(false);
  return (
    <svg viewBox={`0 0 ${taille} ${taille}`} className={className} aria-hidden="true">
      <image href={puzzle.image} width={taille} height={taille} />
      <path d={manquantes} fill="#1d4636" stroke="#1d4636" strokeWidth="3" />
      <path d={manquantes} fill="#f6efdc" fillOpacity="0.07" stroke="#f6efdc" strokeOpacity="0.4" strokeWidth="3" strokeDasharray="9 7" />
      <path d={tracer(true)} fill="none" stroke="#14202a" strokeOpacity="0.7" strokeWidth="2.6" />
    </svg>
  );
}
