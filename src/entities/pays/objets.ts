/**
 * Cartes objets, partagées entre le site et api/ (imports avec extension .js).
 * Elles se trouvent dans les packs qui peuvent muter (4 % par carte), se rangent à la dernière page de
 * l'album et servent une fois chacune par combat (effets : features/jeu/moteur). Utilisé, un objet reste
 * mort dans la défausse jusqu'à la fin du combat ; le joueur garde toujours sa carte dans sa collection.
 */
export type IdObjet = 'O1' | 'O2' | 'O3' | 'O4' | 'O5' | 'O6' | 'O7' | 'O8' | 'O9';

export type CarteObjet = {
  type: 'objet';
  /** Numéro dans l'album (O : objet). */
  id: IdObjet;
  nom: string;
  description: string;
};

/** Chance (en %) qu'une carte d'un pack non muté soit un objet. */
export const CHANCE_OBJET = 4;

/** Prix de revente d'un doublon d'objet. */
export const PRIX_CARTE_OBJET = 200;

/** Coût en éclairs pour utiliser un objet, quel qu'il soit. */
export const COUT_OBJET = 2;

/** Objets emportés en combat, au plus. */
export const OBJETS_PAR_PARTIE = 2;

/** Réglages des effets, repris par le moteur et par les descriptions. */
export const BONUS_BOUCLIER = 100;
export const BONUS_TANK = 100;
export const DEGATS_MISSILE = 80;
export const DEGATS_RAFALES = 30;

export const CARTES_OBJET: readonly CarteObjet[] = [
  { type: 'objet', id: 'O1', nom: 'Bouclier', description: `Ajoute ${BONUS_BOUCLIER} de défense à une de vos cartes posées.` },
  { type: 'objet', id: 'O2', nom: 'Tank', description: `Ajoute ${BONUS_TANK} d’attaque à une de vos cartes posées.` },
  {
    type: 'objet',
    id: 'O3',
    nom: 'Missile',
    description: `Inflige ${DEGATS_MISSILE} de dégâts à une carte adverse au choix, en défense ou en attaque.`,
  },
  {
    type: 'objet',
    id: 'O4',
    nom: 'Rafales',
    description: `Inflige ${DEGATS_RAFALES} de dégâts à toutes les cartes adverses du plateau.`,
  },
  { type: 'objet', id: 'O5', nom: 'ONU', description: 'Retire tous les dégâts d’une de vos cartes pour les mettre sur une autre de vos cartes.' },
  { type: 'objet', id: 'O6', nom: 'Appel', description: 'Échange les cartes de votre main avec celles de votre défausse.' },
  { type: 'objet', id: 'O7', nom: 'Libre échange', description: 'Échange une de vos cartes du plateau avec une carte adverse du plateau.' },
  {
    type: 'objet',
    id: 'O8',
    nom: 'Gaz hallucinogène',
    description: 'Inverse les défenseurs et les attaquants adverses. Inefficace si l’adversaire a plus de 2 attaquants.',
  },
  { type: 'objet', id: 'O9', nom: 'Troupes médicales', description: 'Prend une carte de votre défausse et la pose sur le plateau.' },
];

/**
 * Cartes spéciales : elles ne se posent pas, elles s'utilisent en combat comme un objet, mais prennent à elles
 * seules les 2 places d'objets. Elles ont leur page dans l'album et ne comptent pas dans sa progression.
 * Pour en ajouter une : une ligne ici, son dessin (SymboleObjet) et son effet (features/jeu/moteur).
 */
export type IdSpeciale = 'S1' | 'S2';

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

export const CARTES_SPECIALES: readonly CarteSpeciale[] = [
  {
    type: 'speciale',
    id: 'S1',
    nom: 'Le réveillon',
    description: `Ajoute ${BONUS_REVEILLON} de défense à toutes vos cartes du plateau.`,
    cout: 4,
    obtention: 'Terminez le puzzle de Noël',
  },
  {
    type: 'speciale',
    id: 'S2',
    nom: 'Nerd originel',
    description: `L’adversaire ne gagne aucun éclair pendant ses ${TOURS_SANS_ECLAIRS} prochains tours.`,
    cout: 6,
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
