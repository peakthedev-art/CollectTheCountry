import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { adresse, pageDe, robots, titreComplet } from './referencement';

/** Tient à jour le titre, la description, l'adresse officielle et la consigne aux robots à chaque page. */
export function useReferencement(): void {
  const { pathname } = useLocation();
  useEffect(() => {
    const p = pageDe(pathname);
    document.title = titreComplet(p);
    document.querySelector('meta[name="description"]')?.setAttribute('content', p.description);
    document.querySelector('meta[name="robots"]')?.setAttribute('content', robots(p));
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', adresse(p));
  }, [pathname]);
}
