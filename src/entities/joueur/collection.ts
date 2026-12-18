import { estCarteContinent } from '../pays/cartesContinent';
import type { AchatSigne, OuvertureSignee, RecompenseSignee, RecyclageSigne, VictoireSignee,
  NiveauSigne } from './store';

export type CarteObtenue = {
  /** Identifiant unique de l'exemplaire : ouverture + position dans le pack. */
  cle: string;
  ouverture: string;
  index: number;
  paysId: string;
  date: string;
  /** Rang de l'exemplaire pour ce pays parmi ceux qui restent (1 = celui de l'album). */
  exemplaire: number;
  /** Nombre d'exemplaires restants de ce pays. */
  total: number;
  /** Vrai si un exemplaire plus ancien du même pays existe déjà. */
  doublon: boolean;
};

const cleCarte = (ouverture: string, index: number) => `${ouverture}-${index}`;

/**
 * Cartes possédées : toutes celles des ouvertures, moins les doublons recyclés,
 * de la plus ancienne à la plus récente, doublons marqués.
 */
export function cartesObtenues(
  ouvertures: readonly OuvertureSignee[],
  recyclages: readonly RecyclageSigne[] = [],
): CarteObtenue[] {
  const recyclees = new Set(recyclages.map((r) => cleCarte(r.ouverture, r.index)));
  const compte = new Map<string, number>();
  const triees = [...ouvertures].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const cartes: CarteObtenue[] = [];
  for (const o of triees) {
    o.cartes.forEach((paysId, index) => {
      const cle = cleCarte(o.id, index);
      if (recyclees.has(cle)) return;
      const exemplaire = (compte.get(paysId) ?? 0) + 1;
      compte.set(paysId, exemplaire);
      cartes.push({ cle, ouverture: o.id, index, paysId, date: o.date, exemplaire, total: 0, doublon: exemplaire > 1 });
    });
  }
  for (const c of cartes) c.total = compte.get(c.paysId) ?? 1;
  return cartes;
}

/** Cartes présentes dans l'album (au moins un exemplaire) : pays et continents. */
export function paysPossedes(ouvertures: readonly OuvertureSignee[]): Set<string> {
  return new Set(ouvertures.flatMap((o) => o.cartes));
}

/** Nombre de pays différents possédés (sans les cartes continent). */
export function nombrePaysPossedes(possedes: ReadonlySet<string>): number {
  let n = 0;
  for (const id of possedes) if (!estCarteContinent(id)) n++;
  return n;
}

/** Solde : pièces des recyclages, des récompenses et des victoires signés, moins le prix des achats. */
export function soldePieces(
  recyclages: readonly RecyclageSigne[],
  achats: readonly AchatSigne[] = [],
  recompenses: readonly RecompenseSignee[] = [],
  victoires: readonly VictoireSignee[] = [],
  niveaux: readonly NiveauSigne[] = [],
): number {
  return (
    niveaux.reduce((total, n) => total + n.pieces, 0) +
    recyclages.reduce((total, r) => total + r.pieces, 0) +
    recompenses.reduce((total, r) => total + r.pieces, 0) +
    victoires.reduce((total, v) => total + v.pieces, 0) -
    achats.reduce((total, a) => total + a.prix, 0)
  );
}

/** Skins possédés : le skin par défaut et ceux achetés. */
export function skinsPossedes(achats: readonly AchatSigne[], skinDefaut: string): Set<string> {
  return new Set([skinDefaut, ...achats.filter((a) => a.ouverture === null).map((a) => a.article)]);
}

export type InfoPossession = { premiereDate: string; exemplaires: number };

/** Par pays possédé : date du premier exemplaire et nombre d'exemplaires restants. */
export function possessions(
  ouvertures: readonly OuvertureSignee[],
  recyclages: readonly RecyclageSigne[] = [],
): Map<string, InfoPossession> {
  const infos = new Map<string, InfoPossession>();
  for (const c of cartesObtenues(ouvertures, recyclages)) {
    const info = infos.get(c.paysId);
    if (info) info.exemplaires += 1;
    else infos.set(c.paysId, { premiereDate: c.date, exemplaires: 1 });
  }
  return infos;
}
