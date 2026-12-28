/**
 * Fichier d'export : écrit octet pour octet par une seule fonction, partagée avec api/.
 * La signature couvre l'empreinte SHA-256 du fichier écrit avec une signature vide :
 * changer un seul caractère, espaces compris, fait refuser le fichier.
 */
import { empreinte } from './index.js';
import {
  ACHAT,
  AMELIORATION,
  DEFAITE,
  lireListeSignee,
  lirePartieEnCours,
  NIVEAU,
  OUVERTURE,
  QUETE,
  recopier,
  RECOMPENSE,
  RECYCLAGE,
  ROUTE,
  SUCCES,
  VICTOIRE,
  type Forme,
  type Historique,
  type OuvertureSignee,
  type PartieEnCours,
} from '../evenements.js';
import { etatValide, recopierEtat, type EtatPacksSigne } from '../packs.js';
import { lirePreferences, type Preferences } from '../preferences.js';

export const APPLICATION = 'collect-the-country';

/**
 * Listes de l'historique, dans leur ordre d'écriture, et la version qui les a ajoutées :
 * 2 recyclages, 3 achats du Marché, 4 récompenses du jour, 5 victoires contre le bot,
 * 6 défaites (trophées), 7 campagne solo, 8 succès, 10 route des trophées, 11 étoiles des objets et quêtes. Les versions précédentes restent lisibles.
 */
const LISTES: readonly { cle: keyof Historique; forme: Forme<never>; depuis: number }[] = [
  { cle: 'recyclages', forme: RECYCLAGE as Forme<never>, depuis: 2 },
  { cle: 'achats', forme: ACHAT as Forme<never>, depuis: 3 },
  { cle: 'recompenses', forme: RECOMPENSE as Forme<never>, depuis: 4 },
  { cle: 'victoires', forme: VICTOIRE as Forme<never>, depuis: 5 },
  { cle: 'defaites', forme: DEFAITE as Forme<never>, depuis: 6 },
  { cle: 'niveaux', forme: NIVEAU as Forme<never>, depuis: 7 },
  { cle: 'succes', forme: SUCCES as Forme<never>, depuis: 8 },
  { cle: 'route', forme: ROUTE as Forme<never>, depuis: 10 },
  { cle: 'ameliorations', forme: AMELIORATION as Forme<never>, depuis: 11 },
  { cle: 'quetes', forme: QUETE as Forme<never>, depuis: 11 },
];
/** 12 : skin de cartes dans les préférences. 13 : partie en cours, et les nouveautés de la 1.5.0 dans les événements. */
export const VERSION_FICHIER = 13;
/** 9 : preferences (decks, objets, décorations, son, progression annexe) et origine des tirages dans packs. */
const VERSION_PREFERENCES = 9;
const VERSION_PARTIE = 13;

export type ContenuFichier = Historique & {
  application: string;
  version: number;
  exporteLe: string;
  profil: { prenom: string; theme: 'sombre' | 'clair' };
  packs: EtatPacksSigne;
  ouvertures: OuvertureSignee[];
  /** null : fichier d'avant la version 9. */
  preferences: Preferences | null;
  /** Partie contre le bot pas encore enregistrée ; null : aucune, ou fichier d'avant la version 13. */
  partieEnCours: PartieEnCours | null;
};

/** Texte exact du fichier ; l'ordre des clés est fixé ici, une fois pour toutes. */
export function ecrireFichier(c: ContenuFichier, signature: string): string {
  const fichier: Record<string, unknown> = {
    application: c.application,
    version: c.version,
    exporteLe: c.exporteLe,
    profil: { prenom: c.profil.prenom, theme: c.profil.theme },
    packs: { ...recopierEtat(c.packs), sig: c.packs.sig },
    ouvertures: c.ouvertures.map((o) => recopier(OUVERTURE, o)),
  };
  for (const { cle, forme, depuis } of LISTES) {
    if (c.version >= depuis) fichier[cle] = c[cle].map((e) => recopier(forme, e as never));
  }
  if (c.version >= VERSION_PREFERENCES) fichier.preferences = c.preferences;
  if (c.version >= VERSION_PARTIE) fichier.partieEnCours = c.partieEnCours;
  fichier.signature = signature;
  return JSON.stringify(fichier, null, 2) + '\n';
}

