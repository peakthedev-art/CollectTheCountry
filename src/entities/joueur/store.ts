/**
 * Données du joueur dans localStorage « pays-collection », exposées par un store observable
 * (à lire avec useSyncExternalStore). On ne stocke que des événements signés ; le reste s'en déduit.
 */
import {
  ACHAT,
  AMELIORATION,
  DEFAITE,
  JETON_PARTIE,
  lireSigne,
  NIVEAU,
  OUVERTURE,
  QUETE,
  RECOMPENSE,
  RECYCLAGE,
  ROUTE,
  SUCCES,
  VICTOIRE,
  cleCarte,
  type AmeliorationSignee,
  type Forme,
  type Historique,
  type OuvertureSignee,
  type PartieEnCours,
  type RecyclageSigne,
  type Signe,
} from '@/shared/evenements';
import { emporter, estUtilisable, limiterObjets, placesObjets, type IdUtilisable } from '@/entities/pays/objets';
import { etatValide, type EtatPacksSigne } from '@/shared/packs';
import { PRENOM_MAX } from '@/shared/format';
import { CARTES_DECK_MAX, NOMBRE_DECKS, type Preferences } from '@/shared/preferences';
import type { ContenuFichier } from '@/shared/signature/fichier';

const CLE_STOCKAGE = 'pays-collection';

export type Theme = 'sombre' | 'clair';
export type Profil = { prenom: string; theme: Theme };

export { NOMBRE_DECKS };

/** Le profil, la réserve de packs, les ouvertures et l'historique signés ; s'exporte avec les préférences. */
type DonneesExportees = Historique & {
  profil: Profil;
  packs: EtatPacksSigne | null;
  ouvertures: OuvertureSignee[];
};

export type DonneesJoueur = DonneesExportees & {
  /** Skin choisi pour les packs. */
  skinPack: string | null;
  /** Fond du site choisi. */
  fondSite: string | null;
  /** Skin choisi pour les cartes. */
  skinCarte: string | null;
  /** 3 decks de 5 ou 6 cartes (identifiants) pour jouer, et celui utilisé. */
  decks: string[][];
  deckActif: number;
  /** Emportés en combat : 3 places au plus (2 pour une carte spéciale). */
  objetsChoisis: IdUtilisable[];
  /** De même en campagne, qui garde 2 places (null : les mêmes que contre le bot). */
  objetsCampagne: IdUtilisable[] | null;
  /** Sons du jeu. */
  sons: boolean;
  /** Date (serveur) de la dernière ouverture déjà vue dans l'album. */
  albumVu: string | null;
  /** De même pour l'album des capitales. */
  capitalesVues: string | null;
  /** Gestes sans trace signée, pour les succès « Nerd originel ». */
  decouvertes: Decouvertes;
  /** Partie contre le bot pas encore finie : comptée comme une défaite si on la quitte. */
  partieEnCours: PartieEnCours | null;
  /** Partie guidée déjà faite (ou passée) : plus de bulles d'aide. */
  guideVu: boolean;
};

type Aucune<T extends never> = T;
/** Rien n'est oublié dans l'export : une donnée ajoutée à DonneesJoueur mais absente du fichier empêche de compiler. */
export type DonneesNonExportees = Aucune<Exclude<keyof DonneesJoueur, keyof ContenuFichier | keyof Preferences>>;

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
  route: [],
  ameliorations: [],
  quetes: [],
  skinPack: null,
  fondSite: null,
  skinCarte: null,
  decks: [[], [], []],
  deckActif: 0,
  objetsChoisis: [],
  objetsCampagne: null,
  sons: true,
  albumVu: null,
  capitalesVues: null,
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
  return jeton
    ? { jeton, perdues: entier(p.perdues), adversesVivantes: entier(p.adversesVivantes), ...(p.finie === true && { finie: true as const }) }
    : null;
}

