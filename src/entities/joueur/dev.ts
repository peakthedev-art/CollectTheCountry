import { useSyncExternalStore } from 'react';
import { PROBABILITES, type Probabilites } from '@/entities/pays';

/** Réglages du panneau Dev, gardés en mémoire seulement : recharger la page rend les valeurs normales. */
export type ReglagesDev = {
  probas: Probabilites;
  /** Poids des lots du coffre du jour ; null : ceux du jeu. */
  coffre: Record<string, number> | null;
};

const NORMAUX: ReglagesDev = { probas: PROBABILITES, coffre: null };
let reglages = NORMAUX;
const ecouteurs = new Set<() => void>();
const prevenir = () => {
  for (const e of ecouteurs) e();
};

export function changerReglagesDev(maj: Partial<ReglagesDev>): void {
  reglages = { ...reglages, ...maj };
  prevenir();
}

export function retablirReglagesDev(): void {
  reglages = NORMAUX;
  prevenir();
}

/** Ce qu'il faut joindre à une demande : réglages changés et `extra`, option propre à elle. undefined : rien. */
export function jointDev(extra?: unknown): Record<string, unknown> | undefined {
  if (extra === undefined && reglages === NORMAUX) return undefined;
  return {
    probas: reglages.probas,
    ...(reglages.coffre ? { coffre: reglages.coffre } : {}),
    ...(extra as object | undefined),
  };
}

function abonner(e: () => void): () => void {
  ecouteurs.add(e);
  return () => {
    ecouteurs.delete(e);
  };
}

export function useReglagesDev(): ReglagesDev & { modifies: boolean } {
  const r = useSyncExternalStore(abonner, () => reglages);
  return { ...r, modifies: r !== NORMAUX };
}
