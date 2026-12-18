/**
 * Campagne solo : le serveur signe le début d'un niveau (seulement si le précédent est fini) puis,
 * à la victoire, sa récompense (pièces et parfois un pack), une seule fois par niveau.
 * Le navigateur envoie ses niveaux signés : sans mémoire, le serveur les relit à chaque demande.
 * L'export refuse deux récompenses pour un même niveau ou un niveau fini avant le précédent.
 */
import { articleParId } from '../../src/entities/marche/catalogue.js';
import { niveauValide, recompenseNiveau } from '../../src/entities/marche/campagne.js';
import type { RareteMutation } from '../../src/entities/pays/probabilites.js';
import { signer, verifier } from './hmac.js';
import { identifiantAleatoire, tirerPack } from './tirage.js';

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const MAX = 100_000;
/** Une victoire de niveau n'est acceptée qu'après ce délai depuis le début de la partie. */
export const DUREE_MIN_NIVEAU = 20_000;
const DUREE_MAX = 6 * 3600 * 1000;

type JetonNiveau = { id: string; date: string; niveau: number; sig: string };
export type Niveau = {
  id: string;
  date: string;
  partie: string;
  debut: string;
  niveau: number;
  pieces: number;
  /** Ouverture du pack offert, null s'il n'y en a pas. */
  ouverture: string | null;
};
export type NiveauSigne = Niveau & { sig: string };
type Refus = { ok: false; statut: number; code: string; message: string };

export function lireNiveau(v: unknown): NiveauSigne | null {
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
    !niveauValide(r.niveau) ||
    !Number.isInteger(r.pieces) ||
    (r.ouverture !== null && typeof r.ouverture !== 'string') ||
    typeof r.sig !== 'string'
  ) {
    return null;
  }
  return {
    id: r.id,
    date: r.date,
    partie: r.partie,
    debut: r.debut,
    niveau: r.niveau,
    pieces: r.pieces as number,
    ouverture: r.ouverture as string | null,
    sig: r.sig,
  };
}

async function niveauAuthentique(cle: string, n: NiveauSigne): Promise<boolean> {
  const { sig, ...contenu } = n;
  return verifier(cle, 'niveau', contenu, sig);
}

/** Lit et authentifie des niveaux ; un seul compte par numéro de niveau (le plus ancien). */
export async function lireNiveaux(
  cle: string,
  bruts: unknown,
): Promise<{ ok: true; niveaux: NiveauSigne[] } | { ok: false; message: string }> {
  if (bruts === undefined) return { ok: true, niveaux: [] };
  if (!Array.isArray(bruts) || bruts.length > MAX) return { ok: false, message: 'Niveaux invalides.' };
  const parNiveau = new Map<number, NiveauSigne>();
  for (const brut of bruts as unknown[]) {
    const n = lireNiveau(brut);
    if (!n || !(await niveauAuthentique(cle, n))) return { ok: false, message: 'Un niveau a été modifié.' };
    const deja = parNiveau.get(n.niveau);
    if (!deja || n.date < deja.date) parNiveau.set(n.niveau, n);
  }
  return { ok: true, niveaux: [...parNiveau.values()] };
}

function lireJeton(v: unknown): JetonNiveau | null {
  const j = v as Record<string, unknown> | null;
  if (
    typeof j !== 'object' ||
    j === null ||
    typeof j.id !== 'string' ||
    typeof j.date !== 'string' ||
    !ISO.test(j.date) ||
    !niveauValide(j.niveau) ||
    typeof j.sig !== 'string'
  ) {
    return null;
  }
  return { id: j.id, date: j.date, niveau: j.niveau, sig: j.sig };
}

/** Début d'un niveau : jeton signé, refusé si le niveau précédent n'est pas fini. */
export async function debuterNiveau(
  cle: string,
  corps: Record<string, unknown>,
  heure: string,
): Promise<{ ok: true; jeton: JetonNiveau } | Refus> {
  const niveau = corps.niveau;
  if (!niveauValide(niveau)) return { ok: false, statut: 400, code: 'requete', message: 'Niveau inconnu.' };
  const lus = await lireNiveaux(cle, corps.niveaux);
  if (!lus.ok) return { ok: false, statut: 403, code: 'signature', message: lus.message };
  if (niveau > 1 && !lus.niveaux.some((n) => n.niveau === niveau - 1)) {
    return { ok: false, statut: 409, code: 'verrouille', message: 'Finissez d’abord le niveau précédent.' };
  }
  const contenu = { id: identifiantAleatoire(), date: heure, niveau };
  return { ok: true, jeton: { ...contenu, sig: await signer(cle, 'niveau-partie', contenu) } };
}

