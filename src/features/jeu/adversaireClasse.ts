/**
 * Bot d'une partie classée, réglé sur les trophées du joueur : nul à 0 (que des Communs parmi les plus faibles, beaucoup
 * d'erreurs, aucun objet), il progresse régulièrement jusqu'à FORCE_MAX, puis garde sa force jusqu'au plafond.
 * En continu : budget et qualité du deck, erreurs, nombre d'objets. Par crans, décalés pour ne pas tomber ensemble :
 * étoiles et réflexion. Il suit les règles de deck du joueur : autant de cartes (6 dès 4 000 trophées
 * atteints) et jamais plus de places d'objet que lui (3 dès 3 000).
 */
import { CAPITALES, CARTES_CONTINENT, CONTINENTS, estContinent, RENFORT_CONTINENT, PAYS, type IdObjet, type Pays } from '@/entities/pays';
import { bilanDeck, budgetDeck, coutCarte, defenseCarte, pouvoirCarte, type CarteDeck } from '@/entities/joueur/deck';
import { CARTES_DEBUT } from '@/entities/marche/trophees';
import { objetsBot, type Strategie } from './bot';
import { deckAuHasard } from './campagne';

/** Trophées où il est au plus fort. */
const FORCE_MAX = 4000;

/** Réglage qui évolue avec les trophées : des repères [trophées, valeur], reliés en ligne droite. */
type Repere = readonly [trophees: number, valeur: number];
function valeurA(trophees: number, reperes: readonly Repere[]): number {
  const suivant = reperes.findIndex(([t]) => t > trophees);
  if (suivant === -1) return reperes.at(-1)![1];
  if (suivant === 0) return reperes[0]![1];
  const [t0, v0] = reperes[suivant - 1]!;
  const [t1, v1] = reperes[suivant]!;
  return v0 + ((v1 - v0) * (trophees - t0)) / (t1 - t0);
}

/** Éclairs du deck, au plus, à 5 cartes ; un deck de 6 en a 2 de plus, comme celui du joueur. */
const BUDGET: readonly Repere[] = [[0, CARTES_DEBUT], [500, 10], [1000, 15], [1500, 19], [2000, 22], [2500, budgetDeck(CARTES_DEBUT)]];
/** Place de son deck parmi ceux que ce budget permet : 0 le plus faible, 1 le meilleur. */
const QUALITE: readonly Repere[] = [[0, 0], [500, 0.25], [1000, 0.45], [2000, 0.65], [3000, 0.87], [FORCE_MAX, 1]];
/** Écart au hasard sous cette place : de la variété, de moins en moins vers le sommet. */
const ECART: readonly Repere[] = [[0, 0.1], [2500, 0.08], [FORCE_MAX, 0.01]];
/** Decks comparés : plus il en voit, meilleur est le meilleur. */
const ESSAIS: readonly Repere[] = [[2500, 200], [FORCE_MAX, 600]];
/** Decks d'un seul continent comparés, pour chacun, avec et sans leur carte continent. */
const ESSAIS_CONTINENT: readonly Repere[] = [[1500, 0], [2500, 40], [FORCE_MAX, 120]];
/** Chance de jouer un coup au hasard, et de finir son tour trop tôt. */
const HASARD: readonly Repere[] = [[0, 0.65], [500, 0.35], [1000, 0.15], [1500, 0.05], [2000, 0]];
const PARESSE: readonly Repere[] = [[0, 0.45], [500, 0.25], [1000, 0.1], [1500, 0]];
/** Objets emportés, en moyenne (1,5 : un, et une chance sur deux d'un second), dans la limite des places du joueur. */
const OBJETS: readonly Repere[] = [[300, 0], [500, 0.5], [1000, 1], [2000, 2], [2500, 2], [3000, 3]];

/** Trophées à partir desquels ses objets ont 1, 2… 5 étoiles (ses Ultimes en ont 2 de moins). */
const ETOILES = [400, 1400, 1900, 2900, 3900] as const;
/** Trophées à partir desquels il calcule son tour, prévoit la riposte, explore à fond, puis plus loin, et encore plus loin. */
const CALCUL = [900, 1250, 2300, 3400, 3750] as const;
/** À partir d'ici, il ne prend que des objets qu'il sait presque toujours placer. */
const BONS_OBJETS = 1700;
const OBJETS_FORTS: readonly IdObjet[] = ['O1', 'O2', 'O3', 'O4', 'O7', 'O9', 'O10', 'O12', 'O13', 'O14', 'O17', 'O18'];

