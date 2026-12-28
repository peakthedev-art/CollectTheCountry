/**
 * Trophées gagnés ou perdus à chaque partie contre le bot (partagé avec le serveur).
 * Victoire : +1 par carte adverse détruite, +2 par carte à soi encore en vie.
 * Défaite : −1 par carte à soi détruite, −2 par carte adverse encore en vie.
 * Le total ne descend jamais sous 0 et ne dépasse pas TROPHEES_MAX.
 */
const TROPHEES_PAR_CARTE_BATTUE = 1;
export const TROPHEES_PAR_CARTE_EN_VIE = 2;
/** Cartes de chaque camp (et d'une victoire sans champ `cartes`), puis dès que le record atteint TROPHEES_SIXIEME_CARTE. */
export const CARTES_DEBUT = 5;
export const CARTES_MAX_PARTIE = 6;
export const TROPHEES_SIXIEME_CARTE = 4000;
export const cartesParDeck = (record: number): number => (record >= TROPHEES_SIXIEME_CARTE ? CARTES_MAX_PARTIE : CARTES_DEBUT);
/** Plafond, un peu au-delà du dernier palier de la route (5 000) : une victoire au-delà rapporte toujours son pack et ses pièces, mais plus de trophées. */
export const TROPHEES_MAX = 5100;
export const TEXTE_TROPHEES_MAX = `Maximum de ${TROPHEES_MAX.toLocaleString('fr-FR')} trophées atteint : vous ne pouvez pas aller plus loin pour l’instant.`;

/** Total après un résultat, entre 0 et le plafond. */
const borner = (total: number): number => Math.min(TROPHEES_MAX, Math.max(0, total));

export function tropheesVictoire(adversesBattues: number, miennesEnVie: number): number {
  return adversesBattues * TROPHEES_PAR_CARTE_BATTUE + miennesEnVie * TROPHEES_PAR_CARTE_EN_VIE;
}

/** Trophées perdus (nombre négatif). */
export function tropheesDefaite(miennesBattues: number, adversesEnVie: number): number {
  return -(miennesBattues * TROPHEES_PAR_CARTE_BATTUE + adversesEnVie * TROPHEES_PAR_CARTE_EN_VIE);
}

/** Texte d'une perte de trophées : jamais plus que ceux qu'on a (le total ne descend pas sous 0). */
export function textePerteTrophees(perte: number, actuels: number): string {
  const reelle = Math.min(Math.abs(perte), Math.max(0, actuels));
  if (reelle === 0) return 'Aucun trophée perdu (vous n’en aviez pas)';
  return `−${reelle} trophée${reelle > 1 ? 's' : ''}`;
}

type Resultats = [victoires: readonly { date: string; trophees?: number }[], defaites: readonly { date: string; trophees: number }[]];

/** Total après chaque résultat, dans l'ordre chronologique, entre 0 et le plafond (les plus anciennes victoires n'en ont pas). */
function totaux(...[victoires, defaites]: Resultats): number[] {
  let total = 0;
  return [...victoires.map((v) => ({ date: v.date, trophees: v.trophees ?? 0 })), ...defaites]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((r) => (total = borner(total + r.trophees)));
}

/** Trophées du joueur à partir de ses victoires et défaites signées. */
export const tropheesJoueur = (...resultats: Resultats): number => totaux(...resultats).at(-1) ?? 0;

/** Pour chaque partie gagnée, plus haut total atteint avant elle. */
export function recordsAvantVictoires(
  victoires: readonly { partie: string; date: string; trophees?: number }[],
  defaites: Resultats[1],
): Map<string, number> {
  const records = new Map<string, number>();
  let total = 0;
  let record = 0;
  const resultats = [
    ...victoires.map((v) => ({ partie: v.partie, date: v.date, trophees: v.trophees ?? 0 })),
    ...defaites.map((d) => ({ partie: null, date: d.date, trophees: d.trophees })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  for (const r of resultats) {
    if (r.partie !== null) records.set(r.partie, record);
    total = borner(total + r.trophees);
    record = Math.max(record, total);
  }
  return records;
}

/** Plus haut total jamais atteint : il ouvre les paliers de la route des trophées. */
export const recordTrophees = (...resultats: Resultats): number => totaux(...resultats).reduce((a, b) => Math.max(a, b), 0);
