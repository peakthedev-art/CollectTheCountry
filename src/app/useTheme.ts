import { useEffect } from 'react';
import { noterTheme } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';

/** Garde l'attribut data-theme de <html> aligné sur le profil, et note chaque thème affiché (succès). */
export function useTheme(): void {
  const { theme } = useJoueur().profil;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    noterTheme(theme);
  }, [theme]);
}
