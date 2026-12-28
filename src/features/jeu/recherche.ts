/**
 * Réflexion du bot : il imagine des suites d'actions avec le vrai moteur, note la position obtenue à la fin
 * de son tour (après la meilleure riposte du joueur, à partir du niveau 2) et joue le premier coup de la
 * meilleure suite. Il réfléchit de nouveau après chaque action, une fois les vrais dégâts connus.
 * Il ne regarde jamais les cartes de la main du joueur : il ne sait que ce qu'on voit sur le plateau.
 */
import { estCarteObjet, type IdUtilisable } from '@/entities/pays';
import type { ActionBot } from './actionsBot';
import { jouerAction } from './actionsBot';
import {
  attaquer,
  CARTES_A_CHOISIR,
  ciblesObjet,
  ciblesPossibles,
  DEFENSEURS_MAX,
  etoilesDans,
  finirTour,
  obstacleObjet,
  peutAttaquer,
  peutDeplacer,
  peutPoser,
  peutRevivre,
  peutSoigner,
  surPlateau,
  talentPlateau,
  utiliserObjet,
  type Camp,
  type CarteEnJeu,
  type Partie,
} from './moteur';

/** 1 : voit son tour, sans penser à la suite ; 2 : prévoit la riposte ; 3 : explore bien plus de suites ; 4 et 5 : encore plus loin. */
export type NiveauCalcul = 1 | 2 | 3 | 4 | 5;

/** `largeur` : suites gardées à chaque étape ; `profondeur` : actions prévues d'avance ; `riposte` : coups adverses imaginés ;
 * `duree` : temps de réflexion maximal, en ms (au-delà, il joue la meilleure suite déjà trouvée). */
const REGLAGES: Record<NiveauCalcul, { largeur: number; profondeur: number; riposte: number; duree: number }> = {
  1: { largeur: 2, profondeur: 2, riposte: 0, duree: 200 },
  2: { largeur: 5, profondeur: 5, riposte: 2, duree: 200 },
  3: { largeur: 9, profondeur: 7, riposte: 3, duree: 200 },
  4: { largeur: 16, profondeur: 9, riposte: 4, duree: 350 },
  5: { largeur: 26, profondeur: 11, riposte: 5, duree: 600 },
};

/** Tirage imaginé pour nos attaques (un peu sous la moyenne : il ne compte pas sur la chance) et pour celles du joueur. */
const ALEA_PRUDENT = () => 0.4;
const ALEA_ADVERSE = () => 0.55;

const VICTOIRE = 100_000;
/** Un objet gardé vaut ça, selon ses étoiles : il ne sert que si son effet rapporte plus. */
const SPECIALE_GARDEE = 45;
const valeurObjets = (cote: Partie['cotes'][Camp]): number =>
  cote.objets.reduce((s, id) => s + (estCarteObjet(id) ? 5 + 10 * etoilesDans(cote, id) : SPECIALE_GARDEE), 0);

/** Éclair de plus par tour, compté pour quelques tours. */
const VALEUR_TALENT_ECLAIRS = 25;

/** Valeur d'une carte pour qui la possède. */
const enJeu = (c: CarteEnJeu) => 40 + 0.5 * c.pouvoir + 0.6 * c.defense;
const enMain = (c: CarteEnJeu) => 30 + 0.25 * c.pouvoir + 0.15 * c.defenseMax + 0.15 * c.defense;

/** Ce que coûtent à une carte les effets en cours sur elle (tours sans attaquer, bloquée, gazée). */
const entraves = (c: CarteEnJeu) => c.inoffensive * 0.35 * c.pouvoir + c.bloquee * (8 + 0.08 * c.defenseMax) + c.gaz * 3;

/** Ce qu'une usine va encore rapporter. */
const valeurUsine = (c: CarteEnJeu, cartes: number) =>
  c.usine ? c.usine.force * c.usine.tours * (c.usine.type === 'eclairs' ? 11 : 0.6 * cartes) : 0;

/** Valeur des éclairs gardés : grande s'il y a de quoi les dépenser bientôt, faible sinon. */
function valeurEclairs(eclairs: number, utiles: number, prix = 10): number {
  const bons = Math.min(eclairs, utiles);
  return bons * prix + (eclairs - bons) * 2.5;
}