function lireDecks(v: unknown): string[][] {
  const decks = Array.isArray(v) ? v : [];
  return Array.from({ length: NOMBRE_DECKS }, (_, i) => {
    const d: unknown = decks[i];
    return Array.isArray(d) ? [...new Set(d.filter((x): x is string => typeof x === 'string'))].slice(0, CARTES_DECK_MAX) : [];
  });
}

function lireObjets(v: unknown): IdUtilisable[] {
  const ids = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  return limiterObjets([...new Set(ids.filter(estUtilisable))], placesObjets(Infinity));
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
      route: lisibles(ROUTE, brut.route),
      ameliorations: lisibles(AMELIORATION, brut.ameliorations),
      quetes: lisibles(QUETE, brut.quetes),
      skinPack: typeof brut.skinPack === 'string' ? brut.skinPack : null,
      fondSite: typeof brut.fondSite === 'string' ? brut.fondSite : null,
      skinCarte: typeof brut.skinCarte === 'string' ? brut.skinCarte : null,
      decks: lireDecks(brut.decks),
      deckActif: Number.isInteger(deckActif) && (deckActif as number) >= 0 && (deckActif as number) < NOMBRE_DECKS ? (deckActif as number) : 0,
      objetsChoisis: lireObjets(brut.objetsChoisis),
      objetsCampagne: Array.isArray(brut.objetsCampagne) ? lireObjets(brut.objetsCampagne) : null,
      sons: brut.sons !== false,
      albumVu: typeof brut.albumVu === 'string' ? brut.albumVu : null,
      capitalesVues: typeof brut.capitalesVues === 'string' ? brut.capitalesVues : null,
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

const LISTES_SIGNEES: readonly [string, Forme<never>][] = [
  ['ouvertures', OUVERTURE as Forme<never>],
  ['recyclages', RECYCLAGE as Forme<never>],
  ['achats', ACHAT as Forme<never>],
  ['recompenses', RECOMPENSE as Forme<never>],
  ['victoires', VICTOIRE as Forme<never>],
  ['defaites', DEFAITE as Forme<never>],
  ['niveaux', NIVEAU as Forme<never>],
  ['succes', SUCCES as Forme<never>],
  ['route', ROUTE as Forme<never>],
  ['ameliorations', AMELIORATION as Forme<never>],
  ['quetes', QUETE as Forme<never>],
];

/** Faux si la lecture tolérante perdrait quelque chose : JSON abîmé, liste ou événement mal formé. */
export function lisibleEnEntier(texte: string | null): boolean {
  if (texte === null) return true;
  try {
    const brut = JSON.parse(texte) as Record<string, unknown> | null;
    if (typeof brut !== 'object' || brut === null || Array.isArray(brut)) return false;
    const packs = brut.packs as EtatPacksSigne | null | undefined;
    if (packs && !(etatValide(packs) && typeof packs.sig === 'string')) return false;
    return LISTES_SIGNEES.every(([cle, forme]) => {
      const v = brut[cle];
      return v === undefined || (Array.isArray(v) && lisibles(forme, v).length === v.length);
    });
  } catch {
    return false;
  }
}

// --- Store observable ---

type Ecouteur = () => void;
const ecouteurs = new Set<Ecouteur>();
let instantane: DonneesJoueur | null = null;
/** Texte du stockage dont vient l'instantané : s'il n'est plus le même, un autre onglet a écrit depuis. */
let texteConnu: string | null = null;
/** Données écrites par une version plus récente du site, inconnues ici : rendues telles quelles à l'écriture. */
let inconnues: Record<string, unknown> = {};

function lireInconnues(texte: string | null): Record<string, unknown> {
  try {
    const brut: unknown = JSON.parse(texte ?? 'null');
    if (typeof brut !== 'object' || brut === null || Array.isArray(brut)) return {};
    return Object.fromEntries(Object.entries(brut).filter(([cle]) => !(cle in DONNEES_INITIALES)));
  } catch {
    return {};
  }
}

function stockage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

// --- Sauvegarde illisible : mise de côté avant que la prochaine écriture ne la remplace ---

const CLE_COPIE = `${CLE_STOCKAGE}-illisible-`;
let illisible: 'gardee' | 'bloquee' | null = null;

/** Sauvegarde trouvée illisible : copie gardée, ou (stockage plein) écritures bloquées pour ne pas l'écraser. */
export const sauvegardeIllisible = (): 'gardee' | 'bloquee' | null => illisible;

/** Copies des sauvegardes illisibles, de la plus ancienne à la plus récente. */
export function copiesIllisibles(): { cle: string; texte: string }[] {
  const s = stockage();
  if (!s) return [];
  return Object.keys(s)
    .filter((cle) => cle.startsWith(CLE_COPIE))
    .sort()
    .map((cle) => ({ cle, texte: s.getItem(cle) ?? '' }));
}

export function supprimerCopiesIllisibles(): void {
  for (const { cle } of copiesIllisibles()) stockage()?.removeItem(cle);
  if (illisible === 'gardee') illisible = null;
  // Nouvel instantané : les pages qui montrent les copies se mettent à jour.
  instantane = { ...obtenirDonnees() };
  notifier();
}

function mettreDeCote(texte: string): void {
  try {
    if (!copiesIllisibles().some((c) => c.texte === texte)) stockage()?.setItem(CLE_COPIE + new Date().toISOString(), texte);
    illisible = 'gardee';
  } catch {
    illisible = 'bloquee';
  }
}

export function obtenirDonnees(): DonneesJoueur {
  if (!instantane) {
    const texte = stockage()?.getItem(CLE_STOCKAGE) ?? null;
    if (texte !== null && !lisibleEnEntier(texte)) mettreDeCote(texte);
    instantane = lireDonnees(texte);
    inconnues = lireInconnues(texte);
    texteConnu = texte;
  }
  return instantane;
}

function notifier(): void {
  for (const ecouteur of ecouteurs) ecouteur();
}

/**
 * Données à jour, à lire avant toute écriture : un onglet mis en veille ne reçoit pas les changements des
 * autres, et réécrire son ancienne copie effacerait des gains ou des achats.
 */
export function relire(): DonneesJoueur {
  if (instantane && illisible !== 'bloquee' && (stockage()?.getItem(CLE_STOCKAGE) ?? null) !== texteConnu) {
    instantane = null;
    obtenirDonnees();
    notifier();
  }
  return obtenirDonnees();
}

function ecrireDonnees(donnees: DonneesJoueur): void {
  instantane = donnees;
  if (illisible !== 'bloquee') {
    const texte = JSON.stringify({ ...inconnues, ...donnees });
    stockage()?.setItem(CLE_STOCKAGE, texte);
    if (stockage()) texteConnu = texte;
  }
  notifier();
}

const modifier = (modif: Partial<DonneesJoueur>): void => ecrireDonnees({ ...relire(), ...modif });

/** Une dépense à la fois, tous onglets confondus : deux achats ne se paient pas avec les mêmes pièces. */
export async function depenser<T>(achat: () => Promise<T>): Promise<T> {
  const aJour = () => {
    relire();
    return achat();
  };
  const verrous = typeof navigator === 'undefined' ? undefined : navigator.locks;
  return verrous ? await verrous.request('pays-depense', aJour) : aJour();
}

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
  // Retour sur un onglet en veille : il a pu manquer des changements.
  window.addEventListener('pageshow', () => relire());
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) relire();
  });
}

