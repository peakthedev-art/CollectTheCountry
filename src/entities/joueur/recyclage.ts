/** Recyclage de doublons : demandes au serveur, découpées et prouvées à partir de la collection. */
import { RECYCLAGES_PAR_DEMANDE } from '@/shared/evenements';
import type { Exemplaire } from './api';
import { cartesObtenues, type CarteObtenue } from './collection';
import { carteAEtoiles } from '@/entities/pays/talents';
import { obtenirDonnees } from './store';

/**
 * Demandes de recyclage : chaque doublon avec sa preuve, le premier exemplaire de sa carte
 * (jamais un doublon, il reste dans la collection). Découpées pour le serveur.
 */
export function lotsDeRecyclage(
  cartes: readonly Pick<CarteObtenue, 'ouverture' | 'index' | 'paysId' | 'doublon'>[],
): { carte: Exemplaire; preuve: Exemplaire }[][] {
  const { ouvertures, recyclages, ameliorations } = obtenirDonnees();
  const parId = new Map(ouvertures.map((o) => [o.id, o]));
  const premiers = new Map(
    cartesObtenues(ouvertures, recyclages, ameliorations)
      .filter((c) => c.exemplaire === 1)
      .map((c) => [c.paysId, c]),
  );
  const lot = cartes.flatMap((c) => {
    const ouverture = parId.get(c.ouverture);
    const premier = premiers.get(c.paysId);
    const ouverturePreuve = premier && parId.get(premier.ouverture);
    if (!c.doublon || !ouverture || !premier || !ouverturePreuve) return [];
    return [{ carte: { ouverture, index: c.index }, preuve: { ouverture: ouverturePreuve, index: premier.index } }];
  });
  const lots = [];
  for (let i = 0; i < lot.length; i += RECYCLAGES_PAR_DEMANDE) lots.push(lot.slice(i, i + RECYCLAGES_PAR_DEMANDE));
  return lots;
}

/** Un doublon d'objet ou d'Ultime sert à gagner des étoiles : il ne se recycle qu'un par un, jamais en groupe. */
export const recyclableEnGroupe = (c: Pick<CarteObtenue, 'paysId' | 'doublon'>): boolean => c.doublon && !carteAEtoiles(c.paysId);

/** Doublons encore présents d'une ouverture de pack, à recycler d'un coup (donc sans les objets ni les Ultimes). */
export function doublonsDe(ouverture: string): CarteObtenue[] {
  const { ouvertures, recyclages, ameliorations } = obtenirDonnees();
  return cartesObtenues(ouvertures, recyclages, ameliorations).filter((c) => c.ouverture === ouverture && recyclableEnGroupe(c));
}
