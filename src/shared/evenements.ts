/**
 * Événements signés par le serveur et gardés par le navigateur, partagés avec api/ (imports en .js) :
 * leurs types, leur forme et leur recopie champ par champ dans un ordre fixe (le fichier d'export
 * est écrit octet pour octet). La forme ne dit rien de l'authenticité : c'est la signature qui
 * la garantit, et seul le serveur la vérifie. Ce fichier n'importe rien.
 */
export type Signe<T> = T & { sig: string };

/** Cartes tirées par le serveur pour un pack. */
export type Ouverture = { id: string; date: string; cartes: string[] };
/** Revente d'un doublon : la carte `index` de l'ouverture `ouverture`, contre `pieces` pièces. */
export type Recyclage = { id: string; date: string; ouverture: string; index: number; pays: string; pieces: number };
/** Doublons recyclés au plus par demande au serveur. */
export const RECYCLAGES_PAR_DEMANDE = 500;
/** Achat au Marché ; `ouverture` : le pack acheté (null pour un skin) ; `pieces` : celles d'une offre gratuite, absent sinon. */
export type Achat = { id: string; date: string; article: string; prix: number; ouverture: string | null; pieces?: number };
/** Récompense du jour (minuit à Paris) : des pièces ou un pack (`ouverture`). */
export type Recompense = { id: string; date: string; jour: string; lot: string; pieces: number; ouverture: string | null };
/** Palier de succès débloqué (1 Bronze à 4 Diamant) : des pièces ou un pack (`ouverture`). */
export type Succes = { id: string; date: string; succes: string; palier: number; pieces: number; ouverture: string | null };
/** Palier de la route des trophées récupéré : des pièces et/ou un pack (`ouverture`). */
export type PalierObtenu = { id: string; date: string; seuil: number; pieces: number; ouverture: string | null };
/**
 * Étoile gagnée par un objet : elle coûte `prix` pièces et des doublons de l'objet. `cartes` : les clés
 * (cleCarte) des doublons sacrifiés, choisis par le serveur.
 */
export type Amelioration = { id: string; date: string; objet: string; etoiles: number; prix: number; cartes: string[] };
/** Quête du jour (minuit à Paris) réussie : des pièces ou un pack (`ouverture`). */
export type QueteFinie = { id: string; date: string; jour: string; quete: string; pieces: number; ouverture: string | null };
/** Début signé d'une partie contre le bot. */
export type JetonPartie = { id: string; date: string };
/**
 * Partie contre le bot sans résultat enregistré, avec ce que sa défaite coûterait. `finie` : partie perdue ou
 * abandonnée dont la défaite n'est pas encore enregistrée (connexion coupée).
 */
export type PartieEnCours = { jeton: Signe<JetonPartie>; perdues: number; adversesVivantes: number; finie?: true };
/** Début signé d'un niveau de campagne. */
export type JetonNiveau = JetonPartie & { niveau: number };
/** Victoire contre le bot : un super pack, des pièces par carte en vie, des trophées (absents des plus anciennes). */
export type Victoire = {
  id: string;
  date: string;
  partie: string;
  debut: string;
  ouverture: string;
  pieces: number;
  trophees?: number;
  /** Carte Banque utilisée : pièces doublées. */
  banque?: true;
  /** Taille du deck joué (absente avant la 1.5.0 : 5). */
  cartes?: number;
  /** Étoiles de l'Inde, en vie sur le plateau à la fin : pièces en plus (absent : sans son talent). */
  inde?: number;
  /** De même pour Londres : trophées en plus, compris dans `trophees`. */
  londres?: number;
  /** De même pour Séoul : pack en plus, dont l'ouverture est `packSeoul`. */
  seoul?: number;
  packSeoul?: string;
};
/** Défaite contre le bot : trophées perdus (nombre négatif). */
export type Defaite = { id: string; date: string; partie: string; debut: string; trophees: number };
/** Niveau de campagne réussi : la première victoire rapporte pièces et parfois un pack, les suivantes des étoiles. */
export type Niveau = {
  id: string;
  date: string;
  partie: string;
  debut: string;
  niveau: number;
  pieces: number;
  ouverture: string | null;
  /** 1 à 3 (absent des niveaux réussis avant les étoiles : 1). */
  etoiles?: number;
  /** Carte Banque utilisée : pièces doublées. */
  banque?: true;
  /** Étoiles de l'Inde, en vie sur le plateau à la fin (absent : sans son talent). */
  inde?: number;
};

export type OuvertureSignee = Signe<Ouverture>;
export type RecyclageSigne = Signe<Recyclage>;
export type AchatSigne = Signe<Achat>;
export type RecompenseSignee = Signe<Recompense>;
export type VictoireSignee = Signe<Victoire>;
export type DefaiteSignee = Signe<Defaite>;
export type NiveauSigne = Signe<Niveau>;
export type SuccesSigne = Signe<Succes>;
export type PalierSigne = Signe<PalierObtenu>;
export type AmeliorationSignee = Signe<Amelioration>;
export type QueteSignee = Signe<QueteFinie>;

/** Tout ce que le joueur a gagné ou dépensé, hors packs ouverts. */
export type Historique = {
  recyclages: RecyclageSigne[];
  achats: AchatSigne[];
  recompenses: RecompenseSignee[];
  victoires: VictoireSignee[];
  defaites: DefaiteSignee[];
  niveaux: NiveauSigne[];
  succes: SuccesSigne[];
  /** Paliers récupérés sur la route des trophées. */
  route: PalierSigne[];
  /** Étoiles des objets. */
  ameliorations: AmeliorationSignee[];
  /** Quêtes du jour réussies. */
  quetes: QueteSignee[];
};

// --- Forme ---

