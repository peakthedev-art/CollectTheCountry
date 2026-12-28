/** Succès du joueur : mesures recalculées comme le serveur les calcule, et badges prêts à débloquer. */
import { CAPITALES, PAYS } from '../pays';
import { atteint, CATEGORIES_SUCCES, mesurer, paliersObtenus, PALIERS, type Mesures } from '../marche/succes';
import { curiosites, type DonneesJoueur } from './store';

export const mesuresJoueur = (d: DonneesJoueur): Mesures => mesurer(d.ouvertures, d, curiosites(d), PAYS, CAPITALES);

/** Catégories dont le prochain badge est atteint mais pas encore débloqué. */
export function badgesAReclamer(d: DonneesJoueur, mesures: Mesures = mesuresJoueur(d)): number {
  return CATEGORIES_SUCCES.filter((c) => {
    const obtenus = paliersObtenus(d.succes, c.id);
    return obtenus < PALIERS && atteint(c.paliers[obtenus]!, mesures);
  }).length;
}
