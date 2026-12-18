/**
 * Données du joueur dans localStorage « pays-collection », exposées par un store observable
 * (à lire avec useSyncExternalStore). On ne stocke que des événements signés ; le reste s'en déduit.
 */
export const CLE_STOCKAGE = 'pays-collection';

export type Theme = 'sombre' | 'clair';

export type Profil = { prenom: string; theme: Theme };

export type EtatPacksSigne = { reserve: number; depuis: string; sig: string };

export type OuvertureSignee = { id: string; date: string; cartes: string[]; sig: string };

/** Revente d'un doublon : la carte `index` de l'ouverture `ouverture`, contre `pieces` pièces. */
export type RecyclageSigne = {
  id: string;
  date: string;
  ouverture: string;
  index: number;
  pays: string;
  pieces: number;
  sig: string;
};

/** Achat au Marché ; `ouverture` : id de l'ouverture du pack acheté (null pour un skin). */
export type AchatSigne = {
  id: string;
  date: string;
  article: string;
  prix: number;
  ouverture: string | null;
  sig: string;
};

/** Récompense du jour : `pieces` gagnées, ou `ouverture` du pack gagné. */
export type RecompenseSignee = {
  id: string;
  date: string;
  jour: string;
  lot: string;
  pieces: number;
  ouverture: string | null;
  sig: string;
};

/** Victoire contre le bot : super pack offert (ouverture reliée), une fois par partie. */
export type VictoireSignee = {
  id: string;
  date: string;
  partie: string;
  debut: string;
  ouverture: string;
  /** Pièces gagnées : 200 par carte encore en vie. */
  pieces: number;
  /** Trophées gagnés (absent des victoires d'avant les trophées). */
  trophees?: number;
  sig: string;
};

/** Niveau de campagne gagné pour la première fois : pièces et parfois un pack (ouverture reliée). */
export type NiveauSigne = {
  id: string;
  date: string;
  partie: string;
  debut: string;
  niveau: number;
  pieces: number;
  ouverture: string | null;
  /** 1 à 3 (absent des niveaux réussis avant les étoiles). */
  etoiles?: number;
  sig: string;
};

/** Défaite contre le bot : trophées perdus (nombre négatif), une fois par partie. */
export type DefaiteSignee = { id: string; date: string; partie: string; debut: string; trophees: number; sig: string };

/** Nombre de decks et de cartes par deck pour jouer. */
export const NOMBRE_DECKS = 3;
export const CARTES_PAR_DECK = 5;

export type DonneesJoueur = {
  profil: Profil;
  packs: EtatPacksSigne | null;
  ouvertures: OuvertureSignee[];
  recyclages: RecyclageSigne[];
  achats: AchatSigne[];
  recompenses: RecompenseSignee[];
  victoires: VictoireSignee[];
  defaites: DefaiteSignee[];
  niveaux: NiveauSigne[];
  /** Skin choisi pour les packs (préférence de cet appareil, non exportée). */
  skinPack: string | null;
  /** 3 decks de 5 pays (identifiants) pour jouer, et celui utilisé ; préférences non exportées. */
  decks: string[][];
  deckActif: number;
  /** Date (serveur) de la dernière ouverture déjà vue dans l'album ; non exportée. */
  albumVu: string | null;
};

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
  skinPack: null,
  decks: [[], [], []],
  deckActif: 0,
  albumVu: null,
};

/** Lecture tolérante : une donnée illisible retombe sur les valeurs par défaut. */
export function lireDonnees(texte: string | null): DonneesJoueur {
  if (!texte) return DONNEES_INITIALES;
  try {
    const brut = JSON.parse(texte) as Partial<DonneesJoueur> | null;
    if (typeof brut !== 'object' || brut === null) return DONNEES_INITIALES;
    const profil = (brut.profil ?? {}) as Partial<Profil>;
    return {
      profil: {
        prenom: typeof profil.prenom === 'string' ? profil.prenom.slice(0, 40) : '',
        theme: profil.theme === 'clair' ? 'clair' : 'sombre',
      },
      packs: packsLisibles(brut.packs) ? brut.packs : null,
      ouvertures: Array.isArray(brut.ouvertures) ? brut.ouvertures.filter(ouvertureLisible) : [],
      recyclages: Array.isArray(brut.recyclages) ? brut.recyclages.filter(recyclageLisible) : [],
      achats: Array.isArray(brut.achats) ? brut.achats.filter(achatLisible) : [],
      recompenses: Array.isArray(brut.recompenses) ? brut.recompenses.filter(recompenseLisible) : [],
      victoires: Array.isArray(brut.victoires) ? brut.victoires.filter(victoireLisible) : [],
      defaites: Array.isArray(brut.defaites) ? brut.defaites.filter(defaiteLisible) : [],
      niveaux: Array.isArray(brut.niveaux) ? brut.niveaux.filter(niveauLisible) : [],
      skinPack: typeof brut.skinPack === 'string' ? brut.skinPack : null,
      decks: lireDecks(brut.decks),
      deckActif:
        Number.isInteger(brut.deckActif) && (brut.deckActif as number) >= 0 && (brut.deckActif as number) < NOMBRE_DECKS
          ? (brut.deckActif as number)
          : 0,
      albumVu: typeof brut.albumVu === 'string' ? brut.albumVu : null,
    };
  } catch {
    return DONNEES_INITIALES;
  }
}

