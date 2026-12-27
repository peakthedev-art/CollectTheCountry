/**
 * Succès : 16 catégories de 4 badges (Bronze, Argent, Doré, Diamant) à débloquer dans l'ordre.
 * Partagé avec api/ (imports en .js) : le serveur ne fait confiance qu'à ce fichier pour les objectifs
 * et les récompenses, et recalcule les mesures depuis l'historique signé. Les curiosités (prénom,
 * page À propos, thèmes) ne laissent aucune trace signée : le serveur croit le navigateur sur parole.
 */
import { estCarteContinent, idCarteContinent } from '../pays/cartesContinent.js';
import { CARTES_OBJET, ETOILES_OBJET_MAX, estCarteObjet, estCarteSpeciale } from '../pays/objets.js';
import { estCartePiece } from '../pays/puzzles.js';
import { CONTINENTS } from '../pays/types.js';
import { totalEtoiles } from './campagne.js';
import { articleParId, SURVIVANTES_MAX, survivantesDe } from './catalogue.js';
import { recordTrophees } from './trophees.js';
import { cleCarte, type Historique, type Ouverture } from '../../shared/evenements.js';
import type { NomIcone } from '../../shared/nomsIcones.js';
import { soldeMaximum } from '../../shared/solde.js';

export const BADGES = [
  { palier: 1, id: 'bronze', nom: 'Bronze' },
  { palier: 2, id: 'argent', nom: 'Argent' },
  { palier: 3, id: 'dore', nom: 'Doré' },
  { palier: 4, id: 'diamant', nom: 'Diamant' },
] as const;

export const PALIERS = BADGES.length;

/**
 * Six des succès de la 1.4.0 partent de zéro pour tout le monde (Perfectionniste, lui, compte toutes les étoiles) : seul compte ce qui est fait à partir de cet
 * instant (sa mise en ligne), pour que personne n'ait des badges à débloquer le jour même.
 */
export const DEBUT_SUCCES_140 = '2026-12-24T15:00:00.000Z';

/** Gestes du joueur sans trace signée, notés par le navigateur. */
export type Curiosites = { prenom: boolean; apropos: boolean; themes: boolean; decor: boolean };

/** Ce que mesurent les objectifs, recalculé depuis les ouvertures et l'historique. */
export type Mesures = {
  /** Pourcentage de l'album (pays, continents et objets différents possédés), arrondi à l'unité inférieure. */
  album: number;
  /** Ancienne mesure de l'album, sur les pays seuls (avant le 2026-12-22) : contrôle des badges déjà débloqués. */
  albumPays: number;
  packs: number;
  cartes: number;
  victoires: number;
  /** Plus haut total de trophées jamais atteint. */
  trophees: number;
  niveaux: number;
  /** Plus haut solde de pièces atteint. */
  solde: number;
  /** Pièces dépensées au Marché. */
  depense: number;
  prenom: number;
  apropos: number;
  themes: number;
  decor: number;
  /** Étoiles de campagne : la meilleure note de chaque niveau. */
  etoiles: number;
  // Les suivantes ne comptent que depuis DEBUT_SUCCES_140.
  /** Quêtes du jour réussies. */
  quetes: number;
  /** Jours où la récompense du jour a été ouverte. */
  jours: number;
  /** Victoires contre le bot avec les 5 cartes en vie. */
  parfaites: number;
  /** Doublons recyclés. */
  recycles: number;
  /** Étoiles gagnées par les objets ; toutes comptent dès que la dernière possible est gagnée. */
  etoilesObjets: number;
  /** Continents complétés (tous leurs pays et leur carte continent) ; déjà complets avant, ils sont à réunir de nouveau. */
  tours: number;
};

