/**
 * Fonction Vercel unique du jeu : seule à connaître CLE_SIGNATURE.
 * Le serveur fixe l'heure et tire les cartes : le navigateur ne décide jamais du contenu d'un pack
 * ni du moment où il est disponible.
 *
 * GET                          vérification de mise en production
 * POST { action: 'nouveau' }   réserve pleine signée pour un nouveau joueur
 * POST { action: 'ouvrir', packs: { reserve, depuis, sig } }
 *                              ouvre un pack : ouverture signée + nouvel état signé
 * POST { action: 'recycler', carte: { ouverture, index }, preuve: { ouverture, index } }
 *                              revend un doublon : recyclage signé (prix selon la rareté)
 * POST { action: 'exporter', profil, packs, ouvertures, recyclages }
 *                              rejoue l'historique, puis renvoie le fichier signé
 * POST { action: 'verifier', empreinte, signature }
 *                              vérifie un fichier importé (empreinte SHA-256 seulement)
 * POST { action: 'ouvrir', packs, probas? }  probas : debug seulement (voir src/entities/pays/probabilites.ts)
 * POST { action: 'acheter', article, recyclages, achats, probas? }
 *                              achat au Marché : solde vérifié, achat signé (+ ouverture du pack)
 * POST { action: 'recompense', recompenses, forcer? }
 *                              récompense du jour (une par jour, minuit à Paris) : pièces ou pack
 * POST { action: 'partie' }      jeton signé de début de partie contre le bot
 * POST { action: 'victoire', partie, survivantes, battues, victoires, defaites }
 *                              super pack, pièces et trophées pour une partie gagnée (un résultat par jeton)
 * POST { action: 'defaite', partie, perdues, adversesVivantes, victoires, defaites }
 *                              défaite signée : trophées perdus (un résultat par jeton)
 * POST { action: 'debug-remplir' }
 *                              débogage : réserve remise à 5 packs. Refusée sauf sur le serveur
 *                              local (npm run dev) ou si DEBUG_PACKS=1 est défini sur Vercel.
 */
import { signer, verifier } from './_lib/hmac.js';
import { identifiantAleatoire, tirerPack } from './_lib/tirage.js';
import { exporter, verifierFichier } from './_lib/export.js';
import { recycler } from './_lib/recyclage.js';
import { acheter } from './_lib/marche.js';
import { reclamer } from './_lib/recompense.js';
import { enregistrerDefaite, nouveauJeton, offrirVictoire } from './_lib/victoire.js';
import { PROBABILITES_INITIALES, lireProbabilites, type Probabilites } from '../src/entities/pays/probabilites.js';
import {
  CARTES_PAR_PACK,
  RESERVE_MAX,
  calculerReserve,
  etatApresOuverture,
  etatValide,
  type EtatPacks,
} from '../src/shared/packs.js';

export const APPLICATION = 'collect-the-country';
export const VERSION = 1;
const TAILLE_MAX_CORPS = 4 * 1024 * 1024; // sous la limite de 4,5 Mo de Vercel

type Json = Record<string, unknown>;

