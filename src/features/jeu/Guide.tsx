import { useEffect, useRef, useState, type RefObject } from 'react';
import { COUT_OBJET, OBJETS_PAR_PARTIE } from '@/entities/pays';
import { COUT_PLACEMENT_MAX } from '@/entities/joueur/deck';
import { CARTES_DEBUT } from '@/entities/marche/trophees';
import { COUT_ATTAQUE, COUT_REVIVRE, COUT_SOIN, forceObjet, gainDuTour, GAIN_MAX, type Partie } from './moteur';
import type { Mode } from './Partie';
import styles from './Guide.module.css';

/** Ce que le guide sait de la partie pour choisir et valider ses étapes. */
type Contexte = {
  partie: Partie;
  placement: { defenseur: string | null; attaquant: string | null };
  aPlacer: string | null;
  mode: Mode;
};

type Etape = {
  id: string;
  titre: string;
  texte: (c: Contexte) => string;
  /** Élément mis en surbrillance (attribut data-guide), selon le moment ; aucun : bulle au centre. */
  cible?: (c: Contexte) => string | null;
  /** L'étape ne s'affiche qu'à ce moment (sinon le guide attend, par ex. pendant le tour du bot). */
  quand?: (c: Contexte) => boolean;
  /** Étape d'action : passée dès que le joueur l'a faite. Sans elle, un bouton « Suivant ». */
  faite?: (c: Contexte) => boolean;
};

const tourJoueur = ({ partie: p }: Contexte) => p.phase === 'jeu' && p.vainqueur === null && p.tour === 'joueur';
const enPlacement = ({ partie: p }: Contexte) => p.phase === 'placement';
const attaqueFaite = ({ partie: p }: Contexte) => p.dernierCoup?.camp === 'joueur' && p.dernierCoup.type === 'attaque';
const objetUtilise = ({ partie: p }: Contexte) => p.cotes.joueur.objetsMorts.length > 0;
/** Rangée où viser une carte de ce camp : la défense d'abord, l'attaque si elle est vide. */
const rangeeOccupee = ({ partie: p }: Contexte, camp: 'joueur' | 'bot') =>
  p.cotes[camp].defenseurs.length > 0 ? `defenseur-${camp}` : `attaquant-${camp}`;
/** Placement fait (ou déjà passé : la partie a commencé pendant qu'on lisait). */
const placementFini = ({ placement, partie }: Contexte) =>
  (placement.defenseur !== null && placement.attaquant !== null) || partie.phase === 'jeu';

/**
 * Le tuto, dans l'ordre : d'abord les éclairs et le principe du jeu, puis le placement, une attaque,
 * un objet, la fin du tour, le tour du bot ; ensuite le joueur finit seul.
 */
