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
   
    description: `Inflige ${DEGATS_RAFALES} de dégâts à toutes les cartes du plateau, les vôtres comprises.`,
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

const PAR_ID = new Map<string, CarteObjet>(CARTES_OBJET.map((o) => [o.id, o]));
export const objetParId = (id: string): CarteObjet | undefined => PAR_ID.get(id);
export const estCarteObjet = (id: string): id is IdObjet => PAR_ID.has(id);
