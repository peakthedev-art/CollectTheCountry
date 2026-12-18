import type { OuvertureSignee } from './store';

export type CarteObtenue = {
  /** Identifiant unique de l'exemplaire : ouverture + position dans le pack. */
  cle: string;
  paysId: string;
  date: string;
  /** Rang de l'exemplaire pour ce pays (1 = celui de l'album). */
  exemplaire: number;
  /** Nombre total d'exemplaires de ce pays. */
  total: number;
  /** Vrai si un exemplaire plus ancien du même pays existe déjà. */
  doublon: boolean;
};

/** Toutes les cartes des ouvertures, de la plus ancienne à la plus récente, doublons marqués. */
export function cartesObtenues(ouvertures: readonly OuvertureSignee[]): CarteObtenue[] {
  const compte = new Map<string, number>();
  const triees = [...ouvertures].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const cartes: CarteObtenue[] = [];
  for (const o of triees) {
    o.cartes.forEach((paysId, i) => {
      const exemplaire = (compte.get(paysId) ?? 0) + 1;
      compte.set(paysId, exemplaire);
      cartes.push({ cle: `${o.id}-${i}`, paysId, date: o.date, exemplaire, total: 0, doublon: exemplaire > 1 });
    });
  }
  for (const c of cartes) c.total = compte.get(c.paysId) ?? 1;
  return cartes;
}

/** Pays présents dans l'album (au moins un exemplaire). */
export function paysPossedes(ouvertures: readonly OuvertureSignee[]): Set<string> {
  return new Set(ouvertures.flatMap((o) => o.cartes));
}

export type InfoPossession = { premiereDate: string; exemplaires: number };

/** Par pays possédé : date du premier exemplaire et nombre d'exemplaires. */
export function possessions(ouvertures: readonly OuvertureSignee[]): Map<string, InfoPossession> {
  const infos = new Map<string, InfoPossession>();
  for (const c of cartesObtenues(ouvertures)) {
    const info = infos.get(c.paysId);
    if (info) info.exemplaires += 1;
    else infos.set(c.paysId, { premiereDate: c.date, exemplaires: 1 });
  }
  return infos;
}
