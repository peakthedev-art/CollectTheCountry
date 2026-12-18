/**
 * Succès : 8 catégories de 4 badges (Bronze, Argent, Doré, Diamant) à débloquer dans l'ordre.
 * Partagé avec api/ (imports en .js) : le serveur ne fait confiance qu'à ce fichier pour les objectifs
 * et les récompenses, et recalcule les mesures depuis l'historique signé. Les curiosités (prénom,
 * page À propos, thèmes) ne laissent aucune trace signée : le serveur croit le navigateur sur parole.
 */
import { estCarteContinent } from '../pays/cartesContinent.js';
import { articleParId } from './catalogue.js';
import type { Historique, Ouverture } from '../../shared/evenements.js';
import { soldeMaximum } from '../../shared/solde.js';

export const BADGES = [
  { palier: 1, id: 'bronze', nom: 'Bronze' },
  { palier: 2, id: 'argent', nom: 'Argent' },
  { palier: 3, id: 'dore', nom: 'Doré' },
  { palier: 4, id: 'diamant', nom: 'Diamant' },
] as const;

export const PALIERS = BADGES.length;

/** Gestes du joueur sans trace signée, notés par le navigateur. */
export type Curiosites = { prenom: boolean; apropos: boolean; themes: boolean; decor: boolean };

/** Ce que mesurent les objectifs, recalculé depuis les ouvertures et l'historique. */
export type Mesures = {
  /** Pourcentage de l'album (pays différents possédés), arrondi à l'unité inférieure. */
  album: number;
  packs: number;
  cartes: number;
  victoires: number;
  niveaux: number;
  /** Plus haut solde de pièces atteint. */
  solde: number;
  /** Pièces dépensées au Marché. */
  depense: number;
  prenom: number;
  apropos: number;
  themes: number;
  decor: number;
};

type Gain = { pieces: number; pack: string | null };
type Palier = { mesure: keyof Mesures; seuil: number; objectif: string; gain: Gain };
export type CategorieSucces = { id: string; nom: string; emoji: string; paliers: readonly [Palier, Palier, Palier, Palier] };

const pieces = (n: number): Gain => ({ pieces: n, pack: null });
const pack = (id: string): Gain => ({ pieces: 0, pack: id });
type Seuil = readonly [number, Gain];

/** Quatre paliers d'une même mesure, de seuils croissants. */
function seuils(
  mesure: keyof Mesures,
  objectif: (seuil: number) => string,
  [bronze, argent, dore, diamant]: readonly [Seuil, Seuil, Seuil, Seuil],
): CategorieSucces['paliers'] {
  const palier = ([seuil, gain]: Seuil): Palier => ({ mesure, seuil, objectif: objectif(seuil), gain });
  return [palier(bronze), palier(argent), palier(dore), palier(diamant)];
}
const n = (x: number) => x.toLocaleString('fr-FR');

