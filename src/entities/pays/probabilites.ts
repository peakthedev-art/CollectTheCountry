/**
 * Probabilités du tirage, utilisées par le serveur (api/) pour tirer les cartes.
 * Les valeurs sont des poids : seule leur proportion compte (38 / 25 / 20 / 10 / 5 / 2 = 38 %, 25 %…).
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

export const PROBABILITES_INITIALES: Probabilites = {
  mutation: 15,
  mutations: { rare: 50, epic: 35, legendaire: 10, mythique: 5 },
  cartes: Object.fromEntries(RARETES.map((r) => [r.id, Math.round(r.chance * 100)])) as Record<Rarete, number>,
};
