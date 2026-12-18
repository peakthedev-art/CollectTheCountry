/**
 * Campagne solo : le serveur signe le début d'un niveau (seulement si le précédent est réussi) puis
 * la victoire et ses étoiles. La première victoire d'un niveau rapporte sa récompense (pièces, parfois
 * un pack) ; une victoire rejouée n'est signée que si elle bat le record d'étoiles, sans pièces ni pack.
 */
import { etoilesValides, niveauValide, recompenseNiveau } from '../../src/entities/marche/campagne.js';
import { signer } from './hmac.js';
import { identifiantAleatoire } from './tirage.js';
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
import type { JetonNiveau, Niveau, Ouverture, Signe } from '../../src/shared/evenements.js';

/** Une victoire de niveau n'est acceptée qu'après ce délai depuis le début de la partie. */
const DUREE_MIN = 20_000;

const verrouille = (): Refus => refus(409, 'verrouille', 'Finissez d’abord le niveau précédent.');
const etoilesDe = (n: Niveau): number => n.etoiles ?? 1;

/** Début d'un niveau : jeton signé, refusé si le niveau précédent n'est pas réussi. */
export async function debuterNiveau({ cle, corps, heure }: Contexte): Promise<Reponse> {
  const { niveau } = corps;
  if (!niveauValide(niveau)) return refus(400, 'requete', 'Niveau inconnu.');
  const lus = await lireListe(cle, NIVEAU, corps.niveaux);
  if (!lus.ok) return lus;
  if (niveau > 1 && !lus.liste.some((n) => n.niveau === niveau - 1)) return verrouille();
  const jeton: JetonNiveau = { id: identifiantAleatoire(), date: heure, niveau };
  return { ok: true, partie: { ...jeton, sig: await signer(cle, JETON_NIVEAU.type, jeton) } };
}

/** Victoire à un niveau : récompense la première fois, sinon nouveau record d'étoiles. */
export async function terminerNiveau({ cle, corps, maintenant, heure }: Contexte): Promise<Reponse> {
  const jeton = await lireAuthentique(cle, JETON_NIVEAU, corps.partie);
  if (!jeton) return refus(403, 'signature', 'Partie inconnue.');
  const duree = controlerDuree(jeton.date, maintenant, DUREE_MIN);
  if (duree) return duree;
  const { etoiles } = corps;
  if (!etoilesValides(etoiles)) return refus(400, 'requete', 'Étoiles invalides.');
  const lus = await lireListe(cle, NIVEAU, corps.niveaux);
  if (!lus.ok) return lus;
  if (lus.liste.some((n) => n.partie === jeton.id)) return refus(409, 'deja', 'Cette partie est déjà enregistrée.');

  const precedents = lus.liste.filter((n) => n.niveau === jeton.niveau);
  const premiere = precedents.length === 0;
  if (premiere && jeton.niveau > 1 && !lus.liste.some((n) => n.niveau === jeton.niveau - 1)) return verrouille();
  if (!premiere && etoiles <= Math.max(...precedents.map(etoilesDe))) {
    return refus(409, 'deja', 'Pas mieux que votre record.');
  }

  const recompense = premiere ? recompenseNiveau(jeton.niveau) : { pieces: 0, pack: null };
  const pack = recompense.pack ? await ouvrirPack(cle, heure, recompense.pack) : AUCUN_PACK;
  if (!pack) return refus(500, 'interne', 'Pack inconnu.');
  const niveau: Niveau = {
    id: identifiantAleatoire(),
    date: heure,
    partie: jeton.id,
    debut: jeton.date,
    niveau: jeton.niveau,
    pieces: recompense.pieces,
    ouverture: pack.ouverture?.id ?? null,
    etoiles,
  };
  return { ok: true, niveau: { ...niveau, sig: await signer(cle, NIVEAU.type, niveau) }, ...pack };
}

/**
 * Contrôle à l'export : une partie enregistrée une fois, délai minimal, niveaux réussis dans l'ordre,
 * première victoire conforme au barème (pack relié), victoires suivantes : record battu, sans gain.
 */
export function controlerNiveaux(
  niveaux: readonly Signe<Niveau>[],
  ouvertures: ReadonlyMap<string, Ouverture>,
  reliees: Set<string>,
): Refus | null {
  const parties = new Set<string>();
  const premieres = new Map<number, Niveau>();
  const records = new Map<number, number>();
  for (const n of niveaux) {
    if (parties.has(n.partie)) return incoherent('Une partie de campagne est enregistrée deux fois.');
    parties.add(n.partie);
    if (dureeDe(n) < DUREE_MIN) return incoherent('Niveau fini trop vite.');
    const record = records.get(n.niveau);
    records.set(n.niveau, Math.max(record ?? 0, etoilesDe(n)));
    if (record !== undefined) {
      if (n.pieces !== 0 || n.ouverture !== null || etoilesDe(n) <= record) return incoherent('Un niveau est récompensé deux fois.');
      continue;
    }
    premieres.set(n.niveau, n);
    const precedent = premieres.get(n.niveau - 1);
    if (n.niveau > 1 && (!precedent || precedent.date > n.debut)) return incoherent('Un niveau a été fini avant le précédent.');
    const attendu = recompenseNiveau(n.niveau);
    if (n.pieces !== attendu.pieces) return incoherent('Récompense de niveau incorrecte.');
    const packOk =
      attendu.pack === null ? n.ouverture === null : relierPack(attendu.pack, n.ouverture, n.date, ouvertures, reliees);
    if (!packOk) return incoherent('Un pack de niveau ne correspond à aucune ouverture.');
  }
  return null;
}
