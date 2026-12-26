/**
 * Puzzles à collectionner, partagés entre le site et api/ (imports avec extension .js).
 * Leurs pièces viennent d'un pack évènement du Marché et se rangent dans l'album puzzle : elles ne comptent
 * pas dans l'album principal. Un puzzle terminé donne une carte spéciale, déduite des pièces possédées.
 */
import type { IdSpeciale } from './objets.js';

export type Puzzle = {
  id: string;
  nom: string;
  /** Lettre des numéros de pièces : N01, N02… */
  prefixe: string;
  image: string;
  /** Pièces par ligne et par colonne. */
  cote: number;
  /** Carte spéciale gagnée une fois le puzzle terminé. */
  carte: IdSpeciale;
};

export type CartePiece = {
  type: 'piece';
  /** Numéro de la pièce, de gauche à droite puis de haut en bas (N01 à N25, A01 à A49). */
  id: string;
  nom: string;
  puzzle: string;
  ligne: number;
  colonne: number;
};

/** Prix de revente d'une pièce en double. */
export const PRIX_PIECE = 100;

export const PUZZLE_NOEL: Puzzle = {
  id: 'noel',
  nom: 'Puzzle de Noël',
  prefixe: 'N',
  image: '/puzzles/noel.webp',
  cote: 5,
  carte: 'S1',
};

export const PUZZLE_NOUVEL_AN: Puzzle = {
  id: 'nouvel-an',
  nom: 'Puzzle du Nouvel An',
  prefixe: 'A',
  image: '/puzzles/nouvel-an.webp',
  cote: 7,
  carte: 'S3',
};

/** Dans l'ordre des pages de l'album puzzle : les nouveaux à la fin. */
export const PUZZLES: readonly Puzzle[] = [PUZZLE_NOEL, PUZZLE_NOUVEL_AN];

export const piecesDe = (p: Puzzle): CartePiece[] =>
  Array.from({ length: p.cote * p.cote }, (_, i) => ({
    type: 'piece',
    id: `${p.prefixe}${String(i + 1).padStart(2, '0')}`,
    nom: `${p.nom}, pièce ${i + 1}`,
    puzzle: p.id,
    ligne: Math.floor(i / p.cote),
    colonne: i % p.cote,
  }));

/** Image d'une pièce déjà découpée. */
export const imagePiece = (p: CartePiece): string => `/puzzles/${p.puzzle}/${p.id}.webp`;

const PIECES = new Map(PUZZLES.flatMap(piecesDe).map((p) => [p.id, p]));
export const pieceParId = (id: string): CartePiece | undefined => PIECES.get(id);
export const estCartePiece = (id: string): boolean => PIECES.has(id);
export const puzzleParId = (id: string): Puzzle | undefined => PUZZLES.find((p) => p.id === id);

export const puzzleTermine = (p: Puzzle, possedes: ReadonlySet<string>): boolean => piecesDe(p).every((x) => possedes.has(x.id));
