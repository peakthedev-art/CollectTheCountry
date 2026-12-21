/**
 * Données du joueur dans localStorage « pays-collection », exposées par un store observable
 * (à lire avec useSyncExternalStore). On ne stocke que des événements signés ; le reste s'en déduit.
 */
import {
  ACHAT,
  DEFAITE,
  JETON_PARTIE,
  lireSigne,
  NIVEAU,
  OUVERTURE,
  RECOMPENSE,
  RECYCLAGE,
  SUCCES,
  VICTOIRE,
  cleCarte,
  type Forme,
  type Historique,
  type JetonPartie,
  type OuvertureSignee,
  type RecyclageSigne,
  type Signe,
} from '@/shared/evenements';
import { estCarteObjet, OBJETS_PAR_PARTIE, type IdObjet } from '@/entities/pays/objets';
import { etatValide, type EtatPacksSigne } from '@/shared/packs';
import { PRENOM_MAX } from '@/shared/format';

const CLE_STOCKAGE = 'pays-collection';

export type Theme = 'sombre' | 'clair';
export type Profil = { prenom: string; theme: Theme };

/** Nombre de decks et de cartes par deck pour jouer. */
export const NOMBRE_DECKS = 3;
export const CARTES_PAR_DECK = 5;

/** Ce qui s'exporte : le profil, la réserve de packs, les ouvertures et l'historique signés. */
type DonneesExportees = Historique & {
  profil: Profil;
  packs: EtatPacksSigne | null;
  ouvertures: OuvertureSignee[];
};

export type DonneesJoueur = DonneesExportees & {
  /** Skin choisi pour les packs (préférence de cet appareil, non exportée). */
  skinPack: string | null;
  /** Fond du site choisi (préférence de cet appareil, non exportée). */
  fondSite: string | null;
  /** 3 decks de 5 pays (identifiants) pour jouer, et celui utilisé ; préférences non exportées. */
  decks: string[][];
  deckActif: number;
  /** Objets emportés en combat (2 au plus) ; préférence non exportée. */
  objetsChoisis: IdObjet[];
  /** Sons des packs ; préférence de cet appareil, non exportée. */
  sons: boolean;
  /** Date (serveur) de la dernière ouverture déjà vue dans l'album ; non exportée. */
  albumVu: string | null;
  /** Gestes sans trace signée, pour les succès « Nerd originel » ; non exportés. */
  decouvertes: Decouvertes;
  /** Partie contre le bot pas encore finie : comptée comme une défaite si on la quitte ; non exportée. */
  partieEnCours: PartieEnCours | null;
  /** Partie guidée déjà faite (ou passée) : plus de bulles d'aide ; non exportée. */
  guideVu: boolean;
};

export type PartieEnCours = { jeton: Signe<JetonPartie>; perdues: number; adversesVivantes: number };

export type Decouvertes = { apropos: boolean; decor: boolean; themes: Theme[] };

export const DONNEES_INITIALES: DonneesJoueur = {
  profil: { prenom: '', theme: 'sombre' },
  packs: null,
  ouvertures: [],
  recyclages: [],
  achats: [],
  recompenses: [],
  victoires: [],
  defaites: [],
  niveaux: [],
  succes: [],
  skinPack: null,
  fondSite: null,
  decks: [[], [], []],
  deckActif: 0,
  objetsChoisis: [],
  sons: true,
  albumVu: null,
  decouvertes: { apropos: false, decor: false, themes: [] },
  partieEnCours: null,
  guideVu: false,
};

/** Garde les événements bien formés d'une liste (l'authenticité, elle, est vérifiée par le serveur). */
function lisibles<T>(forme: Forme<T>, v: unknown): Signe<T>[] {
  if (!Array.isArray(v)) return [];
  return v.map((e) => lireSigne(forme, e)).filter((e): e is Signe<T> => e !== null);
}

