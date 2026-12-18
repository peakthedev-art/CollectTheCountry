/**
 * Fichier d'export : écrit octet pour octet par une seule fonction, partagée avec api/.
 * La signature couvre l'empreinte SHA-256 du fichier écrit avec une signature vide :
 * changer un seul caractère, espaces compris, rend le fichier « corrompu ».
 */
import { empreinte } from './index.js';

export const APPLICATION = 'collect-the-country';
/**
 * Version 2 : recyclages ; 3 : achats du Marché ; 4 : récompenses du jour ; 5 : victoires contre le bot ;
 * 6 : trophées (victoires et défaites) ; 7 : campagne solo.
 * Les versions précédentes restent lisibles.
 */
export const VERSION_FICHIER = 7;
const VERSIONS_LUES = [1, 2, 3, 4, 5, 6, 7];

export type ContenuFichier = {
  application: string;
  version: number;
  exporteLe: string;
  profil: { prenom: string; theme: 'sombre' | 'clair' };
  packs: { reserve: number; depuis: string; sig: string };
  ouvertures: { id: string; date: string; cartes: string[]; sig: string }[];
  /** Absent en version 1. */
  recyclages?: { id: string; date: string; ouverture: string; index: number; pays: string; pieces: number; sig: string }[];
  /** Absent avant la version 3. */
  achats?: { id: string; date: string; article: string; prix: number; ouverture: string | null; sig: string }[];
  /** Absent avant la version 4. */
  recompenses?: {
    id: string;
    date: string;
    jour: string;
    lot: string;
    pieces: number;
    ouverture: string | null;
    sig: string;
  }[];
  /** Absent avant la version 5. */
  victoires?: {
    id: string;
    date: string;
    partie: string;
    debut: string;
    ouverture: string;
    pieces: number;
    /** Absent des victoires d'avant les trophées. */
    trophees?: number;
    sig: string;
  }[];
  /** Absent avant la version 6. */
  defaites?: { id: string; date: string; partie: string; debut: string; trophees: number; sig: string }[];
  /** Absent avant la version 7. */
  niveaux?: {
    id: string;
    date: string;
    partie: string;
    debut: string;
    niveau: number;
    pieces: number;
    ouverture: string | null;
    etoiles?: number;
    sig: string;
  }[];
};

/** Texte exact du fichier ; l'ordre des clés est fixé ici, une fois pour toutes. */
export function ecrireFichier(c: ContenuFichier, signature: string): string {
  const fichier = {
    application: c.application,
    version: c.version,
    exporteLe: c.exporteLe,
    profil: { prenom: c.profil.prenom, theme: c.profil.theme },
    packs: { reserve: c.packs.reserve, depuis: c.packs.depuis, sig: c.packs.sig },
    ouvertures: c.ouvertures.map((o) => ({ id: o.id, date: o.date, cartes: [...o.cartes], sig: o.sig })),
    ...(c.version >= 2
      ? {
          recyclages: (c.recyclages ?? []).map((r) => ({
            id: r.id,
            date: r.date,
            ouverture: r.ouverture,
            index: r.index,
            pays: r.pays,
            pieces: r.pieces,
            sig: r.sig,
          })),
        }
      : {}),
    ...(c.version >= 3
      ? {
          achats: (c.achats ?? []).map((a) => ({
            id: a.id,
            date: a.date,
            article: a.article,
            prix: a.prix,
            ouverture: a.ouverture,
            sig: a.sig,
          })),
        }
      : {}),
    ...(c.version >= 4
      ? {
          recompenses: (c.recompenses ?? []).map((r) => ({
            id: r.id,
            date: r.date,
            jour: r.jour,
            lot: r.lot,
            pieces: r.pieces,
            ouverture: r.ouverture,
            sig: r.sig,
          })),
        }
      : {}),
    ...(c.version >= 5
      ? {
          victoires: (c.victoires ?? []).map((v) => ({
            id: v.id,
            date: v.date,
            partie: v.partie,
            debut: v.debut,
            ouverture: v.ouverture,
            pieces: v.pieces,
            ...(v.trophees === undefined ? {} : { trophees: v.trophees }),
            sig: v.sig,
          })),
        }
      : {}),
    ...(c.version >= 6
      ? {
          defaites: (c.defaites ?? []).map((d) => ({
            id: d.id,
            date: d.date,
            partie: d.partie,
            debut: d.debut,
            trophees: d.trophees,
            sig: d.sig,
          })),
        }
      : {}),
    ...(c.version >= 7
      ? {
          niveaux: (c.niveaux ?? []).map((n) => ({
            id: n.id,
            date: n.date,
            partie: n.partie,
            debut: n.debut,
            niveau: n.niveau,
            pieces: n.pieces,
            ouverture: n.ouverture,
            ...(n.etoiles === undefined ? {} : { etoiles: n.etoiles }),
            sig: n.sig,
          })),
        }
      : {}),
    signature,
  };
  return JSON.stringify(fichier, null, 2) + '\n';
}