type Gain = { pieces: number; pack: string | null };
/** Ancienne version d'un palier (seuil et gain), encore acceptée pour les badges déjà débloqués. */
type Version = { seuil: number; gain: Gain };
type Palier = { mesure: keyof Mesures; seuil: number; objectif: string; gain: Gain; anciennes: readonly Version[] };
export type CategorieSucces = {
  id: string;
  nom: string;
  icone: NomIcone;
  /** Compté seulement depuis DEBUT_SUCCES_140. */
  depuis140?: true;
  paliers: readonly [Palier, Palier, Palier, Palier];
};

const pieces = (n: number): Gain => ({ pieces: n, pack: null });
const pack = (id: string): Gain => ({ pieces: 0, pack: id });
type Seuil = readonly [number, Gain];
type Quatre<T> = readonly [T, T, T, T];

/** Quatre paliers d'une même mesure, de seuils croissants ; `avants` : anciens seuils et gains. */
function seuils(
  mesure: keyof Mesures,
  objectif: (seuil: number) => string,
  actuels: Quatre<Seuil>,
  ...avants: readonly Quatre<Seuil>[]
): CategorieSucces['paliers'] {
  const palier = (i: 0 | 1 | 2 | 3): Palier => {
    const [seuil, gain] = actuels[i];
    const anciennes = avants.map((a) => ({ seuil: a[i][0], gain: a[i][1] }));
    return { mesure, seuil, objectif: objectif(seuil), gain, anciennes };
  };
  return [palier(0), palier(1), palier(2), palier(3)];
}
const n = (x: number) => x.toLocaleString('fr-FR');

/**
 * Récompenses à la mesure du temps qu'il faut pour les obtenir
 * (un pack de 3 cartes vaut 750 pièces, un Pack Mythique 15 000). Aucun pack Ultime.
 * La route des trophées rapporte à elle seule plus de 100 000 pièces : Banquier et Dépensier en tiennent compte.
 */
