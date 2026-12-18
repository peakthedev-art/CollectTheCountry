import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import page from '@/shared/Page.module.css';
import { COUT_ECLAIRS, nomRarete, paysParId, rareteDe, type Pays } from '@/entities/pays';
import { demanderDebutNiveau, demanderPartie, type JetonNiveau, type JetonPartie } from '@/entities/joueur/api';
import { paysPossedes } from '@/entities/joueur/collection';
import { CARTES_PAR_DECK, choisirDeck, NOMBRE_DECKS, obtenirDonnees } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { bilanDeck, BUDGET_DECK, COUT_PLACEMENT_MAX } from '@/entities/joueur/deck';
import {
  BONUS_SECOND,
  COUT_ATTAQUE,
  COUT_REVIVRE,
  COUT_SOIN,
  DEFENSE_MIN,
  DEFENSEURS_MAX,
  DUREE_TOUR,
  ECLAIRS_DEPART,
  GAIN_MAX,
  PIECES_PAR_SURVIVANTE,
} from './moteur';
import { etoilesParNiveau, NIVEAUX_CAMPAGNE, progressionCampagne, tropheesJoueur } from '@/entities/marche';
import { adversaireDuNiveau } from './campagne';
import { CarteCampagne } from './CarteCampagne';
import { Partie } from './Partie';
import styles from './PageJeu.module.css';

