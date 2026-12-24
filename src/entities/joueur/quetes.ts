/** Quêtes du jour du joueur : avancée recomptée comme le serveur la compte, et récompenses qui attendent. */
import { useEffect, useMemo, useState } from 'react';
import { paysParId, rareteDe } from '../pays';
import { mesurerQuetes, queteAtteinte, quetesDuJour, type InfosPays, type Quete } from '../marche/quetes';
import { jourDe } from '../marche/recompenses';
import { maintenantServeur } from './horloge';
import type { DonneesJoueur } from './store';
import { useJoueur } from './useJoueur';

const infosDe = (id: string): InfosPays | undefined => {
  const p = paysParId(id);
  return p && { continent: p.continent, rarete: rareteDe(p.pouvoir, p.defense) };
};

/** `prete` : finie, récompense à récupérer. */
export type EtatQuete = { quete: Quete; valeur: number; etat: 'en-cours' | 'prete' | 'recuperee' };

function etatQuetes(d: DonneesJoueur, jour: string): EtatQuete[] {
  const mesures = mesurerQuetes(jour, d.ouvertures, d, infosDe);
  return quetesDuJour(jour).map((quete) => {
    const recuperee = d.quetes.some((q) => q.jour === jour && q.quete === quete.id);
    const finie = recuperee || queteAtteinte(quete, mesures);
    return {
      quete,
      // Finie, elle le reste à l'affichage, même si une correction change ensuite les comptes.
      valeur: finie ? quete.seuil : mesures[quete.mesure],
      etat: recuperee ? 'recuperee' : finie ? 'prete' : 'en-cours',
    };
  });
}

/** Jour de Paris en cours, mis à jour quand minuit passe. */
function useJour(): string {
  const [jour, setJour] = useState(() => jourDe(maintenantServeur()));
  useEffect(() => {
    const minuteur = window.setInterval(() => setJour(jourDe(maintenantServeur())), 5_000);
    return () => {
      window.clearInterval(minuteur);
    };
  }, []);
  return jour;
}

export function useQuetes(): EtatQuete[] {
  const joueur = useJoueur();
  const jour = useJour();
  return useMemo(() => etatQuetes(joueur, jour), [joueur, jour]);
}

export const quetesAReclamer = (quetes: readonly EtatQuete[]): number => quetes.filter((q) => q.etat === 'prete').length;
