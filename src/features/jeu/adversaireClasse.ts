/**
 * Bot d'une partie classée, réglé sur les trophées du joueur : nul à 0 (que des Communs parmi les plus faibles, beaucoup
 * d'erreurs, aucun objet), il progresse jusqu'à 2 500, où il est au maximum : les meilleurs decks et des éclairs d'avance.
 * À partir de 1 000 : budget complet, plus aucune erreur et toujours 2 objets.
 * Ses objets gagnent des étoiles, de 0 (moins de 300 trophées) à 5 (2 250).
 * Il réfléchit aussi de mieux en mieux : réflexes simples, puis son tour (400), la riposte (1 000), à fond (1 750), et encore plus loin (2 500).
 */
import { CARTES_CONTINENT, CONTINENTS, estContinent, OBJETS_PAR_PARTIE, RENFORT_CONTINENT, PAYS, type IdObjet, type Pays } from '@/entities/pays';
import { bilanDeck, BUDGET_DECK, continentsBonus, coutCarte, defenseCarte, pouvoirCarte, BONUS_CONTINENT, type CarteDeck } from '@/entities/joueur/deck';
import { CARTES_PAR_DECK } from '@/entities/joueur/store';
import { objetsBot, STRATEGIE_COMPLETE, type Strategie } from './bot';
import { deckAuHasard } from './campagne';

/** À partir d'ici, plus aucune faiblesse. */
const PLEINE_FORCE = 1000;
/** Le meilleur bot possible : au-delà, il ne progresse plus. */
const FORCE_MAX = 2500;
/** Trophées à partir desquels il calcule son tour, prévoit la riposte, explore à fond, puis plus loin encore. */
const CALCUL = [400, PLEINE_FORCE, 1750, FORCE_MAX] as const;
/** Trophées à partir desquels il commence avec 1, 2, puis 3 éclairs d'avance. */
const ECLAIRS = [1500, 2000, FORCE_MAX] as const;
/** Aucun objet en dessous. */
const PREMIERS_OBJETS = 300;
/** Objets que le bot sait presque toujours placer : les seuls des adversaires forts. */
const OBJETS_FORTS: readonly IdObjet[] = ['O1', 'O2', 'O3', 'O4', 'O7', 'O9'];

/** Trophées à partir desquels les objets du bot ont 1, 2… 5 étoiles. */
const ETOILES = [PREMIERS_OBJETS, 600, PLEINE_FORCE, 1500, 2250] as const;

export type AdversaireClasse = { deck: CarteDeck[]; strategie: Strategie; objets: IdObjet[]; /** Étoiles de ses objets. */ etoilesObjets: number; /** Éclairs de départ en plus. */ eclairs: number };

function strategiePour(trophees: number): Strategie {
  const calcul = CALCUL.filter((t) => trophees >= t).length as Strategie['calcul'];
  if (trophees >= PLEINE_FORCE) return { ...STRATEGIE_COMPLETE, calcul };
  return {
    // Coups au hasard jusqu'à 800 trophées, fins de tour trop tôt jusqu'à 500.
    hasard: Math.max(0, 0.65 * (1 - trophees / 800)),
    paresse: Math.max(0, 0.45 * (1 - trophees / 500)),
    vise: trophees >= 100,
    soigne: trophees >= 250,
    revit: trophees >= 450,
    economise: trophees >= 600 ? 2 : 0,
    calcul,
  };
}

/** Force d'un deck en combat, bonus et renforts de continent compris. */
function force(deck: readonly CarteDeck[]): number {
  const bonus = new Set(continentsBonus(deck));
  const renforces = new Set(deck.filter(estContinent).map((c) => c.continent));
  return deck.reduce((s, p) => {
    const scores = pouvoirCarte(p) * (bonus.has(p.continent) ? 1 + BONUS_CONTINENT : 1) + defenseCarte(p);
    return s + scores * (!estContinent(p) && renforces.has(p.continent) ? 1 + RENFORT_CONTINENT : 1);
  }, 0);
}

/** Deck d'un seul continent avec sa carte continent, à la place d'un de ses pays (null si aucun ne convient). */
function avecSonContinent(deck: readonly Pays[], budget: number): CarteDeck[] | null {
  const continent = CARTES_CONTINENT.find((c) => c.continent === deck[0]?.continent);
  if (!continent) return null;
  const variantes = deck
    .map((retire): CarteDeck[] => [...deck.filter((p) => p !== retire), continent])
    .filter((d) => bilanDeck(d).valide && d.reduce((s, c) => s + coutCarte(c), 0) <= budget);
  return variantes.sort((a, b) => force(b) - force(a))[0] ?? null;
}

function deckPour(trophees: number, alea: () => number): CarteDeck[] {
  const t = Math.min(1, trophees / PLEINE_FORCE);
  const budget = Math.round(CARTES_PAR_DECK + (BUDGET_DECK - CARTES_PAR_DECK) * t);
  // Parmi les decks possibles, du dernier au premier quart (1 000), puis aux tout meilleurs (2 500).
  const fin = Math.min(1, Math.max(0, trophees - PLEINE_FORCE) / (FORCE_MAX - PLEINE_FORCE));
  const quantile = 0.75 * t + 0.25 * fin;
  const decks: CarteDeck[][] = [];
  const ajouter = (reserve: readonly Pays[], essais: number, unContinent = false) => {
    for (let i = 0; i < essais; i++) {
      const d = deckAuHasard(reserve, budget, alea);
      if (d) decks.push(d);
      const renforce = d && unContinent ? avecSonContinent(d, budget) : null;
      if (renforce) decks.push(renforce);
    }
  };
  ajouter(PAYS, 200);
  // Decks d'un seul continent : bonus de 10 %, et leur carte continent (+25 %) quand elle tient dans le budget.
  if (trophees >= PLEINE_FORCE) for (const c of CONTINENTS) ajouter(PAYS.filter((p) => p.continent === c.id), 40, true);
  if (decks.length === 0) return PAYS.filter((p) => coutCarte(p) === 1).slice(0, CARTES_PAR_DECK);
  decks.sort((a, b) => force(a) - force(b));
  // Un peu de variété sous le niveau visé, de moins en moins vers le sommet.
  const rang = quantile - (0.1 - 0.07 * fin) * alea();
  return decks[Math.max(0, Math.min(decks.length - 1, Math.floor(rang * decks.length)))]!;
}

function objetsPour(trophees: number, strategie: Strategie, alea: () => number): IdObjet[] {
  if (trophees >= PLEINE_FORCE) return objetsBot(OBJETS_PAR_PARTIE, strategie, alea, OBJETS_FORTS);
  if (trophees < PREMIERS_OBJETS) return [];
  // De 300 à 1 000 : chaque emplacement a de plus en plus de chances d'être rempli (20 % à 90 %).
  const chance = 0.2 + (0.7 * (trophees - PREMIERS_OBJETS)) / (PLEINE_FORCE - PREMIERS_OBJETS);
  const nombre = Array.from({ length: OBJETS_PAR_PARTIE }, () => alea()).filter((x) => x < chance).length;
  return objetsBot(nombre, strategie, alea);
}

export function adversaireClasse(trophees: number, alea: () => number = Math.random): AdversaireClasse {
  const strategie = strategiePour(trophees);
  const franchis = (seuils: readonly number[]) => seuils.filter((t) => trophees >= t).length;
  return {
    deck: deckPour(trophees, alea),
    strategie,
    objets: objetsPour(trophees, strategie, alea),
    etoilesObjets: franchis(ETOILES),
    eclairs: franchis(ECLAIRS),
  };
}
