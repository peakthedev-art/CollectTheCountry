/** Cartes prêtes à gagner une étoile : assez de doublons et de pièces, comme sur leur page (AmeliorationCarte). */
import { useMemo } from 'react';
import { CARTES_OBJET, coutEtoile } from '@/entities/pays';
import { CARTES_A_TALENT } from '@/entities/pays/talents';
import { possessions, soldePieces } from './collection';
import { etoilesDe, etoilesObjets } from './etoiles';
import type { DonneesJoueur } from './store';
import { useJoueur } from './useJoueur';

const IDS: readonly string[] = [...CARTES_OBJET.map((o) => o.id), ...CARTES_A_TALENT];

function cartesAmeliorables(d: DonneesJoueur): Set<string> {
  const infos = possessions(d.ouvertures, d.recyclages, d.ameliorations);
  const etoiles = etoilesObjets(d.ameliorations);
  const solde = soldePieces(d);
  return new Set(
    IDS.filter((id) => {
      const cout = coutEtoile(id, etoilesDe(etoiles, id));
      return cout !== undefined && solde >= cout.pieces && (infos.get(id)?.exemplaires ?? 0) - 1 >= cout.doublons;
    }),
  );
}

/** Identifiants des objets et des Ultimes que le joueur peut améliorer maintenant. */
export function useAmeliorables(): Set<string> {
  const joueur = useJoueur();
  return useMemo(() => cartesAmeliorables(joueur), [joueur]);
}
