import { useCallback, useEffect, useRef, useState } from 'react';
import type { RareteMutation } from '@/entities/pays';
import { cartesTirees, type CarteTiree } from '@/entities/marche';
import { ErreurJeu, messageErreur } from '@/entities/joueur/api';
import { paysPossedes } from '@/entities/joueur/collection';
import { obtenirDonnees } from '@/entities/joueur/store';
import type { OuvertureSignee } from '@/shared/evenements';

type EtatRecompense = 'aucune' | 'demande' | 'coupure' | 'erreur' | 'refusee' | 'pret' | 'ouvert' | 'recu';
export type PackTire = { cartes: CarteTiree[]; mutation: RareteMutation | null };
type PackRecu = { ouverture: OuvertureSignee | null; mutation: RareteMutation | null };
/** `enPlus` : second pack, ouvert après le premier (talent de Séoul). */
type Demande = () => Promise<PackRecu & { enPlus?: PackRecu | null }>;

/** Refus définitifs du serveur : redemander donnerait la même réponse. */
const REFUS_DEFINITIFS = new Set(['deja', 'expiree', 'signature', 'verrouille']);

/** Refus passagers (connexion coupée, partie finie trop vite) : la demande repart d'elle-même. */
const PASSAGERS = new Set(['reseau', 'trop-tot']);
const NOUVEL_ESSAI = 5000;

/** Récompenses déjà demandées, par partie : jamais deux demandes pour la même (double effet, retour). */
const demandees = new Set<string>();

/**
 * Récompense de fin de partie, réclamée d'elle-même dès l'affichage (quitter l'écran ne la perd pas) :
 * `demande` appelle le serveur et enregistre la réponse. S'il y a un pack, il attend d'être ouvert
 * (« pret » → « ouvert », puis on quitte la partie) ; sans pack, « recu ». « coupure » : nouvel essai automatique ; « refusee » : rien ne sera gagné, inutile de réessayer. `cle` : la partie ; null : rien à réclamer.
 */
export function useRecompense(cle: string | null, demande: Demande) {
  const [etat, setEtat] = useState<EtatRecompense>(cle ? 'demande' : 'aucune');
  const [pack, setPack] = useState<PackTire | null>(null);
  const [packEnPlus, setPackEnPlus] = useState<PackTire | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [essai, setEssai] = useState(0);
  const demander = useRef(demande);

  useEffect(() => {
    if (!cle || demandees.has(cle)) return;
    demandees.add(cle);
    const avant = paysPossedes(obtenirDonnees().ouvertures);
    demander.current().then(
      ({ ouverture, mutation, enPlus }) => {
        if (ouverture) {
          setPack({ cartes: cartesTirees(ouverture, avant), mutation });
          if (enPlus?.ouverture) {
            setPackEnPlus({ cartes: cartesTirees(enPlus.ouverture, new Set([...avant, ...ouverture.cartes])), mutation: enPlus.mutation });
          }
          setEtat('pret');
        } else {
          setEtat('recu');
        }
      },
      (e: unknown) => {
        demandees.delete(cle);
        setErreur(messageErreur(e));
        const code = e instanceof ErreurJeu ? e.code : '';
        setEtat(REFUS_DEFINITIFS.has(code) ? 'refusee' : PASSAGERS.has(code) ? 'coupure' : 'erreur');
      },
    );
  }, [cle, essai]);

  const reessayer = useCallback(() => {
    setErreur(null);
    setEtat('demande');
    setEssai((n) => n + 1);
  }, []);
  useEffect(() => {
    if (etat !== 'coupure') return;
    const minuteur = window.setTimeout(reessayer, NOUVEL_ESSAI);
    window.addEventListener('online', reessayer);
    return () => {
      window.clearTimeout(minuteur);
      window.removeEventListener('online', reessayer);
    };
  }, [etat, reessayer]);

  return {
    etat,
    /** Pack pas encore reçu ou pas encore ouvert. */
    enAttente: etat === 'demande' || etat === 'coupure' || etat === 'pret',
    pack,
    packEnPlus,
    erreur,
    reessayer,
    ouvrirPack: () => setEtat('ouvert'),
  };
}