/** Empreinte que le serveur signe : celle du fichier écrit avec une signature vide. */
export function empreinteFichier(c: ContenuFichier): Promise<string> {
  return empreinte(ecrireFichier(c, ''));
}

const estTexte = (v: unknown): v is string => typeof v === 'string';

/** Contrôle de forme (pas d'authenticité : c'est la signature qui la garantit). */
export function contenuValide(v: unknown): v is ContenuFichier {
  if (typeof v !== 'object' || v === null) return false;
  const c = v as Record<string, unknown>;
  const profil = c.profil as Record<string, unknown> | null;
  const packs = c.packs as Record<string, unknown> | null;
  return (
    c.application === APPLICATION &&
    VERSIONS_LUES.includes(c.version as number) &&
    (c.version === 1 ? c.recyclages === undefined : recyclagesValides(c.recyclages)) &&
    ((c.version as number) < 3 ? c.achats === undefined : achatsValides(c.achats)) &&
    ((c.version as number) < 4 ? c.recompenses === undefined : recompensesValides(c.recompenses)) &&
    ((c.version as number) < 5 ? c.victoires === undefined : victoiresValides(c.victoires)) &&
    ((c.version as number) < 6 ? c.defaites === undefined : defaitesValides(c.defaites)) &&
    ((c.version as number) < 7 ? c.niveaux === undefined : niveauxValides(c.niveaux)) &&
    estTexte(c.exporteLe) &&
    typeof profil === 'object' &&
    profil !== null &&
    estTexte(profil.prenom) &&
    (profil.theme === 'sombre' || profil.theme === 'clair') &&
    typeof packs === 'object' &&
    packs !== null &&
    Number.isInteger(packs.reserve) &&
    estTexte(packs.depuis) &&
    estTexte(packs.sig) &&
    Array.isArray(c.ouvertures) &&
    c.ouvertures.every((o: unknown) => {
      const x = o as Record<string, unknown> | null;
      return (
        typeof x === 'object' &&
        x !== null &&
        estTexte(x.id) &&
        estTexte(x.date) &&
        estTexte(x.sig) &&
        Array.isArray(x.cartes) &&
        x.cartes.every(estTexte)
      );
    })
  );
}

function recyclagesValides(v: unknown): boolean {
  return (
    Array.isArray(v) &&
    v.every((r: unknown) => {
      const x = r as Record<string, unknown> | null;
      return (
        typeof x === 'object' &&
        x !== null &&
        estTexte(x.id) &&
        estTexte(x.date) &&
        estTexte(x.ouverture) &&
        Number.isInteger(x.index) &&
        estTexte(x.pays) &&
        Number.isInteger(x.pieces) &&
        estTexte(x.sig)
      );
    })
  );
}

