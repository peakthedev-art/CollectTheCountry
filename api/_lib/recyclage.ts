/** Recyclage des doublons : le serveur vérifie la carte et sa preuve de doublon, puis signe la revente. */
import paysJson from '../../src/data/pays.json' with { type: 'json' };
import { prixDe } from '../../src/entities/pays/prix.js';
import { construireCartesContinent, PRIX_CARTE_CONTINENT } from '../../src/entities/pays/cartesContinent.js';
import { signer, verifier } from './hmac.js';
import { identifiantAleatoire } from './tirage.js';
import { CARTES_MAX } from '../../src/entities/marche/catalogue.js';

type PaysPrix = { id: string; pouvoir: number; defense: number };
const PAYS = new Map((paysJson as PaysPrix[]).map((p) => [p.id, p]));
const CONTINENTS = new Set(construireCartesContinent(paysJson as { continent: string; pouvoir: number; defense: number }[]).map((c) => c.id));

/** Carte connue : un pays ou une carte continent. */
export const carteConnue = (id: string): boolean => PAYS.has(id) || CONTINENTS.has(id);
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

export type Ouverture = { id: string; date: string; cartes: string[] };
export type Recyclage = { id: string; date: string; ouverture: string; index: number; pays: string; pieces: number };

export function prixDuPays(id: string): number | null {
  if (CONTINENTS.has(id)) return PRIX_CARTE_CONTINENT;
  const p = PAYS.get(id);
  return p ? prixDe(p.pouvoir, p.defense) : null;
}

/** Ouverture signée reçue du navigateur : forme puis signature. */
export async function lireOuvertureSignee(cle: string, v: unknown): Promise<(Ouverture & { sig: string }) | null> {
  const o = v as Record<string, unknown> | null;
  if (
    typeof o !== 'object' ||
    o === null ||
    typeof o.id !== 'string' ||
    !/^[0-9a-f]{12}$/.test(o.id) ||
    typeof o.date !== 'string' ||
    !ISO.test(o.date) ||
    typeof o.sig !== 'string' ||
    !Array.isArray(o.cartes) ||
    o.cartes.length < 1 ||
    o.cartes.length > CARTES_MAX ||
    !o.cartes.every((c) => typeof c === 'string' && carteConnue(c))
  ) {
    return null;
  }
  const ouverture = { id: o.id, date: o.date, cartes: o.cartes as string[] };
  return (await verifier(cle, 'ouverture', ouverture, o.sig)) ? { ...ouverture, sig: o.sig } : null;
}

export type ResultatRecyclage =
  | { ok: true; recyclage: Recyclage & { sig: string } }
  | { ok: false; statut: number; code: string; message: string };

/**
 * `carte` : l'exemplaire à recycler ; `preuve` : un autre exemplaire du même pays, qui reste.
 * Le serveur, sans mémoire, ne peut pas savoir si la preuve a déjà été recyclée :
 * l'export rejoue tous les recyclages et refuse un historique incohérent.
 */
export async function recycler(cle: string, corps: Record<string, unknown>, heure: string): Promise<ResultatRecyclage> {
  const carte = corps.carte as Record<string, unknown> | null;
  const preuve = corps.preuve as Record<string, unknown> | null;
  if (typeof carte !== 'object' || carte === null || typeof preuve !== 'object' || preuve === null) {
    return { ok: false, statut: 400, code: 'forme', message: 'Carte ou preuve manquante.' };
  }
  const index = carte.index;
  const indexPreuve = preuve.index;
  const o = await lireOuvertureSignee(cle, carte.ouverture);
  const p = await lireOuvertureSignee(cle, preuve.ouverture);
  if (!o || !p) return { ok: false, statut: 403, code: 'signature', message: 'Ouverture modifiée ou invalide.' };
  const positionValide = (i: unknown, n: number) => Number.isInteger(i) && (i as number) >= 0 && (i as number) < n;
  if (!positionValide(index, o.cartes.length) || !positionValide(indexPreuve, p.cartes.length)) {
    return { ok: false, statut: 400, code: 'forme', message: 'Position de carte invalide.' };
  }

  const pays = o.cartes[index as number]!;
  if (p.cartes[indexPreuve as number] !== pays || (o.id === p.id && index === indexPreuve)) {
    return { ok: false, statut: 422, code: 'pas-doublon', message: 'Cette carte n’est pas un doublon.' };
  }
  const pieces = prixDuPays(pays);
  if (pieces === null) return { ok: false, statut: 400, code: 'forme', message: 'Pays inconnu.' };

  const recyclage: Recyclage = { id: identifiantAleatoire(), date: heure, ouverture: o.id, index: index as number, pays, pieces };
  return { ok: true, recyclage: { ...recyclage, sig: await signer(cle, 'recyclage', recyclage) } };
}

