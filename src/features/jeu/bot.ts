/**
 * Bot : un coup à la fois, pour que le joueur voie chaque action.
 * À pleine force, il sait économiser pour une grosse carte, soigner une carte en danger, viser une carte
 * qu'il peut détruire à coup sûr et faire revivre sa meilleure carte. La campagne l'affaiblit (Strategie).
 */
import { CARTES_OBJET, COUT_OBJET, objetParId, PAYS, type IdObjet, type Pays } from '@/entities/pays';
import { DEGATS_MISSILE, DEGATS_RAFALES } from '@/entities/pays/objets';
import { bilanDeck, coutCarte } from '@/entities/joueur/deck';
import {
  attaquer,
  CARTES_A_CHOISIR,
  ciblesPossibles,
  COUT_ATTAQUE,
  COUT_DEPLACEMENT,
  COUT_REVIVRE,
  COUT_SOIN,
  DEFENSEURS_MAX,
  degatsMin,
  deplacer,
  finirTour,
  gainDuTour,
  obstacleObjet,
  peutAttaquer,
  peutDeplacer,
  peutPoser,
  peutRevivre,
  peutSoigner,
  poser,
  revivre,
  soigner,
  surPlateau,
  utiliserObjet,
  type CarteEnJeu,
  type CiblesObjet,
  type Partie,
  type Role,
} from './moteur';

export type ActionBot =
  | { type: 'poser'; uid: string; role: Role }
  | { type: 'attaquer'; attaquant: string; cible: string }
  | { type: 'soigner'; uid: string }
  | { type: 'revivre'; uid: string }
  | { type: 'deplacer'; uid: string }
  | { type: 'objet'; objet: IdObjet; cibles: CiblesObjet }
  | { type: 'fin'; message?: string };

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
  /** Garde ses éclairs pour poser une grosse carte. */
  economise: boolean;
};

/** Partie d'entraînement (tuto) : un bot qui ne vise pas, ne soigne pas et finit souvent son tour trop tôt. */
export const STRATEGIE_ENTRAINEMENT: Strategie = {
  hasard: 0.5,
  paresse: 0.6,
  vise: false,
  soigne: false,
  revit: false,
  economise: false,
};

/** Deck du bot d'entraînement : les 5 pays les plus faibles du jeu (des Communs à 1 ⚡). */
export function deckEntrainement(): Pays[] {
  return [...PAYS].sort((a, b) => a.pouvoir + a.defense - (b.pouvoir + b.defense)).slice(0, 5);
}

/** Objets prêtés au joueur pour l'entraînement : un pour ses cartes, un contre celles du bot. */
export const OBJETS_ENTRAINEMENT: readonly IdObjet[] = ['O1', 'O3'];

export const STRATEGIE_COMPLETE: Strategie = {
  hasard: 0,
  paresse: 0,
  vise: true,
  soigne: true,
  revit: true,
  economise: true,
};

const valeur = (c: CarteEnJeu) => c.pouvoir + c.defenseMax;

/** Objets du bot : autant que le joueur, au hasard (aucun pour un bot trop maladroit pour viser). */
export function objetsBot(nombre: number, strategie: Strategie, alea: () => number = Math.random): IdObjet[] {
  if (!strategie.vise) return [];
  const restants = CARTES_OBJET.map((o) => o.id);
  return Array.from({ length: Math.min(nombre, restants.length) }, () => restants.splice(Math.floor(alea() * restants.length), 1)[0]!);
}

