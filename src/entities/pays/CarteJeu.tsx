import { CarteContinentVue } from './CarteContinent';
import { CarteObjetVue } from './CarteObjet';
import { CartePays } from './CartePays';
import type { CarteContinent } from './cartesContinent';
import type { CarteObjet } from './objets';
import type { Pays } from './types';

type Props = {
  carte: Pays | CarteContinent | CarteObjet;
  badge?: string;
  className?: string;
  onSelection?: () => void;
};

/** Affiche n'importe quelle carte du jeu : pays, continent ou objet. */
export function CarteJeu({ carte, ...reste }: Props) {
  if (!('type' in carte)) return <CartePays pays={carte} {...reste} />;
  return carte.type === 'objet' ? <CarteObjetVue carte={carte} {...reste} /> : <CarteContinentVue carte={carte} {...reste} />;
}