const ETAPES: readonly Etape[] = [
  {
    id: 'bienvenue',
    titre: 'Le tuto',
    texte: () =>
      `Un entraînement contre un bot très faible : rien à gagner, rien à perdre. Je vous prête un deck tout prêt. Le but : détruire les ${CARTES_DEBUT} cartes du bot. Je vous guide pas à pas.`,
  },
  {
    id: 'eclairs',
    titre: 'Les éclairs ⚡',
    texte: () =>
      `Votre énergie. Chaque action coûte des éclairs : poser une carte, attaquer… Vous commencez avec 5 ⚡, puis chaque tour en rapporte : +${gainDuTour(2)}, +${gainDuTour(3)}, +${gainDuTour(4)}, puis +${GAIN_MAX}. Ce que vous ne dépensez pas se garde.`,
    cible: () => 'eclairs',
  },
  {
    id: 'cartes',
    titre: 'Vos cartes',
    texte: () =>
      'En haut à droite : le coût en ⚡ pour poser la carte. ⚔ l’attaque : les dégâts qu’elle inflige. 🛡 la défense : ses points de vie.',
    cible: () => 'main',
  },
  {
    id: 'rangees',
    titre: 'Défense et attaque',
    texte: () =>
      'Deux rangées. Les défenseurs protègent : l’adversaire doit les détruire avant de toucher vos attaquants. Les attaquants frappent les cartes adverses.',
    cible: () => 'defenseur-joueur',
  },
  {
    id: 'choisir',
    titre: 'Placement gratuit',
    texte: () =>
      `Avant le premier tour, vous posez gratuitement 1 défenseur et 1 attaquant. Touchez une carte de votre main à ${COUT_PLACEMENT_MAX} ⚡ ou moins (elles brillent).`,
    cible: () => 'main',
    quand: enPlacement,
    faite: (c) => c.aPlacer !== null || placementFini(c),
  },
  {
    id: 'placer',
    titre: 'Où la placer ?',
    texte: (c) =>
      c.aPlacer
        ? 'Choisissez « En défense » ou « En attaque ».'
        : 'Choisissez maintenant une autre carte qui brille pour l’autre poste.',
    cible: (c) => (c.aPlacer ? 'placement' : 'main'),
    quand: enPlacement,
    faite: placementFini,
  },
  {
    id: 'commencer',
    titre: 'C’est prêt',
    texte: () => 'Votre défenseur et votre attaquant sont en place. Lancez le combat ! (Toucher une carte posée la reprend en main.)',
    cible: () => 'commencer',
    quand: enPlacement,
    faite: (c) => c.partie.phase === 'jeu',
  },
  {
    id: 'tour',
    titre: 'À vous de jouer',
    texte: (c) =>
      `C’est votre tour, vous avez ${c.partie.cotes.joueur.eclairs} ⚡. Enchaînez autant d’actions que vos éclairs le permettent.`,
    cible: () => 'eclairs',
    quand: tourJoueur,
  },
  {
    id: 'attaquer',
    titre: 'Attaquer',
    texte: () => `Une attaque coûte ${COUT_ATTAQUE} ⚡. Touchez « Attaquer ».`,
    cible: () => 'attaquer',
    quand: tourJoueur,
    faite: (c) => c.mode?.action === 'attaquer' || attaqueFaite(c),
  },
  {
    id: 'viser',
    titre: 'Choisir la cible',
    texte: (c) =>
      c.mode?.action === 'attaquer' && !c.mode.attaquant
        ? 'Touchez votre attaquant.'
        : c.mode?.action === 'attaquer'
          ? 'Touchez la carte du bot qui brille : ses défenseurs passent en premier.'
          : 'Touchez « Attaquer » pour viser une carte du bot.',
    cible: (c) =>
      c.mode?.action !== 'attaquer'
        ? 'attaquer'
        : !c.mode.attaquant
          ? 'attaquant-joueur'
          : c.partie.cotes.bot.defenseurs.length > 0
            ? 'defenseur-bot'
            : 'attaquant-bot',
    quand: tourJoueur,
    faite: attaqueFaite,
  },
  {
    id: 'degats',
    titre: 'Touché !',
    texte: () =>
      'Une attaque retire de 50 à 100 % de l’attaque ⚔ à la défense 🛡 de la cible. À 0, la carte est détruite.',
    cible: (c) => (c.partie.cotes.bot.defenseurs.length > 0 ? 'defenseur-bot' : 'attaquant-bot'),
    quand: tourJoueur,
  },
  {
    id: 'objets',
    titre: 'Utiliser un objet',
    texte: () =>
      `Les objets sont des coups spéciaux. Pour cet entraînement, je vous en prête deux : le Bouclier et le Missile. En utiliser un coûte ${COUT_OBJET} ⚡, juste ce qu’il vous reste. Touchez « Utiliser un objet ».`,
    cible: () => 'objet',
    quand: (c) => tourJoueur(c) && c.partie.cotes.joueur.eclairs >= COUT_OBJET,
    faite: (c) => c.mode?.action === 'objet' || objetUtilise(c),
  },
  {
    id: 'viser-objet',
    titre: 'Choisir l’objet et sa cible',
    texte: (c) => {
      if (c.mode?.action !== 'objet') return 'Touchez « Utiliser un objet » pour choisir.';
      if (c.mode.objet === null)
        return `Le Missile inflige ${forceObjet(c.partie.cotes.joueur, 'O3')} de dégâts à une carte adverse, le Bouclier ajoute ${forceObjet(c.partie.cotes.joueur, 'O1')} de défense à une des vôtres. Lequel ?`;
      return c.mode.objet === 'O3'
        ? 'Touchez la carte du bot à viser : le Missile atteint aussi un attaquant, même derrière un défenseur.'
        : 'Touchez votre carte à protéger, en défense ou en attaque.';
    },
    cible: (c) =>
      c.mode?.action !== 'objet'
        ? 'objet'
        : c.mode.objet === null
          ? 'choix-objet'
          : rangeeOccupee(c, c.mode.objet === 'O3' ? 'bot' : 'joueur'),
    quand: (c) => tourJoueur(c) && (c.mode?.action === 'objet' || c.partie.cotes.joueur.eclairs >= COUT_OBJET),
    faite: objetUtilise,
  },
  {
    id: 'objet-utilise',
    titre: 'Un objet, une fois par combat',
    texte: () =>
      `L’objet utilisé part dans la défausse jusqu’à la fin du combat, mais la carte reste dans votre collection. Les objets se trouvent dans les packs : choisissez-en jusqu’à ${OBJETS_PAR_PARTIE} dans « Jouer », avant de lancer une partie.`,
    cible: () => 'defausse',
    quand: tourJoueur,
  },
  {
    id: 'poser',
    titre: 'Poser une carte',
    texte: (c) =>
      `« Poser une carte » met une carte de votre main sur le plateau, pour son coût. Il vous reste ${c.partie.cotes.joueur.eclairs} ⚡ : s’il n’y en a pas assez, vous la poserez à un prochain tour.`,
    cible: () => 'poser',
    quand: tourJoueur,
  },
  {
    id: 'fin',
    titre: 'Finir son tour',
    texte: () => 'Quand vous avez fini, touchez « Fin du tour ». La main passe au bot.',
    cible: () => 'fin-tour',
    quand: (c) => tourJoueur(c) && c.mode === null,
    faite: (c) => c.partie.tour === 'bot',
  },
  {
    id: 'bot',
    titre: 'Le tour du bot',
    texte: () =>
      'Le bot joue à son tour : il annonce chacune de ses actions en bas de l’écran, et les cartes concernées s’allument. Il attend que vous touchiez « Suivant ». Au tour suivant, le résumé de ses actions reste affiché ; « Aide » montre l’historique complet et les coûts.',
  },
  {
    id: 'seul',
    titre: 'À vous de finir !',
    texte: () =>
      `Nouveau tour : vos éclairs ont augmenté. Deux actions de plus : soigner une carte (${COUT_SOIN} ⚡) et faire revivre une carte détruite (${COUT_REVIVRE} ⚡). Et il vous reste un objet. Si votre plateau se vide, posez d’abord une carte : le reste attend. Détruisez les ${CARTES_DEBUT} cartes du bot !`,
    cible: () => 'eclairs',
    quand: tourJoueur,
  },
];

