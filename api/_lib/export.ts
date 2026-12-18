/** Export et vérification des fichiers : le serveur rejoue tout l'historique avant de signer. */
import { signer, verifier } from './hmac.js';
import { incoherent, lireListe, refus, type Contexte, type Json, type Reponse } from './commun.js';
import { lireHistorique } from './evenements.js';
import { OUVERTURE } from './ouverture.js';
import { controlerRecyclages } from './recyclage.js';
import { controlerAchats } from './marche.js';
import { controlerRecompenses } from './recompense.js';
import { controlerParties } from './victoire.js';
import { controlerNiveaux } from './campagne.js';
import { soldeJamaisNegatif } from '../../src/shared/solde.js';
import { CARTES_PAR_PACK, calculerReserve, etatValide, rejouerHistorique } from '../../src/shared/packs.js';
import { APPLICATION, VERSION_FICHIER, ecrireFichier, empreinteFichier, type ContenuFichier } from '../../src/shared/signature/fichier.js';

/** Plafond d'ouvertures d'un export (~3,7 Mo, tient dans une requête Vercel). */
const OUVERTURES_MAX = 25_000;

export async function exporter({ cle, corps, maintenant }: Contexte): Promise<Reponse> {
  const profil = corps.profil as Json | null;
  if (
    typeof profil !== 'object' ||
    profil === null ||
    typeof profil.prenom !== 'string' ||
    profil.prenom.length > 40 ||
    (profil.theme !== 'sombre' && profil.theme !== 'clair')
  ) {
    return refus(400, 'forme', 'Profil invalide.');
  }

  const packs = corps.packs as Json | null;
  const etat = packs && { reserve: packs.reserve, depuis: packs.depuis };
  if (!etat || !etatValide(etat) || typeof packs?.sig !== 'string') return refus(400, 'forme', 'État des packs invalide.');
  if (!(await verifier(cle, 'packs', etat, packs.sig))) return refus(403, 'signature', 'État des packs modifié.');

  if (Array.isArray(corps.ouvertures) && corps.ouvertures.length > OUVERTURES_MAX) return refus(400, 'forme', 'Historique trop long.');
  const lues = await lireListe(cle, OUVERTURE, corps.ouvertures ?? []);
  if (!lues.ok) return lues;
  const ouvertures = lues.liste;
  const parId = new Map(ouvertures.map((o) => [o.id, o]));
  if (parId.size !== ouvertures.length) return incoherent('Une ouverture apparaît deux fois.');

  const lu = await lireHistorique(cle, corps);
  if (!lu.ok) return lu;
  const h = lu.historique;
  // Chaque pack acheté ou gagné est relié à une ouverture différente, hors du rythme des packs gratuits.
  const reliees = new Set<string>();
  const probleme =
    controlerAchats(h.achats, parId, reliees) ??
    controlerRecompenses(h.recompenses, parId, reliees) ??
    controlerParties(h.victoires, h.defaites, parId, reliees) ??
    controlerNiveaux(h.niveaux, parId, reliees) ??
    controlerRecyclages(h.recyclages, ouvertures);
  if (probleme) return probleme;
  if (!soldeJamaisNegatif(h)) return incoherent('Des achats dépassent les pièces gagnées.');

  const gratuites = ouvertures.filter((o) => !reliees.has(o.id));
  if (gratuites.some((o) => o.cartes.length !== CARTES_PAR_PACK)) return incoherent('Un pack gratuit n’a pas 3 cartes.');
  // Rythme : jamais plus de 5 packs d'avance + 1 pack par 10 minutes.
  const final = rejouerHistorique(gratuites.map((o) => o.date));
  if (final === null) return refus(422, 'rythme', 'L’historique dépasse le rythme des packs.');
  // La réserve gardée ne peut pas être plus généreuse que celle de l'historique rejoué.
  if (final !== 'vide' && calculerReserve(etat, maintenant).reserve > calculerReserve(final, maintenant).reserve) {
    return refus(422, 'rythme', 'La réserve de packs ne correspond pas à l’historique.');
  }

  const contenu: ContenuFichier = {
    application: APPLICATION,
    version: VERSION_FICHIER,
    exporteLe: new Date(maintenant).toISOString(),
    profil: { prenom: profil.prenom, theme: profil.theme },
    packs: { reserve: etat.reserve, depuis: etat.depuis, sig: packs.sig },
    ouvertures,
    ...h,
  };
  const signature = await signer(cle, 'fichier', { empreinte: await empreinteFichier(contenu) });
  return { ok: true, fichier: ecrireFichier(contenu, signature) };
}

/** Vérifie un fichier à partir de sa seule empreinte : le navigateur n'envoie pas son contenu. */
export async function verifierFichier({ cle, corps }: Contexte): Promise<Reponse> {
  const { empreinte, signature } = corps;
  if (typeof empreinte !== 'string' || !/^[0-9a-f]{64}$/.test(empreinte) || typeof signature !== 'string') {
    return refus(400, 'forme', 'Empreinte ou signature invalide.');
  }
  return { ok: true, valide: await verifier(cle, 'fichier', { empreinte }, signature) };
}
