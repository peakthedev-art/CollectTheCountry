/** Cartes à scores du jeu, lues par le serveur : les pays, et les capitales (voir scripts/calculer-*.ts). */
import capitalesJson from '../../src/data/capitales.json' with { type: 'json' };
import paysJson from '../../src/data/pays.json' with { type: 'json' };

type Carte = { id: string; continent: string; pouvoir: number; defense: number };

export const PAYS: readonly Carte[] = paysJson;
export const CAPITALES: readonly Carte[] = capitalesJson;
export const PAYS_ET_CAPITALES: readonly Carte[] = [...PAYS, ...CAPITALES];
