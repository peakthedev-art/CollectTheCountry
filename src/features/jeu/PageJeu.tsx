import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icone } from '@/shared/Icone';
import page from '@/shared/Page.module.css';
import { nombre } from '@/shared/format';
import { CARTES_OBJET, CARTES_SPECIALES, COUT_OBJET, coutUtilisation, effetDe, estContinent, EtoilesObjet, OBJETS_PAR_PARTIE, placesDe, rareteCarte, SymboleObjet, type EtoilesObjets, type IdUtilisable } from '@/entities/pays';
import { demanderDebutNiveau, demanderPartie, type JetonNiveau, type JetonPartie } from '@/entities/joueur/api';
import { etoilesDe, etoilesObjets } from '@/entities/joueur/etoiles';
import { paysPossedes } from '@/entities/joueur/collection';
import { basculerObjet, CARTES_PAR_DECK, choisirDeck, NOMBRE_DECKS, obtenirDonnees } from '@/entities/joueur/store';
import { solderPartieAbandonnee } from '@/entities/joueur/defaites';
import { partieActive } from '@/entities/joueur/partieActive';
import { textePerteTrophees } from '@/entities/marche/trophees';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { bilanDeck, BUDGET_DECK, carteDeDeck, coutCarte, defenseCarte, imageCarte, nomTypeCarte, pouvoirCarte, type CarteDeck } from '@/entities/joueur/deck';
import {
  DEBUT_SUCCES_140,
  etoilesParNiveau,
  ligueDe,
  NIVEAUX_CAMPAGNE,
  PIECES_PAR_SURVIVANTE,
  progressionCampagne,
  tropheesJoueur,
} from '@/entities/marche';
import { ETOILES_ENTRAINEMENT, OBJETS_ENTRAINEMENT } from './bot';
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
  const { ouvertures, decks, deckActif, victoires, defaites, niveaux, guideVu, objetsChoisis, ameliorations } = useJoueur();
  const [params, setParams] = useSearchParams();
  const campagne = params.get('mode') === 'campagne';
  const trophees = tropheesJoueur(victoires, defaites);
  const ligue = ligueDe(trophees);
  const [enPartie, setEnPartie] = useState<{
    numero: number;
    deck: CarteDeck[];
    /** Objets emportés. */
    objets: IdUtilisable[];
    /** Étoiles de ses objets. */
    etoiles: EtoilesObjets;
    jeton: JetonPartie | null;
    /** Bot de la partie classée ; ni bot ni niveau : entraînement guidé (premier combat). */
    classe?: AdversaireClasse;
    /** Niveau de campagne joué (absent : partie classée). */
    niveau?: { numero: number; jeton: JetonNiveau | null; dejaFini: boolean; record: number; recordRecent: number };
  } | null>(null);
  const [lancement, setLancement] = useState(false);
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
  const objets = objetsChoisis.filter((id) => possedes.has(id));
  const deck = cartesDe(deckActif);
  const bilan = bilanDeck(deck);
  const valide = bilan.valide;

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
            adversaire: adversaireDuNiveau(niveau.numero),
            jeton: niveau.jeton,
            dejaFini: niveau.dejaFini,
            record: niveau.record,
            recordRecent: niveau.recordRecent,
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
    const recordRecent = etoilesParNiveau(d.niveaux.filter((n) => n.date >= DEBUT_SUCCES_140)).get(numero) ?? 0;
    setLancement(true);
    let jeton: JetonNiveau | null;
    try {
      jeton = (await demanderDebutNiveau(numero)).partie;
    } catch {
      jeton = null;
    }
    setLancement(false);
    setEnPartie({ numero: nouveauNumero(), deck, objets, etoiles, jeton: null, niveau: { numero, jeton, dejaFini, record, recordRecent } });
  }

  /** Le serveur signe le début de la partie : sans lui (hors ligne), on joue sans pack à gagner. */
  async function lancer() {
    // Premier combat : entraînement guidé, sans jeton (rien à gagner ni à perdre).
    if (!obtenirDonnees().guideVu) {
      setEnPartie({ numero: nouveauNumero(), deck, objets: [...OBJETS_ENTRAINEMENT], etoiles: ETOILES_ENTRAINEMENT, jeton: null });
      return;
    }
    setLancement(true);
    // Une partie à la fois, et la précédente soldée d'abord : sinon sa défaite serait oubliée.
    let refusLancement: string | null = null;
    if (await partieActive()) {
      refusLancement = 'Une partie est déjà en cours dans un autre onglet : finissez-la d’abord.';
    } else {
      const perte = await solderPartieAbandonnee();
      if (perte) {
        refusLancement = `Votre partie précédente, interrompue, a été comptée comme perdue : ${textePerteTrophees(perte.trophees, perte.avant)}. Vous pouvez relancer.`;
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
    setEnPartie({ numero: nouveauNumero(), deck, objets, etoiles, jeton, classe: adversaireClasse(tropheesJoueur(d.victoires, d.defaites)) });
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
          <p className={styles.tropheesTotal}>
            <Icone nom="trophee" /> {nombre(trophees)} {trophees > 1 ? 'trophées' : 'trophée'}
          </p>
          <p className={styles.ligue}>
            Vos adversaires : <strong>{ligue.nom}</strong>. {ligue.adversaires}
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

        <h3 className={styles.titreObjets}>
          Objets <small>{objets.reduce((s, o) => s + placesDe(o), 0)} / {OBJETS_PAR_PARTIE}</small>
        </h3>
        {objetsPossedes.length === 0 ? (
          <p className={styles.aideObjets}>Facultatif. Vous n’avez pas encore d’objet : il s’en cache dans les packs.</p>
        ) : (
          <>
            <p className={styles.aideObjets}>
              Emportez-en 0, 1 ou {OBJETS_PAR_PARTIE}, en plus de vos {CARTES_PAR_DECK} cartes. Chacun coûte {COUT_OBJET} ⚡ et sert une fois par combat. Touchez un objet dans l’album pour gagner des étoiles.
              {objetsPossedes.some((o) => o.type === 'speciale') && ` Une carte spéciale prend les ${OBJETS_PAR_PARTIE} places à elle seule.`}
            </p>
            <ul className={styles.objets}>
              {objetsPossedes.map((o) => (
                <li key={o.id} data-speciale={o.type === 'speciale' || undefined}>
                  <button type="button" aria-pressed={objets.includes(o.id)} onClick={() => basculerObjet(o.id)}>
                    <SymboleObjet id={o.id} />
                    <span>
                      <strong>{o.nom}</strong>
                      {o.type === 'objet' && <EtoilesObjet etoiles={etoilesDe(etoiles, o.id)} className={styles.etoiles} />}
                      <small>{effetDe(o.id, etoilesDe(etoiles, o.id))}</small>
                      {o.type === 'speciale' && (
                        <small>
                          Carte spéciale · {coutUtilisation(o.id)} ⚡ · {placesDe(o.id)} places
                        </small>
                      )}
                    </span>
                    <em>{objets.includes(o.id) ? '✓ Emporté' : 'Emporter'}</em>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {campagne && valide ? null : valide ? (
          <button
            type="button"
            className={styles.lancer}
            disabled={lancement}
            onClick={() => void lancer()}
          >
            {lancement ? 'Préparation…' : guideVu ? 'Lancer une partie' : 'Lancer l’entraînement guidé'}
          </button>
        ) : (
          <p className={styles.invalide} role="status">
            Impossible de lancer une partie : {bilan.raison} <a href="#titre-mes-decks">Composer mes decks</a>
          </p>
        )}
        {empechement && !campagne && (
          <p className={styles.invalide} role="alert">
            {empechement}
          </p>
        )}
        {!campagne && valide && !guideVu && (
          <p className={styles.entrainement}>
            🎓 Premier combat : un entraînement pas à pas contre un bot très faible. Rien à gagner ni à perdre.
          </p>
        )}
        <p className={styles.budget}>
          Coût du deck : {bilan.cout} / {BUDGET_DECK} ⚡
          {bilan.continents.length > 0 && ' · bonus de continent +10 %'}
        </p>
        {valide && (
          <p className={styles.lienDecks}>
            <a href="#titre-mes-decks">Modifier mes decks</a>
          </p>
        )}
      </section>

      {campagne && (
        <section className={page.encart} aria-labelledby="titre-campagne">
          <h2 id="titre-campagne">Carte de la campagne</h2>
          <CarteCampagne niveaux={niveaux} peutJouer={valide} occupe={lancement} onJouer={(n) => void lancerNiveau(n)} />
        </section>
      )}

      <section className={page.encart} aria-labelledby="titre-mes-decks">
        <h2 id="titre-mes-decks">Mes decks</h2>
        <EditeurDecks />
      </section>

      <section className={page.encart} aria-labelledby="titre-regles">
        <h2 id="titre-regles">Règles</h2>
        <Regles />
      </section>
    </>
  );
}
