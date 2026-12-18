/**
 * Marché : le serveur, sans mémoire, recalcule le solde à partir des recyclages et des achats
 * signés que le navigateur envoie, vérifie le prix dans le catalogue, puis signe l'achat
 * (et l'ouverture du pack acheté, tirée aussitôt). L'export rejoue tout l'historique.
 */
import { articleParId, type Article } from '../../src/entities/marche/catalogue.js';
import type { RareteMutation } from '../../src/entities/pays/probabilites.js';
import { signer, verifier } from './hmac.js';
import { identifiantAleatoire, tirerPack } from './tirage.js';
import { lireRecompenses } from './recompense.js';
import { lireVictoires } from './victoire.js';
import { lireNiveaux } from './campagne.js';

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
export const EVENEMENTS_MAX = 100_000;

/** `ouverture` : id de l'ouverture du pack acheté ; null pour un skin. */
export type Achat = { id: string; date: string; article: string; prix: number; ouverture: string | null };
type Recyclage = { id: string; date: string; ouverture: string; index: number; pays: string; pieces: number };

export function lireAchat(v: unknown): (Achat & { sig: string }) | null {
  const a = v as Record<string, unknown> | null;
  if (
    typeof a !== 'object' ||
    a === null ||
    typeof a.id !== 'string' ||
    typeof a.date !== 'string' ||
    !ISO.test(a.date) ||
    typeof a.article !== 'string' ||
    !Number.isInteger(a.prix) ||
    (a.ouverture !== null && typeof a.ouverture !== 'string') ||
    typeof a.sig !== 'string'
  ) {
    return null;
  }
  return { id: a.id, date: a.date, article: a.article, prix: a.prix as number, ouverture: a.ouverture as string | null, sig: a.sig };
}

function sansSig<T extends { sig: string }>(objet: T): Omit<T, 'sig'> {
  const copie: Partial<T> = { ...objet };
  delete copie.sig;
  return copie as Omit<T, 'sig'>;
}

export async function achatAuthentique(cle: string, a: Achat & { sig: string }): Promise<boolean> {
  return verifier(cle, 'achat', sansSig(a), a.sig);
}

function lireRecyclage(v: unknown): (Recyclage & { sig: string }) | null {
  const r = v as Record<string, unknown> | null;
  if (
    typeof r !== 'object' ||
    r === null ||
    typeof r.id !== 'string' ||
    typeof r.date !== 'string' ||
    typeof r.ouverture !== 'string' ||
    !Number.isInteger(r.index) ||
    typeof r.pays !== 'string' ||
    !Number.isInteger(r.pieces) ||
    typeof r.sig !== 'string'
  ) {
    return null;
  }
  return {
    id: r.id,
    date: r.date,
    ouverture: r.ouverture,
    index: r.index as number,
    pays: r.pays,
    pieces: r.pieces as number,
    sig: r.sig,
  };
}

type Solde = { ok: true; solde: number; skins: Set<string> } | { ok: false; message: string };

/** Solde = pièces des recyclages, des récompenses, des victoires et de la campagne − prix des achats, chaque événement compté une fois. */
async function soldeSigne(
  cle: string,
  recyclagesBruts: unknown,
  achatsBruts: unknown,
  recompensesBrutes: unknown,
  victoiresBrutes: unknown,
  niveauxBruts: unknown,
): Promise<Solde> {
  const recyclages = recyclagesBruts ?? [];
  const achats = achatsBruts ?? [];
  if (!Array.isArray(recyclages) || !Array.isArray(achats) || recyclages.length + achats.length > EVENEMENTS_MAX) {
    return { ok: false, message: 'Historique invalide.' };
  }
  let solde = 0;
  const cartes = new Set<string>();
  const ids = new Set<string>();
  for (const brut of recyclages as unknown[]) {
    const r = lireRecyclage(brut);
    if (!r || !(await verifier(cle, 'recyclage', sansSig(r), r.sig))) return { ok: false, message: 'Un recyclage a été modifié.' };
    const carte = `${r.ouverture}-${r.index}`;
    if (ids.has(r.id) || cartes.has(carte)) continue; // compté une seule fois
    ids.add(r.id);
    cartes.add(carte);
    solde += r.pieces;
  }
  const recompenses = await lireRecompenses(cle, recompensesBrutes);
  if (!recompenses.ok) return { ok: false, message: recompenses.message };
  for (const r of recompenses.recompenses) solde += r.pieces;
  const victoires = await lireVictoires(cle, victoiresBrutes);
  if (!victoires.ok) return { ok: false, message: victoires.message };
  for (const v of victoires.victoires) solde += v.pieces;
  const niveaux = await lireNiveaux(cle, niveauxBruts);
  if (!niveaux.ok) return { ok: false, message: niveaux.message };
  for (const n of niveaux.niveaux) solde += n.pieces;
  const skins = new Set<string>();
  for (const brut of achats as unknown[]) {
    const a = lireAchat(brut);
    if (!a || !(await achatAuthentique(cle, a))) return { ok: false, message: 'Un achat a été modifié.' };
    if (ids.has(a.id)) continue;
    ids.add(a.id);
    solde -= a.prix;
    if (articleParId(a.article)?.type === 'skin') skins.add(a.article);
  }
  return { ok: true, solde, skins };
}

