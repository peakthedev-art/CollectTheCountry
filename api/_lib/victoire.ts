/**
 * Parties contre le bot. Elles se jouent dans le navigateur : le serveur signe leur début (jeton) puis
 * leur résultat, un seul par jeton. Victoire : un super pack, des pièces par carte encore en vie
 * (nombre annoncé par le navigateur ; tarif selon les trophées d'avant la partie) et des trophées, au plus tôt DUREE_MIN après le début.
 * Défaite : des trophées perdus. Le serveur ne peut pas vérifier le déroulé de la partie elle-même.
 */
import {
  cartesJouees,
  explicationsGain,
  PACK_VICTOIRE,
  piecesParSurvivante,
} from '../../src/entities/marche/catalogue.js';
import {
  CARTES_MAX_PARTIE,
  cartesParDeck,
  recordTrophees,
  CARTES_DEBUT,
  recordsAvantVictoires,
  tropheesDefaite,
  tropheesJoueur,
  tropheesVictoire,
  TROPHEES_PAR_CARTE_EN_VIE,
} from '../../src/entities/marche/trophees.js';
import { FOIS_BANQUE } from '../../src/entities/pays/objets.js';
import { avecTalentPieces, PACKS_TALENT } from '../../src/entities/pays/talents.js';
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
import { lireCapitales, lireInde } from './talents.js';
import type { Defaite, JetonPartie, Ouverture, Victoire, Signe } from '../../src/shared/evenements.js';

/** Une victoire n'est offerte qu'après ce délai depuis le début de la partie. */
const DUREE_MIN = 30_000;

export async function nouvellePartie({ cle, heure }: Contexte): Promise<Reponse> {
  const jeton: JetonPartie = { id: identifiantAleatoire(), date: heure };
  return { ok: true, partie: { ...jeton, sig: await signer(cle, JETON_PARTIE.type, jeton) } };
}

/** Jeton valide, encore ouvert (`dureeMin` null : sans limite de temps), et partie sans résultat parmi l'historique envoyé ; `trophees` et `record` : ceux d'avant la partie. */
async function partieEnCours(
  { cle, corps, maintenant }: Contexte,
  dureeMin: number | null,
): Promise<{ ok: true; jeton: Signe<JetonPartie>; trophees: number; record: number } | Refus> {
  const jeton = await lireAuthentique(cle, JETON_PARTIE, corps.partie);
  if (!jeton) return refus(403, 'signature', 'Partie inconnue.');
  const duree = dureeMin === null ? null : controlerDuree(jeton.date, maintenant, dureeMin);
  if (duree) return duree;
  const lu = lireHistorique({ victoires: corps.victoires, defaites: corps.defaites });
  if (!lu.ok) return lu;
  const { victoires, defaites } = lu.historique;
  if ([...victoires, ...defaites].some((r) => r.partie === jeton.id)) {
    return refus(409, 'deja', 'Le résultat de cette partie est déjà enregistré.');
  }
  return { ok: true, jeton, trophees: tropheesJoueur(victoires, defaites), record: recordTrophees(victoires, defaites) };
}

