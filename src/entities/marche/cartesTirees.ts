import { carteParId } from '@/entities/pays';
import type { CarteTiree } from './OuverturePack';

/**
 * Cartes d'un pack à révéler, marquées « nouvelles » si le joueur ne les avait pas encore.
 * `dejaPossedees` est complété au fil du pack : un doublon dans le même pack n'est nouveau qu'une fois.
 */
export function cartesTirees(ouverture: { id: string; cartes: readonly string[] }, dejaPossedees: Set<string>): CarteTiree[] {
  return ouverture.cartes.flatMap((id) => {
    const pays = carteParId(id);
    if (!pays) return [];
    const nouvelle = !dejaPossedees.has(id);
    dejaPossedees.add(id);
    return [{ pays, nouvelle, ouverture: ouverture.id }];
  });
}