function json(statut: number, corps: Json): Response {
  return new Response(JSON.stringify(corps), {
    status: statut,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

/** Cœur de la fonction, testable sans Vercel : la clé et l'horloge sont injectées. */
export type Options = { debug?: boolean };

export async function traiter(
  requete: Request,
  cle: string | undefined,
  horloge: () => number = Date.now,
  options: Options = {},
): Promise<Response> {
  const maintenant = horloge();
  const heure = new Date(maintenant).toISOString();
  const erreur = (statut: number, code: string, message: string, extra: Json = {}) =>
    json(statut, { erreur: message, code, heure, ...extra });

  if (!cle) return erreur(503, 'cle-absente', 'Clé de signature absente sur le serveur.');

  if (requete.method === 'GET') {
    return json(200, { application: APPLICATION, version: VERSION, pret: true, heure });
  }
  if (requete.method !== 'POST') return erreur(405, 'methode', 'Méthode non autorisée.');

  const texte = await requete.text();
  if (texte.length > TAILLE_MAX_CORPS) return erreur(413, 'trop-gros', 'Requête trop volumineuse.');

  let corps: unknown;
  try {
    corps = JSON.parse(texte);
  } catch {
    return erreur(400, 'json', 'Corps JSON invalide.');
  }
  if (typeof corps !== 'object' || corps === null || Array.isArray(corps)) {
    return erreur(400, 'json', 'Corps JSON invalide.');
  }
  const { action } = corps as Json;

  const signerPacks = async (etat: EtatPacks) => ({ ...etat, sig: await signer(cle, 'packs', etat) });

  switch (action) {
    case 'nouveau': {
      // Un nouveau joueur commence avec la réserve pleine, à l'heure du serveur.
      return json(200, { packs: await signerPacks({ reserve: RESERVE_MAX, depuis: heure }), heure });
    }

    case 'ouvrir': {
      const recu = (corps as Json).packs;
      if (typeof recu !== 'object' || recu === null) return erreur(400, 'etat', 'État des packs manquant.');
      const { reserve, depuis, sig } = recu as Json;
      const etat = { reserve, depuis };
      if (!etatValide(etat) || typeof sig !== 'string') return erreur(400, 'etat', 'État des packs invalide.');
      if (!(await verifier(cle, 'packs', etat, sig))) {
        return erreur(403, 'signature', 'État des packs modifié : signature invalide.');
      }
      // La réserve est recalculée avec l'horloge du serveur : changer l'heure de l'ordinateur ne sert à rien.
      const actuelle = calculerReserve(etat, maintenant);
      if (actuelle.reserve < 1) {
        return erreur(409, 'aucun-pack', 'Aucun pack disponible.', {
          prochain: actuelle.prochain === null ? null : new Date(actuelle.prochain).toISOString(),
        });
      }
      const probas = probabilitesDemandees(corps as Json, options);
      if (!('cartes' in probas)) return erreur(probas.statut, probas.code, probas.message);
      const tirage = tirerPack(CARTES_PAR_PACK, probas);
      // La mutation sert seulement à l'affichage : les cartes signées suffisent à tout contrôler.
      const ouverture = { id: identifiantAleatoire(), date: heure, cartes: tirage.cartes };
      return json(200, {
        ouverture: { ...ouverture, sig: await signer(cle, 'ouverture', ouverture) },
        mutation: tirage.mutation,
        packs: await signerPacks(etatApresOuverture(etat, maintenant)),
        heure,
      });
    }

    case 'debug-remplir': {
      if (!options.debug) return erreur(403, 'debug', 'Action réservée au débogage.');
      // Attention : un historique rempli ainsi dépasse le rythme et sera refusé à l'export.
      return json(200, { packs: await signerPacks({ reserve: RESERVE_MAX, depuis: heure }), heure });
    }

    case 'acheter': {
      const probas = probabilitesDemandees(corps as Json, options);
      if (!('cartes' in probas)) return erreur(probas.statut, probas.code, probas.message);
      const resultat = await acheter(cle, corps as Json, heure, probas);
      if (!resultat.ok) return erreur(resultat.statut, resultat.code, resultat.message);
      return json(200, { achat: resultat.achat, ouverture: resultat.ouverture, mutation: resultat.mutation, heure });
    }

    case 'recompense': {
      const probas = probabilitesDemandees(corps as Json, options);
      if (!('cartes' in probas)) return erreur(probas.statut, probas.code, probas.message);
      const forcer = (corps as Json).forcer === true;
      if (forcer && !options.debug) return erreur(403, 'debug', 'Action réservée au débogage.');
      const resultat = await reclamer(cle, corps as Json, maintenant, heure, probas, forcer);
      if (!resultat.ok) return erreur(resultat.statut, resultat.code, resultat.message);
      return json(200, {
        recompense: resultat.recompense,
        ouverture: resultat.ouverture,
        mutation: resultat.mutation,
        heure,
      });
    }

    case 'partie': {
      return json(200, { partie: await nouveauJeton(cle, heure), heure });
    }

    case 'victoire': {
      const probas = probabilitesDemandees(corps as Json, options);
      if (!('cartes' in probas)) return erreur(probas.statut, probas.code, probas.message);
      const resultat = await offrirVictoire(cle, corps as Json, maintenant, heure, probas);
      if (!resultat.ok) return erreur(resultat.statut, resultat.code, resultat.message);
      return json(200, { victoire: resultat.victoire, ouverture: resultat.ouverture, mutation: resultat.mutation, heure });
    }

    case 'defaite': {
      const resultat = await enregistrerDefaite(cle, corps as Json, maintenant, heure);
      if (!resultat.ok) return erreur(resultat.statut, resultat.code, resultat.message);
      return json(200, { defaite: resultat.defaite, heure });
    }

    case 'recycler': {
      const resultat = await recycler(cle, corps as Json, heure);
      if (!resultat.ok) return erreur(resultat.statut, resultat.code, resultat.message);
      return json(200, { recyclage: resultat.recyclage, heure });
    }

    case 'exporter': {
      const resultat = await exporter(cle, corps, maintenant);
      if (!resultat.ok) return erreur(resultat.statut, resultat.code, resultat.message);
      return json(200, { fichier: resultat.fichier, heure });
    }

    case 'verifier': {
      const { empreinte, signature } = corps as Json;
      const valide = await verifierFichier(cle, empreinte, signature);
      if (valide === null) return erreur(400, 'forme', 'Empreinte ou signature invalide.');
      return json(200, { valide, heure });
    }

    default:
      return erreur(400, 'action', 'Action inconnue.');
  }
}

/** Probabilités personnalisées : seulement en débogage, sinon refusées. */
function probabilitesDemandees(
  corps: Json,
  options: Options,
): Probabilites | { statut: number; code: string; message: string } {
  if (corps.probas === undefined) return PROBABILITES_INITIALES;
  if (!options.debug) return { statut: 403, code: 'debug', message: 'Probabilités personnalisées réservées au débogage.' };
  return lireProbabilites(corps.probas) ?? { statut: 400, code: 'probas', message: 'Probabilités invalides.' };
}

const optionsProduction = (): Options => ({ debug: process.env.DEBUG_PACKS === '1' });

export function GET(requete: Request): Promise<Response> {
  return traiter(requete, process.env.CLE_SIGNATURE, Date.now, optionsProduction());
}

export function POST(requete: Request): Promise<Response> {
  return traiter(requete, process.env.CLE_SIGNATURE, Date.now, optionsProduction());
}
