import { useEffect, useState } from 'react';
import { COUT_PLACEMENT_MAX } from '@/entities/joueur/deck';
import { COUT_ATTAQUE, COUT_REVIVRE, COUT_SOIN, gainDuTour, GAIN_MAX, type Partie } from './moteur';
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
/** Placement fait (ou déjà passé : la partie a commencé pendant qu'on lisait). */
const placementFini = ({ placement, partie }: Contexte) =>
  (placement.defenseur !== null && placement.attaquant !== null) || partie.phase === 'jeu';

/**
 * Le tuto, dans l'ordre : d'abord les éclairs et le principe du jeu, puis le placement, une attaque,
 * la fin du tour, le tour du bot ; ensuite le joueur finit seul.
 */
const ETAPES: readonly Etape[] = [
  {
    id: 'bienvenue',
    titre: 'Votre premier combat',
    texte: () =>
      'Un entraînement contre un bot très faible : rien à gagner, rien à perdre. Le but : détruire les 5 cartes du bot. Je vous guide pas à pas.',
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
    id: 'poser',
    titre: 'Poser une carte',
    texte: (c) =>
      `Il vous reste ${c.partie.cotes.joueur.eclairs} ⚡. « Poser une carte » met une carte de votre main sur le plateau, pour son coût. Vous pouvez aussi garder vos éclairs pour le tour suivant.`,
    cible: () => 'poser',
    quand: tourJoueur,
  },
  {
    id: 'fin',
    titre: 'Finir son tour',
    texte: () => 'Quand vous avez fini, touchez « OK, fin du tour ». La main passe au bot.',
    cible: () => 'fin-tour',
    quand: (c) => tourJoueur(c) && c.mode === null,
    faite: (c) => c.partie.tour === 'bot',
  },
  {
    id: 'bot',
    titre: 'Le tour du bot',
    texte: () =>
      'Le bot joue à son tour : il annonce chacune de ses actions en bas de l’écran, et les cartes concernées s’allument.',
    faite: (c) => c.partie.tour === 'joueur',
  },
  {
    id: 'seul',
    titre: 'À vous de finir !',
    texte: () =>
      `Nouveau tour : vos éclairs ont augmenté. Deux actions de plus : soigner une carte (${COUT_SOIN} ⚡) et faire revivre une carte détruite (${COUT_REVIVRE} ⚡). Détruisez les 5 cartes du bot !`,
    cible: () => 'eclairs',
    quand: tourJoueur,
  },
];

/** Position de l'élément ciblé à l'écran (suivie à chaque image : le plateau bouge avec les animations). */
function useRectangle(cible: string | null): DOMRect | null {
  const [rect, setRect] = useState<DOMRect | null>(null);
  useEffect(() => {
    let image = 0;
    const suivre = () => {
      const el = cible ? document.querySelector(`[data-guide="${cible}"]`) : null;
      const r = el?.getBoundingClientRect() ?? null;
      setRect((avant) =>
        avant === r ||
        (avant && r && avant.x === r.x && avant.y === r.y && avant.width === r.width && avant.height === r.height)
          ? avant
          : r,
      );
      image = requestAnimationFrame(suivre);
    };
    image = requestAnimationFrame(suivre);
    return () => {
      cancelAnimationFrame(image);
    };
  }, [cible]);
  return rect;
}

const MARGE = 8;
const LARGEUR_BULLE = 360;

/** Tuto pas à pas : surbrillance de l'élément à utiliser, flèche, et bulle d'explication. */
export function Guide({ onPasser, ...contexte }: Contexte & { onPasser: () => void }) {
  const [index, setIndex] = useState(0);
  const etape = ETAPES[index];
  // Étape d'action faite : on passe à la suite (mise à jour pendant le rendu, sans effet).
  if (etape?.faite?.(contexte)) setIndex(index + 1);
  const visible = etape !== undefined && !etape.faite?.(contexte) && (etape.quand?.(contexte) ?? true);
  const cible = visible ? (etape.cible?.(contexte) ?? null) : null;
  const rect = useRectangle(cible);
  if (!visible) return null;

  const hauteur = window.innerHeight;
  const largeur = window.innerWidth;
  const zone = rect && cible ? rect : null;
  // Bulle sous la cible s'il y a la place, sinon au-dessus ; sans cible, au centre.
  const dessous = zone ? zone.bottom + 230 < hauteur || zone.top < hauteur / 2 : false;
  const largeurBulle = Math.min(LARGEUR_BULLE, largeur - 2 * MARGE);
  const gauche = zone
    ? Math.min(Math.max(MARGE, zone.left + zone.width / 2 - largeurBulle / 2), largeur - largeurBulle - MARGE)
    : (largeur - largeurBulle) / 2;
  const positionBulle = zone
    ? dessous
      ? { top: Math.min(zone.bottom + 46, hauteur - 160), left: gauche }
      : { bottom: Math.min(hauteur - zone.top + 46, hauteur - 160), left: gauche }
    : { top: '30%', left: gauche };
  const derniere = index === ETAPES.length - 1;

  return (
    <div className={styles.guide}>
      {zone ? (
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
              top: dessous ? zone.bottom + MARGE + 2 : zone.top - MARGE - 38,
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
        className={styles.bulle}
        style={{ ...positionBulle, width: largeurBulle }}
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
