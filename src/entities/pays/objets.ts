/**
 * Cartes objets, partagées entre le site et api/ (imports avec extension .js).
 * Elles se trouvent dans les packs qui peuvent muter (6 % par carte, pack muté ou non), se rangent à la dernière page de
 * l'album et servent une fois chacune par combat (effets : features/jeu/moteur). Utilisé, un objet reste
 * mort dans la défausse jusqu'à la fin du combat ; le joueur garde toujours sa carte dans sa collection.
 */
export type IdObjet = 'O1' | 'O2' | 'O3' | 'O4' | 'O5' | 'O6' | 'O7' | 'O8' | 'O9';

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

/** Objets emportés en combat, au plus. */
export const OBJETS_PAR_PARTIE = 2;

/**
 * Étoiles d'un objet, de 0 à 5 : plus il en a, plus il est fort. Elles s'achètent sur la page de l'objet
 * (doublons sacrifiés et pièces, voir AMELIORATIONS). Les doublons, eux, n'ont pas d'étoile.
 */
export const ETOILES_OBJET_MAX = 5;

/** Étoiles de chaque objet amélioré (absent : 0). */
export type EtoilesObjets = Partial<Record<IdObjet, number>>;

/** Coût pour passer à 1, 2… 5 étoiles : la carte elle-même reste, `doublons` sont sacrifiés. */
export const AMELIORATIONS: readonly { pieces: number; doublons: number }[] = [
  { pieces: 1000, doublons: 2 },
  { pieces: 2500, doublons: 4 },
  { pieces: 4500, doublons: 6 },
  { pieces: 6000, doublons: 8 },
  { pieces: 7500, doublons: 10 },
];

/** Force de chaque objet à 0, 1… 5 étoiles, reprise par le moteur et par les descriptions (points, ou % pour O6, O7 et O9). */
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
};

export const puissance = (id: IdObjet, etoiles = 0): number => PUISSANCES[id][Math.min(ETOILES_OBJET_MAX, Math.max(0, etoiles))]!;

const DESCRIPTIONS: Record<IdObjet, (force: number) => string> = {
  O1: (n) => `Ajoute ${n} de défense à une de vos cartes posées.`,
  O2: (n) => `Ajoute ${n} d’attaque à une de vos cartes posées.`,
  O3: (n) => `Inflige ${n} de dégâts à une carte adverse au choix, en défense ou en attaque.`,
  O4: (n) => `Inflige ${n} de dégâts à toutes les cartes adverses du plateau.`,
  O5: (n) => `Déplace jusqu’à ${n} dégâts d’une de vos cartes vers une autre de vos cartes.`,
  O6: (n) => `Échange votre main avec votre défausse. Les cartes reprises ont ${n} % de leur défense.`,
  O7: (n) => `Échange une de vos cartes du plateau avec une carte adverse, qui arrive avec ${n} % de la défense qu’il lui reste, sans ses bonus.`,
  O8: (n) =>
    `Inverse les défenseurs et les attaquants adverses${n > 0 ? ` et leur inflige ${n} de dégâts` : ''}. Inefficace s’il y a plus de 2 attaquants.`,
  O9: (n) => `Prend une carte de votre défausse et la pose sur le plateau avec ${n} % de sa défense.`,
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
];

/**
 * Cartes spéciales : elles ne se posent pas, elles s'utilisent en combat comme un objet, mais prennent à elles
 * seules les 2 places d'objets. Elles ont leur page dans l'album et ne comptent pas dans sa progression.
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
/** Places prises parmi celles des objets. */
export const placesDe = (id: IdUtilisable): number => (SPECIALE_PAR_ID.has(id) ? OBJETS_PAR_PARTIE : 1);

/** Ajoute `id` à ce qu'on emporte ; s'il manque de la place, les plus anciens laissent la leur. */
export function emporter(actuels: readonly IdUtilisable[], id: IdUtilisable): IdUtilisable[] {
  const suite = [...actuels.filter((o) => o !== id), id];
  while (suite.reduce((s, o) => s + placesDe(o), 0) > OBJETS_PAR_PARTIE) suite.shift();
  return suite;
}
