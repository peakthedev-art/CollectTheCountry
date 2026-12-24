/**
 * Succès : le serveur recalcule les mesures depuis les ouvertures et l'historique signés, vérifie
 * que le palier suit le précédent et que son objectif est atteint, puis signe la récompense
 * (pièces, ou pack tiré aussitôt). Les curiosités (prénom, À propos, thèmes) sont crues sur parole.
 */
import paysJson from '../../src/data/pays.json' with { type: 'json' };
import {
  atteint,
  categorieParId,
  gainSucces,
  mesurer,
  paliersObtenus,
  palierValide,
  versionsPalier,
  type Curiosites,
} from '../../src/entities/marche/succes.js';
import { signer } from './hmac.js';
import { lireEtatPacks } from './packs.js';
import { hasardDe, identifiantAleatoire } from './tirage.js';
import { incoherent, refus, type Contexte, type Json, type Refus, type Reponse } from './commun.js';
import { lireHistorique, SUCCES } from './evenements.js';
import { AUCUN_PACK, lireOuvertures, ouvrirPack, relierPack } from './ouverture.js';
import type { Historique, Ouverture, Succes } from '../../src/shared/evenements.js';

const TOTAL_PAYS = paysJson.length;

function lireCuriosites(v: unknown): Curiosites {
  const c = (typeof v === 'object' && v !== null ? v : {}) as Json;
  return { prenom: c.prenom === true, apropos: c.apropos === true, themes: c.themes === true, decor: c.decor === true };
}

/** `categorie`, `palier` : le badge à débloquer ; avec toutes les ouvertures, l'historique et les curiosités. */
export async function reclamerSucces(contexte: Contexte): Promise<Reponse> {
  const { cle, corps, heure } = contexte;
  const categorie = typeof corps.categorie === 'string' ? categorieParId(corps.categorie) : undefined;
  const { palier } = corps;
  if (!categorie || !palierValide(palier)) return refus(400, 'requete', 'Succès inconnu.');
  const lues = await lireOuvertures(cle, corps);
  if (!lues.ok) return lues;
  const lu = await lireHistorique(cle, corps);
  if (!lu.ok) return lu;
  const obtenus = paliersObtenus(lu.historique.succes, categorie.id);
  if (palier <= obtenus) return refus(409, 'deja', 'Badge déjà débloqué.');
  if (palier > obtenus + 1) return refus(409, 'verrouille', 'Débloquez d’abord le badge précédent.');
  const mesures = mesurer(lues.liste, lu.historique, lireCuriosites(corps.curiosites), TOTAL_PAYS);
  if (!atteint(categorie.paliers[palier - 1]!, mesures)) return refus(409, 'pas-atteint', 'Objectif pas encore atteint.');

  const packs = await lireEtatPacks(cle, corps.packs);
  if (!packs.ok) return packs;
  const hasard = await hasardDe(cle, ['succes', packs.etat.racine, categorie.id, palier]);
  const id = identifiantAleatoire(hasard);
  const gain = gainSucces(categorie, palier);
  const pack = gain.pack ? await ouvrirPack(contexte, gain.pack, hasard) : AUCUN_PACK;
  if (!pack) return refus(500, 'interne', 'Pack inconnu.');
  const succes: Succes = {
    id,
    date: heure,
    succes: categorie.id,
    palier,
    pieces: gain.pieces,
    ouverture: pack.ouverture?.id ?? null,
  };
  return { ok: true, succes: { ...succes, sig: await signer(cle, SUCCES.type, succes) }, ...pack };
}

/** Historique tel qu'il était à `date` (événements de cette date compris). */
function jusqua(date: string, ouvertures: readonly Ouverture[], h: Historique): [Ouverture[], Historique] {
  const avant = <T extends { date: string }>(l: readonly T[]) => l.filter((e) => e.date <= date);
  return [
    avant(ouvertures),
    {
      recyclages: avant(h.recyclages),
      achats: avant(h.achats),
      recompenses: avant(h.recompenses),
      victoires: avant(h.victoires),
      defaites: avant(h.defaites),
      niveaux: avant(h.niveaux),
      succes: avant(h.succes),
      route: avant(h.route),
      ameliorations: avant(h.ameliorations),
      quetes: avant(h.quetes),
    },
  ];
}

/**
 * Contrôle à l'export : chaque palier une seule fois et dans l'ordre, objectif atteint à sa date
 * (curiosités admises, sauf la décoration achetée), gain conforme, pack relié à son ouverture.
 */
export function controlerSucces(
  ouvertures: readonly Ouverture[],
  h: Historique,
  parId: ReadonlyMap<string, Ouverture>,
  reliees: Set<string>,
): Refus | null {
  const curieux: Curiosites = { prenom: true, apropos: true, themes: true, decor: true };
  const obtenus = new Map<string, number>();
  for (const s of h.succes) {
    const categorie = categorieParId(s.succes)!;
    if (s.palier !== (obtenus.get(s.succes) ?? 0) + 1) return incoherent('Un succès est débloqué deux fois ou dans le désordre.');
    obtenus.set(s.succes, s.palier);
    const [o, avant] = jusqua(s.date, ouvertures, h);
    // Ce succès et son pack n'existaient pas encore quand il a été réclamé.
    const sansSonPack = o.filter((x) => x.id !== s.ouverture);
    const sansLui = { ...avant, succes: avant.succes.filter((x) => x.id !== s.id) };
    const actuelles = mesurer(sansSonPack, sansLui, curieux, TOTAL_PAYS);
    // Badges d'album d'avant le compte des continents et des objets : les pays seuls suffisaient.
    const mesures = { ...actuelles, album: Math.max(actuelles.album, actuelles.albumPays) };
    const palier = categorie.paliers[s.palier - 1]!;
    // Seuil et gain de la version du palier en vigueur au déblocage (actuelle ou ancienne).
    const versions = versionsPalier(categorie, s.palier).filter((v) => v.gain.pieces === s.pieces);
    if (versions.length === 0) return incoherent('Récompense de succès incorrecte.');
    const valide = versions.find(
      (v) =>
        atteint({ ...palier, seuil: v.seuil }, mesures) &&
        (v.gain.pack === null ? s.ouverture === null : relierPack(v.gain.pack, s.ouverture, s.date, parId, reliees)),
    );
    if (!valide) return incoherent('Un succès a été débloqué avant d’être atteint, ou son pack ne correspond à aucune ouverture.');
  }
  return null;
}
