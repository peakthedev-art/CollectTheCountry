/**
 * Route des trophées, partagée avec api/ (imports en .js) : un palier tous les 10 trophées jusqu'à 100,
 * tous les 50 jusqu'à 300, tous les 100 jusqu'à 1 000, puis tous les 250 jusqu'à 3 000.
 * Chaque palier paie une fois, dès que le record de trophées l'atteint : en perdre ensuite n'enlève rien.
 */
import { articleParId } from './catalogue.js';

export type PalierRoute = { seuil: number; pieces: number; pack: string | null };

/** Valeur croissante (prix du Marché, ou équivalent) : de 200 pièces au départ à un Pack Ultra au bout. */
export const PALIERS_ROUTE: readonly PalierRoute[] = (
  [
    [10, 200, null],
    [20, 0, 'pack-normal'],
    [30, 450, null],
    [40, 500, null],
    [50, 0, 'pack-rare'],
    [60, 850, null],
    [70, 900, null],
    [80, 1_000, null],
    [90, 1_200, null],
    [100, 0, 'super-pack'],
    [150, 1_800, null],
    [200, 0, 'pack-epic'],
    [250, 2_500, null],
    [300, 0, 'pack-continent'],
    [400, 3_800, null],
    [500, 0, 'mega-pack'],
    [600, 5_000, null],
    [700, 0, 'mega-pack-epic'],
    [800, 0, 'pack-legendaire'],
    [900, 9_000, null],
    [1000, 0, 'pack-mythique'],
    [1250, 3_000, 'super-pack-legendaire'],
    [1500, 18_000, null],
    [1750, 5_000, 'pack-mythique'],
    [2000, 0, 'super-pack-mythique'],
    [2250, 27_000, null],
    [2500, 0, 'double-pack-mythique'],
    [2750, 10_000, 'super-pack-mythique'],
    [3000, 15_000, 'pack-ultime'],
  ] as const
).map(([seuil, pieces, pack]) => ({ seuil, pieces, pack }));

export const FIN_ROUTE = PALIERS_ROUTE.at(-1)!.seuil;

const PAR_SEUIL = new Map(PALIERS_ROUTE.map((p) => [p.seuil, p]));
export const palierRoute = (seuil: unknown): PalierRoute | undefined =>
  typeof seuil === 'number' ? PAR_SEUIL.get(seuil) : undefined;

/** Paliers atteints par le record et pas encore récupérés, du plus petit au plus grand. */
export function paliersARecuperer(record: number, obtenus: readonly { seuil: number }[]): PalierRoute[] {
  const deja = new Set(obtenus.map((o) => o.seuil));
  return PALIERS_ROUTE.filter((p) => p.seuil <= record && !deja.has(p.seuil));
}

export function nomGainRoute({ pieces, pack }: PalierRoute): string {
  const gains = [
    pack && (articleParId(pack)?.nom ?? pack),
    pieces > 0 && `${pieces.toLocaleString('fr-FR')} pièces`,
  ].filter((g) => typeof g === 'string');
  return gains.join(' + ');
}

/** Bots rencontrés selon les trophées du moment (réglés dans features/jeu/adversaireClasse). */
export const LIGUES = [
  { depuis: 0, nom: 'Débutants', adversaires: 'Petits decks, bots maladroits, aucun objet.' },
  { depuis: 300, nom: 'Confirmés', adversaires: 'Decks de plus en plus solides, bots qui visent, se soignent puis calculent leur tour, 1 ou 2 objets de temps en temps.' },
  { depuis: 1000, nom: 'Experts', adversaires: 'Bons decks et cartes continent, bots qui prévoient votre riposte, 2 objets à chaque combat.' },
  { depuis: 2000, nom: 'Maîtres', adversaires: 'Les meilleurs decks, bots stratèges qui économisent et anticipent, 2 objets à chaque combat.' },
] as const;

export const ligueDe = (trophees: number): (typeof LIGUES)[number] => LIGUES.findLast((l) => trophees >= l.depuis) ?? LIGUES[0];