/** Victoire à un niveau : récompense signée (pièces, pack éventuel), une seule fois par niveau. */
export async function terminerNiveau(
  cle: string,
  corps: Record<string, unknown>,
  maintenant: number,
  heure: string,
): Promise<{ ok: true; niveau: NiveauSigne; ouverture: OuvertureSignee | null; mutation: RareteMutation | null } | Refus> {
  const jeton = lireJeton(corps.partie);
  if (!jeton || !(await verifier(cle, 'niveau-partie', { id: jeton.id, date: jeton.date, niveau: jeton.niveau }, jeton.sig))) {
    return { ok: false, statut: 403, code: 'signature', message: 'Partie inconnue.' };
  }
  const ecoule = maintenant - Date.parse(jeton.date);
  if (ecoule < DUREE_MIN_NIVEAU) return { ok: false, statut: 409, code: 'trop-tot', message: 'Partie trop courte.' };
  if (ecoule > DUREE_MAX) return { ok: false, statut: 409, code: 'expiree', message: 'Partie expirée.' };
  const lus = await lireNiveaux(cle, corps.niveaux);
  if (!lus.ok) return { ok: false, statut: 403, code: 'signature', message: lus.message };
  if (lus.niveaux.some((n) => n.niveau === jeton.niveau)) {
    return { ok: false, statut: 409, code: 'deja', message: 'Récompense de ce niveau déjà reçue.' };
  }
  if (jeton.niveau > 1 && !lus.niveaux.some((n) => n.niveau === jeton.niveau - 1)) {
    return { ok: false, statut: 409, code: 'verrouille', message: 'Finissez d’abord le niveau précédent.' };
  }

  const recompense = recompenseNiveau(jeton.niveau);
  let ouverture: OuvertureSignee | null = null;
  let mutation: RareteMutation | null = null;
  if (recompense.pack) {
    const article = articleParId(recompense.pack);
    if (article?.type !== 'pack') return { ok: false, statut: 500, code: 'interne', message: 'Pack inconnu.' };
    const tirage = tirerPack(article.cartes, undefined, { rarete: article.rarete, continent: article.continent === true });
    mutation = tirage.mutation;
    const contenu = { id: identifiantAleatoire(), date: heure, cartes: tirage.cartes };
    ouverture = { ...contenu, sig: await signer(cle, 'ouverture', contenu) };
  }
  const niveau: Niveau = {
    id: identifiantAleatoire(),
    date: heure,
    partie: jeton.id,
    debut: jeton.date,
    niveau: jeton.niveau,
    pieces: recompense.pieces,
    ouverture: ouverture?.id ?? null,
  };
  return { ok: true, niveau: { ...niveau, sig: await signer(cle, 'niveau', niveau) }, ouverture, mutation };
}

type OuvertureSignee = { id: string; date: string; cartes: string[]; sig: string };

/**
 * Contrôle à l'export : signature, un niveau une fois, dans l'ordre (le précédent fini avant),
 * récompense conforme au barème, pack relié à son ouverture.
 */
export async function verifierNiveaux(
  cle: string,
  bruts: unknown,
  ouvertures: readonly { id: string; date: string; cartes: string[] }[],
): Promise<{ ok: true; niveaux: NiveauSigne[]; gagnees: Set<string> } | { ok: false; message: string }> {
  if (bruts === undefined) return { ok: true, niveaux: [], gagnees: new Set() };
  if (!Array.isArray(bruts) || bruts.length > MAX) return { ok: false, message: 'Niveaux invalides.' };
  const parId = new Map(ouvertures.map((o) => [o.id, o]));
  const parNiveau = new Map<number, NiveauSigne>();
  const parties = new Set<string>();
  const gagnees = new Set<string>();
  for (const brut of bruts as unknown[]) {
    const n = lireNiveau(brut);
    if (!n) return { ok: false, message: 'Niveaux invalides.' };
    if (!(await niveauAuthentique(cle, n))) return { ok: false, message: 'Un niveau a été modifié.' };
    if (parNiveau.has(n.niveau) || parties.has(n.partie)) return { ok: false, message: 'Un niveau est récompensé deux fois.' };
    parNiveau.set(n.niveau, n);
    parties.add(n.partie);
    if (Date.parse(n.date) - Date.parse(n.debut) < DUREE_MIN_NIVEAU) return { ok: false, message: 'Niveau fini trop vite.' };
    const attendu = recompenseNiveau(n.niveau);
    if (n.pieces !== attendu.pieces) return { ok: false, message: 'Récompense de niveau incorrecte.' };
    if (attendu.pack === null) {
      if (n.ouverture !== null) return { ok: false, message: 'Récompense de niveau incorrecte.' };
      continue;
    }
    const article = articleParId(attendu.pack);
    const o = n.ouverture === null ? undefined : parId.get(n.ouverture);
    if (!o || o.date !== n.date || article?.type !== 'pack' || o.cartes.length !== article.cartes || gagnees.has(o.id)) {
      return { ok: false, message: 'Un pack de niveau ne correspond à aucune ouverture.' };
    }
    gagnees.add(o.id);
  }
  for (const n of parNiveau.values()) {
    const precedent = parNiveau.get(n.niveau - 1);
    if (n.niveau > 1 && (!precedent || precedent.date > n.debut)) {
      return { ok: false, message: 'Un niveau a été fini avant le précédent.' };
    }
  }
  const niveaux = [...parNiveau.values()].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  return { ok: true, niveaux, gagnees };
}
