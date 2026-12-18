/**
 * Fonction Vercel unique du jeu : seule à connaître CLE_SIGNATURE.
 * Le serveur fixe l'heure et tire les cartes : le navigateur ne décide jamais du contenu d'un pack
 * ni du moment où il est disponible.
 *
 * GET                          vérification de mise en production
 * POST { action: 'nouveau' }   réserve pleine signée pour un nouveau joueur
 * POST { action: 'ouvrir', packs: { reserve, depuis, sig } }
 *                              ouvre un pack : ouverture signée + nouvel état signé
 */
import { signer, verifier } from './_lib/hmac.js';
import { identifiantAleatoire, tirerPack } from './_lib/tirage.js';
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
const TAILLE_MAX_CORPS = 2 * 1024 * 1024;

type Json = Record<string, unknown>;

function json(statut: number, corps: Json): Response {
  return new Response(JSON.stringify(corps), {
    status: statut,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

/** Cœur de la fonction, testable sans Vercel : la clé et l'horloge sont injectées. */
export async function traiter(
  requete: Request,
  cle: string | undefined,
  horloge: () => number = Date.now,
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
      const ouverture = { id: identifiantAleatoire(), date: heure, cartes: tirerPack(CARTES_PAR_PACK) };
      return json(200, {
        ouverture: { ...ouverture, sig: await signer(cle, 'ouverture', ouverture) },
        packs: await signerPacks(etatApresOuverture(etat, maintenant)),
        heure,
      });
    }

    default:
      return erreur(400, 'action', 'Action inconnue.');
  }
}

export function GET(requete: Request): Promise<Response> {
  return traiter(requete, process.env.CLE_SIGNATURE);
}

export function POST(requete: Request): Promise<Response> {
  return traiter(requete, process.env.CLE_SIGNATURE);
}