function achatsValides(v: unknown): boolean {
  return (
    Array.isArray(v) &&
    v.every((a: unknown) => {
      const x = a as Record<string, unknown> | null;
      return (
        typeof x === 'object' &&
        x !== null &&
        estTexte(x.id) &&
        estTexte(x.date) &&
        estTexte(x.article) &&
        Number.isInteger(x.prix) &&
        (x.ouverture === null || estTexte(x.ouverture)) &&
        estTexte(x.sig)
      );
    })
  );
}

function recompensesValides(v: unknown): boolean {
  return (
    Array.isArray(v) &&
    v.every((r: unknown) => {
      const x = r as Record<string, unknown> | null;
      return (
        typeof x === 'object' &&
        x !== null &&
        estTexte(x.id) &&
        estTexte(x.date) &&
        estTexte(x.jour) &&
        estTexte(x.lot) &&
        Number.isInteger(x.pieces) &&
        (x.ouverture === null || estTexte(x.ouverture)) &&
        estTexte(x.sig)
      );
    })
  );
}

function victoiresValides(v: unknown): boolean {
  return (
    Array.isArray(v) &&
    v.every((r: unknown) => {
      const x = r as Record<string, unknown> | null;
      return (
        typeof x === 'object' &&
        x !== null &&
        estTexte(x.id) &&
        estTexte(x.date) &&
        estTexte(x.partie) &&
        estTexte(x.debut) &&
        estTexte(x.ouverture) &&
        Number.isInteger(x.pieces) &&
        (x.trophees === undefined || Number.isInteger(x.trophees)) &&
        estTexte(x.sig)
      );
    })
  );
}

function niveauxValides(v: unknown): boolean {
  return (
    Array.isArray(v) &&
    v.every((r: unknown) => {
      const x = r as Record<string, unknown> | null;
      return (
        typeof x === 'object' &&
        x !== null &&
        estTexte(x.id) &&
        estTexte(x.date) &&
        estTexte(x.partie) &&
        estTexte(x.debut) &&
        Number.isInteger(x.niveau) &&
        Number.isInteger(x.pieces) &&
        (x.ouverture === null || estTexte(x.ouverture)) &&
        (x.etoiles === undefined || Number.isInteger(x.etoiles)) &&
        estTexte(x.sig)
      );
    })
  );
}

function defaitesValides(v: unknown): boolean {
  return (
    Array.isArray(v) &&
    v.every((r: unknown) => {
      const x = r as Record<string, unknown> | null;
      return (
        typeof x === 'object' &&
        x !== null &&
        estTexte(x.id) &&
        estTexte(x.date) &&
        estTexte(x.partie) &&
        estTexte(x.debut) &&
        Number.isInteger(x.trophees) &&
        estTexte(x.sig)
      );
    })
  );
}

export type LectureFichier =
  | { ok: true; contenu: ContenuFichier; signature: string; empreinte: string }
  | { ok: false; raison: string };

/** Relit un fichier : il doit être exactement celui que ecrireFichier produirait. */
export async function lireFichier(texte: string): Promise<LectureFichier> {
  let brut: unknown;
  try {
    brut = JSON.parse(texte);
  } catch {
    return { ok: false, raison: 'Ce fichier n’est pas un export de Collect The Country.' };
  }
  const objet = brut as Record<string, unknown> | null;
  if (typeof objet !== 'object' || objet === null || objet.application !== APPLICATION) {
    return { ok: false, raison: 'Ce fichier n’est pas un export de Collect The Country.' };
  }
  if (!VERSIONS_LUES.includes(objet.version as number)) {
    return { ok: false, raison: 'Version de fichier non prise en charge.' };
  }
  const { signature, ...reste } = objet;
  if (!estTexte(signature) || !contenuValide(reste)) return { ok: false, raison: 'Fichier corrompu.' };
  if (ecrireFichier(reste, signature) !== texte) return { ok: false, raison: 'Fichier corrompu.' };
  return { ok: true, contenu: reste, signature, empreinte: await empreinteFichier(reste) };
}
