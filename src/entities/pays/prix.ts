/**
 * Prix de revente (recyclage) d'une carte, en pièces. Partagé avec api/ : aucun import sans extension.
 * Dans chaque rareté, le prix suit le pourcentage (pouvoir + défense) / 400 :
 * le bas de la tranche donne le prix minimum, le haut le prix maximum.
 */
import { pourcentageScores, rareteDe, type Rarete } from './rarete.js';

export { pourcentageScores };

export const TRANCHES_PRIX: Record<Rarete, { min: number; max: number; pctMin: number; pctMax: number }> = {
  commun: { min: 1, max: 50, pctMin: 0, pctMax: 32 },
  rare: { min: 51, max: 100, pctMin: 33, pctMax: 42 },
  epic: { min: 101, max: 200, pctMin: 43, pctMax: 54 },
  legendaire: { min: 201, max: 400, pctMin: 55, pctMax: 67 },
  // 82 % : le Mythique le plus fort (Allemagne).
  mythique: { min: 401, max: 800, pctMin: 68, pctMax: 82 },
  ultime: { min: 1500, max: 1500, pctMin: 100, pctMax: 100 },
};

/** Le recyclage paie le double du barème des tranches (avant décembre 2026 : le barème seul). */
export const MULTIPLICATEUR_RECYCLAGE = 2;

/** Ex. : Commun à 32 % → 100 pièces ; Rare à 42 % → 200 ; Mythique à 82 % → 1 600 ; Ultime → 3 000. */
export function prixDe(pouvoir: number, defense: number): number {
  const t = TRANCHES_PRIX[rareteDe(pouvoir, defense)];
  if (t.pctMax === t.pctMin) return t.max * MULTIPLICATEUR_RECYCLAGE;
  const pct = Math.min(t.pctMax, Math.max(t.pctMin, pourcentageScores(pouvoir, defense)));
  return Math.round(t.min + ((pct - t.pctMin) / (t.pctMax - t.pctMin)) * (t.max - t.min)) * MULTIPLICATEUR_RECYCLAGE;
}
