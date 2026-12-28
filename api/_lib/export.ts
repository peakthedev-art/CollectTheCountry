/**
 * Export et vérification des fichiers. L'export signe les données telles quelles, même modifiées ou incohérentes ;
 * seul l'import refuse un fichier changé depuis sa signature.
 */
import { signer, verifier } from './hmac.js';
import { lirePreferences } from '../../src/shared/preferences.js';
import { refus, type Contexte, type Json, type Reponse } from './commun.js';
import { lireHistorique } from './evenements.js';
import { lireOuvertures } from './ouverture.js';
import { lirePartieEnCours } from '../../src/shared/evenements.js';
import { PRENOM_MAX } from '../../src/shared/format.js';
import { etatValide, recopierEtat } from '../../src/shared/packs.js';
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

  const preferences = lirePreferences(corps.preferences);
  if (!preferences) return refus(400, 'forme', 'Préférences invalides : rechargez la page.');

  // Absente : aucune partie, ou onglet d'avant la 1.5.0.
  const partieEnCours = lirePartieEnCours(corps.partieEnCours);
  if (corps.partieEnCours !== undefined && corps.partieEnCours !== null && !partieEnCours) {
    return refus(400, 'forme', 'Partie en cours invalide : rechargez la page.');
  }

  const lues = lireOuvertures(corps);
  if (!lues.ok) return lues;
  const ouvertures = lues.liste;

  const lu = lireHistorique(corps);
  if (!lu.ok) return lu;
  const h = lu.historique;

  const contenu: ContenuFichier = {
    application: APPLICATION,
    version: VERSION_FICHIER,
    exporteLe: new Date(maintenant).toISOString(),
    profil: { prenom: profil.prenom, theme: profil.theme },
    packs: { ...etat, sig: sigPacks },
    ouvertures,
    preferences,
    partieEnCours,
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