function lireDecouvertes(v: unknown): Decouvertes {
  const d = (typeof v === 'object' && v !== null ? v : {}) as Partial<Record<keyof Decouvertes, unknown>>;
  const themes = Array.isArray(d.themes) ? d.themes : [];
  return {
    apropos: d.apropos === true,
    decor: d.decor === true,
    themes: (['sombre', 'clair'] as const).filter((t) => themes.includes(t)),
  };
}

function lirePartieEnCours(v: unknown): PartieEnCours | null {
  if (typeof v !== 'object' || v === null) return null;
  const p = v as Record<string, unknown>;
  const jeton = lireSigne(JETON_PARTIE, p.jeton);
  const entier = (n: unknown) => (Number.isInteger(n) && (n as number) >= 0 ? (n as number) : 0);
  return jeton ? { jeton, perdues: entier(p.perdues), adversesVivantes: entier(p.adversesVivantes) } : null;
}

function lireDecks(v: unknown): string[][] {
  const decks = Array.isArray(v) ? v : [];
  return Array.from({ length: NOMBRE_DECKS }, (_, i) => {
    const d: unknown = decks[i];
    return Array.isArray(d) ? [...new Set(d.filter((x): x is string => typeof x === 'string'))].slice(0, CARTES_PAR_DECK) : [];
  });
}

function lireObjets(v: unknown): IdObjet[] {
  const ids = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  return [...new Set(ids.filter(estCarteObjet))].slice(0, OBJETS_PAR_PARTIE);
}

/** Lecture tolérante : une donnée illisible retombe sur les valeurs par défaut. */
export function lireDonnees(texte: string | null): DonneesJoueur {
  if (!texte) return DONNEES_INITIALES;
  try {
    const brut = JSON.parse(texte) as Record<string, unknown> | null;
    if (typeof brut !== 'object' || brut === null) return DONNEES_INITIALES;
    const profil = (brut.profil ?? {}) as Partial<Profil>;
    const packs = brut.packs as EtatPacksSigne | null;
    const deckActif = brut.deckActif;
    return {
      profil: {
        prenom: typeof profil.prenom === 'string' ? profil.prenom.slice(0, PRENOM_MAX) : '',
        theme: profil.theme === 'clair' ? 'clair' : 'sombre',
      },
      packs: etatValide(packs) && typeof packs.sig === 'string' ? packs : null,
      ouvertures: lisibles(OUVERTURE, brut.ouvertures),
      recyclages: lisibles(RECYCLAGE, brut.recyclages),
      achats: lisibles(ACHAT, brut.achats),
      recompenses: lisibles(RECOMPENSE, brut.recompenses),
      victoires: lisibles(VICTOIRE, brut.victoires),
      defaites: lisibles(DEFAITE, brut.defaites),
      niveaux: lisibles(NIVEAU, brut.niveaux),
      succes: lisibles(SUCCES, brut.succes),
      skinPack: typeof brut.skinPack === 'string' ? brut.skinPack : null,
      fondSite: typeof brut.fondSite === 'string' ? brut.fondSite : null,
      decks: lireDecks(brut.decks),
      deckActif: Number.isInteger(deckActif) && (deckActif as number) >= 0 && (deckActif as number) < NOMBRE_DECKS ? (deckActif as number) : 0,
      objetsChoisis: lireObjets(brut.objetsChoisis),
      sons: brut.sons !== false,
      albumVu: typeof brut.albumVu === 'string' ? brut.albumVu : null,
      decouvertes: lireDecouvertes(brut.decouvertes),
      partieEnCours: lirePartieEnCours(brut.partieEnCours),
      // Joueurs d'avant la partie guidée : déjà une partie jouée, pas de guide.
      guideVu:
        brut.guideVu === true ||
        (brut.guideVu === undefined &&
          [brut.victoires, brut.defaites].some((liste) => Array.isArray(liste) && liste.length > 0)),
    };
  } catch {
    return DONNEES_INITIALES;
  }
}

// --- Store observable ---

type Ecouteur = () => void;
const ecouteurs = new Set<Ecouteur>();
let instantane: DonneesJoueur | null = null;

