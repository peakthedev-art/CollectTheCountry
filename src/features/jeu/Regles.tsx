import { useState, type ReactNode } from 'react';
import { COUT_CONTINENT, COUT_OBJET, ETOILES_OBJET_MAX, OBJETS_PAR_PARTIE, RENFORT_CONTINENT } from '@/entities/pays';
import { BUDGET_DECK, CARTES_PLACEMENT, COUT_PLACEMENT_MAX } from '@/entities/joueur/deck';
import { CARTES_PAR_DECK, noterGuide } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';
import {
  BONUS_SECOND,
  COUT_ATTAQUE,
  COUT_DEPLACEMENT,
  COUT_REVIVRE,
  COUT_SOIN,
  DEFENSE_MIN,
  DEFENSEURS_MAX,
  DUREE_TOUR,
  ECLAIRS_DEPART,
  gainDuTour,
  GAIN_MAX,
} from './moteur';
import { Icone } from '@/shared/Icone';
import { SymboleObjet } from '@/entities/pays/SymboleObjet';
import styles from './Regles.module.css';

type Fiche = { icone: ReactNode; titre: string; texte: ReactNode };

const FICHES: readonly Fiche[] = [
  {
    icone: <Icone nom="cartes" taille="1em" />,
    titre: 'Votre deck',
    texte: (
      <>
        {CARTES_PAR_DECK} cartes pour {BUDGET_DECK} ⚡ au plus. Une carte coûte selon sa rareté : Commun 1, Rare 2, Epic 4,
        Légendaire 6, Mythique 9, Ultime 12, Continent {COUT_CONTINENT}. Trois pays d’un même continent gagnent +10 % de pouvoir.
      </>
    ),
  },
  {
    icone: <Icone nom="cible" taille="1em" />,
    titre: 'Le placement',
    texte: (
      <>
        Avant le premier tour, chacun pose gratuitement un défenseur et un attaquant à {COUT_PLACEMENT_MAX} ⚡ ou moins
        (il en faut {CARTES_PLACEMENT} dans le deck). Puis pile ou face : face, vous commencez ; pile, c’est l’adversaire. Le second reçoit{' '}
        {BONUS_SECOND} ⚡ de plus.
      </>
    ),
  },
  {
    icone: <Icone nom="eclair" taille="1em" />,
    titre: 'Les éclairs',
    texte: (
      <>
        Premier tour : {ECLAIRS_DEPART} ⚡. Ensuite +{gainDuTour(2)}, +{gainDuTour(3)}, +{gainDuTour(4)}, puis +{GAIN_MAX}{' '}
        à chaque tour : il y a toujours de quoi agir. Les éclairs non dépensés se gardent.
      </>
    ),
  },
  {
    icone: <Icone nom="epees" taille="1em" />,
    titre: 'Votre tour',
    texte: (
      <>
        Enchaînez autant d’actions que vos éclairs le permettent : poser une carte (son coût), attaquer ({COUT_ATTAQUE} ⚡),
        soigner (+50 % de défense, {COUT_SOIN} ⚡), faire revivre une carte détruite une fois ({COUT_REVIVRE} ⚡), changer
        une carte de rangée ({COUT_DEPLACEMENT} ⚡), utiliser un objet ({COUT_OBJET} ⚡). Puis
        « Fin du tour ». Un tour dure {DUREE_TOUR / 1000} secondes au plus ; le minuteur s’arrête quand vous ouvrez l’aide.
      </>
    ),
  },
  {
    icone: <SymboleObjet id="O1" />,
    titre: 'Défendre et attaquer',
    texte: (
      <>
        Les défenseurs ({DEFENSEURS_MAX} au plus, même en changeant de rangée) protègent et n’attaquent pas. Les attaquants visent le défenseur de leur
        choix, ou un attaquant s’il n’y a plus de défenseur. Une attaque retire 50 à 100 % du pouvoir à la défense de la
        cible (au moins {DEFENSE_MIN}) ; à 0, la carte est détruite.
      </>
    ),
  },
  {
    icone: <SymboleObjet id="O9" />,
    titre: 'Les objets',
    texte: (
      <>
        Emportez {OBJETS_PAR_PARTIE} cartes objets au plus ; en campagne, le bot en reçoit autant, sauf aux premiers niveaux de la
        campagne. En utiliser un coûte toujours {COUT_OBJET} ⚡. Il finit ensuite dans la défausse, et rien ne peut l’en
        sortir. Une carte détruite perd ses bonus d’objets. De 0 à {ETOILES_OBJET_MAX} étoiles, un objet devient de plus en
        plus fort : améliorez-le sur sa page, dans l’album, avec des pièces et des doublons.
      </>
    ),
  },
  {
    icone: <SymboleObjet id="S1" />,
    titre: 'Les cartes spéciales',
    texte: (
      <>
        Elles ne se posent pas : elles s’utilisent comme un objet, une fois par combat, à leur propre coût en éclairs. Une
        carte spéciale prend les {OBJETS_PAR_PARTIE} places d’objets à elle seule. Terminez un puzzle pour en gagner une.
      </>
    ),
  },
  {
    icone: <Icone nom="monde" taille="1em" />,
    titre: 'Les cartes continent',
    texte: (
      <>
        Elles n’attaquent pas. Tant qu’une carte continent est sur votre plateau, vos pays de ce continent posés à côté
        d’elle ont +{RENFORT_CONTINENT * 100} % d’attaque et de défense. Si elle est détruite, ce renfort disparaît mais
        les dégâts reçus restent : un pays qui ne tenait que grâce à lui est détruit aussi.
      </>
    ),
  },
  {
    icone: <Icone nom="pose" taille="1em" />,
    titre: 'Plateau vide',
    texte: (
      <>
        Personne ne finit son tour sans carte sur le plateau : la moins chère de la main est posée d’office en défense. Si
        aucune n’est abordable, la moins chère coûte simplement les éclairs qui restent (prix en vert).
      </>
    ),
  },
  {
    icone: <Icone nom="crane" taille="1em" />,
    titre: 'La mort subite',
    texte: <>À partir de la 11e manche : plus de soins, et les dégâts des attaques sont doublés. Une partie finit toujours.</>,
  },
  {
    icone: <Icone nom="trophee" taille="1em" />,
    titre: 'Victoire et trophées',
    texte: (
      <>
        Gagnez en détruisant les {CARTES_PAR_DECK} cartes adverses, ou quand l’adversaire n’a plus rien à poser. Victoire :
        +1 trophée par carte adverse détruite, +2 par carte à vous en vie. Défaite ou abandon : −1 par carte perdue, −2 par
        carte adverse en vie (jamais sous 0).
      </>
    ),
  },
];

