/**
 * Récompense du jour : une par jour (minuit à Paris), tirée par le serveur : des pièces ou un pack.
 * Le serveur refuse une deuxième récompense le même jour parmi celles que le navigateur envoie ;
 * l'export refuse deux récompenses un même jour.
 */
import { jourDe, lotParId, LOTS_RECOMPENSE } from '../../src/entities/marche/recompenses.js';
import { signer } from './hmac.js';
import { identifiantAleatoire, tirerSelon } from './tirage.js';
import { incoherent, lireListe, refus, type Contexte, type Refus, type Reponse } from './commun.js';
import { RECOMPENSE } from './evenements.js';
import { AUCUN_PACK, ouvrirPack, relierPack } from './ouverture.js';
import type { Ouverture, Recompense, Signe } from '../../src/shared/evenements.js';

export async function reclamer(contexte: Contexte): Promise<Reponse> {
  const { cle, corps, maintenant, heure, dev } = contexte;
  const lues = await lireListe(cle, RECOMPENSE, corps.recompenses);
  if (!lues.ok) return lues;
  const jour = jourDe(maintenant);
  if (!dev.forcer && lues.liste.some((r) => r.jour === jour)) {
    return refus(409, 'deja', 'Récompense du jour déjà récupérée. Revenez demain !');
  }

  const lot = tirerSelon(LOTS_RECOMPENSE, (l) => dev.coffre?.[l.id] ?? l.chance);
  const pack = lot.type === 'pack' ? await ouvrirPack(contexte, lot.article) : AUCUN_PACK;
  if (!pack) return refus(500, 'interne', 'Lot inconnu.');
  const recompense: Recompense = {
    id: identifiantAleatoire(),
    date: heure,
    jour,
    lot: lot.id,
    pieces: lot.type === 'pieces' ? lot.pieces : 0,
    ouverture: pack.ouverture?.id ?? null,
  };
  return { ok: true, recompense: { ...recompense, sig: await signer(cle, RECOMPENSE.type, recompense) }, ...pack };
}

/** Contrôle à l'export : un seul jour par récompense, jour cohérent avec sa date, gain conforme au lot. */
export function controlerRecompenses(
  recompenses: readonly Signe<Recompense>[],
  ouvertures: ReadonlyMap<string, Ouverture>,
  reliees: Set<string>,
  plusieursParJour = false,
): Refus | null {
  const ids = new Set<string>();
  const jours = new Set<string>();
  for (const r of recompenses) {
    if (ids.has(r.id)) return incoherent('Une récompense apparaît deux fois.');
    ids.add(r.id);
    if ((jours.has(r.jour) && !plusieursParJour) || r.jour !== jourDe(Date.parse(r.date))) return incoherent('Plus d’une récompense le même jour.');
    jours.add(r.jour);
    const lot = lotParId(r.lot);
    if (!lot) return incoherent('Récompense inconnue.');
    if (lot.type === 'pieces') {
      if (r.pieces !== lot.pieces || r.ouverture !== null) return incoherent('Récompense incorrecte.');
    } else if (r.pieces !== 0 || !relierPack(lot.article, r.ouverture, r.date, ouvertures, reliees)) {
      return incoherent('Un pack gagné ne correspond à aucune ouverture.');
    }
  }
  return null;
}
