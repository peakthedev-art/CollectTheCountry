/**
 * Moteur d'une partie, jouée dans le navigateur contre le bot.
 *
 * Règles :
 * - Deck de 5 cartes (25 ⚡ au plus, voir entities/joueur/deck), toutes en main, et 5 éclairs.
 *   Avant le premier tour, chacun pose gratuitement un défenseur et un attaquant coûtant 4 ⚡ au plus ;
 *   puis le premier joueur est tiré au sort ; le second reçoit 3 éclairs de plus.
 * - Le premier tour de chaque camp se joue avec ces 5 éclairs ; ensuite chaque tour en rapporte : +3, +3, +4,
 *   puis +5 à chaque tour (jamais de tour sans rien à faire). Les éclairs non dépensés se gardent.
 * - Pendant son tour, on enchaîne autant d'actions que ses éclairs le permettent, puis on valide (« OK ») :
 *   poser une carte (Commun 1 … Ultime 12), attaquer (3), soigner une carte (3, la moitié de sa défense),
 *   faire revivre une carte détruite (6, une fois par carte : elle revient en main et se pose ensuite normalement).
 * - Devant : 2 défenseurs au plus en même temps, qui n'attaquent pas. Derrière : autant d'attaquants qu'on veut.
 * - Une attaque inflige de 50 % à 100 % du pouvoir de l'attaquant, retirés de la défense de la cible :
 *   un défenseur adverse au choix ; s'il n'y en a pas, un attaquant. À 0, la carte est détruite.
 * - Défense de 10 au moins pour chaque carte. 3 cartes d'un même continent : +10 % de pouvoir pour elles.
 * - Mort subite à partir de la 11e manche : plus de soins, dégâts doublés (une partie finit toujours).
 * - Plateau vide et aucune carte de la main abordable : la moins chère coûte les éclairs qui restent.
 * - Personne ne finit son tour plateau vide s'il peut poser : la carte la moins chère est posée d'office.
 * - Victoire : les 5 cartes adverses détruites en même temps, ou l'adversaire, après avoir perdu au moins
 *   une carte, commence son tour sans carte sur le plateau et sans rien pouvoir poser ni faire revivre.
 */
import { COUT_ECLAIRS, rareteDe, type Pays, type Rarete } from '@/entities/pays';
import { BONUS_CONTINENT, continentsBonus, COUT_PLACEMENT_MAX } from '@/entities/joueur/deck';

export type Camp = 'joueur' | 'bot';
export type Role = 'defenseur' | 'attaquant';

export const ECLAIRS_DEPART = 5;
/** Éclairs en plus pour le camp qui joue en second, pour compenser l'avantage du premier. */
export const BONUS_SECOND = 3;
export const DEFENSEURS_MAX = 2;
export const COUT_ATTAQUE = 3;
export const COUT_SOIN = 3;
/** Part de la défense maximale rendue par un soin. */
const PART_SOIN = 0.5;
export const COUT_REVIVRE = 6;
/** Gain d'éclairs par tour : au moins de quoi attaquer, au plus 5 (atteint au 5e tour). */
const GAIN_MIN = 3;
export const GAIN_MAX = 5;
/** Défense minimale d'une carte en partie (scores sur 200). */
export const DEFENSE_MIN = 20;
/** Dégâts d'une attaque : de cette part du pouvoir jusqu'au pouvoir entier. */
const PART_DEGATS_MIN = 0.5;

/** Gain d'éclairs au début du `n`-ième tour d'un camp (le premier n'en rapporte pas) : +3, +3, +4, +5, +5… */
export const gainDuTour = (n: number): number => (n <= 1 ? 0 : Math.min(Math.max(GAIN_MIN, n), GAIN_MAX));
/** Dégâts minimum d'un attaquant. */
export const degatsMin = (pouvoir: number): number => Math.max(1, Math.ceil(pouvoir * PART_DEGATS_MIN));

/** Premier tour (les deux camps confondus) de la mort subite : 11e manche. */
const TOUR_MORT_SUBITE = 21;
export const estMortSubite = (partie: Partie): boolean => partie.phase === 'jeu' && partie.numeroTour >= TOUR_MORT_SUBITE;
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
  /** Déjà revenue une fois : elle ne peut plus revivre. */
  revivee: boolean;
};

type Cote = {
  eclairs: number;
  main: CarteEnJeu[];
  defenseurs: CarteEnJeu[];
  attaquants: CarteEnJeu[];
  /** Cartes détruites, qu'on peut faire revivre. */
  cimetiere: CarteEnJeu[];
  /** Tours déjà commencés par ce camp. */
  tours: number;
};

