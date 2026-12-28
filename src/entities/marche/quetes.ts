/**
 * Quêtes du jour, partagées avec api/ (imports en .js) : trois par jour (minuit, heure de Paris), une facile,
 * une moyenne et une difficile, les mêmes pour tous les joueurs. Leur avancée se recompte depuis les événements
 * signés du jour : le serveur et le site trouvent donc toujours la même.
 *
 * Les quêtes sont dans src/data/quetes.json : ce qu'on mesure (clé de MESURES), le seuil, et le gain (pièces ou pack).
 * Une quête déjà proposée ne se modifie pas et ne se supprime pas : elle va dans ANCIENNES, pour que les récompenses
 * déjà obtenues restent reconnues à l'export. Ajouter ou retirer une quête change la suite de la rotation : avancer
 * alors DEBUT_ROTATION au lendemain de la mise en ligne, et noter dans PREMIER_JOUR les quêtes de la veille.
 */
import quetesJson from '../../data/quetes.json' with { type: 'json' };
import { estCarteObjet, estCarteSpeciale } from '../pays/objets.js';
import type { Rarete } from '../pays/rarete.js';
import type { Continent } from '../pays/types.js';
import type { Historique, Ouverture } from '../../shared/evenements.js';
import type { NomIcone } from '../../shared/nomsIcones.js';
import { articleParId, survivantesDe, victoireParfaite } from './catalogue.js';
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
  /** Pays et capitales obtenus, de cette rareté ou mieux. */
  rares: number;
  epics: number;
  legendaires: number;
  objets: number;
  /** Continents différents parmi les pays et capitales obtenus. */
  continents: number;
  /** Pays et capitales obtenus de ce continent. */
  afrique: number;
  ameriqueNord: number;
  ameriqueSud: number;
  asie: number;
  europe: number;
  oceanie: number;
  mythiques: number;
  /** Pays et capitales différents obtenus, et plus grand nombre d'exemplaires d'une même carte. */
  differents: number;
  identiques: number;
  /** Packs ouverts d'au moins 5 cartes. */
  grandsPacks: number;
  /** Packs de rareté achetés au Marché. */
  packsRarete: number;
  /** Doublons de pays Rares ou mieux recyclés. */
  recyclesRares: number;
  /** Cartes encore en vie, toutes victoires réunies. */
  survivantes: number;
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

/** Un « grand » pack compte au moins autant de cartes. */
const GRAND_PACK = 5;

const MESURES: Record<keyof MesuresQuetes, { icone: NomIcone; objectif: (seuil: number) => string }> = {
  packs: { icone: 'cadeau', objectif: (s) => `Ouvrir ${n(s)} packs` },
  achats: { icone: 'sac', objectif: (s) => `Acheter ${n(s)} packs au Marché` },
  depense: { icone: 'sac', objectif: (s) => `Dépenser ${n(s)} pièces au Marché` },
  recyclages: { icone: 'cartes', objectif: (s) => `Recycler ${n(s)} doublons` },
  recyclees: { icone: 'banque', objectif: (s) => `Gagner ${n(s)} pièces en recyclant des doublons` },
  rares: { icone: 'eclat', objectif: (s) => `Obtenir ${n(s)} pays ou capitales Rares ou mieux` },
  epics: { icone: 'eclat', objectif: (s) => `Obtenir ${n(s)} pays ou capitales Epic ou mieux` },
  legendaires: { icone: 'couronne', objectif: (s) => `Obtenir ${n(s)} pays ou capitales Légendaires ou mieux` },
  objets: { icone: 'cible', objectif: (s) => `Trouver ${n(s)} cartes objets dans des packs` },
  continents: { icone: 'monde', objectif: (s) => `Obtenir au moins un pays ou une capitale de chacun des ${n(s)} continents` },
  afrique: { icone: 'monde', objectif: (s) => `Obtenir ${n(s)} pays ou capitales d’Afrique` },
  ameriqueNord: { icone: 'monde', objectif: (s) => `Obtenir ${n(s)} pays ou capitales d’Amérique du Nord et centrale` },
  ameriqueSud: { icone: 'monde', objectif: (s) => `Obtenir ${n(s)} pays ou capitales d’Amérique du Sud` },
  asie: { icone: 'monde', objectif: (s) => `Obtenir ${n(s)} pays ou capitales d’Asie` },
  europe: { icone: 'monde', objectif: (s) => `Obtenir ${n(s)} pays ou capitales d’Europe` },
  oceanie: { icone: 'monde', objectif: (s) => `Obtenir ${n(s)} pays ou capitales d’Océanie` },
  mythiques: { icone: 'couronne', objectif: (s) => (s === 1 ? 'Obtenir un pays ou une capitale Mythique ou Ultime' : `Obtenir ${n(s)} pays ou capitales Mythiques ou Ultimes`) },
  differents: { icone: 'livre', objectif: (s) => `Obtenir ${n(s)} pays ou capitales différents` },
  identiques: { icone: 'cartes', objectif: (s) => `Obtenir ${n(s)} fois le même pays ou la même capitale` },
  grandsPacks: { icone: 'cadeau', objectif: (s) => `Ouvrir ${n(s)} packs d’au moins ${GRAND_PACK} cartes` },
  packsRarete: { icone: 'sac', objectif: (s) => `Acheter ${n(s)} packs de rareté au Marché` },
  recyclesRares: { icone: 'cartes', objectif: (s) => `Recycler ${n(s)} doublons Rares ou mieux` },
  survivantes: { icone: 'medaille', objectif: (s) => `Garder ${n(s)} cartes en vie au total, sur vos victoires contre le bot` },
  victoires: { icone: 'epees', objectif: (s) => `Gagner ${n(s)} combats contre le bot` },
  battues: { icone: 'crane', objectif: (s) => `Détruire ${n(s)} cartes du bot dans des combats gagnés` },
  trophees: { icone: 'trophee', objectif: (s) => `Gagner ${n(s)} trophées` },
  enVie: { icone: 'medaille', objectif: (s) => `Gagner un combat contre le bot avec au moins ${n(s)} cartes en vie` },
  parfaits: {
    icone: 'medaille',
    objectif: (s) => (s === 1 ? 'Gagner un combat contre le bot avec toutes vos cartes en vie' : `Gagner ${n(s)} combats contre le bot avec toutes vos cartes en vie`),
  },
  serie: { icone: 'eclair', objectif: (s) => `Gagner ${n(s)} combats de suite contre le bot, sans défaite` },
};

