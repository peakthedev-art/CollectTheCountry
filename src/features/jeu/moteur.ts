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
 *   déplacer une carte de la défense à l'attaque ou l'inverse (1), utiliser un objet (2),
 *   faire revivre une carte détruite (6, une fois par carte : elle revient en main et se pose ensuite normalement).
 * - Devant : 2 défenseurs au plus en même temps, qui n'attaquent pas. Derrière : autant d'attaquants qu'on veut.
 * - Une attaque inflige de 50 % à 100 % du pouvoir de l'attaquant, retirés de la défense de la cible :
 *   un défenseur adverse au choix ; s'il n'y en a pas, un attaquant. À 0, la carte est détruite.
 * - Défense de 20 au moins pour chaque carte. 3 cartes d'un même continent : +10 % de pouvoir pour elles.
 * - Carte continent (5 ⚡) : elle n'attaque pas. Tant qu'elle est sur le plateau, les pays de son continent posés
 *   du même côté ont +25 % de pouvoir et de défense. Elle disparaît : le renfort est retiré, les dégâts reçus
 *   restent, et une carte qui n'a plus de défense est détruite.
 * - Objets (entities/pays/objets) : chaque camp en a jusqu'à 2, utilisables une fois chacun pendant son tour,
 *   pour 2 éclairs, plus ou moins forts selon leurs étoiles (0 à 5). Utilisé, un objet reste mort dans la défausse : rien ne peut le récupérer. Les bonus d'un objet se perdent quand la carte est détruite.
 * - Cartes spéciales : elles s'utilisent comme un objet, à leur propre coût, et prennent les 2 places d'objets.
 * - Mort subite à partir de la 11e manche : plus de soins, dégâts des attaques doublés (une partie finit toujours).
 * - Plateau vide et aucune carte de la main abordable : la moins chère coûte les éclairs qui restent.
 * - Personne ne finit son tour plateau vide s'il peut poser : la carte la moins chère est posée d'office.
 * - Victoire : les 5 cartes adverses détruites en même temps, ou l'adversaire, après avoir perdu au moins
 *   une carte, commence son tour sans carte sur le plateau et sans rien pouvoir poser ni faire revivre.
 */
import { coutUtilisation, DEFENSE_MIN, estCarteSpeciale, estContinent, utilisableParId, rareteDe, RENFORT_CONTINENT, type EtoilesObjets, type IdObjet, type IdUtilisable, type Rarete } from '@/entities/pays';
import { BONUS_NOUVEL_AN, BONUS_REVEILLON, estCarteObjet, puissance, TOURS_SANS_ECLAIRS } from '@/entities/pays/objets';
import { BONUS_CONTINENT, continentsBonus, coutCarte, COUT_PLACEMENT_MAX, defenseCarte, imageCarte, pouvoirCarte, type CarteDeck } from '@/entities/joueur/deck';

export type Camp = 'joueur' | 'bot';
export type Role = 'defenseur' | 'attaquant';

export const ECLAIRS_DEPART = 5;
/** Éclairs en plus pour le camp qui joue en second, pour compenser l'avantage du premier. */
export const BONUS_SECOND = 2;
export const DEFENSEURS_MAX = 2;
export const COUT_ATTAQUE = 3;
export const COUT_SOIN = 3;
/** Part de la défense maximale rendue par un soin. */
const PART_SOIN = 0.5;
export const COUT_REVIVRE = 6;
export const COUT_DEPLACEMENT = 1;
/** Gain d'éclairs par tour : au moins de quoi attaquer, au plus 5 (atteint au 5e tour). */
const GAIN_MIN = 3;
export const GAIN_MAX = 5;
export { DEFENSE_MIN };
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
  image: string;
  rarete: Rarete | 'continent';
  continent: string;
  /** Pouvoir augmenté par le bonus de continent. */
  bonus: boolean;
  cout: number;
  pouvoir: number;
  defenseMax: number;
  defense: number;
  /** Scores sans les objets, repris quand la carte est détruite. */
  pouvoirBase: number;
  defenseBase: number;
  /** Points ajoutés par une carte continent de son camp, comptés dans les scores (null : aucun). */
  renfort: { pouvoir: number; defense: number } | null;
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
  /** Prochains tours sans gain d'éclairs (carte Nerd originel de l'adversaire). */
  gel: number;
  /** Carte Banque utilisée : la victoire rapporte deux fois plus de pièces. */
  banque: boolean;
  /** Objets et carte spéciale pas encore utilisés. */
  objets: IdUtilisable[];
  /** Objets utilisés, morts dans la défausse jusqu'à la fin de la partie. */
  objetsMorts: IdUtilisable[];
  /** Étoiles de ses objets : elles règlent leur force. Jamais modifiées pendant la partie. */
  etoiles: EtoilesObjets;
};

