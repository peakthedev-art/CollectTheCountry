import { estCarteContinent } from '../pays/cartesContinent';
import { estCarteObjet } from '../pays/objets';
import { cleCarte, parDate, type AchatSigne, type Historique, type OuvertureSignee, type RecyclageSigne } from '@/shared/evenements';
import { solde } from '@/shared/solde';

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
  const triees = [...ouvertures].sort(parDate);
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

/** Cartes présentes dans l'album (au moins un exemplaire) : pays, continents et objets. */
export function paysPossedes(ouvertures: readonly OuvertureSignee[]): Set<string> {
  return new Set(ouvertures.flatMap((o) => o.cartes));
}

/** Nombre de pays différents possédés (sans les cartes continent ni les objets). */
export function nombrePaysPossedes(possedes: ReadonlySet<string>): number {
  let n = 0;
  for (const id of possedes) if (!estCarteContinent(id) && !estCarteObjet(id)) n++;
  return n;
}

/** Pièces du joueur, calculées comme le serveur les calcule. */
export const soldePieces = (historique: Historique): number => solde(historique);

/** Décorations de pack et fonds du site possédés : celui par défaut et ceux achetés. */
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