/**
 * Contrôle de tous les recyclages d'un historique (à l'export) : signatures, carte existante,
 * jamais deux fois la même carte, jamais le dernier exemplaire d'un pays, prix exact.
 */
export async function verifierRecyclages(
  cle: string,
  bruts: unknown,
  ouvertures: readonly Ouverture[],
): Promise<{ ok: true; recyclages: (Recyclage & { sig: string })[] } | { ok: false; message: string }> {
  if (bruts === undefined) return { ok: true, recyclages: [] };
  if (!Array.isArray(bruts) || bruts.length > 100_000) return { ok: false, message: 'Recyclages invalides.' };
  const parId = new Map(ouvertures.map((o) => [o.id, o]));
  const exemplaires = new Map<string, number>();
  for (const o of ouvertures) for (const c of o.cartes) exemplaires.set(c, (exemplaires.get(c) ?? 0) + 1);

  const vus = new Set<string>();
  const cartesRecyclees = new Set<string>();
  const recyclesParPays = new Map<string, number>();
  const recyclages: (Recyclage & { sig: string })[] = [];
  for (const brut of bruts as unknown[]) {
    const r = brut as Record<string, unknown> | null;
    if (
      typeof r !== 'object' ||
      r === null ||
      typeof r.id !== 'string' ||
      typeof r.date !== 'string' ||
      !ISO.test(r.date) ||
      typeof r.ouverture !== 'string' ||
      !Number.isInteger(r.index) ||
      typeof r.pays !== 'string' ||
      !Number.isInteger(r.pieces) ||
      typeof r.sig !== 'string'
    ) {
      return { ok: false, message: 'Recyclages invalides.' };
    }
    const recyclage: Recyclage = {
      id: r.id,
      date: r.date,
      ouverture: r.ouverture,
      index: r.index as number,
      pays: r.pays,
      pieces: r.pieces as number,
    };
    if (!(await verifier(cle, 'recyclage', recyclage, r.sig))) return { ok: false, message: 'Un recyclage a été modifié.' };
    const ouverture = parId.get(recyclage.ouverture);
    if (!ouverture || ouverture.cartes[recyclage.index] !== recyclage.pays || recyclage.date < ouverture.date) {
      return { ok: false, message: 'Un recyclage ne correspond à aucune carte.' };
    }
    const cleCarte = `${recyclage.ouverture}-${recyclage.index}`;
    if (vus.has(recyclage.id) || cartesRecyclees.has(cleCarte)) return { ok: false, message: 'Une carte a été recyclée deux fois.' };
    vus.add(recyclage.id);
    cartesRecyclees.add(cleCarte);
    const n = (recyclesParPays.get(recyclage.pays) ?? 0) + 1;
    if (n >= (exemplaires.get(recyclage.pays) ?? 0)) return { ok: false, message: 'Le dernier exemplaire d’un pays a été recyclé.' };
    recyclesParPays.set(recyclage.pays, n);
    if (recyclage.pieces !== prixDuPays(recyclage.pays)) return { ok: false, message: 'Prix de recyclage incorrect.' };
    recyclages.push({ ...recyclage, sig: r.sig });
  }
  recyclages.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  return { ok: true, recyclages };
}
