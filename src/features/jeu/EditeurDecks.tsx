import { useEffect, useMemo, useRef, useState } from 'react';
import { COUT_ECLAIRS, nomRarete, PAYS, RARETES, rareteDe, type Pays, type Rarete } from '@/entities/pays';
import { paysPossedes } from '@/entities/joueur/collection';
import {
  ajoutPossible,
  bilanDeck,
  BUDGET_DECK,
  CARTES_PLACEMENT,
  COUT_PLACEMENT_MAX,
} from '@/entities/joueur/deck';
import { CONTINENTS } from '@/entities/pays';

const nomContinent = (id: string) => CONTINENTS.find((c) => c.id === id)?.nom ?? id;
import { CARTES_PAR_DECK, choisirDeck, definirDeck, NOMBRE_DECKS } from '@/entities/joueur/store';
import { sansAccents } from '@/shared/format';
import { useJoueur } from '@/entities/joueur/useJoueur';
import styles from './EditeurDecks.module.css';

/** Les 3 decks de jeu : 5 pays possédés et différents chacun ; le deck choisi sert dans « Jouer ». */
export function EditeurDecks() {
  const { ouvertures, decks, deckActif } = useJoueur();
  const possedes = useMemo(() => {
    const ids = paysPossedes(ouvertures);
    return PAYS.filter((p) => ids.has(p.id));
  }, [ouvertures]);
  const parId = useMemo(() => new Map(possedes.map((p) => [p.id, p])), [possedes]);
  const [edition, setEdition] = useState<number | null>(null);

  return (
    <>
      <p className={styles.note}>
        {CARTES_PAR_DECK} pays différents par deck, parmi ceux que vous possédez, pour {BUDGET_DECK} ⚡ au plus en tout
        (coût de pose : Commun 1, Rare 2, Epic 4, Légendaire 6, Mythique 9, Ultime 12). Au moins {CARTES_PLACEMENT}{' '}
        cartes à {COUT_PLACEMENT_MAX} ⚡ ou moins pour le placement gratuit. 3 pays d’un même continent : +10 % de
        pouvoir pour eux.
      </p>
      <ul className={styles.decks}>
        {Array.from({ length: NOMBRE_DECKS }, (_, i) => {
          const cartes = (decks[i] ?? []).map((id) => parId.get(id)).filter((p): p is Pays => p !== undefined);
          const bilan = bilanDeck(cartes);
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
              <ol className={styles.emplacements}>
                {Array.from({ length: CARTES_PAR_DECK }, (_, j) => {
                  const p = cartes[j];
                  return (
                    <li key={j} data-vide={!p} data-rarete={p ? rareteDe(p.pouvoir, p.defense) : undefined}>
                      {p ? (
                        <>
                          <img src={`/drapeaux/${p.code}.svg`} alt="" />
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
                {bilan.valide ? 'Prêt à jouer' : bilan.raison} · {bilan.cout} / {BUDGET_DECK} ⚡
              </p>
              {bilan.continents.length > 0 && (
                <p className={styles.bonus}>Bonus +10 % : {bilan.continents.map((c) => nomContinent(c)).join(', ')}</p>
              )}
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
          possedes={possedes}
          initiaux={(decks[edition] ?? []).filter((id) => parId.has(id))}
          onFermer={() => setEdition(null)}
        />
      )}
    </>
  );
}

type Filtre = 'tout' | Rarete;

function Choix({
  index,
  possedes,
  initiaux,
  onFermer,
}: {
  index: number;
  possedes: readonly Pays[];
  initiaux: string[];
  onFermer: () => void;
}) {
  const dialogue = useRef<HTMLDialogElement>(null);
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

  const deck = choisis.map((id) => possedes.find((p) => p.id === id)).filter((p): p is Pays => p !== undefined);
  const bilan = bilanDeck(deck);
  const texte = sansAccents(recherche.trim());
  const visibles = possedes
    .filter((p) => filtre === 'tout' || rareteDe(p.pouvoir, p.defense) === filtre)
    .filter((p) => !texte || sansAccents(p.nom).includes(texte))
    .sort((a, b) => b.pouvoir + b.defense - (a.pouvoir + a.defense));

  function basculer(id: string) {
    const pays = possedes.find((p) => p.id === id);
    const suite = choisis.includes(id)
      ? choisis.filter((x) => x !== id)
      : pays && ajoutPossible(deck, pays)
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
          <strong>{choisis.length}</strong> / {CARTES_PAR_DECK} cartes · <strong>{bilan.cout}</strong> / {BUDGET_DECK} ⚡
        </p>
      </div>
      <div className={styles.outils}>
        <input
          type="search"
          placeholder="Rechercher un pays"
          aria-label="Rechercher un pays"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
        />
        <div className={styles.filtres} role="group" aria-label="Filtrer par rareté">
          {(['tout', ...RARETES.map((r) => r.id)] as Filtre[]).map((f) => (
            <button key={f} type="button" aria-pressed={filtre === f} onClick={() => setFiltre(f)}>
              {f === 'tout' ? 'Tout' : nomRarete(f)}
            </button>
          ))}
        </div>
      </div>
      {possedes.length === 0 ? (
        <p className={styles.note}>Aucune carte pour l’instant : ouvrez des packs pour composer un deck.</p>
      ) : visibles.length === 0 ? (
        <p className={styles.note} role="status">
          Aucun pays ne correspond{texte ? ` à « ${recherche.trim()} »` : ' à ce filtre'}.
        </p>
      ) : (
        <ul className={styles.choix}>
          {visibles.map((p) => {
            const rarete = rareteDe(p.pouvoir, p.defense);
            const choisi = choisis.includes(p.id);
            return (
              <li key={p.id}>
                <button
                  type="button"
                  className={styles.vignette}
                  data-rarete={rarete}
                  aria-pressed={choisi}
                  disabled={!choisi && !ajoutPossible(deck, p)}
                  onClick={() => basculer(p.id)}
                >
                  <img src={`/drapeaux/${p.code}.svg`} alt="" />
                  <span className={styles.nomVignette}>{p.nom}</span>
                  <span className={styles.infos}>
                    {nomRarete(rarete)} · {COUT_ECLAIRS[rarete]} ⚡
                  </span>
                  <span className={styles.infos}>
                    ATQ {p.pouvoir} · DEF {p.defense}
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
