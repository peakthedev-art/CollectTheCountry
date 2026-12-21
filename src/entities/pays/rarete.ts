/** Raretés : déduites des scores, jamais stockées. */
/** Ultime (noire) : 100 % de pouvoir et de défense, réservée aux États-Unis et à la Russie. */
export type Rarete = 'commun' | 'rare' | 'epic' | 'legendaire' | 'mythique' | 'ultime';

/** Chances d'une carte de pack ; le reste (4 %) revient aux cartes objets (voir objets.ts). */
export const RARETES: readonly { id: Rarete; nom: string; chance: number; maxPourcent: number }[] = [
  { id: 'commun', nom: 'Commun', chance: 0.553, maxPourcent: 20 },
  { id: 'rare', nom: 'Rare', chance: 0.25, maxPourcent: 40 },
  { id: 'epic', nom: 'Epic', chance: 0.12, maxPourcent: 60 },
  { id: 'legendaire', nom: 'Légendaire', chance: 0.03, maxPourcent: 80 },
  { id: 'mythique', nom: 'Mythique', chance: 0.005, maxPourcent: 99 },
  { id: 'ultime', nom: 'Ultime', chance: 0.002, maxPourcent: 100 },
];

/** Scores (pouvoir, défense) : jusqu'à 200 pour un pays, 250 pour les Ultimes (États-Unis, Russie). */
export const SCORE_MAX = 200;
export const SCORE_MAX_ULTIME = 250;

/** (pouvoir + défense) / 400, arrondi au pourcent (82 / 400 = 20,5 % → 21 %) ; plus de 100 % : Ultime. */
export function pourcentageScores(pouvoir: number, defense: number): number {
  return Math.round(((pouvoir + defense) / (2 * SCORE_MAX)) * 100);
}

export function rareteDe(pouvoir: number, defense: number): Rarete {
  const pourcent = pourcentageScores(pouvoir, defense);
  const trouvee = RARETES.find((r) => pourcent <= r.maxPourcent);
  return trouvee ? trouvee.id : 'ultime';
}

export function nomRarete(r: Rarete): string {
  return RARETES.find((x) => x.id === r)?.nom ?? r;
}

/** Coût d'une carte en éclairs pour la poser en partie. */
export const COUT_ECLAIRS: Record<Rarete, number> = {
  commun: 1,
  rare: 2,
  epic: 4,
  legendaire: 6,
  mythique: 9,
  ultime: 12,
};
