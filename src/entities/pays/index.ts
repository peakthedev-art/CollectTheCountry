import donnees from '@/data/pays.json';
import { validerPays } from './valider';
import type { Pays } from './types';
import { construireCartesContinent, type CarteContinent } from './cartesContinent';
import { rareteDe, type Rarete } from './rarete';
import { prixDe } from './prix';
import { PRIX_CARTE_CONTINENT } from './cartesContinent';
import { CARTES_OBJET, objetParId, PRIX_CARTE_OBJET, type CarteObjet } from './objets';

export const PAYS: readonly Pays[] = validerPays(donnees);
export const TOTAL_PAYS = PAYS.length;

const parId = new Map(PAYS.map((p) => [p.id, p]));

export function paysParId(id: string): Pays | undefined {
  return parId.get(id);
}

/** Les 6 cartes continent (moyennes des pays de chaque continent). */
export const CARTES_CONTINENT: readonly CarteContinent[] = construireCartesContinent(PAYS);
const continentParId = new Map(CARTES_CONTINENT.map((c) => [c.id, c]));

/** Cartes différentes à réunir dans l'album : pays, continents et objets. */
export const TOTAL_CARTES = TOTAL_PAYS + CARTES_CONTINENT.length + CARTES_OBJET.length;

/** Toute carte du jeu : un pays, un continent ou un objet. */
export type Carte = Pays | CarteContinent | CarteObjet;

export function carteParId(id: string): Carte | undefined {
  return parId.get(id) ?? continentParId.get(id) ?? objetParId(id);
}

export const estContinent = (c: Carte): c is CarteContinent => 'type' in c && c.type === 'continent';

export const estObjet = (c: Carte): c is CarteObjet => 'type' in c && c.type === 'objet';

/** Rareté d'une carte ; les cartes continent et objet forment leurs propres catégories. */
export function rareteCarte(c: Carte): Rarete | 'continent' | 'objet' {
  if (estObjet(c)) return 'objet';
  return estContinent(c) ? 'continent' : rareteDe(c.pouvoir, c.defense);
}

export function prixCarte(c: Carte): number {
  if (estObjet(c)) return PRIX_CARTE_OBJET;
  return estContinent(c) ? PRIX_CARTE_CONTINENT : prixDe(c.pouvoir, c.defense);
}

export { CONTINENTS, type Continent, type Pays } from './types';
export { COUT_ECLAIRS, DEFENSE_MIN, scoresCombat, rareteDe, RARETES, nomRarete, SCORE_MAX, SCORE_MAX_ULTIME, type Rarete } from './rarete';
export { CartePays } from './CartePays';
export { prixDe, pourcentageScores, TRANCHES_PRIX } from './prix';
export {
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
export { CARTES_OBJET, CHANCE_OBJET, COUT_OBJET, estCarteObjet, OBJETS_PAR_PARTIE, objetParId, type CarteObjet, type IdObjet } from './objets';
export { SymboleObjet } from './SymboleObjet';
export { CarteJeu } from './CarteJeu';
export { CarteContinentVue } from './CarteContinent';