function noterCamp(partie: Partie, camp: Camp): number {
  const cote = partie.cotes[camp];
  const plateau = surPlateau(cote);
  const pouvoirs = cote.attaquants.filter((c) => c.inoffensive === 0).map((c) => c.pouvoir);
  let note = plateau.reduce((s, c) => s + enJeu(c) - entraves(c), 0);
  note += cote.usines.reduce((s, c) => s + valeurUsine(c, plateau.length), 0);
  // Le meilleur attaquant frappe plusieurs fois par tour : c'est lui la vraie menace.
  note += 0.6 * Math.max(0, ...pouvoirs);
  // Des éclairs en plus à chaque tour : une Ultime qui en donne vaut plus que ses scores.
  note += VALEUR_TALENT_ECLAIRS * ((talentPlateau(cote, 'eclairs')?.[1] ?? 0) + (talentPlateau(cote, 'frein')?.[1] ?? 0));
  if (camp === 'joueur') {
    // Sa main est cachée : seulement le nombre de cartes, à une valeur moyenne.
    return note + cote.main.length * 70 + valeurEclairs(cote.eclairs, 12) - cote.gel * 45 + valeurObjets(cote);
  }
  note += cote.main.reduce((s, c) => s + enMain(c), 0);
  note += cote.cimetiere.filter((c) => !c.revivee).reduce((s, c) => s + 0.08 * enJeu({ ...c, defense: c.defenseMax }), 0);
  note += valeurObjets(cote);
  // Son propre piège : une part du coup le plus fort du joueur évitée et renvoyée.
  const piege = plateau.find((c) => c.piege)?.piege;
  if (piege) note += (0.3 + (0.5 * piege.renvoi) / 100) * Math.max(0, ...partie.cotes.joueur.attaquants.map((c) => c.pouvoir));
  // De quoi poser sa plus chère carte en plus d'une attaque ; sans carte en main, deux attaques et un soin.
  const chere = Math.max(0, ...cote.main.map((c) => c.cout));
  return note + valeurEclairs(cote.eclairs, chere > 0 ? chere + 3 : 9, chere > 0 ? 10 : 7);
}

function evaluer(partie: Partie): number {
  if (partie.vainqueur) return partie.vainqueur === 'bot' ? VICTOIRE : -VICTOIRE;
  return noterCamp(partie, 'bot') - noterCamp(partie, 'joueur');
}

const plusFort = (cartes: readonly CarteEnJeu[]): CarteEnJeu | undefined =>
  cartes.reduce<CarteEnJeu | undefined>((m, c) => (m && m.pouvoir >= c.pouvoir ? m : c), undefined);

/** Ce que le joueur ferait de mieux avec son plus fort attaquant : la position la pire pour le bot. */
function riposter(partie: Partie, coups: number): number {
  const note = evaluer(partie);
  const attaquant = plusFort(partie.cotes.joueur.attaquants.filter((c) => c.inoffensive === 0));
  if (coups === 0 || !attaquant || !peutAttaquer(partie, 'joueur', attaquant.uid)) return note;
  return Math.min(
    note,
    ...ciblesPossibles(partie, 'joueur').map((c) => riposter(attaquer(partie, 'joueur', attaquant.uid, c.uid, ALEA_ADVERSE), coups - 1)),
  );
}

/** Note de la position si le bot finit son tour maintenant. */
const noterFin = (partie: Partie, riposte: number): number => (partie.vainqueur ? evaluer(partie) : riposter(finirTour(partie, ALEA_PRUDENT), riposte));

function actionsObjet(partie: Partie, objet: IdUtilisable): ActionBot[] {
  if (obstacleObjet(partie, 'bot', objet) !== null) return [];
  const action = (cibles: Extract<ActionBot, { type: 'objet' }>['cibles']): ActionBot => ({ type: 'objet', objet, cibles });
  if (CARTES_A_CHOISIR[objet] === 0) return [action({})];
  const premieres = ciblesObjet(partie, 'bot', objet);
  if (objet === 'O9') {
    const roles = partie.cotes.bot.defenseurs.length < DEFENSEURS_MAX ? (['attaquant', 'defenseur'] as const) : (['attaquant'] as const);
    return premieres.flatMap((c) => roles.map((role) => action({ carte: c.uid, role })));
  }
  if (CARTES_A_CHOISIR[objet] === 1) return premieres.map((c) => action({ carte: c.uid }));
  return premieres.flatMap((c) => ciblesObjet(partie, 'bot', objet, c.uid).map((x) => action({ carte: c.uid, autre: x.uid })));
}

