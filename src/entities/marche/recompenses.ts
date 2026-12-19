/**
 * Récompense du jour, partagée entre le site et api/ (imports avec extension .js).
 * Une par jour (minuit, heure de Paris), tirée par le serveur : des pièces ou un pack ouvert aussitôt.
 */
import { articleParId } from './catalogue.js';

type LotRecompense =
  | { id: string; type: 'pieces'; pieces: number; chance: number }
  | { id: string; type: 'pack'; article: string; chance: number };

/** Chances en pour mille (total 1000). */
export const LOTS_RECOMPENSE: readonly LotRecompense[] = [
  { id: 'pieces-200', type: 'pieces', pieces: 200, chance: 300 },
  { id: 'pieces-400', type: 'pieces', pieces: 400, chance: 200 },
  { id: 'pieces-750', type: 'pieces', pieces: 750, chance: 100 },
  { id: 'pieces-1500', type: 'pieces', pieces: 1500, chance: 40 },
  { id: 'pack', type: 'pack', article: 'pack-normal', chance: 150 },
  { id: 'super-pack', type: 'pack', article: 'super-pack', chance: 60 },
  { id: 'pack-rare', type: 'pack', article: 'pack-rare', chance: 80 },
  { id: 'pack-epic', type: 'pack', article: 'pack-epic', chance: 40 },
  { id: 'pack-continent', type: 'pack', article: 'pack-continent', chance: 10 },
  { id: 'pack-legendaire', type: 'pack', article: 'pack-legendaire', chance: 15 },
  { id: 'pack-mythique', type: 'pack', article: 'pack-mythique', chance: 5 },
];

/** Lots de pièces d'avant leur revalorisation : plus tirés, encore reconnus dans l'historique. */
const LOTS_ANCIENS: readonly LotRecompense[] = [100, 250, 500, 1000].map((pieces) => ({
  id: `pieces-${pieces}`,
  type: 'pieces',
  pieces,
  chance: 0,
}));

export function lotParId(id: string): LotRecompense | undefined {
  return LOTS_RECOMPENSE.find((l) => l.id === id) ?? LOTS_ANCIENS.find((l) => l.id === id);
}

export function nomLot(lot: LotRecompense): string {
  return lot.type === 'pieces' ? `${lot.pieces} pièces` : (articleParId(lot.article)?.nom ?? lot.article);
}

const FORMAT_JOUR = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Paris',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Jour de Paris d'un instant, au format AAAA-MM-JJ. */
export function jourDe(instant: number): string {
  return FORMAT_JOUR.format(instant);
}

/**
 * Millisecondes avant le prochain minuit à Paris (prochaine récompense).
 * Cherche l'instant où le jour de Paris change : juste, y compris les jours de changement d'heure (23 h ou 25 h).
 */
export function avantMinuit(instant: number): number {
  const aujourdHui = jourDe(instant);
  let bas = instant;
  let haut = instant + 26 * 3600 * 1000;
  while (haut - bas > 1000) {
    const milieu = Math.floor((bas + haut) / 2);
    if (jourDe(milieu) === aujourdHui) bas = milieu;
    else haut = milieu;
  }
  return Math.max(0, haut - instant);
}
