/**
 * Probabilités du tirage, utilisées par le serveur (api/) pour tirer les cartes.
 * Les valeurs sont des poids : seule leur proportion compte (59,3 / 25 / 12 / 3 / 0,5 / 0,2 = 59,3 %, 25 %…).
 */
import { RARETES, type Rarete } from './rarete.js';

/** Raretés possibles d'une mutation (jamais Ultime). */
export type RareteMutation = 'rare' | 'epic' | 'legendaire' | 'mythique';
export const RARETES_MUTATION: readonly RareteMutation[] = ['rare', 'epic', 'legendaire', 'mythique'];

export type Probabilites = {
  /** Chance qu'un pack soit muté, en % (0 à 100). */
  mutation: number;
  /** Poids de chaque rareté quand le pack est muté. */
  mutations: Record<RareteMutation, number>;
  /** Poids de chaque rareté pour une carte d'un pack normal. */
  cartes: Record<Rarete, number>;
};

export const PROBABILITES: Probabilites = {
  mutation: 10,
  mutations: { rare: 68, epic: 25, legendaire: 5, mythique: 2 },
  // En pour cent, au dixième près (0,593 → 59,3) : les poids décimaux sont tirés au dix-millième.
  cartes: Object.fromEntries(RARETES.map((r) => [r.id, Math.round(r.chance * 1000) / 10])) as Record<Rarete, number>,
};
