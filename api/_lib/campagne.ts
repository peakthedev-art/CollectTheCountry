/**
 * Campagne solo : le serveur signe le début d'un niveau (seulement si le précédent est réussi) puis
 * la victoire et ses étoiles. Chaque étoile n'est payée qu'une fois : la première victoire rapporte les
 * pièces de ses étoiles (et le pack éventuel), une victoire rejouée n'est signée que si elle bat le
 * record, et ne rapporte que les étoiles nouvelles.
 */
import { etoilesValides, niveauValide, piecesNiveau, recompenseNiveau, TARIF_AVANT } from '../../src/entities/marche/campagne.js';
import { DEBUT_SUCCES_140 } from '../../src/entities/marche/succes.js';
import { FOIS_BANQUE } from '../../src/entities/pays/objets.js';
import { avecTalentPieces } from '../../src/entities/pays/talents.js';
import { signer } from './hmac.js';
import { hasardDe, identifiantAleatoire } from './tirage.js';
import {
  controlerDuree,
  dureeDe,
  incoherent,
  lireAuthentique,
  lireListe,
  refus,
  type Contexte,
  type Refus,
  type Reponse,
} from './commun.js';
import { JETON_NIVEAU, NIVEAU } from './evenements.js';
import { AUCUN_PACK, ouvrirPack, relierPack } from './ouverture.js';
import { lireBanque } from './secrete.js';
import { lireInde } from './talents.js';
import type { JetonNiveau, Niveau, Ouverture, Signe } from '../../src/shared/evenements.js';

/** Une victoire de niveau n'est acceptée qu'après ce délai depuis le début de la partie. */
const DUREE_MIN = 20_000;

const verrouille = (): Refus => refus(409, 'verrouille', 'Finissez d’abord le niveau précédent.');
const etoilesDe = (n: Niveau): number => n.etoiles ?? 1;

/** Début d'un niveau : jeton signé, refusé si le niveau précédent n'est pas réussi. */
export async function debuterNiveau({ cle, corps, heure }: Contexte): Promise<Reponse> {
  const { niveau } = corps;
  if (!niveauValide(niveau)) return refus(400, 'requete', 'Niveau inconnu.');
  const lus = lireListe(NIVEAU, corps.niveaux);
  if (!lus.ok) return lus;
  if (niveau > 1 && !lus.liste.some((n) => n.niveau === niveau - 1)) return verrouille();
  const jeton: JetonNiveau = { id: identifiantAleatoire(), date: heure, niveau };
  return { ok: true, partie: { ...jeton, sig: await signer(cle, JETON_NIVEAU.type, jeton) } };
}

/** Victoire à un niveau : signée la première fois ou si elle bat le record, payée pour les étoiles nouvelles. */
export async function terminerNiveau(contexte: Contexte): Promise<Reponse> {
  const { cle, corps, maintenant, heure } = contexte;
  const jeton = await lireAuthentique(cle, JETON_NIVEAU, corps.partie);
  if (!jeton) return refus(403, 'signature', 'Partie inconnue.');
  const duree = controlerDuree(jeton.date, maintenant, DUREE_MIN);
  if (duree) return duree;
  const { etoiles } = corps;
  if (!etoilesValides(etoiles)) return refus(400, 'requete', 'Étoiles invalides.');
  const lus = lireListe(NIVEAU, corps.niveaux);
  if (!lus.ok) return lus;
  if (lus.liste.some((n) => n.partie === jeton.id)) return refus(409, 'deja', 'Cette partie est déjà enregistrée.');

  const record = Math.max(0, ...lus.liste.filter((n) => n.niveau === jeton.niveau).map(etoilesDe));
  if (record === 0 && jeton.niveau > 1 && !lus.liste.some((n) => n.niveau === jeton.niveau - 1)) return verrouille();
  if (etoiles <= record) return refus(409, 'deja', 'Pas mieux que votre record.');

  const jouee = lireBanque(corps.banque, jeton.date);
  if (!jouee.ok) return jouee;
  const talent = lireInde(corps.inde, corps.ameliorations, jeton.date);
  if (!talent.ok) return talent;

  const recompense = recompenseNiveau(jeton.niveau, etoiles, record);
  const hasard = await hasardDe(cle, ['niveau', jeton.id]);
  const id = identifiantAleatoire(hasard);
  const pack = recompense.pack ? await ouvrirPack(contexte, recompense.pack, hasard) : AUCUN_PACK;
  if (!pack) return refus(500, 'interne', 'Pack inconnu.');
  const niveau: Niveau = {
    id,
    date: heure,
    partie: jeton.id,
    debut: jeton.date,
    niveau: jeton.niveau,
    pieces: avecTalentPieces(recompense.pieces, talent.inde) * (jouee.banque ? FOIS_BANQUE : 1),
    ouverture: pack.ouverture?.id ?? null,
    etoiles,
    ...(jouee.banque && { banque: true as const }),
    ...(talent.inde > 0 && { inde: talent.inde }),
  };
  return { ok: true, niveau: { ...niveau, sig: await signer(cle, NIVEAU.type, niveau) }, ...pack };
}