/** Toutes les actions utiles à essayer (la fin du tour est notée à part). */
function actionsPossibles(partie: Partie): ActionBot[] {
  const cote = partie.cotes.bot;
  const actions: ActionBot[] = [];
  // Une carte peut attaquer autant de fois qu'on veut : seule la plus forte attaque.
  const attaquant = plusFort(cote.attaquants.filter((c) => c.inoffensive === 0));
  if (attaquant) {
    for (const c of ciblesPossibles(partie, 'bot')) {
      if (peutAttaquer(partie, 'bot', attaquant.uid, c.uid)) actions.push({ type: 'attaquer', attaquant: attaquant.uid, cible: c.uid });
    }
  }
  for (const c of cote.main) {
    for (const role of ['attaquant', 'defenseur'] as const) {
      if (peutPoser(partie, 'bot', c.uid, role)) actions.push({ type: 'poser', uid: c.uid, role });
    }
  }
  for (const c of surPlateau(cote)) {
    if (peutSoigner(partie, 'bot', c.uid)) actions.push({ type: 'soigner', uid: c.uid });
    if (peutDeplacer(partie, 'bot', c.uid)) actions.push({ type: 'deplacer', uid: c.uid });
  }
  for (const c of cote.cimetiere) if (peutRevivre(partie, 'bot', c.uid)) actions.push({ type: 'revivre', uid: c.uid });
  for (const objet of cote.objets) actions.push(...actionsObjet(partie, objet));
  return actions;
}

/** Même position atteinte par un autre ordre d'actions : inutile de l'explorer deux fois. */
function empreinte(partie: Partie): string {
  const cartes = (l: readonly CarteEnJeu[]) =>
    l.map((c) => `${c.uid}:${c.defense}:${c.pouvoir}:${c.inoffensive}:${c.bloquee}:${c.gaz}:${c.piege ? 1 : 0}`).sort().join();
  return (['bot', 'joueur'] as const)
    .map((camp) => {
      const c = partie.cotes[camp];
      return [c.eclairs, c.objets.join(), cartes(c.main), cartes(c.defenseurs), cartes(c.attaquants), cartes(c.usines), cartes(c.cimetiere)].join('|');
    })
    .join('/');
}

/** Jeu imaginaire : dégâts fixes au lieu d'un tirage. */
const imaginer = (partie: Partie, a: ActionBot): Partie =>
  a.type === 'attaquer'
    ? attaquer(partie, 'bot', a.attaquant, a.cible, ALEA_PRUDENT)
    : a.type === 'objet'
      ? utiliserObjet(partie, 'bot', a.objet, a.cibles, ALEA_PRUDENT)
      : jouerAction(partie, a);

/** Le bot sait que le joueur a piégé une carte, jamais laquelle : le piège est réparti entre toutes celles du plateau. */
function masquerPiege(partie: Partie): Partie {
  const { joueur } = partie.cotes;
  const plateau = surPlateau(joueur);
  const piege = plateau.find((c) => c.piege)?.piege;
  if (!piege) return partie;
  const part = 1 / plateau.length;
  const repartir = (l: readonly CarteEnJeu[]) => l.map((c) => ({ ...c, piege: { renvoi: piege.renvoi, part } }));
  return {
    ...partie,
    cotes: { ...partie.cotes, joueur: { ...joueur, defenseurs: repartir(joueur.defenseurs), attaquants: repartir(joueur.attaquants) } },
  };
}

type Suite = { partie: Partie; premiere: ActionBot; note: number };

export function chercherAction(reelle: Partie, niveau: NiveauCalcul): ActionBot {
  const { largeur, profondeur, riposte, duree } = REGLAGES[niveau];
  // Sans journal, la position se copie bien plus vite.
  const depart: Partie = { ...masquerPiege(reelle), journal: [], dernierCoup: null };
  // À égalité, il s'arrête : une action doit améliorer sa position.
  let meilleure: { action: ActionBot; note: number } = { action: { type: 'fin' }, note: noterFin(depart, riposte) + 1 };
  const vues = new Set([empreinte(depart)]);
  const limite = performance.now() + duree;
  let suites: Suite[] = [{ partie: depart, premiere: { type: 'fin' }, note: 0 }];
  for (let etape = 0; etape < profondeur && suites.length > 0; etape++) {
    const nouvelles: Suite[] = [];
    for (const s of suites) {
      if (performance.now() > limite) break;
      for (const action of actionsPossibles(s.partie)) {
        const partie = { ...imaginer(s.partie, action), journal: [], dernierCoup: null };
        const cle = empreinte(partie);
        if (vues.has(cle)) continue;
        vues.add(cle);
        const premiere = etape === 0 ? action : s.premiere;
        // Une victoire plus rapide vaut un peu mieux.
        const note = noterFin(partie, riposte) - etape * 0.5;
        if (note > meilleure.note) meilleure = { action: premiere, note };
        if (!partie.vainqueur) nouvelles.push({ partie, premiere, note });
      }
    }
    suites = nouvelles.sort((a, b) => b.note - a.note).slice(0, largeur);
  }
  return meilleure.action;
}
