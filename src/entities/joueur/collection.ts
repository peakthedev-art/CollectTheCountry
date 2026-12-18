import type { OuvertureSignee } from './store';

export type CarteObtenue = {
  /** Identifiant unique de l'exemplaire : ouverture + position dans le pack. */
  cle: string;
  paysId: string;
  date: string;
  /** Vrai si un exemplaire plus ancien du même pays existe déjà. */
  doublon: boolean;
};

/** Toutes les cartes des ouvertures, de la plus ancienne à la plus récente, doublons marqués. */
export function cartesObtenues(ouvertures: readonly OuvertureSignee[]): CarteObtenue[] {
  const vus = new Set<string>();
  const triees = [...ouvertures].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const cartes: CarteObtenue[] = [];
  for (const o of triees) {
    o.cartes.forEach((paysId, i) => {
      cartes.push({ cle: `${o.id}-${i}`, paysId, date: o.date, doublon: vus.has(paysId) });
      vus.add(paysId);
    });
  }
  return cartes;
}

/** Pays présents dans l'album (au moins un exemplaire). */
export function paysPossedes(ouvertures: readonly OuvertureSignee[]): Set<string> {
  return new Set(ouvertures.flatMap((o) => o.cartes));
}
