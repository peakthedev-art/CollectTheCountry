import { useSyncExternalStore } from 'react';
import { PROBABILITES, type Probabilites } from '@/entities/pays';

/**
 * Panneau Dev. Les réglages restent en mémoire : recharger la page rend les valeurs normales.
 * Accès : libre avec `npm run dev` ; en ligne, par l'adresse « /?dev » et le code secret CODE_DEV, que le
 * serveur contrôle à chaque demande. Le code accepté est retenu sur cet appareil.
 */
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

const CLE_CODE = 'pays-collection-dev';

function lireCode(): string | null {
  try {
    return localStorage.getItem(CLE_CODE);
  } catch {
    return null; // stockage refusé : le code sera redemandé
  }
}
let code = lireCode();

/** Retient le code accepté par le serveur ; null referme le panneau sur cet appareil. */
export function retenirCodeDev(nouveau: string | null): void {
  code = nouveau;
  try {
    if (nouveau === null) localStorage.removeItem(CLE_CODE);
    else localStorage.setItem(CLE_CODE, nouveau);
  } catch {
    // Stockage refusé : le code vaut jusqu'au rechargement.
  }
  if (nouveau === null) reglages = NORMAUX;
  prevenir();
}


export function changerReglagesDev(maj: Partial<ReglagesDev>): void {
  reglages = { ...reglages, ...maj };
  prevenir();
}

export function retablirReglagesDev(): void {
  reglages = NORMAUX;
  prevenir();
}

/**
 * Ce qu'il faut joindre à une demande : le code et les réglages changés. undefined pour un joueur normal.
 * `extra` : option propre à la demande.
 */
export function jointDev(extra?: unknown): Record<string, unknown> | undefined {
  if (code === null && extra === undefined && reglages === NORMAUX) return undefined;
  return {
    ...(code === null ? {} : { code }),
    ...(reglages === NORMAUX ? {} : { probas: reglages.probas }),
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

/** Outils de développement ouverts sur cet appareil ? */
export function useAccesDev(): boolean {
  return useSyncExternalStore(abonner, () => import.meta.env.DEV || code !== null);
}

export function useReglagesDev(): ReglagesDev & { modifies: boolean } {
  const r = useSyncExternalStore(abonner, () => reglages);
  return { ...r, modifies: r !== NORMAUX };
}
