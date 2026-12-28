/**
 * Bot : un coup à la fois, pour que le joueur voie chaque action.
 * Débutant, il suit quelques réflexes simples (ce fichier) et se trompe souvent. Plus le joueur a de trophées,
 * ou avance dans la campagne, plus il calcule : voir `recherche.ts`.
 */
import { CARTES_A_TALENT, CARTES_OBJET, ETOILES_ULTIME_MAX, COUT_OBJET, PAYS, type EtoilesObjets, type IdObjet, type IdUtilisable, type Pays } from '@/entities/pays';
import type { ActionBot } from './actionsBot';
import { chercherAction, type NiveauCalcul } from './recherche';
import { CARTES_DEBUT } from '@/entities/marche/trophees';
import {
  CARTES_A_CHOISIR,
  ciblesPossibles,
  COUT_ATTAQUE,
  COUT_DEPLACEMENT,
  COUT_REVIVRE,
  COUT_SOIN,
  DEFENSEURS_MAX,
  degatsMin,
  forceObjet,
  gainDuTour,
  obstacleObjet,
  peutAttaquer,
  peutDeplacer,
  peutPoser,
  peutRevivre,
  peutSoigner,
  sansBonus,
  surPlateau,
  type CarteEnJeu,
  type CiblesObjet,
  type Partie,
  type Role,
} from './moteur';

/** Ce que le bot sait faire : la campagne commence avec un bot maladroit et finit avec le bot complet. */
export type Strategie = {
  /** Chance, à chaque action, de jouer un coup au hasard plutôt que le meilleur. */
  hasard: number;
  /** Chance, à chaque action, de finir son tour trop tôt. */
  paresse: number;
  /** Vise les cartes qu'il peut détruire à coup sûr (sinon une cible au hasard). */
  vise: boolean;
  /** Soigne ses cartes en danger. */
  soigne: boolean;
  /** Fait revivre ses bonnes cartes détruites. */
  revit: boolean;
  /** Tours d'avance pendant lesquels il garde ses éclairs pour une grosse carte (0 : jamais ; 2 : souvent trop prudent). */
  economise: 0 | 1 | 2;
  /** Profondeur de réflexion (0 : seulement les réflexes ci-dessus ; 4 : le plus fort). */
  calcul: 0 | NiveauCalcul;
};

/** Partie d'entraînement (tuto) : un bot qui ne vise pas, ne soigne pas et finit souvent son tour trop tôt. */
export const STRATEGIE_ENTRAINEMENT: Strategie = {
  hasard: 0.5,
  paresse: 0.6,
  vise: false,
  soigne: false,
  revit: false,
  economise: 0,
  calcul: 0,
};

/** Deck du bot d'entraînement : les pays les plus faibles du jeu (des Communs à 1 ⚡). */
export function deckEntrainement(): Pays[] {
  return [...PAYS].sort((a, b) => a.pouvoir + a.defense - (b.pouvoir + b.defense)).slice(0, CARTES_DEBUT);
}

/** Deck prêté au joueur pour l'entraînement, qu'il ait ces cartes ou non : France, Égypte, Croatie, Kenya, Madagascar (25 ⚡). */
export const DECK_ENTRAINEMENT: readonly string[] = ['152', '013', '147', '023', '027'];

/** Objets prêtés au joueur pour l'entraînement : un pour ses cartes, un contre celles du bot. */
export const OBJETS_ENTRAINEMENT: readonly IdObjet[] = ['O1', 'O3'];

/** Leurs étoiles : assez pour que leur effet se voie bien. */
export const ETOILES_ENTRAINEMENT: EtoilesObjets = { O1: 4, O3: 4 };

export const STRATEGIE_COMPLETE: Strategie = {
  hasard: 0,
  paresse: 0,
  vise: true,
  soigne: true,
  revit: true,
  economise: 1,
  calcul: 3,
};

const valeur = (c: CarteEnJeu) => c.pouvoir + c.defenseMax;

/** Objets du bot, au hasard parmi `reserve` (aucun pour un bot trop maladroit pour viser). */
export function objetsBot(nombre: number, strategie: Strategie, alea: () => number = Math.random, reserve = CARTES_OBJET.map((o) => o.id) as readonly IdObjet[]): IdObjet[] {
  if (!strategie.vise) return [];
  const restants = [...reserve];
  return Array.from({ length: Math.min(nombre, restants.length) }, () => restants.splice(Math.floor(alea() * restants.length), 1)[0]!);
}