/** Effet d'un objet sur une carte, pour l'animer (`camp` et `zone` : où elle était, si elle est détruite). */
export type EffetObjet = {
  uid: string;
  camp: Camp;
  zone: Role | 'main';
  anim: 'touche' | 'soin' | 'pose' | 'revit';
  /** Chiffre affiché sur la carte (0 : aucun). */
  valeur: number;
  detruite: boolean;
};

/** Dernière action jouée : sert aux animations (pose, attaque, soin, retour en main). */
type Coup = {
  id: number;
  camp: Camp;
  type: 'pose' | 'attaque' | 'soin' | 'revivre' | 'deplacement' | 'objet';
  /** Carte qui agit (attaquant), null sinon. */
  source: string | null;
  cible: string;
  /** Rangée de la cible au moment de l'action (pour une carte détruite ou posée). */
  zone: Role | 'main';
  valeur: number;
  detruite: boolean;
  /** Effets carte par carte : objet utilisé, renfort de continent gagné ou perdu. */
  effets?: EffetObjet[];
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

function versCarte(p: CarteDeck, camp: Camp, i: number, bonus: boolean): CarteEnJeu {
  const rarete = estContinent(p) ? 'continent' : rareteDe(p.pouvoir, p.defense);
  const defense = defenseCarte(p);
  const pouvoir = estContinent(p) ? 0 : Math.max(1, Math.round(pouvoirCarte(p) * (bonus ? 1 + BONUS_CONTINENT : 1)));
  return {
    uid: `${camp}-${i}-${p.id}`,
    paysId: p.id,
    nom: p.nom,
    image: imageCarte(p),
    rarete,
    continent: p.continent,
    bonus: bonus && !estContinent(p),
    cout: coutCarte(p),
    pouvoir,
    defenseMax: defense,
    defense,
    pouvoirBase: pouvoir,
    defenseBase: defense,
    renfort: null,
    revivee: false,
  };
}

const copierCartes = (l: readonly CarteEnJeu[]): CarteEnJeu[] => l.map((c) => ({ ...c }));

/**
 * Copie d'une partie avant de la modifier. Écrite à la main, bien plus rapide que structuredClone : le bot en fait
 * des milliers pour réfléchir. `renfort`, `journal` et `dernierCoup` sont toujours remplacés, jamais modifiés.
 */
function copier(partie: Partie): Partie {
  const cote = (c: Cote): Cote => ({
    ...c,
    main: copierCartes(c.main),
    defenseurs: copierCartes(c.defenseurs),
    attaquants: copierCartes(c.attaquants),
    cimetiere: copierCartes(c.cimetiere),
    objets: [...c.objets],
    objetsMorts: [...c.objetsMorts],
  });
  return { ...partie, cotes: { joueur: cote(partie.cotes.joueur), bot: cote(partie.cotes.bot) } };
}

const entre = (alea: Alea, min: number, max: number) => min + Math.floor(alea() * (max - min + 1));

/** Cartes d'un camp encore en vie (main et plateau) : base de la récompense en pièces. */
export const survivantes = (cote: Cote): number => cote.main.length + cote.defenseurs.length + cote.attaquants.length;

function noter(partie: Partie, ligne: string): void {
  partie.journal = [ligne, ...partie.journal].slice(0, 80);
}

const DEBUTS_TOUR = { joueur: 'Votre tour', bot: 'Tour du bot' } as const;
export type TourJoue = { numero: number; camp: Camp; lignes: string[] };

/** Actions de chaque tour, du plus récent au plus ancien, relues dans le journal. */
export function historiqueTours(partie: Partie): TourJoue[] {
  const tours: TourJoue[] = [];
  let lignes: string[] = [];
  let numero = partie.numeroTour;
  for (const ligne of partie.journal) {
    const camp = (['joueur', 'bot'] as const).find((c) => ligne.startsWith(DEBUTS_TOUR[c]));
    if (!camp) {
      lignes.unshift(ligne);
      continue;
    }
    tours.push({ numero, camp, lignes });
    lignes = [];
    numero -= 1;
  }
  return tours;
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
  // Le tout premier tour ne rapporte rien : il n'use pas le gel.
  const gele = cote.gel > 0 && partie.gain > 0;
  if (gele) {
    cote.gel -= 1;
    partie.gain = 0;
  }
  cote.eclairs += partie.gain;
  noter(
    partie,
    `${DEBUTS_TOUR[camp]}${partie.gain > 0 ? ` : +${partie.gain} ⚡` : gele ? ' : aucun ⚡ (Nerd originel)' : ''}`,
  );

  // Des cartes continent seules ne peuvent rien attaquer : sans pays à faire revivre ni objet, c'est perdu.
  const enVie = [...surPlateau(cote), ...cote.main];
  const continentsSeuls =
    enVie.length > 0 &&
    cote.objets.every(estCarteSpeciale) &&
    enVie.every((c) => c.rarete === 'continent') &&
    cote.cimetiere.every((c) => c.revivee || c.rarete === 'continent');
  if (continentsSeuls) {
    terminer(
      partie,
      adversaire(camp),
      camp === 'joueur'
        ? 'Il ne vous reste que des cartes continent, qui ne peuvent pas attaquer.'
        : 'Il ne reste au bot que des cartes continent, qui ne peuvent pas attaquer.',
    );
    return;
  }

  const bloque =
    cote.cimetiere.length > 0 &&
    enVie.length === 0 &&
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

/**
 * Les deux camps commencent avec les mêmes éclairs, quel que soit le niveau (seul BONUS_SECOND les départage).
 * `objets` : objets emportés par chaque camp, et `etoiles` : leurs étoiles.
 */
export function creerPartie(
  deckJoueur: readonly CarteDeck[],
  deckBot: readonly CarteDeck[],
  objets: Record<Camp, readonly IdUtilisable[]> = { joueur: [], bot: [] },
  etoiles: Record<Camp, EtoilesObjets> = { joueur: {}, bot: {} },
): Partie {
  const cote = (deck: readonly CarteDeck[], camp: Camp): Cote => {
    const bonus = new Set(continentsBonus(deck));
    return {
    eclairs: ECLAIRS_DEPART,
    main: deck.map((p, i) => versCarte(p, camp, i, bonus.has(p.continent))),
    defenseurs: [],
    attaquants: [],
    cimetiere: [],
    tours: 0,
    gel: 0,
    banque: false,
    objets: [...objets[camp]],
    objetsMorts: [],
    etoiles: etoiles[camp],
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
 * puis le premier joueur est tiré à pile ou face (face : le joueur, pile : le bot) et la partie commence.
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
  const suite = copier(partie);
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
  noter(suite, premier === 'joueur' ? 'Tirage au sort, face : vous commencez.' : 'Tirage au sort, pile : le bot commence.');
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
  const suite = copier(partie);
  const cote = suite.cotes[camp];
  const carte = cote.main.find((c) => c.uid === uid)!;
  const cout = coutDePose(cote, carte);
  cote.main = cote.main.filter((c) => c.uid !== uid);
  cote.eclairs -= cout;
  (role === 'defenseur' ? cote.defenseurs : cote.attaquants).push(carte);
  // La carte posée garde son animation de pose, même renforcée.
  const effets = ajusterRenforts(suite).filter((e) => e.uid !== uid);
  suite.dernierCoup = nouveauCoup(partie, {
    camp,
    type: 'pose',
    source: null,
    cible: uid,
    zone: role,
    valeur: cout,
    detruite: false,
    ...(effets.length > 0 ? { effets } : {}),
  });
  noter(
    suite,
    `${sujet(camp)} pose${camp === 'joueur' ? 'z' : ''} ${carte.nom} en ${role === 'defenseur' ? 'défense' : 'attaque'} (−${cout} ⚡${
      cout < carte.cout ? ', prix réduit' : ''
    })`,
  );
  return suite;
}

/** Envoie une carte du plateau à la défausse ; elle y perd les bonus des objets et du continent. */
function detruire(cote: Cote, carte: CarteEnJeu): void {
  cote.defenseurs = cote.defenseurs.filter((c) => c.uid !== carte.uid);
  cote.attaquants = cote.attaquants.filter((c) => c.uid !== carte.uid);
  carte.defense = 0;
  carte.defenseMax = carte.defenseBase;
  carte.pouvoir = carte.pouvoirBase;
  carte.renfort = null;
  cote.cimetiere.push(carte);
}

/**
 * À appeler dès que les cartes du plateau changent : donne ou retire le renfort des cartes continent.
 * Les dégâts reçus restent : une carte qui ne tenait que par le renfort est détruite quand il disparaît.
 * Renvoie ce qui a changé, carte par carte, pour l'animer.
 */
function ajusterRenforts(partie: Partie): EffetObjet[] {
  const effets: EffetObjet[] = [];
  for (const camp of ['joueur', 'bot'] as const) {
    const cote = partie.cotes[camp];
    const presents = new Set(surPlateau(cote).filter((c) => c.rarete === 'continent').map((c) => c.continent));
    for (const c of surPlateau(cote)) {
      const renforce = c.rarete !== 'continent' && presents.has(c.continent);
      if (renforce === (c.renfort !== null)) continue;
      const zone: Role = cote.defenseurs.includes(c) ? 'defenseur' : 'attaquant';
      if (c.renfort === null) {
        c.renfort = {
          pouvoir: Math.round(c.pouvoirBase * RENFORT_CONTINENT),
          defense: Math.round(c.defenseBase * RENFORT_CONTINENT),
        };
        c.pouvoir += c.renfort.pouvoir;
        c.defenseMax += c.renfort.defense;
        c.defense += c.renfort.defense;
        effets.push({ uid: c.uid, camp, zone, anim: 'soin', valeur: c.renfort.defense, detruite: false });
      } else {
        const perte = c.renfort.defense;
        c.pouvoir -= c.renfort.pouvoir;
        c.defenseMax -= perte;
        c.defense -= perte;
        c.renfort = null;
        const detruite = c.defense <= 0;
        if (detruite) {
          detruire(cote, c);
          noter(partie, `${c.nom} ne tient plus sans son continent : détruite`);
        }
        effets.push({ uid: c.uid, camp, zone, anim: 'touche', valeur: perte, detruite });
      }
    }
  }
  return effets;
}

/** Un camp dont les 5 cartes sont détruites a perdu. */
function verifierDestruction(partie: Partie): void {
  if (survivantes(partie.cotes.bot) === 0) terminer(partie, 'joueur', 'Les 5 cartes du bot sont détruites.');
  else if (survivantes(partie.cotes.joueur) === 0) terminer(partie, 'bot', 'Vos 5 cartes sont détruites.');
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
    cote.attaquants.some((c) => c.uid === attaquant && c.pouvoir > 0) &&
    cote.eclairs >= COUT_ATTAQUE &&
    cibles.length > 0 &&
    (cible === undefined || cibles.some((c) => c.uid === cible))
  );
}

export function attaquer(partie: Partie, camp: Camp, attaquant: string, cible: string, alea: Alea = Math.random): Partie {
  if (!peutAttaquer(partie, camp, attaquant, cible)) return partie;
  const suite = copier(partie);
  const cote = suite.cotes[camp];
  const adverse = suite.cotes[adversaire(camp)];
  const a = cote.attaquants.find((c) => c.uid === attaquant)!;
  const cibleCarte = surPlateau(adverse).find((c) => c.uid === cible)!;
  const estDefenseur = adverse.defenseurs.some((c) => c.uid === cible);
  const degats = entre(alea, degatsMin(a.pouvoir), a.pouvoir) * (estMortSubite(partie) ? 2 : 1);
  cote.eclairs -= COUT_ATTAQUE;
  cibleCarte.defense = Math.max(0, cibleCarte.defense - degats);
  const detruite = cibleCarte.defense === 0;
  const zone: Role = estDefenseur ? 'defenseur' : 'attaquant';
  if (detruite) detruire(adverse, cibleCarte);
  noter(suite, `${a.nom} attaque ${cibleCarte.nom} : −${degats}${detruite ? ' (détruite)' : ''}`);
  const suites = ajusterRenforts(suite);

  suite.dernierCoup = nouveauCoup(partie, {
    camp,
    type: 'attaque',
    source: a.uid,
    cible,
    zone,
    valeur: degats,
    detruite,
    ...(suites.length > 0
      ? { effets: [{ uid: cible, camp: adversaire(camp), zone, anim: 'touche' as const, valeur: degats, detruite }, ...suites] }
      : {}),
  });

  verifierDestruction(suite);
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

/** Défense qu'un soin rend à une carte. */
export const soinDe = (c: CarteEnJeu): number => Math.min(c.defenseMax - c.defense, Math.ceil(c.defenseMax * PART_SOIN));

/** Rend à une carte du plateau la moitié de sa défense maximale (sans dépasser le maximum). */
export function soigner(partie: Partie, camp: Camp, uid: string): Partie {
  if (!peutSoigner(partie, camp, uid)) return partie;
  const suite = copier(partie);
  const cote = suite.cotes[camp];
  const carte = surPlateau(cote).find((c) => c.uid === uid)!;
  const soin = soinDe(carte);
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
  noter(suite, `${sujet(camp)} soigne${camp === 'joueur' ? 'z' : ''} ${carte.nom} : +${soin} 🛡 (${carte.defense} / ${carte.defenseMax})`);
  return suite;
}

/** Une carte posée peut changer de rangée ; pour passer en défense, il y faut une place libre. */
export function peutDeplacer(partie: Partie, camp: Camp, uid: string): boolean {
  const cote = partie.cotes[camp];
  if (!aSonTour(partie, camp) || cote.eclairs < COUT_DEPLACEMENT) return false;
  if (cote.defenseurs.some((c) => c.uid === uid)) return true;
  return cote.attaquants.some((c) => c.uid === uid) && cote.defenseurs.length < DEFENSEURS_MAX;
}

/** Passe une carte posée de la défense à l'attaque, ou l'inverse. */
export function deplacer(partie: Partie, camp: Camp, uid: string): Partie {
  if (!peutDeplacer(partie, camp, uid)) return partie;
  const suite = copier(partie);
  const cote = suite.cotes[camp];
  const carte = surPlateau(cote).find((c) => c.uid === uid)!;
  const vers: Role = cote.defenseurs.includes(carte) ? 'attaquant' : 'defenseur';
  cote.defenseurs = cote.defenseurs.filter((c) => c !== carte);
  cote.attaquants = cote.attaquants.filter((c) => c !== carte);
  (vers === 'defenseur' ? cote.defenseurs : cote.attaquants).push(carte);
  cote.eclairs -= COUT_DEPLACEMENT;
  suite.dernierCoup = nouveauCoup(partie, {
    camp,
    type: 'deplacement',
    source: null,
    cible: uid,
    zone: vers,
    valeur: COUT_DEPLACEMENT,
    detruite: false,
  });
  noter(suite, `${carte.nom} passe en ${vers === 'defenseur' ? 'défense' : 'attaque'} (−${COUT_DEPLACEMENT} ⚡)`);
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
  const suite = copier(partie);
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

// ---------- Objets ----------

/** Cartes à désigner pour un objet : `carte`, puis `autre` (deux cartes) ou `role` (où poser). */
export type CiblesObjet = { carte?: string; autre?: string; role?: Role };

/** Étoiles d'un objet d'un camp (0 pour une carte spéciale). */
export const etoilesDans = (cote: Pick<Cote, 'etoiles'>, id: IdUtilisable): number => (estCarteObjet(id) ? (cote.etoiles[id] ?? 0) : 0);
/** Force d'un objet entre les mains d'un camp. */
export const forceObjet = (cote: Pick<Cote, 'etoiles'>, id: IdObjet): number => puissance(id, cote.etoiles[id]);
/** Part de sa défense maximale avec laquelle une carte revient (au moins 1 point). */
const defenseRendue = (max: number, pourcent: number): number => Math.max(1, Math.round((max * pourcent) / 100));

/** Ce que Libre échange prend vraiment : la carte sans les bonus de ses objets ni le renfort de son continent. */
export const sansBonus = (c: CarteEnJeu): Pick<CarteEnJeu, 'pouvoir' | 'defense' | 'defenseMax'> => ({
  pouvoir: c.pouvoirBase,
  defense: Math.min(c.defense, c.defenseBase),
  defenseMax: c.defenseBase,
});

/** Nombre de cartes à choisir avant qu'un objet agisse. */
export const CARTES_A_CHOISIR: Record<IdUtilisable, 0 | 1 | 2> = { O1: 1, O2: 1, O3: 1, O4: 0, O5: 2, O6: 0, O7: 2, O8: 0, O9: 1, S1: 0, S2: 0, S3: 0, S4: 0 };

/** Cartes qu'un objet peut viser : la première à choisir, ou la seconde si `premiere` l'est déjà. */
export function ciblesObjet(partie: Partie, camp: Camp, objet: IdUtilisable, premiere: string | null = null): CarteEnJeu[] {
  const cote = partie.cotes[camp];
  const adverse = partie.cotes[adversaire(camp)];
  switch (objet) {
    case 'O1':
      return surPlateau(cote);
    case 'O2':
      return surPlateau(cote).filter((c) => c.rarete !== 'continent');
    case 'O3':
      return surPlateau(adverse);
    case 'O5':
      return premiere === null
        ? surPlateau(cote).filter((c) => c.defense < c.defenseMax)
        : surPlateau(cote).filter((c) => c.uid !== premiere);
    case 'O7':
      return premiere === null ? surPlateau(cote) : surPlateau(adverse);
    case 'O9':
      return cote.cimetiere;
    default:
      return [];
  }
}

/**
 * Défense d'une carte avant et après le soin ou l'objet du joueur en préparation, pour choisir en connaissance de cause
 * (null : l'action ne change pas sa défense).
 */
export type ApercuDefense = { avant: number; apres: number; max: number };

export function apercuObjet(partie: Partie, objet: IdUtilisable, carte: CarteEnJeu, premiere: string | null): ApercuDefense | null {
  const { defense: avant, defenseMax: max } = carte;
  const { joueur } = partie.cotes;
  switch (objet) {
    case 'O1':
      return { avant, apres: avant + forceObjet(joueur, 'O1'), max: max + forceObjet(joueur, 'O1') };
    case 'O3':
      return { avant, apres: Math.max(0, avant - forceObjet(joueur, 'O3')), max };
    case 'O5': {
      const deplaces = (c: CarteEnJeu) => Math.min(forceObjet(joueur, 'O5'), c.defenseMax - c.defense);
      if (premiere === null) return { avant, apres: avant + deplaces(carte), max };
      const soignee = [...surPlateau(partie.cotes.joueur), ...surPlateau(partie.cotes.bot)].find((c) => c.uid === premiere);
      return soignee ? { avant, apres: Math.max(0, avant - deplaces(soignee)), max } : null;
    }
    case 'O7':
      // Seule la carte adverse, en arrivant, perd ses bonus et de la défense.
      return premiere === null
        ? null
        : { avant, apres: defenseRendue(sansBonus(carte).defense, forceObjet(joueur, 'O7')), max: carte.defenseBase };
    case 'O9':
      return { avant, apres: defenseRendue(max, forceObjet(joueur, 'O9')), max };
    default:
      return null;
  }
}

/** Pourquoi un objet ne peut pas servir maintenant (null : il peut). */
export function obstacleObjet(partie: Partie, camp: Camp, objet: IdUtilisable): string | null {
  const cote = partie.cotes[camp];
  const adverse = partie.cotes[adversaire(camp)];
  if (!aSonTour(partie, camp)) return 'Attendez votre tour.';
  if (!cote.objets.includes(objet)) return 'Objet déjà utilisé.';
  if (cote.eclairs < coutUtilisation(objet)) return 'Pas assez d’éclairs.';
  switch (objet) {
    case 'O4':
      return surPlateau(adverse).length > 0 ? null : 'Aucune carte adverse sur le plateau.';
    case 'O5':
      if (surPlateau(cote).length < 2) return 'Il faut deux cartes sur votre plateau.';
      return ciblesObjet(partie, camp, objet).length > 0 ? null : 'Aucune de vos cartes n’est abîmée.';
    case 'O6':
      return cote.cimetiere.length > 0 ? null : 'Votre défausse est vide.';
    case 'O7':
      return surPlateau(cote).length > 0 && surPlateau(adverse).length > 0 ? null : 'Il faut une carte de chaque côté du plateau.';
    case 'O8':
      if (surPlateau(adverse).length === 0) return 'Aucune carte adverse sur le plateau.';
      return adverse.attaquants.length <= DEFENSEURS_MAX ? null : `Inefficace : plus de ${DEFENSEURS_MAX} attaquants adverses.`;
    case 'O9':
      return cote.cimetiere.length > 0 ? null : 'Votre défausse est vide.';
    case 'S1':
      return surPlateau(cote).length > 0 ? null : 'Vous n’avez aucune carte sur le plateau.';
    case 'S3':
      return surPlateau(cote).some((c) => c.rarete !== 'continent') ? null : 'Aucune de vos cartes du plateau ne peut attaquer.';
    case 'S2':
    case 'S4':
      return null;
    default:
      return ciblesObjet(partie, camp, objet).length > 0 ? null : 'Aucune carte à viser.';
  }
}

/** Utilise un objet (rien ne change si les cibles ne conviennent pas). */
export function utiliserObjet(partie: Partie, camp: Camp, objet: IdUtilisable, cibles: CiblesObjet = {}): Partie {
  const autorisee = (uid: string | undefined, premiere: string | null = null) =>
    uid !== undefined && ciblesObjet(partie, camp, objet, premiere).some((c) => c.uid === uid);
  const aChoisir = CARTES_A_CHOISIR[objet];
  if (
    obstacleObjet(partie, camp, objet) !== null ||
    (aChoisir >= 1 && !autorisee(cibles.carte)) ||
    (aChoisir === 2 && !autorisee(cibles.autre, cibles.carte!))
  ) {
    return partie;
  }
  const role: Role = cibles.role ?? 'attaquant';
  if (objet === 'O9' && role === 'defenseur' && partie.cotes[camp].defenseurs.length >= DEFENSEURS_MAX) return partie;

  const suite = copier(partie);
  const campAdverse = adversaire(camp);
  const cote = suite.cotes[camp];
  const adverse = suite.cotes[campAdverse];
  const { nom } = utilisableParId(objet);
  const cout = coutUtilisation(objet);
  const effets: EffetObjet[] = [];
  const trouver = (uid: string | undefined) =>
    [...surPlateau(cote), ...surPlateau(adverse), ...cote.cimetiere].find((c) => c.uid === uid)!;
  const zoneDe = (c: Cote, uid: string): Role => (c.defenseurs.some((x) => x.uid === uid) ? 'defenseur' : 'attaquant');
  const effet = (campCarte: Camp, uid: string, anim: EffetObjet['anim'], valeur = 0, detruite = false) =>
    effets.push({ uid, camp: campCarte, zone: zoneDe(suite.cotes[campCarte], uid), anim, valeur, detruite });
  const blesser = (campCarte: Camp, carte: CarteEnJeu, degats: number) => {
    const detruite = carte.defense <= degats;
    effet(campCarte, carte.uid, 'touche', degats, detruite);
    if (detruite) detruire(suite.cotes[campCarte], carte);
    else carte.defense -= degats;
  };

  cote.eclairs -= cout;
  cote.objets = cote.objets.filter((o) => o !== objet);
  cote.objetsMorts.push(objet);
  let detail = '';

  switch (objet) {
    case 'O1': {
      const c = trouver(cibles.carte);
      const bonus = forceObjet(cote, 'O1');
      c.defense += bonus;
      c.defenseMax += bonus;
      effet(camp, c.uid, 'soin', bonus);
      detail = `${c.nom} +${bonus} 🛡`;
      break;
    }
    case 'O2': {
      const c = trouver(cibles.carte);
      const bonus = forceObjet(cote, 'O2');
      c.pouvoir += bonus;
      effet(camp, c.uid, 'soin', bonus);
      detail = `${c.nom} +${bonus} ⚔`;
      break;
    }
    case 'O3': {
      const c = trouver(cibles.carte);
      const degats = forceObjet(cote, 'O3');
      blesser(campAdverse, c, degats);
      detail = `${c.nom} −${degats}`;
      break;
    }
    case 'O4': {
      const degats = forceObjet(cote, 'O4');
      for (const c of surPlateau(adverse)) blesser(campAdverse, c, degats);
      detail = `−${degats} à toutes les cartes adverses du plateau`;
      break;
    }
    case 'O5': {
      const c = trouver(cibles.carte);
      const autre = trouver(cibles.autre);
      const degats = Math.min(forceObjet(cote, 'O5'), c.defenseMax - c.defense);
      c.defense += degats;
      effet(camp, c.uid, 'soin', degats);
      blesser(camp, autre, degats);
      detail = `${degats} dégâts passent de ${c.nom} à ${autre.nom}`;
      break;
    }
    case 'O6': {
      const main = cote.main;
      cote.main = cote.cimetiere;
      cote.cimetiere = main;
      for (const c of cote.main) {
        c.defense = defenseRendue(c.defenseMax, forceObjet(cote, 'O6'));
        effets.push({ uid: c.uid, camp, zone: 'main', anim: 'revit', valeur: 0, detruite: false });
      }
      for (const c of cote.cimetiere) c.defense = 0;
      detail = 'la main et la défausse sont échangées';
      break;
    }
    case 'O7': {
      const mienne = trouver(cibles.carte);
      const sienne = trouver(cibles.autre);
      const remplacer = (x: Cote, de: string, vers: CarteEnJeu) => {
        x.defenseurs = x.defenseurs.map((c) => (c.uid === de ? vers : c));
        x.attaquants = x.attaquants.map((c) => (c.uid === de ? vers : c));
      };
      // Chaque carte prend la place exacte de l'autre.
      remplacer(cote, mienne.uid, sienne);
      remplacer(adverse, sienne.uid, mienne);
      // Elle arrive sans ses bonus ; ajusterRenforts lui rend celui du continent si son nouveau camp a la carte.
      Object.assign(sienne, sansBonus(sienne), { renfort: null });
      sienne.defense = defenseRendue(sienne.defense, forceObjet(cote, 'O7'));
      effet(camp, sienne.uid, 'pose');
      effet(campAdverse, mienne.uid, 'pose');
      detail = `${mienne.nom} contre ${sienne.nom}`;
      break;
    }
    case 'O8': {
      const degats = forceObjet(cote, 'O8');
      [adverse.defenseurs, adverse.attaquants] = [adverse.attaquants, adverse.defenseurs];
      for (const c of surPlateau(adverse)) {
        if (degats > 0) blesser(campAdverse, c, degats);
        else effet(campAdverse, c.uid, 'pose');
      }
      detail = `défenseurs et attaquants adverses inversés${degats > 0 ? `, −${degats} chacun` : ''}`;
      break;
    }
    case 'O9': {
      const c = trouver(cibles.carte);
      cote.cimetiere = cote.cimetiere.filter((x) => x.uid !== c.uid);
      c.defense = defenseRendue(c.defenseMax, forceObjet(cote, 'O9'));
      (role === 'defenseur' ? cote.defenseurs : cote.attaquants).push(c);
      effet(camp, c.uid, 'pose');
      detail = `${c.nom} revient en ${role === 'defenseur' ? 'défense' : 'attaque'}`;
      break;
    }
    case 'S1':
      for (const c of surPlateau(cote)) {
        c.defense += BONUS_REVEILLON;
        c.defenseMax += BONUS_REVEILLON;
        effet(camp, c.uid, 'soin', BONUS_REVEILLON);
      }
      detail = `+${BONUS_REVEILLON} 🛡 à toutes ${camp === 'joueur' ? 'vos cartes' : 'les cartes du bot'} du plateau`;
      break;
    case 'S3':
      // Une carte continent n'attaque jamais : rien à lui ajouter.
      for (const c of surPlateau(cote).filter((x) => x.rarete !== 'continent')) {
        c.pouvoir += BONUS_NOUVEL_AN;
        effet(camp, c.uid, 'soin', BONUS_NOUVEL_AN);
      }
      detail = `+${BONUS_NOUVEL_AN} ⚔ à toutes ${camp === 'joueur' ? 'vos cartes' : 'les cartes du bot'} du plateau`;
      break;
    case 'S4':
      cote.banque = true;
      detail = 'pièces doublées en cas de victoire';
      break;
    case 'S2':
      adverse.gel = TOURS_SANS_ECLAIRS;
      detail = `aucun éclair pour ${camp === 'joueur' ? 'le bot' : 'vous'} pendant ${TOURS_SANS_ECLAIRS} tours`;
      break;
  }

  noter(suite, `${nom} : ${detail} (−${cout} ⚡)`);
  effets.push(...ajusterRenforts(suite));
  suite.dernierCoup = nouveauCoup(partie, {
    camp,
    type: 'objet',
    source: null,
    cible: '',
    zone: 'main',
    valeur: cout,
    detruite: false,
    effets,
  });
  verifierDestruction(suite);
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
export function finirTour(partie: Partie): Partie {
  if (partie.phase !== 'jeu' || partie.vainqueur !== null) return partie;
  let suite = copier(partie);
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
