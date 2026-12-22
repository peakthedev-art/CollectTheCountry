/**
 * Règles de la réserve de packs, partagées par api/jeu.ts (qui décide) et le navigateur (qui affiche).
 * Calcul à partir d'horodatages : les packs s'accumulent même site fermé. Ce fichier n'importe rien.
 */
export const RESERVE_MAX = 5;
const INTERVALLE_MS = 10 * 60 * 1000;
export const CARTES_PAR_PACK = 3;

/**
 * État signé par le serveur : `reserve` packs gardés, minuteur parti de `depuis` (heure du serveur).
 * `racine` et `rang` (absents des états d'avant) décident des tirages : la racine est propre au joueur,
 * le rang compte ses packs gratuits. Un même état donne donc toujours les mêmes cartes.
 */
export type EtatPacks = { reserve: number; depuis: string; racine?: string; rang?: number };
export type EtatPacksSigne = EtatPacks & { sig: string };

export type Reserve = {
  /** Packs disponibles maintenant (0 à 5). */
  reserve: number;
  /** Packs gagnés depuis `depuis` et comptés dans `reserve`. */
  gagnes: number;
  /** Heure (ms) du prochain pack, ou null si la réserve est pleine (minuteur arrêté). */
  prochain: number | null;
  /** Attente avant le prochain pack (ms), jamais plus de 10 min même si l'horloge locale retarde. */
  attente: number | null;
};

/** réserve = min(5, packs gardés + minutes écoulées ÷ 10). */
export function calculerReserve(etat: EtatPacks, maintenant: number): Reserve {
  const depuis = Date.parse(etat.depuis);
  const ecoule = Math.max(0, maintenant - depuis);
  const gagnes = Math.floor(ecoule / INTERVALLE_MS);
  const reserve = Math.min(RESERVE_MAX, etat.reserve + gagnes);
  const prochain = reserve >= RESERVE_MAX ? null : depuis + (gagnes + 1) * INTERVALLE_MS;
  return { reserve, gagnes, prochain, attente: prochain === null ? null : Math.min(INTERVALLE_MS, prochain - maintenant) };
}

/**
 * État après l'ouverture d'un pack (à n'appeler que si la réserve compte au moins 1 pack).
 * Réserve pleine : le minuteur repart de maintenant. Sinon, l'avance du pack en cours est conservée.
 */
export function etatApresOuverture(etat: EtatPacks, maintenant: number): EtatPacks {
  const { reserve, gagnes } = calculerReserve(etat, maintenant);
  if (reserve < 1) throw new Error('Aucun pack à ouvrir');
  if (reserve >= RESERVE_MAX) return { reserve: RESERVE_MAX - 1, depuis: new Date(maintenant).toISOString() };
  return { reserve: reserve - 1, depuis: new Date(Date.parse(etat.depuis) + gagnes * INTERVALLE_MS).toISOString() };
}

/** Seulement les champs signés, dans un ordre fixe. */
export const recopierEtat = ({ reserve, depuis, racine, rang }: EtatPacks): EtatPacks =>
  racine === undefined || rang === undefined ? { reserve, depuis } : { reserve, depuis, racine, rang };

export function etatValide(v: unknown): v is EtatPacks {
  if (typeof v !== 'object' || v === null) return false;
  const e = v as Record<string, unknown>;
  return (
    Number.isInteger(e.reserve) &&
    (e.reserve as number) >= 0 &&
    (e.reserve as number) <= RESERVE_MAX &&
    typeof e.depuis === 'string' &&
    !Number.isNaN(Date.parse(e.depuis)) &&
    new Date(e.depuis).toISOString() === e.depuis &&
    ((e.racine === undefined && e.rang === undefined) ||
      (typeof e.racine === 'string' && /^[\w-]{43}$/.test(e.racine) && Number.isInteger(e.rang) && (e.rang as number) >= 0))
  );
}

/**
 * Rejoue un historique d'ouvertures (dates serveur) avec les règles de la réserve, en partant
 * d'une réserve pleine à la première ouverture. Renvoie l'état final, ou null si le rythme a été
 * dépassé à un moment (plus de 5 packs d'avance + 1 pack par 10 minutes).
 */
export function rejouerHistorique(dates: readonly string[]): EtatPacks | null | 'vide' {
  const instants = dates.map((d) => Date.parse(d));
  if (instants.some((t) => Number.isNaN(t))) return null;
  instants.sort((a, b) => a - b);
  let etat: EtatPacks | null = null;
  for (const t of instants) {
    etat ??= { reserve: RESERVE_MAX, depuis: new Date(t).toISOString() };
    if (calculerReserve(etat, t).reserve < 1) return null;
    etat = etatApresOuverture(etat, t);
  }
  return etat ?? 'vide';
}
