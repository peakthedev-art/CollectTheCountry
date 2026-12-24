/** Export et vérification des fichiers : le serveur rejoue tout l'historique avant de signer. */
import { signer, verifier } from './hmac.js';
import { lirePreferences } from '../../src/shared/preferences.js';
import { DEBUT_CONTROLE_RYTHME, incoherent, refus, type Contexte, type Json, type Reponse } from './commun.js';
import { lireHistorique } from './evenements.js';
import { lireOuvertures } from './ouverture.js';
import { controlerRecyclages } from './recyclage.js';
import { controlerAchats } from './marche.js';
import { controlerRecompenses } from './recompense.js';
import { controlerParties } from './victoire.js';
import { controlerNiveaux } from './campagne.js';
import { controlerRoute } from './route.js';
import { controlerAmeliorations } from './amelioration.js';
import { controlerQuetes } from './quetes.js';
import { controlerSecrete } from './secrete.js';
import { controlerSucces } from './succes.js';
import { solde } from '../../src/shared/solde.js';
import { PRENOM_MAX } from '../../src/shared/format.js';
import { CARTES_PAR_PACK, calculerReserve, etatValide, recopierEtat, rejouerHistorique } from '../../src/shared/packs.js';
import { APPLICATION, VERSION_FICHIER, ecrireFichier, empreinteFichier, type ContenuFichier } from '../../src/shared/signature/fichier.js';

export async function exporter({ cle, corps, maintenant }: Contexte): Promise<Reponse> {
  const profil = corps.profil as Json | null;
  if (
    typeof profil !== 'object' ||
    profil === null ||
    typeof profil.prenom !== 'string' ||
    profil.prenom.length > PRENOM_MAX ||
    (profil.theme !== 'sombre' && profil.theme !== 'clair')
  ) {
    return refus(400, 'forme', 'Profil invalide.');
  }

  const packs = corps.packs as Json | null;
  const sigPacks = packs?.sig;
  if (!packs || !etatValide(packs) || typeof sigPacks !== 'string') return refus(400, 'forme', 'État des packs invalide.');
  const etat = recopierEtat(packs);
  if (!(await verifier(cle, 'packs', etat, sigPacks))) return refus(403, 'signature', 'État des packs modifié.');

  const preferences = lirePreferences(corps.preferences);
  if (!preferences) return refus(400, 'forme', 'Préférences invalides : rechargez la page.');

  const lues = await lireOuvertures(cle, corps);
  if (!lues.ok) return lues;
  const ouvertures = lues.liste;
  const parId = new Map(ouvertures.map((o) => [o.id, o]));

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
    controlerRoute(h, parId, reliees) ??
    controlerSucces(ouvertures, h, parId, reliees) ??
    controlerSecrete(ouvertures, h, reliees) ??
    controlerQuetes(ouvertures, h, parId, reliees) ??
    controlerAmeliorations(h.ameliorations, parId) ??
    controlerRecyclages(h.recyclages, ouvertures, h.ameliorations);
  if (probleme) return probleme;
  // Le solde final seulement : chaque achat a déjà été accepté, et un gain récupéré de nouveau porte une date plus récente.
  if (solde(h) < 0) return incoherent('Des achats dépassent les pièces gagnées.');

  const gratuites = ouvertures.filter((o) => !reliees.has(o.id));
  if (gratuites.some((o) => o.cartes.length !== CARTES_PAR_PACK)) return incoherent('Un pack gratuit n’a pas 3 cartes.');
  // Rythme : jamais plus de 5 packs d'avance + 1 pack par 10 minutes.
  const final = rejouerHistorique(gratuites.map((o) => o.date).filter((d) => d >= DEBUT_CONTROLE_RYTHME));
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
    packs: { ...etat, sig: sigPacks },
    ouvertures,
    preferences,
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
