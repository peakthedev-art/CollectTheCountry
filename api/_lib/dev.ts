/**
 * Outils de développement, acceptés seulement par le serveur local (`npm run dev`) : voir vite.config.ts.
 * En ligne, la fonction Vercel n'active jamais ce mode et refuse toute demande qui en contient.
 *
 * Le navigateur joint `dev: { probas, coffre, forcer }` à n'importe quelle action :
 *   probas  chances du tirage, à la place de PROBABILITES
 *   coffre  poids de chaque lot de la récompense du jour
 *   forcer  ignore la limite d'une récompense par jour
 */
import { PROBABILITES, RARETES_MUTATION, type Probabilites } from '../../src/entities/pays/probabilites.js';
import { RARETES } from '../../src/entities/pays/rarete.js';
import { LOTS_RECOMPENSE } from '../../src/entities/marche/recompenses.js';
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

/** Réglages joints à la demande (aucun : les règles normales), ou refus. */
export function lireDev(corps: Json, autorise: boolean): { ok: true; dev: ReglagesDev } | Refus {
  const normal: ReglagesDev = { probas: PROBABILITES, coffre: null, forcer: false };
  if (corps.dev === undefined) return { ok: true, dev: normal };
  if (!autorise) return refus(403, 'dev', 'Action réservée au développement.');
  const recu = objet(corps.dev);
  const probas = recu?.probas === undefined ? PROBABILITES : lireProbas(recu.probas);
  const coffre = recu?.coffre === undefined ? null : lirePoids(recu.coffre, LOTS_RECOMPENSE.map((l) => l.id));
  if (!recu || !probas || (recu.coffre !== undefined && !coffre)) {
    return refus(400, 'dev', 'Panneau Dev : probabilités invalides (un groupe entier à 0 ?).');
  }
  return { ok: true, dev: { probas, coffre, forcer: recu.forcer === true } };
}

/** Réserve remise à 5 packs. Un historique rempli ainsi dépasse le rythme : son export est refusé. */
export async function remplirReserve({ cle, heure }: Contexte): Promise<Reponse> {
  return { ok: true, packs: await signerPacks(cle, { reserve: RESERVE_MAX, depuis: heure }) };
}
