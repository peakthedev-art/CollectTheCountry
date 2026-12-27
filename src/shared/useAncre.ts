import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/** Amène à l'écran la section visée par l'adresse (/profil#apparence) : le routeur ne le fait pas de lui-même. */
export function useAncre(): void {
  const { hash, key } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [hash, key]);
}
