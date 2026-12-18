/**
 * Campagne solo : le serveur signe le début d'un niveau (seulement si le précédent est fini) puis,
 * à la victoire, sa récompense (pièces et parfois un pack) et ses étoiles. La récompense n'est donnée
 * qu'une fois par niveau ; une victoire rejouée avec plus d'étoiles est signée sans pièces ni pack.
 * Le navigateur envoie ses niveaux signés : sans mémoire, le serveur les relit à chaque demande.
 * L'export refuse deux récompenses pour un même niveau ou un niveau fini avant le précédent.
 */
import { articleParId } from '../../src/entities/marche/catalogue.js';
import { etoilesValides, niveauValide, recompenseNiveau } from '../../src/entities/marche/campagne.js';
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
  /** 1 à 3 (absent des niveaux réussis avant les étoiles : 1). */
  etoiles?: number;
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
    (r.etoiles !== undefined && !etoilesValides(r.etoiles)) ||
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
    ...(r.etoiles === undefined ? {} : { etoiles: r.etoiles }),
    sig: r.sig,
  };
}

async function niveauAuthentique(cle: string, n: NiveauSigne): Promise<boolean> {
  const { sig, ...contenu } = n;
  return verifier(cle, 'niveau', contenu, sig);
}

/** Lit et authentifie des niveaux ; seul le plus ancien de chaque niveau compte (les suivants : 0 pièce). */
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

/**
 * Victoire à un niveau : la première est récompensée (pièces, pack éventuel) ; une victoire rejouée
 * n'est signée que si elle bat le record d'étoiles, sans pièces ni pack.
 */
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
  const etoiles = corps.etoiles;
  if (!etoilesValides(etoiles)) return { ok: false, statut: 400, code: 'requete', message: 'Étoiles invalides.' };
  const tous = await tousLesNiveaux(cle, corps.niveaux);
  if (!tous.ok) return { ok: false, statut: 403, code: 'signature', message: tous.message };
  const precedents = tous.niveaux.filter((n) => n.niveau === jeton.niveau);
  if (tous.niveaux.some((n) => n.partie === jeton.id)) {
    return { ok: false, statut: 409, code: 'deja', message: 'Cette partie est déjà enregistrée.' };
  }
  if (precedents.length > 0) {
    const record = Math.max(...precedents.map((n) => n.etoiles ?? 1));
    if (etoiles <= record) return { ok: false, statut: 409, code: 'deja', message: 'Pas mieux que votre record.' };
    const amelioration: Niveau = {
      id: identifiantAleatoire(),
      date: heure,
      partie: jeton.id,
      debut: jeton.date,
      niveau: jeton.niveau,
      pieces: 0,
      ouverture: null,
      etoiles,
    };
    return {
      ok: true,
      niveau: { ...amelioration, sig: await signer(cle, 'niveau', amelioration) },
      ouverture: null,
      mutation: null,
    };
  }
  const lus = { niveaux: tous.niveaux };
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
    etoiles,
  };
  return { ok: true, niveau: { ...niveau, sig: await signer(cle, 'niveau', niveau) }, ouverture, mutation };
}

type OuvertureSignee = { id: string; date: string; cartes: string[]; sig: string };

/** Tous les niveaux signés envoyés, authentifiés (records d'étoiles compris). */
async function tousLesNiveaux(
  cle: string,
  bruts: unknown,
): Promise<{ ok: true; niveaux: NiveauSigne[] } | { ok: false; message: string }> {
  if (bruts === undefined) return { ok: true, niveaux: [] };
  if (!Array.isArray(bruts) || bruts.length > MAX) return { ok: false, message: 'Niveaux invalides.' };
  const niveaux: NiveauSigne[] = [];
  for (const brut of bruts as unknown[]) {
    const n = lireNiveau(brut);
    if (!n || !(await niveauAuthentique(cle, n))) return { ok: false, message: 'Un niveau a été modifié.' };
    niveaux.push(n);
  }
  return { ok: true, niveaux };
}

/**
 * Contrôle à l'export : signature, une partie une fois, niveaux dans l'ordre (le précédent fini avant),
 * première victoire conforme au barème (pack relié à son ouverture), records suivants sans pièces ni pack.
 */
export async function verifierNiveaux(
  cle: string,
  bruts: unknown,
  ouvertures: readonly { id: string; date: string; cartes: string[] }[],
): Promise<{ ok: true; niveaux: NiveauSigne[]; gagnees: Set<string> } | { ok: false; message: string }> {
  if (bruts === undefined) return { ok: true, niveaux: [], gagnees: new Set() };
  if (!Array.isArray(bruts) || bruts.length > MAX) return { ok: false, message: 'Niveaux invalides.' };
  const parId = new Map(ouvertures.map((o) => [o.id, o]));
  const lus: NiveauSigne[] = [];
  const parties = new Set<string>();
  for (const brut of bruts as unknown[]) {
    const n = lireNiveau(brut);
    if (!n) return { ok: false, message: 'Niveaux invalides.' };
    if (!(await niveauAuthentique(cle, n))) return { ok: false, message: 'Un niveau a été modifié.' };
    if (parties.has(n.partie)) return { ok: false, message: 'Une partie de campagne est enregistrée deux fois.' };
    parties.add(n.partie);
    if (Date.parse(n.date) - Date.parse(n.debut) < DUREE_MIN_NIVEAU) return { ok: false, message: 'Niveau fini trop vite.' };
    lus.push(n);
  }
  lus.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  // Première victoire de chaque niveau : récompensée selon le barème ; les suivantes : records d'étoiles.
  const parNiveau = new Map<number, NiveauSigne>();
  const gagnees = new Set<string>();
  for (const n of lus) {
    const premiere = parNiveau.get(n.niveau);
    if (premiere) {
      if (n.pieces !== 0 || n.ouverture !== null || (n.etoiles ?? 1) <= (premiere.etoiles ?? 1)) {
        return { ok: false, message: 'Un niveau est récompensé deux fois.' };
      }
      continue;
    }
    parNiveau.set(n.niveau, n);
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
  return { ok: true, niveaux: lus, gagnees };
}