// --- Événements signés reçus du serveur ---

/** État de la réserve reçu du serveur (nouveau joueur). */
export const definirPacks = (packs: EtatPacksSigne): void => modifier({ packs });

/**
 * Enregistre un pack gratuit et la nouvelle réserve. `base` : la réserve envoyée au serveur ; si elle a
 * déjà servi à une autre ouverture (demandes simultanées), celle-ci est refusée (`false`) : une réserve
 * ne paie qu'un pack. Le serveur, sans mémoire, ne peut pas le voir ; l'export le refuserait.
 */
export function enregistrerOuverture(ouverture: OuvertureSignee, packs: EtatPacksSigne, base: EtatPacksSigne): boolean {
  const actuelles = relire();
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
  ...recues: (OuvertureSignee | null | undefined)[]
): void {
  const actuelles = relire();
  const nouvelles = recues.filter((o) => o != null);
  const ids = new Set(nouvelles.map((o) => o.id));
  const evenements = actuelles[liste] as { id: string }[];
  if (evenements.some((e) => e.id === evenement.id)) return;
  ecrireDonnees({
    ...actuelles,
    [liste]: [...evenements, evenement],
    // Un gain perdu puis récupéré redonne la même ouverture : elle remplace l'ancienne, sans doubler ses cartes.
    ouvertures: nouvelles.length > 0 ? [...actuelles.ouvertures.filter((o) => !ids.has(o.id)), ...nouvelles] : actuelles.ouvertures,
  });
}

