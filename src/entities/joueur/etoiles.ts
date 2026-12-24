/** Étoiles des objets du joueur, déduites de ses améliorations signées. */
import { estCarteObjet, type EtoilesObjets } from '@/entities/pays/objets';
import type { AmeliorationSignee } from '@/shared/evenements';

export function etoilesObjets(ameliorations: readonly AmeliorationSignee[]): EtoilesObjets {
  const etoiles: EtoilesObjets = {};
  for (const { objet, etoiles: n } of ameliorations) if (estCarteObjet(objet)) etoiles[objet] = Math.max(etoiles[objet] ?? 0, n);
  return etoiles;
}

/** Étoiles d'une carte : 0 pour tout ce qui n'est pas un objet. */
export const etoilesDe = (etoiles: EtoilesObjets, id: string): number => (estCarteObjet(id) ? (etoiles[id] ?? 0) : 0);
