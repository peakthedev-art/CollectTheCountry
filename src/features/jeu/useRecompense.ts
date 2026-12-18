import { useState } from 'react';
import type { RareteMutation } from '@/entities/pays';
import { cartesTirees, type CarteTiree } from '@/entities/marche';
import { messageErreur } from '@/entities/joueur/api';
import { paysPossedes } from '@/entities/joueur/collection';
import { obtenirDonnees } from '@/entities/joueur/store';
import type { OuvertureSignee } from '@/shared/evenements';

type EtatRecompense = 'attente' | 'demande' | 'ouvert' | 'recu';
export type PackTire = { cartes: CarteTiree[]; mutation: RareteMutation | null };

/**
 * Récompense de fin de partie, réclamée d'un clic : `demander` appelle le serveur et enregistre
 * la réponse ; s'il y a un pack, ses cartes s'ouvrent ensuite (état « ouvert » jusqu'à `fermerPack`).
 */
export function useRecompense() {
  const [etat, setEtat] = useState<EtatRecompense>('attente');
  const [pack, setPack] = useState<PackTire | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  async function recuperer(demander: () => Promise<{ ouverture: OuvertureSignee | null; mutation: RareteMutation | null }>) {
    setErreur(null);
    setEtat('demande');
    const avant = paysPossedes(obtenirDonnees().ouvertures);
    try {
      const { ouverture, mutation } = await demander();
      if (ouverture) {
        setPack({ cartes: cartesTirees(ouverture.cartes, avant), mutation });
        setEtat('ouvert');
      } else {
        setEtat('recu');
      }
    } catch (e) {
      setEtat('attente');
      setErreur(messageErreur(e));
    }
  }

  return { etat, pack, erreur, recuperer, fermerPack: () => setEtat('recu') };
}
