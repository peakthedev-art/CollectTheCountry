/**
 * Cartes objets, partagées entre le site et api/ (imports avec extension .js).
 * Elles se trouvent dans les packs qui peuvent muter (6 % par carte, pack muté ou non), se rangent aux dernières pages de
 * l'album et servent une fois chacune par combat (effets : features/jeu/moteur). Utilisé, un objet reste
 * mort dans la défausse jusqu'à la fin du combat ; le joueur garde toujours sa carte dans sa collection.
 */
export type IdObjet = 'O1' | 'O2' | 'O3' | 'O4' | 'O5' | 'O6' | 'O7' | 'O8' | 'O9' | 'O10' | 'O11' | 'O12' | 'O13' | 'O14' | 'O15' | 'O16' | 'O17' | 'O18';

export type CarteObjet = {
  type: 'objet';
  /** Numéro dans l'album (O : objet). */
  id: IdObjet;
  nom: string;
};

/** Chance (en %) qu'une carte d'un pack qui peut muter soit un objet, qu'il mute ou non. */
export const CHANCE_OBJET = 6;

/** Prix de revente d'un doublon d'objet. */
export const PRIX_CARTE_OBJET = 200;

/** Coût en éclairs pour utiliser un objet, quel qu'il soit. */
export const COUT_OBJET = 2;

/** Places d'objets en combat ; une de plus contre le bot dès que le record de trophées atteint TROPHEES_TROISIEME_OBJET. */
export const OBJETS_PAR_PARTIE = 2;
export const TROPHEES_TROISIEME_OBJET = 3000;
export const placesObjets = (record: number): number => OBJETS_PAR_PARTIE + (record >= TROPHEES_TROISIEME_OBJET ? 1 : 0);

/**
 * Étoiles d'un objet, de 0 à 5 : plus il en a, plus il est fort. Elles s'achètent sur la page de l'objet
 * (doublons sacrifiés et pièces, voir AMELIORATIONS). Les doublons, eux, n'ont pas d'étoile.
 */
export const ETOILES_OBJET_MAX = 5;

/** Étoiles de chaque carte améliorée, objet ou Ultime (absente : 0). */
export type EtoilesObjets = Partial<Record<string, number>>;

/** Coût pour passer à 1, 2… 5 étoiles : la carte elle-même reste, `doublons` sont sacrifiés. */
export const AMELIORATIONS: readonly { pieces: number; doublons: number }[] = [
  { pieces: 1000, doublons: 2 },
  { pieces: 2500, doublons: 4 },
  { pieces: 4500, doublons: 6 },
  { pieces: 6000, doublons: 8 },
  { pieces: 7500, doublons: 10 },
];

/** Force tirée au hasard entre ces deux nombres. */
export type Fourchette = readonly [min: number, max: number];

/** Tours pendant lesquels Inoffensif et Bloqueur agissent, à 0, 1… 5 étoiles (à 0 étoile : une chance sur deux de rater). */
export const DUREES_ENTRAVE: readonly Fourchette[] = [[0, 1], [1, 1], [1, 2], [2, 2], [2, 3], [3, 3]];

/** Usines : ce qu'elles donnent à chaque tour (éclairs pour O12, défense pour O13), et pendant combien de tours. */
export const USINES: Record<'O12' | 'O13', readonly { force: number; tours: number }[]> = {
  O12: [[1, 2], [1, 3], [1, 4], [1, 5], [2, 3], [2, 4]].map(([force, tours]) => ({ force: force!, tours: tours! })),
  O13: [[10, 1], [10, 2], [10, 3], [20, 2], [20, 3], [20, 4]].map(([force, tours]) => ({ force: force!, tours: tours! })),
};
/** Défense d'une usine posée, quelles que soient ses étoiles. */
export const DEFENSE_USINE = 50;

/** Force de chaque objet à 0, 1… 5 étoiles, reprise par le moteur et par les descriptions (points, ou % pour O6, O7, O9 et O14 à O17). O10 à O13 ont leurs propres tables, au-dessus. */
const PUISSANCES: Record<IdObjet, readonly [number, number, number, number, number, number]> = {
  O1: [20, 40, 60, 80, 100, 120],
  O2: [20, 40, 60, 80, 100, 120],
  O3: [20, 35, 50, 65, 80, 100],
  O4: [10, 15, 20, 25, 30, 40],
  O5: [30, 50, 75, 100, 150, 200],
  O6: [20, 35, 50, 65, 80, 100],
  O7: [50, 60, 70, 80, 90, 100],
  O8: [0, 5, 10, 15, 20, 30],
  O9: [20, 35, 50, 65, 80, 100],
  O10: [0, 1, 2, 3, 4, 5],
  O11: [0, 1, 2, 3, 4, 5],
  O12: [0, 1, 2, 3, 4, 5],
  O13: [0, 1, 2, 3, 4, 5],
  O14: [5, 10, 15, 20, 25, 30],
  O15: [5, 10, 15, 20, 25, 30],
  O16: [15, 30, 45, 60, 80, 100],
  O17: [15, 30, 50, 70, 85, 100],
  O18: [5, 10, 15, 20, 25, 30],
};

