/**
 * Cartes continent, partagées entre le site et api/ (imports avec extension .js).
 * Une par continent, sans pouvoir : elle n'attaque pas, mais renforce en combat les pays de son continent.
 * Plus les pays du continent défendent mal en moyenne, plus sa carte est solide.
 * Elles s'obtiennent dans le pack continent du Marché et se rangent sur la page du continent dans l'album.
 */
import { CONTINENTS, type Continent } from './types.js';

export type CarteContinent = {
  type: 'continent';
  id: string;
  continent: Continent;
  nom: string;
  defense: number;
  nombrePays: number;
};

const PREFIXE = 'continent-';

/** Coût de pose en éclairs : trop cher pour le placement gratuit du début. */
export const COUT_CONTINENT = 5;
/** Attaque et défense en plus pour les pays du même continent, tant que la carte est sur le plateau. */
export const RENFORT_CONTINENT = 0.25;
/** Défense = cette base moins la défense moyenne des pays (Océanie 187 … Asie 100). */
const BASE_DEFENSE = 210;

/** Prix de revente d'un doublon de carte continent. */
export const PRIX_CARTE_CONTINENT = 2000;

export const idCarteContinent = (continent: Continent): string => `${PREFIXE}${continent}`;
export const estCarteContinent = (id: string): boolean => id.startsWith(PREFIXE);

export function construireCartesContinent(
  pays: readonly { continent: string; defense: number }[],
): CarteContinent[] {
  return CONTINENTS.map(({ id, nom }) => {
    const membres = pays.filter((p) => p.continent === id);
    const moyenne = membres.length === 0 ? 0 : membres.reduce((s, p) => s + p.defense, 0) / membres.length;
    return {
      type: 'continent' as const,
      id: idCarteContinent(id),
      continent: id,
      nom,
      defense: Math.round(BASE_DEFENSE - moyenne),
      nombrePays: membres.length,
    };
  });
}
