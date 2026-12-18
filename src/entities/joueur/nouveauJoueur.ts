import { definirPacks, obtenirDonnees } from '@/entities/joueur/store';
import { demanderNouveauJoueur } from './api';

let enCours: Promise<void> | null = null;

/** Demande la réserve de départ (5 packs) une seule fois, même si plusieurs composants la réclament. */
export function preparerNouveauJoueur(): Promise<void> {
  enCours ??= demanderNouveauJoueur()
    .then(({ packs }) => {
      if (!obtenirDonnees().packs) definirPacks(packs);
    })
    .finally(() => {
      enCours = null;
    });
  return enCours;
}
