/**
 * Moteur d'une partie (prototype, joué dans le navigateur contre un bot).
 *
 * Règles :
 * - Deck de 5 cartes (25 ⚡ au plus, voir entities/joueur/deck), toutes en main, et 5 éclairs.
 *   Avant le premier tour, chacun pose gratuitement un défenseur et un attaquant coûtant 4 ⚡ au plus ;
 *   puis le premier joueur est tiré au sort ; le second reçoit 3 éclairs de plus.
 * - Le premier tour de chaque camp se joue avec ces 5 éclairs ; ensuite, le n-ième tour rapporte n − 1 éclairs
 *   (+1, +2, +3, +4, puis +5 à chaque tour). Les éclairs non dépensés se gardent.
 * - Pendant son tour, on enchaîne autant d'actions que ses éclairs le permettent, puis on valide (« OK ») :
 *   poser une carte (Commun 1 … Ultime 12), attaquer (3), soigner une carte (3, la moitié de sa défense),
 *   faire revivre une carte détruite (6, elle revient en main et se pose ensuite normalement).
 * - Devant : 2 défenseurs au plus en même temps, qui n'attaquent pas mais ripostent (25 % de leur pouvoir)
 *   s'ils survivent à une attaque. Derrière : autant d'attaquants qu'on veut.
 * - Une attaque inflige de 50 % à 100 % du pouvoir de l'attaquant, retirés de la défense de la cible :
 *   un défenseur adverse au choix ; s'il n'y en a pas, un attaquant. À 0, la carte est détruite.
 * - Défense de 10 au moins pour chaque carte. 3 cartes d'un même continent : +10 % de pouvoir pour elles.
 * - Victoire : les 5 cartes adverses détruites en même temps, ou l'adversaire, après avoir perdu au moins
 *   une carte, commence son tour sans carte sur le plateau et sans rien pouvoir poser ni faire revivre.
 */
import { COUT_ECLAIRS, rareteDe, type Pays, type Rarete } from '@/entities/pays';
import { BONUS_CONTINENT, continentsBonus, COUT_PLACEMENT_MAX } from '@/entities/joueur/deck';
export { PIECES_PAR_SURVIVANTE } from '@/entities/marche';

export type Camp = 'joueur' | 'bot';
export type Role = 'defenseur' | 'attaquant';

export const ECLAIRS_DEPART = 5;
/** Éclairs en plus pour le camp qui joue en second, pour compenser l'avantage du premier. */
export const BONUS_SECOND = 3;
export const DEFENSEURS_MAX = 2;
export const COUT_ATTAQUE = 3;
export const COUT_SOIN = 3;
/** Part de la défense maximale rendue par un soin. */
export const PART_SOIN = 0.5;
export const COUT_REVIVRE = 6;
/** Gain maximal d'éclairs par tour (atteint au 6e tour). */
export const GAIN_MAX = 5;
export const DEFENSE_MIN = 10;
/** Part du pouvoir d'un défenseur rendue à son attaquant s'il survit. */
export const PART_RIPOSTE = 0.25;
/** Dégâts d'une attaque : de cette part du pouvoir jusqu'au pouvoir entier. */
export const PART_DEGATS_MIN = 0.5;
export { COUT_PLACEMENT_MAX };

/** Gain d'éclairs au début du `n`-ième tour d'un camp (le premier n'en rapporte pas). */
export const gainDuTour = (n: number): number => Math.min(Math.max(0, n - 1), GAIN_MAX);
/** Dégâts minimum d'un attaquant. */
export const degatsMin = (pouvoir: number): number => Math.max(1, Math.ceil(pouvoir * PART_DEGATS_MIN));
export const riposteDe = (pouvoir: number): number => Math.max(1, Math.round(pouvoir * PART_RIPOSTE));
/** Durée maximale d'un tour, en millisecondes : au-delà, la main passe. */
export const DUREE_TOUR = 60_000;

