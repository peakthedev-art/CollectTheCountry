/**
 * Moteur d'une partie (prototype, joué dans le navigateur contre un bot).
 *
 * Règles :
 * - Chaque camp a un deck de 5 cartes en main et 5 éclairs. Avant le premier tour, chacun pose gratuitement
 *   un défenseur et un attaquant ; puis le premier joueur est tiré au sort.
 * - Le premier tour de chaque camp se joue avec ces 5 éclairs ; ensuite, chaque tour commence par +1 à 3 éclairs.
 * - Pendant son tour, on enchaîne autant d'actions que ses éclairs le permettent, puis on valide (« OK ») :
 *   poser une carte (Commun 1 … Ultime 12), attaquer (3), soigner une carte (5, défense au maximum),
 *   faire revivre une carte détruite (10, elle revient en main et se pose ensuite normalement).
 * - Devant : 2 défenseurs au plus en même temps, qui n'attaquent pas. Derrière : autant d'attaquants qu'on veut.
 * - Une attaque inflige de 1 au pouvoir de l'attaquant (au hasard), retirés de la défense de la cible :
 *   un défenseur adverse au choix ; s'il n'y en a pas, un attaquant. À 0, la carte est détruite.
 * - Victoire : les 5 cartes adverses détruites en même temps, ou l'adversaire, après avoir perdu au moins
 *   une carte, commence son tour sans carte sur le plateau et sans rien pouvoir poser ni faire revivre.
 */
import { COUT_ECLAIRS, rareteDe, type Pays, type Rarete } from '@/entities/pays';

export type Camp = 'joueur' | 'bot';
export type Role = 'defenseur' | 'attaquant';

export const ECLAIRS_DEPART = 5;
export const DEFENSEURS_MAX = 2;
export const COUT_ATTAQUE = 3;
export const COUT_SOIN = 5;
export const COUT_REVIVRE = 10;
export const GAIN_MIN = 1;
export const GAIN_MAX = 3;
/** Durée maximale d'un tour, en millisecondes : au-delà, la main passe. */
export const DUREE_TOUR = 60_000;

export type CarteEnJeu = {
  uid: string;
  paysId: string;
  nom: string;
  code: string;
  rarete: Rarete;
  cout: number;
  pouvoir: number;
  defenseMax: number;
  defense: number;
};

export type Cote = {
  eclairs: number;
  main: CarteEnJeu[];
  defenseurs: CarteEnJeu[];
  attaquants: CarteEnJeu[];
  /** Cartes détruites, qu'on peut faire revivre. */
  cimetiere: CarteEnJeu[];
  /** Tours déjà commencés par ce camp. */
  tours: number;
};

export type Coup = {
  id: number;
  camp: Camp;
  type: 'attaque' | 'soin';
  cible: string;
  valeur: number;
  detruite: boolean;
};

export type Partie = {
  /** `placement` : chacun pose gratuitement un défenseur et un attaquant avant le premier tour. */
  phase: 'placement' | 'jeu';
  tour: Camp;
  /** Numéro du tour en cours (les deux camps confondus). */
  numeroTour: number;
  cotes: Record<Camp, Cote>;
  vainqueur: Camp | null;
  raison: string | null;
  /** Gain d'éclairs du début du tour en cours (0 au premier tour). */
  gain: number;
  dernierCoup: Coup | null;
  journal: string[];
};

export type Alea = () => number;

export const adversaire = (c: Camp): Camp => (c === 'joueur' ? 'bot' : 'joueur');
const sujet = (c: Camp) => (c === 'joueur' ? 'Vous' : 'Le bot');

function versCarte(p: Pays, camp: Camp, i: number): CarteEnJeu {
  const rarete = rareteDe(p.pouvoir, p.defense);
  const defense = Math.max(1, p.defense);
  return {
    uid: `${camp}-${i}-${p.id}`,
    paysId: p.id,
    nom: p.nom,
    code: p.code,
    rarete,
    cout: COUT_ECLAIRS[rarete],
    pouvoir: Math.max(1, p.pouvoir),
    defenseMax: defense,
    defense,
  };
}

const entre = (alea: Alea, min: number, max: number) => min + Math.floor(alea() * (max - min + 1));

function noter(partie: Partie, ligne: string): void {
  partie.journal = [ligne, ...partie.journal].slice(0, 30);
}

export const surPlateau = (cote: Cote): CarteEnJeu[] => [...cote.defenseurs, ...cote.attaquants];

