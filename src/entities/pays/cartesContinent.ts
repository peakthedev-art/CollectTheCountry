/**
 * Cartes continent, partagées entre le site et api/ (imports avec extension .js).
 * Une par continent : pouvoir et défense = moyenne (arrondie) de tous les pays du continent.
 * Elles s'obtiennent dans le pack continent du Marché et se rangent sur la page du continent dans l'album.
 */
import { CONTINENTS, type Continent } from './types.js';

export type CarteContinent = {
  type: 'continent';
  id: string;
  continent: Continent;
  nom: string;
  pouvoir: number;
  defense: number;
  nombrePays: number;
};

const PREFIXE = 'continent-';

/** Prix de revente d'un doublon de carte continent. */
export const PRIX_CARTE_CONTINENT = 1000;

export const idCarteContinent = (continent: Continent): string => `${PREFIXE}${continent}`;
export const estCarteContinent = (id: string): boolean => id.startsWith(PREFIXE);

export function construireCartesContinent(
  pays: readonly { continent: string; pouvoir: number; defense: number }[],
): CarteContinent[] {
  return CONTINENTS.map(({ id, nom }) => {
    const membres = pays.filter((p) => p.continent === id);
    const moyenne = (f: (p: (typeof membres)[number]) => number) =>
      membres.length === 0 ? 0 : Math.round(membres.reduce((s, p) => s + f(p), 0) / membres.length);
    return {
      type: 'continent' as const,
      id: idCarteContinent(id),
      continent: id,
      nom,
      pouvoir: moyenne((p) => p.pouvoir),
      defense: moyenne((p) => p.defense),
      nombrePays: membres.length,
    };
  });
}
