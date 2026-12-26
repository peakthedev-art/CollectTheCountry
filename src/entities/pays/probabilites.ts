/**
 * Probabilités du tirage, utilisées par le serveur (api/) pour tirer les cartes.
 * D'abord objet ou pays (`objet` %), puis la rareté du pays selon les poids de `cartes`.
 * Avec les 6 % d'objets, les poids se lisent directement en % : 53,3 / 25 / 12 / 3 / 0,5 / 0,2.
 */
import { CHANCE_OBJET } from './objets.js';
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
  /** Chance qu'une carte d'un pack normal, muté ou non, soit un objet, en %. */
  objet: number;
};

export const PROBABILITES: Probabilites = {
  mutation: 10,
  mutations: { rare: 68, epic: 25, legendaire: 5, mythique: 2 },
  // En pour cent, au dixième près (0,533 → 53,3) : les poids décimaux sont tirés au dix-millième.
  cartes: Object.fromEntries(RARETES.map((r) => [r.id, Math.round(r.chance * 1000) / 10])) as Record<Rarete, number>,
  objet: CHANCE_OBJET,
};

/** Chances d'une carte de pack chanceux, en % (total : 100) : que des pays, jamais de mutation. */
export const CHANCES_CHANCEUX: Record<Rarete, number> = { commun: 35, rare: 25, epic: 24, legendaire: 10, mythique: 4, ultime: 2 };
