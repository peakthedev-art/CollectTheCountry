/**
 * Probabilités du tirage, partagées entre le site et api/ (imports avec extension .js).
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

const poidsValide = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1e6;

function poidsValides<K extends string>(v: unknown, cles: readonly K[]): v is Record<K, number> {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  return cles.every((c) => poidsValide(o[c])) && cles.some((c) => (o[c] as number) > 0);
}

/** Valide des probabilités reçues ; null si la forme est mauvaise ou si tous les poids sont nuls. */
export function lireProbabilites(v: unknown): Probabilites | null {
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  if (!poidsValide(o.mutation) || o.mutation > 100) return null;
  if (!poidsValides(o.mutations, RARETES_MUTATION)) return null;
  if (!poidsValides(o.cartes, RARETES.map((r) => r.id))) return null;
  return {
    mutation: o.mutation,
    mutations: { ...o.mutations },
    cartes: { ...o.cartes },
  };
}

/** Pourcentage que représente chaque poids. */
export function pourcentages<K extends string>(poids: Record<K, number>): Record<K, number> {
  const total = Object.values<number>(poids).reduce((s, p) => s + p, 0);
  return Object.fromEntries(
    Object.entries<number>(poids).map(([k, p]) => [k, total > 0 ? (p / total) * 100 : 0]),
  ) as Record<K, number>;
}