/** Règles du combat en fiches courtes, à faire défiler. */
export function Regles() {
  const { guideVu } = useJoueur();
  const [index, setIndex] = useState(0);
  const fiche = FICHES[index]!;
  return (
    <div className={styles.regles}>
      <div className={styles.fiche} aria-live="polite">
        <span className={styles.icone} aria-hidden="true">
          {fiche.icone}
        </span>
        <div>
          <h3>
            {index + 1}. {fiche.titre}
          </h3>
          <p>{fiche.texte}</p>
        </div>
      </div>
      <div className={styles.navigation}>
        <button type="button" onClick={() => setIndex((i) => i - 1)} disabled={index === 0}>
          ← Précédente
        </button>
        <div className={styles.points} role="group" aria-label="Fiches des règles">
          {FICHES.map((f, i) => (
            <button
              key={f.titre}
              type="button"
              aria-label={`Fiche ${i + 1} : ${f.titre}`}
              aria-current={i === index || undefined}
              onClick={() => setIndex(i)}
            />
          ))}
        </div>
        <button type="button" onClick={() => setIndex((i) => i + 1)} disabled={index === FICHES.length - 1}>
          Suivante →
        </button>
      </div>
      {guideVu ? (
        <button type="button" className={styles.guide} onClick={() => noterGuide(false)}>
          Refaire l’entraînement guidé
        </button>
      ) : (
        <p className={styles.guideActif} role="status">
          <span aria-hidden="true">✓</span> Votre prochaine partie contre le bot sera l’entraînement guidé.{' '}
          <button type="button" className={styles.guide} onClick={() => noterGuide(true)}>
            Annuler
          </button>
        </p>
      )}
    </div>
  );
}
