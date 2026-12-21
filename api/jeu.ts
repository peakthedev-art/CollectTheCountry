/**
 * Fonction Vercel unique du jeu : seule à connaître CLE_SIGNATURE.
 * Le serveur fixe l'heure et tire les cartes : le navigateur ne décide jamais du contenu d'un pack
 * ni du moment où il est disponible. Sans mémoire, il relit à chaque demande l'historique signé
 * que le navigateur lui renvoie (recyclages, achats, récompenses, victoires, défaites, niveaux, succès).
 *
 * GET                                   vérification de mise en production
 * POST { action, …données }             réponse : les données de l'action et `heure`,
 *                                       ou { erreur, code, heure } avec le statut HTTP du refus
 *
 * nouveau                               réserve pleine signée pour un nouveau joueur
 * ouvrir       packs                    pack gratuit : ouverture signée + nouvel état de la réserve
 * recycler     lot: [{ carte, preuve }] revente de doublons, un ou plusieurs (prix selon la rareté)
 * acheter      article, historique      achat au Marché : solde vérifié (+ ouverture du pack)
 * recompense   recompenses              récompense du jour (minuit à Paris) : pièces ou pack
 * partie                                jeton signé de début de partie contre le bot
 * victoire     partie, survivantes, battues, victoires, defaites
 *                                       super pack, pièces et trophées (un résultat par jeton)
 * defaite      partie, perdues, adversesVivantes, victoires, defaites
 *                                       trophées perdus (un résultat par jeton)
 * niveau-debut niveau, niveaux          jeton d'un niveau de campagne (le précédent réussi)
 * niveau       partie, etoiles, niveaux victoire de campagne : récompense ou record d'étoiles
 * succes       categorie, palier, curiosites, ouvertures, historique
 *                                       badge de succès : objectif recalculé, pièces ou pack
 * exporter     profil, packs, ouvertures, historique
 *                                       rejoue tout l'historique, puis renvoie le fichier signé
 * verifier     empreinte, signature     vérifie un fichier importé (empreinte SHA-256 seulement)
 * dev-packs                             serveur local seulement : réserve remise à 5 packs (voir _lib/dev.ts)
 */
import { lireDev, remplirReserve } from './_lib/dev.js';
import type { Contexte, Json, Reponse } from './_lib/commun.js';
import { nouveauJoueur, ouvrir } from './_lib/packs.js';
import { recycler } from './_lib/recyclage.js';
import { acheter } from './_lib/marche.js';
import { reclamer } from './_lib/recompense.js';
import { enregistrerDefaite, nouvellePartie, offrirVictoire } from './_lib/victoire.js';
import { debuterNiveau, terminerNiveau } from './_lib/campagne.js';
import { reclamerSucces } from './_lib/succes.js';
import { exporter, verifierFichier } from './_lib/export.js';
import { APPLICATION } from '../src/shared/signature/fichier.js';

const TAILLE_MAX_CORPS = 4 * 1024 * 1024; // sous la limite de 4,5 Mo de Vercel

const ACTIONS: Record<string, (contexte: Contexte) => Promise<Reponse>> = {
  nouveau: nouveauJoueur,
  ouvrir,
  recycler,
  acheter,
  recompense: reclamer,
  partie: nouvellePartie,
  victoire: offrirVictoire,
  defaite: enregistrerDefaite,
  'niveau-debut': debuterNiveau,
  niveau: terminerNiveau,
  succes: reclamerSucces,
  exporter,
  verifier: verifierFichier,
};

/** Actions du serveur local, inconnues en ligne. */
const ACTIONS_DEV: typeof ACTIONS = { 'dev-packs': remplirReserve };

function json(statut: number, corps: Json): Response {
  return new Response(JSON.stringify(corps), {
    status: statut,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

/**
 * Cœur de la fonction, testable sans Vercel : la clé et l'horloge sont injectées.
 * `options.dev` ouvre les outils de développement : seul vite.config.ts (`npm run dev`) le passe.
 */
export async function traiter(
  requete: Request,
  cle: string | undefined,
  horloge: () => number = Date.now,
  options: { dev?: boolean } = {},
): Promise<Response> {
  const maintenant = horloge();
  const heure = new Date(maintenant).toISOString();
  const erreur = (statut: number, code: string, message: string, extra: Json = {}) =>
    json(statut, { erreur: message, code, heure, ...extra });

  if (!cle) return erreur(503, 'cle-absente', 'Clé de signature absente sur le serveur.');
  if (requete.method === 'GET') return json(200, { application: APPLICATION, pret: true, heure });
  if (requete.method !== 'POST') return erreur(405, 'methode', 'Méthode non autorisée.');

  const texte = await requete.text();
  if (texte.length > TAILLE_MAX_CORPS) return erreur(413, 'trop-gros', 'Requête trop volumineuse.');
  let corps: unknown;
  try {
    corps = JSON.parse(texte);
  } catch {
    return erreur(400, 'json', 'Corps JSON invalide.');
  }
  if (typeof corps !== 'object' || corps === null || Array.isArray(corps)) return erreur(400, 'json', 'Corps JSON invalide.');

  const nom = (corps as Json).action;
  const actions = options.dev === true ? { ...ACTIONS, ...ACTIONS_DEV } : ACTIONS;
  const action = typeof nom === 'string' && Object.hasOwn(actions, nom) ? actions[nom]! : null;
  if (!action) return erreur(400, 'action', 'Action inconnue.');
  const reglages = lireDev(corps as Json, options.dev === true);
  if (!reglages.ok) return erreur(reglages.statut, reglages.code, reglages.message);
  const { ok, ...reponse } = await action({ cle, corps: corps as Json, maintenant, heure, dev: reglages.dev });
  if (!ok) {
    const { statut, code, message, extra } = reponse as Omit<Extract<Reponse, { ok: false }>, 'ok'>;
    return erreur(statut, code, message, extra);
  }
  return json(200, { ...reponse, heure });
}

export function GET(requete: Request): Promise<Response> {
  return traiter(requete, process.env.CLE_SIGNATURE);
}

export function POST(requete: Request): Promise<Response> {
  return traiter(requete, process.env.CLE_SIGNATURE);
}