function stockage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function obtenirDonnees(): DonneesJoueur {
  instantane ??= lireDonnees(stockage()?.getItem(CLE_STOCKAGE) ?? null);
  return instantane;
}

function notifier(): void {
  for (const ecouteur of ecouteurs) ecouteur();
}

function ecrireDonnees(donnees: DonneesJoueur): void {
  instantane = donnees;
  stockage()?.setItem(CLE_STOCKAGE, JSON.stringify(donnees));
  notifier();
}

const modifier = (modif: Partial<DonneesJoueur>): void => ecrireDonnees({ ...obtenirDonnees(), ...modif });

export function abonner(ecouteur: Ecouteur): () => void {
  ecouteurs.add(ecouteur);
  return () => {
    ecouteurs.delete(ecouteur);
  };
}

// Un autre onglet a modifié les données : on relit.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (evenement) => {
    if (evenement.key === CLE_STOCKAGE || evenement.key === null) {
      instantane = null;
      notifier();
    }
  });
}

// --- Événements signés reçus du serveur ---

/** État de la réserve reçu du serveur (nouveau joueur). */
export const definirPacks = (packs: EtatPacksSigne): void => modifier({ packs });

/**
 * Enregistre une ouverture de pack gratuit et le nouvel état de la réserve en une seule écriture :
 * le pack n'est retiré que lorsque ses cartes signées sont enregistrées.
 */
/**
 * Enregistre un pack gratuit et la nouvelle réserve. `base` : la réserve envoyée au serveur ; si elle a
 * déjà servi à une autre ouverture (demandes simultanées), celle-ci est refusée (`false`) : une réserve
 * ne paie qu'un pack. Le serveur, sans mémoire, ne peut pas le voir ; l'export le refuserait.
 */
export function enregistrerOuverture(ouverture: OuvertureSignee, packs: EtatPacksSigne, base: EtatPacksSigne): boolean {
  const actuelles = obtenirDonnees();
  if (actuelles.ouvertures.some((o) => o.id === ouverture.id)) return true;
  if (actuelles.packs?.sig !== base.sig) return false;
  ecrireDonnees({ ...actuelles, packs, ouvertures: [...actuelles.ouvertures, ouverture] });
  return true;
}

/**
 * Enregistre un événement signé (ignoré s'il est déjà là) et, s'il en a un, l'ouverture de son pack,
 * en une seule écriture.
 */
export function enregistrer<K extends keyof Historique>(
  liste: K,
  evenement: Historique[K][number],
  ouverture: OuvertureSignee | null = null,
): void {
  const actuelles = obtenirDonnees();
  const evenements = actuelles[liste] as { id: string }[];
  if (evenements.some((e) => e.id === evenement.id)) return;
  ecrireDonnees({
    ...actuelles,
    [liste]: [...evenements, evenement],
    ouvertures: ouverture ? [...actuelles.ouvertures, ouverture] : actuelles.ouvertures,
  });
}

/** Enregistre des reventes signées en une seule écriture (une carte déjà recyclée est ignorée). */
export function enregistrerRecyclages(recyclages: readonly RecyclageSigne[]): void {
  const actuelles = obtenirDonnees();
  const vues = new Set(actuelles.recyclages.map((r) => cleCarte(r.ouverture, r.index)));
  const nouveaux = recyclages.filter((r) => {
    const carte = cleCarte(r.ouverture, r.index);
    if (vues.has(carte)) return false;
    vues.add(carte);
    return true;
  });
  if (nouveaux.length > 0) ecrireDonnees({ ...actuelles, recyclages: [...actuelles.recyclages, ...nouveaux] });
}

// --- Préférences ---

export function modifierProfil(modif: Partial<Profil>): void {
  modifier({ profil: { ...obtenirDonnees().profil, ...modif } });
}

