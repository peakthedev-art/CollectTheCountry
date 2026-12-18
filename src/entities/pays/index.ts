import donnees from '@/data/pays.json';
import { validerPays } from './valider';
import type { Pays } from './types';
import { construireCartesContinent, type CarteContinent } from './cartesContinent';
import { rareteDe, type Rarete } from './rarete';
import { prixDe } from './prix';
import { PRIX_CARTE_CONTINENT } from './cartesContinent';

export const PAYS: readonly Pays[] = validerPays(donnees);
export const TOTAL_PAYS = PAYS.length;

const parId = new Map(PAYS.map((p) => [p.id, p]));

export function paysParId(id: string): Pays | undefined {
  return parId.get(id);
}

/** Les 6 cartes continent (moyennes des pays de chaque continent). */
export const CARTES_CONTINENT: readonly CarteContinent[] = construireCartesContinent(PAYS);
const continentParId = new Map(CARTES_CONTINENT.map((c) => [c.id, c]));

/** Toute carte du jeu : un pays ou un continent. */
export type Carte = Pays | CarteContinent;

export function carteParId(id: string): Carte | undefined {
  return parId.get(id) ?? continentParId.get(id);
}

export const estContinent = (c: Carte): c is CarteContinent => 'type' in c && c.type === 'continent';

/** Rareté d'une carte ; les cartes continent forment leur propre catégorie. */
export function rareteCarte(c: Carte): Rarete | 'continent' {
  return estContinent(c) ? 'continent' : rareteDe(c.pouvoir, c.defense);
}

export function prixCarte(c: Carte): number {
  return estContinent(c) ? PRIX_CARTE_CONTINENT : prixDe(c.pouvoir, c.defense);
}

export { CONTINENTS, type Continent, type Pays } from './types';
export { COUT_ECLAIRS, rareteDe, RARETES, nomRarete, type Rarete } from './rarete';
export { CartePays } from './CartePays';
export { prixDe, pourcentageScores, TRANCHES_PRIX } from './prix';
export {
  PROBABILITES_INITIALES,
  RARETES_MUTATION,
  lireProbabilites,
  pourcentages,
  type Probabilites,
  type RareteMutation,
} from './probabilites';
export {
  estCarteContinent,
  idCarteContinent,
  PRIX_CARTE_CONTINENT,
  type CarteContinent,
} from './cartesContinent';
export { CarteJeu } from './CarteJeu';
export { CarteContinentVue } from './CarteContinent';
