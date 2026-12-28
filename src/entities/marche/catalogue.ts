/**
 * Catalogue du Marché, partagé entre le site et api/ (imports avec extension .js).
 * Le serveur ne fait confiance qu'à ce fichier pour les prix et le contenu des packs.
 */
import { FOIS_BANQUE } from '../pays/objets.js';
import type { RareteMutation } from '../pays/probabilites.js';
import { avecTalentPieces } from '../pays/talents.js';
import { CARTES_DEBUT } from './trophees.js';

/** Rareté imposée à toutes les cartes d'un pack : celles d'une mutation, ou Ultime (packs de succès). */
export type RareteImposee = RareteMutation | 'ultime';

export type GenrePack = 'objets';

export type ArticlePack = {
  type: 'pack';
  id: string;
  nom: string;
  description: string;
  prix: number;
  cartes: number;
  /** Rareté imposée (pack déjà muté, qui ne peut plus muter) ; null : pack normal qui peut muter. */
  rarete: RareteImposee | null;
  /** Pack continent : une carte continent tirée au hasard (chaque continent à chance égale). */
  continent?: true;
  /** Pack évènement : des pièces de ce puzzle, au lieu de cartes. */
  puzzle?: string;
  /** Pack d'objets : que des objets, sans mutation. */
  genre?: GenrePack;
  /** Plus en vente : gardé pour ceux qui l'ont acheté (historique, export). */
  retire?: true;
  /** Anciens prix, encore acceptés pour les achats déjà faits. */
  anciensPrix?: readonly number[];
  /** Anciens nombres de cartes, encore acceptés pour les packs déjà ouverts. */
  anciennesTailles?: readonly number[];
};

type ArticleSkin = {
  type: 'skin';
  id: string;
  nom: string;
  description: string;
  prix: number;
};

/** Fond du site, dessiné par Fond.tsx. */
export type ArticleFond = Omit<ArticleSkin, 'type'> & {
  type: 'fond';
  /** Offre gratuite passée : plus proposée, mais toujours à ceux qui l'ont prise. */
  retire?: true;
  /** Pièces données avec le fond. */
  pieces?: number;
};

/** Skin de cartes : change l'habillage des cartes de pays, partout où le joueur voit les siennes. */
type ArticleSkinCarte = Omit<ArticleSkin, 'type'> & { type: 'skin-carte' };

/** Offre gratuite de pièces, qui n'est plus proposée. */
type ArticleCadeau = Omit<ArticleSkin, 'type'> & { type: 'cadeau'; pieces: number };

export type Article = ArticlePack | ArticleSkin | ArticleSkinCarte | ArticleFond | ArticleCadeau;

/** Super pack de rareté : 5 cartes, prix du pack de 3 au prorata (arrondi à la centaine). */
const CARTES_SUPER = 5;

const PACKS_RARETE: readonly { rarete: RareteMutation; nom: string; prix: number }[] = [
  { rarete: 'rare', nom: 'Rare', prix: 800 },
  { rarete: 'epic', nom: 'Epic', prix: 2000 },
  { rarete: 'legendaire', nom: 'Légendaire', prix: 8000 },
  { rarete: 'mythique', nom: 'Mythique', prix: 15000 },
];

/** Packs classiques : peuvent muter. */
export const PACKS_CLASSIQUES: readonly ArticlePack[] = [
  { type: 'pack', id: 'pack-normal', nom: 'Pack', description: '3 cartes', prix: 750, cartes: 3, rarete: null, anciensPrix: [400, 500] },
  { type: 'pack', id: 'super-pack', nom: 'Super pack', description: '5 cartes', prix: 1500, cartes: 5, rarete: null, anciensPrix: [1600] },
  { type: 'pack', id: 'mega-pack', nom: 'Mega pack', description: '10 cartes', prix: 4000, cartes: 10, rarete: null, anciensPrix: [5000] },
];

/** Packs d'objets : tous les objets ont la même chance. */
export const PACKS_OBJETS: readonly ArticlePack[] = [
  { type: 'pack', id: 'pack-objets', nom: 'Pack d’objets', description: '3 objets', prix: 2500, cartes: 3, rarete: null, genre: 'objets' },
  { type: 'pack', id: 'super-pack-objets', nom: 'Super pack d’objets', description: '5 objets', prix: 4000, cartes: 5, rarete: null, genre: 'objets' },
  { type: 'pack', id: 'mega-pack-objets', nom: 'Mega pack d’objets', description: '10 objets', prix: 8000, cartes: 10, rarete: null, genre: 'objets' },
];

