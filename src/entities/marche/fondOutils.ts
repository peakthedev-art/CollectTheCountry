/** Outils communs aux dessins des fonds du site. */

/** Suite de nombres entre 0 et 1, toujours la même : le fond ne change pas d'une visite à l'autre. */
export function suite(graine: number): () => number {
  let g = graine;
  return () => {
    g = (g * 16807) % 2147483647;
    return g / 2147483647;
  };
}

export const tour = (n: number) => Array.from({ length: n }, (_, i) => i);
export const rond = (n: number) => Math.round(n * 10) / 10;
