/**
 * Événements signés que le serveur relit : domaine de signature et message de refus de chaque type
 * (leur forme est partagée avec le site), et lecture de l'historique renvoyé par le navigateur.
 */
import { etoilesValides, niveauValide } from '../../src/entities/marche/campagne.js';
import { palierRoute } from '../../src/entities/marche/route.js';
import { queteParId } from '../../src/entities/marche/quetes.js';
import { categorieParId, palierValide } from '../../src/entities/marche/succes.js';
import { ETOILES_OBJET_MAX } from '../../src/entities/pays/objets.js';
import { carteAEtoiles } from '../../src/entities/pays/talents.js';
import * as F from '../../src/shared/evenements.js';
import { lireListe, type Json, type Refus, type Sorte } from './commun.js';

export const RECYCLAGE: Sorte<F.Recyclage> = {
  type: 'recyclage',
  forme: F.RECYCLAGE,
  invalides: 'Recyclages invalides.',
};
export const ACHAT: Sorte<F.Achat> = { type: 'achat', forme: F.ACHAT, invalides: 'Achats invalides.' };
export const RECOMPENSE: Sorte<F.Recompense> = {
  type: 'recompense',
  forme: F.RECOMPENSE,
  invalides: 'Récompenses invalides.',
};
export const VICTOIRE: Sorte<F.Victoire> = {
  type: 'victoire',
  forme: F.VICTOIRE,
  invalides: 'Victoires invalides.',
};
export const DEFAITE: Sorte<F.Defaite> = {
  type: 'defaite',
  forme: F.DEFAITE,
  invalides: 'Défaites invalides.',
};
export const NIVEAU: Sorte<F.Niveau> = {
  type: 'niveau',
  forme: { ...F.NIVEAU, niveau: niveauValide, etoiles: F.optionnel(etoilesValides) },
  invalides: 'Niveaux invalides.',
};
export const SUCCES: Sorte<F.Succes> = {
  type: 'succes',
  forme: { ...F.SUCCES, succes: (v) => typeof v === 'string' && categorieParId(v) !== undefined, palier: palierValide },
  invalides: 'Succès invalides.',
};
export const ROUTE: Sorte<F.PalierObtenu> = {
  type: 'route',
  forme: { ...F.ROUTE, seuil: (v) => palierRoute(v) !== undefined },
  invalides: 'Paliers de trophées invalides.',
};
export const AMELIORATION: Sorte<F.Amelioration> = {
  type: 'amelioration',
  forme: {
    ...F.AMELIORATION,
    objet: (v) => typeof v === 'string' && carteAEtoiles(v),
    etoiles: (v) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= ETOILES_OBJET_MAX,
  },
  invalides: 'Améliorations invalides.',
};
export const QUETE: Sorte<F.QueteFinie> = {
  type: 'quete',
  forme: { ...F.QUETE, quete: (v) => typeof v === 'string' && queteParId(v) !== undefined },
  invalides: 'Quêtes invalides.',
};
export const JETON_PARTIE: Sorte<F.JetonPartie> = {
  type: 'partie',
  forme: F.JETON_PARTIE,
  invalides: 'Partie inconnue.',
};
export const JETON_NIVEAU: Sorte<F.JetonNiveau> = {
  type: 'niveau-partie',
  forme: { ...F.JETON_NIVEAU, niveau: niveauValide },
  invalides: 'Partie inconnue.',
};

/** Lit tout l'historique envoyé (chaque liste absente est vide), dans l'ordre chronologique. */
export function lireHistorique(corps: Json): { ok: true; historique: F.Historique } | Refus {
  const recyclages = lireListe(RECYCLAGE, corps.recyclages);
  if (!recyclages.ok) return recyclages;
  const achats = lireListe(ACHAT, corps.achats);
  if (!achats.ok) return achats;
  const recompenses = lireListe(RECOMPENSE, corps.recompenses);
  if (!recompenses.ok) return recompenses;
  const victoires = lireListe(VICTOIRE, corps.victoires);
  if (!victoires.ok) return victoires;
  const defaites = lireListe(DEFAITE, corps.defaites);
  if (!defaites.ok) return defaites;
  const niveaux = lireListe(NIVEAU, corps.niveaux);
  if (!niveaux.ok) return niveaux;
  const succes = lireListe(SUCCES, corps.succes);
  if (!succes.ok) return succes;
  const route = lireListe(ROUTE, corps.route);
  if (!route.ok) return route;
  const ameliorations = lireListe(AMELIORATION, corps.ameliorations);
  if (!ameliorations.ok) return ameliorations;
  const quetes = lireListe(QUETE, corps.quetes);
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