/** Pack qui peut muter : ni rareté imposée, ni continent, ni puzzle, ni genre particulier. */
export const peutMuter = (p: ArticlePack): boolean => p.rarete === null && !p.continent && !p.puzzle && !p.genre;

/** Packs déjà mutés, de 3 ou 5 cartes (super) : toutes les cartes de leur rareté, ne mutent pas. */
export const PACKS_RARETES: readonly { rarete: RareteMutation; nom: string; unite: ArticlePack; super: ArticlePack }[] =
  PACKS_RARETE.map((p) => ({
    rarete: p.rarete,
    nom: p.nom,
    unite: {
      type: 'pack',
      id: `pack-${p.rarete}`,
      nom: `Pack ${p.nom}`,
      description: `3 cartes ${p.nom}`,
      prix: p.prix,
      cartes: 3,
      rarete: p.rarete,
    },
    super: {
      type: 'pack',
      id: `super-pack-${p.rarete}`,
      nom: `Super pack ${p.nom}`,
      description: `${CARTES_SUPER} cartes ${p.nom}`,
      prix: Math.round((p.prix * CARTES_SUPER) / 3 / 100) * 100,
      cartes: CARTES_SUPER,
      rarete: p.rarete,
    },
  }));

/** Pack continent : 1 carte continent, les 6 continents ont la même chance. */
export const PACK_CONTINENT: ArticlePack = {
  type: 'pack',
  id: 'pack-continent',
  nom: 'Pack continent',
  description: '1 carte continent',
  prix: 3500,
  cartes: 1,
  rarete: null,
  continent: true,
};

/** Pack évènement de Noël 2026, plus en vente : des pièces de son puzzle, toutes différentes dans un même pack. */
const PACK_NOEL: ArticlePack = {
  type: 'pack',
  id: 'pack-noel',
  nom: 'Pack de Noël',
  description: '2 pièces de puzzle',
  prix: 1500,
  cartes: 2,
  anciennesTailles: [5],
  rarete: null,
  puzzle: 'noel',
  retire: true,
};

/** Pack évènement : des pièces du puzzle du Nouvel An. */
export const PACK_NOUVEL_AN: ArticlePack = {
  type: 'pack',
  id: 'pack-nouvel-an',
  nom: 'Pack Nouvel An',
  description: '2 pièces de puzzle',
  prix: 1000,
  cartes: 2,
  rarete: null,
  puzzle: 'nouvel-an',
};

/** Puzzles dont le pack est en vente. */
export const puzzleEnVente = (id: string): boolean => PACKS_MARCHE.some((p) => p.puzzle === id && !p.retire);

const PACKS_MARCHE: readonly ArticlePack[] = [
  ...PACKS_CLASSIQUES,
  ...PACKS_OBJETS,
  PACK_CONTINENT,
  PACK_NOEL,
  PACK_NOUVEL_AN,
  ...PACKS_RARETES.flatMap((p) => [p.unite, p.super]),
];

/** Packs qui ne s'achètent pas : seulement offerts par les succès (prix 0, refusés au Marché). */
const PACKS_SUCCES: readonly ArticlePack[] = [
  { type: 'pack', id: 'mega-pack-epic', nom: 'Mega pack Epic', description: '10 cartes Epic', prix: 0, cartes: 10, rarete: 'epic' },
  {
    type: 'pack',
    id: 'double-pack-mythique',
    nom: '2 Packs Mythique',
    description: '6 cartes Mythique',
    prix: 0,
    cartes: 6,
    rarete: 'mythique',
  },
  { type: 'pack', id: 'pack-ultime', nom: 'Pack Ultra', description: '3 cartes Ultime', prix: 0, cartes: 3, rarete: 'ultime' },
  { type: 'pack', id: 'super-pack-ultime', nom: 'Super pack Ultra', description: '5 cartes Ultime', prix: 0, cartes: 5, rarete: 'ultime' },
];

/** Skin par défaut, toujours possédé. */
export const SKIN_DEFAUT = 'classique';

