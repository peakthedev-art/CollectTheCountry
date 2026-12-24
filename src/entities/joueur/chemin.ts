/**
 * Dernières pages visitées dans cet onglet. Gardées dans sessionStorage : recharger une page, ou un téléphone
 * qui décharge l'onglet, ne fait pas perdre le chemin.
 */
const CLE = 'pays-chemin';
const RETENUES = 6;
let pages: string[] | null = null;

function lire(): string[] {
  if (pages) return pages;
  try {
    const v: unknown = JSON.parse(sessionStorage.getItem(CLE) ?? '[]');
    pages = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(-RETENUES) : [];
  } catch {
    pages = [];
  }
  return pages;
}

/** « /succes/ » et « /succes » sont la même page. */
const normaliser = (chemin: string): string => chemin.replace(/\/+$/, '') || '/';

export function noterPage(chemin: string): void {
  const page = normaliser(chemin);
  const connues = lire();
  if (connues.at(-1) === page) return;
  pages = [...connues, page].slice(-RETENUES);
  try {
    sessionStorage.setItem(CLE, JSON.stringify(pages));
  } catch {
    // Stockage refusé : le chemin reste en mémoire.
  }
}

/**
 * Le joueur arrive-t-il sur `ici` en ayant suivi `etapes`, dans l'ordre et sans détour ?
 * (Que la page d'arrivée soit déjà notée ou pas encore ne change rien.)
 */
export function aSuivi(etapes: readonly string[], ici: string): boolean {
  const connues = lire();
  const avant = connues.at(-1) === ici ? connues.slice(0, -1) : connues;
  return avant.length >= etapes.length && avant.slice(-etapes.length).join() === etapes.join();
}
