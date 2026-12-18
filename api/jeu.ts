/**
 * Fonction Vercel unique du jeu : seule à connaître CLE_SIGNATURE.
 *
 * Lot 0 : GET (vérification de mise en production) et POST action « nouveau »
 * (réserve signée d'un nouveau joueur). Les actions ouvrir / exporter / importer
 * arrivent aux lots 2 et 5.
 */
import { signer } from './_lib/hmac.js';

export const APPLICATION = 'collect-the-country';
export const VERSION = 1;
export const RESERVE_MAX = 5;
const TAILLE_MAX_CORPS = 2 * 1024 * 1024;

type Json = Record<string, unknown>;

function json(statut: number, corps: Json): Response {
  return new Response(JSON.stringify(corps), {
    status: statut,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function erreur(statut: number, message: string): Response {
  return json(statut, { erreur: message });
}

/** Cœur de la fonction, testable sans Vercel : la clé et l'horloge sont injectées. */
export async function traiter(
  requete: Request,
  cle: string | undefined,
  maintenant: () => Date = () => new Date(),
): Promise<Response> {
  if (!cle) return erreur(503, 'Clé de signature absente sur le serveur.');

  if (requete.method === 'GET') {
    return json(200, { application: APPLICATION, version: VERSION, pret: true, heure: maintenant().toISOString() });
  }
  if (requete.method !== 'POST') return erreur(405, 'Méthode non autorisée.');

  const texte = await requete.text();
  if (texte.length > TAILLE_MAX_CORPS) return erreur(413, 'Requête trop volumineuse.');

  let corps: unknown;
  try {
    corps = JSON.parse(texte);
  } catch {
    return erreur(400, 'Corps JSON invalide.');
  }
  if (typeof corps !== 'object' || corps === null || Array.isArray(corps)) return erreur(400, 'Corps JSON invalide.');

  const action = (corps as Json).action;
  switch (action) {
    case 'nouveau': {
      // Un nouveau joueur commence avec la réserve pleine, à l'heure du serveur.
      const packs = { reserve: RESERVE_MAX, depuis: maintenant().toISOString() };
      return json(200, { packs: { ...packs, sig: await signer(cle, 'packs', packs) } });
    }
    default:
      return erreur(400, 'Action inconnue.');
  }
}

export function GET(requete: Request): Promise<Response> {
  return traiter(requete, process.env.CLE_SIGNATURE);
}

export function POST(requete: Request): Promise<Response> {
  return traiter(requete, process.env.CLE_SIGNATURE);
}