export type CarteEnJeu = {
  uid: string;
  paysId: string;
  nom: string;
  code: string;
  rarete: Rarete;
  continent: string;
  /** Pouvoir augmenté par le bonus de continent. */
  bonus: boolean;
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
  /** Riposte du défenseur sur l'attaquant. */
  riposte: { cible: string; valeur: number; detruite: boolean } | null;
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

function versCarte(p: Pays, camp: Camp, i: number, bonus: boolean): CarteEnJeu {
  const rarete = rareteDe(p.pouvoir, p.defense);
  const defense = Math.max(DEFENSE_MIN, p.defense);
  return {
    uid: `${camp}-${i}-${p.id}`,
    paysId: p.id,
    nom: p.nom,
    code: p.code,
    rarete,
    continent: p.continent,
    bonus,
    cout: COUT_ECLAIRS[rarete],
    pouvoir: Math.max(1, Math.round(p.pouvoir * (bonus ? 1 + BONUS_CONTINENT : 1))),
    defenseMax: defense,
    defense,
  };
}

const entre = (alea: Alea, min: number, max: number) => min + Math.floor(alea() * (max - min + 1));

/** Cartes d'un camp encore en vie (main et plateau) : base de la récompense en pièces. */
export const survivantes = (cote: Cote): number => cote.main.length + cote.defenseurs.length + cote.attaquants.length;

function noter(partie: Partie, ligne: string): void {
  partie.journal = [ligne, ...partie.journal].slice(0, 30);
}

export const surPlateau = (cote: Cote): CarteEnJeu[] => [...cote.defenseurs, ...cote.attaquants];

/** Début du tour de `camp` : gain d'éclairs (sauf au premier tour), puis contrôle « ne peut plus rien poser ». */
function debutTour(partie: Partie, camp: Camp): void {
  const cote = partie.cotes[camp];
  partie.tour = camp;
  cote.tours += 1;
  partie.gain = gainDuTour(cote.tours);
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
  const cote = (deck: readonly Pays[], camp: Camp): Cote => {
    const bonus = new Set(continentsBonus(deck));
    return {
    eclairs: ECLAIRS_DEPART,
    main: deck.map((p, i) => versCarte(p, camp, i, bonus.has(p.continent))),
    defenseurs: [],
    attaquants: [],
    cimetiere: [],
    tours: 0,
    };
  };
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

export const placable = (c: CarteEnJeu): boolean => c.cout <= COUT_PLACEMENT_MAX;

/**
 * Choix du bot pour le placement, parmi ses cartes à 4 ⚡ au plus : la plus forte derrière,
 * la plus solide des autres devant.
 */
export function placementBot(partie: Partie): { defenseur: string; attaquant: string } {
  const main = partie.cotes.bot.main.filter(placable);
  const attaquant = [...main].sort((a, b) => b.pouvoir - a.pouvoir)[0]!;
  const defenseur = main.filter((c) => c.uid !== attaquant.uid).sort((a, b) => b.defenseMax - a.defenseMax)[0]!;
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
    !main.some((c) => c.uid === defenseur && placable(c)) ||
    !main.some((c) => c.uid === attaquant && placable(c))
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
  suite.cotes[adversaire(premier)].eclairs += BONUS_SECOND;
  debutTour(suite, premier);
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
  const estDefenseur = adverse.defenseurs.some((c) => c.uid === cible);
  const degats = entre(alea, degatsMin(a.pouvoir), a.pouvoir);
  cote.eclairs -= COUT_ATTAQUE;
  cibleCarte.defense = Math.max(0, cibleCarte.defense - degats);
  const detruite = cibleCarte.defense === 0;
  if (detruite) {
    adverse.defenseurs = adverse.defenseurs.filter((c) => c.uid !== cible);
    adverse.attaquants = adverse.attaquants.filter((c) => c.uid !== cible);
    adverse.cimetiere.push(cibleCarte);
  }

  // Un défenseur qui survit riposte.
  let riposte: Coup['riposte'] = null;
  if (estDefenseur && !detruite) {
    const valeur = riposteDe(cibleCarte.pouvoir);
    a.defense = Math.max(0, a.defense - valeur);
    const morte = a.defense === 0;
    if (morte) {
      cote.attaquants = cote.attaquants.filter((c) => c.uid !== a.uid);
      cote.cimetiere.push(a);
    }
    riposte = { cible: a.uid, valeur, detruite: morte };
  }

  suite.dernierCoup = { id: (partie.dernierCoup?.id ?? 0) + 1, camp, type: 'attaque', cible, valeur: degats, detruite, riposte };
  noter(
    suite,
    `${a.nom} attaque ${cibleCarte.nom} : −${degats}${detruite ? ' (détruite)' : ''}` +
      (riposte ? ` · riposte −${riposte.valeur}${riposte.detruite ? ` (${a.nom} détruite)` : ''}` : ''),
  );

  const fin = (c: Cote) => c.main.length + surPlateau(c).length === 0;
  if (fin(adverse)) {
    terminer(suite, camp, camp === 'joueur' ? 'Les 5 cartes du bot sont détruites.' : 'Vos 5 cartes sont détruites.');
  } else if (fin(cote)) {
    terminer(
      suite,
      adversaire(camp),
      camp === 'joueur' ? 'Vos 5 cartes sont détruites.' : 'Les 5 cartes du bot sont détruites.',
    );
  }
  return suite;
}

export function peutSoigner(partie: Partie, camp: Camp, uid: string): boolean {
  const cote = partie.cotes[camp];
  const carte = surPlateau(cote).find((c) => c.uid === uid);
  return aSonTour(partie, camp) && carte !== undefined && carte.defense < carte.defenseMax && cote.eclairs >= COUT_SOIN;
}

/** Rend à une carte du plateau la moitié de sa défense maximale (sans dépasser le maximum). */
export function soigner(partie: Partie, camp: Camp, uid: string): Partie {
  if (!peutSoigner(partie, camp, uid)) return partie;
  const suite = structuredClone(partie);
  const cote = suite.cotes[camp];
  const carte = surPlateau(cote).find((c) => c.uid === uid)!;
  const soin = Math.min(carte.defenseMax - carte.defense, Math.ceil(carte.defenseMax * PART_SOIN));
  carte.defense += soin;
  cote.eclairs -= COUT_SOIN;
  suite.dernierCoup = {
    id: (partie.dernierCoup?.id ?? 0) + 1,
    camp,
    type: 'soin',
    cible: uid,
    valeur: soin,
    detruite: false,
    riposte: null,
  };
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
export function finirTour(partie: Partie): Partie {
  if (partie.phase !== 'jeu' || partie.vainqueur !== null) return partie;
  const suite = structuredClone(partie);
  suite.numeroTour += 1;
  debutTour(suite, adversaire(partie.tour));
  return suite;
}
