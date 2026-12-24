/**
 * Parties contre le bot. Elles se jouent dans le navigateur : le serveur signe leur début (jeton) puis
 * leur résultat, un seul par jeton. Victoire : un super pack, 200 pièces par carte encore en vie
 * (nombre annoncé par le navigateur) et des trophées, au plus tôt DUREE_MIN après le début.
 * Défaite : des trophées perdus. Le serveur ne peut pas vérifier le déroulé de la partie elle-même.
 */
import {
  PACK_VICTOIRE,
  PIECES_PAR_SURVIVANTE,
  PIECES_PAR_SURVIVANTE_AVANT,
  SURVIVANTES_MAX,
} from '../../src/entities/marche/catalogue.js';
import {
  CARTES_MAX_PARTIE,
  tropheesDefaite,
  tropheesVictoire,
  TROPHEES_PAR_CARTE_EN_VIE,
} from '../../src/entities/marche/trophees.js';
import { FOIS_BANQUE } from '../../src/entities/pays/objets.js';
import { signer } from './hmac.js';
import { hasardDe, identifiantAleatoire } from './tirage.js';
import {
  controlerDuree,
  dureeDe,
  entierEntre,
  incoherent,
  lireAuthentique,
  refus,
  type Contexte,
  type Refus,
  type Reponse,
} from './commun.js';
import { DEFAITE, JETON_PARTIE, lireHistorique, VICTOIRE } from './evenements.js';
import { ouvrirPack, relierPack } from './ouverture.js';
import { lireBanque } from './secrete.js';
import type { Defaite, JetonPartie, Ouverture, Victoire, Signe } from '../../src/shared/evenements.js';

/** Une victoire n'est offerte qu'après ce délai depuis le début de la partie. */
const DUREE_MIN = 30_000;

export async function nouvellePartie({ cle, heure }: Contexte): Promise<Reponse> {
  const jeton: JetonPartie = { id: identifiantAleatoire(), date: heure };
  return { ok: true, partie: { ...jeton, sig: await signer(cle, JETON_PARTIE.type, jeton) } };
}

/** Jeton valide, encore ouvert, et partie sans résultat parmi l'historique envoyé. */
async function partieEnCours(
  { cle, corps, maintenant }: Contexte,
  dureeMin: number,
): Promise<{ ok: true; jeton: Signe<JetonPartie> } | Refus> {
  const jeton = await lireAuthentique(cle, JETON_PARTIE, corps.partie);
  if (!jeton) return refus(403, 'signature', 'Partie inconnue.');
  const duree = controlerDuree(jeton.date, maintenant, dureeMin);
  if (duree) return duree;
  const lu = await lireHistorique(cle, { victoires: corps.victoires, defaites: corps.defaites });
  if (!lu.ok) return lu;
  if ([...lu.historique.victoires, ...lu.historique.defaites].some((r) => r.partie === jeton.id)) {
    return refus(409, 'deja', 'Le résultat de cette partie est déjà enregistré.');
  }
  return { ok: true, jeton };
}

export async function offrirVictoire(contexte: Contexte): Promise<Reponse> {
  const { cle, corps, heure } = contexte;
  const { survivantes, battues } = corps;
  if (!entierEntre(survivantes, 1, SURVIVANTES_MAX)) return refus(400, 'requete', 'Nombre de cartes en vie invalide.');
  if (!entierEntre(battues, 0, CARTES_MAX_PARTIE)) return refus(400, 'requete', 'Nombre de cartes battues invalide.');
  const partie = await partieEnCours(contexte, DUREE_MIN);
  if (!partie.ok) return partie;

  const jouee = await lireBanque(cle, corps.banque, partie.jeton.date);
  if (!jouee.ok) return jouee;

  // Une partie donne toujours les mêmes cartes, même redemandée.
  const hasard = await hasardDe(cle, ['victoire', partie.jeton.id]);
  const id = identifiantAleatoire(hasard);
  const pack = await ouvrirPack(contexte, PACK_VICTOIRE, hasard);
  if (!pack) return refus(500, 'interne', 'Pack inconnu.');
  const victoire: Victoire = {
    id,
    date: heure,
    partie: partie.jeton.id,
    debut: partie.jeton.date,
    ouverture: pack.ouverture.id,
    pieces: survivantes * PIECES_PAR_SURVIVANTE * (jouee.banque ? FOIS_BANQUE : 1),
    trophees: tropheesVictoire(battues, survivantes),
    ...(jouee.banque && { banque: true as const }),
  };
  return { ok: true, victoire: { ...victoire, sig: await signer(cle, VICTOIRE.type, victoire) }, ...pack };
}

export async function enregistrerDefaite(contexte: Contexte): Promise<Reponse> {
  const { cle, corps, heure } = contexte;
  const { perdues, adversesVivantes } = corps;
  if (!entierEntre(perdues, 0, CARTES_MAX_PARTIE) || !entierEntre(adversesVivantes, 1, CARTES_MAX_PARTIE)) {
    return refus(400, 'requete', 'Résultat de partie invalide.');
  }
  const partie = await partieEnCours(contexte, 0);
  if (!partie.ok) return partie;
  const defaite: Defaite = {
    id: identifiantAleatoire(),
    date: heure,
    partie: partie.jeton.id,
    debut: partie.jeton.date,
    trophees: tropheesDefaite(perdues, adversesVivantes),
  };
  return { ok: true, defaite: { ...defaite, sig: await signer(cle, DEFAITE.type, defaite) } };
}

/**
 * Contrôle à l'export : un résultat par partie, délai minimal, pièces et trophées plausibles,
 * pack de victoire relié à son ouverture.
 */
export function controlerParties(
  victoires: readonly Signe<Victoire>[],
  defaites: readonly Signe<Defaite>[],
  ouvertures: ReadonlyMap<string, Ouverture>,
  reliees: Set<string>,
): Refus | null {
  const parties = new Set<string>();
  for (const v of victoires) {
    if (parties.has(v.partie)) return incoherent('Deux packs pour une même partie.');
    parties.add(v.partie);
    if (dureeDe(v) < DUREE_MIN) return incoherent('Victoire trop rapide.');
    // Cartes en vie déduites des pièces (barème actuel ou d'avant), trophées cohérents avec elles
    // et 0 à 5 cartes battues.
    const coherente = [PIECES_PAR_SURVIVANTE, PIECES_PAR_SURVIVANTE_AVANT].some((parCarte) => {
      const enVie = v.pieces / parCarte / (v.banque ? FOIS_BANQUE : 1);
      return (
        entierEntre(enVie, 1, SURVIVANTES_MAX) &&
        (v.trophees === undefined ||
          (v.trophees >= enVie * TROPHEES_PAR_CARTE_EN_VIE && v.trophees <= tropheesVictoire(CARTES_MAX_PARTIE, enVie)))
      );
    });
    if (!coherente) return incoherent('Pièces ou trophées de victoire incorrects.');
    if (!relierPack(PACK_VICTOIRE, v.ouverture, v.date, ouvertures, reliees)) {
      return incoherent('Un pack de victoire ne correspond à aucune ouverture.');
    }
  }
  const pire = tropheesDefaite(CARTES_MAX_PARTIE, CARTES_MAX_PARTIE);
  for (const d of defaites) {
    if (parties.has(d.partie)) return incoherent('Deux résultats pour une même partie.');
    parties.add(d.partie);
    if (d.trophees > -TROPHEES_PAR_CARTE_EN_VIE || d.trophees < pire) return incoherent('Trophées de défaite incorrects.');
  }
  return null;
}
