/**
 * Bot d'une partie classée, réglé sur les trophées du joueur : à 0, un petit deck, des erreurs et aucun objet ;
 * à partir de 1 000, un bon deck, plus aucune erreur et toujours 2 objets ; à 3 000, les meilleurs decks.
 * Ses objets gagnent des étoiles, de 0 (moins de 300 trophées) à 5 (2 250).
 * Il réfléchit aussi de mieux en mieux : réflexes simples, puis son tour (400), la riposte (1 000), et à fond (2 000).
 */
import { CARTES_CONTINENT, CONTINENTS, estContinent, OBJETS_PAR_PARTIE, RENFORT_CONTINENT, PAYS, type IdObjet, type Pays } from '@/entities/pays';
import { bilanDeck, BUDGET_DECK, continentsBonus, coutCarte, defenseCarte, pouvoirCarte, BONUS_CONTINENT, type CarteDeck } from '@/entities/joueur/deck';
import { CARTES_PAR_DECK } from '@/entities/joueur/store';
import { FIN_ROUTE } from '@/entities/marche';
import { objetsBot, STRATEGIE_COMPLETE, type Strategie } from './bot';
import { deckAuHasard } from './campagne';

/** À partir d'ici, plus aucune faiblesse. */
const PLEINE_FORCE = 1000;
/** Trophées à partir desquels il calcule son tour, prévoit la riposte, puis explore à fond. */
const CALCUL = [400, PLEINE_FORCE, 2000] as const;
/** Aucun objet en dessous. */
const PREMIERS_OBJETS = 300;
/** Objets que le bot sait presque toujours placer : les seuls des adversaires forts. */
const OBJETS_FORTS: readonly IdObjet[] = ['O1', 'O2', 'O3', 'O4', 'O7', 'O9'];

/** Trophées à partir desquels les objets du bot ont 1, 2… 5 étoiles. */
const ETOILES = [PREMIERS_OBJETS, 600, PLEINE_FORCE, 1500, 2250] as const;

export type AdversaireClasse = { deck: CarteDeck[]; strategie: Strategie; objets: IdObjet[]; /** Étoiles de ses objets. */ etoilesObjets: number };

function strategiePour(trophees: number): Strategie {
  const calcul = CALCUL.filter((t) => trophees >= t).length as Strategie['calcul'];
  if (trophees >= PLEINE_FORCE) return { ...STRATEGIE_COMPLETE, calcul };
  return {
    // Coups au hasard jusqu'à 700 trophées, fins de tour trop tôt jusqu'à 400.
    hasard: Math.max(0, 0.5 * (1 - trophees / 700)),
    paresse: Math.max(0, 0.35 * (1 - trophees / 400)),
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
  const budget = Math.round(6 + (BUDGET_DECK - 6) * t);
  // Parmi les decks possibles, du bas du classement au premier quart (1 000), puis au tout meilleur (3 000).
  const quantile =
    trophees < PLEINE_FORCE ? 0.1 + 0.65 * t : 0.75 + 0.25 * Math.min(1, (trophees - PLEINE_FORCE) / (FIN_ROUTE - PLEINE_FORCE));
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
  // Un peu de variété autour du niveau visé.
  const rang = quantile - 0.1 * alea();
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
  return { deck: deckPour(trophees, alea), strategie, objets: objetsPour(trophees, strategie, alea), etoilesObjets: ETOILES.filter((t) => trophees >= t).length };
}
