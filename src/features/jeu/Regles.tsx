import { useState, type ReactNode } from 'react';
import { COUT_CONTINENT, COUT_OBJET, ETOILES_OBJET_MAX, ETOILES_ULTIME_MAX, OBJETS_PAR_PARTIE, RENFORT_CONTINENT, TROPHEES_TROISIEME_OBJET } from '@/entities/pays';
import { budgetDeck, CARTES_PLACEMENT, COUT_PLACEMENT_MAX } from '@/entities/joueur/deck';
import { CARTES_DEBUT, CARTES_MAX_PARTIE, TROPHEES_MAX, TROPHEES_SIXIEME_CARTE } from '@/entities/marche/trophees';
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
import { nombre } from '@/shared/format';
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
        {CARTES_DEBUT} cartes pour {budgetDeck(CARTES_DEBUT)} ⚡ au plus, puis {CARTES_MAX_PARTIE} cartes pour {budgetDeck(CARTES_MAX_PARTIE)} ⚡ dès que
        vous avez atteint {nombre(TROPHEES_SIXIEME_CARTE)} trophées ; le bot en a toujours autant. Une carte coûte selon sa rareté : Commun 1, Rare 2, Epic 4,
        Légendaire 6, Mythique 9, Ultime 12, Continent {COUT_CONTINENT}.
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
        Emportez {OBJETS_PAR_PARTIE} cartes objets au plus, et {OBJETS_PAR_PARTIE + 1} contre le bot dès que vous avez atteint{' '}
        {nombre(TROPHEES_TROISIEME_OBJET)} trophées ; le bot en a autant, sauf au début. En utiliser un coûte toujours {COUT_OBJET} ⚡. Il finit ensuite dans la défausse, et rien ne peut l’en
        sortir. Une carte détruite perd ses bonus d’objets. De 0 à {ETOILES_OBJET_MAX} étoiles, un objet devient de plus en
        plus fort : améliorez-le sur sa page, dans l’album, avec des pièces et des doublons.
      </>
    ),
  },
  {
    icone: <SymboleObjet id="O12" />,
    titre: 'Usines et effets',
    texte: (
      <>
        Une usine se pose en attaque et agit au début de vos tours, puis disparaît ; l’adversaire peut l’abattre comme un attaquant. Elle
        ne compte pas comme une carte en vie. Sur une carte : ✕ rouge, elle ne peut pas attaquer ; ✕ bleu, elle ne peut ni bouger ni être
        soignée ; en vert, la défense que le gaz lui prend à chaque tour ; ↩, votre piège, que le bot ne voit pas.
      </>
    ),
  },
  {
    icone: <SymboleObjet id="S1" />,
    titre: 'Les cartes spéciales',
    texte: (
      <>
        Elles ne se posent pas : elles s’utilisent comme un objet, une fois par combat, à leur propre coût en éclairs. Une
        carte spéciale prend 2 places d’objets à elle seule. Terminez un puzzle pour en gagner une.
      </>
    ),
  },
  {
    icone: <Icone nom="monde" taille="1em" />,
    titre: 'Les cartes continent',
    texte: (
      <>
        Elles n’attaquent pas. Tant qu’une carte continent est sur votre plateau, vos pays et capitales de ce continent posés à côté
        d’elle ont +{RENFORT_CONTINENT * 100} % d’attaque et de défense. Si elle est détruite, ce renfort disparaît mais
        les dégâts reçus restent : un pays qui ne tenait que grâce à lui est détruit aussi.
      </>
    ),
  },
  {
    icone: <Icone nom="etoile" taille="1em" />,
    titre: 'Les talents',
    texte: (
      <>
        Une carte Ultime gagne de 1 à {ETOILES_ULTIME_MAX} étoiles sur sa page, avec des pièces et des doublons. Elle a alors un talent :
        défense, attaque, éclairs, pièces, trophées ou pack en plus, selon la carte. Il agit tout seul, mais seulement tant qu’elle est en vie sur
        le plateau. Si elle est détruite, les points donnés disparaissent et les dégâts reçus restent.
      </>
    ),
  },
  {
    icone: <Icone nom="pose" taille="1em" />,
    titre: 'Plateau vide',
    texte: (
      <>
        Si votre plateau est vide et qu’il vous reste des cartes en main, posez-en une d’abord : pas d’objet ni de carte à
        faire revivre avant. Personne ne finit son tour sans carte sur le plateau : la moins chère de la main est posée d’office en défense. Si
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
        Gagnez en détruisant toutes les cartes adverses, ou quand l’adversaire n’a plus rien à poser. Victoire :
        +1 trophée par carte adverse détruite, +2 par carte à vous en vie. Défaite ou abandon : −1 par carte perdue, −2 par
        carte adverse en vie. Le total va de 0 à {nombre(TROPHEES_MAX)} trophées, le maximum pour l’instant.
      </>
    ),
  },
];

/** Règles du combat en fiches courtes, à faire défiler ; `onTuto` lance l'entraînement guidé. */
export function Regles({ onTuto }: { onTuto: () => void }) {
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
      <button type="button" className={styles.tuto} onClick={onTuto}>
        <Icone nom="cible" /> Jouer le tuto
      </button>
    </div>
  );
}
