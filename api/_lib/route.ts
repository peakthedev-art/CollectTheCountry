/**
 * Route des trophées : le serveur recalcule le record de trophées depuis les victoires et défaites signées,
 * vérifie que le palier est atteint et pas encore payé, puis signe sa récompense (pièces, pack tiré aussitôt).
 */
import { palierRoute } from '../../src/entities/marche/route.js';
import { recordTrophees } from '../../src/entities/marche/trophees.js';
import type { Ouverture, Historique, PalierObtenu } from '../../src/shared/evenements.js';
import { incoherent, refus, type Contexte, type Refus, type Reponse } from './commun.js';
import { lireHistorique, ROUTE } from './evenements.js';
import { signer } from './hmac.js';
import { AUCUN_PACK, ouvrirPack, relierPack } from './ouverture.js';
import { lireEtatPacks } from './packs.js';
import { hasardDe, identifiantAleatoire } from './tirage.js';

/** `seuil` : le palier à récupérer ; avec les victoires, défaites et paliers déjà obtenus. */
export async function recupererPalier(contexte: Contexte): Promise<Reponse> {
  const { cle, corps, heure } = contexte;
  const palier = palierRoute(corps.seuil);
  if (!palier) return refus(400, 'requete', 'Palier inconnu.');
  const lu = await lireHistorique(cle, corps);
  if (!lu.ok) return lu;
  const { route, victoires, defaites } = lu.historique;
  if (route.some((r) => r.seuil === palier.seuil)) return refus(409, 'deja', 'Récompense déjà récupérée.');
  if (recordTrophees(victoires, defaites) < palier.seuil) return refus(409, 'pas-atteint', 'Palier pas encore atteint.');

  const packs = await lireEtatPacks(cle, corps.packs);
  if (!packs.ok) return packs;
  const hasard = await hasardDe(cle, ['route', packs.etat.racine, palier.seuil]);
  const id = identifiantAleatoire(hasard);
  const pack = palier.pack ? await ouvrirPack(contexte, palier.pack, hasard) : AUCUN_PACK;
  if (!pack) return refus(500, 'interne', 'Pack inconnu.');
  const obtenu: PalierObtenu = {
    id,
    date: heure,
    seuil: palier.seuil,
    pieces: palier.pieces,
    ouverture: pack.ouverture?.id ?? null,
  };
  return { ok: true, palier: { ...obtenu, sig: await signer(cle, ROUTE.type, obtenu) }, ...pack };
}

/** Contrôle à l'export : chaque palier une seule fois, atteint à sa date, gain conforme, pack relié. */
export function controlerRoute(h: Historique, parId: ReadonlyMap<string, Ouverture>, reliees: Set<string>): Refus | null {
  const vus = new Set<number>();
  for (const r of h.route) {
    const palier = palierRoute(r.seuil)!;
    if (vus.has(r.seuil)) return incoherent('Un palier de la route des trophées est récupéré deux fois.');
    vus.add(r.seuil);
    const avant = <T extends { date: string }>(l: readonly T[]) => l.filter((e) => e.date <= r.date);
    if (recordTrophees(avant(h.victoires), avant(h.defaites)) < r.seuil) {
      return incoherent('Un palier de la route des trophées a été récupéré avant d’être atteint.');
    }
    const packValide = palier.pack === null ? r.ouverture === null : relierPack(palier.pack, r.ouverture, r.date, parId, reliees);
    if (r.pieces !== palier.pieces || !packValide) return incoherent('Récompense de la route des trophées incorrecte.');
  }
  return null;
}
