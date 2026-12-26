import { cleCarte, parDate, type AchatSigne, type AmeliorationSignee, type Historique, type OuvertureSignee, type RecyclageSigne } from '@/shared/evenements';
import { PUZZLES, puzzleTermine } from '@/entities/pays/puzzles';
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
 * Cartes possédées : toutes celles des ouvertures, moins les doublons recyclés ou sacrifiés pour une étoile,
 * de la plus ancienne à la plus récente, doublons marqués.
 */
export function cartesObtenues(
  ouvertures: readonly OuvertureSignee[],
  recyclages: readonly RecyclageSigne[] = [],
  ameliorations: readonly AmeliorationSignee[] = [],
): CarteObtenue[] {
  const parties = new Set([...recyclages.map((r) => cleCarte(r.ouverture, r.index)), ...ameliorations.flatMap((a) => a.cartes)]);
  const compte = new Map<string, number>();
  const triees = [...ouvertures].sort(parDate);
  const cartes: CarteObtenue[] = [];
  for (const o of triees) {
    o.cartes.forEach((paysId, index) => {
      const cle = cleCarte(o.id, index);
      if (parties.has(cle)) return;
      const exemplaire = (compte.get(paysId) ?? 0) + 1;
      compte.set(paysId, exemplaire);
      cartes.push({ cle, ouverture: o.id, index, paysId, date: o.date, exemplaire, total: 0, doublon: exemplaire > 1 });
    });
  }
  for (const c of cartes) c.total = compte.get(c.paysId) ?? 1;
  return cartes;
}

/** Tout ce que possède le joueur : pays, continents, objets, pièces de puzzle et cartes spéciales. */
export function paysPossedes(ouvertures: readonly OuvertureSignee[]): Set<string> {
  const possedes = new Set(ouvertures.flatMap((o) => o.cartes));
  // La carte d'un puzzle terminé se déduit de ses pièces, toutes signées.
  for (const p of PUZZLES) if (puzzleTermine(p, possedes)) possedes.add(p.carte);
  return possedes;
}

/** Pièces du joueur, calculées comme le serveur les calcule. */
export const soldePieces = (historique: Historique): number => solde(historique);

/** Décorations de pack, skins de cartes et fonds du site possédés : celui par défaut et ceux achetés. */
export function skinsPossedes(achats: readonly AchatSigne[], skinDefaut: string): Set<string> {
  return new Set([skinDefaut, ...achats.filter((a) => a.ouverture === null).map((a) => a.article)]);
}

export type InfoPossession = { premiereDate: string; exemplaires: number };

/** Par pays possédé : date du premier exemplaire et nombre d'exemplaires restants. */
export function possessions(
  ouvertures: readonly OuvertureSignee[],
  recyclages: readonly RecyclageSigne[] = [],
  ameliorations: readonly AmeliorationSignee[] = [],
): Map<string, InfoPossession> {
  const infos = new Map<string, InfoPossession>();
  for (const c of cartesObtenues(ouvertures, recyclages, ameliorations)) {
    const info = infos.get(c.paysId);
    if (info) info.exemplaires += 1;
    else infos.set(c.paysId, { premiereDate: c.date, exemplaires: 1 });
  }
  return infos;
}