/**
 * Contrôle à l'export : une partie enregistrée une fois, délai minimal, niveaux réussis dans l'ordre,
 * chaque victoire bat le record et ne paie que les étoiles nouvelles, pack relié à la première ;
 * celles qui ne battent que le record depuis DEBUT_SUCCES_140 (signées par la seule 1.4.0) ne rapportent rien.
 * Tarif d'avant la 1.4.1 accepté.
 * Victoires d'avant le paiement par étoile acceptées : première au tarif 1 ★, records sans pièces.
 */
export function controlerNiveaux(
  niveaux: readonly Signe<Niveau>[],
  ouvertures: ReadonlyMap<string, Ouverture>,
  reliees: Set<string>,
): Refus | null {
  const parties = new Set<string>();
  const premieres = new Map<number, Niveau>();
  const records = new Map<number, number>();
  const recordsRecents = new Map<number, number>();
  for (const n of niveaux) {
    if (parties.has(n.partie)) return incoherent('Une partie de campagne est enregistrée deux fois.');
    parties.add(n.partie);
    if (dureeDe(n) < DUREE_MIN) return incoherent('Niveau fini trop vite.');
    const record = records.get(n.niveau) ?? 0;
    const etoiles = etoilesDe(n);
    const recente = n.date >= DEBUT_SUCCES_140;
    const batRecent = recente && etoiles > (recordsRecents.get(n.niveau) ?? 0);
    if (batRecent) recordsRecents.set(n.niveau, etoiles);
    if (etoiles <= record) {
      if (!batRecent || n.pieces !== 0 || n.ouverture !== null) return incoherent('Un niveau est récompensé deux fois.');
      continue;
    }
    records.set(n.niveau, etoiles);
    const attendu = recompenseNiveau(n.niveau, etoiles, record);
    const avant = recompenseNiveau(n.niveau, etoiles, record, TARIF_AVANT);
    const sansEtoiles = record === 0 ? piecesNiveau(n.niveau, 1, TARIF_AVANT) : 0;
    const juste = [attendu, avant].some((r) => n.pieces === avecTalentPieces(r.pieces, n.inde) * (n.banque ? FOIS_BANQUE : 1)) || (!n.banque && n.pieces === sansEtoiles);
    if (!juste) return incoherent('Récompense de niveau incorrecte.');
    if (record > 0) {
      if (n.ouverture !== null) return incoherent('Un niveau est récompensé deux fois.');
      continue;
    }
    premieres.set(n.niveau, n);
    const precedent = premieres.get(n.niveau - 1);
    if (n.niveau > 1 && (!precedent || precedent.date > n.debut)) return incoherent('Un niveau a été fini avant le précédent.');
    const packOk =
      attendu.pack === null ? n.ouverture === null : relierPack(attendu.pack, n.ouverture, n.date, ouvertures, reliees);
    if (!packOk) return incoherent('Un pack de niveau ne correspond à aucune ouverture.');
  }
  return null;
}
