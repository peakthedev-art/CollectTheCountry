import { useId } from 'react';
import { CASE, contourPiece, MARGE } from './formePiece';
import { puzzleParId, type CartePiece } from './puzzles';

/** Une pièce découpée dans l'image de son puzzle ; `vide` : seulement son contour. */
export function ImagePiece({ piece, vide = false, className }: { piece: CartePiece; vide?: boolean; className?: string }) {
  const id = useId();
  const puzzle = puzzleParId(piece.puzzle)!;
  const taille = puzzle.cote * CASE;
  const contour = contourPiece(piece.ligne, piece.colonne, puzzle.cote);
  const cadre = `${piece.colonne * CASE - MARGE} ${piece.ligne * CASE - MARGE} ${CASE + 2 * MARGE} ${CASE + 2 * MARGE}`;
  return (
    <svg viewBox={cadre} className={className} aria-hidden="true">
      {vide ? (
        <path d={contour} fill="currentColor" fillOpacity="0.08" stroke="currentColor" strokeOpacity="0.45" strokeWidth="3" strokeDasharray="9 7" />
      ) : (
        <>
          <clipPath id={id}>
            <path d={contour} />
          </clipPath>
          <image href={puzzle.image} width={taille} height={taille} clipPath={`url(#${id})`} />
          <path d={contour} fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="5" clipPath={`url(#${id})`} />
          <path d={contour} fill="none" stroke="#14202a" strokeOpacity="0.7" strokeWidth="2.4" />
        </>
      )}
    </svg>
  );
}