export const SKINS: readonly ArticleSkin[] = [
  { type: 'skin', id: SKIN_DEFAUT, nom: 'Classique', description: 'Bleu nuit et or', prix: 0 },
  { type: 'skin', id: 'ocean', nom: 'Océan', description: 'Turquoise et écume', prix: 1000 },
  { type: 'skin', id: 'jungle', nom: 'Jungle', description: 'Vert profond et feuillage', prix: 1000 },
  { type: 'skin', id: 'braise', nom: 'Braise', description: 'Rouge ardent et cuivre', prix: 2500 },
  { type: 'skin', id: 'carbone', nom: 'Carbone', description: 'Noir tressé et argent', prix: 2500 },
  { type: 'skin', id: 'aurore', nom: 'Aurore', description: 'Lumières du Nord animées', prix: 5000 },
  { type: 'skin', id: 'azulejos', nom: 'Azulejos', description: 'Faïence bleue de Lisbonne', prix: 5000 },
  { type: 'skin', id: 'valise', nom: 'Valise', description: 'Cuir et étiquettes de voyage', prix: 7500 },
  { type: 'skin', id: 'galaxie', nom: 'Galaxie', description: 'Ciel étoilé et nébuleuse', prix: 10000 },
  { type: 'skin', id: 'circuit', nom: 'Circuit', description: 'Pistes lumineuses animées', prix: 12_000 },
];

/** Habillage normal des cartes, toujours possédé. */
export const SKIN_CARTE_DEFAUT = 'cartes-classique';

/** Skins de cartes : la couleur, les gemmes et le nom de la rareté restent visibles sur chacun. */
export const SKINS_CARTES: readonly ArticleSkinCarte[] = [
  { type: 'skin-carte', id: SKIN_CARTE_DEFAUT, nom: 'Classique', description: 'L’habillage d’origine', prix: 0 },
  { type: 'skin-carte', id: 'cartes-parchemin', nom: 'Parchemin', description: 'Vieux papier et encre brune', prix: 15_000 },
  { type: 'skin-carte', id: 'cartes-vitrail', nom: 'Vitrail', description: 'Verre coloré et plomb', prix: 15_000 },
  { type: 'skin-carte', id: 'cartes-neon', nom: 'Néon', description: 'Tubes lumineux dans la nuit', prix: 15_000 },
  { type: 'skin-carte', id: 'cartes-estampe', nom: 'Estampe', description: 'Soleil rouge et vagues à l’encre', prix: 15_000 },
  { type: 'skin-carte', id: 'cartes-mecanique', nom: 'Mécanique', description: 'Laiton, rouages et rivets', prix: 20_000 },
  { type: 'skin-carte', id: 'cartes-givre', nom: 'Givre', description: 'Glace claire et cristaux de neige', prix: 20_000 },
];

/** Fond uni du thème, toujours possédé. */
export const FOND_DEFAUT = 'fond-uni';

/** Fonds du site : chacun a sa version jour et sa version nuit. */
export const FONDS: readonly ArticleFond[] = [
  { type: 'fond', id: FOND_DEFAUT, nom: 'Uni', description: 'La couleur du thème', prix: 0 },
  { type: 'fond', id: 'fond-logo', nom: 'Grand logo', description: 'Le logo en géant, sur noir ou blanc', prix: 1500 },
  { type: 'fond', id: 'fond-relief', nom: 'Relief', description: 'Courbes de niveau et sommets', prix: 2000 },
  { type: 'fond', id: 'fond-passeport', nom: 'Passeport', description: 'Tampons de vingt villes', prix: 3000 },
  { type: 'fond', id: 'fond-portulan', nom: 'Portulan', description: 'Rose des vents des vieux marins', prix: 3500 },
  { type: 'fond', id: 'fond-planisphere', nom: 'Planisphère', description: 'Continents et routes maritimes', prix: 5000 },
  { type: 'fond', id: 'fond-drapeaux', nom: 'Mur de drapeaux', description: 'Des drapeaux du sol au plafond', prix: 6000 },
  { type: 'fond', id: 'fond-constellations', nom: 'Constellations', description: 'Ciel animé et étoile filante', prix: 9000 },
  { type: 'fond', id: 'fond-globe', nom: 'Globe', description: 'Un globe d’école qui tourne', prix: 12000 },
  { type: 'fond', id: 'fond-montgolfieres', nom: 'Montgolfières', description: 'Ballons qui flottent sur les montagnes', prix: 15_000 },
  { type: 'fond', id: 'fond-merveilles', nom: 'Merveilles du monde', description: 'Dix monuments et un avion qui passe', prix: 20_000 },
  { type: 'fond', id: 'fond-recif', nom: 'Récif de corail', description: 'Poissons, tortue et bulles qui montent', prix: 20_000 },
  { type: 'fond', id: 'fond-safari', nom: 'Safari', description: 'Éléphants et girafes au soleil couchant', prix: 25_000 },
  { type: 'fond', id: 'fond-noel', nom: 'Village de Noël', description: 'Sapin, chalets et neige qui tombe', prix: 0, retire: true, pieces: 15_000 },
  { type: 'fond', id: 'fond-beta', nom: 'Bêta-testeur', description: 'La chasse aux bugs est ouverte', prix: 0, retire: true },
];

