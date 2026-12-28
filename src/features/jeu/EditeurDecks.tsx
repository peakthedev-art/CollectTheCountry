import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CAPITALES,
  CARTES_CONTINENT,
  COUT_CONTINENT,
  effetTalent,
  estCapitale,
  estContinent,
  nomRarete,
  PAYS,
  rareteCarte,
  RARETES,
  RENFORT_CONTINENT,
  type Rarete,
} from '@/entities/pays';
import { paysPossedes } from '@/entities/joueur/collection';
import { etoilesDe, etoilesObjets } from '@/entities/joueur/etoiles';
import {
  ajoutPossible,
  bilanDeck,
  budgetDeck,
  CARTES_PLACEMENT,
  coutCarte,
  defenseCarte,
  COUT_PLACEMENT_MAX,
  imageCarte,
  nomTypeCarte,
  pouvoirCarte,
  type CarteDeck,
} from '@/entities/joueur/deck';
import { choisirDeck, definirDeck, NOMBRE_DECKS } from '@/entities/joueur/store';
import { CARTES_MAX_PARTIE, cartesParDeck, recordTrophees, TROPHEES_SIXIEME_CARTE } from '@/entities/marche/trophees';
import { nombre, sansAccents } from '@/shared/format';
import { useJoueur } from '@/entities/joueur/useJoueur';
import styles from './EditeurDecks.module.css';

/** Les 3 decks de jeu : 5 cartes (6 dès 4 000 trophées atteints) possédées et différentes (pays, capitales ou continents) chacun ; le deck choisi sert dans « Jouer ». */
export function EditeurDecks() {
  const { ouvertures, decks, deckActif, victoires, defaites } = useJoueur();
  const taille = cartesParDeck(recordTrophees(victoires, defaites));
  const budget = budgetDeck(taille);
  const possedes = useMemo(() => {
    const ids = paysPossedes(ouvertures);
    return [...CARTES_CONTINENT, ...PAYS, ...CAPITALES].filter((c) => ids.has(c.id));
  }, [ouvertures]);
  const parId = useMemo(() => new Map(possedes.map((p) => [p.id, p])), [possedes]);
  const [edition, setEdition] = useState<number | null>(null);

  return (
    <>
      <p className={styles.note}>
        {taille} cartes différentes par deck, parmi celles que vous possédez, pour {budget} ⚡ au plus en tout
        (coût de pose : Commun 1, Rare 2, Epic 4, Légendaire 6, Mythique 9, Ultime 12, Continent {COUT_CONTINENT}). Au moins {CARTES_PLACEMENT}{' '}
        cartes à {COUT_PLACEMENT_MAX} ⚡ ou moins pour le placement gratuit. Une carte continent n’attaque pas, mais donne +{RENFORT_CONTINENT * 100} % d’attaque et de
        défense à vos pays et capitales de ce continent tant qu’elle est sur le plateau.
        {taille < CARTES_MAX_PARTIE &&
          ` Une sixième carte se débloque à ${nombre(TROPHEES_SIXIEME_CARTE)} trophées, avec un budget de ${budgetDeck(CARTES_MAX_PARTIE)} ⚡.`}
      </p>
      <ul className={styles.decks}>
        {Array.from({ length: NOMBRE_DECKS }, (_, i) => {
          const cartes = (decks[i] ?? []).map((id) => parId.get(id)).filter((p): p is CarteDeck => p !== undefined);
          const bilan = bilanDeck(cartes, taille);
          return (
            <li key={i} className={styles.deck} data-actif={deckActif === i}>
              <div className={styles.enteteDeck}>
                <h3>Deck {i + 1}</h3>
                <label className={styles.utiliser} data-desactive={(!bilan.valide && deckActif !== i) || undefined}>
                  <input
                    type="radio"
                    name="deck-actif"
                    checked={deckActif === i}
                    disabled={!bilan.valide && deckActif !== i}
                    onChange={() => choisirDeck(i)}
                  />
                  {deckActif === i ? 'Utilisé' : bilan.valide ? 'Utiliser' : 'Incomplet'}
                </label>
              </div>
              <ol className={styles.emplacements} data-six={taille === CARTES_MAX_PARTIE || undefined}>
                {Array.from({ length: Math.max(taille, cartes.length) }, (_, j) => {
                  const p = cartes[j];
                  return (
                    <li key={j} data-vide={!p} data-rarete={p ? rareteCarte(p) : undefined}>
                      {p ? (
                        <>
                          <img src={imageCarte(p)} alt="" />
                          <span>{p.nom}</span>
                        </>
                      ) : (
                        <span className="visuellement-cache">Emplacement vide</span>
                      )}
                    </li>
                  );
                })}
              </ol>
              <p className={styles.etat} data-complet={bilan.valide}>
                {bilan.valide ? 'Prêt à jouer' : bilan.raison} · {bilan.cout} / {budget} ⚡
              </p>
              <button type="button" className={styles.modifier} onClick={() => setEdition(i)}>
                Modifier
              </button>
            </li>
          );
        })}
      </ul>

      {edition !== null && (
        <Choix
          index={edition}
          taille={taille}
          possedes={possedes}
          initiaux={(decks[edition] ?? []).filter((id) => parId.has(id))}
          onFermer={() => setEdition(null)}
        />
      )}
    </>
  );
}