export const puissance = (id: IdObjet, etoiles = 0): number => PUISSANCES[id][Math.min(ETOILES_OBJET_MAX, Math.max(0, etoiles))]!;

/** « pendant son prochain tour », « pendant 2 ou 3 tours »… (à 0 étoile, une chance sur deux). */
function dureeEntrave(etoiles: number): string {
  const [min, max] = DUREES_ENTRAVE[etoiles]!;
  const tours = max === 1 ? 'pendant son prochain tour' : `pendant ses ${min === max ? max : `${min} ou ${max}`} prochains tours`;
  return min === 0 ? `${tours}, une fois sur deux` : tours;
}
const dureeUsine = (tours: number): string => (tours === 1 ? 'au prochain tour' : `à chacun de vos ${tours} prochains tours`);

const DESCRIPTIONS: Record<IdObjet, (force: number) => string> = {
  O1: (n) => `Ajoute ${n} de défense à une de vos cartes posées.`,
  O2: (n) => `Ajoute ${n} d’attaque à une de vos cartes posées.`,
  O3: (n) => `Inflige ${n} de dégâts à une carte adverse au choix, en défense ou en attaque.`,
  O4: (n) => `Inflige ${n} de dégâts à toutes les cartes adverses du plateau.`,
  O5: (n) => `Déplace jusqu’à ${n} dégâts d’une de vos cartes vers une autre de vos cartes.`,
  O6: (n) => `Échange votre main avec votre défausse. Les cartes reprises ont ${n} % de leur défense. Il faut au moins une carte en main.`,
  O7: (n) => `Échange une de vos cartes du plateau avec une carte adverse, qui arrive avec ${n} % de la défense qu’il lui reste, sans ses bonus.`,
  O8: (n) =>
    `Inverse les défenseurs et les attaquants adverses${n > 0 ? ` et leur inflige ${n} de dégâts` : ''}. Inefficace s’il y a plus de 2 attaquants.`,
  O9: (n) => `Prend une carte de votre défausse et la pose sur le plateau avec ${n} % de sa défense.`,
  O10: (n) => `Une carte adverse au choix ne peut pas attaquer ${dureeEntrave(n)}.`,
  O11: (n) => `Une carte adverse au choix ne peut ni changer de place ni être soignée ${dureeEntrave(n)}.`,
  O12: (n) => `Usine posée en attaque (${DEFENSE_USINE} de défense) : +${USINES.O12[n]!.force} ⚡ ${dureeUsine(USINES.O12[n]!.tours)}.`,
  O13: (n) =>
    `Usine posée en attaque (${DEFENSE_USINE} de défense) : +${USINES.O13[n]!.force} de défense à vos cartes posées ${dureeUsine(USINES.O13[n]!.tours)}.`,
  O14: (n) => `Soigne toutes vos cartes du plateau de ${n} % de leur défense.`,
  O15: (n) => `Soigne toutes les cartes abîmées de votre main de ${n} % de leur défense.`,
  O16: (n) => `Une de vos cartes posées revient en main, sans ses bonus, et récupère ${n} % de sa défense.`,
  O17: (n) => `Piège en secret une de vos cartes : la prochaine attaque ne la blesse pas et renvoie ${n} % des dégâts.`,
  O18: (n) => `Une carte adverse au choix perd ${n} de défense au début de chacun de ses tours.`,
};

export const CARTES_OBJET: readonly CarteObjet[] = [
  { type: 'objet', id: 'O1', nom: 'Bouclier' },
  { type: 'objet', id: 'O2', nom: 'Tank' },
  { type: 'objet', id: 'O3', nom: 'Missile' },
  { type: 'objet', id: 'O4', nom: 'Rafales' },
  { type: 'objet', id: 'O5', nom: 'ONU' },
  { type: 'objet', id: 'O6', nom: 'Appel' },
  { type: 'objet', id: 'O7', nom: 'Libre échange' },
  { type: 'objet', id: 'O8', nom: 'Gaz hallucinogène' },
  { type: 'objet', id: 'O9', nom: 'Troupes médicales' },
  { type: 'objet', id: 'O10', nom: 'Inoffensif' },
  { type: 'objet', id: 'O11', nom: 'Bloqueur' },
  { type: 'objet', id: 'O12', nom: 'Usine' },
  { type: 'objet', id: 'O13', nom: 'Usine à bouclier' },
  { type: 'objet', id: 'O14', nom: 'Médecin actif' },
  { type: 'objet', id: 'O15', nom: 'Médecin passif' },
  { type: 'objet', id: 'O16', nom: 'Come back' },
  { type: 'objet', id: 'O17', nom: 'Retour à l’envoyeur' },
  { type: 'objet', id: 'O18', nom: 'Gaz lacrymogène' },
];

