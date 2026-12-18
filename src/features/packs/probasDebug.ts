import { useSyncExternalStore } from 'react';
import { PROBABILITES_INITIALES, type Probabilites } from '@/entities/pays';

/**
 * Probabilités de débogage, gardées en mémoire seulement : un rechargement de la page
 * rend les valeurs initiales. Elles survivent à un changement de page dans le site.
 */
let probas: Probabilites = PROBABILITES_INITIALES;
const ecouteurs = new Set<() => void>();

export function definirProbasDebug(p: Probabilites): void {
  probas = p;
  for (const e of ecouteurs) e();
}

export function reinitialiserProbasDebug(): void {
  definirProbasDebug(PROBABILITES_INITIALES);
}

/** Probabilités à envoyer au serveur : seulement si elles ont été modifiées. */
export function probasDebug(): Probabilites | undefined {
  return probas === PROBABILITES_INITIALES ? undefined : probas;
}

export function useProbasDebug(): Probabilites {
  return useSyncExternalStore(
    (e) => {
      ecouteurs.add(e);
      return () => ecouteurs.delete(e);
    },
    () => probas,
  );
}