export async function offrirVictoire(contexte: Contexte): Promise<Reponse> {
  const { cle, corps, heure } = contexte;
  const { survivantes, battues } = corps;
  // Sans taille de deck (onglet d'avant la 1.5.0) : 5 cartes.
  const cartes = corps.cartes === CARTES_MAX_PARTIE ? CARTES_MAX_PARTIE : CARTES_DEBUT;
  if (!entierEntre(survivantes, 1, cartes)) return refus(400, 'requete', 'Nombre de cartes en vie invalide.');
  if (!entierEntre(battues, 0, cartes)) return refus(400, 'requete', 'Nombre de cartes battues invalide.');
  const partie = await partieEnCours(contexte, DUREE_MIN);
  if (!partie.ok) return partie;
  if (cartes > cartesParDeck(partie.record)) return refus(400, 'requete', 'La sixième carte n’est pas encore débloquée.');

  const jouee = lireBanque(corps.banque, partie.jeton.date);
  if (!jouee.ok) return jouee;
  const talent = lireInde(corps.inde, corps.ameliorations, partie.jeton.date);
  if (!talent.ok) return talent;
  const capitales = lireCapitales(corps, partie.jeton.date);
  if (!capitales.ok) return capitales;

  // Une partie donne toujours les mêmes cartes, même redemandée.
  const hasard = await hasardDe(cle, ['victoire', partie.jeton.id]);
  const id = identifiantAleatoire(hasard);
  const pack = await ouvrirPack(contexte, PACK_VICTOIRE, hasard);
  if (!pack) return refus(500, 'interne', 'Pack inconnu.');
  // Séoul : un second pack, tiré à la suite du premier.
  const packSeoul = capitales.seoul > 0 ? await ouvrirPack(contexte, PACKS_TALENT[capitales.seoul - 1]!.id, hasard) : null;
  const victoire: Victoire = {
    id,
    date: heure,
    partie: partie.jeton.id,
    debut: partie.jeton.date,
    ouverture: pack.ouverture.id,
    pieces: survivantes * avecTalentPieces(piecesParSurvivante(partie.trophees), talent.inde) * (jouee.banque ? FOIS_BANQUE : 1),
    trophees: tropheesVictoire(battues, survivantes) + capitales.londres,
    ...(jouee.banque && { banque: true as const }),
    ...(cartes !== CARTES_DEBUT && { cartes }),
    ...(talent.inde > 0 && { inde: talent.inde }),
    ...(capitales.londres > 0 && { londres: capitales.londres }),
    ...(packSeoul && { seoul: capitales.seoul, packSeoul: packSeoul.ouverture.id }),
  };
  return { ok: true, victoire: { ...victoire, sig: await signer(cle, VICTOIRE.type, victoire) }, ...pack, enPlus: packSeoul };
}

export async function enregistrerDefaite(contexte: Contexte): Promise<Reponse> {
  const { cle, corps, heure } = contexte;
  const { perdues, adversesVivantes } = corps;
  if (!entierEntre(perdues, 0, CARTES_MAX_PARTIE) || !entierEntre(adversesVivantes, 1, CARTES_MAX_PARTIE)) {
    return refus(400, 'requete', 'Résultat de partie invalide.');
  }
  // Une défaite compte même tard : hors ligne, elle attend le retour de la connexion.
  const partie = await partieEnCours(contexte, null);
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
  const records = recordsAvantVictoires(victoires, defaites);
  for (const v of victoires) {
    if (parties.has(v.partie)) return incoherent('Deux packs pour une même partie.');
    parties.add(v.partie);
    if (dureeDe(v) < DUREE_MIN) return incoherent('Victoire trop rapide.');
    // Cartes en vie déduites des pièces (barème actuel ou d'avant), à un tarif que les trophées du joueur
    // avaient déjà ouvert, trophées cohérents avec elles et de 0 à toutes les cartes adverses battues.
    const trophees = v.trophees === undefined ? undefined : v.trophees - (v.londres ?? 0);
    const coherente = explicationsGain(v).some(
      ({ enVie, depuis }) =>
        (records.get(v.partie) ?? 0) >= depuis &&
        (trophees === undefined ||
          (trophees >= enVie * TROPHEES_PAR_CARTE_EN_VIE && trophees <= tropheesVictoire(cartesJouees(v), enVie))),
    );
    if (!coherente) return incoherent('Pièces ou trophées de victoire incorrects.');
    if (!relierPack(PACK_VICTOIRE, v.ouverture, v.date, ouvertures, reliees)) {
      return incoherent('Un pack de victoire ne correspond à aucune ouverture.');
    }
    const enPlus = v.seoul === undefined ? undefined : PACKS_TALENT[v.seoul - 1]!.id;
    if (enPlus ? !relierPack(enPlus, v.packSeoul ?? null, v.date, ouvertures, reliees) : v.packSeoul !== undefined) {
      return incoherent('Le pack de Séoul ne correspond à aucune ouverture.');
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