export const CATEGORIES_SUCCES: readonly CategorieSucces[] = [
  {
    id: 'collectionneur',
    nom: 'Collectionneur',
    icone: 'livre',
    paliers: seuils(
      'album',
      (s) => `Compléter ${s} % de l’album (pays, continents et objets)`,
      [
        [25, pack('pack-rare')],
        [50, pack('super-pack-epic')],
        [75, pack('pack-legendaire')],
        [100, pieces(20_000)],
      ],
      [
        [25, pack('super-pack-epic')],
        [50, pack('mega-pack-epic')],
        [75, pack('super-pack-legendaire')],
        [100, pack('pack-mythique')],
      ],
    ),
  },
  {
    id: 'curieux',
    nom: 'Petit curieux',
    icone: 'cadeau',
    paliers: seuils(
      'packs',
      (s) => `Ouvrir ${n(s)} packs`,
      [
        [250, pieces(2_000)],
        [500, pack('pack-continent')],
        [1500, pieces(12_000)],
        [3500, pack('double-pack-mythique')],
      ],
      [
        [250, pieces(1000)],
        [500, pack('pack-mythique')],
        [1500, pieces(3000)],
        [3500, pieces(5000)],
      ],
    ),
  },
  {
    id: 'passionne',
    nom: 'Passionné',
    icone: 'cartes',
    paliers: seuils(
      'cartes',
      (s) => `Collecter ${n(s)} cartes`,
      [
        [500, pack('pack-epic')],
        [1500, pieces(4_500)],
        [3000, pack('super-pack-legendaire')],
        [5000, pieces(17_500)],
      ],
      [
        [500, pieces(1000)],
        [1500, pack('pack-mythique')],
        [3000, pieces(5000)],
        [5000, pack('double-pack-mythique')],
      ],
    ),
  },
  {
    id: 'combattant',
    nom: 'Combattant',
    icone: 'epees',
    paliers: seuils(
      'victoires',
      (s) => `Gagner ${n(s)} parties contre le bot (hors campagne)`,
      [
        [25, pieces(3_000)],
        [75, pack('mega-pack-epic')],
        [150, pieces(9_000)],
        [300, pack('super-pack-mythique')],
      ],
      [
        [25, pieces(1000)],
        [75, pack('pack-mythique')],
        [150, pieces(5000)],
        [300, pieces(7500)],
      ],
    ),
  },
  {
    id: 'competiteur',
    nom: 'Compétiteur',
    icone: 'trophee',
    paliers: seuils('trophees', (s) => `Atteindre ${n(s)} trophées`, [
      [100, pieces(1_000)],
      [500, pieces(3_500)],
      [1500, pieces(8_000)],
      [3000, pieces(22_000)],
    ]),
  },
  {
    id: 'solo',
    nom: 'Combattant solo',
    icone: 'monde',
    paliers: seuils(
      'niveaux',
      (s) => `Terminer ${n(s)} niveaux de la campagne solo`,
      [
        [10, pack('super-pack')],
        [20, pieces(4_000)],
        [35, pack('mega-pack')],
        [50, pack('pack-mythique')],
      ],
      [
        [10, pack('super-pack-epic')],
        [20, pack('pack-mythique')],
        [35, pieces(5000)],
        [50, pieces(7500)],
      ],
    ),
  },
  {
    id: 'banquier',
    nom: 'Banquier',
    icone: 'banque',
    paliers: seuils(
      'solde',
      (s) => `Avoir ${n(s)} pièces d’un coup`,
      [
        [25_000, pieces(1_500)],
        [75_000, pack('super-pack-rare')],
        [150_000, pieces(6_000)],
        [400_000, pieces(15_000)],
      ],
      [
        [25_000, pieces(1_500)],
        [50_000, pack('super-pack-rare')],
        [100_000, pieces(6_000)],
        [300_000, pieces(15_000)],
      ],
      [
        [10_000, pieces(1_500)],
        [25_000, pack('super-pack-rare')],
        [50_000, pieces(6_000)],
        [100_000, pieces(15_000)],
      ],
      [
        [10_000, pack('super-pack-epic')],
        [25_000, pack('pack-mythique')],
        [50_000, pack('pack-ultime')],
        [100_000, pack('super-pack-ultime')],
      ],
    ),
  },
  {
    id: 'depensier',
    nom: 'Dépensier',
    icone: 'sac',
    paliers: seuils(
      'depense',
      (s) => `Dépenser ${n(s)} pièces au Marché`,
      [
        [50_000, pieces(2_500)],
        [150_000, pieces(5_000)],
        [600_000, pieces(10_000)],
        [1_200_000, pieces(25_000)],
      ],
      [
        [50_000, pieces(2_500)],
        [100_000, pieces(5_000)],
        [500_000, pieces(10_000)],
        [1_000_000, pieces(25_000)],
      ],
      [
        [50_000, pieces(2_500)],
        [100_000, pieces(5_000)],
        [200_000, pieces(10_000)],
        [500_000, pieces(25_000)],
      ],
      [
        [5_000, pack('super-pack-epic')],
        [10_000, pack('pack-mythique')],
        [20_000, pack('pack-ultime')],
        [50_000, pack('super-pack-ultime')],
      ],
    ),
  },
  {
    id: 'assidu',
    nom: 'Assidu',
    icone: 'parchemin',
    depuis140: true,
    paliers: seuils('quetes', (s) => `Réussir ${n(s)} quêtes du jour`, [
      [5, pieces(1_500)],
      [25, pack('super-pack-epic')],
      [75, pieces(10_000)],
      [200, pack('super-pack-mythique')],
    ]),
  },
  {
    id: 'fidele',
    nom: 'Fidèle',
    icone: 'calendrier',
    depuis140: true,
    paliers: seuils('jours', (s) => `Ouvrir la récompense du jour ${n(s)} fois (pas forcément d’affilée)`, [
      [5, pack('super-pack')],
      [20, pieces(4_000)],
      [50, pack('pack-legendaire')],
      [100, pieces(30_000)],
    ]),
  },
  {
    id: 'perfectionniste',
    nom: 'Perfectionniste',
    icone: 'etoile',
    paliers: seuils('etoiles', (s) => `Gagner ${n(s)} étoiles dans la campagne solo`, [
      [30, pieces(2_000)],
      [75, pack('mega-pack')],
      [120, pieces(8_000)],
      [150, pack('pack-mythique')],
    ]),
  },
  {
    id: 'intouchable',
    nom: 'Intouchable',
    icone: 'bouclier',
    depuis140: true,
    paliers: seuils(
      'parfaites',
      (s) => `Gagner ${s > 1 ? `${n(s)} parties` : 'une partie'} contre le bot avec vos 5 cartes en vie (hors campagne)`,
      [
        [1, pieces(750)],
        [10, pack('super-pack-rare')],
        [40, pieces(7_000)],
        [100, pack('super-pack-legendaire')],
      ],
    ),
  },
  {
    id: 'recycleur',
    nom: 'Recycleur',
    icone: 'recyclage',
    depuis140: true,
    paliers: seuils('recycles', (s) => `Recycler ${n(s)} doublons`, [
      [100, pieces(1_000)],
      [500, pack('pack-epic')],
      [1500, pieces(7_500)],
      [4000, pack('super-pack-legendaire')],
    ]),
  },
  {
    id: 'forgeron',
    nom: 'Forgeron',
    icone: 'enclume',
    depuis140: true,
    paliers: seuils('etoilesObjets', (s) => `Gagner ${n(s)} étoiles d’objets`, [
      [3, pieces(1_500)],
      [10, pack('pack-continent')],
      [25, pieces(9_000)],
      [45, pack('double-pack-mythique')],
    ]),
  },
  {
    id: 'tour-du-monde',
    nom: 'Tour du monde',
    icone: 'avion',
    depuis140: true,
    paliers: seuils(
      'tours',
      (s) => `Compléter ${s > 1 ? `${n(s)} continents` : 'un continent'} : tous les pays et la carte continent`,
      [
        [1, pieces(2_500)],
        [2, pack('super-pack-epic')],
        [4, pieces(10_000)],
        // Les 6 continents, c'est toutes les cartes : un pack n'apporterait plus rien.
        [6, pieces(25_000)],
      ],
      [
        [1, pieces(2_500)],
        [2, pack('super-pack-epic')],
        [4, pieces(10_000)],
        [6, pack('super-pack-mythique')],
      ],
    ),
  },
  {
    id: 'nerd',
    nom: 'Nerd originel',
    icone: 'lunettes',
    paliers: [
      {
        mesure: 'prenom',
        seuil: 1,
        objectif: 'Renseigner son prénom dans le profil',
        gain: pieces(100),
        anciennes: [{ seuil: 1, gain: pack('super-pack') }],
      },
      {
        mesure: 'apropos',
        seuil: 1,
        objectif: 'Lire la page À propos (sources et licences)',
        gain: pieces(150),
        anciennes: [{ seuil: 1, gain: pack('mega-pack') }],
      },
      {
        mesure: 'themes',
        seuil: 1,
        objectif: 'Essayer le thème sombre et le thème clair',
        gain: pieces(250),
        anciennes: [{ seuil: 1, gain: pack('super-pack') }],
      },
      {
        mesure: 'decor',
        seuil: 1,
        objectif: 'Acheter une décoration de pack au Marché et l’utiliser',
        gain: pack('pack-normal'),
        anciennes: [{ seuil: 1, gain: pack('mega-pack-epic') }],
      },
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
export function mesurer(
  toutes: readonly Ouverture[],
  h: Historique,
  curiosites: Curiosites,
  tousLesPays: readonly { id: string; continent: string }[],
): Mesures {
  // Une carte spéciale offerte n'est pas un pack ; les pièces de puzzle ne sont pas des cartes de l'album.
  const ouvertures = toutes.filter((o) => !o.cartes.some(estCarteSpeciale));
  const tirees = ouvertures.flatMap((o) => o.cartes).filter((c) => !estCartePiece(c));
  const cartes = new Set(tirees);
  const pays = [...cartes].filter((c) => !estCarteContinent(c) && !estCarteObjet(c));
  const totalCartes = tousLesPays.length + CONTINENTS.length + CARTES_OBJET.length;
  const achats = new Map(h.achats.map((a) => [a.id, a]));
  const skinAchete = [...achats.values()].some((a) => articleParId(a.article)?.type === 'skin');
  const recents = <T extends { date: string }>(l: readonly T[]) => l.filter((e) => e.date >= DEBUT_SUCCES_140);
  const complets = (liste: readonly Ouverture[]) => {
    const reunies = new Set(liste.flatMap((o) => o.cartes));
    const incomplets = new Set(tousLesPays.filter((p) => !reunies.has(p.id)).map((p) => p.continent));
    return new Set(CONTINENTS.map((c) => c.id).filter((id) => !incomplets.has(id) && reunies.has(idCarteContinent(id))));
  };
  const completsAvant = complets(ouvertures.filter((o) => o.date < DEBUT_SUCCES_140));
  const tours = new Set([...complets(recents(ouvertures)), ...[...complets(ouvertures)].filter((id) => !completsAvant.has(id))]);
  const etoilesObjets = (l: Historique['ameliorations']) => new Set(l.map((a) => `${a.objet}-${a.etoiles}`)).size;
  const nouvellesEtoiles = etoilesObjets(recents(h.ameliorations));
  const toutesEtoiles = etoilesObjets(h.ameliorations);
  const objetsAuMaximum = nouvellesEtoiles > 0 && toutesEtoiles === CARTES_OBJET.length * ETOILES_OBJET_MAX;
  return {
    album: Math.floor((100 * cartes.size) / totalCartes),
    albumPays: Math.floor((100 * pays.length) / tousLesPays.length),
    packs: ouvertures.length,
    cartes: tirees.length,
    victoires: new Set(h.victoires.map((v) => v.partie)).size,
    trophees: recordTrophees(h.victoires, h.defaites),
    niveaux: new Set(h.niveaux.map((x) => x.niveau)).size,
    solde: soldeMaximum(h),
    depense: [...achats.values()].reduce((s, a) => s + a.prix, 0),
    prenom: curiosites.prenom ? 1 : 0,
    apropos: curiosites.apropos ? 1 : 0,
    themes: curiosites.themes ? 1 : 0,
    // Changer de décoration suppose d'en avoir acheté une : c'est vérifiable.
    decor: curiosites.decor && skinAchete ? 1 : 0,
    quetes: new Set(recents(h.quetes).map((q) => `${q.jour}-${q.quete}`)).size,
    jours: new Set(recents(h.recompenses).map((r) => r.jour)).size,
    etoiles: totalEtoiles(h.niveaux),
    parfaites: new Set(recents(h.victoires).filter((v) => survivantesDe(v) === SURVIVANTES_MAX).map((v) => v.partie)).size,
    recycles: new Set(recents(h.recyclages).map((r) => cleCarte(r.ouverture, r.index))).size,
    etoilesObjets: objetsAuMaximum ? toutesEtoiles : nouvellesEtoiles,
    tours: tours.size,
  };
}

export const atteint = (palier: Palier, mesures: Mesures): boolean => mesures[palier.mesure] >= palier.seuil;

/** Ce que rapporte le palier `palier` (1 à 4) d'une catégorie. */
export const gainSucces = (categorie: CategorieSucces, palier: number): Gain => categorie.paliers[palier - 1]!.gain;

/** Versions d'un palier acceptées dans un historique : l'actuelle, puis les anciennes. */
export const versionsPalier = (categorie: CategorieSucces, palier: number): readonly Version[] => {
  const p = categorie.paliers[palier - 1]!;
  return [{ seuil: p.seuil, gain: p.gain }, ...p.anciennes];
};
