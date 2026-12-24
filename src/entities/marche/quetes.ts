/**
 * Quêtes du jour, partagées avec api/ (imports en .js) : trois par jour (minuit, heure de Paris), une facile,
 * une moyenne et une difficile, les mêmes pour tous les joueurs. Leur avancée se recompte depuis les événements
 * signés du jour : le serveur et le site trouvent donc toujours la même.
 *
 * Changer le seuil ou le gain d'une quête, c'est en créer une autre : nouvel identifiant, et l'ancienne va
 * dans ANCIENNES pour que les récompenses déjà obtenues restent reconnues à l'export.
 */
import { estCarteObjet, estCarteSpeciale } from '../pays/objets.js';
import type { Rarete } from '../pays/rarete.js';
import type { Historique, Ouverture } from '../../shared/evenements.js';
import type { NomIcone } from '../../shared/nomsIcones.js';
import { articleParId, PIECES_PAR_SURVIVANTE, SURVIVANTES_MAX } from './catalogue.js';
import { jourDe } from './recompenses.js';
import { TROPHEES_PAR_CARTE_EN_VIE } from './trophees.js';

export const QUETES_PAR_JOUR = 3;

/** Ce qui a été fait dans la journée. Les combats sont ceux contre le bot, hors campagne et entraînement. */
export type MesuresQuetes = {
  packs: number;
  /** Packs achetés au Marché. */
  achats: number;
  /** Pièces dépensées au Marché. */
  depense: number;
  recyclages: number;
  /** Pièces gagnées en recyclant. */
  recyclees: number;
  /** Cartes de pays obtenues, de cette rareté ou mieux. */
  rares: number;
  epics: number;
  legendaires: number;
  objets: number;
  /** Continents différents parmi les pays obtenus. */
  continents: number;
  victoires: number;
  /** Cartes adverses détruites dans les combats gagnés. */
  battues: number;
  /** Trophées gagnés (ceux perdus ne sont pas retirés). */
  trophees: number;
  /** Plus de cartes encore en vie à la fin d'un combat gagné. */
  enVie: number;
  /** Combats gagnés avec toutes ses cartes en vie. */
  parfaits: number;
  /** Plus longue suite de victoires sans défaite. */
  serie: number;
};

export type Difficulte = 'facile' | 'moyenne' | 'difficile';
export type Quete = {
  id: string;
  difficulte: Difficulte;
  mesure: keyof MesuresQuetes;
  seuil: number;
  objectif: string;
  icone: NomIcone;
  gain: { pieces: number; pack: string | null };
};

const n = (x: number) => x.toLocaleString('fr-FR');

const MESURES: Record<keyof MesuresQuetes, { icone: NomIcone; objectif: (seuil: number) => string }> = {
  packs: { icone: 'cadeau', objectif: (s) => `Ouvrir ${n(s)} packs` },
  achats: { icone: 'sac', objectif: (s) => `Acheter ${n(s)} packs au Marché` },
  depense: { icone: 'sac', objectif: (s) => `Dépenser ${n(s)} pièces au Marché` },
  recyclages: { icone: 'cartes', objectif: (s) => `Recycler ${n(s)} doublons` },
  recyclees: { icone: 'banque', objectif: (s) => `Gagner ${n(s)} pièces en recyclant des doublons` },
  rares: { icone: 'eclat', objectif: (s) => `Obtenir ${n(s)} pays Rares ou mieux` },
  epics: { icone: 'eclat', objectif: (s) => `Obtenir ${n(s)} pays Epic ou mieux` },
  legendaires: { icone: 'couronne', objectif: (s) => `Obtenir ${n(s)} pays Légendaires ou mieux` },
  objets: { icone: 'cible', objectif: (s) => `Trouver ${n(s)} cartes objets dans des packs` },
  continents: { icone: 'monde', objectif: (s) => `Obtenir au moins un pays de chacun des ${n(s)} continents` },
  victoires: { icone: 'epees', objectif: (s) => `Gagner ${n(s)} combats contre le bot` },
  battues: { icone: 'crane', objectif: (s) => `Détruire ${n(s)} cartes du bot dans des combats gagnés` },
  trophees: { icone: 'trophee', objectif: (s) => `Gagner ${n(s)} trophées` },
  enVie: { icone: 'medaille', objectif: (s) => `Gagner un combat contre le bot avec au moins ${n(s)} cartes en vie` },
  parfaits: {
    icone: 'medaille',
    objectif: (s) => (s === 1 ? 'Gagner un combat contre le bot avec vos 5 cartes en vie' : `Gagner ${n(s)} combats contre le bot avec vos 5 cartes en vie`),
  },
  serie: { icone: 'eclair', objectif: (s) => `Gagner ${n(s)} combats de suite contre le bot, sans défaite` },
};