/** Empreinte que le serveur signe : celle du fichier écrit avec une signature vide. */
export function empreinteFichier(c: ContenuFichier): Promise<string> {
  return empreinte(ecrireFichier(c, ''));
}

/** Contrôle de forme (pas d'authenticité : c'est la signature qui la garantit) ; listes absentes complétées. */
function lireContenu(c: Record<string, unknown>): ContenuFichier | null {
  const version = c.version as number;
  const profil = c.profil as Record<string, unknown> | null;
  const packs = c.packs as Record<string, unknown> | null;
  const sig = packs?.sig;
  const ouvertures = lireListeSignee(OUVERTURE, c.ouvertures);
  if (
    typeof c.exporteLe !== 'string' ||
    typeof profil !== 'object' ||
    profil === null ||
    typeof profil.prenom !== 'string' ||
    (profil.theme !== 'sombre' && profil.theme !== 'clair') ||
    typeof packs !== 'object' ||
    packs === null ||
    !etatValide(packs) ||
    typeof sig !== 'string' ||
    !ouvertures
  ) {
    return null;
  }
  const preferences = version >= VERSION_PREFERENCES ? lirePreferences(c.preferences) : null;
  if (version >= VERSION_PREFERENCES && !preferences) return null;
  const partieEnCours = version >= VERSION_PARTIE ? lirePartieEnCours(c.partieEnCours) : null;
  if (version >= VERSION_PARTIE && c.partieEnCours !== null && !partieEnCours) return null;
  const historique: Partial<Historique> = {};
  for (const { cle, forme, depuis } of LISTES) {
    const liste = version >= depuis ? lireListeSignee(forme, c[cle]) : c[cle] === undefined ? [] : null;
    if (!liste) return null;
    (historique as Record<string, unknown>)[cle] = liste;
  }
  return {
    application: APPLICATION,
    version,
    exporteLe: c.exporteLe,
    profil: { prenom: profil.prenom, theme: profil.theme },
    packs: { ...recopierEtat(packs), sig },
    ouvertures,
    preferences,
    partieEnCours,
    ...(historique as Historique),
  };
}

type LectureFichier =
  | { ok: true; contenu: ContenuFichier; signature: string; empreinte: string }
  | { ok: false; raison: string };

/** Fichier du jeu dont le contenu ne correspond plus à sa signature. */
export const FICHIER_MODIFIE = 'Import refusé : ce fichier a été modifié. Vos données actuelles n’ont pas changé.';

/** Relit un fichier : il doit être exactement celui que ecrireFichier produirait. */
export async function lireFichier(texte: string): Promise<LectureFichier> {
  const etranger = { ok: false, raison: 'Ce fichier n’est pas un export de Collect The Country.' } as const;
  const modifie = { ok: false, raison: FICHIER_MODIFIE } as const;
  let brut: unknown;
  try {
    brut = JSON.parse(texte);
  } catch {
    // Un export du jeu abîmé à la main n'est plus du JSON : le dire, plutôt que « pas un export ».
    return texte.includes(`"${APPLICATION}"`) ? modifie : etranger;
  }
  const objet = brut as Record<string, unknown> | null;
  if (typeof objet !== 'object' || objet === null || objet.application !== APPLICATION) return etranger;
  if (!Number.isInteger(objet.version) || (objet.version as number) < 1 || (objet.version as number) > VERSION_FICHIER) {
    return { ok: false, raison: 'Version de fichier non prise en charge.' };
  }
  const { signature, ...reste } = objet;
  const contenu = lireContenu(reste);
  if (typeof signature !== 'string' || !contenu || ecrireFichier(contenu, signature) !== texte) return modifie;
  return { ok: true, contenu, signature, empreinte: await empreinteFichier(contenu) };
}
