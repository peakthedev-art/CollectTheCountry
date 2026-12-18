/**
 * Catalogue du Marché, partagé entre le site et api/ (imports avec extension .js).
 * Le serveur ne fait confiance qu'à ce fichier pour les prix et le contenu des packs.
 */
import type { RareteMutation } from '../pays/probabilites.js';

export type ArticlePack = {
  type: 'pack';
  id: string;
  nom: string;
  description: string;
  prix: number;
  cartes: number;
  /** Rareté imposée (pack déjà muté, qui ne peut plus muter) ; null : pack normal qui peut muter. */
  rarete: RareteMutation | null;
  /** Nombre de packs vendus ensemble (lot ×5 : 5 packs de 3 cartes, ouverts d'un coup). */
  lot: number;
};

export type ArticleSkin = {
  type: 'skin';
  id: string;
  nom: string;
  description: string;
  prix: number;
};

export type Article = ArticlePack | ArticleSkin;

/** Rabais d'un lot de 5 packs de rareté, par rapport à 5 achats séparés. */
export const RABAIS_LOT = 0.1;
const TAILLE_LOT = 5;

const PACKS_RARETE: readonly { rarete: RareteMutation; nom: string; prix: number }[] = [
  { rarete: 'rare', nom: 'Rare', prix: 800 },
  { rarete: 'epic', nom: 'Epic', prix: 2000 },
  { rarete: 'legendaire', nom: 'Légendaire', prix: 8000 },
  { rarete: 'mythique', nom: 'Mythique', prix: 15000 },
];

/** Packs classiques : peuvent muter. */
export const PACKS_CLASSIQUES: readonly ArticlePack[] = [
  { type: 'pack', id: 'pack-normal', nom: 'Pack', description: '3 cartes', prix: 400, cartes: 3, rarete: null, lot: 1 },
  { type: 'pack', id: 'super-pack', nom: 'Super pack', description: '5 cartes', prix: 1500, cartes: 5, rarete: null, lot: 1 },
  { type: 'pack', id: 'mega-pack', nom: 'Mega pack', description: '10 cartes', prix: 5000, cartes: 10, rarete: null, lot: 1 },
];

/** Packs déjà mutés, à l'unité et par lot de 5 : toutes les cartes de leur rareté, ne mutent pas. */
export const PACKS_RARETES: readonly { rarete: RareteMutation; nom: string; unite: ArticlePack; lot: ArticlePack }[] =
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
      lot: 1,
    },
    lot: {
      type: 'pack',
      id: `pack-${p.rarete}-x${TAILLE_LOT}`,
      nom: `Lot de ${TAILLE_LOT} packs ${p.nom}`,
      description: `${TAILLE_LOT * 3} cartes ${p.nom}`,
      prix: Math.round((p.prix * TAILLE_LOT * (1 - RABAIS_LOT)) / 100) * 100,
      cartes: TAILLE_LOT * 3,
      rarete: p.rarete,
      lot: TAILLE_LOT,
    },
  }));

export const PACKS_MARCHE: readonly ArticlePack[] = [
  ...PACKS_CLASSIQUES,
  ...PACKS_RARETES.flatMap((p) => [p.unite, p.lot]),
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
  { type: 'skin', id: 'galaxie', nom: 'Galaxie', description: 'Ciel étoilé et nébuleuse', prix: 10000 },
];

const ARTICLES = new Map<string, Article>([...PACKS_MARCHE, ...SKINS].map((a) => [a.id, a]));

export function articleParId(id: string): Article | undefined {
  return ARTICLES.get(id);
}

/** Nombre de cartes maximum d'une ouverture (Mega pack). */
export const CARTES_MAX = Math.max(...PACKS_MARCHE.map((p) => p.cartes));