type Mesures = { cible: DOMRect | null; appui: DOMRect | null; hauteurBulle: number; fenetre: { largeur: number; hauteur: number } };

const memeRect = (a: DOMRect | null, b: DOMRect | null) =>
  a === b || (a !== null && b !== null && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height);

/**
 * Position de l'élément ciblé et de la zone qui l'entoure (flèche et bulle restent hors d'elle, pour ne pas cacher
 * son texte), hauteur réelle de la bulle et taille de la fenêtre, suivies à chaque image
 * (le plateau bouge avec les animations, la bulle change de texte).
 */
function useMesures(cible: string | null, bulle: RefObject<HTMLDivElement | null>): Mesures {
  const [mesures, setMesures] = useState<Mesures>({
    cible: null,
    appui: null,
    hauteurBulle: 0,
    fenetre: { largeur: window.innerWidth, hauteur: window.innerHeight },
  });
  useEffect(() => {
    let image = 0;
    const suivre = () => {
      const el = cible ? document.querySelector(`[data-guide="${cible}"]`) : null;
      const r = el?.getBoundingClientRect() ?? null;
      const a = el?.closest('[data-guide-appui]')?.getBoundingClientRect() ?? r;
      const hauteurBulle = bulle.current?.offsetHeight ?? 0;
      const largeur = window.innerWidth;
      const hauteur = window.innerHeight;
      setMesures((m) =>
        memeRect(m.cible, r) && memeRect(m.appui, a) && m.hauteurBulle === hauteurBulle && m.fenetre.largeur === largeur && m.fenetre.hauteur === hauteur
          ? m
          : { cible: r, appui: a, hauteurBulle, fenetre: { largeur, hauteur } },
      );
      image = requestAnimationFrame(suivre);
    };
    image = requestAnimationFrame(suivre);
    return () => {
      cancelAnimationFrame(image);
    };
  }, [cible, bulle]);
  return mesures;
}

const MARGE = 8;
/** Place laissée entre la cible et la bulle pour la flèche. */
const ECART_FLECHE = 46;
const LARGEUR_BULLE = 360;

