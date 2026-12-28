/** Raretés : déduites des scores, jamais stockées. */
/** Ultime (noire) : hors échelle, réservée à 4 pays (États-Unis, Chine, Russie, Inde) et 4 capitales (Tokyo, Paris, Londres, Séoul). */
export type Rarete = 'commun' | 'rare' | 'epic' | 'legendaire' | 'mythique' | 'ultime';

/** Chances d'une carte de pack ; le reste (6 %) revient aux cartes objets (voir objets.ts). */
/**
 * `maxPourcent` : dernier pourcentage de la rareté (total des scores sur 400). Seuils réglés pour avoir
 * 4 pays Ultimes, 22 Mythiques, 39 Légendaires, 50 Epics, 36 Rares et 46 Communs.
 */
export const RARETES: readonly { id: Rarete; nom: string; chance: number; maxPourcent: number }[] = [
  { id: 'commun', nom: 'Commun', chance: 0.525, maxPourcent: 32 },
  { id: 'rare', nom: 'Rare', chance: 0.25, maxPourcent: 42 },
  { id: 'epic', nom: 'Epic', chance: 0.12, maxPourcent: 54 },
  { id: 'legendaire', nom: 'Légendaire', chance: 0.03, maxPourcent: 67 },
  { id: 'mythique', nom: 'Mythique', chance: 0.01, maxPourcent: 99 },
  { id: 'ultime', nom: 'Ultime', chance: 0.005, maxPourcent: 100 },
];

/** Scores (pouvoir, défense) : jusqu'à 200 pour un pays, 250 pour les Ultimes. */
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

/** Scores minimum en combat, donc sur les cartes : un pays à 0 (Tuvalu) serait inutilisable. */
export const POUVOIR_MIN = 1;
export const DEFENSE_MIN = 20;

/** Scores montrés et joués ; la rareté et le prix, eux, viennent des scores bruts. */
export const scoresCombat = (p: { pouvoir: number; defense: number }): { pouvoir: number; defense: number } => ({
  pouvoir: Math.max(POUVOIR_MIN, p.pouvoir),
  defense: Math.max(DEFENSE_MIN, p.defense),
});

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
