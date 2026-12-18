/**
 * Trophées gagnés ou perdus à chaque partie contre le bot (partagé avec le serveur).
 * Victoire : +1 par carte adverse détruite, +2 par carte à soi encore en vie.
 * Défaite : −1 par carte à soi détruite, −2 par carte adverse encore en vie.
 * Le total ne descend jamais sous 0.
 */
export const TROPHEES_PAR_CARTE_BATTUE = 1;
export const TROPHEES_PAR_CARTE_EN_VIE = 2;
export const CARTES_MAX_PARTIE = 5;

export function tropheesVictoire(adversesBattues: number, miennesEnVie: number): number {
  return adversesBattues * TROPHEES_PAR_CARTE_BATTUE + miennesEnVie * TROPHEES_PAR_CARTE_EN_VIE;
}

/** Trophées perdus (nombre négatif). */
export function tropheesDefaite(miennesBattues: number, adversesEnVie: number): number {
  return -(miennesBattues * TROPHEES_PAR_CARTE_BATTUE + adversesEnVie * TROPHEES_PAR_CARTE_EN_VIE);
}

/** Total de trophées : les résultats dans l'ordre chronologique, jamais sous 0. */
export function totalTrophees(resultats: readonly { date: string; trophees: number }[]): number {
  return [...resultats]
    .sort((a, b) => a.date.localeCompare(b.date))
    .reduce((total, r) => Math.max(0, total + r.trophees), 0);
}

/** Trophées du joueur à partir de ses victoires (les plus anciennes n'en ont pas) et défaites signées. */
export function tropheesJoueur(
  victoires: readonly { date: string; trophees?: number }[],
  defaites: readonly { date: string; trophees: number }[],
): number {
  return totalTrophees([...victoires.map((v) => ({ date: v.date, trophees: v.trophees ?? 0 })), ...defaites]);
}
