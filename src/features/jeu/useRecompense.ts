import { useEffect, useRef, useState } from 'react';
import type { RareteMutation } from '@/entities/pays';
import { cartesTirees, type CarteTiree } from '@/entities/marche';
import { messageErreur } from '@/entities/joueur/api';
import { paysPossedes } from '@/entities/joueur/collection';
import { obtenirDonnees } from '@/entities/joueur/store';
import type { OuvertureSignee } from '@/shared/evenements';

type EtatRecompense = 'aucune' | 'demande' | 'erreur' | 'pret' | 'ouvert' | 'recu';
export type PackTire = { cartes: CarteTiree[]; mutation: RareteMutation | null };
type Demande = () => Promise<{ ouverture: OuvertureSignee | null; mutation: RareteMutation | null }>;

/** Récompenses déjà demandées, par partie : jamais deux demandes pour la même (double effet, retour). */
const demandees = new Set<string>();

/**
 * Récompense de fin de partie, réclamée d'elle-même dès l'affichage (quitter l'écran ne la perd pas) :
 * `demande` appelle le serveur et enregistre la réponse. S'il y a un pack, il attend d'être ouvert
 * (« pret » → « ouvert » → « recu »). `cle` : la partie ; null : rien à réclamer.
 */
export function useRecompense(cle: string | null, demande: Demande) {
  const [etat, setEtat] = useState<EtatRecompense>(cle ? 'demande' : 'aucune');
  const [pack, setPack] = useState<PackTire | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [essai, setEssai] = useState(0);
  const demander = useRef(demande);

  useEffect(() => {
    if (!cle || demandees.has(cle)) return;
    demandees.add(cle);
    const avant = paysPossedes(obtenirDonnees().ouvertures);
    demander.current().then(
      ({ ouverture, mutation }) => {
        if (ouverture) {
          setPack({ cartes: cartesTirees(ouverture.cartes, avant), mutation });
          setEtat('pret');
        } else {
          setEtat('recu');
        }
      },
      (e: unknown) => {
        demandees.delete(cle);
        setErreur(messageErreur(e));
        setEtat('erreur');
      },
    );
  }, [cle, essai]);

  return {
    etat,
    pack,
    erreur,
    reessayer: () => {
      setErreur(null);
      setEtat('demande');
      setEssai((n) => n + 1);
    },
    ouvrirPack: () => setEtat('ouvert'),
    fermerPack: () => setEtat('recu'),
  };
}
