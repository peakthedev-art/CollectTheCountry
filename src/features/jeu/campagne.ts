/**
 * Adversaires de la campagne : pour chaque niveau, un deck (toujours le même pour un niveau donné),
 * une stratégie et parfois des éclairs de départ en plus.
 * Niveau 1 : 5 Communs faibles et un bot qui joue au hasard. Niveau 50 : le meilleur deck à 25 ⚡ de
 * l'Europe, le bot complet et 3 éclairs d'avance. Le dernier niveau de chaque monde est un boss, plus dur.
 */
import { OBJETS_PAR_PARTIE, PAYS, type Pays } from '@/entities/pays';
import { BUDGET_DECK, CARTES_PLACEMENT, coutCarte, COUT_PLACEMENT_MAX } from '@/entities/joueur/deck';
import { CARTES_PAR_DECK } from '@/entities/joueur/store';
import { estBoss, mondeDe, NIVEAUX_CAMPAGNE, NIVEAUX_PAR_MONDE, type Monde } from '@/entities/marche';
import type { Strategie } from './bot';

export type Adversaire = {
  niveau: number;
  monde: Monde;
  boss: boolean;
  nom: string;
  deck: Pays[];
  strategie: Strategie;
  /** Éclairs de départ en plus pour le bot. */
  eclairs: number;
  /** Objets qu'il emporte au plus (jamais plus que le joueur). */
  objetsMax: number;
  /** Étoiles de ses objets, de 0 à 5. */
  etoilesObjets: number;
  /** Difficulté affichée, de 1 à 5 étoiles. */
  etoiles: number;
};

/** Générateur pseudo-aléatoire déterministe (mulberry32) : un niveau a toujours le même adversaire. */
function graine(n: number): () => number {
  let a = n * 0x9e3779b1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const force = (deck: readonly Pays[]) => deck.reduce((s, p) => s + p.pouvoir + p.defense, 0);

/** Un deck au hasard dans `reserve`, qui tient dans `budget` et permet le placement gratuit (null si raté). */
export function deckAuHasard(reserve: readonly Pays[], budget: number, alea: () => number): Pays[] | null {
  const restants = [...reserve];
  const deck: Pays[] = [];
  while (deck.length < CARTES_PAR_DECK && restants.length > 0) {
    const p = restants.splice(Math.floor(alea() * restants.length), 1)[0]!;
    const suite = [...deck, p];
    const reste = CARTES_PAR_DECK - suite.length;
    const placables = suite.filter((x) => coutCarte(x) <= COUT_PLACEMENT_MAX).length;
    const cout = suite.reduce((s, x) => s + coutCarte(x), 0);
    if (cout + reste <= budget && Math.max(0, CARTES_PLACEMENT - placables) <= reste) deck.push(p);
  }
  return deck.length === CARTES_PAR_DECK ? deck : null;
}

/** Progression de 0 (niveau 1) à 1 (niveau 50). */
const progression = (niveau: number) => (niveau - 1) / (NIVEAUX_CAMPAGNE - 1);

function deckDuNiveau(niveau: number, monde: Monde, boss: boolean): Pays[] {
  const alea = graine(niveau);
  const t = progression(niveau);
  // Budget : 5 ⚡ (que des Communs) au niveau 1, jusqu'au budget complet (25 ⚡) ; un boss a 3 ⚡ de plus.
  const budget = Math.min(BUDGET_DECK, Math.round(5 + 20 * t) + (boss ? 3 : 0));
  // Parmi les decks possibles, de plus en plus forts : du quart le plus faible au plus fort.
  const quantile = Math.min(1, 0.15 + 0.85 * t + (boss ? 0.15 : 0));
  const locaux = PAYS.filter((p) => monde.continents.includes(p.continent));
  for (const reserve of [locaux, PAYS]) {
    const decks: Pays[][] = [];
    for (let essai = 0; essai < 600 && decks.length < 200; essai++) {
      const d = deckAuHasard(reserve, budget, alea);
      if (d) decks.push(d);
    }
    if (decks.length < 40) continue; // trop peu de pays dans ce monde pour ce budget
    decks.sort((a, b) => force(a) - force(b));
    return decks[Math.min(decks.length - 1, Math.floor(quantile * decks.length))]!;
  }
  return PAYS.filter((p) => coutCarte(p) === 1).slice(0, CARTES_PAR_DECK);
}

function strategieDuNiveau(niveau: number, boss: boolean): Strategie {
  // Un boss joue comme un bot de 5 niveaux plus haut.
  const n = Math.min(NIVEAUX_CAMPAGNE, niveau + (boss ? 5 : 0));
  const t = progression(n);
  return {
    // Des coups au hasard jusqu'au niveau 30 environ (55 % au niveau 1).
    hasard: Math.max(0, 0.55 * (1 - t / 0.6)),
    // Des fins de tour trop tôt jusqu'au niveau 20 environ (30 % au niveau 1).
    paresse: Math.max(0, 0.3 * (1 - t / 0.4)),
    vise: n >= 6,
    soigne: n >= 11,
    revit: n >= 16,
    economise: n >= 21 ? 2 : 0,
    calcul: n >= 41 ? 3 : n >= 31 ? 2 : n >= 21 ? 1 : 0,
  };
}

/** Éclairs d'avance du bot : aucun avant le niveau 31, puis 1, 2, enfin 3 au dernier niveau ; +1 pour un boss, sauf le premier. */
function eclairsDuNiveau(niveau: number, boss: boolean): number {
  const base = niveau >= 50 ? 3 : niveau >= 41 ? 2 : niveau >= 31 ? 1 : 0;
  return base + (boss && niveau > NIVEAUX_PAR_MONDE && niveau < NIVEAUX_CAMPAGNE ? 1 : 0);
}

/** Objets du bot : aucun dans le premier monde (boss compris), 1 dans le deuxième, puis autant que le joueur. */
const objetsMaxDuNiveau = (niveau: number): number => Math.min(OBJETS_PAR_PARTIE, Math.floor((niveau - 1) / NIVEAUX_PAR_MONDE));

/** Étoiles des objets du bot : 1 dès le niveau 21, 2 dès le 31, 3 dès le 41, 4 dès le 46 ; +1 pour un boss (dès le 20). */
const PALIERS_ETOILES = [21, 31, 41, 46] as const;
const etoilesObjetsDuNiveau = (niveau: number, boss: boolean): number =>
  objetsMaxDuNiveau(niveau) === 0 ? 0 : PALIERS_ETOILES.filter((n) => niveau >= n).length + (boss ? 1 : 0);

const cache = new Map<number, Adversaire>();

export function adversaireDuNiveau(niveau: number): Adversaire {
  const deja = cache.get(niveau);
  if (deja) return deja;
  const monde = mondeDe(niveau);
  const boss = estBoss(niveau);
  const adversaire: Adversaire = {
    niveau,
    monde,
    boss,
    nom: boss ? `Gardien·ne ${monde.nom === 'Amériques' ? 'des Amériques' : `d’${monde.nom}`}` : `Bot niveau ${niveau}`,
    deck: deckDuNiveau(niveau, monde, boss),
    strategie: strategieDuNiveau(niveau, boss),
    eclairs: eclairsDuNiveau(niveau, boss),
    objetsMax: objetsMaxDuNiveau(niveau),
    etoilesObjets: etoilesObjetsDuNiveau(niveau, boss),
    etoiles: Math.min(5, 1 + Math.floor(progression(niveau) * 5) + (boss ? 1 : 0)),
  };
  cache.set(niveau, adversaire);
  return adversaire;
}
