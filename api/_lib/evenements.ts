/**
 * Événements signés que le serveur relit : domaine de signature et messages de refus de chaque type
 * (leur forme est partagée avec le site), et lecture de l'historique renvoyé par le navigateur.
 */
import { etoilesValides, niveauValide } from '../../src/entities/marche/campagne.js';
import { palierRoute } from '../../src/entities/marche/route.js';
import { queteParId } from '../../src/entities/marche/quetes.js';
import { categorieParId, palierValide } from '../../src/entities/marche/succes.js';
import { AMELIORATIONS, estCarteObjet } from '../../src/entities/pays/objets.js';
import * as F from '../../src/shared/evenements.js';
import { lireListe, type Json, type Refus, type Sorte } from './commun.js';

export const RECYCLAGE: Sorte<F.Recyclage> = {
  type: 'recyclage',
  forme: F.RECYCLAGE,
  invalides: 'Recyclages invalides.',
  modifie: 'Un recyclage a été modifié.',
};
export const ACHAT: Sorte<F.Achat> = { type: 'achat', forme: F.ACHAT, invalides: 'Achats invalides.', modifie: 'Un achat a été modifié.' };
export const RECOMPENSE: Sorte<F.Recompense> = {
  type: 'recompense',
  forme: F.RECOMPENSE,
  invalides: 'Récompenses invalides.',
  modifie: 'Une récompense a été modifiée.',
};
export const VICTOIRE: Sorte<F.Victoire> = {
  type: 'victoire',
  forme: F.VICTOIRE,
  invalides: 'Victoires invalides.',
  modifie: 'Une victoire a été modifiée.',
};
export const DEFAITE: Sorte<F.Defaite> = {
  type: 'defaite',
  forme: F.DEFAITE,
  invalides: 'Défaites invalides.',
  modifie: 'Une défaite a été modifiée.',
};
export const NIVEAU: Sorte<F.Niveau> = {
  type: 'niveau',
  forme: { ...F.NIVEAU, niveau: niveauValide, etoiles: F.optionnel(etoilesValides) },
  invalides: 'Niveaux invalides.',
  modifie: 'Un niveau a été modifié.',
};
export const SUCCES: Sorte<F.Succes> = {
  type: 'succes',
  forme: { ...F.SUCCES, succes: (v) => typeof v === 'string' && categorieParId(v) !== undefined, palier: palierValide },
  invalides: 'Succès invalides.',
  modifie: 'Un succès a été modifié.',
};
export const ROUTE: Sorte<F.PalierObtenu> = {
  type: 'route',
  forme: { ...F.ROUTE, seuil: (v) => palierRoute(v) !== undefined },
  invalides: 'Paliers de trophées invalides.',
  modifie: 'Un palier de trophées a été modifié.',
};
export const AMELIORATION: Sorte<F.Amelioration> = {
  type: 'amelioration',
  forme: {
    ...F.AMELIORATION,
    objet: (v) => typeof v === 'string' && estCarteObjet(v),
    etoiles: (v) => Number.isInteger(v) && AMELIORATIONS[(v as number) - 1] !== undefined,
  },
  invalides: 'Améliorations invalides.',
  modifie: 'Une amélioration a été modifiée.',
};
export const QUETE: Sorte<F.QueteFinie> = {
  type: 'quete',
  forme: { ...F.QUETE, quete: (v) => typeof v === 'string' && queteParId(v) !== undefined },
  invalides: 'Quêtes invalides.',
  modifie: 'Une quête a été modifiée.',
};
export const JETON_PARTIE: Sorte<F.JetonPartie> = {
  type: 'partie',
  forme: F.JETON_PARTIE,
  invalides: 'Partie inconnue.',
  modifie: 'Partie inconnue.',
};
export const JETON_NIVEAU: Sorte<F.JetonNiveau> = {
  type: 'niveau-partie',
  forme: { ...F.JETON_NIVEAU, niveau: niveauValide },
  invalides: 'Partie inconnue.',
  modifie: 'Partie inconnue.',
};

/** Lit et authentifie tout l'historique envoyé (chaque liste absente est vide), dans l'ordre chronologique. */
export async function lireHistorique(cle: string, corps: Json): Promise<{ ok: true; historique: F.Historique } | Refus> {
  const recyclages = await lireListe(cle, RECYCLAGE, corps.recyclages);
  if (!recyclages.ok) return recyclages;
  const achats = await lireListe(cle, ACHAT, corps.achats);
  if (!achats.ok) return achats;
  const recompenses = await lireListe(cle, RECOMPENSE, corps.recompenses);
  if (!recompenses.ok) return recompenses;
  const victoires = await lireListe(cle, VICTOIRE, corps.victoires);
  if (!victoires.ok) return victoires;
  const defaites = await lireListe(cle, DEFAITE, corps.defaites);
  if (!defaites.ok) return defaites;
  const niveaux = await lireListe(cle, NIVEAU, corps.niveaux);
  if (!niveaux.ok) return niveaux;
  const succes = await lireListe(cle, SUCCES, corps.succes);
  if (!succes.ok) return succes;
  const route = await lireListe(cle, ROUTE, corps.route);
  if (!route.ok) return route;
  const ameliorations = await lireListe(cle, AMELIORATION, corps.ameliorations);
  if (!ameliorations.ok) return ameliorations;
  const quetes = await lireListe(cle, QUETE, corps.quetes);
  if (!quetes.ok) return quetes;
  return {
    ok: true,
    historique: {
      recyclages: recyclages.liste,
      achats: achats.liste,
      recompenses: recompenses.liste,
      victoires: victoires.liste,
      defaites: defaites.liste,
      niveaux: niveaux.liste,
      succes: succes.liste,
      route: route.liste,
      ameliorations: ameliorations.liste,
      quetes: quetes.liste,
    },
  };
}