/** Dernière action jouée : sert aux animations (pose, attaque, soin, retour en main). */
type Coup = {
  id: number;
  camp: Camp;
  type: 'pose' | 'attaque' | 'soin' | 'revivre';
  /** Carte qui agit (attaquant), null sinon. */
  source: string | null;
  cible: string;
  /** Rangée de la cible au moment de l'action (pour une carte détruite ou posée). */
  zone: Role | 'main';
  valeur: number;
  detruite: boolean;
};

function nouveauCoup(partie: Partie, coup: Omit<Coup, 'id'>): Coup {
  return { id: (partie.dernierCoup?.id ?? 0) + 1, ...coup };
}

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

type Alea = () => number;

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
    revivee: false,
  };
}

const entre = (alea: Alea, min: number, max: number) => min + Math.floor(alea() * (max - min + 1));

/** Cartes d'un camp encore en vie (main et plateau) : base de la récompense en pièces. */
export const survivantes = (cote: Cote): number => cote.main.length + cote.defenseurs.length + cote.attaquants.length;

function noter(partie: Partie, ligne: string): void {
  partie.journal = [ligne, ...partie.journal].slice(0, 30);
}

export const surPlateau = (cote: Cote): CarteEnJeu[] => [...cote.defenseurs, ...cote.attaquants];

/**
 * Coût de pose d'une carte de la main. Plateau vide et aucune carte abordable : la moins chère coûte
 * les éclairs qui restent (on n'est jamais bloqué avec des cartes en main).
 */
export function coutDePose(cote: Cote, carte: CarteEnJeu): number {
  if (surPlateau(cote).length > 0 || cote.main.some((c) => c.cout <= cote.eclairs)) return carte.cout;
  const moinsChere = [...cote.main].sort((a, b) => a.cout - b.cout)[0];
  return moinsChere?.uid === carte.uid ? Math.min(carte.cout, cote.eclairs) : carte.cout;
}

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
    cote.main.length === 0 &&
    (cote.eclairs < COUT_REVIVRE || cote.cimetiere.every((c) => c.revivee));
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

