/**
 * Règles d'un deck de jeu, communes à la composition, au lancement et au deck du bot.
 * - 5 cartes différentes, 6 dès 4 000 trophées atteints (`cartes`, voir cartesParDeck) : des pays, et des cartes continent (sans attaque, elles renforcent leurs pays) ;
 * - budgetDeck(cartes) éclairs au plus en tout (coût de pose selon la rareté) ;
 * - au moins 2 cartes de COUT_PLACEMENT_MAX éclairs ou moins, pour le placement gratuit du début.
 */
import {
  carteParId,
  COUT_CONTINENT,
  COUT_ECLAIRS,
  estContinent,
  estPays,
  nomRarete,
  rareteDe,
  scoresCombat,
  type CarteContinent,
  type Pays,
} from '@/entities/pays';
import { CARTES_MAX_PARTIE } from '@/entities/marche/trophees';

/** Juste trop peu pour deux Ultimes (12 ⚡) et des Communs : 27 ⚡ à 5 cartes, 28 à 6. */
export const budgetDeck = (cartes: number): number => (cartes >= CARTES_MAX_PARTIE ? 27 : 25);
/** Coût maximal d'une carte posée gratuitement au début (Epic). */
export const COUT_PLACEMENT_MAX = 4;
/** Cartes posées gratuitement au début : un défenseur et un attaquant. */
export const CARTES_PLACEMENT = 2;

/** Carte qui peut entrer dans un deck. */
export type CarteDeck = Pays | CarteContinent;

export function carteDeDeck(id: string): CarteDeck | undefined {
  const c = carteParId(id);
  return c && (estPays(c) || estContinent(c)) ? c : undefined;
}

export const coutCarte = (c: CarteDeck): number =>
  estContinent(c) ? COUT_CONTINENT : COUT_ECLAIRS[rareteDe(c.pouvoir, c.defense)];
export const pouvoirCarte = (c: CarteDeck): number => (estContinent(c) ? 0 : scoresCombat(c).pouvoir);
export const defenseCarte = (c: CarteDeck): number => (estContinent(c) ? c.defense : scoresCombat(c).defense);
/** Drapeau du pays, ou carte du continent. */
export const imageCarte = (c: CarteDeck): string =>
  estContinent(c) ? `/continents/${c.continent}.svg` : `/drapeaux/${c.code}.svg`;
export const nomTypeCarte = (c: CarteDeck): string =>
  estContinent(c) ? 'Continent' : nomRarete(rareteDe(c.pouvoir, c.defense));

type BilanDeck = {
  valide: boolean;
  cout: number;
  placables: number;
  /** Pourquoi le deck ne peut pas jouer (null s'il est valide). */
  raison: string | null;
};

/** `cartes` : taille du deck à composer. */
export function bilanDeck(deck: readonly CarteDeck[], cartes: number): BilanDeck {
  const budget = budgetDeck(cartes);
  const cout = deck.reduce((s, p) => s + coutCarte(p), 0);
  const placables = deck.filter((p) => coutCarte(p) <= COUT_PLACEMENT_MAX).length;
  const raison =
    deck.length !== cartes
      ? `Il faut ${cartes} cartes (${deck.length} pour l’instant).`
      : cout > budget
        ? `Budget dépassé : ${cout} ⚡ sur ${budget} ⚡.`
        : placables < CARTES_PLACEMENT
          ? `Il faut au moins ${CARTES_PLACEMENT} cartes à ${COUT_PLACEMENT_MAX} ⚡ ou moins pour le placement gratuit.`
          : null;
  return { valide: raison === null, cout, placables, raison };
}

/** Peut-on encore ajouter `p` à `deck` sans le rendre impossible à compléter ? */
export function ajoutPossible(deck: readonly CarteDeck[], p: CarteDeck, cartes: number): boolean {
  if (deck.length >= cartes || deck.some((x) => x.id === p.id)) return false;
  const suite = [...deck, p];
  const restantes = cartes - suite.length;
  const placables = suite.filter((x) => coutCarte(x) <= COUT_PLACEMENT_MAX).length;
  const manquePlacables = Math.max(0, CARTES_PLACEMENT - placables);
  // Les cartes restantes coûtent au moins 1 ⚡ chacune.
  return manquePlacables <= restantes && suite.reduce((s, x) => s + coutCarte(x), 0) + restantes <= budgetDeck(cartes);
}
