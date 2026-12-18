/**
 * Campagne solo : 50 niveaux en 5 mondes, à finir dans l'ordre. Partagé avec api/ (imports en .js) :
 * le serveur ne fait confiance qu'à ce fichier pour les récompenses.
 * La récompense d'un niveau n'est donnée qu'à sa première victoire ; on peut le rejouer ensuite
 * pour gagner plus d'étoiles (3 sans carte détruite à la fin, 2 avec une seule, 1 sinon).
 */
export const NIVEAUX_CAMPAGNE = 50;
export const NIVEAUX_PAR_MONDE = 10;

export type Monde = { numero: number; nom: string; continents: readonly string[] };

/** Chaque monde oppose surtout des pays de ses continents. */
export const MONDES: readonly Monde[] = [
  { numero: 1, nom: 'Afrique', continents: ['afrique'] },
  { numero: 2, nom: 'Amériques', continents: ['amerique-nord', 'amerique-sud'] },
  { numero: 3, nom: 'Asie', continents: ['asie'] },
  { numero: 4, nom: 'Océanie', continents: ['oceanie'] },
  { numero: 5, nom: 'Europe', continents: ['europe'] },
];

export const mondeDe = (niveau: number): Monde => MONDES[Math.ceil(niveau / NIVEAUX_PAR_MONDE) - 1]!;

/** Le dernier niveau de chaque monde est un boss. */
export const estBoss = (niveau: number): boolean => niveau % NIVEAUX_PAR_MONDE === 0;

export const niveauValide = (n: unknown): n is number =>
  Number.isInteger(n) && (n as number) >= 1 && (n as number) <= NIVEAUX_CAMPAGNE;

/** Pack offert en plus des pièces, tous les 5 niveaux, de plus en plus beau (les boss donnent les meilleurs). */
const PACKS_NIVEAU: Readonly<Record<number, string>> = {
  5: 'pack-normal',
  10: 'super-pack',
  15: 'super-pack',
  20: 'super-pack-rare',
  25: 'super-pack',
  30: 'super-pack-epic',
  35: 'mega-pack',
  40: 'super-pack-legendaire',
  45: 'mega-pack',
  50: 'super-pack-mythique',
};

export type RecompenseNiveau = { pieces: number; pack: string | null };

/** Récompense de la première victoire au niveau `n` : 115 pièces au niveau 1, 850 au niveau 50, +50 % pour un boss. */
export function recompenseNiveau(n: number): RecompenseNiveau {
  const base = 100 + 15 * n;
  const pieces = Math.round((estBoss(n) ? base * 1.5 : base) / 5) * 5;
  return { pieces, pack: PACKS_NIVEAU[n] ?? null };
}

export const ETOILES_MAX = 3;

/** Étoiles d'une victoire selon les cartes détruites à la fin (une carte revenue en jeu compte comme vivante). */
export const etoilesDe = (cartesDetruites: number): number => (cartesDetruites <= 0 ? 3 : cartesDetruites === 1 ? 2 : 1);

export const etoilesValides = (e: unknown): e is number => Number.isInteger(e) && (e as number) >= 1 && (e as number) <= ETOILES_MAX;

/** Meilleur nombre d'étoiles de chaque niveau réussi (1 pour un niveau réussi avant les étoiles). */
export function etoilesParNiveau(niveaux: readonly { niveau: number; etoiles?: number }[]): Map<number, number> {
  const meilleures = new Map<number, number>();
  for (const n of niveaux) meilleures.set(n.niveau, Math.max(meilleures.get(n.niveau) ?? 0, n.etoiles ?? 1));
  return meilleures;
}

export const totalEtoiles = (niveaux: readonly { niveau: number; etoiles?: number }[]): number =>
  [...etoilesParNiveau(niveaux).values()].reduce((s, e) => s + e, 0);

/** Niveaux finis (dédupliqués) et prochain niveau à jouer (null quand tout est fini). */
export function progressionCampagne(niveaux: readonly { niveau: number }[]): { finis: Set<number>; prochain: number | null } {
  const finis = new Set(niveaux.map((n) => n.niveau));
  let prochain: number | null = 1;
  while (prochain !== null && finis.has(prochain)) prochain = prochain < NIVEAUX_CAMPAGNE ? prochain + 1 : null;
  return { finis, prochain };
}
