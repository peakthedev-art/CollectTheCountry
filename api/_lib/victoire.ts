/**
 * Super pack offert à chaque victoire contre le bot.
 * La partie se joue dans le navigateur : le serveur signe son début (jeton) puis, à la victoire,
 * offre un super pack par jeton, au plus tôt DUREE_MIN après le début, et 200 pièces par carte encore en vie
 * (nombre annoncé par le navigateur, 1 à 5). L'export refuse deux victoires pour un même jeton.
 * Le serveur ne peut pas vérifier le déroulé de la partie elle-même.
 */
import {
  articleParId,
  PACK_VICTOIRE,
  PIECES_PAR_SURVIVANTE,
  SURVIVANTES_MAX,
} from '../../src/entities/marche/catalogue.js';
import type { Probabilites, RareteMutation } from '../../src/entities/pays/probabilites.js';
import { signer, verifier } from './hmac.js';
import { identifiantAleatoire, tirerPack } from './tirage.js';

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const MAX = 100_000;
/** Une victoire n'est offerte qu'après ce délai depuis le début de la partie. */
export const DUREE_MIN = 30_000;
/** Un jeton de partie expire après ce délai. */
const DUREE_MAX = 6 * 3600 * 1000;
export const ARTICLE_VICTOIRE = PACK_VICTOIRE;

export type JetonPartie = { id: string; date: string };
type JetonSigne = JetonPartie & { sig: string };
export type Victoire = {
  id: string;
  date: string;
  partie: string;
  debut: string;
  ouverture: string;
  /** Pièces gagnées : 200 par carte encore en vie. */
  pieces: number;
};
type VictoireSignee = Victoire & { sig: string };

export async function nouveauJeton(cle: string, heure: string): Promise<JetonSigne> {
  const jeton = { id: identifiantAleatoire(), date: heure };
  return { ...jeton, sig: await signer(cle, 'partie', jeton) };
}

function lireJeton(v: unknown): JetonSigne | null {
  const j = v as Record<string, unknown> | null;
  if (typeof j !== 'object' || j === null || typeof j.id !== 'string' || typeof j.date !== 'string' || !ISO.test(j.date) || typeof j.sig !== 'string') {
    return null;
  }
  return { id: j.id, date: j.date, sig: j.sig };
}

export function lireVictoire(v: unknown): VictoireSignee | null {
  const r = v as Record<string, unknown> | null;
  if (
    typeof r !== 'object' ||
    r === null ||
    typeof r.id !== 'string' ||
    typeof r.date !== 'string' ||
    !ISO.test(r.date) ||
    typeof r.partie !== 'string' ||
    typeof r.debut !== 'string' ||
    !ISO.test(r.debut) ||
    typeof r.ouverture !== 'string' ||
    !Number.isInteger(r.pieces) ||
    typeof r.sig !== 'string'
  ) {
    return null;
  }
  return {
    id: r.id,
    date: r.date,
    partie: r.partie,
    debut: r.debut,
    ouverture: r.ouverture,
    pieces: r.pieces as number,
    sig: r.sig,
  };
}

async function victoireAuthentique(cle: string, v: VictoireSignee): Promise<boolean> {
  const { sig, ...contenu } = v;
  return verifier(cle, 'victoire', contenu, sig);
}

export type ResultatVictoire =
  | {
      ok: true;
      victoire: VictoireSignee;
      ouverture: { id: string; date: string; cartes: string[]; sig: string };
      mutation: RareteMutation | null;
    }
  | { ok: false; statut: number; code: string; message: string };

