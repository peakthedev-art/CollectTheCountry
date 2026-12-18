/**
 * Règles d'un deck de jeu, communes aux Paramètres (composition) et à Jouer (lancement, deck du bot).
 * - 5 pays différents ;
 * - BUDGET_DECK éclairs au plus en tout (coût de pose selon la rareté) ;
 * - au moins 2 cartes de COUT_PLACEMENT_MAX éclairs ou moins, pour le placement gratuit du début.
 */
import { COUT_ECLAIRS, rareteDe, type Pays } from '@/entities/pays';
import { CARTES_PAR_DECK } from './store';

export const BUDGET_DECK = 25;
/** Coût maximal d'une carte posée gratuitement au début (Epic). */
export const COUT_PLACEMENT_MAX = 4;
/** Cartes posées gratuitement au début : un défenseur et un attaquant. */
export const CARTES_PLACEMENT = 2;
/** Bonus de pouvoir des cartes d'un continent présent au moins 3 fois dans le deck. */
export const SEUIL_CONTINENT = 3;
export const BONUS_CONTINENT = 0.1;

export const coutPays = (p: Pays): number => COUT_ECLAIRS[rareteDe(p.pouvoir, p.defense)];

export type BilanDeck = {
  valide: boolean;
  cout: number;
  placables: number;
  /** Continents qui donnent le bonus. */
  continents: string[];
  /** Pourquoi le deck ne peut pas jouer (null s'il est valide). */
  raison: string | null;
};

export function continentsBonus(deck: readonly Pays[]): string[] {
  const compte = new Map<string, number>();
  for (const p of deck) compte.set(p.continent, (compte.get(p.continent) ?? 0) + 1);
  return [...compte].filter(([, n]) => n >= SEUIL_CONTINENT).map(([c]) => c);
}

export function bilanDeck(deck: readonly Pays[]): BilanDeck {
  const cout = deck.reduce((s, p) => s + coutPays(p), 0);
  const placables = deck.filter((p) => coutPays(p) <= COUT_PLACEMENT_MAX).length;
  const raison =
    deck.length !== CARTES_PAR_DECK
      ? `Il faut ${CARTES_PAR_DECK} cartes (${deck.length} pour l’instant).`
      : cout > BUDGET_DECK
        ? `Budget dépassé : ${cout} ⚡ sur ${BUDGET_DECK} ⚡.`
        : placables < CARTES_PLACEMENT
          ? `Il faut au moins ${CARTES_PLACEMENT} cartes à ${COUT_PLACEMENT_MAX} ⚡ ou moins pour le placement gratuit.`
          : null;
  return { valide: raison === null, cout, placables, continents: continentsBonus(deck), raison };
}

/** Peut-on encore ajouter `p` à `deck` sans le rendre impossible à compléter ? */
export function ajoutPossible(deck: readonly Pays[], p: Pays): boolean {
  if (deck.length >= CARTES_PAR_DECK || deck.some((x) => x.id === p.id)) return false;
  const suite = [...deck, p];
  const restantes = CARTES_PAR_DECK - suite.length;
  const placables = suite.filter((x) => coutPays(x) <= COUT_PLACEMENT_MAX).length;
  const manquePlacables = Math.max(0, CARTES_PLACEMENT - placables);
  // Les cartes restantes coûtent au moins 1 ⚡ chacune.
  return manquePlacables <= restantes && suite.reduce((s, x) => s + coutPays(x), 0) + restantes <= BUDGET_DECK;
}