/** Une quête de quetes.json : `pieces`, ou l'identifiant d'un `pack`. */
type Definition = { mesure: string; seuil: number; pieces?: number; pack?: string };

const definir = (difficulte: Difficulte, { mesure, seuil, pieces = 0, pack = null }: Omit<Definition, 'pack'> & { pack?: string | null }): Quete => {
  if (!Object.hasOwn(MESURES, mesure) || (pack === null ? pieces <= 0 : !articleParId(pack))) throw new Error(`quetes.json : ${mesure} ${seuil}`);
  const { objectif, icone } = MESURES[mesure as keyof MesuresQuetes];
  return {
    id: `${mesure}-${seuil}`,
    difficulte,
    mesure: mesure as keyof MesuresQuetes,
    seuil,
    objectif: objectif(seuil),
    icone,
    gain: { pieces, pack },
  };
};

export const DIFFICULTES: readonly { id: Difficulte; nom: string }[] = [
  { id: 'facile', nom: 'Facile' },
  { id: 'moyenne', nom: 'Moyenne' },
  { id: 'difficile', nom: 'Difficile' },
];

const lire = (difficulte: Difficulte): readonly Quete[] => (quetesJson[difficulte] as Definition[]).map((d) => definir(difficulte, d));
const QUETES: Record<Difficulte, readonly Quete[]> = { facile: lire('facile'), moyenne: lire('moyenne'), difficile: lire('difficile') };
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

/** Premier jour de la rotation, et quêtes proposées la veille (elles passent en dernier). */
const DEBUT_ROTATION = '2026-12-25';
const PREMIER_JOUR = ['depense-2000', 'recyclees-4000', 'trophees-80'].map((id) => queteParId(id)!);

/** Quêtes de chaque jour depuis la veille de DEBUT_ROTATION, calculées à la demande. */
const jours: Quete[][] = [PREMIER_JOUR];
const cleTrio = (quetes: readonly Quete[]) => quetes.map((q) => q.id).join();
const trios = new Set([cleTrio(PREMIER_JOUR)]);
/** File d'attente de chaque difficulté : la quête choisie repart au bout, elle ne revient qu'après toutes les autres ou presque. */
const files = DIFFICULTES.map(({ id }, rang) => {
  const nouvelles = QUETES[id].filter((q) => !PREMIER_JOUR.includes(q));
  return [...melanger(nouvelles, rang), ...QUETES[id].filter((q) => PREMIER_JOUR.includes(q))];
});