/** Le même nombre d'étoiles à tous les objets du bot ; ses Ultimes en ont 2 de moins (de 0 à 3). */
export const etoilesBot = (n: number): EtoilesObjets =>
  Object.fromEntries([...CARTES_OBJET.map((o) => [o.id, n]), ...CARTES_A_TALENT.map((id) => [id, Math.max(0, Math.min(ETOILES_ULTIME_MAX, n - 2))])]);

/** Premier objet qui vaut le coup maintenant, avec ses cibles (null : le bot les garde). */
function objetUtile(partie: Partie): ActionBot | null {
  const cote = partie.cotes.bot;
  const adverse = partie.cotes.joueur;
  const force = (c: CarteEnJeu) => c.pouvoir + c.defense;
  const total = (l: CarteEnJeu[]) => l.reduce((s, c) => s + valeur(c), 0);
  const pouvoirTotal = (l: CarteEnJeu[]) => l.reduce((s, c) => s + c.pouvoir, 0);

  const ciblesPour = (objet: IdUtilisable): CiblesObjet | null => {
    switch (objet) {
      case 'O1': {
        const c = meilleure(cote.defenseurs, (x) => x.defense);
        return c && adverse.attaquants.length > 0 ? { carte: c.uid } : null;
      }
      case 'O2': {
        // Seulement s'il reste de quoi attaquer dans la foulée.
        const c = meilleure(cote.attaquants.filter((x) => x.pouvoir > 0), (x) => x.defense);
        return c && cote.eclairs >= COUT_OBJET + COUT_ATTAQUE ? { carte: c.uid } : null;
      }
      case 'O3': {
        const c = meilleure(surPlateau(adverse).filter((x) => x.defense <= forceObjet(cote, 'O3')), valeur);
        return c && valeur(c) >= 100 ? { carte: c.uid } : null;
      }
      case 'O4': {
        const visees = surPlateau(adverse);
        return visees.length >= 2 || visees.some((x) => x.defense <= forceObjet(cote, 'O4')) ? {} : null;
      }
      case 'O5': {
        const c = meilleure(surPlateau(cote).filter((x) => x.defenseMax - x.defense >= 40), (x) => x.defenseMax - x.defense);
        const autre = c && meilleure(surPlateau(cote).filter((x) => x.uid !== c.uid && x.defense > c.defenseMax - c.defense), (x) => x.defense);
        return c && autre ? { carte: c.uid, autre: autre.uid } : null;
      }
      case 'O6':
        return total(cote.cimetiere) > total(cote.main) + 100 ? {} : null;
      case 'O7': {
        const mienne = meilleure(surPlateau(cote), (x) => -force(x));
        const prise = (x: CarteEnJeu) => sansBonus(x).pouvoir + sansBonus(x).defense;
        const sienne = meilleure(surPlateau(adverse), prise);
        return mienne && sienne && prise(sienne) >= force(mienne) + 100 ? { carte: mienne.uid, autre: sienne.uid } : null;
      }
      case 'O8':
        return pouvoirTotal(adverse.attaquants) >= pouvoirTotal(adverse.defenseurs) + 60 ? {} : null;
      case 'O9': {
        const c = meilleure(cote.cimetiere, valeur);
        return c && valeur(c) >= 160 ? { carte: c.uid, role: cote.defenseurs.length < DEFENSEURS_MAX && c.defenseMax > c.pouvoir ? 'defenseur' : 'attaquant' } : null;
      }
      case 'O10': {
        const c = meilleure(adverse.attaquants.filter((x) => x.inoffensive === 0), (x) => x.pouvoir);
        return c && c.pouvoir >= 60 ? { carte: c.uid } : null;
      }
      case 'O11': {
        const c = meilleure(surPlateau(adverse).filter((x) => x.bloquee === 0 && x.defenseMax - x.defense >= 40), (x) => x.defenseMax);
        return c ? { carte: c.uid } : null;
      }
      case 'O12':
        return partie.numeroTour < 14 ? {} : null;
      case 'O13':
        return surPlateau(cote).length >= 2 ? {} : null;
      case 'O14':
        return surPlateau(cote).reduce((s, x) => s + x.defenseMax - x.defense, 0) >= 60 ? {} : null;
      case 'O15':
        return cote.main.reduce((s, x) => s + x.defenseMax - x.defense, 0) >= 40 ? {} : null;
      case 'O16': {
        // Une bonne carte presque détruite, s'il reste de quoi en garder une autre sur le plateau.
        const c = meilleure(cote.attaquants.filter((x) => x.bloquee === 0 && x.defense < x.defenseMax * 0.35 && x.defenseMax >= 60), valeur);
        return c && surPlateau(cote).length >= 2 ? { carte: c.uid } : null;
      }
      case 'O17': {
        const c = meilleure(cote.defenseurs.length > 0 ? cote.defenseurs : cote.attaquants, valeur);
        return c && adverse.attaquants.length > 0 ? { carte: c.uid } : null;
      }
      case 'O18': {
        const c = meilleure(surPlateau(adverse).filter((x) => x.gaz === 0), (x) => x.defense);
        return c && c.defense >= 40 ? { carte: c.uid } : null;
      }
      // Les cartes spéciales sont réservées au joueur.
      default:
        return null;
    }
  };
  for (const objet of cote.objets) {
    if (obstacleObjet(partie, 'bot', objet) !== null) continue;
    const cibles = ciblesPour(objet);
    if (cibles && (CARTES_A_CHOISIR[objet] === 0 || cibles.carte)) return { type: 'objet', objet, cibles };
  }
  return null;
}

