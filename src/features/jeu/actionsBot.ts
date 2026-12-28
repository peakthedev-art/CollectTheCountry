/** Actions du bot : ce qu'il peut faire, comment le jouer et comment l'annoncer. */
import { utilisableParId, type IdUtilisable } from '@/entities/pays';
import {
  attaquer,
  cartePoseeDOffice,
  deplacer,
  finirTour,
  historiqueTours,
  poser,
  revivre,
  soigner,
  surPlateau,
  utiliserObjet,
  type CiblesObjet,
  type Partie,
  type Role,
} from './moteur';

export type ActionBot =
  | { type: 'poser'; uid: string; role: Role }
  | { type: 'attaquer'; attaquant: string; cible: string }
  | { type: 'soigner'; uid: string }
  | { type: 'revivre'; uid: string }
  | { type: 'deplacer'; uid: string }
  | { type: 'objet'; objet: IdUtilisable; cibles: CiblesObjet }
  | { type: 'fin' };

/** Joue l'action choisie par le bot. */
export function jouerAction(partie: Partie, action: ActionBot): Partie {
  switch (action.type) {
    case 'poser':
      return poser(partie, 'bot', action.uid, action.role);
    case 'attaquer':
      return attaquer(partie, 'bot', action.attaquant, action.cible);
    case 'soigner':
      return soigner(partie, 'bot', action.uid);
    case 'revivre':
      return revivre(partie, 'bot', action.uid);
    case 'deplacer':
      return deplacer(partie, 'bot', action.uid);
    case 'objet':
      return utiliserObjet(partie, 'bot', action.objet, action.cibles);
    default:
      return finirTour(partie);
  }
}

/** Le camp dont c'est le tour a-t-il déjà joué quelque chose ce tour-ci ? */
const aAgi = (partie: Partie): boolean => historiqueTours(partie)[0]?.lignes.some((l) => !l.startsWith('Mort subite')) === true;

/** Phrase qui annonce l'action du bot avant qu'il la joue. */
export function decrireAction(partie: Partie, action: ActionBot): string {
  const cote = partie.cotes.bot;
  const nom = (uid: string) =>
    [...cote.main, ...surPlateau(cote), ...cote.cimetiere, ...surPlateau(partie.cotes.joueur)].find((c) => c.uid === uid)
      ?.nom ?? 'une carte';
  switch (action.type) {
    case 'poser':
      return `Le bot pose ${nom(action.uid)} en ${action.role === 'defenseur' ? 'défense' : 'attaque'}`;
    case 'attaquer':
      return `Le bot attaque ${nom(action.cible)} avec ${nom(action.attaquant)}`;
    case 'soigner':
      return `Le bot soigne ${nom(action.uid)}`;
    case 'revivre':
      return `Le bot fait revivre ${nom(action.uid)}`;
    case 'deplacer':
      return `Le bot passe ${nom(action.uid)} en ${cote.defenseurs.some((c) => c.uid === action.uid) ? 'attaque' : 'défense'}`;
    case 'objet': {
      const { carte, autre } = action.cibles;
      // Où il met son piège reste secret.
      if (action.objet === 'O17') return `Le bot utilise ${utilisableParId(action.objet).nom} sur une de ses cartes`;
      const cartes = [carte, autre].filter((c) => c !== undefined).map(nom).join(' et ');
      return `Le bot utilise ${utilisableParId(action.objet).nom}${cartes ? ` : ${cartes}` : ''}`;
    }
    default:
      return aAgi(partie) || cartePoseeDOffice(partie) ? 'Le bot termine son tour' : 'Le bot ne fait rien ce tour';
  }
}