/** Enregistre une carte offerte hors de tout pack (carte secrète) : une seule fois. */
export function enregistrerCarte(ouverture: OuvertureSignee): void {
  const { ouvertures } = relire();
  if (ouvertures.some((o) => o.id === ouverture.id)) return;
  modifier({ ouvertures: [...ouvertures, ouverture] });
}

/**
 * Enregistre l'étoile d'un objet et le sacrifice de ses doublons. `false`, sans rien changer ni dépenser, si un
 * de ces doublons vient d'être recyclé (autre onglet) : une carte ne sert qu'une fois.
 */
export function enregistrerAmelioration(amelioration: AmeliorationSignee): boolean {
  const { ameliorations, recyclages } = relire();
  if (ameliorations.some((a) => a.id === amelioration.id)) return true;
  const recyclees = new Set(recyclages.map((r) => cleCarte(r.ouverture, r.index)));
  if (amelioration.cartes.some((c) => recyclees.has(c))) return false;
  modifier({ ameliorations: [...ameliorations, amelioration] });
  return true;
}

/** Enregistre des reventes signées en une seule écriture (une carte déjà recyclée ou sacrifiée est ignorée). */
export function enregistrerRecyclages(recyclages: readonly RecyclageSigne[]): void {
  const actuelles = relire();
  const vues = new Set([...actuelles.recyclages.map((r) => cleCarte(r.ouverture, r.index)), ...actuelles.ameliorations.flatMap((a) => a.cartes)]);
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
  modifier({ profil: { ...relire().profil, ...modif } });
}

/** Remplace le contenu d'un deck (5 pays différents au plus). */
export function definirDeck(index: number, cartes: string[]): void {
  const decks = relire().decks.map((d, i) => (i === index ? [...new Set(cartes)].slice(0, CARTES_DECK_MAX) : d));
  modifier({ decks });
}

export function choisirDeck(index: number): void {
  if (index >= 0 && index < NOMBRE_DECKS) modifier({ deckActif: index });
}

/**
 * Ajoute ou retire un objet ou une carte spéciale à emporter ; sans place libre, il remplace les plus anciens.
 * `affiches` : la sélection que le joueur a sous les yeux, seule à changer. Campagne et combats contre le bot ont chacun la leur.
 */
export function basculerObjet(id: IdUtilisable, affiches: readonly IdUtilisable[], places: number, campagne: boolean): void {
  const suite = affiches.includes(id) ? affiches.filter((o) => o !== id) : emporter(affiches, id, places);
  modifier(campagne ? { objetsCampagne: suite } : { objetsChoisis: suite });
}

export const activerSons = (sons: boolean): void => modifier({ sons });

export const choisirSkinPack = (skin: string): void => modifier({ skinPack: skin });

export const choisirFondSite = (fond: string): void => modifier({ fondSite: fond });

export const choisirSkinCarte = (skin: string): void => modifier({ skinCarte: skin });

/** Les cartes obtenues jusqu'à `date` ne portent plus le reflet « Nouveau » dans l'album. */
export function marquerAlbumVu(date: string | null, livre: 'albumVu' | 'capitalesVues' = 'albumVu'): void {
  if (relire()[livre] !== date) modifier({ [livre]: date });
}

