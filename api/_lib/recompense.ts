/**
 * Récompense du jour. Le serveur, sans mémoire, refuse une deuxième récompense le même jour
 * parmi celles que le navigateur envoie ; l'export rejoue tout et refuse deux récompenses un même jour.
 */
import { articleParId } from '../../src/entities/marche/catalogue.js';
import { jourDe, lotParId, LOTS_RECOMPENSE } from '../../src/entities/marche/recompenses.js';
import type { Probabilites, RareteMutation } from '../../src/entities/pays/probabilites.js';
import { signer, verifier } from './hmac.js';
import { entierAleatoire, identifiantAleatoire, tirerPack } from './tirage.js';

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const JOUR = /^\d{4}-\d{2}-\d{2}$/;
const MAX = 100_000;

/** `pieces` : gain en pièces (0 pour un pack) ; `ouverture` : id de l'ouverture du pack gagné. */
export type Recompense = { id: string; date: string; jour: string; lot: string; pieces: number; ouverture: string | null };
type Signee = Recompense & { sig: string };

export function lireRecompense(v: unknown): Signee | null {
  const r = v as Record<string, unknown> | null;
  if (
    typeof r !== 'object' ||
    r === null ||
    typeof r.id !== 'string' ||
    typeof r.date !== 'string' ||
    !ISO.test(r.date) ||
    typeof r.jour !== 'string' ||
    !JOUR.test(r.jour) ||
    typeof r.lot !== 'string' ||
    !Number.isInteger(r.pieces) ||
    (r.ouverture !== null && typeof r.ouverture !== 'string') ||
    typeof r.sig !== 'string'
  ) {
    return null;
  }
  return {
    id: r.id,
    date: r.date,
    jour: r.jour,
    lot: r.lot,
    pieces: r.pieces as number,
    ouverture: r.ouverture as string | null,
    sig: r.sig,
  };
}

export async function recompenseAuthentique(cle: string, r: Signee): Promise<boolean> {
  const { sig, ...contenu } = r;
  return verifier(cle, 'recompense', contenu, sig);
}

/** Lit et authentifie une liste de récompenses (chacune comptée une fois). */
export async function lireRecompenses(
  cle: string,
  bruts: unknown,
): Promise<{ ok: true; recompenses: Signee[] } | { ok: false; message: string }> {
  if (bruts === undefined) return { ok: true, recompenses: [] };
  if (!Array.isArray(bruts) || bruts.length > MAX) return { ok: false, message: 'Récompenses invalides.' };
  const vues = new Map<string, Signee>();
  for (const brut of bruts as unknown[]) {
    const r = lireRecompense(brut);
    if (!r || !(await recompenseAuthentique(cle, r))) return { ok: false, message: 'Une récompense a été modifiée.' };
    vues.set(r.id, r);
  }
  return { ok: true, recompenses: [...vues.values()] };
}

function tirerLot() {
  const total = LOTS_RECOMPENSE.reduce((s, l) => s + l.chance, 0);
  let tirage = entierAleatoire(total);
  for (const l of LOTS_RECOMPENSE) {
    if (tirage < l.chance) return l;
    tirage -= l.chance;
  }
  return LOTS_RECOMPENSE[0]!;
}

export type ResultatRecompense =
  | {
      ok: true;
      recompense: Signee;
      ouverture: { id: string; date: string; cartes: string[]; sig: string } | null;
      mutation: RareteMutation | null;
    }
  | { ok: false; statut: number; code: string; message: string };

