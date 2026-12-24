import { CarteContinentVue } from './CarteContinent';
import { CarteObjetVue } from './CarteObjet';
import { CartePays } from './CartePays';
import { CartePieceVue } from './CartePiece';
import { CarteSpecialeVue } from './CarteSpeciale';
import type { CarteContinent } from './cartesContinent';
import type { CarteObjet, CarteSpeciale } from './objets';
import type { CartePiece } from './puzzles';
import type { Pays } from './types';

type Props = {
  carte: Pays | CarteContinent | CarteObjet | CarteSpeciale | CartePiece;
  badge?: string;
  className?: string;
  onSelection?: () => void;
};

/** Affiche n'importe quelle carte du jeu : pays, continent, objet, carte spéciale ou pièce de puzzle. */
export function CarteJeu({ carte, ...reste }: Props) {
  if (!('type' in carte)) return <CartePays pays={carte} {...reste} />;
  switch (carte.type) {
    case 'objet':
      return <CarteObjetVue carte={carte} {...reste} />;
    case 'continent':
      return <CarteContinentVue carte={carte} {...reste} />;
    case 'speciale':
      return <CarteSpecialeVue carte={carte} {...reste} />;
    case 'piece':
      return <CartePieceVue carte={carte} {...reste} />;
  }
}