/** Les 3 quêtes d'un jour (AAAA-MM-JJ), sur trois mesures différentes entre elles et de celles de la veille ; un trio déjà vu n'est repris que s'il n'en reste pas d'autre. */
export function quetesDuJour(jour: string): Quete[] {
  const rang = Math.max(0, Math.round((Date.parse(jour) - Date.parse(DEBUT_ROTATION)) / JOUR_MS) + 1);
  while (jours.length <= rang) {
    const veille = jours.at(-1)!;
    const choisies: Quete[] = [];
    for (const file of files) {
      const possible = (q: Quete) => ![...veille, ...choisies].some((c) => c.mesure === q.mesure);
      // Cherchée en tête de file seulement : plus loin, ce sont les quêtes vues il y a peu.
      const inedite = file.slice(0, 9).findIndex((q) => possible(q) && !trios.has(cleTrio([...choisies, q])));
      const [quete] = file.splice(inedite >= 0 ? inedite : file.findIndex(possible), 1) as [Quete];
      file.push(quete);
      choisies.push(quete);
    }
    trios.add(cleTrio(choisies));
    jours.push(choisies);
  }
  return jours[rang]!;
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
  const deContinent = (id: Continent) => pays.filter((p) => p.continent === id).length;
  const deRarete = (...raretes: Rarete[]) => pays.filter((p) => raretes.includes(p.rarete)).length;
  const achats = duJour(h.achats);
  const recyclages = duJour(h.recyclages);
  const victoires = duJour(h.victoires);
  const exemplaires = new Map<string, number>();
  for (const id of cartes) if (infosDe(id)) exemplaires.set(id, (exemplaires.get(id) ?? 0) + 1);
  const enVie = victoires.map(survivantesDe);

  let serie = 0;
  let suite = 0;
  const resultats = [...victoires.map((v) => ({ date: v.date, gagne: true })), ...duJour(h.defaites).map((d) => ({ date: d.date, gagne: false }))];
  for (const r of resultats.sort((a, b) => a.date.localeCompare(b.date))) {
    suite = r.gagne ? suite + 1 : 0;
    serie = Math.max(serie, suite);
  }

  return {
    packs: packs.length,
    achats: achats.filter((a) => a.ouverture !== null).length,
    depense: achats.reduce((s, a) => s + a.prix, 0),
    recyclages: recyclages.length,
    recyclees: recyclages.reduce((s, r) => s + r.pieces, 0),
    rares: deRarete('rare', 'epic', 'legendaire', 'mythique', 'ultime'),
    epics: deRarete('epic', 'legendaire', 'mythique', 'ultime'),
    legendaires: deRarete('legendaire', 'mythique', 'ultime'),
    objets: cartes.filter(estCarteObjet).length,
    continents: new Set(pays.map((p) => p.continent)).size,
    afrique: deContinent('afrique'),
    ameriqueNord: deContinent('amerique-nord'),
    ameriqueSud: deContinent('amerique-sud'),
    asie: deContinent('asie'),
    europe: deContinent('europe'),
    oceanie: deContinent('oceanie'),
    mythiques: deRarete('mythique', 'ultime'),
    differents: exemplaires.size,
    identiques: Math.max(0, ...exemplaires.values()),
    grandsPacks: packs.filter((o) => o.cartes.length >= GRAND_PACK).length,
    packsRarete: achats.filter((a) => {
      const article = articleParId(a.article);
      return article?.type === 'pack' && article.rarete !== null;
    }).length,
    recyclesRares: recyclages.filter((r) => (infosDe(r.pays)?.rarete ?? 'commun') !== 'commun').length,
    survivantes: enVie.reduce((s, e) => s + e, 0),
    victoires: victoires.length,
    battues: victoires.reduce((s, v, i) => s + Math.max(0, (v.trophees ?? 0) - (v.londres ?? 0) - enVie[i]! * TROPHEES_PAR_CARTE_EN_VIE), 0),
    trophees: victoires.reduce((s, v) => s + (v.trophees ?? 0), 0),
    enVie: Math.max(0, ...enVie),
    parfaits: victoires.filter(victoireParfaite).length,
    serie,
  };
}

export const queteAtteinte = (q: Quete, mesures: MesuresQuetes): boolean => mesures[q.mesure] >= q.seuil;

export const nomGainQuete = ({ gain }: Quete): string => (gain.pack ? (articleParId(gain.pack)?.nom ?? 'Pack') : `${n(gain.pieces)} pièces`);
