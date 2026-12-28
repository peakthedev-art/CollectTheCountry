/**
 * Cartes à étoiles, partagées entre le site et api/ (imports avec extension .js) : les objets (voir objets.ts)
 * et les Ultimes, dont les étoiles donnent un talent.
 * Un talent n'agit que si la carte est en vie sur le plateau de son camp : rien en main ni dans la défausse.
 */
import { AMELIORATIONS, effetDe, estCarteObjet, ETOILES_OBJET_MAX } from './objets.js';

/** Étoiles d'une Ultime, de 0 (aucun talent) à 3. */
export const ETOILES_ULTIME_MAX = 3;

/** Coût pour passer à 1, 2, 3 étoiles : la carte elle-même reste, `doublons` sont sacrifiés. */
const AMELIORATIONS_ULTIME: typeof AMELIORATIONS = [
  { pieces: 10_000, doublons: 1 },
  { pieces: 20_000, doublons: 2 },
  { pieces: 30_000, doublons: 3 },
];

/**
 * - defense : % de défense en plus aux cartes en défense ;
 * - attaque : % d'attaque en plus aux cartes en attaque ;
 * - eclairs : éclairs en plus par tour ;
 * - pieces : % de pièces en plus à la victoire ;
 * - frein : éclairs en moins pour l'adversaire à chaque tour ;
 * - europe : % de dégâts en moins reçus par la carte elle-même quand une carte d'Europe l'attaque ;
 * - trophees : trophées en plus par victoire contre le bot ;
 * - pack : pack en plus après une victoire contre le bot (force : son rang dans PACKS_TALENT).
 */
export type TypeTalent = 'defense' | 'attaque' | 'eclairs' | 'pieces' | 'frein' | 'europe' | 'trophees' | 'pack';
/** Force au plus bas et au plus haut : tirée au hasard entre les deux. */
type Fourchette = readonly [min: number, max: number];
type Talent = { type: TypeTalent; forces: readonly [Fourchette, Fourchette, Fourchette] };

/** L'Inde : son talent change les pièces d'une victoire, le serveur le vérifie. */
export const CARTE_PIECES = '105';
/** Londres et Séoul : trophées et pack en plus, vérifiés aussi. */
export const CARTE_TROPHEES = 'C173';
export const CARTE_PACK = 'C102';
/** Pack donné par Séoul à 1, 2, 3 étoiles (articles du catalogue). */
export const PACKS_TALENT = [
  { id: 'pack-normal', nom: 'Pack' },
  { id: 'pack-rare', nom: 'Pack Rare' },
  { id: 'super-pack-rare', nom: 'Super pack Rare' },
] as const;

/** Talent de chaque Ultime, par numéro de carte. */
const TALENTS = new Map<string, Talent>([
  // États-Unis
  ['063', { type: 'defense', forces: [[10, 10], [15, 15], [20, 20]] }],
  // Russie
  ['174', { type: 'attaque', forces: [[10, 10], [15, 15], [20, 20]] }],
  // Chine
  ['100', { type: 'eclairs', forces: [[1, 1], [1, 2], [2, 2]] }],
  [CARTE_PIECES, { type: 'pieces', forces: [[10, 10], [20, 20], [30, 30]] }],
  // Tokyo
  ['C110', { type: 'frein', forces: [[1, 1], [1, 2], [2, 2]] }],
  // Paris
  ['C152', { type: 'europe', forces: [[10, 10], [20, 20], [30, 30]] }],
  [CARTE_TROPHEES, { type: 'trophees', forces: [[1, 1], [2, 2], [3, 3]] }],
  [CARTE_PACK, { type: 'pack', forces: [[1, 1], [2, 2], [3, 3]] }],
]);

export const CARTES_A_TALENT: readonly string[] = [...TALENTS.keys()];
export const aUnTalent = (id: string): boolean => TALENTS.has(id);

/** Force du talent `type` d'une carte à ce nombre d'étoiles (null : elle ne l'a pas). */
export function forceTalent(id: string, type: TypeTalent, etoiles: number): Fourchette | null {
  const talent = TALENTS.get(id);
  return talent?.type === type ? (talent.forces[etoiles - 1] ?? null) : null;
}

/** Ce que fait le talent d'une Ultime à ce nombre d'étoiles. */
export function effetTalent(id: string, etoiles: number): string {
  const talent = TALENTS.get(id);
  const force = talent?.forces[etoiles - 1];
  if (!talent || !force) return 'Aucun talent.';
  const [min, max] = force;
  switch (talent.type) {
    case 'defense':
      return `+${max} % de défense à vos cartes en défense.`;
    case 'attaque':
      return `+${max} % d’attaque à vos cartes en attaque.`;
    case 'eclairs':
      return min === max ? `+${max} ⚡ à chaque tour.` : `+${min} ou +${max} ⚡ à chaque tour, au hasard.`;
    case 'pieces':
      return `+${max} % de pièces si vous gagnez avec elle sur le plateau.`;
    case 'frein':
      return min === max ? `−${max} ⚡ à chaque tour de l’adversaire.` : `−${min} ou −${max} ⚡ à chaque tour de l’adversaire, au hasard.`;
    case 'europe':
      return `−${max} % de dégâts quand une carte d’Europe, pays ou capitale, l’attaque.`;
    case 'trophees':
      return `+${max} ${max > 1 ? 'trophées' : 'trophée'} si vous gagnez contre le bot avec elle sur le plateau.`;
    case 'pack':
      return `Un ${PACKS_TALENT[max - 1]!.nom} en plus si vous gagnez contre le bot avec elle sur le plateau.`;
  }
}

/** Effet d'un objet ou talent d'une Ultime à ce nombre d'étoiles. */
export const effetEtoiles = (id: string, etoiles: number): string => (estCarteObjet(id) ? effetDe(id, etoiles) : effetTalent(id, etoiles));

/** Carte qui peut gagner des étoiles : objet ou Ultime. */
export const carteAEtoiles = (id: string): boolean => estCarteObjet(id) || aUnTalent(id);
export const etoilesMaxDe = (id: string): number => (estCarteObjet(id) ? ETOILES_OBJET_MAX : aUnTalent(id) ? ETOILES_ULTIME_MAX : 0);
/** Coût de l'étoile suivante d'une carte qui en a `etoiles` (undefined : aucune de plus). */
export const coutEtoile = (id: string, etoiles: number): (typeof AMELIORATIONS)[number] | undefined =>
  (estCarteObjet(id) ? AMELIORATIONS : aUnTalent(id) ? AMELIORATIONS_ULTIME : [])[etoiles];

/** Pièces d'une victoire avec `etoiles` étoiles à l'Inde sur le plateau (0 : sans son talent). */
export const avecTalentPieces = (pieces: number, etoiles = 0): number =>
  Math.round((pieces * (100 + (forceTalent(CARTE_PIECES, 'pieces', etoiles)?.[1] ?? 0))) / 100);