/** Début du tour de `camp` : gain d'éclairs (sauf au premier tour), puis contrôle « ne peut plus rien poser ». */
function debutTour(partie: Partie, camp: Camp, alea: Alea): void {
  const cote = partie.cotes[camp];
  partie.tour = camp;
  partie.gain = cote.tours === 0 ? 0 : entre(alea, GAIN_MIN, GAIN_MAX);
  cote.tours += 1;
  cote.eclairs += partie.gain;
  noter(
    partie,
    `${camp === 'joueur' ? 'Votre tour' : 'Tour du bot'}${partie.gain > 0 ? ` : +${partie.gain} ⚡` : ''}`,
  );

  const bloque =
    cote.cimetiere.length > 0 &&
    surPlateau(cote).length === 0 &&
    !cote.main.some((c) => c.cout <= cote.eclairs) &&
    cote.eclairs < COUT_REVIVRE;
  if (bloque) {
    terminer(
      partie,
      adversaire(camp),
      camp === 'joueur'
        ? 'Vous n’avez plus aucune carte sur le plateau et ne pouvez en poser aucune.'
        : 'Le bot n’a plus aucune carte sur le plateau et ne peut en poser aucune.',
    );
  }
}

function terminer(partie: Partie, vainqueur: Camp, raison: string): void {
  partie.vainqueur = vainqueur;
  partie.raison = raison;
  noter(partie, vainqueur === 'joueur' ? 'Victoire !' : 'Défaite…');
}

export function creerPartie(deckJoueur: readonly Pays[], deckBot: readonly Pays[]): Partie {
  const cote = (deck: readonly Pays[], camp: Camp): Cote => ({
    eclairs: ECLAIRS_DEPART,
    main: deck.map((p, i) => versCarte(p, camp, i)),
    defenseurs: [],
    attaquants: [],
    cimetiere: [],
    tours: 0,
  });
  return {
    phase: 'placement',
    tour: 'joueur',
    numeroTour: 0,
    cotes: { joueur: cote(deckJoueur, 'joueur'), bot: cote(deckBot, 'bot') },
    vainqueur: null,
    raison: null,
    gain: 0,
    dernierCoup: null,
    journal: ['Placez gratuitement un défenseur et un attaquant.'],
  };
}

/** Choix du bot pour le placement : sa carte la plus solide devant, la plus forte des autres derrière. */
export function placementBot(partie: Partie): { defenseur: string; attaquant: string } {
  const main = partie.cotes.bot.main;
  const defenseur = [...main].sort((a, b) => b.defenseMax - a.defenseMax)[0]!;
  const attaquant = main.filter((c) => c.uid !== defenseur.uid).sort((a, b) => b.pouvoir - a.pouvoir)[0]!;
  return { defenseur: defenseur.uid, attaquant: attaquant.uid };
}

/**
 * Fin du placement : les deux camps posent gratuitement leur défenseur et leur attaquant,
 * puis le premier joueur est tiré au sort et la partie commence.
 */
export function commencer(partie: Partie, defenseur: string, attaquant: string, alea: Alea = Math.random): Partie {
  const main = partie.cotes.joueur.main;
  if (
    partie.phase !== 'placement' ||
    defenseur === attaquant ||
    !main.some((c) => c.uid === defenseur) ||
    !main.some((c) => c.uid === attaquant)
  ) {
    return partie;
  }
  const suite = structuredClone(partie);
  const placer = (camp: Camp, choix: { defenseur: string; attaquant: string }) => {
    const cote = suite.cotes[camp];
    const prendre = (uid: string) => cote.main.find((c) => c.uid === uid)!;
    cote.defenseurs.push(prendre(choix.defenseur));
    cote.attaquants.push(prendre(choix.attaquant));
    cote.main = cote.main.filter((c) => c.uid !== choix.defenseur && c.uid !== choix.attaquant);
  };
  placer('joueur', { defenseur, attaquant });
  placer('bot', placementBot(partie));
  suite.phase = 'jeu';
  suite.numeroTour = 1;
  const premier: Camp = alea() < 0.5 ? 'joueur' : 'bot';
  debutTour(suite, premier, alea);
  noter(suite, premier === 'joueur' ? 'Tirage au sort : vous commencez.' : 'Tirage au sort : le bot commence.');
  return suite;
}

const aSonTour = (partie: Partie, camp: Camp) =>
  partie.phase === 'jeu' && partie.vainqueur === null && partie.tour === camp;

export function peutPoser(partie: Partie, camp: Camp, uid: string, role: Role): boolean {
  const cote = partie.cotes[camp];
  const carte = cote.main.find((c) => c.uid === uid);
  return (
    aSonTour(partie, camp) &&
    carte !== undefined &&
    carte.cout <= cote.eclairs &&
    (role === 'attaquant' || cote.defenseurs.length < DEFENSEURS_MAX)
  );
}

export function poser(partie: Partie, camp: Camp, uid: string, role: Role): Partie {
  if (!peutPoser(partie, camp, uid, role)) return partie;
  const suite = structuredClone(partie);
  const cote = suite.cotes[camp];
  const carte = cote.main.find((c) => c.uid === uid)!;
  cote.main = cote.main.filter((c) => c.uid !== uid);
  cote.eclairs -= carte.cout;
  (role === 'defenseur' ? cote.defenseurs : cote.attaquants).push(carte);
  noter(suite, `${sujet(camp)} pose${camp === 'joueur' ? 'z' : ''} ${carte.nom} en ${role} (−${carte.cout} ⚡)`);
  return suite;
}

