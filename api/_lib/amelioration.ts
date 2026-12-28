/**
 * Étoiles des objets et des Ultimes : le serveur recalcule les étoiles déjà gagnées, les doublons restants et le solde depuis
 * l'historique signé, choisit lui-même les doublons sacrifiés (les plus récents ; le premier exemplaire reste),
 * puis signe l'étoile suivante.
 */
import { carteAEtoiles, coutEtoile } from '../../src/entities/pays/talents.js';
import { cleCarte, type Amelioration, type Ouverture, type Signe } from '../../src/shared/evenements.js';
import { solde } from '../../src/shared/solde.js';
import { incoherent, refus, type Contexte, type Refus, type Reponse } from './commun.js';
import { AMELIORATION, lireHistorique } from './evenements.js';
import { signer } from './hmac.js';
import { lireOuvertures } from './ouverture.js';
import { lireEtatPacks } from './packs.js';
import { hasardDe, identifiantAleatoire } from './tirage.js';

export async function ameliorer({ cle, corps, heure }: Contexte): Promise<Reponse> {
  const { objet } = corps;
  if (typeof objet !== 'string' || !carteAEtoiles(objet)) return refus(400, 'requete', 'Cette carte n’a pas d’étoiles.');
  const lues = lireOuvertures(corps);
  if (!lues.ok) return lues;
  const lu = lireHistorique(corps);
  if (!lu.ok) return lu;
  const h = lu.historique;

  const actuelles = Math.max(0, ...h.ameliorations.filter((a) => a.objet === objet).map((a) => a.etoiles));
  const cout = coutEtoile(objet, actuelles);
  if (!cout) return refus(409, 'maximum', 'Cette carte a déjà toutes ses étoiles.');
  const parties = new Set([...h.recyclages.map((r) => cleCarte(r.ouverture, r.index)), ...h.ameliorations.flatMap((a) => a.cartes)]);
  // Ouvertures dans l'ordre chronologique : le premier exemplaire est celui de l'album.
  const exemplaires = lues.liste.flatMap((o) =>
    o.cartes.flatMap((c, i) => (c === objet && !parties.has(cleCarte(o.id, i)) ? [cleCarte(o.id, i)] : [])),
  );
  if (exemplaires.length - 1 < cout.doublons) return refus(409, 'doublons', 'Pas assez de doublons de cette carte.');
  if (solde(h) < cout.pieces) return refus(402, 'solde', 'Pas assez de pièces.');

  const packs = await lireEtatPacks(cle, corps.packs);
  if (!packs.ok) return packs;
  const etoiles = actuelles + 1;
  const contenu: Amelioration = {
    id: identifiantAleatoire(await hasardDe(cle, ['amelioration', packs.etat.racine, objet, etoiles])),
    date: heure,
    objet,
    etoiles,
    prix: cout.pieces,
    cartes: exemplaires.slice(-cout.doublons),
  };
  return { ok: true, amelioration: { ...contenu, sig: await signer(cle, AMELIORATION.type, contenu) } };
}

/**
 * Contrôle à l'export : étoiles gagnées dans l'ordre, au bon prix, avec le bon nombre de doublons de l'objet,
 * déjà obtenus et sacrifiés une seule fois. Il en reste toujours un.
 */
export function controlerAmeliorations(ameliorations: readonly Signe<Amelioration>[], ouvertures: ReadonlyMap<string, Ouverture>): Refus | null {
  const etoiles = new Map<string, number>();
  const sacrifiees = new Set<string>();
  for (const a of ameliorations) {
    if (a.etoiles !== (etoiles.get(a.objet) ?? 0) + 1) return incoherent('Une étoile de carte est gagnée deux fois ou dans le désordre.');
    etoiles.set(a.objet, a.etoiles);
    const cout = coutEtoile(a.objet, a.etoiles - 1);
    if (!cout || a.prix !== cout.pieces || a.cartes.length !== cout.doublons) return incoherent('Coût d’une étoile de carte incorrect.');
    for (const carte of a.cartes) {
      const [id, index] = carte.split('-') as [string, string];
      const ouverture = ouvertures.get(id);
      if (!ouverture || ouverture.cartes[Number(index)] !== a.objet || cleCarte(id, Number(index)) !== carte || ouverture.date > a.date) {
        return incoherent('Un doublon sacrifié ne correspond à aucune carte.');
      }
      if (sacrifiees.has(carte)) return incoherent('Un doublon a été sacrifié deux fois.');
      sacrifiees.add(carte);
    }
  }
  for (const objet of etoiles.keys()) {
    let exemplaires = 0;
    for (const o of ouvertures.values()) exemplaires += o.cartes.filter((c) => c === objet).length;
    const partis = ameliorations.filter((a) => a.objet === objet).reduce((s, a) => s + a.cartes.length, 0);
    if (partis >= exemplaires) return incoherent('Le dernier exemplaire d’une carte a été sacrifié.');
  }
  return null;
}
