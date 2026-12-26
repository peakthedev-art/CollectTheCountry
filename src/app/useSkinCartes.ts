import { SKIN_CARTE_DEFAUT } from '@/entities/marche';
import { skinsPossedes } from '@/entities/joueur/collection';
import { useJoueur } from '@/entities/joueur/useJoueur';

/** Skin de cartes choisi et possédé (null : habillage normal). */
export function useSkinCartes(): string | null {
  const { skinCarte, achats } = useJoueur();
  return skinCarte !== null && skinCarte !== SKIN_CARTE_DEFAUT && skinsPossedes(achats, SKIN_CARTE_DEFAUT).has(skinCarte) ? skinCarte : null;
}
