import { useEffect, useState } from 'react';
import { maintenantServeur } from './horloge';

/** Heure du serveur, rafraîchie chaque seconde (comptes à rebours). */
export function useMaintenant(): number {
  const [maintenant, setMaintenant] = useState(maintenantServeur);
  useEffect(() => {
    const minuteur = window.setInterval(() => setMaintenant(maintenantServeur()), 1000);
    return () => {
      window.clearInterval(minuteur);
    };
  }, []);
  return maintenant;
}
