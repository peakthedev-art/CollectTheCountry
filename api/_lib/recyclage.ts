/**
 * Recyclage des doublons : le serveur vérifie la carte et sa preuve de doublon, puis signe la revente.
 * Sans mémoire, il ne peut pas savoir si la preuve a déjà été recyclée : l'export rejoue tous
 * les recyclages et refuse un historique incohérent.
 */
import paysJson from '../../src/data/pays.json' with { type: 'json' };
import { prixDe } from '../../src/entities/pays/prix.js';
import { estCarteContinent, PRIX_CARTE_CONTINENT } from '../../src/entities/pays/cartesContinent.js';
import { signer } from './hmac.js';
import { identifiantAleatoire } from './tirage.js';
import { incoherent, lireAuthentique, refus, type Contexte, type Json, type Refus, type Reponse } from './commun.js';
import { RECYCLAGE } from './evenements.js';
import { cleCarte, type Ouverture, type Recyclage, type Signe } from '../../src/shared/evenements.js';
import { carteConnue, OUVERTURE } from './ouverture.js';

const PAYS = new Map((paysJson as { id: string; pouvoir: number; defense: number }[]).map((p) => [p.id, p]));

/** Prix de revente d'une carte connue. */
function prixDeRevente(id: string): number | null {
  if (!carteConnue(id)) return null;
  if (estCarteContinent(id)) return PRIX_CARTE_CONTINENT;
  const p = PAYS.get(id)!;
  return prixDe(p.pouvoir, p.defense);
}

/** Exemplaire envoyé par le navigateur : son ouverture signée et sa position. */
async function lireExemplaire(cle: string, v: unknown): Promise<{ ouverture: Ouverture; index: number } | null> {
  if (typeof v !== 'object' || v === null) return null;
  const { ouverture, index } = v as Json;
  const o = await lireAuthentique(cle, OUVERTURE, ouverture);
  if (!o || !Number.isInteger(index) || (index as number) < 0 || (index as number) >= o.cartes.length) return null;
  return { ouverture: o, index: index as number };
}

/** `carte` : l'exemplaire à recycler ; `preuve` : un autre exemplaire du même pays, qui reste. */
export async function recycler({ cle, corps, heure }: Contexte): Promise<Reponse> {
  const carte = await lireExemplaire(cle, corps.carte);
  const preuve = await lireExemplaire(cle, corps.preuve);
  if (!carte || !preuve) return refus(403, 'signature', 'Carte ou preuve modifiée ou invalide.');
  const pays = carte.ouverture.cartes[carte.index]!;
  const memeExemplaire = carte.ouverture.id === preuve.ouverture.id && carte.index === preuve.index;
  if (preuve.ouverture.cartes[preuve.index] !== pays || memeExemplaire) {
    return refus(422, 'pas-doublon', 'Cette carte n’est pas un doublon.');
  }
  const recyclage: Recyclage = {
    id: identifiantAleatoire(),
    date: heure,
    ouverture: carte.ouverture.id,
    index: carte.index,
    pays,
    pieces: prixDeRevente(pays)!,
  };
  return { ok: true, recyclage: { ...recyclage, sig: await signer(cle, RECYCLAGE.type, recyclage) } };
}

/**
 * Contrôle à l'export : carte existante et déjà ouverte, jamais deux fois la même carte,
 * jamais le dernier exemplaire d'un pays, prix exact.
 */
export function controlerRecyclages(recyclages: readonly Signe<Recyclage>[], ouvertures: readonly Ouverture[]): Refus | null {
  const parId = new Map(ouvertures.map((o) => [o.id, o]));
  const exemplaires = new Map<string, number>();
  for (const o of ouvertures) for (const c of o.cartes) exemplaires.set(c, (exemplaires.get(c) ?? 0) + 1);
  const ids = new Set<string>();
  const cartes = new Set<string>();
  const recyclesParPays = new Map<string, number>();
  for (const r of recyclages) {
    const ouverture = parId.get(r.ouverture);
    if (!ouverture || ouverture.cartes[r.index] !== r.pays || r.date < ouverture.date) {
      return incoherent('Un recyclage ne correspond à aucune carte.');
    }
    if (ids.has(r.id) || cartes.has(cleCarte(r.ouverture, r.index))) return incoherent('Une carte a été recyclée deux fois.');
    ids.add(r.id);
    cartes.add(cleCarte(r.ouverture, r.index));
    const n = (recyclesParPays.get(r.pays) ?? 0) + 1;
    if (n >= (exemplaires.get(r.pays) ?? 0)) return incoherent('Le dernier exemplaire d’un pays a été recyclé.');
    recyclesParPays.set(r.pays, n);
    if (r.pieces !== prixDeRevente(r.pays)) return incoherent('Prix de recyclage incorrect.');
  }
  return null;
}