/** Partie contre le bot en cours, avec ce qu'elle coûterait si elle était abandonnée maintenant. */
export function noterPartieEnCours(partie: PartieEnCours): void {
  const actuelle = relire().partieEnCours;
  const identique =
    actuelle?.jeton.id === partie.jeton.id &&
    actuelle.perdues === partie.perdues &&
    actuelle.adversesVivantes === partie.adversesVivantes &&
    actuelle.finie === partie.finie;
  if (!identique) modifier({ partieEnCours: partie });
}

/** La partie du jeton est finie ou quittée ; celle d'un autre onglet n'est pas touchée. */
export function oublierPartie(jeton: string): void {
  if (relire().partieEnCours?.jeton.id === jeton) modifier({ partieEnCours: null });
}

/** Partie guidée faite ou passée (`false` : la rejouer au prochain lancement). */
export function noterGuide(vu: boolean): void {
  if (relire().guideVu !== vu) modifier({ guideVu: vu });
}

/** Note une découverte (page À propos lue, décoration des packs changée). */
export function noterDecouverte(nom: 'apropos' | 'decor'): void {
  const { decouvertes } = relire();
  if (!decouvertes[nom]) modifier({ decouvertes: { ...decouvertes, [nom]: true } });
}

/** Note un thème affiché (les deux essayés : succès). */
export function noterTheme(theme: Theme): void {
  const { decouvertes } = relire();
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

/** Préférences et progression annexe, telles qu'elles s'exportent. */
export function preferencesDe(d: DonneesJoueur = obtenirDonnees()): Preferences {
  const { decks, deckActif, objetsChoisis, skinPack, fondSite, sons, albumVu, decouvertes, guideVu, skinCarte, objetsCampagne, capitalesVues } = d;
  return { decks, deckActif, objetsChoisis, skinPack, fondSite, sons, albumVu, decouvertes, guideVu, skinCarte, objetsCampagne, capitalesVues };
}

/**
 * Remplace toutes les données (import) : tout ou rien. Fichier d'avant la version 9 (`preferences` null) :
 * les decks, objets et son de cet appareil restent, comme ses décorations si le fichier contient leur achat.
 */
export function remplacerDonnees(d: DonneesExportees & { preferences: Preferences | null; partieEnCours: PartieEnCours | null }): void {
  const ici = obtenirDonnees();
  const achete = (id: string | null) => (id !== null && d.achats.some((a) => a.article === id) ? id : null);
  const p: Partial<Preferences> = d.preferences ?? {
    decks: ici.decks,
    deckActif: ici.deckActif,
    objetsChoisis: ici.objetsChoisis,
    objetsCampagne: ici.objetsCampagne,
    skinPack: achete(ici.skinPack),
    fondSite: achete(ici.fondSite),
    sons: ici.sons,
    guideVu: ici.guideVu || d.victoires.length + d.defaites.length > 0,
  };
  // L'import remplace une sauvegarde illisible en connaissance de cause.
  if (illisible === 'bloquee') illisible = null;
  inconnues = {};
  ecrireDonnees({
    ...DONNEES_INITIALES,
    ...p,
    // Fichier d'avant les skins de cartes : celui d'ici reste, si le fichier contient son achat.
    skinCarte: p.skinCarte === undefined ? achete(ici.skinCarte) : p.skinCarte,
    objetsChoisis: lireObjets(p.objetsChoisis),
    objetsCampagne: p.objetsCampagne ? lireObjets(p.objetsCampagne) : null,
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
    route: d.route,
    ameliorations: d.ameliorations,
    quetes: d.quetes,
    partieEnCours: d.partieEnCours,
  });
}

/** Efface tout : le joueur repart comme un nouveau joueur. */
export function effacerDonnees(): void {
  instantane = DONNEES_INITIALES;
  inconnues = {};
  texteConnu = null;
  illisible = null;
  stockage()?.removeItem(CLE_STOCKAGE);
  supprimerCopiesIllisibles();
}