export async function offrirVictoire(
  cle: string,
  corps: Record<string, unknown>,
  maintenant: number,
  heure: string,
  probas: Probabilites | undefined,
): Promise<ResultatVictoire> {
  const jeton = lireJeton(corps.partie);
  if (!jeton || !(await verifier(cle, 'partie', { id: jeton.id, date: jeton.date }, jeton.sig))) {
    return { ok: false, statut: 403, code: 'signature', message: 'Partie inconnue.' };
  }
  const ecoule = maintenant - Date.parse(jeton.date);
  if (ecoule < DUREE_MIN) return { ok: false, statut: 409, code: 'trop-tot', message: 'Partie trop courte.' };
  if (ecoule > DUREE_MAX) return { ok: false, statut: 409, code: 'expiree', message: 'Partie expirée.' };

  const vivantes = corps.survivantes;
  if (!Number.isInteger(vivantes) || (vivantes as number) < 1 || (vivantes as number) > SURVIVANTES_MAX) {
    return { ok: false, statut: 400, code: 'requete', message: 'Nombre de cartes en vie invalide.' };
  }

  const brutes = corps.victoires;
  if (brutes !== undefined && (!Array.isArray(brutes) || brutes.length > MAX)) {
    return { ok: false, statut: 400, code: 'requete', message: 'Victoires invalides.' };
  }
  for (const brute of (brutes ?? []) as unknown[]) {
    const v = lireVictoire(brute);
    if (v && v.partie === jeton.id && (await victoireAuthentique(cle, v))) {
      return { ok: false, statut: 409, code: 'deja', message: 'Le pack de cette victoire est déjà offert.' };
    }
  }

  const article = articleParId(ARTICLE_VICTOIRE);
  if (article?.type !== 'pack') return { ok: false, statut: 500, code: 'interne', message: 'Pack inconnu.' };
  const tirage = tirerPack(article.cartes, probas, { rarete: article.rarete, continent: false });
  const contenu = { id: identifiantAleatoire(), date: heure, cartes: tirage.cartes };
  const ouverture = { ...contenu, sig: await signer(cle, 'ouverture', contenu) };
  const victoire: Victoire = {
    id: identifiantAleatoire(),
    date: heure,
    partie: jeton.id,
    debut: jeton.date,
    ouverture: ouverture.id,
    pieces: (vivantes as number) * PIECES_PAR_SURVIVANTE,
  };
  return {
    ok: true,
    victoire: { ...victoire, sig: await signer(cle, 'victoire', victoire) },
    ouverture,
    mutation: tirage.mutation,
  };
}

/** Contrôle à l'export : signature, un pack par partie, délai minimal, ouverture de 5 cartes reliée. */
export async function verifierVictoires(
  cle: string,
  bruts: unknown,
  ouvertures: readonly { id: string; date: string; cartes: string[] }[],
): Promise<{ ok: true; victoires: VictoireSignee[]; gagnees: Set<string> } | { ok: false; message: string }> {
  if (bruts === undefined) return { ok: true, victoires: [], gagnees: new Set() };
  if (!Array.isArray(bruts) || bruts.length > MAX) return { ok: false, message: 'Victoires invalides.' };
  const article = articleParId(ARTICLE_VICTOIRE);
  const parId = new Map(ouvertures.map((o) => [o.id, o]));
  const parties = new Set<string>();
  const gagnees = new Set<string>();
  const victoires: VictoireSignee[] = [];
  for (const brut of bruts as unknown[]) {
    const v = lireVictoire(brut);
    if (!v) return { ok: false, message: 'Victoires invalides.' };
    if (!(await victoireAuthentique(cle, v))) return { ok: false, message: 'Une victoire a été modifiée.' };
    if (parties.has(v.partie)) return { ok: false, message: 'Deux packs pour une même partie.' };
    parties.add(v.partie);
    if (Date.parse(v.date) - Date.parse(v.debut) < DUREE_MIN) return { ok: false, message: 'Victoire trop rapide.' };
    if (v.pieces % PIECES_PAR_SURVIVANTE !== 0 || v.pieces < PIECES_PAR_SURVIVANTE || v.pieces > PIECES_PAR_SURVIVANTE * SURVIVANTES_MAX) {
      return { ok: false, message: 'Pièces de victoire incorrectes.' };
    }
    const o = parId.get(v.ouverture);
    if (!o || o.date !== v.date || article?.type !== 'pack' || o.cartes.length !== article.cartes || gagnees.has(o.id)) {
      return { ok: false, message: 'Un pack de victoire ne correspond à aucune ouverture.' };
    }
    gagnees.add(o.id);
    victoires.push(v);
  }
  victoires.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  return { ok: true, victoires, gagnees };
}

/** Lit et authentifie des victoires pour le solde (chacune comptée une fois). */
export async function lireVictoires(
  cle: string,
  bruts: unknown,
): Promise<{ ok: true; victoires: VictoireSignee[] } | { ok: false; message: string }> {
  if (bruts === undefined) return { ok: true, victoires: [] };
  if (!Array.isArray(bruts) || bruts.length > MAX) return { ok: false, message: 'Victoires invalides.' };
  const vues = new Map<string, VictoireSignee>();
  for (const brut of bruts as unknown[]) {
    const v = lireVictoire(brut);
    if (!v || !(await victoireAuthentique(cle, v))) return { ok: false, message: 'Une victoire a été modifiée.' };
    // Une seule victoire par partie compte.
    if (![...vues.values()].some((x) => x.partie === v.partie)) vues.set(v.id, v);
  }
  return { ok: true, victoires: [...vues.values()] };
}
