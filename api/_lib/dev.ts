/**
 * Outils de développement : acceptés par le serveur local (`npm run dev`) et, en ligne, seulement avec
 * le code secret CODE_DEV (variable d'environnement Vercel ; absente ou trop courte : outils fermés).
 *
 * Le navigateur joint `dev: { code, probas, coffre, forcer }` à n'importe quelle action :
 *   code    code d'accès, inutile en local
 *   probas  chances du tirage, à la place de PROBABILITES
 *   coffre  poids de chaque lot de la récompense du jour
 *   forcer  ignore la limite d'une récompense par jour
 * Avec l'accès, l'export ne contrôle plus le rythme des packs ni des récompenses.
 */
import { PROBABILITES, RARETES_MUTATION, type Probabilites } from '../../src/entities/pays/probabilites.js';
import { RARETES } from '../../src/entities/pays/rarete.js';
import { LOTS_RECOMPENSE } from '../../src/entities/marche/recompenses.js';
import { signer } from './hmac.js';
import { signerPacks } from './packs.js';
import { refus, type Contexte, type Json, type Refus, type ReglagesDev, type Reponse } from './commun.js';
import { RESERVE_MAX } from '../../src/shared/packs.js';

/** Poids le plus grand et le plus petit (hors 0) que le tirage sait distinguer. */
const POIDS_MAX = 10_000;
const POIDS_MIN = 0.0001;

const objet = (v: unknown): Json | null => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Json) : null);
const nombreEntre = (v: unknown, max: number): v is number => typeof v === 'number' && v >= 0 && v <= max;

function lirePoids<K extends string>(v: unknown, cles: readonly K[]): Record<K, number> | null {
  const o = objet(v);
  if (!o || !cles.every((c) => nombreEntre(o[c], POIDS_MAX)) || !cles.some((c) => (o[c] as number) >= POIDS_MIN)) return null;
  return Object.fromEntries(cles.map((c) => [c, o[c]])) as Record<K, number>;
}

function lireProbas(v: unknown): Probabilites | null {
  const o = objet(v);
  if (!o || !nombreEntre(o.mutation, 100) || !nombreEntre(o.objet, 100)) return null;
  const mutations = lirePoids(o.mutations, RARETES_MUTATION);
  const cartes = lirePoids(o.cartes, RARETES.map((r) => r.id));
  return mutations && cartes ? { mutation: o.mutation, objet: o.objet, mutations, cartes } : null;
}

/** Code plus court : trop facile à deviner, les outils restent fermés. */
const CODE_MIN = 12;

export type AccesDev = { local?: boolean; code?: string };

/** Accès accordé ? Les codes sont comparés par leur signature : la durée ne révèle rien du bon code. */
async function autorise(cle: string, recu: unknown, acces: AccesDev): Promise<boolean> {
  if (acces.local === true) return true;
  if (typeof recu !== 'string' || !acces.code || acces.code.length < CODE_MIN) return false;
  return (await signer(cle, 'dev', { code: recu })) === (await signer(cle, 'dev', { code: acces.code }));
}

/** Réglages joints à la demande (aucun : les règles normales), ou refus. */
export async function lireDev(cle: string, corps: Json, acces: AccesDev): Promise<{ ok: true; dev: ReglagesDev } | Refus> {
  if (corps.dev === undefined) return { ok: true, dev: { libre: false, probas: PROBABILITES, coffre: null, forcer: false } };
  const recu = objet(corps.dev);
  if (!(await autorise(cle, recu?.code, acces))) return refus(403, 'dev', 'Code refusé.');
  const probas = recu?.probas === undefined ? PROBABILITES : lireProbas(recu.probas);
  const coffre = recu?.coffre === undefined ? null : lirePoids(recu.coffre, LOTS_RECOMPENSE.map((l) => l.id));
  if (!recu || !probas || (recu.coffre !== undefined && !coffre)) {
    return refus(400, 'dev', 'Panneau Dev : probabilités invalides (un groupe entier à 0 ?).');
  }
  return { ok: true, dev: { libre: true, probas, coffre, forcer: recu.forcer === true } };
}

/** Réserve remise à 5 packs. Réservé à qui a l'accès. */
export async function remplirReserve({ cle, heure, dev }: Contexte): Promise<Reponse> {
  if (!dev.libre) return refus(403, 'dev', 'Code refusé.');
  return { ok: true, packs: await signerPacks(cle, { reserve: RESERVE_MAX, depuis: heure }) };
}

/** Vérifie le code d'accès (déjà contrôlé par lireDev, qui refuse un mauvais code). */
export async function verifierAcces({ dev }: Contexte): Promise<Reponse> {
  return dev.libre ? { ok: true } : refus(403, 'dev', 'Code refusé.');
}
