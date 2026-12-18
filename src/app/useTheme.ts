import { useEffect } from 'react';
import { useJoueur } from '@/entities/joueur/useJoueur';

/** Garde l'attribut data-theme de <html> aligné sur le profil. */
export function useTheme(): void {
  const { theme } = useJoueur().profil;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
}