type Champ = (v: unknown) => boolean;
/** Champs d'un événement, dans l'ordre où ils sont écrits. */
export type Forme<T> = { readonly [K in keyof T]-?: Champ };

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
export const texte: Champ = (v) => typeof v === 'string';
export const instant: Champ = (v) => typeof v === 'string' && ISO.test(v);
export const entier: Champ = (v) => Number.isInteger(v);
const jourParis: Champ = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const vrai: Champ = (v) => v === true;
const etoilesUltime: Champ = (v) => v === 1 || v === 2 || v === 3;
const texteOuNull: Champ = (v) => v === null || typeof v === 'string';
export const optionnel =
  (champ: Champ): Champ =>
  (v) =>
    v === undefined || champ(v);

export const OUVERTURE: Forme<Ouverture> = {
  id: texte,
  date: instant,
  cartes: (v) => Array.isArray(v) && v.length > 0 && v.every(texte),
};
export const RECYCLAGE: Forme<Recyclage> = { id: texte, date: instant, ouverture: texte, index: entier, pays: texte, pieces: entier };
export const ACHAT: Forme<Achat> = { id: texte, date: instant, article: texte, prix: entier, ouverture: texteOuNull, pieces: optionnel(entier) };
export const RECOMPENSE: Forme<Recompense> = {
  id: texte,
  date: instant,
  jour: jourParis,
  lot: texte,
  pieces: entier,
  ouverture: texteOuNull,
};
export const SUCCES: Forme<Succes> = { id: texte, date: instant, succes: texte, palier: entier, pieces: entier, ouverture: texteOuNull };
export const ROUTE: Forme<PalierObtenu> = { id: texte, date: instant, seuil: entier, pieces: entier, ouverture: texteOuNull };
export const AMELIORATION: Forme<Amelioration> = {
  id: texte,
  date: instant,
  objet: texte,
  etoiles: entier,
  prix: entier,
  cartes: (v) => Array.isArray(v) && v.length > 0 && v.every((c) => typeof c === 'string' && /^[0-9a-f]{12}-\d{1,2}$/.test(c)),
};
export const QUETE: Forme<QueteFinie> = { id: texte, date: instant, jour: jourParis, quete: texte, pieces: entier, ouverture: texteOuNull };
export const JETON_PARTIE: Forme<JetonPartie> = { id: texte, date: instant };
export const JETON_NIVEAU: Forme<JetonNiveau> = { id: texte, date: instant, niveau: entier };
export const VICTOIRE: Forme<Victoire> = {
  id: texte,
  date: instant,
  partie: texte,
  debut: instant,
  ouverture: texte,
  pieces: entier,
  trophees: optionnel(entier),
  banque: optionnel(vrai),
  cartes: optionnel((v) => v === 6),
  inde: optionnel(etoilesUltime),
  londres: optionnel(etoilesUltime),
  seoul: optionnel(etoilesUltime),
  packSeoul: optionnel(texte),
};
export const DEFAITE: Forme<Defaite> = { id: texte, date: instant, partie: texte, debut: instant, trophees: entier };
export const NIVEAU: Forme<Niveau> = {
  id: texte,
  date: instant,
  partie: texte,
  debut: instant,
  niveau: entier,
  pieces: entier,
  ouverture: texteOuNull,
  etoiles: optionnel(entier),
  banque: optionnel(vrai),
  inde: optionnel(etoilesUltime),
};

/** Recopie les champs de la forme dans son ordre (un champ optionnel absent reste absent), signature en dernier. */
export function recopier<T>(forme: Forme<T>, e: Signe<T>): Signe<T> {
  const copie: Record<string, unknown> = {};
  for (const cle of Object.keys(forme)) {
    const v = (e as Record<string, unknown>)[cle];
    if (v !== undefined) copie[cle] = v;
  }
  return { ...copie, sig: e.sig } as Signe<T>;
}

/** Lit un événement signé : null si un champ ou la signature manque ou n'a pas la bonne forme. */
export function lireSigne<T>(forme: Forme<T>, v: unknown): Signe<T> | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null;
  const objet = v as Record<string, unknown>;
  if (typeof objet.sig !== 'string') return null;
  for (const [cle, valide] of Object.entries(forme) as [string, Champ][]) if (!valide(objet[cle])) return null;
  return recopier(forme, objet as Signe<T>);
}

/** Lit une liste d'événements : null si ce n'est pas une liste ou si un seul élément est invalide. */
export function lireListeSignee<T>(forme: Forme<T>, v: unknown): Signe<T>[] | null {
  if (!Array.isArray(v)) return null;
  const liste: Signe<T>[] = [];
  for (const e of v as unknown[]) {
    const lu = lireSigne(forme, e);
    if (!lu) return null;
    liste.push(lu);
  }
  return liste;
}

/** Lecture stricte d'une partie en cours, recopiée dans un ordre fixe : null si elle n'a pas la bonne forme. */
export function lirePartieEnCours(v: unknown): PartieEnCours | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null;
  const p = v as Record<string, unknown>;
  const jeton = lireSigne(JETON_PARTIE, p.jeton);
  const compte = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;
  if (!jeton || !compte(p.perdues) || !compte(p.adversesVivantes) || (p.finie !== undefined && p.finie !== true)) return null;
  return { jeton, perdues: p.perdues, adversesVivantes: p.adversesVivantes, ...(p.finie === true && { finie: true as const }) };
}

/** Ordre chronologique stable des événements. */
export const parDate = (a: { date: string; id: string }, b: { date: string; id: string }): number =>
  a.date.localeCompare(b.date) || a.id.localeCompare(b.id);

/** Une carte n'est recyclée qu'une fois : sa clé est son ouverture et sa position. */
export const cleCarte = (ouverture: string, index: number): string => `${ouverture}-${index}`;