export type ResultatAchat =
  | {
      ok: true;
      achat: Achat & { sig: string };
      ouverture: { id: string; date: string; cartes: string[]; sig: string } | null;
      mutation: RareteMutation | null;
    }
  | { ok: false; statut: number; code: string; message: string };

export async function acheter(
  cle: string,
  corps: Record<string, unknown>,
  heure: string,
): Promise<ResultatAchat> {
  const article: Article | undefined = typeof corps.article === 'string' ? articleParId(corps.article) : undefined;
  if (!article || article.prix <= 0) return { ok: false, statut: 400, code: 'article', message: 'Article inconnu.' };

  const solde = await soldeSigne(cle, corps.recyclages, corps.achats, corps.recompenses, corps.victoires, corps.niveaux);
  if (!solde.ok) return { ok: false, statut: 403, code: 'signature', message: solde.message };
  if (article.type === 'skin' && solde.skins.has(article.id)) {
    return { ok: false, statut: 409, code: 'possede', message: 'Vous possédez déjà cette décoration.' };
  }
  if (solde.solde < article.prix) {
    return { ok: false, statut: 402, code: 'solde', message: 'Pas assez de pièces.' };
  }

  let ouverture: { id: string; date: string; cartes: string[]; sig: string } | null = null;
  let mutation: RareteMutation | null = null;
  if (article.type === 'pack') {
    const tirage = tirerPack(article.cartes, undefined, { rarete: article.rarete, continent: article.continent === true });
    mutation = tirage.mutation;
    const contenu = { id: identifiantAleatoire(), date: heure, cartes: tirage.cartes };
    ouverture = { ...contenu, sig: await signer(cle, 'ouverture', contenu) };
  }
  const achat: Achat = { id: identifiantAleatoire(), date: heure, article: article.id, prix: article.prix, ouverture: ouverture?.id ?? null };
  return { ok: true, achat: { ...achat, sig: await signer(cle, 'achat', achat) }, ouverture, mutation };
}

/**
 * Contrôle des achats à l'export : signatures, prix du catalogue, pack relié à une ouverture
 * existante du bon nombre de cartes (une ouverture par achat), skin acheté une seule fois.
 * Renvoie aussi les ouvertures achetées, exclues du rythme des packs gratuits.
 */
export async function verifierAchats(
  cle: string,
  bruts: unknown,
  ouvertures: readonly { id: string; date: string; cartes: string[] }[],
): Promise<{ ok: true; achats: (Achat & { sig: string })[]; achetees: Set<string> } | { ok: false; message: string }> {
  if (bruts === undefined) return { ok: true, achats: [], achetees: new Set() };
  if (!Array.isArray(bruts) || bruts.length > EVENEMENTS_MAX) return { ok: false, message: 'Achats invalides.' };
  const parId = new Map(ouvertures.map((o) => [o.id, o]));
  const ids = new Set<string>();
  const achetees = new Set<string>();
  const skins = new Set<string>();
  const achats: (Achat & { sig: string })[] = [];
  for (const brut of bruts as unknown[]) {
    const a = lireAchat(brut);
    if (!a) return { ok: false, message: 'Achats invalides.' };
    if (!(await achatAuthentique(cle, a))) return { ok: false, message: 'Un achat a été modifié.' };
    if (ids.has(a.id)) return { ok: false, message: 'Un achat apparaît deux fois.' };
    ids.add(a.id);
    const article = articleParId(a.article);
    if (!article || article.prix !== a.prix) return { ok: false, message: 'Achat inconnu ou prix incorrect.' };
    if (article.type === 'pack') {
      const o = a.ouverture === null ? undefined : parId.get(a.ouverture);
      if (!o || o.date !== a.date || o.cartes.length !== article.cartes || achetees.has(o.id)) {
        return { ok: false, message: 'Un pack acheté ne correspond à aucune ouverture.' };
      }
      achetees.add(o.id);
    } else {
      if (a.ouverture !== null || skins.has(article.id)) return { ok: false, message: 'Décoration achetée deux fois.' };
      skins.add(article.id);
    }
    achats.push(a);
  }
  achats.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  return { ok: true, achats, achetees };
}

/** Le solde ne doit jamais passer sous zéro, en rejouant recyclages et achats dans l'ordre. */
export function soldeJamaisNegatif(
  recyclages: readonly { date: string; pieces: number }[],
  achats: readonly { date: string; prix: number }[],
  recompenses: readonly { date: string; pieces: number }[] = [],
  victoires: readonly { date: string; pieces: number }[] = [],
  niveaux: readonly { date: string; pieces: number }[] = [],
): boolean {
  // À date égale, le gain passe avant la dépense.
  const evenements = [
    ...recyclages.map((r) => ({ date: r.date, montant: r.pieces, ordre: 0 })),
    ...recompenses.map((r) => ({ date: r.date, montant: r.pieces, ordre: 0 })),
    ...victoires.map((v) => ({ date: v.date, montant: v.pieces, ordre: 0 })),
    ...niveaux.map((n) => ({ date: n.date, montant: n.pieces, ordre: 0 })),
    ...achats.map((a) => ({ date: a.date, montant: -a.prix, ordre: 1 })),
  ].sort((x, y) => x.date.localeCompare(y.date) || x.ordre - y.ordre);
  let solde = 0;
  for (const e of evenements) {
    solde += e.montant;
    if (solde < 0) return false;
  }
  return true;
}