/**
 * Cartes spéciales : elles ne se posent pas, elles s'utilisent en combat comme un objet, mais prennent 2 places
 * d'objets. Elles ont leur page dans l'album et ne comptent pas dans sa progression.
 * Pour en ajouter une : une ligne ici, son dessin (SymboleObjet) et son effet (features/jeu/moteur).
 */
export type IdSpeciale = 'S1' | 'S2' | 'S3' | 'S4';

/** Tout ce qui s'utilise en combat : objets et cartes spéciales. */
export type IdUtilisable = IdObjet | IdSpeciale;

export type CarteSpeciale = {
  type: 'speciale';
  /** Numéro dans l'album (S : spéciale). */
  id: IdSpeciale;
  nom: string;
  description: string;
  /** Coût en éclairs pour l'utiliser. */
  cout: number;
  /** Comment l'obtenir ; null : carte secrète, l'album n'en dit rien. */
  obtention: string | null;
};

export const BONUS_REVEILLON = 50;
export const TOURS_SANS_ECLAIRS = 2;
export const BONUS_NOUVEL_AN = 50;
/** Pièces de fin de partie multipliées par la carte Banque. */
export const FOIS_BANQUE = 2;

export const CARTES_SPECIALES: readonly CarteSpeciale[] = [
  {
    type: 'speciale',
    id: 'S1',
    nom: 'Le réveillon',
    description: `Ajoute ${BONUS_REVEILLON} de défense à toutes vos cartes du plateau.`,
    cout: 4,
    obtention: 'Terminez le puzzle de Noël (évènement passé)',
  },
  {
    type: 'speciale',
    id: 'S2',
    nom: 'Nerd originel',
    description: `L’adversaire ne gagne aucun éclair pendant ses ${TOURS_SANS_ECLAIRS} prochains tours.`,
    cout: 6,
    obtention: null,
  },
  {
    type: 'speciale',
    id: 'S3',
    nom: 'Le nouvel an',
    description: `Ajoute ${BONUS_NOUVEL_AN} d’attaque à toutes vos cartes du plateau.`,
    cout: 4,
    obtention: 'Terminez le puzzle du Nouvel An',
  },
  {
    type: 'speciale',
    id: 'S4',
    nom: 'Banque',
    description: `Si vous gagnez ce combat, il vous rapporte ${FOIS_BANQUE} fois plus de pièces.`,
    cout: 4,
    obtention: null,
  },
];

const SPECIALE_PAR_ID = new Map<string, CarteSpeciale>(CARTES_SPECIALES.map((c) => [c.id, c]));
export const specialeParId = (id: string): CarteSpeciale | undefined => SPECIALE_PAR_ID.get(id);
export const estCarteSpeciale = (id: string): id is IdSpeciale => SPECIALE_PAR_ID.has(id);

const PAR_ID = new Map<string, CarteObjet>(CARTES_OBJET.map((o) => [o.id, o]));
export const objetParId = (id: string): CarteObjet | undefined => PAR_ID.get(id);
export const estCarteObjet = (id: string): id is IdObjet => PAR_ID.has(id);

/** Objet ou carte spéciale. */
export const utilisableParId = (id: IdUtilisable): CarteObjet | CarteSpeciale => (PAR_ID.get(id) ?? SPECIALE_PAR_ID.get(id))!;
export const estUtilisable = (id: string): id is IdUtilisable => PAR_ID.has(id) || SPECIALE_PAR_ID.has(id);
/** Effet d'un objet à ce nombre d'étoiles, ou d'une carte spéciale (elle n'a pas d'étoiles). */
export const effetDe = (id: IdUtilisable, etoiles = 0): string =>
  estCarteObjet(id) ? DESCRIPTIONS[id](puissance(id, etoiles)) : SPECIALE_PAR_ID.get(id)!.description;
/** Coût en éclairs pour utiliser un objet ou une carte spéciale. */
export const coutUtilisation = (id: IdUtilisable): number => SPECIALE_PAR_ID.get(id)?.cout ?? COUT_OBJET;
/** Places prises parmi celles des objets : 2 pour une carte spéciale. */
export const placesDe = (id: IdUtilisable): number => (SPECIALE_PAR_ID.has(id) ? OBJETS_PAR_PARTIE : 1);

/** Ajoute `id` à ce qu'on emporte ; s'il manque de la place, les plus anciens laissent la leur. */
export function emporter(actuels: readonly IdUtilisable[], id: IdUtilisable, places: number): IdUtilisable[] {
  const suite = [...actuels.filter((o) => o !== id), id];
  while (placesPrises(suite) > places) suite.shift();
  return suite;
}

export const placesPrises = (ids: readonly IdUtilisable[]): number => ids.reduce((s, o) => s + placesDe(o), 0);

/** Ce qui tient dans `places` : les derniers choisis d'abord (campagne : 2 places, même avec 3 objets choisis). */
export const limiterObjets = (ids: readonly IdUtilisable[], places: number): IdUtilisable[] =>
  ids.reduce<IdUtilisable[]>((garde, id) => emporter(garde, id, places), []);
