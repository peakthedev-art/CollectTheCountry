import { useSyncExternalStore } from 'react';
import { PROBABILITES, type Probabilites } from '@/entities/pays';

/**
 * Réglages du panneau Dev, gardés en mémoire seulement : recharger la page rend les valeurs normales.
 * Absent du site en ligne : tout ce qui s'en sert est derrière `import.meta.env.DEV`.
 */
export type ReglagesDev = {
  probas: Probabilites;
  /** Poids des lots du coffre du jour ; null : ceux du jeu. */
  coffre: Record<string, number> | null;
};

const NORMAUX: ReglagesDev = { probas: PROBABILITES, coffre: null };
let reglages = NORMAUX;
const ecouteurs = new Set<() => void>();

export function changerReglagesDev(maj: Partial<ReglagesDev>): void {
  reglages = { ...reglages, ...maj };
  for (const e of ecouteurs) e();
}

export function retablirReglagesDev(): void {
  reglages = NORMAUX;
  for (const e of ecouteurs) e();
}

/** Réglages à joindre aux demandes ; undefined si rien n'a été changé. */
export const reglagesDev = (): { probas: Probabilites; coffre?: Record<string, number> } | undefined =>
  reglages === NORMAUX ? undefined : { probas: reglages.probas, ...(reglages.coffre ? { coffre: reglages.coffre } : {}) };

export function useReglagesDev(): ReglagesDev & { modifies: boolean } {
  const r = useSyncExternalStore(
    (e) => {
      ecouteurs.add(e);
      return () => ecouteurs.delete(e);
    },
    () => reglages,
  );
  return { ...r, modifies: r !== NORMAUX };
}