/** `eclairsBot` : éclairs de départ en plus pour le bot (niveaux difficiles de la campagne). */
export function creerPartie(deckJoueur: readonly Pays[], deckBot: readonly Pays[], eclairsBot = 0): Partie {
  const cote = (deck: readonly Pays[], camp: Camp): Cote => {
    const bonus = new Set(continentsBonus(deck));
    return {
    eclairs: ECLAIRS_DEPART + (camp === 'bot' ? eclairsBot : 0),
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
function placementBot(partie: Partie): { defenseur: string; attaquant: string } {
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
    coutDePose(cote, carte) <= cote.eclairs &&
    (role === 'attaquant' || cote.defenseurs.length < DEFENSEURS_MAX)
  );
}

export function poser(partie: Partie, camp: Camp, uid: string, role: Role): Partie {
  if (!peutPoser(partie, camp, uid, role)) return partie;
  const suite = structuredClone(partie);
  const cote = suite.cotes[camp];
  const carte = cote.main.find((c) => c.uid === uid)!;
  const cout = coutDePose(cote, carte);
  cote.main = cote.main.filter((c) => c.uid !== uid);
  cote.eclairs -= cout;
  (role === 'defenseur' ? cote.defenseurs : cote.attaquants).push(carte);
  suite.dernierCoup = nouveauCoup(partie, {
    camp,
    type: 'pose',
    source: null,
    cible: uid,
    zone: role,
    valeur: cout,
    detruite: false,
  });
  noter(
    suite,
    `${sujet(camp)} pose${camp === 'joueur' ? 'z' : ''} ${carte.nom} en ${role === 'defenseur' ? 'défense' : 'attaque'} (−${cout} ⚡${
      cout < carte.cout ? ', prix réduit' : ''
    })`,
  );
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
  const degats = entre(alea, degatsMin(a.pouvoir), a.pouvoir) * (estMortSubite(partie) ? 2 : 1);
  cote.eclairs -= COUT_ATTAQUE;
  cibleCarte.defense = Math.max(0, cibleCarte.defense - degats);
  const detruite = cibleCarte.defense === 0;
  if (detruite) {
    adverse.defenseurs = adverse.defenseurs.filter((c) => c.uid !== cible);
    adverse.attaquants = adverse.attaquants.filter((c) => c.uid !== cible);
    adverse.cimetiere.push(cibleCarte);
  }

  suite.dernierCoup = nouveauCoup(partie, {
    camp,
    type: 'attaque',
    source: a.uid,
    cible,
    zone: estDefenseur ? 'defenseur' : 'attaquant',
    valeur: degats,
    detruite,
  });
  noter(suite, `${a.nom} attaque ${cibleCarte.nom} : −${degats}${detruite ? ' (détruite)' : ''}`);

  if (adverse.main.length + surPlateau(adverse).length === 0) {
    terminer(suite, camp, camp === 'joueur' ? 'Les 5 cartes du bot sont détruites.' : 'Vos 5 cartes sont détruites.');
  }
  return suite;
}

export function peutSoigner(partie: Partie, camp: Camp, uid: string): boolean {
  const cote = partie.cotes[camp];
  const carte = surPlateau(cote).find((c) => c.uid === uid);
  return (
    aSonTour(partie, camp) &&
    !estMortSubite(partie) &&
    carte !== undefined &&
    carte.defense < carte.defenseMax &&
    cote.eclairs >= COUT_SOIN
  );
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
  suite.dernierCoup = nouveauCoup(partie, {
    camp,
    type: 'soin',
    source: null,
    cible: uid,
    zone: cote.defenseurs.some((c) => c.uid === uid) ? 'defenseur' : 'attaquant',
    valeur: soin,
    detruite: false,
  });
  noter(suite, `${sujet(camp)} soigne${camp === 'joueur' ? 'z' : ''} ${carte.nom} : +${soin}`);
  return suite;
}

export function peutRevivre(partie: Partie, camp: Camp, uid: string): boolean {
  const cote = partie.cotes[camp];
  return (
    aSonTour(partie, camp) && cote.cimetiere.some((c) => c.uid === uid && !c.revivee) && cote.eclairs >= COUT_REVIVRE
  );
}

/** Fait revivre une carte détruite : elle revient en main, défense au maximum. */
export function revivre(partie: Partie, camp: Camp, uid: string): Partie {
  if (!peutRevivre(partie, camp, uid)) return partie;
  const suite = structuredClone(partie);
  const cote = suite.cotes[camp];
  const carte = cote.cimetiere.find((c) => c.uid === uid)!;
  cote.cimetiere = cote.cimetiere.filter((c) => c.uid !== uid);
  carte.defense = carte.defenseMax;
  carte.revivee = true;
  cote.main.push(carte);
  suite.dernierCoup = nouveauCoup(partie, {
    camp,
    type: 'revivre',
    source: null,
    cible: uid,
    zone: 'main',
    valeur: COUT_REVIVRE,
    detruite: false,
  });
  cote.eclairs -= COUT_REVIVRE;
  noter(suite, `${sujet(camp)} fai${camp === 'joueur' ? 'tes' : 't'} revivre ${carte.nom} (−${COUT_REVIVRE} ⚡)`);
  return suite;
}

/** Carte qui sera posée d'office si le camp dont c'est le tour le finit plateau vide (null sinon). */
export function cartePoseeDOffice(partie: Partie): CarteEnJeu | null {
  const cote = partie.cotes[partie.tour];
  if (surPlateau(cote).length > 0) return null;
  const abordables = cote.main.filter((c) => coutDePose(cote, c) <= cote.eclairs).sort((a, b) => a.cout - b.cout);
  return abordables[0] ?? null;
}

/** Fin du tour (« OK » ou minute écoulée) : la main passe à l'adversaire. */
export function finirTour(partie: Partie, message?: string): Partie {
  if (partie.phase !== 'jeu' || partie.vainqueur !== null) return partie;
  let suite = structuredClone(partie);
  if (message) noter(suite, message);
  // Personne ne finit son tour plateau vide s'il peut poser : sinon l'adversaire n'a rien à attaquer
  // et la partie ne finit jamais. La carte la moins chère est posée d'office en défense.
  const aPoser = cartePoseeDOffice(suite);
  if (aPoser) {
    suite = poser(suite, suite.tour, aPoser.uid, 'defenseur');
    noter(suite, 'Plateau vide : carte posée d’office');
  }
  suite.numeroTour += 1;
  debutTour(suite, adversaire(partie.tour));
  if (suite.numeroTour === TOUR_MORT_SUBITE && suite.vainqueur === null) {
    noter(suite, 'Mort subite : plus de soins, dégâts doublés !');
  }
  return suite;
}