/** Premier objet qui vaut le coup maintenant, avec ses cibles (null : le bot les garde). */
function objetUtile(partie: Partie): ActionBot | null {
  const cote = partie.cotes.bot;
  const adverse = partie.cotes.joueur;
  const force = (c: CarteEnJeu) => c.pouvoir + c.defense;
  const total = (l: CarteEnJeu[]) => l.reduce((s, c) => s + valeur(c), 0);
  const pouvoirTotal = (l: CarteEnJeu[]) => l.reduce((s, c) => s + c.pouvoir, 0);

  const ciblesPour = (objet: IdObjet): CiblesObjet | null => {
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
        const c = meilleure(surPlateau(adverse).filter((x) => x.defense <= DEGATS_MISSILE), valeur);
        return c && valeur(c) >= 100 ? { carte: c.uid } : null;
      }
      case 'O4': {
        const visees = surPlateau(adverse);
        return visees.length >= 2 || visees.some((x) => x.defense <= DEGATS_RAFALES) ? {} : null;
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
        const sienne = meilleure(surPlateau(adverse), force);
        return mienne && sienne && force(sienne) >= force(mienne) + 100 ? { carte: mienne.uid, autre: sienne.uid } : null;
      }
      case 'O8':
        return pouvoirTotal(adverse.attaquants) >= pouvoirTotal(adverse.defenseurs) + 60 ? {} : null;
      case 'O9': {
        const c = meilleure(cote.cimetiere, valeur);
        return c && valeur(c) >= 160 ? { carte: c.uid, role: cote.defenseurs.length < DEFENSEURS_MAX && c.defenseMax > c.pouvoir ? 'defenseur' : 'attaquant' } : null;
      }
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
    return { type: 'fin', message: 'Le bot hésite… et s’arrête là pour ce tour.' };
  }
  if (strategie.hasard > 0 && alea() < strategie.hasard) return coupAuHasard(partie, alea);

  const adverse = partie.cotes.joueur;
  const abordables = (role: Role) => cote.main.filter((c) => peutPoser(partie, 'bot', c.uid, role));
  const menaceMax = Math.max(0, ...adverse.attaquants.map((c) => c.pouvoir));

  // 1. Plus rien sur le plateau : revenir dans la partie.
  if (surPlateau(cote).length === 0 && abordables('attaquant').length === 0) {
    const mort = meilleure(cote.cimetiere.filter((c) => peutRevivre(partie, 'bot', c.uid)), valeur);
    if (mort) return { type: 'revivre', uid: mort.uid };
  }

  // 2. Toujours au moins un attaquant (une carte continent, prise par échange, n'attaque pas).
  const frappeurs = cote.attaquants.filter((c) => c.pouvoir > 0);
  if (frappeurs.length === 0) {
    const carte = meilleure(abordables('attaquant'), (c) => c.pouvoir);
    if (carte) return { type: 'poser', uid: carte.uid, role: 'attaquant' };
    // Rien à poser : un défenseur passe à l'attaque, s'il reste de quoi frapper.
    const defenseur = meilleure(cote.defenseurs.filter((c) => c.pouvoir > 0), (c) => c.pouvoir);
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

  // 5. Économiser pour une grosse carte (6 ⚡ et plus) posable d'ici deux tours, sauf destruction assurée.
  const prochainGain = gainDuTour(cote.tours + 1);
  const grosse = strategie.economise
    ? meilleure(
        cote.main.filter((c) => c.cout >= 6 && c.cout > cote.eclairs && c.cout <= cote.eclairs + prochainGain * 2),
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
  if (coup && coup.note > 0 && (!grosse || coup.note >= 1000 || cote.eclairs - COUT_ATTAQUE >= grosse.cout)) {
    return { type: 'attaquer', attaquant: coup.attaquant.uid, cible: coup.cible.uid };
  }
  if (grosse) return { type: 'fin', message: `Le bot économise pour poser ${grosse.nom}…` };

  // 7. Faire revivre une bonne carte, poser le reste.
  if (strategie.revit && cote.eclairs >= COUT_REVIVRE) {
    const mort = meilleure(cote.cimetiere.filter((c) => !c.revivee), valeur);
    if (mort && valeur(mort) >= 160) return { type: 'revivre', uid: mort.uid };
  }
  const carte = meilleure(abordables('attaquant'), (c) => c.pouvoir);
  if (carte) return { type: 'poser', uid: carte.uid, role: 'attaquant' };
  return { type: 'fin' };
}

/** Deck du bot : 5 pays tirés au hasard parmi tous les pays, qui respectent les règles de deck. */
export function deckBot(taille: number, alea: () => number = Math.random): Pays[] {
  for (let essai = 0; essai < 500; essai++) {
    const restants = [...PAYS];
    const deck: Pays[] = [];
    while (deck.length < taille && restants.length > 0) {
      deck.push(restants.splice(Math.floor(alea() * restants.length), 1)[0]!);
    }
    if (bilanDeck(deck).valide) return deck;
  }
  // Repli improbable : les 5 premiers communs.
  return PAYS.filter((p) => coutCarte(p) === 1).slice(0, taille);
}

/** Joue l'action choisie par le bot. */
export function jouerAction(partie: Partie, action: ActionBot): Partie {
  switch (action.type) {
    case 'poser':
      return poser(partie, 'bot', action.uid, action.role);
    case 'attaquer':
      return attaquer(partie, 'bot', action.attaquant, action.cible);
    case 'soigner':
      return soigner(partie, 'bot', action.uid);
    case 'revivre':
      return revivre(partie, 'bot', action.uid);
    case 'deplacer':
      return deplacer(partie, 'bot', action.uid);
    case 'objet':
      return utiliserObjet(partie, 'bot', action.objet, action.cibles);
    default:
      return finirTour(partie, action.message);
  }
}

/** Phrase qui annonce l'action du bot avant qu'il la joue. */
export function decrireAction(partie: Partie, action: ActionBot): string {
  const cote = partie.cotes.bot;
  const nom = (uid: string) =>
    [...cote.main, ...surPlateau(cote), ...cote.cimetiere, ...surPlateau(partie.cotes.joueur)].find((c) => c.uid === uid)
      ?.nom ?? 'une carte';
  switch (action.type) {
    case 'poser':
      return `Le bot pose ${nom(action.uid)} en ${action.role === 'defenseur' ? 'défense' : 'attaque'}`;
    case 'attaquer':
      return `Le bot attaque ${nom(action.cible)} avec ${nom(action.attaquant)}`;
    case 'soigner':
      return `Le bot soigne ${nom(action.uid)}`;
    case 'revivre':
      return `Le bot fait revivre ${nom(action.uid)}`;
    case 'deplacer':
      return `Le bot passe ${nom(action.uid)} en ${cote.defenseurs.some((c) => c.uid === action.uid) ? 'attaque' : 'défense'}`;
    case 'objet': {
      const { carte, autre } = action.cibles;
      const cartes = [carte, autre].filter((c) => c !== undefined).map(nom).join(' et ');
      return `Le bot utilise ${objetParId(action.objet)!.nom}${cartes ? ` : ${cartes}` : ''}`;
    }
    default:
      return action.message ?? 'Le bot termine son tour';
  }
}
