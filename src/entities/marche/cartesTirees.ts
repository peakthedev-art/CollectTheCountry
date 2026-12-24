import { cartesObtenues } from '@/entities/joueur/collection';
import { obtenirDonnees } from '@/entities/joueur/store';
import { carteParId } from '@/entities/pays';
import type { CarteTiree } from './OuverturePack';

/**
 * Cartes d'un pack à révéler, marquées « nouvelles » si le joueur ne les avait pas encore.
 * `dejaPossedees` est complété au fil du pack : un doublon dans le même pack n'est nouveau qu'une fois.
 * Les exemplaires sont comptés sans les doublons recyclés ou sacrifiés, que le pack soit déjà enregistré ou non.
 */
export function cartesTirees(ouverture: { id: string; cartes: readonly string[] }, dejaPossedees: Set<string>): CarteTiree[] {
  const { ouvertures, recyclages, ameliorations } = obtenirDonnees();
  const compte = new Map<string, number>();
  const compter = (id: string) => {
    const n = (compte.get(id) ?? 0) + 1;
    compte.set(id, n);
    return n;
  };
  for (const c of cartesObtenues(ouvertures, recyclages, ameliorations)) if (c.ouverture !== ouverture.id) compter(c.paysId);
  return ouverture.cartes.flatMap((id) => {
    const pays = carteParId(id);
    if (!pays) return [];
    const nouvelle = !dejaPossedees.has(id);
    dejaPossedees.add(id);
    return [{ pays, nouvelle, ouverture: ouverture.id, exemplaires: compter(id) }];
  });
}