// Contrôle de forme seulement : l'authenticité est vérifiée par le serveur (signatures).
function packsLisibles(v: unknown): v is EtatPacksSigne {
  const p = v as EtatPacksSigne | null;
  return typeof p === 'object' && p !== null && typeof p.reserve === 'number' && typeof p.depuis === 'string' && typeof p.sig === 'string';
}

function ouvertureLisible(v: unknown): v is OuvertureSignee {
  const o = v as OuvertureSignee | null;
  return (
    typeof o === 'object' &&
    o !== null &&
    typeof o.id === 'string' &&
    typeof o.date === 'string' &&
    typeof o.sig === 'string' &&
    Array.isArray(o.cartes) &&
    o.cartes.every((c) => typeof c === 'string')
  );
}

function recyclageLisible(v: unknown): v is RecyclageSigne {
  const r = v as RecyclageSigne | null;
  return (
    typeof r === 'object' &&
    r !== null &&
    typeof r.id === 'string' &&
    typeof r.date === 'string' &&
    typeof r.ouverture === 'string' &&
    Number.isInteger(r.index) &&
    typeof r.pays === 'string' &&
    Number.isInteger(r.pieces) &&
    typeof r.sig === 'string'
  );
}

function achatLisible(v: unknown): v is AchatSigne {
  const a = v as AchatSigne | null;
  return (
    typeof a === 'object' &&
    a !== null &&
    typeof a.id === 'string' &&
    typeof a.date === 'string' &&
    typeof a.article === 'string' &&
    Number.isInteger(a.prix) &&
    (a.ouverture === null || typeof a.ouverture === 'string') &&
    typeof a.sig === 'string'
  );
}

function lireDecks(v: unknown): string[][] {
  const decks = Array.isArray(v) ? v : [];
  return Array.from({ length: NOMBRE_DECKS }, (_, i) => {
    const d: unknown = decks[i];
    return Array.isArray(d)
      ? [...new Set(d.filter((x): x is string => typeof x === 'string'))].slice(0, CARTES_PAR_DECK)
      : [];
  });
}

function victoireLisible(v: unknown): v is VictoireSignee {
  const r = v as VictoireSignee | null;
  return (
    typeof r === 'object' &&
    r !== null &&
    typeof r.id === 'string' &&
    typeof r.date === 'string' &&
    typeof r.partie === 'string' &&
    typeof r.debut === 'string' &&
    typeof r.ouverture === 'string' &&
    Number.isInteger(r.pieces) &&
    (r.trophees === undefined || Number.isInteger(r.trophees)) &&
    typeof r.sig === 'string'
  );
}

function niveauLisible(v: unknown): v is NiveauSigne {
  const r = v as NiveauSigne | null;
  return (
    typeof r === 'object' &&
    r !== null &&
    typeof r.id === 'string' &&
    typeof r.date === 'string' &&
    typeof r.partie === 'string' &&
    typeof r.debut === 'string' &&
    Number.isInteger(r.niveau) &&
    Number.isInteger(r.pieces) &&
    (r.ouverture === null || typeof r.ouverture === 'string') &&
    (r.etoiles === undefined || Number.isInteger(r.etoiles)) &&
    typeof r.sig === 'string'
  );
}

function defaiteLisible(v: unknown): v is DefaiteSignee {
  const r = v as DefaiteSignee | null;
  return (
    typeof r === 'object' &&
    r !== null &&
    typeof r.id === 'string' &&
    typeof r.date === 'string' &&
    typeof r.partie === 'string' &&
    typeof r.debut === 'string' &&
    Number.isInteger(r.trophees) &&
    typeof r.sig === 'string'
  );
}

function recompenseLisible(v: unknown): v is RecompenseSignee {
  const r = v as RecompenseSignee | null;
  return (
    typeof r === 'object' &&
    r !== null &&
    typeof r.id === 'string' &&
    typeof r.date === 'string' &&
    typeof r.jour === 'string' &&
    typeof r.lot === 'string' &&
    Number.isInteger(r.pieces) &&
    (r.ouverture === null || typeof r.ouverture === 'string') &&
    typeof r.sig === 'string'
  );
}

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

export function ecrireDonnees(donnees: DonneesJoueur): void {
  instantane = donnees;
  stockage()?.setItem(CLE_STOCKAGE, JSON.stringify(donnees));
  notifier();
}

export function modifierProfil(modif: Partial<Profil>): void {
  const actuelles = obtenirDonnees();
  ecrireDonnees({ ...actuelles, profil: { ...actuelles.profil, ...modif } });
}

/** État de la réserve reçu du serveur (nouveau joueur). */
export function definirPacks(packs: EtatPacksSigne): void {
  ecrireDonnees({ ...obtenirDonnees(), packs });
}

/**
 * Enregistre une ouverture et le nouvel état de la réserve en une seule écriture :
 * le pack n'est retiré que lorsque ses cartes signées sont enregistrées.
 */
