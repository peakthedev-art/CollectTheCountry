export const CONTINENTS = [
  { id: 'afrique', nom: 'Afrique' },
  { id: 'amerique-nord', nom: 'Amérique du Nord et centrale' },
  { id: 'amerique-sud', nom: 'Amérique du Sud' },
  { id: 'asie', nom: 'Asie' },
  { id: 'europe', nom: 'Europe' },
  { id: 'oceanie', nom: 'Océanie' },
] as const;

export type Continent = (typeof CONTINENTS)[number]['id'];

/** Pays, ou capitale (numéro C001 à C197, celui de son pays) : `nom` est alors la ville, et `capitale` son pays. */
export type Pays = {
  id: string;
  code: string;
  nom: string;
  capitale: string;
  continent: Continent;
  pouvoir: number;
  defense: number;
  estime: boolean;
};

export const estCarteCapitale = (id: string): boolean => /^C\d{3}$/.test(id);
