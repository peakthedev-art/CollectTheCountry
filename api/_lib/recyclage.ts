/**
 * Recyclage des doublons, une carte ou un lot d'un coup : pour chaque carte, le serveur vérifie
 * une preuve de doublon (un autre exemplaire du même pays, qui reste), puis signe la revente.
 * Sans mémoire, il ne peut pas savoir si une preuve a déjà été recyclée : l'export rejoue tous
 * les recyclages et refuse un historique incohérent.
 */
import paysJson from '../../src/data/pays.json' with { type: 'json' };
import { prixDe } from '../../src/entities/pays/prix.js';
import { estCarteContinent, PRIX_CARTE_CONTINENT } from '../../src/entities/pays/cartesContinent.js';
import { estCarteObjet, PRIX_CARTE_OBJET } from '../../src/entities/pays/objets.js';
import { estCartePiece, PRIX_PIECE } from '../../src/entities/pays/puzzles.js';
import { signer } from './hmac.js';
import { identifiantAleatoire } from './tirage.js';
import { incoherent, lireAuthentique, refus, type Contexte, type Json, type Refus, type Reponse } from './commun.js';
import { RECYCLAGE } from './evenements.js';
import { cleCarte, RECYCLAGES_PAR_DEMANDE, type Amelioration, type Ouverture, type Recyclage, type Signe } from '../../src/shared/evenements.js';
import { carteConnue, OUVERTURE } from './ouverture.js';

const PAYS = new Map((paysJson as { id: string; pouvoir: number; defense: number }[]).map((p) => [p.id, p]));

/** Prix de revente d'une carte connue. */
function prixDeRevente(id: string): number | null {
  if (!carteConnue(id)) return null;
  if (estCarteContinent(id)) return PRIX_CARTE_CONTINENT;
  if (estCarteObjet(id)) return PRIX_CARTE_OBJET;
  if (estCartePiece(id)) return PRIX_PIECE;
  // Une carte spéciale est unique : elle ne se revend pas.
  const p = PAYS.get(id);
  return p ? prixDe(p.pouvoir, p.defense) : null;
}

type Exemplaire = { ouverture: Ouverture; index: number };
const cleDe = (e: Exemplaire): string => cleCarte(e.ouverture.id, e.index);
const paysDe = (e: Exemplaire): string => e.ouverture.cartes[e.index]!;

/** Exemplaire envoyé par le navigateur : son ouverture signée et sa position. */
async function lireExemplaire(cle: string, v: unknown): Promise<Exemplaire | null> {
  if (typeof v !== 'object' || v === null) return null;
  const { ouverture, index } = v as Json;
  const o = await lireAuthentique(cle, OUVERTURE, ouverture);
  if (!o || !Number.isInteger(index) || (index as number) < 0 || (index as number) >= o.cartes.length) return null;
  return { ouverture: o, index: index as number };
}

/**
 * `lot` : liste de { carte, preuve } ; `carte` est l'exemplaire à recycler, `preuve` un autre
 * exemplaire du même pays qui reste (jamais une carte recyclée dans le même lot).
 */
export async function recycler({ cle, corps, heure }: Contexte): Promise<Reponse> {
  const { lot } = corps;
  if (!Array.isArray(lot) || lot.length < 1 || lot.length > RECYCLAGES_PAR_DEMANDE) return refus(400, 'forme', 'Lot de cartes invalide.');
  const ventes: { carte: Exemplaire; preuve: Exemplaire }[] = [];
  for (const element of lot as unknown[]) {
    const { carte, preuve } = (typeof element === 'object' && element !== null ? element : {}) as Json;
    const c = await lireExemplaire(cle, carte);
    const p = await lireExemplaire(cle, preuve);
    if (!c || !p) return refus(403, 'signature', 'Carte ou preuve modifiée ou invalide.');
    ventes.push({ carte: c, preuve: p });
  }
  const vendues = new Set(ventes.map((v) => cleDe(v.carte)));
  if (vendues.size !== ventes.length) return refus(422, 'pas-doublon', 'Une carte apparaît deux fois.');
  for (const { carte, preuve } of ventes) {
    const pays = paysDe(carte);
    if (prixDeRevente(pays) === null) return refus(422, 'invendable', 'Cette carte ne se recycle pas.');
    if (paysDe(preuve) !== pays || vendues.has(cleDe(preuve))) return refus(422, 'pas-doublon', 'Une carte n’est pas un doublon.');
  }

  const recyclages = await Promise.all(
    ventes.map(async ({ carte }) => {
      const recyclage: Recyclage = {
        id: identifiantAleatoire(),
        date: heure,
        ouverture: carte.ouverture.id,
        index: carte.index,
        pays: paysDe(carte),
        pieces: prixDeRevente(paysDe(carte))!,
      };
      return { ...recyclage, sig: await signer(cle, RECYCLAGE.type, recyclage) };
    }),
  );
  return { ok: true, recyclages };
}

/**
 * Contrôle à l'export : carte existante et déjà ouverte, jamais deux fois la même carte,
 * jamais le dernier exemplaire d'un pays, ni un doublon sacrifié pour une étoile. Le prix n'est pas recalculé : il est dans le recyclage signé, et le
 * barème change avec les raretés (une vente passée garde son prix).
 */
export function controlerRecyclages(
  recyclages: readonly Signe<Recyclage>[],
  ouvertures: readonly Ouverture[],
  ameliorations: readonly Amelioration[],
): Refus | null {
  const parId = new Map(ouvertures.map((o) => [o.id, o]));
  const exemplaires = new Map<string, number>();
  for (const o of ouvertures) for (const c of o.cartes) exemplaires.set(c, (exemplaires.get(c) ?? 0) + 1);
  const ids = new Set<string>();
  const cartes = new Set(ameliorations.flatMap((a) => a.cartes));
  // Exemplaires partis : les doublons sacrifiés comptent comme les recyclés.
  const recyclesParPays = new Map<string, number>();
  for (const a of ameliorations) recyclesParPays.set(a.objet, (recyclesParPays.get(a.objet) ?? 0) + a.cartes.length);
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
  }
  return null;
}
