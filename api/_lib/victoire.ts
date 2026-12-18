/**
 * Super pack offert à chaque victoire contre le bot.
 * La partie se joue dans le navigateur : le serveur signe son début (jeton) puis, à la victoire,
 * offre un super pack par jeton, au plus tôt DUREE_MIN après le début, et 200 pièces par carte encore en vie
 * (nombre annoncé par le navigateur, 1 à 5). L'export refuse deux victoires pour un même jeton.
 * Une défaite est aussi signée, pour retirer des trophées. Une partie a un seul résultat.
 * Le serveur ne peut pas vérifier le déroulé de la partie elle-même.
 */
import {
  articleParId,
  PACK_VICTOIRE,
  PIECES_PAR_SURVIVANTE,
  SURVIVANTES_MAX,
} from '../../src/entities/marche/catalogue.js';
import {
  CARTES_MAX_PARTIE,
  tropheesDefaite,
  tropheesVictoire,
  TROPHEES_PAR_CARTE_EN_VIE,
} from '../../src/entities/marche/trophees.js';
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
  /** Trophées gagnés : 1 par carte adverse détruite, 2 par carte à soi en vie (absent avant les trophées). */
  trophees?: number;
};
/** Défaite : trophées perdus (négatif). */
export type Defaite = { id: string; date: string; partie: string; debut: string; trophees: number };
type DefaiteSignee = Defaite & { sig: string };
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
    (r.trophees !== undefined && !Number.isInteger(r.trophees)) ||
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
    ...(r.trophees === undefined ? {} : { trophees: r.trophees as number }),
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

  const battues = corps.battues;
  if (!Number.isInteger(battues) || (battues as number) < 0 || (battues as number) > CARTES_MAX_PARTIE) {
    return { ok: false, statut: 400, code: 'requete', message: 'Nombre de cartes battues invalide.' };
  }
  const deja = await resultatConnu(cle, jeton.id, corps.victoires, corps.defaites);
  if (deja) return deja;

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
    trophees: tropheesVictoire(battues as number, vivantes as number),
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
    // Trophées cohérents avec les cartes en vie (déduites des pièces) et 0 à 5 cartes battues.
    const enVie = v.pieces / PIECES_PAR_SURVIVANTE;
    if (
      v.trophees !== undefined &&
      (v.trophees < enVie * TROPHEES_PAR_CARTE_EN_VIE || v.trophees > tropheesVictoire(CARTES_MAX_PARTIE, enVie))
    ) {
      return { ok: false, message: 'Trophées de victoire incorrects.' };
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

async function defaiteAuthentique(cle: string, d: DefaiteSignee): Promise<boolean> {
  const { sig, ...contenu } = d;
  return verifier(cle, 'defaite', contenu, sig);
}

export function lireDefaite(v: unknown): DefaiteSignee | null {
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
    !Number.isInteger(r.trophees) ||
    typeof r.sig !== 'string'
  ) {
    return null;
  }
  return { id: r.id, date: r.date, partie: r.partie, debut: r.debut, trophees: r.trophees as number, sig: r.sig };
}

/** Refus si la partie a déjà un résultat signé (victoire ou défaite) parmi ceux envoyés. */
async function resultatConnu(
  cle: string,
  partie: string,
  victoires: unknown,
  defaites: unknown,
): Promise<{ ok: false; statut: number; code: string; message: string } | null> {
  const invalide = { ok: false as const, statut: 400, code: 'requete', message: 'Résultats invalides.' };
  const deja = { ok: false as const, statut: 409, code: 'deja', message: 'Le résultat de cette partie est déjà enregistré.' };
  for (const liste of [victoires, defaites]) {
    if (liste !== undefined && (!Array.isArray(liste) || liste.length > MAX)) return invalide;
  }
  for (const brut of (victoires ?? []) as unknown[]) {
    const v = lireVictoire(brut);
    if (v && v.partie === partie && (await victoireAuthentique(cle, v))) return deja;
  }
  for (const brut of (defaites ?? []) as unknown[]) {
    const d = lireDefaite(brut);
    if (d && d.partie === partie && (await defaiteAuthentique(cle, d))) return deja;
  }
  return null;
}

/** Défaite : trophées perdus, signés. */
export async function enregistrerDefaite(
  cle: string,
  corps: Record<string, unknown>,
  maintenant: number,
  heure: string,
): Promise<{ ok: true; defaite: DefaiteSignee } | { ok: false; statut: number; code: string; message: string }> {
  const jeton = lireJeton(corps.partie);
  if (!jeton || !(await verifier(cle, 'partie', { id: jeton.id, date: jeton.date }, jeton.sig))) {
    return { ok: false, statut: 403, code: 'signature', message: 'Partie inconnue.' };
  }
  if (maintenant - Date.parse(jeton.date) > DUREE_MAX) {
    return { ok: false, statut: 409, code: 'expiree', message: 'Partie expirée.' };
  }
  const perdues = corps.perdues;
  const adverses = corps.adversesVivantes;
  if (
    !Number.isInteger(perdues) ||
    (perdues as number) < 0 ||
    (perdues as number) > CARTES_MAX_PARTIE ||
    !Number.isInteger(adverses) ||
    (adverses as number) < 1 ||
    (adverses as number) > CARTES_MAX_PARTIE
  ) {
    return { ok: false, statut: 400, code: 'requete', message: 'Résultat de partie invalide.' };
  }
  const deja = await resultatConnu(cle, jeton.id, corps.victoires, corps.defaites);
  if (deja) return deja;
  const defaite: Defaite = {
    id: identifiantAleatoire(),
    date: heure,
    partie: jeton.id,
    debut: jeton.date,
    trophees: tropheesDefaite(perdues as number, adverses as number),
  };
  return { ok: true, defaite: { ...defaite, sig: await signer(cle, 'defaite', defaite) } };
}

/** Contrôle à l'export : signature, une défaite par partie, jamais en plus d'une victoire, trophées plausibles. */
export async function verifierDefaites(
  cle: string,
  bruts: unknown,
  partiesGagnees: ReadonlySet<string>,
): Promise<{ ok: true; defaites: DefaiteSignee[] } | { ok: false; message: string }> {
  if (bruts === undefined) return { ok: true, defaites: [] };
  if (!Array.isArray(bruts) || bruts.length > MAX) return { ok: false, message: 'Défaites invalides.' };
  const parties = new Set<string>();
  const defaites: DefaiteSignee[] = [];
  const pire = tropheesDefaite(CARTES_MAX_PARTIE, CARTES_MAX_PARTIE);
  for (const brut of bruts as unknown[]) {
    const d = lireDefaite(brut);
    if (!d) return { ok: false, message: 'Défaites invalides.' };
    if (!(await defaiteAuthentique(cle, d))) return { ok: false, message: 'Une défaite a été modifiée.' };
    if (parties.has(d.partie) || partiesGagnees.has(d.partie)) {
      return { ok: false, message: 'Deux résultats pour une même partie.' };
    }
    parties.add(d.partie);
    if (d.trophees > -TROPHEES_PAR_CARTE_EN_VIE || d.trophees < pire) {
      return { ok: false, message: 'Trophées de défaite incorrects.' };
    }
    defaites.push(d);
  }
  defaites.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  return { ok: true, defaites };
}
