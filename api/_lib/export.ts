/** Export et vérification des fichiers : le serveur rejoue tout l'historique avant de signer. */
import { signer, verifier } from './hmac.js';
import { carteConnue, verifierRecyclages } from './recyclage.js';
import { soldeJamaisNegatif, verifierAchats } from './marche.js';
import { verifierRecompenses } from './recompense.js';
import { verifierDefaites, verifierVictoires } from './victoire.js';
import { verifierNiveaux } from './campagne.js';
import { CARTES_MAX } from '../../src/entities/marche/catalogue.js';
import { CARTES_PAR_PACK, calculerReserve, etatValide, rejouerHistorique } from '../../src/shared/packs.js';
import {
  APPLICATION,
  VERSION_FICHIER,
  ecrireFichier,
  empreinteFichier,
  type ContenuFichier,
} from '../../src/shared/signature/fichier.js';


const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
export const OUVERTURES_MAX = 25_000; // ~3,7 Mo, tient dans une requête Vercel

export type ResultatExport = { ok: true; fichier: string } | { ok: false; statut: number; code: string; message: string };

const refus = (code: string, message: string, statut = 422): ResultatExport => ({ ok: false, statut, code, message });

export async function exporter(cle: string, donnees: unknown, maintenant: number): Promise<ResultatExport> {
  if (typeof donnees !== 'object' || donnees === null) return refus('forme', 'Données manquantes.', 400);
  const d = donnees as Record<string, unknown>;
  const profil = d.profil as Record<string, unknown> | null;
  if (
    typeof profil !== 'object' ||
    profil === null ||
    typeof profil.prenom !== 'string' ||
    profil.prenom.length > 40 ||
    (profil.theme !== 'sombre' && profil.theme !== 'clair')
  ) {
    return refus('forme', 'Profil invalide.', 400);
  }

  const packs = d.packs as Record<string, unknown> | null;
  const etat = packs && { reserve: packs.reserve, depuis: packs.depuis };
  if (!etat || !etatValide(etat) || typeof packs?.sig !== 'string') return refus('forme', 'État des packs invalide.', 400);
  if (!(await verifier(cle, 'packs', etat, packs.sig))) return refus('signature', 'État des packs modifié.');

  if (!Array.isArray(d.ouvertures) || d.ouvertures.length > OUVERTURES_MAX) return refus('forme', 'Historique invalide.', 400);
  const ouvertures: ContenuFichier['ouvertures'] = [];
  const ids = new Set<string>();
  for (const brute of d.ouvertures as unknown[]) {
    const o = brute as Record<string, unknown> | null;
    if (
      typeof o !== 'object' ||
      o === null ||
      typeof o.id !== 'string' ||
      !/^[0-9a-f]{12}$/.test(o.id) ||
      typeof o.date !== 'string' ||
      !ISO.test(o.date) ||
      typeof o.sig !== 'string' ||
      !Array.isArray(o.cartes) ||
      o.cartes.length < 1 ||
      o.cartes.length > CARTES_MAX ||
      !o.cartes.every((c) => typeof c === 'string' && carteConnue(c))
    ) {
      return refus('forme', 'Historique invalide.', 400);
    }
    if (ids.has(o.id)) return refus('historique', 'Une ouverture apparaît deux fois.');
    ids.add(o.id);
    const ouverture = { id: o.id, date: o.date, cartes: o.cartes as string[] };
    if (!(await verifier(cle, 'ouverture', ouverture, o.sig))) return refus('signature', 'Une ouverture a été modifiée.');
    ouvertures.push({ ...ouverture, sig: o.sig });
  }

  // Packs achetés au Marché : reliés à leur achat signé, hors du rythme des packs gratuits.
  const achats = await verifierAchats(cle, d.achats, ouvertures);
  if (!achats.ok) return refus('achat', achats.message);
  const recompenses = await verifierRecompenses(cle, d.recompenses, ouvertures);
  if (!recompenses.ok) return refus('recompense', recompenses.message);
  for (const id of recompenses.gagnees) {
    if (achats.achetees.has(id)) return refus('historique', 'Un pack est à la fois acheté et gagné.');
  }
  const victoires = await verifierVictoires(cle, d.victoires, ouvertures);
  if (!victoires.ok) return refus('victoire', victoires.message);
  for (const id of victoires.gagnees) {
    if (achats.achetees.has(id) || recompenses.gagnees.has(id)) {
      return refus('historique', 'Un pack de victoire est aussi acheté ou gagné.');
    }
  }
  const niveaux = await verifierNiveaux(cle, d.niveaux, ouvertures);
  if (!niveaux.ok) return refus('niveau', niveaux.message);
  for (const id of niveaux.gagnees) {
    if (achats.achetees.has(id) || recompenses.gagnees.has(id) || victoires.gagnees.has(id)) {
      return refus('historique', 'Un pack de niveau est aussi acheté ou gagné.');
    }
  }
  const defaites = await verifierDefaites(cle, d.defaites, new Set(victoires.victoires.map((v) => v.partie)));
  if (!defaites.ok) return refus('defaite', defaites.message);
  const gratuites = ouvertures.filter(
    (o) =>
      !achats.achetees.has(o.id) &&
      !recompenses.gagnees.has(o.id) &&
      !victoires.gagnees.has(o.id) &&
      !niveaux.gagnees.has(o.id),
  );
  if (gratuites.some((o) => o.cartes.length !== CARTES_PAR_PACK)) return refus('historique', 'Un pack gratuit n’a pas 3 cartes.');

  // Rythme : jamais plus de 5 packs d'avance + 1 pack par 10 minutes.
  const final = rejouerHistorique(gratuites.map((o) => o.date));
  if (final === null) return refus('rythme', 'L’historique dépasse le rythme des packs.');
  // La réserve gardée ne peut pas être plus généreuse que celle de l'historique rejoué.
  if (final !== 'vide' && calculerReserve(etat, maintenant).reserve > calculerReserve(final, maintenant).reserve) {
    return refus('rythme', 'La réserve de packs ne correspond pas à l’historique.');
  }

  const recyclages = await verifierRecyclages(cle, d.recyclages, ouvertures);
  if (!recyclages.ok) return refus('recyclage', recyclages.message);
  if (!soldeJamaisNegatif(
      recyclages.recyclages,
      achats.achats,
      recompenses.recompenses,
      victoires.victoires,
      niveaux.niveaux,
    )) {
    return refus('achat', 'Des achats dépassent les pièces gagnées.');
  }

  ouvertures.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const contenu: ContenuFichier = {
    application: APPLICATION,
    version: VERSION_FICHIER,
    exporteLe: new Date(maintenant).toISOString(),
    profil: { prenom: profil.prenom, theme: profil.theme },
    packs: { reserve: etat.reserve, depuis: etat.depuis, sig: packs.sig },
    ouvertures,
    recyclages: recyclages.recyclages,
    achats: achats.achats,
    recompenses: recompenses.recompenses,
    victoires: victoires.victoires,
    defaites: defaites.defaites,
    niveaux: niveaux.niveaux,
  };
  const signature = await signer(cle, 'fichier', { empreinte: await empreinteFichier(contenu) });
  return { ok: true, fichier: ecrireFichier(contenu, signature) };
}

/** Vérifie un fichier à partir de sa seule empreinte : le navigateur n'envoie pas son contenu. */
export async function verifierFichier(cle: string, empreinte: unknown, signature: unknown): Promise<boolean | null> {
  if (typeof empreinte !== 'string' || !/^[0-9a-f]{64}$/.test(empreinte) || typeof signature !== 'string') return null;
  return verifier(cle, 'fichier', { empreinte }, signature);
}
