import { useEffect, useRef, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import { coutUtilisation, effetDe, estCarteObjet, EtoilesObjet, placesDe, SymboleObjet, utilisableParId, type EtoilesObjets, type IdUtilisable } from '@/entities/pays';
import { textePerteTrophees, tropheesDefaite, tropheesJoueur } from '@/entities/marche';
import { COUT_PLACEMENT_MAX, type CarteDeck } from '@/entities/joueur/deck';
import type { JetonNiveau, JetonPartie } from '@/entities/joueur/api';
import { envoyerDefaite } from '@/entities/joueur/defaites';
import { noterGuide, noterPartieEnCours, obtenirDonnees, oublierPartie } from '@/entities/joueur/store';
import { retenirPage } from '@/entities/joueur/miseAJour';
import { tenirPartieActive } from '@/entities/joueur/partieActive';
import { Confirmation } from '@/shared/Confirmation';
import { decrireAction, jouerAction, type ActionBot } from './actionsBot';
import {
  deckEntrainement,
  etoilesBot,
  objetsBot,
  prochaineAction,
  STRATEGIE_ENTRAINEMENT,
} from './bot';
import type { Adversaire } from './campagne';
import type { AdversaireClasse } from './adversaireClasse';
import { FinDePartie } from './FinDePartie';
import { FinNiveau } from './FinNiveau';
import { Guide } from './Guide';
import { FinEntrainement } from './FinEntrainement';
import { AideCombat } from './AideCombat';
import { CarteCombat, DosCarte } from './CarteCombat';
import { PileOuFace } from './PileOuFace';
import { CHUTE_PIECE } from './chutePiece';
import { Icone } from '@/shared/Icone';
import { pluriel } from '@/shared/format';
import { sonPileOuFace } from '@/shared/sons';
import { IconeRole } from './IconeRole';
import {
  apercuObjet,
  attaquer,
  cartePoseeDOffice,
  CARTES_A_CHOISIR,
  ciblesObjet,
  ciblesPossibles,
  commencer,
  COUT_ATTAQUE,
  COUT_DEPLACEMENT,
  COUT_REVIVRE,
  COUT_SOIN,
  coutDePose,
  creerPartie,
  deplacer,
  talentsVictoire,
  DEFENSEURS_MAX,
  doitPoser,
  DUREE_TOUR,
  estMortSubite,
  etoilesDans,
  finirTour,
  historiqueTours,
  obstacleObjet,
  peutAttaquer,
  peutDeplacer,
  peutPoser,
  peutRevivre,
  peutSoigner,
  placable,
  poser,
  revivre,
  soigner,
  soinDe,
  surPlateau,
  survivantes,
  utiliserObjet,
  type ApercuDefense,
  type Camp,
  type CarteEnJeu,
  type Partie as EtatPartie,
} from './moteur';
import { useSonsCombat } from './useSonsCombat';
import styles from './Partie.module.css';

/** Le bot « réfléchit » avant chaque action… */
const PAUSE_REFLEXION = 1300;
/** …puis montre ce qu'il va faire avant de le jouer. */
const PAUSE_INTENTION = 1300;
/** Au début de son tour, le bot attend la fin de l'annonce « À l'adversaire ». */
const DELAI_BOT_DEBUT = 1700;

type Anim = 'pose' | 'attaque-haut' | 'attaque-bas' | 'touche' | 'soin' | 'revit';

/** Action choisie avec les boutons, puis la ou les cartes concernées. */
export type Mode =
  | { action: 'attaquer'; attaquant: string | null }
  | { action: 'poser'; carte: string | null }
  | { action: 'soigner' }
  | { action: 'revivre' }
  | { action: 'deplacer' }
  /** `objet` null : à choisir parmi les siens. `premiere` : première carte désignée (objets à deux cartes, ou carte à poser). */
  | { action: 'objet'; objet: IdUtilisable | null; premiere: string | null }
  | null;

/** Première carte à désigner, selon l'objet. */
const CONSIGNES_OBJET: Partial<Record<IdUtilisable, string>> = {
  O1: 'quelle carte protéger ?',
  O2: 'quelle carte renforcer ?',
  O3: 'quelle carte adverse viser ?',
  O5: 'quelle carte libérer de ses dégâts ?',
  O7: 'quelle carte donner ?',
  O9: 'quelle carte détruite reprendre ?',
  O10: 'quelle carte adverse empêcher d’attaquer ?',
  O11: 'quelle carte adverse bloquer ?',
  O16: 'quelle carte reprendre en main ?',
  O17: 'quelle carte piéger ?',
  O18: 'quelle carte adverse gazer ?',
};

/** Minuteur d'un tour (remonté à chaque tour via `key`) : à 0, `onFin` passe la main. `pause` : l'aide est ouverte. */
function Chrono({ onFin, pause }: { onFin: () => void; pause: boolean }) {
  const [restant, setRestant] = useState(DUREE_TOUR);
  const fin = useRef(onFin);
  useEffect(() => {
    fin.current = onFin;
  });
  const reste = useRef(DUREE_TOUR);
  useEffect(() => {
    if (pause) return;
    const limite = Date.now() + reste.current;
    const minuteur = window.setInterval(() => {
      const r = limite - Date.now();
      reste.current = Math.max(0, r);
      setRestant(reste.current);
      if (r <= 0) {
        window.clearInterval(minuteur);
        fin.current();
      }
    }, 250);
    return () => {
      window.clearInterval(minuteur);
    };
  }, [pause]);
  const secondes = Math.ceil(restant / 1000);
  return (
    <span className={styles.chrono} data-urgent={secondes <= 10} aria-label={`${secondes} secondes restantes`}>
      {secondes} s
    </span>
  );
}

/** Grande annonce du changement de tour, qui s'efface d'elle-même. */
function Annonce({ texte, camp }: { texte: string; camp: Camp }) {
  return (
    <div className={styles.annonce} data-camp={camp} role="status">
      <span>{texte}</span>
    </div>
  );
}

/** Niveau de campagne joué : adversaire imposé, récompense de niveau au lieu des trophées. */
export type PartieCampagne = {
  adversaire: Adversaire;
  /** Jeton signé du début du niveau : sans lui (hors ligne, ou niveau déjà fini), pas de récompense. */
  jeton: JetonNiveau | null;
  dejaFini: boolean;
  /** Meilleur nombre d'étoiles déjà obtenu à ce niveau (0 s'il n'est pas réussi). */
  record: number;
  onSuivant: (() => void) | null;
  onRejouer: () => void;
};

/** Une partie contre le bot : placement gratuit, tirage au sort, puis tours jusqu'à la victoire ou la défaite. */
export function Partie({
  deck,
  objets,
  etoiles,
  jeton,
  campagne,
  classe,
  onQuitter,
}: {
  deck: readonly CarteDeck[];
  /** Objets emportés par le joueur (en campagne, le bot en reçoit autant, dans la limite de son niveau). */
  objets: readonly IdUtilisable[];
  /** Étoiles des objets du joueur. */
  etoiles: EtoilesObjets;
  /** Jeton signé du début de partie : sans lui, pas de pack à la victoire. */
  jeton: JetonPartie | null;
  /** Niveau de campagne (absent : partie classée contre le bot). */
  campagne?: PartieCampagne;
  /** Bot d'une partie classée, selon les trophées. Sans lui ni campagne : entraînement guidé (tuto), sans minuteur ni enjeu. */
  classe?: AdversaireClasse;
  onQuitter: () => void;
}) {
  const entrainement = !campagne && !classe;
  const strategie = campagne?.adversaire.strategie ?? classe?.strategie ?? STRATEGIE_ENTRAINEMENT;
  const [partie, setPartie] = useState<EtatPartie>(() => {
    if (campagne) {
      const { deck: deckBot, objetsMax, etoilesObjets } = campagne.adversaire;
      return creerPartie(
        deck,
        deckBot,
        { joueur: objets, bot: objetsBot(Math.min(objetsMax, objets.reduce((s, o) => s + placesDe(o), 0)), strategie) },
        { joueur: etoiles, bot: etoilesBot(etoilesObjets) },
      );
    }
    return creerPartie(deck, classe?.deck ?? deckEntrainement(), { joueur: objets, bot: classe?.objets ?? [] }, { joueur: etoiles, bot: etoilesBot(classe?.etoilesObjets ?? 0) });
  });
  useSonsCombat(partie);
  const [mode, setMode] = useState<Mode>(null);
  /** Placement gratuit avant le premier tour : défenseur et attaquant choisis dans la main. */
  const [placement, setPlacement] = useState<{ defenseur: string | null; attaquant: string | null }>({
    defenseur: null,
    attaquant: null,
  });
  /** Carte de la main choisie pendant le placement. */
  const [aPlacer, setAPlacer] = useState<string | null>(null);
  /** Partie prête à démarrer, montrée quand la pièce du pile ou face est retombée. */
  const [lancee, setLancee] = useState<EtatPartie | null>(null);
  /** Aide et historique ouverts : le minuteur et le bot attendent. */
  const [aide, setAide] = useState(false);
  /** Étape du tuto affichée : le bot attend que le joueur ait lu celle qui présente son tour. */
  const [etapeGuide, setEtapeGuide] = useState<string | null>(null);
  /** Confirmation avant d'abandonner (compte comme une défaite). */
  const [abandon, setAbandon] = useState(false);
  // Entraînement : bulles du guide, pas de minuteur ; fini (gagné ou perdu), le tuto est fait.
  const finie = partie.vainqueur !== null;
  useEffect(() => {
    if (entrainement && finie) noterGuide(true);
  }, [entrainement, finie]);
  const enPlacement = partie.phase === 'placement';
  const enCours = partie.phase === 'jeu' && partie.vainqueur === null;
  const mortSubite = estMortSubite(partie);
  const tourJoueur = partie.tour === 'joueur' && enCours;
  const vrai = partie.cotes.joueur;
  const bot = partie.cotes.bot;

  // Partie classée en cours : la quitter (lien, rechargement, onglet fermé) compte comme une défaite.
  const classeeEnCours = jeton !== null && !campagne && partie.vainqueur === null;
  const perdues = vrai.cimetiere.length;
  const adversesVivantes = survivantes(bot);
  useEffect(() => {
    if (!jeton || campagne) return;
    if (classeeEnCours) noterPartieEnCours({ jeton, perdues, adversesVivantes });
    // Perdue, elle reste notée jusqu'à l'enregistrement de la défaite.
    else if (partie.vainqueur === 'joueur') oublierPartie(jeton.id);
  }, [jeton, campagne, classeeEnCours, partie.vainqueur, perdues, adversesVivantes]);
  // Les autres onglets savent qu'elle se joue ici : ils ne la comptent pas comme abandonnée.
  useEffect(() => {
    if (!classeeEnCours) return;
    return tenirPartieActive();
  }, [classeeEnCours]);
  /** Pack de fin de partie pas encore ouvert : on reste jusque-là. */
  const [retenu, setRetenu] = useState(false);
  useEffect(() => {
    if (!classeeEnCours && !retenu) return;
    const prevenir = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', prevenir);
    return () => {
      window.removeEventListener('beforeunload', prevenir);
    };
  }, [classeeEnCours, retenu]);
  const navigation = useBlocker(classeeEnCours || retenu);
  useEffect(() => {
    if (!classeeEnCours && navigation.state === 'blocked') navigation.reset();
  }, [classeeEnCours, navigation]);
  // La partie s'affiche en plein écran : la page derrière ne défile pas.
  useEffect(() => {
    window.scrollTo(0, 0);
    document.documentElement.dataset.enPartie = '';
    // Tous les modes de jeu : pas de mise à jour du site avant de quitter le combat.
    const relacher = retenirPage();
    return () => {
      relacher();
      delete document.documentElement.dataset.enPartie;
    };
  }, []);
  function abandonner() {
    if (jeton) void envoyerDefaite(jeton, perdues, adversesVivantes);
  }

  // Pendant le placement, les cartes choisies apparaissent déjà à leur place.
  const moi = enPlacement
    ? {
        ...vrai,
        defenseurs: vrai.main.filter((c) => c.uid === placement.defenseur),
        attaquants: vrai.main.filter((c) => c.uid === placement.attaquant),
        main: vrai.main.filter((c) => c.uid !== placement.defenseur && c.uid !== placement.attaquant),
      }
    : vrai;

  const numero = partie.numeroTour;
  function tempsEcoule() {
    setMode(null);
    setPartie((p) => (p.numeroTour === numero ? finirTour(p) : p));
  }

  // Le bot réfléchit, annonce son action (cartes en surbrillance), puis la joue.
  const [intention, setIntention] = useState<{ action: ActionBot; numero: number; texte: string } | null>(null);
  const tourBot = partie.tour === 'bot' && enCours;
  const intentionActive = tourBot && intention?.numero === numero ? intention : null;
  const botEnPause = aide || etapeGuide === 'bot';
  useEffect(() => {
    if (!tourBot || botEnPause) return;
    let minuteur: number;
    if (!intentionActive) {
      const debut = /^(Tour du bot|Mort subite|Tirage au sort)/.test(partie.journal[0] ?? '');
      minuteur = window.setTimeout(
        () => {
          const action = prochaineAction(partie, strategie);
          setIntention({ action, numero: partie.numeroTour, texte: decrireAction(partie, action) });
        },
        debut ? DELAI_BOT_DEBUT : PAUSE_REFLEXION,
      );
    } else {
      minuteur = window.setTimeout(
        () => {
          setPartie((p) => (p.tour === 'bot' && p.numeroTour === intentionActive.numero ? jouerAction(p, intentionActive.action) : p));
          setIntention(null);
        },
        intentionActive.action.type === 'fin' ? PAUSE_INTENTION / 2 : PAUSE_INTENTION,
      );
    }
    return () => {
      window.clearTimeout(minuteur);
    };
  }, [partie, tourBot, botEnPause, intentionActive, strategie]);

  // Cartes mises en avant par l'intention du bot.
  const intentionSource =
    intentionActive?.action.type === 'attaquer'
      ? intentionActive.action.attaquant
      : intentionActive?.action.type === 'soigner' || intentionActive?.action.type === 'deplacer'
        ? intentionActive.action.uid
        : null;
  const cartesObjetBot =
    // Le piège du bot (Retour à l'envoyeur) reste secret.
    intentionActive?.action.type === 'objet' && intentionActive.action.objet !== 'O17'
      ? [intentionActive.action.cibles.carte, intentionActive.action.cibles.autre].filter((c) => c !== undefined)
      : [];
  const intentionCible = intentionActive?.action.type === 'attaquer' ? intentionActive.action.cible : null;
  const viseeParBot = (uid: string) => uid === intentionCible || cartesObjetBot.includes(uid);
  const intentionCarte =
    intentionActive?.action.type === 'poser' || intentionActive?.action.type === 'revivre'
      ? [...bot.main, ...bot.cimetiere].find(
          (c) => c.uid === (intentionActive.action as { uid: string }).uid,
        )
      : undefined;

  /** Animation de la carte `uid` selon la dernière action (clé = id de l'action, pour la rejouer). */
  function animDe(uid: string): { anim: Anim; id: number } | null {
    const coup = partie.dernierCoup;
    if (!coup) return null;
    const touche = coup.effets?.find((e) => e.uid === uid);
    if (touche) return { anim: touche.anim, id: coup.id };
    if (coup.source === uid) return { anim: coup.camp === 'joueur' ? 'attaque-haut' : 'attaque-bas', id: coup.id };
    if (coup.cible !== uid) return null;
    const anim: Anim =
      coup.type === 'attaque' ? 'touche' : coup.type === 'soin' ? 'soin' : coup.type === 'pose' || coup.type === 'deplacement' ? 'pose' : 'revit';
    return { anim, id: coup.id };
  }

  /** Cartes détruites par le dernier coup, montrées le temps de son animation dans sa rangée. */
  function fantome(camp: Camp, role: 'defenseur' | 'attaquant') {
    const coup = partie.dernierCoup;
    if (coup?.effets) {
      return coup.effets
        .filter((e) => e.detruite && e.camp === camp && e.zone === role)
        .map((e) => {
          const morte = [...partie.cotes[camp].cimetiere, ...partie.cotes[camp].ruines].find((c) => c.uid === e.uid);
          if (!morte) return null;
          const effet = e.valeur > 0 ? { id: coup.id, type: 'attaque' as const, valeur: e.valeur } : null;
          return <CarteCombat key={`fantome-${coup.id}-${e.uid}`} carte={morte} habillee={camp === 'joueur'} anim="detruite" effet={effet} />;
        });
    }
    if (!coup || coup.type !== 'attaque' || !coup.detruite || coup.camp === camp || coup.zone !== role) return null;
    const carte = [...partie.cotes[camp].cimetiere, ...partie.cotes[camp].ruines].find((c) => c.uid === coup.cible);
    if (!carte) return null;
    return <CarteCombat key={`fantome-${coup.id}`} carte={carte} habillee={camp === 'joueur'} anim="detruite" effet={{ id: coup.id, type: 'attaque', valeur: coup.valeur }} />;
  }

  /** Pourquoi « Attaquer » est grisé (null : on peut attaquer). */
  const obstacleAttaque = (): string | null => {
    if (moi.attaquants.some((c) => peutAttaquer(partie, 'joueur', c.uid))) return null;
    if (!moi.attaquants.some((c) => c.pouvoir > 0)) return 'aucun attaquant';
    if (!moi.attaquants.some((c) => c.pouvoir > 0 && c.inoffensive === 0)) return 'attaquant bloqué';
    if (moi.eclairs < COUT_ATTAQUE) return `il faut ${COUT_ATTAQUE} ⚡`;
    return 'aucune cible';
  };
  const sansAttaque = tourJoueur ? obstacleAttaque() : null;

  /** Coût de l'objet le moins cher (null : plus aucun objet). */
  const coutObjets = moi.objets.length === 0 ? null : Math.min(...moi.objets.map(coutUtilisation));

  /** Plateau vide : poser une carte passe avant tout le reste. */
  const poseObligatoire = tourJoueur && doitPoser(vrai);

  // Ce que chaque bouton d'action permet en ce moment.
  const possible = {
    attaquer: moi.attaquants.some((c) => peutAttaquer(partie, 'joueur', c.uid)),
    poser: moi.main.some((c) => peutPoser(partie, 'joueur', c.uid, 'attaquant')),
    deplacer: surPlateau(moi).some((c) => peutDeplacer(partie, 'joueur', c.uid)),
    objet: !poseObligatoire && moi.objets.some((o) => moi.eclairs >= coutUtilisation(o)),
    soigner: surPlateau(moi).some((c) => peutSoigner(partie, 'joueur', c.uid)),
    revivre: moi.cimetiere.some((c) => peutRevivre(partie, 'joueur', c.uid)),
  };

  const attaquantChoisi = mode?.action === 'attaquer' ? mode.attaquant : null;
  const carteAPoser = mode?.action === 'poser' ? moi.main.find((c) => c.uid === mode.carte) : undefined;
  const cibles = attaquantChoisi ? new Set(ciblesPossibles(partie, 'joueur').map((c) => c.uid)) : new Set<string>();

  // Objet en cours d'utilisation : cartes qu'on peut désigner maintenant.
  const modeObjet = mode?.action === 'objet' && mode.objet && tourJoueur ? { ...mode, objet: mode.objet } : null;
  const obstacle = modeObjet ? obstacleObjet(partie, 'joueur', modeObjet.objet) : null;
  /** Encore une carte à désigner ? (Après la carte des Troupes médicales, il reste à choisir la rangée.) */
  const choixRestant =
    modeObjet !== null &&
    obstacle === null &&
    (modeObjet.premiere === null ? CARTES_A_CHOISIR[modeObjet.objet] > 0 : CARTES_A_CHOISIR[modeObjet.objet] > 1);
  const visables = new Set(
    modeObjet && choixRestant ? ciblesObjet(partie, 'joueur', modeObjet.objet, modeObjet.premiere).map((c) => c.uid) : [],
  );
  /** Clic sur une carte (des deux camps) pour l'objet en cours. */
  function clicObjet(uid: string): (() => void) | undefined {
    if (!modeObjet || !visables.has(uid)) return undefined;
    const { objet, premiere } = modeObjet;
    if (premiere !== null) return () => jouer(utiliserObjet(partie, 'joueur', objet, { carte: premiere, autre: uid }));
    if (CARTES_A_CHOISIR[objet] === 2 || objet === 'O9') return () => setMode({ ...modeObjet, premiere: uid });
    return () => jouer(utiliserObjet(partie, 'joueur', objet, { carte: uid }));
  }

  /** Défense avant → après, sur les cartes que le soin ou l'objet en préparation peut toucher. */
  function apercuDe(c: CarteEnJeu): ApercuDefense | null {
    // ONU : la carte libérée de ses dégâts garde son aperçu pendant le choix de la seconde.
    if (modeObjet?.objet === 'O5' && c.uid === modeObjet.premiere) return apercuObjet(partie, 'O5', c, null);
    if (modeObjet) return visables.has(c.uid) ? apercuObjet(partie, modeObjet.objet, c, modeObjet.premiere) : null;
    if (!tourJoueur || mode?.action !== 'soigner') return null;
    const soin = peutSoigner(partie, 'joueur', c.uid) ? soinDe(c) : 0;
    return { avant: c.defense, apres: c.defense + soin, max: c.defenseMax };
  }

  function effetSur(uid: string) {
    const coup = partie.dernierCoup;
    const touche = coup?.effets?.find((e) => e.uid === uid && e.valeur > 0);
    if (coup && touche) return { id: coup.id, type: touche.anim === 'touche' ? ('attaque' as const) : ('soin' as const), valeur: touche.valeur };
    if (!coup || coup.cible !== uid || (coup.type !== 'attaque' && coup.type !== 'soin')) return null;
    return { id: coup.id, type: coup.type, valeur: coup.valeur };
  }

  function jouer(suite: EtatPartie) {
    setPartie(suite);
    setMode(null);
  }

  /** Clic sur une de mes cartes, selon l'action en cours. */
  function clicMaCarte(c: CarteEnJeu, zone: 'main' | 'defenseur' | 'attaquant' | 'cimetiere'): (() => void) | undefined {
    if (enPlacement) {
      if (zone === 'main') return placable(c) ? () => setAPlacer(aPlacer === c.uid ? null : c.uid) : undefined;
      if (zone === 'defenseur' || zone === 'attaquant') return () => setPlacement((p) => ({ ...p, [zone]: null }));
      return undefined;
    }
    if (!tourJoueur || !mode) return undefined;
    if (mode.action === 'objet') return zone === 'main' ? undefined : clicObjet(c.uid);
    if (mode.action === 'attaquer' && zone === 'attaquant' && c.uid !== attaquantChoisi && peutAttaquer(partie, 'joueur', c.uid)) {
      return () => setMode({ action: 'attaquer', attaquant: c.uid });
    }
    if (mode.action === 'poser' && zone === 'main' && peutPoser(partie, 'joueur', c.uid, 'attaquant')) {
      return () => setMode({ action: 'poser', carte: c.uid });
    }
    if (mode.action === 'deplacer' && (zone === 'defenseur' || zone === 'attaquant') && peutDeplacer(partie, 'joueur', c.uid)) {
      return () => jouer(deplacer(partie, 'joueur', c.uid));
    }
    if (mode.action === 'soigner' && (zone === 'defenseur' || zone === 'attaquant') && peutSoigner(partie, 'joueur', c.uid)) {
      return () => jouer(soigner(partie, 'joueur', c.uid));
    }
    if (mode.action === 'revivre' && zone === 'cimetiere' && peutRevivre(partie, 'joueur', c.uid)) {
      return () => jouer(revivre(partie, 'joueur', c.uid));
    }
    return undefined;
  }

  function maCarte(c: CarteEnJeu, zone: 'main' | 'defenseur' | 'attaquant' | 'cimetiere') {
    const clic = clicMaCarte(c, zone);
    const choisie = c.uid === attaquantChoisi || c.uid === carteAPoser?.uid || c.uid === modeObjet?.premiere || (enPlacement && c.uid === aPlacer);
    const a = zone === 'cimetiere' ? null : animDe(c.uid);
    return (
      <CarteCombat
        key={a ? `${c.uid}-${a.id}` : c.uid}
        carte={c}
        habillee
        anim={a?.anim ?? (enPlacement && zone !== 'main' ? 'pose' : undefined)}
        ciblable={viseeParBot(c.uid)}
        cout={zone === 'main' ? coutDePose(vrai, c) : undefined}
        detruite={zone === 'cimetiere'}
        effet={effetSur(c.uid)}
        apercu={zone === 'main' || (zone === 'cimetiere' && mode?.action === 'soigner') ? null : apercuDe(c)}
        selectionnee={choisie}
        choisissable={clic !== undefined && !choisie && !(enPlacement && zone !== 'main')}
        onClick={clic}
        libelle={enPlacement && zone !== 'main' ? `Reprendre ${c.nom} en main` : `Choisir ${c.nom}`}
      />
    );
  }

  const rangee = (cartes: CarteEnJeu[], camp: Camp, role: 'defenseur' | 'attaquant') => (
    <div className={styles.rangee} data-role={role} data-camp={camp} data-guide={`${role}-${camp}`}>
      <span className={styles.etiquette}>
        <IconeRole role={role === 'defenseur' ? 'defense' : 'attaque'} className={styles.iconeRangee} />
        {role === 'defenseur' ? 'Défense' : 'Attaque'}
      </span>
      <div className={styles.cartes}>
        {cartes.map((c) => {
          if (camp !== 'bot') return maCarte(c, role);
          const a = animDe(c.uid);
          return (
            <CarteCombat
              key={a ? `${c.uid}-${a.id}` : c.uid}
              carte={c}
              anim={a?.anim}
              selectionnee={c.uid === intentionSource || cartesObjetBot.includes(c.uid)}
              ciblable={cibles.has(c.uid) || visables.has(c.uid)}
              effet={effetSur(c.uid)}
              apercu={modeObjet ? apercuDe(c) : null}
              onClick={
                attaquantChoisi && cibles.has(c.uid)
                  ? () => jouer(attaquer(partie, 'joueur', attaquantChoisi, c.uid))
                  : clicObjet(c.uid)
              }
              libelle={`${modeObjet ? 'Viser' : 'Attaquer'} ${c.nom}`}
            />
          );
        })}
        {fantome(camp, role)}
        {role === 'defenseur' && cartes.length < DEFENSEURS_MAX && (
          <span className={styles.emplacementVide} aria-hidden="true" />
        )}
        {role === 'attaquant' && cartes.length === 0 && <span className={styles.emplacementVide} aria-hidden="true" />}
      </div>
    </div>
  );

  // Pendant tout mon tour, ce que le bot vient de faire reste affiché : on ne rate aucune de ses actions.
  const tourAvant = tourJoueur ? historiqueTours(partie)[1] : undefined;
  const recapBot = tourAvant?.camp === 'bot' ? tourAvant.lignes.filter((l) => !l.startsWith('Tirage')) : [];

  /** Consigne et boutons de la barre d'actions. */
  function barre() {
    const posee = tourJoueur ? cartePoseeDOffice(partie) : null;
    if (enPlacement) {
      const carte = moi.main.find((c) => c.uid === aPlacer);
      const placer = (role: 'defenseur' | 'attaquant') => {
        if (!carte) return;
        setPlacement((p) => ({ ...p, [role]: carte.uid }));
        setAPlacer(null);
      };
      const pret = placement.defenseur !== null && placement.attaquant !== null;
      return (
        <>
          <p className={styles.consigne}>
            {pret
              ? 'Prêt ! Touchez une carte posée pour la reprendre en main.'
              : carte
                ? `${carte.nom} : où la placer ?`
                : `Placement gratuit : choisissez dans votre main un défenseur et un attaquant à ${COUT_PLACEMENT_MAX} ⚡ ou moins.`}
          </p>
          <div className={styles.boutons} data-guide="placement">
            {carte && (
              <>
                <button type="button" className={styles.action} onClick={() => placer('defenseur')}>
                  En défense · gratuit
                </button>
                <button type="button" className={styles.action} onClick={() => placer('attaquant')}>
                  En attaque · gratuit
                </button>
              </>
            )}
            <button
              type="button"
              className={styles.finTour}
              data-guide="commencer"
              disabled={!pret || lancee !== null}
              onClick={() => {
                if (placement.defenseur && placement.attaquant) {
                  // Entraînement : le joueur commence toujours, donc sans pile ou face.
                  if (entrainement) {
                    jouer(commencer(partie, placement.defenseur, placement.attaquant, () => 0));
                    return;
                  }
                  setLancee(commencer(partie, placement.defenseur, placement.attaquant));
                  if (obtenirDonnees().sons) sonPileOuFace(CHUTE_PIECE / 1000);
                }
              }}
            >
              Commencer la partie
            </button>
          </div>
        </>
      );
    }

    if (!tourJoueur) {
      if (!enCours) return <p className={styles.consigne}>Partie terminée.</p>;
      return (
        <div className={styles.reflexion} aria-live="polite">
          {intentionActive ? (
            <>
              {intentionCarte && <CarteCombat carte={intentionCarte} cout={coutDePose(bot, intentionCarte)} anim="pose" />}
              {intentionActive.action.type === 'objet' && (
                <span className={styles.objetBot}>
                  <SymboleObjet id={intentionActive.action.objet} />
                </span>
              )}
              <p className={styles.intention}>
                <span className={styles.texteIntention}>{intentionActive.texte}</span>
                {intentionActive.action.type === 'objet' && (
                  <small className={styles.effetBot}>
                    {estCarteObjet(intentionActive.action.objet) && (
                      <EtoilesObjet etoiles={etoilesDans(bot, intentionActive.action.objet)} className={styles.etoiles} />
                    )}
                    {effetDe(intentionActive.action.objet, etoilesDans(bot, intentionActive.action.objet))}
                  </small>
                )}
              </p>
            </>
          ) : (
            <p className={styles.consigne}>
              Le bot réfléchit
              <span className={styles.points} aria-hidden="true">
                <span>.</span>
                <span>.</span>
                <span>.</span>
              </span>
            </p>
          )}
        </div>
      );
    }

    if (mode?.action === 'objet' && mode.objet === null) {
      return (
        <>
          <p className={styles.consigne}>Quel objet utiliser ?</p>
          <div className={styles.boutons} data-guide="choix-objet">
            {moi.objets.map((id) => (
              <button key={id} type="button" className={styles.objet} disabled={moi.eclairs < coutUtilisation(id)} onClick={() => setMode({ action: 'objet', objet: id, premiere: null })}>
                <SymboleObjet id={id} />
                <span>
                  <strong>
                    {utilisableParId(id).nom} · {coutUtilisation(id)} ⚡
                  </strong>
                  {estCarteObjet(id) && <EtoilesObjet etoiles={etoilesDans(moi, id)} className={styles.etoiles} />}
                  <small>{effetDe(id, etoilesDans(moi, id))}</small>
                </span>
              </button>
            ))}
            <button type="button" className={styles.annuler} onClick={() => setMode(null)}>
              Annuler
            </button>
          </div>
        </>
      );
    }

    if (modeObjet) {
      const { objet, premiere } = modeObjet;
      const infos = utilisableParId(objet);
      const aPoser = objet === 'O9' && premiere !== null ? premiere : null;
      return (
        <>
          <p className={styles.consigne}>
            {obstacle ?? (
              <>
                {infos.nom} :{' '}
                {aPoser
                  ? 'où poser la carte ?'
                  : premiere !== null
                    ? objet === 'O5'
                      ? 'quelle carte reçoit les dégâts ?'
                      : 'contre quelle carte adverse ?'
                    : choixRestant
                      ? CONSIGNES_OBJET[objet]
                      : 'prêt à servir.'}
              </>
            )}
          </p>
          <p className={styles.effetObjet}>{effetDe(objet, etoilesDans(moi, objet))}</p>
          <div className={styles.boutons}>
            {aPoser &&
              (['defenseur', 'attaquant'] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  className={styles.action}
                  disabled={role === 'defenseur' && moi.defenseurs.length >= DEFENSEURS_MAX}
                  onClick={() => jouer(utiliserObjet(partie, 'joueur', objet, { carte: aPoser, role }))}
                >
                  {role === 'defenseur' ? 'En défense' : 'En attaque'}
                </button>
              ))}
            {CARTES_A_CHOISIR[objet] === 0 && (
              <button
                type="button"
                className={styles.action}
                disabled={obstacle !== null}
                onClick={() => jouer(utiliserObjet(partie, 'joueur', objet))}
              >
                Utiliser · {coutUtilisation(objet)} ⚡
              </button>
            )}
            <button type="button" className={styles.annuler} onClick={() => setMode(null)}>
              Annuler
            </button>
          </div>
        </>
      );
    }

    if (mode) {
      const consigne =
        mode.action === 'attaquer'
          ? attaquantChoisi
            ? 'Choisissez la carte adverse à attaquer.'
            : 'Choisissez votre attaquant.'
          : mode.action === 'poser'
            ? carteAPoser
              ? `${carteAPoser.nom} : où la poser ?`
              : 'Choisissez la carte de votre main à poser.'
            : mode.action === 'soigner'
              ? 'Choisissez la carte à soigner : elle récupère la moitié de sa défense.'
              : mode.action === 'deplacer'
              ? 'Choisissez la carte à changer de rangée.'
              : 'Choisissez la carte détruite à faire revivre.';
      return (
        <>
          <p className={styles.consigne}>{consigne}</p>
          <div className={styles.boutons}>
            {carteAPoser && (
              <>
                <button
                  type="button"
                  className={styles.action}
                  disabled={!peutPoser(partie, 'joueur', carteAPoser.uid, 'defenseur')}
                  onClick={() => jouer(poser(partie, 'joueur', carteAPoser.uid, 'defenseur'))}
                >
                  En défense · {coutDePose(vrai, carteAPoser)} ⚡
                </button>
                <button
                  type="button"
                  className={styles.action}
                  onClick={() => jouer(poser(partie, 'joueur', carteAPoser.uid, 'attaquant'))}
                >
                  En attaque · {coutDePose(vrai, carteAPoser)} ⚡
                </button>
              </>
            )}
            <button type="button" className={styles.annuler} onClick={() => setMode(null)}>
              Annuler
            </button>
          </div>
        </>
      );
    }

    return (
      <>
        {poseObligatoire ? (
          <p className={styles.consigne}>Plateau vide : posez d’abord une carte.</p>
        ) : (
          <p className={`${styles.consigne} ${styles.long}`}>Que voulez-vous faire ?</p>
        )}
        <div className={styles.boutons}>
          <button
            type="button"
            className={styles.action}
            data-action="attaquer"
            data-guide="attaquer"
            disabled={!possible.attaquer}
            onClick={() => {
              const prets = moi.attaquants.filter((c) => peutAttaquer(partie, 'joueur', c.uid));
              setMode({ action: 'attaquer', attaquant: prets.length === 1 ? prets[0]!.uid : null });
            }}
            aria-label={sansAttaque ? `Attaquer : impossible, ${sansAttaque}` : `Attaquer, ${COUT_ATTAQUE} éclairs`}
          >
            Attaquer <small>{sansAttaque ?? `${COUT_ATTAQUE} ⚡`}</small>
          </button>
          <button
            type="button"
            className={styles.action}
            data-action="poser"
            data-guide="poser"
            disabled={!possible.poser}
            onClick={() => {
              const prets = moi.main.filter((c) => peutPoser(partie, 'joueur', c.uid, 'attaquant'));
              setMode({ action: 'poser', carte: prets.length === 1 ? prets[0]!.uid : null });
            }}
            aria-label="Poser une carte, à son coût en éclairs"
          >
            <span>
              Poser<span className={styles.long}> une carte</span>
            </span>
            <small>son coût</small>
          </button>
          <button
            type="button"
            className={styles.action}
            data-action="soigner"
            disabled={!possible.soigner}
            onClick={() => setMode({ action: 'soigner' })}
            aria-label={mortSubite ? 'Soigner : impossible pendant la mort subite' : `Soigner, ${COUT_SOIN} éclairs`}
          >
            Soigner <small>{mortSubite ? 'mort subite' : `${COUT_SOIN} ⚡`}</small>
          </button>
          <button
            type="button"
            className={styles.action}
            data-action="revivre"
            disabled={!possible.revivre}
            onClick={() => setMode({ action: 'revivre' })}
            aria-label={`Faire revivre, ${COUT_REVIVRE} éclairs`}
          >
            <span>
              <span className={styles.long}>Faire r</span>
              <span className={styles.court}>R</span>evivre
            </span>
            <small>{COUT_REVIVRE} ⚡</small>
          </button>
          <button
            type="button"
            className={styles.action}
            data-action="deplacer"
            disabled={!possible.deplacer}
            onClick={() => setMode({ action: 'deplacer' })}
            aria-label={`Changer une carte de rangée, ${COUT_DEPLACEMENT} éclair`}
            title="Passer une carte de la défense à l’attaque, ou l’inverse"
          >
            <span>
              <span className={styles.long}>Changer de rangée</span>
              <span className={styles.court}>Déplacer</span>
            </span>
            <small>{COUT_DEPLACEMENT} ⚡</small>
          </button>
          <button
            type="button"
            className={styles.action}
            data-action="objet"
            data-guide="objet"
            disabled={!possible.objet}
            onClick={() => setMode({ action: 'objet', objet: moi.objets.length === 1 ? moi.objets[0]! : null, premiere: null })}
            aria-label={coutObjets === null ? 'Utiliser un objet : aucun' : `Utiliser un objet, ${coutObjets} éclairs`}
          >
            <span>
              <span className={styles.long}>Utiliser un objet</span>
              <span className={styles.court}>Objet</span>
            </span>
            <small>{coutObjets === null ? 'aucun' : `${coutObjets} ⚡`}</small>
          </button>
          <button
            type="button"
            className={styles.finTour}
            data-guide="fin-tour"
            onClick={() => jouer(finirTour(partie))}
            title={posee ? `Plateau vide : ${posee.nom} sera posée d’office en défense` : undefined}
          >
            Fin du tour
            {posee && <small> · {posee.nom} posée d’office</small>}
          </button>
        </div>
      </>
    );
  }

  return (
    <div className={styles.partie} data-tour={enCours ? partie.tour : undefined}>
      {/* ---------- Bot ---------- */}
      <div className={styles.bandeau} data-camp="bot" data-actif={partie.tour === 'bot' && enCours}>
        <span className={styles.qui}>{campagne ? campagne.adversaire.nom : 'Bot'}</span>
        <span className={styles.eclairs}>{bot.eclairs} <Icone nom="eclair" /></span>
        <span className={styles.compte}>
          Main {bot.main.length} · Détruites {bot.cimetiere.length}
          {bot.objets.length > 0 && ` · Objets ${bot.objets.length}${etoilesDans(bot, bot.objets[0]!) > 0 ? ` (${etoilesDans(bot, bot.objets[0]!)} ★)` : ''}`}
        </span>
        {surPlateau(bot).some((c) => c.piege) && <span className={styles.gel}>Une carte piégée</span>}
        {bot.gel > 0 && <span className={styles.gel}>Sans ⚡ : {pluriel(bot.gel, 'tour')}</span>}
        {enPlacement && <span className={`${styles.compte} ${styles.long}`}>prépare son placement…</span>}
        <div className={styles.mainBot} aria-label={`${bot.main.length} cartes en main`}>
          {bot.main.map((c) => (
            <DosCarte key={c.uid} />
          ))}
        </div>
      </div>
      <div className={styles.camp}>
        {rangee([...bot.attaquants, ...bot.usines], 'bot', 'attaquant')}
        {rangee(bot.defenseurs, 'bot', 'defenseur')}
      </div>

      {enCours && <Annonce key={numero} texte={tourJoueur ? 'À vous !' : 'À l’adversaire'} camp={partie.tour} />}

      {/* ---------- Milieu : tour, minuteur et dernier coup ---------- */}
      <div className={styles.milieu} data-camp={enCours ? partie.tour : undefined}>
        <p className={styles.tour}>
          {enPlacement ? 'Placement' : !enCours ? 'Partie terminée' : tourJoueur ? 'Votre tour' : 'Tour du bot'}
          {enCours && !entrainement && <Chrono key={numero} onFin={tempsEcoule} pause={aide} />}
          {mortSubite && enCours && <span className={styles.mortSubite}>Mort subite</span>}
          {!mortSubite && enCours && (
            <span className={styles.manche}>Manche {Math.ceil(numero / 2)}</span>
          )}
        </p>
        <div className={styles.journaux}>
          <p key={partie.journal.length + (partie.journal[0] ?? '')} className={styles.journal} aria-live="polite">
            {partie.journal[0]}
          </p>
          {recapBot.length > 0 ? (
            <button type="button" className={styles.recap} onClick={() => setAide(true)} title="Voir tout l’historique">
              <span>
                <strong>Le bot a joué :</strong> {recapBot.join(' · ')}
              </span>
            </button>
          ) : tourAvant?.camp === 'bot' ? (
            <p className={`${styles.journalAvant} ${styles.long}`}>Le bot n’a rien fait à son tour.</p>
          ) : (
            partie.journal[1] && <p className={`${styles.journalAvant} ${styles.long}`}>{partie.journal[1]}</p>
          )}
        </div>
      </div>

      {/* ---------- Joueur ---------- */}
      <div className={styles.camp}>
        {rangee(moi.defenseurs, 'joueur', 'defenseur')}
        {rangee([...moi.attaquants, ...moi.usines], 'joueur', 'attaquant')}
      </div>

      <div className={styles.bandeau} data-camp="joueur" data-actif={tourJoueur}>
        <span className={styles.qui}>Vous</span>
        <span className={styles.eclairs} data-guide="eclairs">
          {moi.eclairs} <Icone nom="eclair" />
        </span>
        <span className={styles.compte}>
          Détruites {moi.cimetiere.length}
          {moi.objets.length > 0 && ` · Objets ${moi.objets.length}`}
        </span>
        {moi.banque && <span className={styles.banque}>Pièces ×2</span>}
        <button type="button" className={styles.aideBouton} onClick={() => setAide(true)} aria-label="Aide et historique du combat">
          Aide<span className={styles.long}> et historique</span>
        </button>
        <button
          type="button"
          className={styles.quitterPartie}
          onClick={() => (classeeEnCours ? setAbandon(true) : onQuitter())}
          aria-label="Quitter la partie"
        >
          <span className={styles.long}>Quitter la partie</span>
          <span className={styles.court} aria-hidden="true">
            Quitter
          </span>
        </button>
      </div>

      <div className={styles.zones}>
        <div className={styles.main} aria-label="Votre main" data-guide="main">
          {moi.main.map((c) => maCarte(c, 'main'))}
          {moi.main.length === 0 && <p className={styles.vide}>Aucune carte en main.</p>}
        </div>
        {moi.cimetiere.length + moi.objetsMorts.length > 0 && (
          <div className={styles.cimetiere} aria-label="Votre défausse" data-guide="defausse">
            <span className={styles.etiquette}>Défausse</span>
            <div className={styles.cartes}>
              {moi.cimetiere.map((c) => maCarte(c, 'cimetiere'))}
              {moi.objetsMorts.map((id) => (
                <span key={id} className={styles.objetMort} role="img" aria-label={`${utilisableParId(id).nom}, objet utilisé`} title={`${utilisableParId(id).nom} : utilisé, perdu pour ce combat`}>
                  <SymboleObjet id={id} />
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className={styles.actions} aria-live="polite" data-guide-appui>
        {barre()}
      </div>

      {lancee && (
        <PileOuFace
          premier={lancee.tour}
          adversaire={campagne ? campagne.adversaire.nom : 'le bot'}
          onFin={() => {
            jouer(lancee);
            setLancee(null);
          }}
        />
      )}

      {entrainement && (enCours || enPlacement) && (
        <Guide
          partie={partie}
          placement={placement}
          aPlacer={aPlacer}
          mode={mode}
          onEtape={setEtapeGuide}
          onPasser={() => {
            noterGuide(true);
            onQuitter();
          }}
        />
      )}

      {aide && (
        <AideCombat partie={partie} adversaire={campagne ? campagne.adversaire.nom : 'Le bot'} onFermer={() => setAide(false)} />
      )}

      {(abandon || navigation.state === 'blocked') && classeeEnCours && (
        <Confirmation
          titre="Quitter la partie ?"
          libelleConfirmer="Quitter et perdre"
          danger
          onAnnuler={() => {
            setAbandon(false);
            if (navigation.state === 'blocked') navigation.reset();
          }}
          onConfirmer={() => {
            // La défaite part en arrière-plan : on quitte tout de suite, quoi qu'il arrive à l'envoi.
            setAbandon(false);
            try {
              abandonner();
            } finally {
              if (navigation.state === 'blocked') navigation.proceed();
              else onQuitter();
            }
          }}
        >
          <p>
            Si vous quittez maintenant, la partie est comptée comme une défaite :{' '}
            <strong>
              <Icone nom="trophee" />{' '}
              {textePerteTrophees(
                tropheesDefaite(perdues, adversesVivantes),
                tropheesJoueur(obtenirDonnees().victoires, obtenirDonnees().defaites),
              )}
            </strong>
            .
          </p>
          <p>Recharger ou fermer la page compte aussi comme une défaite.</p>
        </Confirmation>
      )}

      {partie.vainqueur && campagne && (
        <FinNiveau
          gagne={partie.vainqueur === 'joueur'}
          raison={partie.raison}
          detruites={partie.cotes.joueur.cimetiere.length}
          campagne={campagne}
          banque={partie.cotes.joueur.banque}
          inde={talentsVictoire(partie).inde}
          onQuitter={onQuitter}
          onRetenir={setRetenu}
        />
      )}
      {partie.vainqueur && entrainement && (
        <FinEntrainement gagne={partie.vainqueur === 'joueur'} raison={partie.raison} onQuitter={onQuitter} />
      )}
      {partie.vainqueur && !campagne && !entrainement && (
        <FinDePartie
          gagne={partie.vainqueur === 'joueur'}
          raison={partie.raison}
          jeton={jeton}
          cartes={deck.length}
          survivantes={survivantes(partie.cotes.joueur)}
          battues={partie.cotes.bot.cimetiere.length}
          perdues={partie.cotes.joueur.cimetiere.length}
          adversesVivantes={survivantes(partie.cotes.bot)}
          banque={partie.cotes.joueur.banque}
          {...talentsVictoire(partie)}
          onQuitter={onQuitter}
          onRetenir={setRetenu}
        />
      )}
    </div>
  );
}
