import { CartePays } from './CartePays';
import { SkinCartes } from './skinCartes';
import type { Pays } from './types';

/** Une carte habillée d'un skin, pour le choisir (Marché, paramètres). */
export function ApercuSkinCarte({ skin, pays }: { skin: string; pays: Pays }) {
  return (
    <SkinCartes value={skin}>
      <CartePays pays={pays} />
    </SkinCartes>
  );
}