/** Cibles possibles pour une attaque de `camp` : les défenseurs adverses, sinon ses attaquants. */
export function ciblesPossibles(partie: Partie, camp: Camp): CarteEnJeu[] {
  const adverse = partie.cotes[adversaire(camp)];
  return adverse.defenseurs.length > 0 ? adverse.defenseurs : adverse.attaquants;
}

export function peutAttaquer(partie: Partie, camp: Camp, attaquant: string, cible?: string): boolean {
  const cote = partie.cotes[camp];
  const cibles = ciblesPossibles(partie, camp);
  return (
    aSonTour(partie, camp) &&
    cote.attaquants.some((c) => c.uid === attaquant) &&
    cote.eclairs >= COUT_ATTAQUE &&
    cibles.length > 0 &&
    (cible === undefined || cibles.some((c) => c.uid === cible))
  );
}

export function attaquer(partie: Partie, camp: Camp, attaquant: string, cible: string, alea: Alea = Math.random): Partie {
  if (!peutAttaquer(partie, camp, attaquant, cible)) return partie;
  const suite = structuredClone(partie);
  const cote = suite.cotes[camp];
  const adverse = suite.cotes[adversaire(camp)];
  const a = cote.attaquants.find((c) => c.uid === attaquant)!;
  const cibleCarte = surPlateau(adverse).find((c) => c.uid === cible)!;
  const degats = entre(alea, 1, a.pouvoir);
  cote.eclairs -= COUT_ATTAQUE;
  cibleCarte.defense = Math.max(0, cibleCarte.defense - degats);
  const detruite = cibleCarte.defense === 0;
  if (detruite) {
    adverse.defenseurs = adverse.defenseurs.filter((c) => c.uid !== cible);
    adverse.attaquants = adverse.attaquants.filter((c) => c.uid !== cible);
    adverse.cimetiere.push(cibleCarte);
  }
  suite.dernierCoup = { id: (partie.dernierCoup?.id ?? 0) + 1, camp, type: 'attaque', cible, valeur: degats, detruite };
  noter(suite, `${a.nom} attaque ${cibleCarte.nom} : −${degats}${detruite ? ' (détruite)' : ''}`);

  if (adverse.main.length + surPlateau(adverse).length === 0) {
    terminer(suite, camp, camp === 'joueur' ? 'Les 5 cartes du bot sont détruites.' : 'Vos 5 cartes sont détruites.');
  }
  return suite;
}

export function peutSoigner(partie: Partie, camp: Camp, uid: string): boolean {
  const cote = partie.cotes[camp];
  const carte = surPlateau(cote).find((c) => c.uid === uid);
  return aSonTour(partie, camp) && carte !== undefined && carte.defense < carte.defenseMax && cote.eclairs >= COUT_SOIN;
}

/** Rend à une carte du plateau toute sa défense. */
export function soigner(partie: Partie, camp: Camp, uid: string): Partie {
  if (!peutSoigner(partie, camp, uid)) return partie;
  const suite = structuredClone(partie);
  const cote = suite.cotes[camp];
  const carte = surPlateau(cote).find((c) => c.uid === uid)!;
  const soin = carte.defenseMax - carte.defense;
  carte.defense = carte.defenseMax;
  cote.eclairs -= COUT_SOIN;
  suite.dernierCoup = { id: (partie.dernierCoup?.id ?? 0) + 1, camp, type: 'soin', cible: uid, valeur: soin, detruite: false };
  noter(suite, `${sujet(camp)} soigne${camp === 'joueur' ? 'z' : ''} ${carte.nom} : +${soin}`);
  return suite;
}

export function peutRevivre(partie: Partie, camp: Camp, uid: string): boolean {
  const cote = partie.cotes[camp];
  return aSonTour(partie, camp) && cote.cimetiere.some((c) => c.uid === uid) && cote.eclairs >= COUT_REVIVRE;
}

/** Fait revivre une carte détruite : elle revient en main, défense au maximum. */
export function revivre(partie: Partie, camp: Camp, uid: string): Partie {
  if (!peutRevivre(partie, camp, uid)) return partie;
  const suite = structuredClone(partie);
  const cote = suite.cotes[camp];
  const carte = cote.cimetiere.find((c) => c.uid === uid)!;
  cote.cimetiere = cote.cimetiere.filter((c) => c.uid !== uid);
  carte.defense = carte.defenseMax;
  cote.main.push(carte);
  cote.eclairs -= COUT_REVIVRE;
  noter(suite, `${sujet(camp)} fai${camp === 'joueur' ? 'tes' : 't'} revivre ${carte.nom} (−${COUT_REVIVRE} ⚡)`);
  return suite;
}

/** Fin du tour (« OK » ou minute écoulée) : la main passe à l'adversaire. */
export function finirTour(partie: Partie, alea: Alea = Math.random): Partie {
  if (partie.phase !== 'jeu' || partie.vainqueur !== null) return partie;
  const suite = structuredClone(partie);
  suite.numeroTour += 1;
  debutTour(suite, adversaire(partie.tour), alea);
  return suite;
}