type Definition = readonly [mesure: keyof MesuresQuetes, seuil: number, gain: number | string];

/** Gain : des pièces, ou l'identifiant d'un pack. De 20 minutes de jeu (facile) à une vraie soirée (difficile). */
const RESERVES: Record<Difficulte, readonly Definition[]> = {
  facile: [
    ['packs', 10, 500],
    ['victoires', 2, 900],
    ['recyclages', 15, 600],
    ['rares', 12, 600],
    ['battues', 9, 900],
    ['continents', 6, 700],
    ['enVie', 4, 800],
    ['depense', 2_000, 700],
  ],
  moyenne: [
    ['victoires', 4, 2_000],
    ['packs', 20, 1_300],
    ['serie', 3, 2_500],
    ['epics', 8, 1_400],
    ['achats', 5, 'super-pack'],
    ['trophees', 40, 2_000],
    ['recyclees', 4_000, 1_600],
    ['parfaits', 1, 2_000],
  ],
  difficile: [
    ['victoires', 8, 5_000],
    ['legendaires', 4, 4_500],
    ['serie', 5, 'mega-pack-epic'],
    ['packs', 40, 'super-pack-epic'],
    ['trophees', 80, 5_500],
    ['depense', 20_000, 5_000],
    ['battues', 40, 5_000],
    ['parfaits', 3, 6_000],
    ['objets', 4, 4_000],
  ],
};

const definir = (difficulte: Difficulte, [mesure, seuil, gain]: Definition): Quete => ({
  id: `${mesure}-${seuil}`,
  difficulte,
  mesure,
  seuil,
  objectif: MESURES[mesure].objectif(seuil),
  icone: MESURES[mesure].icone,
  gain: typeof gain === 'number' ? { pieces: gain, pack: null } : { pieces: 0, pack: gain },
});

export const DIFFICULTES: readonly { id: Difficulte; nom: string }[] = [
  { id: 'facile', nom: 'Facile' },
  { id: 'moyenne', nom: 'Moyenne' },
  { id: 'difficile', nom: 'Difficile' },
];

const QUETES: Record<Difficulte, readonly Quete[]> = {
  facile: RESERVES.facile.map((d) => definir('facile', d)),
  moyenne: RESERVES.moyenne.map((d) => definir('moyenne', d)),
  difficile: RESERVES.difficile.map((d) => definir('difficile', d)),
};
/** Quêtes qui ne sont plus proposées, encore reconnues dans l'historique. */
const ANCIENNES: readonly Quete[] = [];

const PAR_ID = new Map([...Object.values(QUETES).flat(), ...ANCIENNES].map((q) => [q.id, q]));
export const queteParId = (id: string): Quete | undefined => PAR_ID.get(id);

const JOUR_MS = 24 * 3600 * 1000;

/** Liste mélangée, toujours de la même façon pour une même graine. */
function melanger<T>(liste: readonly T[], graine: number): T[] {
  const l = [...liste];
  let a = Math.imul(graine + 1, 0x9e3779b1);
  for (let i = l.length - 1; i > 0; i--) {
    a = Math.imul(a ^ (a >>> 15), 0x2c1b3c6d) + 0x6d2b79f5;
    const j = ((a ^ (a >>> 13)) >>> 0) % (i + 1);
    [l[i], l[j]] = [l[j]!, l[i]!];
  }
  return l;
}

