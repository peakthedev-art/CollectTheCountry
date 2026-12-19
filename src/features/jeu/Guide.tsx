import { useState } from 'react';
import { noterGuide } from '@/entities/joueur/store';
import { COUT_PLACEMENT_MAX } from '@/entities/joueur/deck';
import { COUT_ATTAQUE, type Partie } from './moteur';
import styles from './Guide.module.css';

type Etape = {
  titre: string;
  texte: string;
  /** L'étape ne s'affiche qu'à ce moment de la partie. */
  quand: (p: Partie) => boolean;
};

const tourDuJoueur = (p: Partie) => p.phase === 'jeu' && p.vainqueur === null && p.tour === 'joueur';

const ETAPES: readonly Etape[] = [
  {
    titre: 'Le placement',
    texte: `Avant de commencer, choisissez dans votre main un défenseur et un attaquant à ${COUT_PLACEMENT_MAX} ⚡ ou moins : ils sont posés gratuitement.`,
    quand: (p) => p.phase === 'placement',
  },
  {
    titre: 'Les éclairs ⚡',
    texte:
      'Chaque action coûte des éclairs : votre réserve est affichée à côté de « Vous ». Ce qui n’est pas dépensé se garde pour le tour suivant.',
    quand: tourDuJoueur,
  },
  {
    titre: 'Attaquer',
    texte: `« Attaquer » (${COUT_ATTAQUE} ⚡) : choisissez l’un de vos attaquants, puis une carte adverse qui brille. Les défenseurs adverses passent en premier.`,
    quand: tourDuJoueur,
  },
  {
    titre: 'Poser une carte',
    texte:
      '« Poser une carte » : prenez une carte de votre main et placez-la en défense (elle protège) ou en attaque (elle frappe). Son coût est en haut à droite.',
    quand: tourDuJoueur,
  },
  {
    titre: 'Finir son tour',
    texte:
      'Quand vous avez fini, appuyez sur « OK, fin du tour ». Le bot joue ensuite ; ses actions s’affichent au milieu du plateau.',
    quand: tourDuJoueur,
  },
  {
    titre: 'À vous de jouer !',
    texte:
      'Détruisez les 5 cartes adverses pour gagner. Pendant cette partie guidée, pas de minuteur : prenez votre temps. Les règles détaillées sont dans « Jouer ».',
    quand: tourDuJoueur,
  },
];

/** Bulles d'aide de la première partie : une étape à la fois, au bon moment. */
export function Guide({ partie }: { partie: Partie }) {
  const [index, setIndex] = useState(0);
  const etape = ETAPES[index];
  if (!etape || !etape.quand(partie)) return null;
  const derniere = index === ETAPES.length - 1;
  return (
    <div className={styles.bulle} role="dialog" aria-modal="false" aria-labelledby="titre-guide">
      <p className={styles.etape}>
        Partie guidée · {index + 1} / {ETAPES.length}
      </p>
      <h2 id="titre-guide">{etape.titre}</h2>
      <p>{etape.texte}</p>
      <div className={styles.boutons}>
        {!derniere && (
          <button type="button" className={styles.passer} onClick={() => noterGuide(true)}>
            Passer le guide
          </button>
        )}
        <button
          type="button"
          className={styles.compris}
          onClick={() => (derniere ? noterGuide(true) : setIndex(index + 1))}
        >
          {derniere ? 'C’est parti' : 'Compris'}
        </button>
      </div>
    </div>
  );
}