/** `forcer` (débogage seulement) : ignore la limite d'une récompense par jour. */
export async function reclamer(
  cle: string,
  corps: Record<string, unknown>,
  maintenant: number,
  heure: string,
  probas: Probabilites | undefined,
  forcer: boolean,
): Promise<ResultatRecompense> {
  const lues = await lireRecompenses(cle, corps.recompenses);
  if (!lues.ok) return { ok: false, statut: 403, code: 'signature', message: lues.message };
  const jour = jourDe(maintenant);
  if (!forcer && lues.recompenses.some((r) => r.jour === jour)) {
    return { ok: false, statut: 409, code: 'deja', message: 'Récompense du jour déjà récupérée. Revenez demain !' };
  }

  const lot = tirerLot();
  let ouverture: { id: string; date: string; cartes: string[]; sig: string } | null = null;
  let mutation: RareteMutation | null = null;
  if (lot.type === 'pack') {
    const article = articleParId(lot.article);
    if (article?.type !== 'pack') return { ok: false, statut: 500, code: 'interne', message: 'Lot inconnu.' };
    const tirage = tirerPack(article.cartes, probas, { rarete: article.rarete, continent: article.continent === true });
    mutation = tirage.mutation;
    const contenu = { id: identifiantAleatoire(), date: heure, cartes: tirage.cartes };
    ouverture = { ...contenu, sig: await signer(cle, 'ouverture', contenu) };
  }
  const recompense: Recompense = {
    id: identifiantAleatoire(),
    date: heure,
    jour,
    lot: lot.id,
    pieces: lot.type === 'pieces' ? lot.pieces : 0,
    ouverture: ouverture?.id ?? null,
  };
  return { ok: true, recompense: { ...recompense, sig: await signer(cle, 'recompense', recompense) }, ouverture, mutation };
}

/**
 * Contrôle à l'export : signature, un seul jour par récompense et jour cohérent avec sa date,
 * gain conforme au lot, pack relié à une ouverture existante du bon nombre de cartes.
 * Renvoie aussi les ouvertures gagnées, exclues du rythme des packs gratuits.
 */
export async function verifierRecompenses(
  cle: string,
  bruts: unknown,
  ouvertures: readonly { id: string; date: string; cartes: string[] }[],
): Promise<{ ok: true; recompenses: Signee[]; gagnees: Set<string> } | { ok: false; message: string }> {
  if (bruts === undefined) return { ok: true, recompenses: [], gagnees: new Set() };
  if (!Array.isArray(bruts) || bruts.length > MAX) return { ok: false, message: 'Récompenses invalides.' };
  const parId = new Map(ouvertures.map((o) => [o.id, o]));
  const ids = new Set<string>();
  const jours = new Set<string>();
  const gagnees = new Set<string>();
  const recompenses: Signee[] = [];
  for (const brut of bruts as unknown[]) {
    const r = lireRecompense(brut);
    if (!r) return { ok: false, message: 'Récompenses invalides.' };
    if (!(await recompenseAuthentique(cle, r))) return { ok: false, message: 'Une récompense a été modifiée.' };
    if (ids.has(r.id)) return { ok: false, message: 'Une récompense apparaît deux fois.' };
    ids.add(r.id);
    if (jours.has(r.jour) || r.jour !== jourDe(Date.parse(r.date))) {
      return { ok: false, message: 'Plus d’une récompense le même jour.' };
    }
    jours.add(r.jour);
    const lot = lotParId(r.lot);
    if (!lot) return { ok: false, message: 'Récompense inconnue.' };
    if (lot.type === 'pieces') {
      if (r.pieces !== lot.pieces || r.ouverture !== null) return { ok: false, message: 'Récompense incorrecte.' };
    } else {
      const article = articleParId(lot.article);
      const o = r.ouverture === null ? undefined : parId.get(r.ouverture);
      if (
        r.pieces !== 0 ||
        article?.type !== 'pack' ||
        !o ||
        o.date !== r.date ||
        o.cartes.length !== article.cartes ||
        gagnees.has(o.id)
      ) {
        return { ok: false, message: 'Un pack gagné ne correspond à aucune ouverture.' };
      }
      gagnees.add(o.id);
    }
    recompenses.push(r);
  }
  recompenses.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  return { ok: true, recompenses, gagnees };
}