/** Les 3 quêtes d'un jour (AAAA-MM-JJ), jamais deux sur la même mesure. Une réserve passe en entier avant de se répéter. */
export function quetesDuJour(jour: string): Quete[] {
  const numero = Math.floor(Date.parse(jour) / JOUR_MS);
  const choisies: Quete[] = [];
  DIFFICULTES.forEach(({ id }, rang) => {
    const reserve = QUETES[id];
    const ordre = melanger(reserve, Math.floor(numero / reserve.length) * DIFFICULTES.length + rang);
    const debut = numero % reserve.length;
    const suite = [...ordre.slice(debut), ...ordre.slice(0, debut)];
    choisies.push(suite.find((q) => choisies.every((c) => c.mesure !== q.mesure))!);
  });
  return choisies;
}

/** Garde les événements du jour de Paris (premier tri sur la date UTC : bien plus rapide sur un long historique). */
function filtreDuJour(jour: string): <T extends { date: string }>(liste: readonly T[]) => T[] {
  const veille = new Date(Date.parse(jour) - JOUR_MS).toISOString().slice(0, 10);
  return (liste) =>
    liste.filter((e) => {
      const utc = e.date.slice(0, 10);
      return (utc === jour || utc === veille) && jourDe(Date.parse(e.date)) === jour;
    });
}

export type InfosPays = { continent: string; rarete: Rarete };

/** Avancée des quêtes un jour donné. `infosDe` : continent et rareté d'un pays (undefined : ce n'en est pas un). */
export function mesurerQuetes(
  jour: string,
  ouvertures: readonly Ouverture[],
  h: Pick<Historique, 'achats' | 'recyclages' | 'victoires' | 'defaites'>,
  infosDe: (id: string) => InfosPays | undefined,
): MesuresQuetes {
  const duJour = filtreDuJour(jour);
  // Une carte spéciale offerte n'est pas un pack.
  const packs = duJour(ouvertures).filter((o) => !o.cartes.some(estCarteSpeciale));
  const cartes = packs.flatMap((o) => o.cartes);
  const pays = cartes.map(infosDe).filter((p) => p !== undefined);
  const deRarete = (...raretes: Rarete[]) => pays.filter((p) => raretes.includes(p.rarete)).length;
  const achats = duJour(h.achats);
  const recyclages = duJour(h.recyclages);
  const victoires = duJour(h.victoires);
  const enVie = victoires.map((v) => Math.min(SURVIVANTES_MAX, Math.floor(v.pieces / PIECES_PAR_SURVIVANTE)));

  let serie = 0;
  let suite = 0;
  const resultats = [...victoires.map((v) => ({ date: v.date, gagne: true })), ...duJour(h.defaites).map((d) => ({ date: d.date, gagne: false }))];
  for (const r of resultats.sort((a, b) => a.date.localeCompare(b.date))) {
    suite = r.gagne ? suite + 1 : 0;
    serie = Math.max(serie, suite);
  }

  return {
    packs: packs.length,
    achats: achats.filter((a) => articleParId(a.article)?.type === 'pack').length,
    depense: achats.reduce((s, a) => s + a.prix, 0),
    recyclages: recyclages.length,
    recyclees: recyclages.reduce((s, r) => s + r.pieces, 0),
    rares: deRarete('rare', 'epic', 'legendaire', 'mythique', 'ultime'),
    epics: deRarete('epic', 'legendaire', 'mythique', 'ultime'),
    legendaires: deRarete('legendaire', 'mythique', 'ultime'),
    objets: cartes.filter(estCarteObjet).length,
    continents: new Set(pays.map((p) => p.continent)).size,
    victoires: victoires.length,
    battues: victoires.reduce((s, v, i) => s + Math.max(0, (v.trophees ?? 0) - enVie[i]! * TROPHEES_PAR_CARTE_EN_VIE), 0),
    trophees: victoires.reduce((s, v) => s + (v.trophees ?? 0), 0),
    enVie: Math.max(0, ...enVie),
    parfaits: enVie.filter((e) => e === SURVIVANTES_MAX).length,
    serie,
  };
}

export const queteAtteinte = (q: Quete, mesures: MesuresQuetes): boolean => mesures[q.mesure] >= q.seuil;

export const nomGainQuete = ({ gain }: Quete): string => (gain.pack ? (articleParId(gain.pack)?.nom ?? 'Pack') : `${n(gain.pieces)} pièces`);
