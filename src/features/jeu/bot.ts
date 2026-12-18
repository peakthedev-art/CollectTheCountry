/**
 * Bot simple (prototype) : un coup à la fois, pour que le joueur voie chaque action.
 * 1. Plateau vide et rien d'abordable en main : il fait revivre sa meilleure carte détruite.
 * 2. Sans attaquant, il pose sa carte la plus forte en attaque.
 * 3. Si vous avez des attaquants, il complète sa défense.
 * 4. Il attaque la cible la plus fragile tant qu'il a des éclairs.
 * 5. Il soigne une carte très abîmée, fait revivre une carte s'il le peut, pose ses autres cartes.
 * 6. Il valide son tour.
 */
import { PAYS, type Pays } from '@/entities/pays';
import {
  ciblesPossibles,
  COUT_ATTAQUE,
  COUT_REVIVRE,
  DEFENSEURS_MAX,
  peutAttaquer,
  peutPoser,
  peutRevivre,
  peutSoigner,
  surPlateau,
  type Partie,
  type Role,
} from './moteur';

export type ActionBot =
  | { type: 'poser'; uid: string; role: Role }
  | { type: 'attaquer'; attaquant: string; cible: string }
  | { type: 'soigner'; uid: string }
  | { type: 'revivre'; uid: string }
  | { type: 'fin' };

const plusFort = <T extends { pouvoir: number }>(l: T[]) => [...l].sort((a, b) => b.pouvoir - a.pouvoir)[0];
const plusSolide = <T extends { defenseMax: number }>(l: T[]) => [...l].sort((a, b) => b.defenseMax - a.defenseMax)[0];

export function prochaineAction(partie: Partie): ActionBot {
  const cote = partie.cotes.bot;
  const abordables = (role: Role) => cote.main.filter((c) => peutPoser(partie, 'bot', c.uid, role));

  // 1. Plus rien sur le plateau : revenir dans la partie.
  if (surPlateau(cote).length === 0 && abordables('attaquant').length === 0) {
    const mort = plusFort(cote.cimetiere.filter((c) => peutRevivre(partie, 'bot', c.uid)));
    if (mort) return { type: 'revivre', uid: mort.uid };
  }

  // 2. Au moins un attaquant.
  if (cote.attaquants.length === 0) {
    const carte = plusFort(abordables('attaquant'));
    if (carte) return { type: 'poser', uid: carte.uid, role: 'attaquant' };
  }

  // 3. Se protéger des attaquants adverses.
  if (cote.defenseurs.length < DEFENSEURS_MAX && partie.cotes.joueur.attaquants.length > 0) {
    const carte = plusSolide(abordables('defenseur'));
    if (carte && cote.eclairs - carte.cout >= COUT_ATTAQUE) return { type: 'poser', uid: carte.uid, role: 'defenseur' };
  }

  // 4. Attaquer la cible la plus fragile avec l'attaquant le plus fort.
  const cible = [...ciblesPossibles(partie, 'bot')].sort((a, b) => a.defense - b.defense)[0];
  const attaquant = plusFort(cote.attaquants);
  if (cible && attaquant && peutAttaquer(partie, 'bot', attaquant.uid, cible.uid)) {
    return { type: 'attaquer', attaquant: attaquant.uid, cible: cible.uid };
  }

  // 5. Soigner, faire revivre, poser le reste.
  const abimee = surPlateau(cote).find((c) => c.defense / c.defenseMax < 0.4 && peutSoigner(partie, 'bot', c.uid));
  if (abimee) return { type: 'soigner', uid: abimee.uid };
  if (cote.eclairs >= COUT_REVIVRE) {
    const mort = plusFort(cote.cimetiere);
    if (mort) return { type: 'revivre', uid: mort.uid };
  }
  const carte = plusFort(abordables('attaquant'));
  if (carte) return { type: 'poser', uid: carte.uid, role: 'attaquant' };
  return { type: 'fin' };
}

/** Deck du bot : 5 pays tirés au hasard parmi tous les pays, toutes raretés confondues. */
export function deckBot(taille: number, alea: () => number = Math.random): Pays[] {
  const restants = [...PAYS];
  const deck: Pays[] = [];
  while (deck.length < taille && restants.length > 0) {
    deck.push(restants.splice(Math.floor(alea() * restants.length), 1)[0]!);
  }
  return deck;
}
