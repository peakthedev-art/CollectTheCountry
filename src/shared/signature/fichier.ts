/**
 * Fichier d'export : écrit octet pour octet par une seule fonction, partagée avec api/.
 * La signature couvre l'empreinte SHA-256 du fichier écrit avec une signature vide :
 * changer un seul caractère, espaces compris, rend le fichier « corrompu ».
 */
import { empreinte } from './index.js';
import {
  ACHAT,
  DEFAITE,
  lireListeSignee,
  NIVEAU,
  OUVERTURE,
  recopier,
  RECOMPENSE,
  RECYCLAGE,
  SUCCES,
  VICTOIRE,
  type Forme,
  type Historique,
  type OuvertureSignee,
} from '../evenements.js';
import { etatValide, type EtatPacksSigne } from '../packs.js';

export const APPLICATION = 'collect-the-country';

/**
 * Listes de l'historique, dans leur ordre d'écriture, et la version qui les a ajoutées :
 * 2 recyclages, 3 achats du Marché, 4 récompenses du jour, 5 victoires contre le bot,
 * 6 défaites (trophées), 7 campagne solo, 8 succès. Les versions précédentes restent lisibles.
 */
const LISTES: readonly { cle: keyof Historique; forme: Forme<never>; depuis: number }[] = [
  { cle: 'recyclages', forme: RECYCLAGE as Forme<never>, depuis: 2 },
  { cle: 'achats', forme: ACHAT as Forme<never>, depuis: 3 },
  { cle: 'recompenses', forme: RECOMPENSE as Forme<never>, depuis: 4 },
  { cle: 'victoires', forme: VICTOIRE as Forme<never>, depuis: 5 },
  { cle: 'defaites', forme: DEFAITE as Forme<never>, depuis: 6 },
  { cle: 'niveaux', forme: NIVEAU as Forme<never>, depuis: 7 },
  { cle: 'succes', forme: SUCCES as Forme<never>, depuis: 8 },
];
export const VERSION_FICHIER = 8;

export type ContenuFichier = Historique & {
  application: string;
  version: number;
  exporteLe: string;
  profil: { prenom: string; theme: 'sombre' | 'clair' };
  packs: EtatPacksSigne;
  ouvertures: OuvertureSignee[];
};

/** Texte exact du fichier ; l'ordre des clés est fixé ici, une fois pour toutes. */
export function ecrireFichier(c: ContenuFichier, signature: string): string {
  const fichier: Record<string, unknown> = {
    application: c.application,
    version: c.version,
    exporteLe: c.exporteLe,
    profil: { prenom: c.profil.prenom, theme: c.profil.theme },
    packs: { reserve: c.packs.reserve, depuis: c.packs.depuis, sig: c.packs.sig },
    ouvertures: c.ouvertures.map((o) => recopier(OUVERTURE, o)),
  };
  for (const { cle, forme, depuis } of LISTES) {
    if (c.version >= depuis) fichier[cle] = c[cle].map((e) => recopier(forme, e as never));
  }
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
    packs: { reserve: packs.reserve, depuis: packs.depuis, sig },
    ouvertures,
    ...(historique as Historique),
  };
}

type LectureFichier =
  | { ok: true; contenu: ContenuFichier; signature: string; empreinte: string }
  | { ok: false; raison: string };

/** Relit un fichier : il doit être exactement celui que ecrireFichier produirait. */
export async function lireFichier(texte: string): Promise<LectureFichier> {
  const etranger = { ok: false, raison: 'Ce fichier n’est pas un export de Collect The Country.' } as const;
  const corrompu = { ok: false, raison: 'Fichier corrompu.' } as const;
  let brut: unknown;
  try {
    brut = JSON.parse(texte);
  } catch {
    return etranger;
  }
  const objet = brut as Record<string, unknown> | null;
  if (typeof objet !== 'object' || objet === null || objet.application !== APPLICATION) return etranger;
  if (!Number.isInteger(objet.version) || (objet.version as number) < 1 || (objet.version as number) > VERSION_FICHIER) {
    return { ok: false, raison: 'Version de fichier non prise en charge.' };
  }
  const { signature, ...reste } = objet;
  const contenu = lireContenu(reste);
  if (typeof signature !== 'string' || !contenu || ecrireFichier(contenu, signature) !== texte) return corrompu;
  return { ok: true, contenu, signature, empreinte: await empreinteFichier(contenu) };
}
