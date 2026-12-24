/**
 * Ouvertures de packs : tirées et signées par le serveur, relues quand le navigateur les renvoie.
 * Un pack acheté ou gagné est relié à son ouverture : même date, bon nombre de cartes, une seule fois.
 */
import paysJson from '../../src/data/pays.json' with { type: 'json' };
import { articleParId, CARTES_MAX, type ArticlePack } from '../../src/entities/marche/catalogue.js';
import { construireCartesContinent } from '../../src/entities/pays/cartesContinent.js';
import { estCarteObjet, estCarteSpeciale } from '../../src/entities/pays/objets.js';
import { estCartePiece, pieceParId } from '../../src/entities/pays/puzzles.js';
import { signer } from './hmac.js';
import { identifiantAleatoire, tirerPack, type Hasard } from './tirage.js';
import { incoherent, lireListe, refus, type Contexte, type Json, type Refus, type Sorte } from './commun.js';
import type { RareteMutation } from '../../src/entities/pays/probabilites.js';
import { OUVERTURE as FORME_OUVERTURE, type Ouverture, type OuvertureSignee } from '../../src/shared/evenements.js';

const PAYS = new Set((paysJson as { id: string }[]).map((p) => p.id));
const CONTINENTS = new Set(construireCartesContinent(paysJson as { continent: string; defense: number }[]).map((c) => c.id));

/** Carte connue : un pays, une carte continent, un objet, une pièce de puzzle ou une carte spéciale offerte. */
export const carteConnue = (id: string): boolean => PAYS.has(id) || CONTINENTS.has(id) || estCarteObjet(id) || estCartePiece(id) || estCarteSpeciale(id);

export const OUVERTURE: Sorte<Ouverture> = {
  type: 'ouverture',
  forme: {
    ...FORME_OUVERTURE,
    id: (v) => typeof v === 'string' && /^[0-9a-f]{12}$/.test(v),
    cartes: (v) => FORME_OUVERTURE.cartes(v) && (v as string[]).length <= CARTES_MAX && (v as string[]).every(carteConnue),
  },
  invalides: 'Historique invalide.',
  modifie: 'Une ouverture a été modifiée.',
};

/** Plafond d'ouvertures envoyées en une demande (~3,7 Mo, tient dans une requête Vercel). */
const OUVERTURES_MAX = 25_000;

/** Toutes les ouvertures du joueur, authentifiées, chacune une seule fois, dans l'ordre chronologique. */
export async function lireOuvertures(cle: string, corps: Json): Promise<{ ok: true; liste: OuvertureSignee[] } | Refus> {
  if (Array.isArray(corps.ouvertures) && corps.ouvertures.length > OUVERTURES_MAX) return refus(400, 'forme', 'Historique trop long.');
  const lues = await lireListe(cle, OUVERTURE, corps.ouvertures ?? []);
  if (!lues.ok) return lues;
  if (new Set(lues.liste.map((o) => o.id)).size !== lues.liste.length) return incoherent('Une ouverture apparaît deux fois.');
  return lues;
}

/** Ouverture renvoyée au navigateur ; la mutation sert seulement à l'affichage. */
export type PackOuvert = { ouverture: OuvertureSignee; mutation: RareteMutation | null };
export const AUCUN_PACK = { ouverture: null, mutation: null } as const;

export async function signerOuverture(cle: string, heure: string, n: number, hasard: Hasard, options: Parameters<typeof tirerPack>[1] = {}): Promise<PackOuvert> {
  const id = identifiantAleatoire(hasard);
  const tirage = tirerPack(n, { ...options, hasard });
  const contenu: Ouverture = { id, date: heure, cartes: tirage.cartes };
  return { ouverture: { ...contenu, sig: await signer(cle, 'ouverture', contenu) }, mutation: tirage.mutation };
}

/** Tire et signe un pack du catalogue (acheté ou gagné) ; null si l'article n'est pas un pack. */
export async function ouvrirPack({ cle, heure }: Contexte, idArticle: string, hasard: Hasard): Promise<PackOuvert | null> {
  const article = articleParId(idArticle);
  if (article?.type !== 'pack') return null;
  return signerOuverture(cle, heure, article.cartes, hasard, { rarete: article.rarete, continent: article.continent === true, puzzle: article.puzzle });
}

/** Nombre de cartes actuel du pack, ou celui d'une ancienne version. */
const tailleConnue = (article: ArticlePack, n: number): boolean => n === article.cartes || article.anciennesTailles?.includes(n) === true;

/**
 * Relie, à l'export, un pack acheté ou gagné à son ouverture : elle existe, porte la même date,
 * a le nombre et le genre de cartes du pack et n'est pas déjà reliée (ajoutée alors à `reliees`).
 */
export function relierPack(
  idArticle: string,
  idOuverture: string | null,
  date: string,
  ouvertures: ReadonlyMap<string, Ouverture>,
  reliees: Set<string>,
): boolean {
  const article = articleParId(idArticle);
  const o = idOuverture === null ? undefined : ouvertures.get(idOuverture);
  if (article?.type !== 'pack' || !o || o.date !== date || !tailleConnue(article, o.cartes.length) || reliees.has(o.id)) {
    return false;
  }
  if (o.cartes.some(estCarteSpeciale) || o.cartes.some((c) => pieceParId(c)?.puzzle !== article.puzzle)) {
    return false;
  }
  reliees.add(o.id);
  return true;
}