export const CATEGORIES_SUCCES: readonly CategorieSucces[] = [
  {
    id: 'collectionneur',
    nom: 'Collectionneur',
    emoji: '📖',
    paliers: seuils('album', (s) => `Compléter ${s} % de l’album`, [
      [25, pack('super-pack-epic')],
      [50, pack('mega-pack-epic')],
      [75, pack('super-pack-legendaire')],
      [100, pack('pack-mythique')],
    ]),
  },
  {
    id: 'curieux',
    nom: 'Petit curieux',
    emoji: '🎁',
    paliers: seuils('packs', (s) => `Ouvrir ${n(s)} packs`, [
      [250, pieces(1000)],
      [500, pack('pack-mythique')],
      [1500, pieces(3000)],
      [3500, pieces(5000)],
    ]),
  },
  {
    id: 'passionne',
    nom: 'Passionné',
    emoji: '🃏',
    paliers: seuils('cartes', (s) => `Collecter ${n(s)} cartes`, [
      [500, pieces(1000)],
      [1500, pack('pack-mythique')],
      [3000, pieces(5000)],
      [5000, pack('double-pack-mythique')],
    ]),
  },
  {
    id: 'combattant',
    nom: 'Combattant',
    emoji: '⚔️',
    paliers: seuils('victoires', (s) => `Gagner ${n(s)} parties contre le bot (hors campagne)`, [
      [25, pieces(1000)],
      [75, pack('pack-mythique')],
      [150, pieces(5000)],
      [300, pieces(7500)],
    ]),
  },
  {
    id: 'solo',
    nom: 'Combattant solo',
    emoji: '🗺️',
    paliers: seuils('niveaux', (s) => `Terminer ${n(s)} niveaux de la campagne solo`, [
      [10, pack('super-pack-epic')],
      [20, pack('pack-mythique')],
      [35, pieces(5000)],
      [50, pieces(7500)],
    ]),
  },
  {
    id: 'banquier',
    nom: 'Banquier',
    emoji: '🏦',
    paliers: seuils('solde', (s) => `Avoir ${n(s)} pièces d’un coup`, [
      [10_000, pack('super-pack-epic')],
      [25_000, pack('pack-mythique')],
      [50_000, pack('pack-ultime')],
      [100_000, pack('super-pack-ultime')],
    ]),
  },
  {
    id: 'depensier',
    nom: 'Dépensier',
    emoji: '🛍️',
    paliers: seuils('depense', (s) => `Dépenser ${n(s)} pièces au Marché`, [
      [5_000, pack('super-pack-epic')],
      [10_000, pack('pack-mythique')],
      [20_000, pack('pack-ultime')],
      [50_000, pack('super-pack-ultime')],
    ]),
  },
  {
    id: 'nerd',
    nom: 'Nerd originel',
    emoji: '🤓',
    paliers: [
      { mesure: 'prenom', seuil: 1, objectif: 'Renseigner son prénom dans le profil', gain: pack('super-pack') },
      { mesure: 'apropos', seuil: 1, objectif: 'Lire la page À propos (sources et licences)', gain: pack('mega-pack') },
      { mesure: 'themes', seuil: 1, objectif: 'Essayer le thème sombre et le thème clair', gain: pack('super-pack') },
      { mesure: 'decor', seuil: 1, objectif: 'Changer la décoration des packs', gain: pack('mega-pack-epic') },
    ],
  },
];

const PAR_ID = new Map(CATEGORIES_SUCCES.map((c) => [c.id, c]));
export const categorieParId = (id: string): CategorieSucces | undefined => PAR_ID.get(id);
export const palierValide = (p: unknown): p is number => Number.isInteger(p) && (p as number) >= 1 && (p as number) <= PALIERS;

/** Paliers déjà débloqués d'un succès (ils se débloquent dans l'ordre). */
export const paliersObtenus = (obtenus: readonly { succes: string; palier: number }[], id: string): number =>
  Math.max(0, ...obtenus.filter((o) => o.succes === id).map((o) => o.palier));

/** Mesures à partir des ouvertures et de l'historique signés (et des curiosités du navigateur). */
export function mesurer(ouvertures: readonly Ouverture[], h: Historique, curiosites: Curiosites, totalPays: number): Mesures {
  const pays = new Set(ouvertures.flatMap((o) => o.cartes).filter((c) => !estCarteContinent(c)));
  const achats = new Map(h.achats.map((a) => [a.id, a]));
  const skinAchete = [...achats.values()].some((a) => articleParId(a.article)?.type === 'skin');
  return {
    album: Math.floor((100 * pays.size) / totalPays),
    packs: ouvertures.length,
    cartes: ouvertures.reduce((s, o) => s + o.cartes.length, 0),
    victoires: new Set(h.victoires.map((v) => v.partie)).size,
    niveaux: new Set(h.niveaux.map((x) => x.niveau)).size,
    solde: soldeMaximum(h),
    depense: [...achats.values()].reduce((s, a) => s + a.prix, 0),
    prenom: curiosites.prenom ? 1 : 0,
    apropos: curiosites.apropos ? 1 : 0,
    themes: curiosites.themes ? 1 : 0,
    // Changer de décoration suppose d'en avoir acheté une : c'est vérifiable.
    decor: curiosites.decor && skinAchete ? 1 : 0,
  };
}

export const atteint = (palier: Palier, mesures: Mesures): boolean => mesures[palier.mesure] >= palier.seuil;

/** Ce que rapporte le palier `palier` (1 à 4) d'une catégorie. */
export const gainSucces = (categorie: CategorieSucces, palier: number): Gain => categorie.paliers[palier - 1]!.gain;