/** Pays et capitales : tout ce que les decks du bot peuvent contenir. */
const RESERVE: readonly Pays[] = [...PAYS, ...CAPITALES];

export type AdversaireClasse = { deck: CarteDeck[]; strategie: Strategie; objets: IdObjet[]; /** Étoiles de ses objets. */ etoilesObjets: number };

const franchis = (trophees: number, seuils: readonly number[]): number => seuils.filter((t) => trophees >= t).length;

function strategiePour(trophees: number): Strategie {
  return {
    hasard: valeurA(trophees, HASARD),
    paresse: valeurA(trophees, PARESSE),
    vise: trophees >= 100,
    // Réflexes d'avant le calcul.
    soigne: trophees >= 350,
    revit: trophees >= 600,
    economise: trophees >= 750 ? 2 : 0,
    calcul: franchis(trophees, CALCUL) as Strategie['calcul'],
  };
}

/** Force d'un deck en combat, renforts de continent compris. */
function force(deck: readonly CarteDeck[]): number {
  const renforces = new Set(deck.filter(estContinent).map((c) => c.continent));
  return deck.reduce((s, p) => {
    const scores = pouvoirCarte(p) + defenseCarte(p);
    return s + scores * (!estContinent(p) && renforces.has(p.continent) ? 1 + RENFORT_CONTINENT : 1);
  }, 0);
}

/** Deck d'un seul continent avec sa carte continent, à la place d'un de ses pays (null si aucun ne convient). */
function avecSonContinent(deck: readonly Pays[], budget: number): CarteDeck[] | null {
  const continent = CARTES_CONTINENT.find((c) => c.continent === deck[0]?.continent);
  if (!continent) return null;
  const variantes = deck
    .map((retire): CarteDeck[] => [...deck.filter((p) => p !== retire), continent])
    .filter((d) => bilanDeck(d, deck.length).valide && d.reduce((s, c) => s + coutCarte(c), 0) <= budget);
  return variantes.sort((a, b) => force(b) - force(a))[0] ?? null;
}

function deckPour(trophees: number, cartes: number, alea: () => number): CarteDeck[] {
  const budget = Math.round(valeurA(trophees, BUDGET)) + budgetDeck(cartes) - budgetDeck(CARTES_DEBUT);
  const decks: CarteDeck[][] = [];
  const ajouter = (reserve: readonly Pays[], essais: number, unContinent = false) => {
    for (let i = 0; i < Math.round(essais); i++) {
      const d = deckAuHasard(reserve, cartes, budget, alea);
      if (d) decks.push(d);
      const renforce = d && unContinent ? avecSonContinent(d, budget) : null;
      if (renforce) decks.push(renforce);
    }
  };
  ajouter(RESERVE, valeurA(trophees, ESSAIS));
  const parContinent = valeurA(trophees, ESSAIS_CONTINENT);
  if (parContinent > 0) for (const c of CONTINENTS) ajouter(RESERVE.filter((p) => p.continent === c.id), parContinent, true);
  if (decks.length === 0) return RESERVE.filter((p) => coutCarte(p) === 1).slice(0, cartes);
  decks.sort((a, b) => force(a) - force(b));
  const rang = valeurA(trophees, QUALITE) - valeurA(trophees, ECART) * alea();
  return decks[Math.max(0, Math.min(decks.length - 1, Math.floor(rang * decks.length)))]!;
}

function objetsPour(trophees: number, places: number, strategie: Strategie, alea: () => number): IdObjet[] {
  const moyenne = valeurA(trophees, OBJETS);
  const nombre = Math.min(places, Math.floor(moyenne) + (alea() < moyenne % 1 ? 1 : 0));
  return trophees >= BONS_OBJETS ? objetsBot(nombre, strategie, alea, OBJETS_FORTS) : objetsBot(nombre, strategie, alea);
}

/** `cartes` et `places` : la taille du deck du joueur, et les objets qu'il peut emporter (selon son record). */
export function adversaireClasse(trophees: number, cartes: number, places: number, alea: () => number = Math.random): AdversaireClasse {
  const strategie = strategiePour(trophees);
  return {
    deck: deckPour(trophees, cartes, alea),
    strategie,
    objets: objetsPour(trophees, places, strategie, alea),
    etoilesObjets: franchis(trophees, ETOILES),
  };
}