/** Remplace le contenu d'un deck (5 pays différents au plus). */
export function definirDeck(index: number, cartes: string[]): void {
  const decks = obtenirDonnees().decks.map((d, i) => (i === index ? [...new Set(cartes)].slice(0, CARTES_PAR_DECK) : d));
  modifier({ decks });
}

export function choisirDeck(index: number): void {
  if (index >= 0 && index < NOMBRE_DECKS) modifier({ deckActif: index });
}

/** Ajoute ou retire un objet emporté ; au-delà du maximum, il remplace le plus ancien. */
export function basculerObjet(id: IdObjet): void {
  const actuels = obtenirDonnees().objetsChoisis;
  modifier({ objetsChoisis: actuels.includes(id) ? actuels.filter((o) => o !== id) : [...actuels, id].slice(-OBJETS_PAR_PARTIE) });
}

export const activerSons = (sons: boolean): void => modifier({ sons });

export const choisirSkinPack = (skin: string): void => modifier({ skinPack: skin });

export const choisirFondSite = (fond: string): void => modifier({ fondSite: fond });

/** Les cartes obtenues jusqu'à `date` ne portent plus le reflet « Nouveau » dans l'album. */
export function marquerAlbumVu(date: string | null): void {
  if (obtenirDonnees().albumVu !== date) modifier({ albumVu: date });
}

/** Partie contre le bot en cours (null : aucune), avec ce qu'elle coûterait si elle était abandonnée maintenant. */
export function noterPartieEnCours(partie: PartieEnCours | null): void {
  const actuelle = obtenirDonnees().partieEnCours;
  const identique =
    actuelle === partie ||
    (actuelle &&
      partie &&
      actuelle.jeton.id === partie.jeton.id &&
      actuelle.perdues === partie.perdues &&
      actuelle.adversesVivantes === partie.adversesVivantes);
  if (!identique) modifier({ partieEnCours: partie });
}

/** Partie guidée faite ou passée (`false` : la rejouer au prochain lancement). */
export function noterGuide(vu: boolean): void {
  if (obtenirDonnees().guideVu !== vu) modifier({ guideVu: vu });
}

/** Note une découverte (page À propos lue, décoration des packs changée). */
export function noterDecouverte(nom: 'apropos' | 'decor'): void {
  const { decouvertes } = obtenirDonnees();
  if (!decouvertes[nom]) modifier({ decouvertes: { ...decouvertes, [nom]: true } });
}

/** Note un thème affiché (les deux essayés : succès). */
export function noterTheme(theme: Theme): void {
  const { decouvertes } = obtenirDonnees();
  if (!decouvertes.themes.includes(theme)) modifier({ decouvertes: { ...decouvertes, themes: [...decouvertes.themes, theme] } });
}

/** Curiosités envoyées au serveur pour les succès « Nerd originel ». */
export function curiosites(d: DonneesJoueur = obtenirDonnees()): { prenom: boolean; apropos: boolean; themes: boolean; decor: boolean } {
  return {
    prenom: d.profil.prenom.trim() !== '',
    apropos: d.decouvertes.apropos,
    themes: d.decouvertes.themes.length === 2,
    decor: d.decouvertes.decor,
  };
}

// --- Import et effacement ---

/** Remplace toutes les données (import) : tout ou rien ; les préférences de l'appareil repartent à zéro. */
export function remplacerDonnees(d: DonneesExportees): void {
  ecrireDonnees({
    ...DONNEES_INITIALES,
    profil: { prenom: d.profil.prenom, theme: d.profil.theme },
    packs: d.packs,
    ouvertures: d.ouvertures,
    recyclages: d.recyclages,
    achats: d.achats,
    recompenses: d.recompenses,
    victoires: d.victoires,
    defaites: d.defaites,
    niveaux: d.niveaux,
    succes: d.succes,
    guideVu: d.victoires.length + d.defaites.length > 0,
  });
}

/** Efface tout : le joueur repart comme un nouveau joueur. */
export function effacerDonnees(): void {
  instantane = DONNEES_INITIALES;
  stockage()?.removeItem(CLE_STOCKAGE);
  notifier();
}
