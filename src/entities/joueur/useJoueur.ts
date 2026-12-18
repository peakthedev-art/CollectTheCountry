import { useSyncExternalStore } from 'react';
import { abonner, obtenirDonnees, type DonneesJoueur } from './store';

export function useJoueur(): DonneesJoueur {
  return useSyncExternalStore(abonner, obtenirDonnees, obtenirDonnees);
}
