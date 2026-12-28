import { useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { Icone } from '@/shared/Icone';
import page from '@/shared/Page.module.css';
import { nombre } from '@/shared/format';
import { CARTES_OBJET, CARTES_SPECIALES, coutUtilisation, effetDe, estContinent, EtoilesObjet, limiterObjets, OBJETS_PAR_PARTIE, placesDe, placesObjets, placesPrises, TROPHEES_TROISIEME_OBJET, rareteCarte, SymboleObjet, type EtoilesObjets, type IdUtilisable } from '@/entities/pays';
import { demanderDebutNiveau, demanderPartie, type JetonNiveau, type JetonPartie } from '@/entities/joueur/api';
import { etoilesDe, etoilesObjets } from '@/entities/joueur/etoiles';
import { paysPossedes } from '@/entities/joueur/collection';
import { basculerObjet, choisirDeck, NOMBRE_DECKS, obtenirDonnees } from '@/entities/joueur/store';
import { solderPartieAbandonnee } from '@/entities/joueur/defaites';
import { partieActive } from '@/entities/joueur/partieActive';
import { CARTES_MAX_PARTIE, cartesParDeck, textePerteTrophees, TEXTE_TROPHEES_MAX, TROPHEES_MAX, TROPHEES_SIXIEME_CARTE, tropheesDefaite } from '@/entities/marche/trophees';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { bilanDeck, budgetDeck, carteDeDeck, coutCarte, defenseCarte, imageCarte, nomTypeCarte, pouvoirCarte, type CarteDeck } from '@/entities/joueur/deck';
import {
  BAREME_TROPHEES,
  etoilesParNiveau,
  ligueDe,
  NIVEAUX_CAMPAGNE,
  piecesParSurvivante,
  progressionCampagne,
  recordTrophees,
  tropheesJoueur,
} from '@/entities/marche';
import { DECK_ENTRAINEMENT, ETOILES_ENTRAINEMENT, OBJETS_ENTRAINEMENT } from './bot';
import { adversaireClasse, type AdversaireClasse } from './adversaireClasse';
import { adversaireDuNiveau } from './campagne';
import { EditeurDecks } from './EditeurDecks';
import { Regles } from './Regles';
import { CarteCampagne } from './CarteCampagne';
import { Partie } from './Partie';
import styles from './PageJeu.module.css';

/** Identifiant d'une partie lancée : en changer remonte le plateau à neuf. */
const nouveauNumero = () => Date.now();

/** Jouer : menu (choix du deck, règles) puis partie contre le bot. */
export function PageJeu() {
  const { ouvertures, decks, deckActif, victoires, defaites, niveaux, guideVu, objetsChoisis, objetsCampagne, ameliorations, partieEnCours } = useJoueur();
  const [params, setParams] = useSearchParams();
  const campagne = params.get('mode') === 'campagne';
  const trophees = tropheesJoueur(victoires, defaites);
  const ligue = ligueDe(trophees);
  const prochainGain = BAREME_TROPHEES.find((b) => b.depuis > trophees);
  const [enPartie, setEnPartie] = useState<{
    numero: number;
    deck: CarteDeck[];
    /** Objets emportés. */
    objets: IdUtilisable[];
    /** Étoiles de ses objets. */
    etoiles: EtoilesObjets;
    jeton: JetonPartie | null;
    /** Bot de la partie classée ; ni bot ni niveau : entraînement guidé (tuto). */
    classe?: AdversaireClasse;
    /** Niveau de campagne joué (absent : partie classée). */
    niveau?: { numero: number; jeton: JetonNiveau | null; dejaFini: boolean; record: number };
  } | null>(null);
  const [lancement, setLancement] = useState(false);
  /** En campagne, l'éditeur de decks n'apparaît qu'à la demande. */
  const [editeur, setEditeur] = useState(false);
  /** Pourquoi la partie classée n'a pas été lancée. */
  const [empechement, setEmpechement] = useState<string | null>(null);

  const possedes = useMemo(() => paysPossedes(ouvertures), [ouvertures]);
  const cartesDe = (i: number) =>
    (decks[i] ?? [])
      .filter((id) => possedes.has(id))
      .map((id) => carteDeDeck(id))
      .filter((p) => p !== undefined);
  const objetsPossedes = [...CARTES_OBJET, ...CARTES_SPECIALES].filter((o) => possedes.has(o.id));
  const etoiles = etoilesObjets(ameliorations);
  const record = recordTrophees(victoires, defaites);
  // 5 cartes, puis 6 : le bot en a toujours autant, en campagne aussi.
  const cartes = cartesParDeck(record);
  // La campagne garde 2 places : sa difficulté est réglée pour.
  const placesGagnees = placesObjets(record);
  const places = campagne ? OBJETS_PAR_PARTIE : placesGagnees;
  const objets = limiterObjets(((campagne ? objetsCampagne : null) ?? objetsChoisis).filter((id) => possedes.has(id)), places);
  const deck = cartesDe(deckActif);
  const bilan = bilanDeck(deck, cartes);
  const valide = bilan.valide;

  function montrerEditeur() {
    flushSync(() => setEditeur(true));
    document.getElementById('titre-mes-decks')?.scrollIntoView({ block: 'start' });
  }

  if (enPartie) {
    const niveau = enPartie.niveau;
    return (
      <Partie
        key={enPartie.numero}
        deck={enPartie.deck}
        objets={enPartie.objets}
        etoiles={enPartie.etoiles}
        jeton={enPartie.jeton}
        classe={enPartie.classe}
        campagne={
          niveau && {
            adversaire: adversaireDuNiveau(niveau.numero, enPartie.deck.length),
            jeton: niveau.jeton,
            dejaFini: niveau.dejaFini,
            record: niveau.record,
            onSuivant: niveau.numero < NIVEAUX_CAMPAGNE ? () => void lancerNiveau(niveau.numero + 1) : null,
            onRejouer: () => void lancerNiveau(niveau.numero),
          }
        }
        onQuitter={() => {
          setEnPartie(null);
          window.scrollTo(0, 0);
        }}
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
      jeton = (await demanderDebutNiveau(numero)).partie;
    } catch {
      jeton = null;
    }
    setLancement(false);
    setEnPartie({ numero: nouveauNumero(), deck, objets, etoiles, jeton: null, niveau: { numero, jeton, dejaFini, record } });
  }

  /** Tuto : deck et objets prêtés, sans jeton (rien à gagner ni à perdre). */
  function lancerTuto() {
    const prete = DECK_ENTRAINEMENT.map((id) => carteDeDeck(id)).filter((c) => c !== undefined);
    setEnPartie({ numero: nouveauNumero(), deck: prete, objets: [...OBJETS_ENTRAINEMENT], etoiles: ETOILES_ENTRAINEMENT, jeton: null });
  }

  /** Le serveur signe le début de la partie : sans lui (hors ligne), on joue sans pack à gagner. */
  async function lancer() {
    setLancement(true);
    // Une partie à la fois, et la précédente soldée d'abord : sinon sa défaite serait oubliée.
    let refusLancement: string | null = null;
    if (await partieActive()) {
      refusLancement = 'Une partie est déjà en cours dans un autre onglet : finissez-la d’abord.';
    } else {
      const perte = await solderPartieAbandonnee();
      if (perte) {
        refusLancement = `Votre partie précédente a été comptée comme perdue : ${textePerteTrophees(perte.trophees, perte.avant)}. Vous pouvez relancer.`;
      } else if (obtenirDonnees().partieEnCours) {
        refusLancement = 'Votre dernière défaite n’est pas encore enregistrée : retrouvez une connexion, puis réessayez.';
      }
    }
    setEmpechement(refusLancement);
    if (refusLancement) {
      setLancement(false);
      return;
    }
    let jeton: JetonPartie | null;
    try {
      jeton = (await demanderPartie()).partie;
    } catch {
      jeton = null;
    }
    setLancement(false);
    const d = obtenirDonnees();
    setEnPartie({ numero: nouveauNumero(), deck, objets, etoiles, jeton, classe: adversaireClasse(tropheesJoueur(d.victoires, d.defaites), deck.length, places) });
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
          <Icone nom="epees" taille="2.6rem" className={styles.iconeMode} /> Contre le bot
          <small>Trophées, Super pack à chaque victoire</small>
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={campagne}
          className={styles.mode}
          onClick={() => setParams({ mode: 'campagne' }, { replace: true })}
        >
          <Icone nom="monde" taille="2.6rem" className={styles.iconeMode} /> Campagne solo
          <small>
            {progressionCampagne(niveaux).finis.size} / {NIVEAUX_CAMPAGNE} niveaux
          </small>
        </button>
      </div>

      {campagne ? (
        <p className={page.intro}>
          Réussissez les niveaux dans l’ordre : des pièces à chaque étoile, et un pack tous les 5 niveaux.
        </p>
      ) : (
        <>
          <p className={page.intro}>
            Affrontez le bot avec un deck de {cartes} cartes. Chaque victoire vous offre un{' '}
            <strong>Super pack</strong> (5 cartes, il peut muter) et{' '}
            <strong>{piecesParSurvivante(trophees)} pièces par carte encore en vie</strong>
            {prochainGain && ` (${prochainGain.pieces} dès ${nombre(prochainGain.depuis)} trophées)`}.
          </p>
          <p className={styles.tropheesTotal}>
            <Icone nom="trophee" /> {nombre(trophees)} {trophees > 1 ? 'trophées' : 'trophée'}
          </p>
          {trophees >= TROPHEES_MAX && (
            <p className={styles.ligue}>{TEXTE_TROPHEES_MAX} Vos victoires rapportent toujours un Super pack et des pièces.</p>
          )}
          {partieEnCours?.finie && (
            <p className={styles.ligue} role="status">
              Défaite en attente de connexion :{' '}
              {textePerteTrophees(tropheesDefaite(partieEnCours.perdues, partieEnCours.adversesVivantes), trophees)}
            </p>
          )}
          <p className={styles.ligue}>
            Vos adversaires : <strong>{ligue.nom}</strong>. {ligue.adversaires}
          </p>
        </>
      )}

      {campagne && (
        <section className={page.encart} aria-labelledby="titre-campagne">
          <h2 id="titre-campagne">Carte de la campagne</h2>
          <CarteCampagne niveaux={niveaux} cartes={cartes} peutJouer={valide} occupe={lancement} onJouer={(n) => void lancerNiveau(n)} />
        </section>
      )}

      <section className={page.encart} aria-labelledby="titre-deck-partie">
        <h2 id="titre-deck-partie">Votre deck</h2>
        <div className={styles.choixDeck} role="radiogroup" aria-label="Deck utilisé">
          {Array.from({ length: NOMBRE_DECKS }, (_, i) => {
            const d = cartesDe(i);
            const pret = bilanDeck(d, cartes).valide;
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
                <small>{pret ? 'Prêt' : d.length < cartes ? `${d.length}/${cartes}` : 'Invalide'}</small>
              </button>
            );
          })}
        </div>

        <ul className={styles.apercu} data-compact={campagne || undefined} data-six={cartes === CARTES_MAX_PARTIE || undefined}>
          {Array.from({ length: Math.max(cartes, deck.length) }, (_, j) => {
            const p = deck[j];
            if (!p) {
              return <li key={j} className={styles.vide} aria-label="Emplacement vide" />;
            }
            return (
              <li key={p.id} data-rarete={rareteCarte(p)}>
                <img src={imageCarte(p)} alt="" />
                <strong>{p.nom}</strong>
                <span>
                  {nomTypeCarte(p)} · {coutCarte(p)} ⚡
                </span>
                <span>
                  {!estContinent(p) && `⚔ ${pouvoirCarte(p)} · `}🛡 {defenseCarte(p)}
                </span>
              </li>
            );
          })}
        </ul>

        {cartes < CARTES_MAX_PARTIE ? (
          <p className={styles.aideObjets}>Une sixième carte, et {budgetDeck(CARTES_MAX_PARTIE)} ⚡, dès {nombre(TROPHEES_SIXIEME_CARTE)} trophées atteints.</p>
        ) : (
          deck.length < cartes && deck.length > 0 && (
            <p className={styles.aideObjets}>Vos decks ont {cartes} places depuis que vous avez atteint {nombre(TROPHEES_SIXIEME_CARTE)} trophées : complétez-les.</p>
          )
        )}

        <h3 className={styles.titreObjets}>
          Objets <small>{placesPrises(objets)} / {places}</small>
        </h3>
        {campagne && placesGagnees > places ? (
          <p className={styles.aideObjets}>{places} places en campagne ; votre troisième place sert contre le bot.</p>
        ) : (
          placesGagnees === OBJETS_PAR_PARTIE && (
            <p className={styles.aideObjets}>Une troisième place contre le bot dès {nombre(TROPHEES_TROISIEME_OBJET)} trophées atteints.</p>
          )
        )}
        {objetsPossedes.length === 0 ? (
          <p className={styles.aideObjets}>Facultatif. Vous n’avez pas encore d’objet : il s’en cache dans les packs.</p>
        ) : (
          <ChoixObjets possedes={objetsPossedes} emportes={objets} etoiles={etoiles} places={places} onBasculer={(id) => basculerObjet(id, objets, places, campagne)} />
        )}

        {!campagne && !guideVu && (
          <div className={styles.entrainement}>
            <p>
              Première fois ? Un combat guidé pas à pas contre un bot très faible, avec un deck prêté. Rien à gagner ni à perdre.
            </p>
            <button type="button" className={styles.lancer} disabled={lancement} onClick={lancerTuto}>
              Jouer le tuto
            </button>
          </div>
        )}
        {campagne && valide ? null : valide ? (
          <button
            type="button"
            className={guideVu ? styles.lancer : styles.lancerSecond}
            disabled={lancement}
            onClick={() => void lancer()}
          >
            {lancement ? 'Préparation…' : 'Lancer une partie'}
          </button>
        ) : (
          <p className={styles.invalide} role="status">
            Impossible de lancer une partie : {bilan.raison} <button type="button" onClick={montrerEditeur}>Composer mes decks</button>
          </p>
        )}
        {empechement && !campagne && (
          <p className={styles.invalide} role="alert">
            {empechement}
          </p>
        )}
        <p className={styles.budget}>
          Coût du deck : {bilan.cout} / {budgetDeck(cartes)} ⚡
        </p>
        {valide && (
          <p className={styles.lienDecks}>
            <button type="button" onClick={montrerEditeur}>Modifier mes decks</button>
          </p>
        )}
      </section>

      {(!campagne || editeur) && (
        <section className={page.encart} aria-labelledby="titre-mes-decks">
          <h2 id="titre-mes-decks" className={styles.titreEditeur}>Mes decks</h2>
          <EditeurDecks />
        </section>
      )}

      {!campagne && (
        <section className={page.encart} aria-labelledby="titre-regles">
          <h2 id="titre-regles">Règles</h2>
          <Regles onTuto={lancerTuto} />
        </section>
      )}
    </>
  );
}