export function enregistrerOuverture(ouverture: OuvertureSignee, packs: EtatPacksSigne): void {
  const actuelles = obtenirDonnees();
  if (actuelles.ouvertures.some((o) => o.id === ouverture.id)) return;
  ecrireDonnees({ ...actuelles, packs, ouvertures: [...actuelles.ouvertures, ouverture] });
}

/** Enregistre la revente signée d'un doublon (ignorée si cette carte est déjà recyclée). */
export function enregistrerRecyclage(recyclage: RecyclageSigne): void {
  const actuelles = obtenirDonnees();
  const deja = actuelles.recyclages.some(
    (r) => r.id === recyclage.id || (r.ouverture === recyclage.ouverture && r.index === recyclage.index),
  );
  if (deja) return;
  ecrireDonnees({ ...actuelles, recyclages: [...actuelles.recyclages, recyclage] });
}

/** Enregistre un achat et, pour un pack, son ouverture, en une seule écriture. */
export function enregistrerAchat(achat: AchatSigne, ouverture: OuvertureSignee | null): void {
  const actuelles = obtenirDonnees();
  if (actuelles.achats.some((a) => a.id === achat.id)) return;
  ecrireDonnees({
    ...actuelles,
    achats: [...actuelles.achats, achat],
    ouvertures: ouverture ? [...actuelles.ouvertures, ouverture] : actuelles.ouvertures,
  });
}

/** Enregistre la récompense du jour et, pour un pack, son ouverture, en une seule écriture. */
export function enregistrerRecompense(recompense: RecompenseSignee, ouverture: OuvertureSignee | null): void {
  const actuelles = obtenirDonnees();
  if (actuelles.recompenses.some((r) => r.id === recompense.id)) return;
  ecrireDonnees({
    ...actuelles,
    recompenses: [...actuelles.recompenses, recompense],
    ouvertures: ouverture ? [...actuelles.ouvertures, ouverture] : actuelles.ouvertures,
  });
}

/** Remplace le contenu d'un deck (5 pays différents au plus). */
export function definirDeck(index: number, cartes: string[]): void {
  const actuelles = obtenirDonnees();
  const decks = actuelles.decks.map((d, i) => (i === index ? [...new Set(cartes)].slice(0, CARTES_PAR_DECK) : d));
  ecrireDonnees({ ...actuelles, decks });
}

export function choisirDeck(index: number): void {
  if (index >= 0 && index < NOMBRE_DECKS) ecrireDonnees({ ...obtenirDonnees(), deckActif: index });
}

/** Enregistre une victoire et l'ouverture de son super pack, en une seule écriture. */
export function enregistrerVictoire(victoire: VictoireSignee, ouverture: OuvertureSignee): void {
  const actuelles = obtenirDonnees();
  if (actuelles.victoires.some((v) => v.id === victoire.id)) return;
  ecrireDonnees({
    ...actuelles,
    victoires: [...actuelles.victoires, victoire],
    ouvertures: [...actuelles.ouvertures, ouverture],
  });
}

/** Enregistre un niveau gagné et l'ouverture de son pack éventuel, en une seule écriture. */
export function enregistrerNiveau(niveau: NiveauSigne, ouverture: OuvertureSignee | null): void {
  const actuelles = obtenirDonnees();
  if (actuelles.niveaux.some((n) => n.id === niveau.id)) return;
  ecrireDonnees({
    ...actuelles,
    niveaux: [...actuelles.niveaux, niveau],
    ouvertures: ouverture ? [...actuelles.ouvertures, ouverture] : actuelles.ouvertures,
  });
}

export function enregistrerDefaite(defaite: DefaiteSignee): void {
  const actuelles = obtenirDonnees();
  if (actuelles.defaites.some((d) => d.id === defaite.id)) return;
  ecrireDonnees({ ...actuelles, defaites: [...actuelles.defaites, defaite] });
}

export function choisirSkinPack(skin: string): void {
  ecrireDonnees({ ...obtenirDonnees(), skinPack: skin });
}

/** Les cartes obtenues jusqu'à `date` ne portent plus le reflet « Nouveau » dans l'album. */
export function marquerAlbumVu(date: string | null): void {
  const actuelles = obtenirDonnees();
  if (actuelles.albumVu !== date) ecrireDonnees({ ...actuelles, albumVu: date });
}

/** Remplace toutes les données (import) : tout ou rien. */
export function remplacerDonnees(donnees: Omit<DonneesJoueur, 'albumVu' | 'skinPack' | 'decks' | 'deckActif'>): void {
  ecrireDonnees({
    ...donnees,
    decks: DONNEES_INITIALES.decks,
    deckActif: 0,
    profil: { prenom: donnees.profil.prenom, theme: donnees.profil.theme },
    skinPack: null,
    albumVu: null,
  });
}

/** Efface tout : le joueur repart comme un nouveau joueur. */
export function effacerDonnees(): void {
  instantane = DONNEES_INITIALES;
  stockage()?.removeItem(CLE_STOCKAGE);
  notifier();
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
}
