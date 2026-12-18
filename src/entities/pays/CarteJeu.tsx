import { CarteContinentVue } from './CarteContinent';
import { CartePays } from './CartePays';
import type { CarteContinent } from './cartesContinent';
import type { Pays } from './types';

type Props = {
  carte: Pays | CarteContinent;
  badge?: string;
  className?: string;
  onSelection?: () => void;
};

/** Affiche n'importe quelle carte du jeu : pays ou continent. */
export function CarteJeu({ carte, ...reste }: Props) {
  return 'type' in carte ? <CarteContinentVue carte={carte} {...reste} /> : <CartePays pays={carte} {...reste} />;
}
