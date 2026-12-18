import donnees from '@/data/pays.json';
import { validerPays } from './valider';
import type { Pays } from './types';

export const PAYS: readonly Pays[] = validerPays(donnees);
export const TOTAL_PAYS = PAYS.length;

const parId = new Map(PAYS.map((p) => [p.id, p]));

export function paysParId(id: string): Pays | undefined {
  return parId.get(id);
}

export { CONTINENTS, type Continent, type Pays } from './types';
export { rareteDe, RARETES, nomRarete, type Rarete } from './rarete';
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
