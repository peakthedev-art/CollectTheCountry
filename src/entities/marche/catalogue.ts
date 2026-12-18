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
};

export type ArticleSkin = {
  type: 'skin';
  id: string;
  nom: string;
  description: string;
  prix: number;
};

export type Article = ArticlePack | ArticleSkin;

export const PACKS_MARCHE: readonly ArticlePack[] = [
  { type: 'pack', id: 'pack-normal', nom: 'Pack', description: '3 cartes, peut muter', prix: 400, cartes: 3, rarete: null },
  { type: 'pack', id: 'super-pack', nom: 'Super pack', description: '5 cartes, peut muter', prix: 1500, cartes: 5, rarete: null },
  { type: 'pack', id: 'mega-pack', nom: 'Mega pack', description: '10 cartes, peut muter', prix: 5000, cartes: 10, rarete: null },
  { type: 'pack', id: 'pack-rare', nom: 'Pack Rare', description: '3 cartes Rare', prix: 800, cartes: 3, rarete: 'rare' },
  { type: 'pack', id: 'pack-epic', nom: 'Pack Epic', description: '3 cartes Epic', prix: 2000, cartes: 3, rarete: 'epic' },
  {
    type: 'pack',
    id: 'pack-legendaire',
    nom: 'Pack Légendaire',
    description: '3 cartes Légendaire',
    prix: 8000,
    cartes: 3,
    rarete: 'legendaire',
  },
  {
    type: 'pack',
    id: 'pack-mythique',
    nom: 'Pack Mythique',
    description: '3 cartes Mythique',
    prix: 15000,
    cartes: 3,
    rarete: 'mythique',
  },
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
