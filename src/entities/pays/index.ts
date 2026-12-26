import donnees from '@/data/pays.json';
import { validerPays } from './valider';
import type { Pays } from './types';
import { construireCartesContinent, type CarteContinent } from './cartesContinent';
import { rareteDe, type Rarete } from './rarete';
import { prixDe } from './prix';
import { PRIX_CARTE_CONTINENT } from './cartesContinent';
import { CARTES_OBJET, estCarteSpeciale, objetParId, PRIX_CARTE_OBJET, specialeParId, type CarteObjet, type CarteSpeciale } from './objets';
import { estCartePiece, pieceParId, PRIX_PIECE, type CartePiece } from './puzzles';

export const PAYS: readonly Pays[] = validerPays(donnees);
export const TOTAL_PAYS = PAYS.length;

const parId = new Map(PAYS.map((p) => [p.id, p]));

export function paysParId(id: string): Pays | undefined {
  return parId.get(id);
}

/** Pays montré sur les aperçus de skins de cartes. */
export const PAYS_APERCU: Pays = PAYS.find((p) => p.code === 'fr') ?? PAYS[0]!;

/** Les 6 cartes continent (moyennes des pays de chaque continent). */
export const CARTES_CONTINENT: readonly CarteContinent[] = construireCartesContinent(PAYS);
const continentParId = new Map(CARTES_CONTINENT.map((c) => [c.id, c]));

/** Cartes différentes à réunir dans l'album : pays, continents et objets (ni cartes spéciales, ni pièces de puzzle). */
export const TOTAL_CARTES = TOTAL_PAYS + CARTES_CONTINENT.length + CARTES_OBJET.length;

/** Nombre de cartes de l'album parmi celles-ci. */
export const compterAlbum = (ids: Iterable<string>): number => [...ids].filter((id) => !estCarteSpeciale(id) && !estCartePiece(id)).length;

/** Toute carte du jeu : un pays, un continent, un objet, une carte spéciale ou une pièce de puzzle. */
export type Carte = Pays | CarteContinent | CarteObjet | CarteSpeciale | CartePiece;

export function carteParId(id: string): Carte | undefined {
  return parId.get(id) ?? continentParId.get(id) ?? objetParId(id) ?? specialeParId(id) ?? pieceParId(id);
}

export const estContinent = (c: Carte): c is CarteContinent => 'type' in c && c.type === 'continent';

export const estObjet = (c: Carte): c is CarteObjet => 'type' in c && c.type === 'objet';

export const estPays = (c: Carte): c is Pays => !('type' in c);

/** Rareté d'une carte ; les autres types de cartes forment leurs propres catégories. */
export type Categorie = Rarete | Exclude<Carte, Pays>['type'];
export function rareteCarte(c: Carte): Categorie {
  return estPays(c) ? rareteDe(c.pouvoir, c.defense) : c.type;
}

export function prixCarte(c: Carte): number {
  if (estPays(c)) return prixDe(c.pouvoir, c.defense);
  switch (c.type) {
    case 'continent':
      return PRIX_CARTE_CONTINENT;
    case 'objet':
      return PRIX_CARTE_OBJET;
    case 'piece':
      return PRIX_PIECE;
    // Unique : elle ne se revend pas.
    case 'speciale':
      return 0;
  }
}

export { CONTINENTS, type Continent, type Pays } from './types';
export { COUT_ECLAIRS, DEFENSE_MIN, scoresCombat, rareteDe, RARETES, nomRarete, SCORE_MAX, SCORE_MAX_ULTIME, type Rarete } from './rarete';
export { CartePays } from './CartePays';
export { SkinCartes } from './skinCartes';
export { ApercuSkinCarte } from './ApercuSkinCarte';
export { prixDe, pourcentageScores, TRANCHES_PRIX } from './prix';
export {
  CHANCES_CHANCEUX,
  PROBABILITES,
  RARETES_MUTATION,
  type Probabilites,
  type RareteMutation,
} from './probabilites';
export {
  COUT_CONTINENT,
  estCarteContinent,
  idCarteContinent,
  PRIX_CARTE_CONTINENT,
  RENFORT_CONTINENT,
  type CarteContinent,
} from './cartesContinent';
export {
  AMELIORATIONS,
  CARTES_OBJET,
  CARTES_SPECIALES,
  FOIS_BANQUE,
  CHANCE_OBJET,
  COUT_OBJET,
  coutUtilisation,
  effetDe,
  estCarteObjet,
  estCarteSpeciale,
  ETOILES_OBJET_MAX,
  OBJETS_PAR_PARTIE,
  placesDe,
  specialeParId,
  utilisableParId,
  type CarteObjet,
  type CarteSpeciale,
  type EtoilesObjets,
  type IdObjet,
  type IdUtilisable,
} from './objets';
export { PUZZLES, piecesDe, puzzleParId, puzzleTermine, type CartePiece, type Puzzle } from './puzzles';
export { PlateauPuzzle } from './PiecePuzzle';
export { RevelationSpeciale } from './RevelationSpeciale';
export { EtoilesObjet } from './EtoilesObjet';
export { SymboleObjet } from './SymboleObjet';
export { CarteJeu } from './CarteJeu';
export { CarteContinentVue } from './CarteContinent';