/** Jouer : menu (choix du deck, règles) puis partie contre le bot. */
export function PageJeu() {
  const { ouvertures, decks, deckActif, victoires, defaites, niveaux } = useJoueur();
  const [params, setParams] = useSearchParams();
  const campagne = params.get('mode') === 'campagne';
  const trophees = tropheesJoueur(victoires, defaites);
  const [enPartie, setEnPartie] = useState<{
    numero: number;
    deck: Pays[];
    jeton: JetonPartie | null;
    /** Niveau de campagne joué (absent : partie classée). */
    niveau?: { numero: number; jeton: JetonNiveau | null; dejaFini: boolean; record: number };
  } | null>(null);
  const [lancement, setLancement] = useState(false);

  const possedes = useMemo(() => paysPossedes(ouvertures), [ouvertures]);
  const cartesDe = (i: number) =>
    (decks[i] ?? [])
      .filter((id) => possedes.has(id))
      .map((id) => paysParId(id))
      .filter((p): p is Pays => p !== undefined);
  const deck = cartesDe(deckActif);
  const bilan = bilanDeck(deck);
  const valide = bilan.valide;

  if (enPartie) {
    const niveau = enPartie.niveau;
    return (
      <Partie
        key={enPartie.numero}
        deck={enPartie.deck}
        jeton={enPartie.jeton}
        campagne={
          niveau && {
            adversaire: adversaireDuNiveau(niveau.numero),
            jeton: niveau.jeton,
            dejaFini: niveau.dejaFini,
            record: niveau.record,
            onSuivant: niveau.numero < NIVEAUX_CAMPAGNE ? () => void lancerNiveau(niveau.numero + 1) : null,
            onRejouer: () => void lancerNiveau(niveau.numero),
          }
        }
        onQuitter={() => setEnPartie(null)}
      />
    );
  }

  /**
   * Niveau de campagne : seulement s'il est débloqué. Le jeton signé sert à la récompense (première victoire)
   * comme aux records d'étoiles (victoire rejouée).
   */
  async function lancerNiveau(numero: number) {
    const d = obtenirDonnees();
    const { finis, prochain } = progressionCampagne(d.niveaux);
    if (!valide || (!finis.has(numero) && numero !== prochain)) {
      setEnPartie(null);
      return;
    }
    const dejaFini = finis.has(numero);
    const record = etoilesParNiveau(d.niveaux).get(numero) ?? 0;
    setLancement(true);
    let jeton: JetonNiveau | null;
    try {
      jeton = (await demanderDebutNiveau({ niveau: numero, niveaux: d.niveaux })).partie;
    } catch {
      jeton = null;
    }
    setLancement(false);
    setEnPartie({ numero: Date.now(), deck, jeton: null, niveau: { numero, jeton, dejaFini, record } });
  }

  /** Le serveur signe le début de la partie : sans lui (hors ligne), on joue sans pack à gagner. */
  async function lancer() {
    setLancement(true);
    let jeton: JetonPartie | null;
    try {
      jeton = (await demanderPartie()).partie;
    } catch {
      jeton = null;
    }
    setLancement(false);
    setEnPartie({ numero: Date.now(), deck, jeton });
  }

  return (
    <>
      <h1 className={page.titre}>Jouer</h1>
      <div className={styles.modes} role="radiogroup" aria-label="Mode de jeu">
        <button
          type="button"
          role="radio"
          aria-checked={!campagne}
          className={styles.mode}
          onClick={() => setParams({}, { replace: true })}
        >
          <span aria-hidden="true">⚔️</span> Contre le bot
          <small>Trophées, Super pack à chaque victoire</small>
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={campagne}
          className={styles.mode}
          onClick={() => setParams({ mode: 'campagne' }, { replace: true })}
        >
          <span aria-hidden="true">🗺️</span> Campagne solo
          <small>
            {progressionCampagne(niveaux).finis.size} / {NIVEAUX_CAMPAGNE} niveaux
          </small>
        </button>
      </div>

      {campagne ? (
        <p className={page.intro}>
          {NIVEAUX_CAMPAGNE} niveaux en 5 mondes, à réussir dans l’ordre, contre des bots de plus en plus forts et rusés.
          Chaque niveau réussi pour la première fois rapporte des pièces, et un pack tous les 5 niveaux.
        </p>
      ) : (
        <>
          <p className={page.intro}>
            Affrontez le bot avec un deck de {CARTES_PAR_DECK} cartes. Chaque victoire vous offre un{' '}
            <strong>Super pack</strong> (5 cartes, il peut muter) et{' '}
            <strong>{PIECES_PAR_SURVIVANTE} pièces par carte encore en vie</strong>.
          </p>
          <p className={styles.trophees}>
            <span className={styles.tropheesTotal}>🏆 {trophees}</span> trophée{trophees > 1 ? 's' : ''}
          </p>
        </>
      )}

      <section className={page.encart} aria-labelledby="titre-deck-partie">
        <h2 id="titre-deck-partie">Votre deck</h2>
        <div className={styles.choixDeck} role="radiogroup" aria-label="Deck utilisé">
          {Array.from({ length: NOMBRE_DECKS }, (_, i) => {
            const d = cartesDe(i);
            const pret = bilanDeck(d).valide;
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
                <small>{pret ? 'Prêt' : d.length < CARTES_PAR_DECK ? `${d.length}/${CARTES_PAR_DECK}` : 'Invalide'}</small>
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

        {campagne && valide ? null : valide ? (
          <button
            type="button"
            className={styles.lancer}
            disabled={lancement}
            onClick={() => void lancer()}
          >
            {lancement ? 'Préparation…' : 'Lancer une partie'}
          </button>
        ) : (
          <p className={styles.invalide} role="status">
            Impossible de lancer une partie : {bilan.raison} <Link to="/parametres">Composer mes decks</Link>
          </p>
        )}
        <p className={styles.budget}>
          Coût du deck : {bilan.cout} / {BUDGET_DECK} ⚡
          {bilan.continents.length > 0 && ' · bonus de continent +10 %'}
        </p>
        {valide && (
          <p className={styles.lienDecks}>
            <Link to="/parametres">Modifier mes decks</Link>
          </p>
        )}
      </section>

      {campagne && (
        <section className={page.encart} aria-labelledby="titre-campagne">
          <h2 id="titre-campagne">Carte de la campagne</h2>
          <CarteCampagne niveaux={niveaux} peutJouer={valide} occupe={lancement} onJouer={(n) => void lancerNiveau(n)} />
        </section>
      )}

      <section className={page.encart} aria-labelledby="titre-regles">
        <h2 id="titre-regles">Règles</h2>
        <ul className={styles.regles}>
          <li>
            Deck : {CARTES_PAR_DECK} pays pour {BUDGET_DECK} ⚡ au plus (Commun 1, Rare 2, Epic 4, Légendaire 6,
            Mythique 9, Ultime 12). 3 pays d’un même continent : +10 % de pouvoir pour eux.
          </li>
          <li>
            Placement gratuit : avant le premier tour, chacun pose un défenseur et un attaquant à {COUT_PLACEMENT_MAX} ⚡
            ou moins. Puis le premier joueur est tiré au sort ; le second reçoit {BONUS_SECOND} ⚡ de plus.
          </li>
          <li>
            Votre premier tour se joue avec {ECLAIRS_DEPART} ⚡. Ensuite : +1 ⚡ au 2e tour, +2 au 3e… jusqu’à +{GAIN_MAX}{' '}
            par tour. Les éclairs non dépensés se gardent.
          </li>
          <li>
            Pendant votre tour, enchaînez autant d’actions que vos éclairs le permettent :
            <ul>
              <li>poser une carte : son coût ;</li>
              <li>attaquer avec un attaquant : {COUT_ATTAQUE} ⚡ ;</li>
              <li>soigner une carte du plateau (+50 % de sa défense) : {COUT_SOIN} ⚡ ;</li>
              <li>faire revivre une carte détruite, une seule fois par carte (elle revient en main) : {COUT_REVIVRE} ⚡.</li>
            </ul>
          </li>
          <li>
            Appuyez sur « OK » quand vous avez fini. Un tour dure {DUREE_TOUR / 1000} secondes au plus : ensuite, la
            main passe.
          </li>
          <li>
            <strong>Défenseurs</strong> (devant, {DEFENSEURS_MAX} au plus) : ils n’attaquent pas, ils protègent.{' '}
            <strong>Attaquants</strong> (derrière, sans limite) : ils visent le défenseur de leur choix ; sans défenseur,
            un attaquant adverse.
          </li>
          <li>
            Une attaque inflige de 50 % à 100 % du pouvoir de la carte, retirés de la défense de la cible (au moins{' '}
            {DEFENSE_MIN}). À 0, la carte est détruite.
          </li>
          <li>
            Mort subite à partir de la 11e manche : plus de soins, dégâts doublés.
          </li>
          <li>
            Victoire : détruire les {CARTES_PAR_DECK} cartes adverses, ou que l’adversaire, ayant perdu une carte,
            n’ait plus rien sur le plateau sans pouvoir rien poser ni faire revivre au début de son tour.
          </li>
          <li>
            Trophées : une victoire rapporte 1 trophée par carte adverse détruite et 2 par carte à vous encore en vie ;
            une défaite (ou un abandon) en retire 1 par carte à vous détruite et 2 par carte adverse encore en vie.
            Jamais moins de 0.
          </li>
        </ul>
      </section>
    </>
  );
}
