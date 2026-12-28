import { useEffect, useRef } from 'react';
import type { IdUtilisable } from '@/entities/pays';
import { obtenirDonnees } from '@/entities/joueur/store';
import {
  sonAttaque,
  sonDeplacement,
  sonDestruction,
  sonFinPartie,
  sonObjet,
  sonPose,
  sonRenfort,
  sonRevit,
  sonSoin,
  sonTour,
  type SonObjet,
} from '@/shared/sons';
import type { Partie } from './moteur';

const SONS_OBJETS: Record<IdUtilisable, SonObjet> = {
  O1: 'bouclier',
  O2: 'tank',
  O3: 'missile',
  O4: 'rafales',
  O5: 'onu',
  O6: 'appel',
  O7: 'echange',
  O8: 'gaz',
  O9: 'medecins',
  O10: 'inoffensif',
  O11: 'bloqueur',
  O12: 'usine',
  O13: 'usine',
  O14: 'soigneurs',
  O15: 'soigneurs',
  O16: 'comeback',
  O17: 'piege',
  O18: 'lacrymogene',
  S1: 'reveillon',
  S2: 'nerd',
  S3: 'nouvelan',
  S4: 'banque',
};

/** Moment où une carte détruite se brise dans l'animation `detruite` (Partie.module.css), en secondes. */
const BRISURE = 0.75;

/** Son de la dernière action, calé sur l'animation des cartes. */
function sonDuCoup(partie: Partie): void {
  const coup = partie.dernierCoup;
  if (!coup) return;
  const effets = coup.effets ?? [];
  switch (coup.type) {
    case 'pose':
      sonPose();
      if (effets.some((e) => e.anim === 'soin')) sonRenfort();
      break;
    case 'attaque':
      sonAttaque(coup.valeur);
      break;
    case 'soin':
      sonSoin();
      break;
    case 'revivre':
      sonRevit();
      break;
    case 'deplacement':
      sonDeplacement();
      break;
    case 'objet': {
      // L'objet qui vient de servir est le dernier de la défausse de son camp.
      const objet = partie.cotes[coup.camp].objetsMorts.at(-1);
      if (objet) sonObjet(SONS_OBJETS[objet]);
      break;
    }
  }
  if (coup.type === 'tour') {
    if (effets.some((e) => e.anim === 'soin')) sonRenfort();
    if (effets.some((e) => e.anim === 'touche' && e.valeur > 0)) sonAttaque(20);
  }
  if (coup.detruite || effets.some((e) => e.detruite)) sonDestruction(BRISURE);
}

/** Sons d'un combat : chaque action, chaque changement de tour et la fin de la partie, une seule fois chacun. */
export function useSonsCombat(partie: Partie): void {
  const coupJoue = useRef(partie.dernierCoup?.id ?? 0);
  const tourJoue = useRef(partie.phase === 'jeu' ? partie.numeroTour : null);
  const finJouee = useRef(partie.vainqueur !== null);
  useEffect(() => {
    const coup = partie.dernierCoup?.id ?? 0;
    const nouveauCoup = coup !== coupJoue.current;
    const nouveauTour = partie.phase === 'jeu' && partie.numeroTour !== tourJoue.current;
    const vientDeFinir = partie.vainqueur !== null && !finJouee.current;
    // Retenus même sons coupés : les réactiver ne rejoue pas l'action passée.
    coupJoue.current = coup;
    if (nouveauTour) tourJoue.current = partie.numeroTour;
    finJouee.current = partie.vainqueur !== null;
    if (!obtenirDonnees().sons) return;
    if (nouveauCoup) sonDuCoup(partie);
    if (vientDeFinir) sonFinPartie(partie.vainqueur === 'joueur', nouveauCoup ? BRISURE : 0);
    else if (nouveauTour) sonTour(partie.tour === 'joueur');
  }, [partie]);
}
