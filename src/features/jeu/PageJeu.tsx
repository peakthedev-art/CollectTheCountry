import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import page from '@/shared/Page.module.css';
import { COUT_ECLAIRS, nomRarete, paysParId, rareteDe, type Pays } from '@/entities/pays';
import { paysPossedes } from '@/entities/joueur/collection';
import { CARTES_PAR_DECK, choisirDeck, NOMBRE_DECKS } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { COUT_ATTAQUE, COUT_REVIVRE, COUT_SOIN, DEFENSEURS_MAX, DUREE_TOUR, ECLAIRS_DEPART, GAIN_MAX, GAIN_MIN } from './moteur';
import { Partie } from './Partie';
import styles from './PageJeu.module.css';

/** Jouer : menu (choix du deck, règles) puis partie contre le bot. */
export function PageJeu() {
  const { ouvertures, decks, deckActif } = useJoueur();
  const [enPartie, setEnPartie] = useState<{ numero: number; deck: Pays[] } | null>(null);

  const possedes = useMemo(() => paysPossedes(ouvertures), [ouvertures]);
  const cartesDe = (i: number) =>
    (decks[i] ?? [])
      .filter((id) => possedes.has(id))
      .map((id) => paysParId(id))
      .filter((p): p is Pays => p !== undefined);
  const deck = cartesDe(deckActif);
  const valide = deck.length === CARTES_PAR_DECK;

  if (enPartie) {
    return <Partie key={enPartie.numero} deck={enPartie.deck} onQuitter={() => setEnPartie(null)} />;
  }

  return (
    <>
      <h1 className={page.titre}>Jouer</h1>
      <p className={page.intro}>Affrontez le bot avec un deck de {CARTES_PAR_DECK} cartes. Prototype : vos retours sont bienvenus !</p>

      <section className={page.encart} aria-labelledby="titre-deck-partie">
        <h2 id="titre-deck-partie">Votre deck</h2>
        <div className={styles.choixDeck} role="radiogroup" aria-label="Deck utilisé">
          {Array.from({ length: NOMBRE_DECKS }, (_, i) => {
            const n = cartesDe(i).length;
            return (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={deckActif === i}
                className={styles.ongletDeck}
                onClick={() => choisirDeck(i)}
              >
                Deck {i + 1}
                <small>{n === CARTES_PAR_DECK ? 'Prêt' : `${n}/${CARTES_PAR_DECK}`}</small>
              </button>
            );
          })}
        </div>

        <ul className={styles.apercu}>
          {Array.from({ length: CARTES_PAR_DECK }, (_, j) => {
            const p = deck[j];
            if (!p) {
              return <li key={j} className={styles.vide} aria-label="Emplacement vide" />;
            }
            const rarete = rareteDe(p.pouvoir, p.defense);
            return (
              <li key={p.id} data-rarete={rarete}>
                <img src={`/drapeaux/${p.code}.svg`} alt="" />
                <strong>{p.nom}</strong>
                <span>
                  {nomRarete(rarete)} · {COUT_ECLAIRS[rarete]} ⚡
                </span>
                <span>
                  ⚔ {p.pouvoir} · 🛡 {p.defense}
                </span>
              </li>
            );
          })}
        </ul>

        {valide ? (
          <button
            type="button"
            className={styles.lancer}
            onClick={() => setEnPartie({ numero: Date.now(), deck })}
          >
            Lancer une partie
          </button>
        ) : (
          <p className={styles.invalide} role="status">
            Ce deck n’a que {deck.length} carte{deck.length > 1 ? 's' : ''} sur {CARTES_PAR_DECK} : impossible de lancer
            une partie. <Link to="/parametres">Composer mes decks</Link>
          </p>
        )}
        {valide && (
          <p className={styles.lienDecks}>
            <Link to="/parametres">Modifier mes decks</Link>
          </p>
        )}
      </section>

      <section className={page.encart} aria-labelledby="titre-regles">
        <h2 id="titre-regles">Règles</h2>
        <ul className={styles.regles}>
          <li>
            Chaque joueur commence avec ses {CARTES_PAR_DECK} cartes en main et {ECLAIRS_DEPART} ⚡. Le premier joueur
            est tiré au sort.
          </li>
          <li>
            Votre premier tour se joue avec ces {ECLAIRS_DEPART} ⚡ ; ensuite, chaque tour commence par +{GAIN_MIN} à{' '}
            {GAIN_MAX} ⚡. Les éclairs non dépensés se gardent.
          </li>
          <li>
            Pendant votre tour, enchaînez autant d’actions que vos éclairs le permettent :
            <ul>
              <li>poser une carte : Commun 1, Rare 2, Epic 4, Légendaire 6, Mythique 9, Ultime 12 ⚡ ;</li>
              <li>attaquer avec un attaquant : {COUT_ATTAQUE} ⚡ ;</li>
              <li>soigner une carte du plateau (défense au maximum) : {COUT_SOIN} ⚡ ;</li>
              <li>faire revivre une carte détruite (elle revient en main) : {COUT_REVIVRE} ⚡.</li>
            </ul>
          </li>
          <li>
            Appuyez sur « OK » quand vous avez fini. Un tour dure {DUREE_TOUR / 1000} secondes au plus : ensuite, la
            main passe.
          </li>
          <li>
            <strong>Défenseurs</strong> (devant, {DEFENSEURS_MAX} au plus) : ils n’attaquent pas, ils protègent.{' '}
            <strong>Attaquants</strong> (derrière) : ils visent le défenseur de leur choix ; sans défenseur, un attaquant
            adverse.
          </li>
          <li>
            Une attaque inflige de 1 au pouvoir de la carte, au hasard, retirés de la défense de la cible. À 0, la carte
            est détruite.
          </li>
          <li>
            Victoire : détruire les {CARTES_PAR_DECK} cartes adverses, ou que l’adversaire, ayant perdu une carte,
            n’ait plus rien sur le plateau sans pouvoir rien poser ni faire revivre au début de son tour.
          </li>
        </ul>
      </section>
    </>
  );
}
