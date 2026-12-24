/**
 * Campagne solo : 50 niveaux en 5 mondes, à finir dans l'ordre. Partagé avec api/ (imports en .js) :
 * le serveur ne fait confiance qu'à ce fichier pour les récompenses.
 * Étoiles : 3 sans carte détruite à la fin, 2 avec une seule, 1 sinon. Plus d'étoiles, plus de pièces ;
 * chaque étoile n'est payée qu'une fois : rejouer un niveau ne rapporte que les étoiles qui manquaient
 * (même résultat ou moins bien : rien). Le pack éventuel n'est donné qu'à la première victoire.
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
export const PACKS_NIVEAU: Readonly<Record<number, string>> = {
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

export const ETOILES_MAX = 3;

/** Part de la récompense complète selon les étoiles : 1 ★ = base, 2 ★ = +25 %, 3 ★ = +50 %. */
const MULTIPLICATEUR_ETOILES = [0, 1, 1.25, 1.5] as const;

/** +20 % depuis la 1.4.1 ; l'ancien tarif reste reconnu dans l'historique. */
const TARIF = 1.2;
export const TARIF_AVANT = 1;

/**
 * Pièces cumulées d'un niveau quand on y atteint `etoiles` étoiles. Base à 1 ★ : 140 pièces au niveau 1,
 * 1 020 au niveau 50, +50 % pour un boss ; 3 ★ au niveau 1 : 210 pièces, au boss final : 2 295.
 */
export function piecesNiveau(n: number, etoiles: number, tarif = TARIF): number {
  const base = tarif * (100 + 15 * n) * (estBoss(n) ? 1.5 : 1);
  return Math.round((base * (MULTIPLICATEUR_ETOILES[etoiles] ?? 0)) / 5) * 5;
}

type RecompenseNiveau = { pieces: number; pack: string | null };

/**
 * Ce que rapporte une victoire à `etoiles` étoiles quand le record du niveau est `record`
 * (0 : première victoire) : seulement les étoiles nouvelles, et le pack la première fois.
 */
export function recompenseNiveau(n: number, etoiles: number, record = 0, tarif = TARIF): RecompenseNiveau {
  return {
    pieces: Math.max(0, piecesNiveau(n, etoiles, tarif) - piecesNiveau(n, record, tarif)),
    pack: record === 0 ? (PACKS_NIVEAU[n] ?? null) : null,
  };
}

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
