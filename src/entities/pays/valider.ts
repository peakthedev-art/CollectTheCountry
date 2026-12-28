import { CONTINENTS, estCarteCapitale, type Pays } from './types';
import { SCORE_MAX_ULTIME } from './rarete';

const IDS_CONTINENTS = new Set<string>(CONTINENTS.map((c) => c.id));

function score(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= SCORE_MAX_ULTIME;
}

/** Valide le fichier des pays ou des capitales au chargement : une erreur bloque tout plutôt qu'une carte fausse. */
export function validerPays(donnees: unknown, capitales = false): Pays[] {
  if (!Array.isArray(donnees)) throw new Error('cartes : un tableau est attendu');
  const ids = new Set<string>();
  const codes = new Set<string>();
  return donnees.map((p: Record<string, unknown>, i) => {
    const ou = `${capitales ? 'capitales' : 'pays'}.json[${i}]`;
    if (typeof p.id !== 'string' || !(capitales ? estCarteCapitale(p.id) : /^\d{3}$/.test(p.id))) throw new Error(`${ou} : id invalide`);
    if (typeof p.code !== 'string' || !/^[A-Z]{3}$/.test(p.code)) throw new Error(`${ou} : code invalide`);
    if (ids.has(p.id) || codes.has(p.code)) throw new Error(`${ou} : id ou code en double`);
    ids.add(p.id);
    codes.add(p.code);
    if (typeof p.nom !== 'string' || !p.nom) throw new Error(`${ou} : nom manquant`);
    if (typeof p.capitale !== 'string' || !p.capitale) throw new Error(`${ou} : capitale manquante`);
    if (typeof p.continent !== 'string' || !IDS_CONTINENTS.has(p.continent)) throw new Error(`${ou} : continent invalide`);
    if (!score(p.pouvoir) || !score(p.defense)) throw new Error(`${ou} : scores invalides`);
    if (typeof p.estime !== 'boolean') throw new Error(`${ou} : estime invalide`);
    return p as Pays;
  });
}