/** Tuto pas à pas : surbrillance de l'élément à utiliser, flèche, et bulle d'explication. */
export function Guide({ onPasser, onEtape, ...contexte }: Contexte & { onPasser: () => void; onEtape: (id: string | null) => void }) {
  const [index, setIndex] = useState(0);
  const bulle = useRef<HTMLDivElement>(null);
  const etape = ETAPES[index];
  // Étape d'action faite : on passe à la suite (mise à jour pendant le rendu, sans effet).
  if (etape?.faite?.(contexte)) setIndex(index + 1);
  const visible = etape !== undefined && !etape.faite?.(contexte) && (etape.quand?.(contexte) ?? true);
  const cible = visible ? (etape.cible?.(contexte) ?? null) : null;
  const idEtape = visible ? etape.id : null;
  useEffect(() => {
    onEtape(idEtape);
    return () => onEtape(null);
  }, [idEtape, onEtape]);
  const { cible: rect, appui, hauteurBulle, fenetre } = useMesures(cible, bulle);
  if (!visible) return null;

  const { largeur, hauteur } = fenetre;
  const zone = rect && cible ? rect : null;
  const bord = zone && { top: Math.min(zone.top, appui?.top ?? zone.top), bottom: Math.max(zone.bottom, appui?.bottom ?? zone.bottom) };
  const largeurBulle = Math.min(LARGEUR_BULLE, largeur - 2 * MARGE);
  const gauche = zone
    ? Math.min(Math.max(MARGE, zone.left + zone.width / 2 - largeurBulle / 2), largeur - largeurBulle - MARGE)
    : (largeur - largeurBulle) / 2;
  // La bulle va du côté de la cible où elle tient entière (sinon du côté le plus grand),
  // et reste toujours dans la fenêtre, quitte à recouvrir un peu la cible.
  const placeDessous = bord ? hauteur - bord.bottom - ECART_FLECHE - MARGE : 0;
  const placeDessus = bord ? bord.top - ECART_FLECHE - MARGE : 0;
  const dessous = zone ? hauteurBulle <= placeDessous || (hauteurBulle > placeDessus && placeDessous >= placeDessus) : false;
  const hautVoulu = bord
    ? dessous
      ? bord.bottom + ECART_FLECHE
      : bord.top - ECART_FLECHE - hauteurBulle
    : (hauteur - hauteurBulle) / 2;
  const haut = Math.max(MARGE, Math.min(hautVoulu, hauteur - hauteurBulle - MARGE));
  const positionBulle = { top: haut, left: gauche };
  const derniere = index === ETAPES.length - 1;

  return (
    <div className={styles.guide}>
      {zone && bord ? (
        <>
          <div
            className={styles.spot}
            style={{
              top: zone.top - MARGE,
              left: zone.left - MARGE,
              width: zone.width + 2 * MARGE,
              height: zone.height + 2 * MARGE,
            }}
            aria-hidden="true"
          />
          <svg
            className={styles.fleche}
            data-sens={dessous ? 'haut' : 'bas'}
            style={{
              left: zone.left + zone.width / 2 - 16,
              top: dessous ? bord.bottom + MARGE + 2 : bord.top - MARGE - 38,
            }}
            width="32"
            height="36"
            viewBox="0 0 32 36"
            aria-hidden="true"
          >
            <path d="M16 34V6M4 16 16 4l12 12" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </>
      ) : (
        <div className={styles.voile} aria-hidden="true" />
      )}

      <div
        key={etape.id}
        ref={bulle}
        className={styles.bulle}
        // Pas encore mesurée : invisible le temps d'une image, pour ne pas sauter.
        style={{ ...positionBulle, width: largeurBulle, visibility: hauteurBulle > 0 ? 'visible' : 'hidden' }}
        role="dialog"
        aria-modal="false"
        aria-labelledby="titre-guide"
      >
        <p className={styles.etape}>
          Entraînement · {index + 1} / {ETAPES.length}
        </p>
        <h2 id="titre-guide">{etape.titre}</h2>
        <p>{etape.texte(contexte)}</p>
        <div className={styles.boutons}>
          <button type="button" className={styles.passer} onClick={onPasser}>
            Passer le tuto
          </button>
          {!etape.faite && (
            <button type="button" className={styles.compris} onClick={() => setIndex(index + 1)} autoFocus>
              {derniere ? 'C’est parti !' : 'Suivant'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
