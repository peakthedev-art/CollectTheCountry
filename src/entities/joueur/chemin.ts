/** Dernières pages visitées depuis l'ouverture du site, en mémoire seulement. */
const RETENUES = 6;
let pages: string[] = [];

export function noterPage(chemin: string): void {
  if (pages.at(-1) !== chemin) pages = [...pages, chemin].slice(-RETENUES);
}

/**
 * Le joueur arrive-t-il sur `ici` en ayant suivi `etapes`, dans l'ordre et sans détour ?
 * (Que la page d'arrivée soit déjà notée ou pas encore ne change rien.)
 */
export function aSuivi(etapes: readonly string[], ici: string): boolean {
  const avant = pages.at(-1) === ici ? pages.slice(0, -1) : pages;
  return avant.length >= etapes.length && avant.slice(-etapes.length).join() === etapes.join();
}
