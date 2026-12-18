export const CONTINENTS = [
  { id: 'afrique', nom: 'Afrique' },
  { id: 'amerique-nord', nom: 'Amérique du Nord et centrale' },
  { id: 'amerique-sud', nom: 'Amérique du Sud' },
  { id: 'asie', nom: 'Asie' },
  { id: 'europe', nom: 'Europe' },
  { id: 'oceanie', nom: 'Océanie' },
] as const;

export type Continent = (typeof CONTINENTS)[number]['id'];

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