type Filtre = 'tout' | 'continent' | Rarete;

function Choix({
  index,
  taille,
  possedes,
  initiaux,
  onFermer,
}: {
  index: number;
  /** Cartes par deck. */
  taille: number;
  possedes: readonly CarteDeck[];
  initiaux: string[];
  onFermer: () => void;
}) {
  const dialogue = useRef<HTMLDialogElement>(null);
  const { ameliorations } = useJoueur();
  const etoiles = etoilesObjets(ameliorations);
  const [choisis, setChoisis] = useState<string[]>(initiaux);
  const [recherche, setRecherche] = useState('');
  const [filtre, setFiltre] = useState<Filtre>('tout');

  useEffect(() => {
    const d = dialogue.current;
    if (d && !d.open) d.showModal();
    return () => {
      d?.close();
    };
  }, []);

  const deck = choisis.map((id) => possedes.find((p) => p.id === id)).filter((p): p is CarteDeck => p !== undefined);
  const bilan = bilanDeck(deck, taille);
  const budget = budgetDeck(taille);
  const texte = sansAccents(recherche.trim());
  const visibles = possedes
    .filter((p) => filtre === 'tout' || rareteCarte(p) === filtre)
    .filter((p) => !texte || sansAccents(p.nom).includes(texte) || (estCapitale(p) && !estContinent(p) && sansAccents(p.capitale).includes(texte)))
    .sort((a, b) => pouvoirCarte(b) + defenseCarte(b) - (pouvoirCarte(a) + defenseCarte(a)));

  function basculer(id: string) {
    const pays = possedes.find((p) => p.id === id);
    const suite = choisis.includes(id)
      ? choisis.filter((x) => x !== id)
      : pays && ajoutPossible(deck, pays, taille)
        ? [...choisis, id]
        : choisis;
    setChoisis(suite);
    definirDeck(index, suite);
  }

  return (
    <dialog
      ref={dialogue}
      className={styles.dialogue}
      aria-labelledby="titre-choix-deck"
      onCancel={(e) => {
        e.preventDefault();
        onFermer();
      }}
    >
      <div className={styles.enteteChoix}>
        <h2 id="titre-choix-deck">Deck {index + 1}</h2>
        <p aria-live="polite">
          <strong>{choisis.length}</strong> / {taille} cartes · <strong>{bilan.cout}</strong> / {budget} ⚡
        </p>
      </div>
      <div className={styles.outils}>
        <input
          type="search"
          placeholder="Rechercher une carte"
          aria-label="Rechercher une carte"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
        />
        <div className={styles.filtres} role="group" aria-label="Filtrer par rareté">
          {(['tout', ...RARETES.map((r) => r.id), 'continent'] as Filtre[]).map((f) => (
            <button key={f} type="button" aria-pressed={filtre === f} onClick={() => setFiltre(f)}>
              {f === 'tout' ? 'Tout' : f === 'continent' ? 'Continent' : nomRarete(f)}
            </button>
          ))}
        </div>
      </div>
      {possedes.length === 0 ? (
        <p className={styles.note}>Aucune carte pour l’instant : ouvrez des packs pour composer un deck.</p>
      ) : visibles.length === 0 ? (
        <p className={styles.note} role="status">
          Aucune carte ne correspond{texte ? ` à « ${recherche.trim()} »` : ' à ce filtre'}.
        </p>
      ) : (
        <ul className={styles.choix}>
          {visibles.map((p) => {
            const choisi = choisis.includes(p.id);
            const gagnees = etoilesDe(etoiles, p.id);
            return (
              <li key={p.id}>
                <button
                  type="button"
                  className={styles.vignette}
                  data-rarete={rareteCarte(p)}
                  data-etoiles={gagnees || undefined}
                  title={gagnees > 0 ? `Talent : ${effetTalent(p.id, gagnees)}` : undefined}
                  aria-pressed={choisi}
                  disabled={!choisi && !ajoutPossible(deck, p, taille)}
                  onClick={() => basculer(p.id)}
                >
                  <img src={imageCarte(p)} alt="" />
                  <span className={styles.nomVignette}>
                    {p.nom} {'★'.repeat(gagnees)}
                  </span>
                  <span className={styles.infos}>
                    {!estContinent(p) && (estCapitale(p) ? 'Capitale · ' : 'Pays · ')}
                    {nomTypeCarte(p)} · {coutCarte(p)} ⚡
                  </span>
                  <span className={styles.infos}>
                    {!estContinent(p) && `ATQ ${pouvoirCarte(p)} · `}DEF {defenseCarte(p)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {deck.length > 0 && !bilan.valide && <p className={styles.note}>{bilan.raison}</p>}
      <div className={styles.actionsChoix}>
        <button
          type="button"
          className={styles.secondaire}
          onClick={() => {
            setChoisis([]);
            definirDeck(index, []);
          }}
        >
          Vider
        </button>
        <button type="button" className={styles.principal} onClick={onFermer}>
          Terminé
        </button>
      </div>
    </dialog>
  );
}
