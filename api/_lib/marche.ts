/**
 * Marché : le serveur recalcule le solde depuis l'historique signé, vérifie le prix dans le catalogue,
 * puis signe l'achat (et l'ouverture du pack acheté, tirée aussitôt).
 */
import { articleParId, piecesOffertes } from '../../src/entities/marche/catalogue.js';
import { signer } from './hmac.js';
import { hasardDe, identifiantAleatoire } from './tirage.js';
import { incoherent, refus, type Contexte, type Refus, type Reponse } from './commun.js';
import { ACHAT, lireHistorique } from './evenements.js';
import { AUCUN_PACK, ouvrirPack, relierPack } from './ouverture.js';
import { lireEtatPacks } from './packs.js';
import type { Achat, Historique, Ouverture, Signe } from '../../src/shared/evenements.js';
import { solde } from '../../src/shared/solde.js';

/** Décorations et fonds déjà achetés : une seule fois chacun. */
const dejaPris = (h: Historique): Set<string> =>
  new Set(h.achats.filter((a) => articleParId(a.article)?.type !== 'pack').map((a) => a.article));

export async function acheter(contexte: Contexte): Promise<Reponse> {
  const { cle, corps, heure } = contexte;
  const article = typeof corps.article === 'string' ? articleParId(corps.article) : undefined;
  if (!article || article.prix <= 0) return refus(400, 'article', 'Article inconnu.');
  if (article.type === 'pack' && article.retire) return refus(400, 'article', 'Cet article n’est plus en vente.');
  const lu = lireHistorique(corps);
  if (!lu.ok) return lu;
  if (article.type !== 'pack' && dejaPris(lu.historique).has(article.id)) {
    return refus(409, 'possede', 'Vous possédez déjà cet article.');
  }
  if (solde(lu.historique) < article.prix) return refus(402, 'solde', 'Pas assez de pièces.');

  const packs = await lireEtatPacks(cle, corps.packs);
  if (!packs.ok) return packs;
  // Le énième achat de cet article par ce joueur : le redemander redonne les mêmes cartes.
  const rang = lu.historique.achats.filter((a) => a.article === article.id).length;
  const hasard = await hasardDe(cle, ['achat', packs.etat.racine, article.id, rang]);
  const id = identifiantAleatoire(hasard);
  const pack = article.type === 'pack' ? await ouvrirPack(contexte, article.id, hasard) : AUCUN_PACK;
  if (!pack) return refus(500, 'interne', 'Pack inconnu.');
  const pieces = piecesOffertes(article);
  const achat: Achat = {
    id,
    date: heure,
    article: article.id,
    prix: article.prix,
    ouverture: pack.ouverture?.id ?? null,
    ...(pieces !== undefined && { pieces }),
  };
  return { ok: true, achat: { ...achat, sig: await signer(cle, ACHAT.type, achat) }, ...pack };
}

/** Contrôle à l'export : prix du catalogue, pack relié à son ouverture, décoration, fond ou cadeau pris une seule fois. */
export function controlerAchats(
  achats: readonly Signe<Achat>[],
  ouvertures: ReadonlyMap<string, Ouverture>,
  reliees: Set<string>,
): Refus | null {
  const ids = new Set<string>();
  const skins = new Set<string>();
  for (const a of achats) {
    if (ids.has(a.id)) return incoherent('Un achat apparaît deux fois.');
    ids.add(a.id);
    const article = articleParId(a.article);
    const prixConnu = article && (article.prix === a.prix || (article.type === 'pack' && article.anciensPrix?.includes(a.prix)));
    if (!article || !prixConnu) return incoherent('Achat inconnu ou prix incorrect.');
    if (a.pieces !== piecesOffertes(article)) return incoherent('Pièces offertes incorrectes.');
    if (article.type === 'pack') {
      if (!relierPack(article.id, a.ouverture, a.date, ouvertures, reliees)) {
        return incoherent('Un pack acheté ne correspond à aucune ouverture.');
      }
    } else {
      if (a.ouverture !== null || skins.has(article.id)) return incoherent('Décoration ou cadeau pris deux fois.');
      skins.add(article.id);
    }
  }
  return null;
}
