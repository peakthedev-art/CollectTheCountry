/**
 * Quêtes du jour : le serveur choisit le jour (minuit à Paris), recompte l'avancée depuis les événements signés
 * de ce jour, puis signe la récompense (pièces, ou pack tiré aussitôt), une fois par quête et par jour.
 */
import paysJson from '../../src/data/pays.json' with { type: 'json' };
import { mesurerQuetes, queteAtteinte, QUETES_PAR_JOUR, queteParId, quetesDuJour, type InfosPays, type MesuresQuetes } from '../../src/entities/marche/quetes.js';
import { jourDe } from '../../src/entities/marche/recompenses.js';
import { rareteDe } from '../../src/entities/pays/rarete.js';
import type { Historique, Ouverture, QueteFinie } from '../../src/shared/evenements.js';
import { incoherent, refus, type Contexte, type Refus, type Reponse } from './commun.js';
import { lireHistorique, QUETE } from './evenements.js';
import { signer } from './hmac.js';
import { AUCUN_PACK, lireOuvertures, ouvrirPack, relierPack } from './ouverture.js';
import { lireEtatPacks } from './packs.js';
import { hasardDe, identifiantAleatoire } from './tirage.js';

const INFOS = new Map<string, InfosPays>(
  (paysJson as { id: string; continent: string; pouvoir: number; defense: number }[]).map((p) => [
    p.id,
    { continent: p.continent, rarete: rareteDe(p.pouvoir, p.defense) },
  ]),
);
const infosDe = (id: string): InfosPays | undefined => INFOS.get(id);

/** Mesures qui dépendent des raretés, donc de leurs réglages du moment. */
const DE_RARETE = new Set<keyof MesuresQuetes>(['rares', 'epics', 'legendaires', 'mythiques', 'recyclesRares']);

export async function finirQuete(contexte: Contexte): Promise<Reponse> {
  const { cle, corps, maintenant, heure } = contexte;
  const jour = jourDe(maintenant);
  const quete = quetesDuJour(jour).find((q) => q.id === corps.quete);
  if (!quete) return refus(409, 'passee', 'Cette quête n’est plus celle du jour : de nouvelles vous attendent.');
  const lues = await lireOuvertures(cle, corps);
  if (!lues.ok) return lues;
  const lu = await lireHistorique(cle, corps);
  if (!lu.ok) return lu;
  if (lu.historique.quetes.some((q) => q.jour === jour && q.quete === quete.id)) return refus(409, 'deja', 'Récompense déjà récupérée.');
  if (!queteAtteinte(quete, mesurerQuetes(jour, lues.liste, lu.historique, infosDe))) {
    return refus(409, 'pas-atteint', 'Quête pas encore finie.');
  }

  const packs = await lireEtatPacks(cle, corps.packs);
  if (!packs.ok) return packs;
  const hasard = await hasardDe(cle, ['quete', packs.etat.racine, jour, quete.id]);
  const id = identifiantAleatoire(hasard);
  const pack = quete.gain.pack ? await ouvrirPack(contexte, quete.gain.pack, hasard) : AUCUN_PACK;
  if (!pack) return refus(500, 'interne', 'Pack inconnu.');
  const finie: QueteFinie = {
    id,
    date: heure,
    jour,
    quete: quete.id,
    pieces: quete.gain.pieces,
    ouverture: pack.ouverture?.id ?? null,
  };
  return { ok: true, quete: { ...finie, sig: await signer(cle, QUETE.type, finie) }, ...pack };
}

/**
 * Contrôle à l'export : jour cohérent avec sa date, chaque quête une fois par jour et 3 au plus, objectif atteint
 * à sa date, gain conforme, pack relié. On ne revérifie ni que c'était bien une quête de ce jour (la rotation
 * change si on en ajoute), ni les objectifs de rareté (les raretés peuvent être réglées) : le serveur l'a fait en signant.
 */
export function controlerQuetes(
  ouvertures: readonly Ouverture[],
  h: Historique,
  parId: ReadonlyMap<string, Ouverture>,
  reliees: Set<string>,
): Refus | null {
  const vues = new Set<string>();
  const parJour = new Map<string, number>();
  for (const q of h.quetes) {
    const quete = queteParId(q.quete)!;
    const cle = `${q.jour}-${q.quete}`;
    const nombre = (parJour.get(q.jour) ?? 0) + 1;
    if (vues.has(cle) || nombre > QUETES_PAR_JOUR || q.jour !== jourDe(Date.parse(q.date))) {
      return incoherent('Une quête du jour est récompensée deux fois ou un autre jour.');
    }
    vues.add(cle);
    parJour.set(q.jour, nombre);
    const avant = <T extends { date: string }>(l: readonly T[]) => l.filter((e) => e.date <= q.date);
    const mesures = mesurerQuetes(
      q.jour,
      // Le pack de cette quête n'existait pas encore quand elle a été finie.
      avant(ouvertures).filter((o) => o.id !== q.ouverture),
      { achats: avant(h.achats), recyclages: avant(h.recyclages), victoires: avant(h.victoires), defaites: avant(h.defaites) },
      infosDe,
    );
    if (!DE_RARETE.has(quete.mesure) && !queteAtteinte(quete, mesures)) return incoherent('Une quête du jour a été récompensée avant d’être finie.');
    const packValide = quete.gain.pack === null ? q.ouverture === null : relierPack(quete.gain.pack, q.ouverture, q.date, parId, reliees);
    if (q.pieces !== quete.gain.pieces || !packValide) return incoherent('Récompense de quête incorrecte.');
  }
  return null;
}
