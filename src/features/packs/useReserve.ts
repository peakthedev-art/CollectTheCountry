import { useEffect, useState } from 'react';
import type { EtatPacksSigne } from '@/shared/packs';
import { calculerReserve, type Reserve } from '@/shared/packs';
import { maintenantServeur } from '@/entities/joueur/horloge';

/** Réserve affichée, recalculée chaque seconde à partir de l'état signé. */
export function useReserve(packs: EtatPacksSigne | null): (Reserve & { maintenant: number }) | null {
  const [maintenant, setMaintenant] = useState(maintenantServeur);
  useEffect(() => {
    const minuteur = window.setInterval(() => {
      setMaintenant(maintenantServeur());
    }, 1000);
    return () => {
      window.clearInterval(minuteur);
    };
  }, []);
  if (!packs) return null;
  return { ...calculerReserve(packs, maintenant), maintenant };
}
