/** Étoiles des cartes du joueur (objets et Ultimes), déduites de ses améliorations signées. */
import type { EtoilesObjets } from '@/entities/pays/objets';
import type { AmeliorationSignee } from '@/shared/evenements';

export function etoilesObjets(ameliorations: readonly AmeliorationSignee[]): EtoilesObjets {
  const etoiles: EtoilesObjets = {};
  for (const { objet, etoiles: n } of ameliorations) etoiles[objet] = Math.max(etoiles[objet] ?? 0, n);
  return etoiles;
}

/** Étoiles d'une carte : 0 pour toutes celles qui n'en gagnent pas. */
export const etoilesDe = (etoiles: EtoilesObjets, id: string): number => etoiles[id] ?? 0;