/** Offre du 24 décembre 2026, retirée : à garder ici pour les joueurs qui l'ont prise (solde, export). */
const CADEAU_PIECES: ArticleCadeau = {
  type: 'cadeau',
  id: 'cadeau-pieces',
  nom: 'Cadeau de pièces',
  description: 'Offert une fois à chaque joueur',
  prix: 0,
  pieces: 15_000,
};

/** Pièces données avec un article gratuit. */
export const piecesOffertes = (a: Article): number | undefined =>
  a.type === 'cadeau' || a.type === 'fond' ? a.pieces : undefined;

const ARTICLES = new Map<string, Article>([...PACKS_MARCHE, ...PACKS_SUCCES, ...SKINS, ...SKINS_CARTES, ...FONDS, CADEAU_PIECES].map((a) => [a.id, a]));

export function articleParId(id: string): Article | undefined {
  return ARTICLES.get(id);
}

/** Nombre de cartes maximum d'une ouverture (Mega pack). */
export const CARTES_MAX = Math.max(...[...PACKS_MARCHE, ...PACKS_SUCCES].map((p) => p.cartes));

/** Victoire contre le bot : un Super pack et des pièces pour chaque carte encore en vie. */
export const PACK_VICTOIRE = 'super-pack';
/**
 * Pièces par carte en vie selon les trophées avant le combat : le bot est plus fort, la victoire paie plus.
 * Ces valeurs sont choisies pour que les pièces d'une victoire donnent sans doute possible ses cartes en vie
 * (multiples de 10, et jamais de rapport comme 1/2, 3/4 ou 5/6 entre deux paliers) : en changer une demande de le revérifier.
 */
export const BAREME_TROPHEES: readonly { depuis: number; pieces: number }[] = [
  { depuis: 0, pieces: 240 },
  { depuis: 300, pieces: 270 },
  { depuis: 600, pieces: 310 },
  { depuis: 1000, pieces: 350 },
  { depuis: 1500, pieces: 390 },
  { depuis: 2000, pieces: 430 },
  { depuis: 2500, pieces: 470 },
];
export const piecesParSurvivante = (trophees: number): number =>
  (BAREME_TROPHEES.findLast((b) => trophees >= b.depuis) ?? BAREME_TROPHEES[0]!).pieces;

/** Barèmes d'avant la 1.4.1, du plus récent au plus ancien : encore reconnus dans l'historique. */
const BAREMES_AVANT = [300, 200].map((pieces) => ({ depuis: 0, pieces }));
/** Début des 240 pièces par carte : 1 200 pièces valaient 4 cartes en vie, elles en valent 5. */
const DEBUT_BAREME = '2026-12-24T14:50:00.000Z';
type Gain = { date: string; pieces: number; banque?: true; cartes?: number; inde?: number };
/** Taille du deck joué. */
export const cartesJouees = (v: { cartes?: number }): number => v.cartes ?? CARTES_DEBUT;
/**
 * Ce qui explique les pièces d'une victoire, le plus vraisemblable d'abord (vide : pièces fausses) :
 * `enVie` cartes en vie, payées au tarif ouvert à `depuis` trophées.
 */
export function explicationsGain({ date, pieces, banque, cartes, inde }: Gain): { enVie: number; depuis: number }[] {
  const baremes = date >= DEBUT_BAREME ? [...BAREME_TROPHEES, ...BAREMES_AVANT] : BAREMES_AVANT;
  return baremes
    .map((b) => ({ enVie: pieces / avecTalentPieces(b.pieces, inde) / (banque ? FOIS_BANQUE : 1), depuis: b.depuis }))
    .filter(({ enVie }) => Number.isInteger(enVie) && enVie >= 1 && enVie <= cartesJouees({ cartes }));
}
/** Cartes en vie d'une victoire, déduites de ses pièces (barème de sa date, doublées ou non par la carte Banque). */
export const survivantesDe = (v: Gain): number => explicationsGain(v)[0]?.enVie ?? 0;
/** Victoire avec toutes ses cartes en vie : 5, ou 6 selon son deck. */
export const victoireParfaite = (v: Gain): boolean => survivantesDe(v) === cartesJouees(v);