/** Objets emportés, puis la liste repliée de ceux qu'on possède : seuls les emportés montrent leur effet. */
function ChoixObjets({
  possedes,
  emportes,
  etoiles,
  places,
  onBasculer,
}: {
  possedes: readonly { id: IdUtilisable; nom: string; type: 'objet' | 'speciale' }[];
  emportes: readonly IdUtilisable[];
  etoiles: EtoilesObjets;
  places: number;
  onBasculer: (id: IdUtilisable) => void;
}) {
  const choisis = possedes.filter((o) => emportes.includes(o.id));
  const libres = places - placesPrises(choisis.map((o) => o.id));
  return (
    <>
      <ul className={styles.emportes}>
        {choisis.map((o) => (
          <li key={o.id}>
            <SymboleObjet id={o.id} />
            <span>
              <strong>
                {o.nom} · {coutUtilisation(o.id)} ⚡
              </strong>
              <small>{effetDe(o.id, etoilesDe(etoiles, o.id))}</small>
            </span>
            <button type="button" aria-label={`Retirer ${o.nom}`} onClick={() => onBasculer(o.id)}>
              ✕
            </button>
          </li>
        ))}
        {Array.from({ length: Math.max(0, libres) }, (_, i) => (
          <li key={`libre-${i}`} data-libre="true">
            Place libre
          </li>
        ))}
      </ul>
      <details className={styles.reserve}>
        <summary>Choisir mes objets ({possedes.length})</summary>
        <ul className={styles.objets}>
          {possedes.map((o) => (
            <li key={o.id} data-speciale={o.type === 'speciale' || undefined}>
              <button type="button" aria-pressed={emportes.includes(o.id)} title={effetDe(o.id, etoilesDe(etoiles, o.id))} onClick={() => onBasculer(o.id)}>
                <SymboleObjet id={o.id} />
                <strong>{o.nom}</strong>
                {o.type === 'objet' ? <EtoilesObjet etoiles={etoilesDe(etoiles, o.id)} className={styles.etoiles} /> : <small>{placesDe(o.id)} places</small>}
              </button>
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}
