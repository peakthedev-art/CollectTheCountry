import { useEffect } from 'react';
import { FOND_DEFAUT } from '@/entities/marche';
import { skinsPossedes } from '@/entities/joueur/collection';
import { useJoueur } from '@/entities/joueur/useJoueur';

/** Fond du site choisi et possédé (null : fond uni), noté sur <html> pour que l'en-tête en prenne la couleur. */
export function useFond(): string | null {
  const { fondSite, achats } = useJoueur();
  const fond = fondSite !== null && fondSite !== FOND_DEFAUT && skinsPossedes(achats, FOND_DEFAUT).has(fondSite) ? fondSite : null;
  useEffect(() => {
    if (fond) document.documentElement.dataset.fond = fond;
    else delete document.documentElement.dataset.fond;
  }, [fond]);
  return fond;
}
