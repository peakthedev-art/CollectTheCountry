import { useSyncExternalStore } from 'react';
import { VERSION } from '@/shared/version';

let depassee = false;
const ecouteurs = new Set<() => void>();

/** Compare la version du serveur à celle de cet onglet ; vrai si l'onglet est resté sur une autre version. */
export function noterVersionServeur(version: unknown): boolean {
  if (!depassee && typeof version === 'string' && version !== VERSION) {
    depassee = true;
    for (const e of ecouteurs) e();
  }
  return depassee;
}

function abonner(ecouteur: () => void): () => void {
  ecouteurs.add(ecouteur);
  return () => {
    ecouteurs.delete(ecouteur);
  };
}

/** Vrai quand une autre version du site est en ligne : la page est à recharger. */
export const useVersionDepassee = (): boolean => useSyncExternalStore(abonner, () => depassee, () => false);