/** Un coup permis au hasard (poser, attaquer, soigner), ou la fin du tour s'il n'y en a aucun. */
function coupAuHasard(partie: Partie, alea: () => number): ActionBot {
  const cote = partie.cotes.bot;
  const coups: ActionBot[] = [];
  for (const c of cote.main) {
    for (const role of ['attaquant', 'defenseur'] as const) {
      if (peutPoser(partie, 'bot', c.uid, role)) coups.push({ type: 'poser', uid: c.uid, role });
    }
  }
  for (const a of cote.attaquants) {
    for (const c of ciblesPossibles(partie, 'bot')) {
      if (peutAttaquer(partie, 'bot', a.uid, c.uid)) coups.push({ type: 'attaquer', attaquant: a.uid, cible: c.uid });
    }
  }
  for (const c of surPlateau(cote)) if (peutSoigner(partie, 'bot', c.uid)) coups.push({ type: 'soigner', uid: c.uid });
  return coups[Math.floor(alea() * coups.length)] ?? { type: 'fin' };
}
const meilleure = <T,>(l: T[], note: (c: T) => number): T | undefined => [...l].sort((a, b) => note(b) - note(a))[0];

export function prochaineAction(
  partie: Partie,
  strategie: Strategie = STRATEGIE_COMPLETE,
  alea: () => number = Math.random,
): ActionBot {
  const cote = partie.cotes.bot;
  // Bot maladroit : il s'arrête parfois trop tôt, ou joue n'importe quoi.
  if (strategie.paresse > 0 && surPlateau(cote).length > 0 && alea() < strategie.paresse) {
    return { type: 'fin' };
  }
  if (strategie.hasard > 0 && alea() < strategie.hasard) return coupAuHasard(partie, alea);
  const { calcul } = strategie;
  if (calcul !== 0) return chercherAction(partie, calcul);

  const adverse = partie.cotes.joueur;
  const abordables = (role: Role) => cote.main.filter((c) => peutPoser(partie, 'bot', c.uid, role));
  const menaceMax = Math.max(0, ...adverse.attaquants.map((c) => c.pouvoir));

  // 1. Plus rien sur le plateau : revenir dans la partie.
  if (surPlateau(cote).length === 0 && abordables('attaquant').length === 0) {
    const mort = meilleure(cote.cimetiere.filter((c) => peutRevivre(partie, 'bot', c.uid)), valeur);
    if (mort) return { type: 'revivre', uid: mort.uid };
  }

  // 2. Toujours au moins un attaquant (une carte continent, prise par échange, n'attaque pas).
  const frappeurs = cote.attaquants.filter((c) => c.pouvoir > 0 && c.inoffensive === 0);
  if (frappeurs.length === 0) {
    const carte = meilleure(abordables('attaquant'), (c) => c.pouvoir);
    if (carte) return { type: 'poser', uid: carte.uid, role: 'attaquant' };
    // Rien à poser : un défenseur passe à l'attaque, s'il reste de quoi frapper.
    const defenseur = meilleure(cote.defenseurs.filter((c) => c.pouvoir > 0 && c.inoffensive === 0 && peutDeplacer(partie, 'bot', c.uid)), (c) => c.pouvoir);
    if (strategie.vise && defenseur && cote.eclairs >= COUT_DEPLACEMENT + COUT_ATTAQUE) return { type: 'deplacer', uid: defenseur.uid };
  }

  // Un objet, s'il change vraiment la partie.
  const objet = strategie.vise ? objetUtile(partie) : null;
  if (objet) return objet;

  // 3. Soigner une bonne carte que la prochaine attaque adverse peut détruire.
  const enDanger = meilleure(
    surPlateau(cote).filter(
      (c) => menaceMax > 0 && c.defense <= menaceMax && c.defenseMax >= 60 && peutSoigner(partie, 'bot', c.uid),
    ),
    valeur,
  );
  if (strategie.soigne && enDanger && cote.eclairs >= COUT_SOIN + COUT_ATTAQUE) return { type: 'soigner', uid: enDanger.uid };

  // 4. Un défenseur si l'adversaire a des attaquants.
  if (cote.defenseurs.length < DEFENSEURS_MAX && adverse.attaquants.length > 0) {
    const carte = meilleure(
      abordables('defenseur').filter((c) => cote.eclairs - c.cout >= COUT_ATTAQUE || cote.attaquants.length === 0),
      (c) => c.defenseMax,
    );
    if (carte) return { type: 'poser', uid: carte.uid, role: 'defenseur' };
    // Aucun défenseur : l'attaquant le plus solide recule (il en reste toujours un pour attaquer).
    const solide = meilleure(cote.attaquants.filter((c) => (c.pouvoir === 0 || frappeurs.length >= 2) && peutDeplacer(partie, 'bot', c.uid)), (c) => c.defense - c.pouvoir);
    if (strategie.vise && solide && cote.defenseurs.length === 0 && cote.attaquants.length >= 2) return { type: 'deplacer', uid: solide.uid };
  }

  // 5. Économiser pour une grosse carte (6 ⚡ et plus) bientôt posable, sauf destruction assurée ou attaque qui ne la retarde pas.
  const prochainGain = gainDuTour(cote.tours + 1);
  const grosse = strategie.economise
    ? meilleure(
        cote.main.filter((c) => c.cout >= 6 && c.cout > cote.eclairs && c.cout <= cote.eclairs + prochainGain * strategie.economise),
        valeur,
      )
    : undefined;

  // 6. Attaquer : de préférence une cible détruite à coup sûr.
  const cibles = ciblesPossibles(partie, 'bot');
  const choix: { attaquant: CarteEnJeu; cible: CarteEnJeu; note: number }[] = [];
  for (const a of frappeurs) {
    for (const c of cibles) {
      if (!peutAttaquer(partie, 'bot', a.uid, c.uid)) continue;
      const sur = degatsMin(a.pouvoir) >= c.defense;
      const moyen = (degatsMin(a.pouvoir) + a.pouvoir) / 2;
      const note = !strategie.vise ? 1 + alea() : sur ? 1000 + valeur(c) : (moyen / c.defense) * 100;
      choix.push({ attaquant: a, cible: c, note });
    }
  }
  const coup = meilleure(choix, (x) => x.note);
  const attendu = strategie.economise === 1 ? prochainGain : 0;
  if (coup && coup.note > 0 && (!grosse || coup.note >= 1000 || cote.eclairs - COUT_ATTAQUE + attendu >= grosse.cout)) {
    return { type: 'attaquer', attaquant: coup.attaquant.uid, cible: coup.cible.uid };
  }
  if (grosse) return { type: 'fin' };

  // 7. Faire revivre une bonne carte, poser le reste.
  if (strategie.revit && cote.eclairs >= COUT_REVIVRE) {
    const mort = meilleure(cote.cimetiere.filter((c) => !c.revivee), valeur);
    if (mort && valeur(mort) >= 160) return { type: 'revivre', uid: mort.uid };
  }
  const carte = meilleure(abordables('attaquant'), (c) => c.pouvoir);
  if (carte) return { type: 'poser', uid: carte.uid, role: 'attaquant' };
  return { type: 'fin' };
}
