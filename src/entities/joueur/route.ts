/** Récompenses de la route des trophées atteintes et pas encore récupérées. */
import { paliersARecuperer } from '../marche/route';
import { recordTrophees } from '../marche/trophees';
import type { DonneesJoueur } from './store';

export const recompensesRoute = (d: DonneesJoueur): number => paliersARecuperer(recordTrophees(d.victoires, d.defaites), d.route).length;
