import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import page from '@/shared/Page.module.css';
import { Piece } from '@/shared/Piece';
import { nombre, pluriel } from '@/shared/format';
import { sonPieces } from '@/shared/sons';
import {
  CarteJeu,
  carteParId,
  estContinent,
  estObjet,
  pourcentageScores,
  prixCarte,
  RARETES,
  rareteCarte,
  type Carte as CarteDuJeu,
  type Rarete,
} from '@/entities/pays';
import { cartesObtenues, possessions, type CarteObtenue } from '@/entities/joueur/collection';
import { CarteAgrandie } from '@/entities/joueur/CarteAgrandie';
import { demanderRecyclage, ErreurJeu, type Exemplaire } from '@/entities/joueur/api';
import { enregistrerRecyclages, obtenirDonnees } from '@/entities/joueur/store';
import { Confirmation } from '@/shared/Confirmation';
import { cleCarte, RECYCLAGES_PAR_DEMANDE, type RecyclageSigne } from '@/shared/evenements';
import { useJoueur } from '@/entities/joueur/useJoueur';
import styles from './PageCartes.module.css';

const PAR_CHARGEMENT = 50;
const DUREE_ANIMATION_RECYCLAGE = 650;

type Filtre = 'tout' | 'doublons' | Rarete | 'continent' | 'objet';
type CleTri = 'date' | 'prix' | 'rarete' | 'nom' | 'pouvoir' | 'defense' | 'continent';
type Ordre = 'desc' | 'asc';

const FILTRES: { id: Filtre; libelle: string }[] = [
  { id: 'tout', libelle: 'Tout' },
  { id: 'doublons', libelle: 'Doublons' },
  ...RARETES.map((r) => ({ id: r.id, libelle: r.nom })),
  { id: 'continent', libelle: 'Continents' },
  { id: 'objet', libelle: 'Objets' },
];

const TRIS: { id: CleTri; libelle: string }[] = [
  { id: 'date', libelle: 'Date d’obtention' },
  { id: 'prix', libelle: 'Prix' },
  { id: 'rarete', libelle: 'Rareté' },
  { id: 'nom', libelle: 'Nom' },
  { id: 'pouvoir', libelle: 'Attaque (⚔)' },
  { id: 'defense', libelle: 'Défense (🛡)' },
  { id: 'continent', libelle: 'Continent' },
];

/** Comparaison des noms sans tenir compte des accents ni de la casse (« Égypte » avec les E). */
const parNom = new Intl.Collator('fr', { sensitivity: 'base' }).compare;

/** Les cartes continent se rangent au-dessus de toutes les raretés, les objets en dessous. */
const RANG_RARETE = new Map<Rarete | 'continent' | 'objet', number>([
  ['objet', -1],
  ...RARETES.map((r, i) => [r.id, i] as const),
  ['continent', RARETES.length],
]);

type Carte = CarteObtenue & { pays: CarteDuJeu; rarete: Rarete | 'continent' | 'objet'; prix: number };

/** Un continent n'a pas d'attaque ; un objet n'a ni scores ni continent : il se trie avec les plus faibles, continent vide. */
const scores = (c: CarteDuJeu) => (estObjet(c) ? { pouvoir: 0, defense: 0 } : estContinent(c) ? { pouvoir: 0, defense: c.defense } : c);
const continentDe = (c: CarteDuJeu) => (estObjet(c) ? '' : c.continent);
const pourcent = (c: CarteDuJeu) => pourcentageScores(scores(c).pouvoir, scores(c).defense);

function comparer(cle: CleTri): (a: Carte, b: Carte) => number {
  const parDate = (a: Carte, b: Carte) => a.date.localeCompare(b.date) || a.cle.localeCompare(b.cle);
  switch (cle) {
    case 'date':
      return parDate;
    case 'prix':
      return (a, b) => a.prix - b.prix || parDate(a, b);
    case 'rarete':
      return (a, b) =>
        (RANG_RARETE.get(a.rarete) ?? 0) - (RANG_RARETE.get(b.rarete) ?? 0) ||
        pourcent(a.pays) - pourcent(b.pays) ||
        parDate(a, b);
    // Nom et continent : de A à Z dans l'ordre croissant.
    case 'nom':
      return (a, b) => parNom(a.pays.nom, b.pays.nom) || parDate(a, b);
    case 'pouvoir':
      return (a, b) => scores(a.pays).pouvoir - scores(b.pays).pouvoir || parDate(a, b);
    case 'defense':
      return (a, b) => scores(a.pays).defense - scores(b.pays).defense || parDate(a, b);
    case 'continent':
      return (a, b) => parNom(continentDe(a.pays), continentDe(b.pays)) || parNom(a.pays.nom, b.pays.nom) || parDate(a, b);
  }
}

/**
 * Demandes de recyclage : chaque doublon avec sa preuve, le premier exemplaire de son pays
 * (jamais un doublon, il reste dans la collection). Découpées pour le serveur.
 */
function lotsDeRecyclage(cartes: readonly Carte[]): { carte: Exemplaire; preuve: Exemplaire }[][] {
  const { ouvertures, recyclages } = obtenirDonnees();
  const parId = new Map(ouvertures.map((o) => [o.id, o]));
  const premiers = new Map(
    cartesObtenues(ouvertures, recyclages)
      .filter((c) => c.exemplaire === 1)
      .map((c) => [c.paysId, c]),
  );
  const lot = cartes.flatMap((c) => {
    const ouverture = parId.get(c.ouverture);
    const premier = premiers.get(c.paysId);
    const ouverturePreuve = premier && parId.get(premier.ouverture);
    if (!c.doublon || !ouverture || !premier || !ouverturePreuve) return [];
    return [{ carte: { ouverture, index: c.index }, preuve: { ouverture: ouverturePreuve, index: premier.index } }];
  });
  const lots = [];
  for (let i = 0; i < lot.length; i += RECYCLAGES_PAR_DEMANDE) lots.push(lot.slice(i, i + RECYCLAGES_PAR_DEMANDE));
  return lots;
}

const totalPrix = (cartes: readonly Carte[]): number => cartes.reduce((s, c) => s + c.prix, 0);

function messageRecyclage(e: unknown): string {
  if (e instanceof ErreurJeu && e.code === 'reseau') return 'Connexion impossible : le recyclage demande le serveur.';
  if (e instanceof ErreurJeu) return `Recyclage refusé : ${e.message}`;
  return 'Le recyclage a échoué.';
}

export function PageCartes() {
  const { ouvertures, recyclages } = useJoueur();
  const [filtre, setFiltre] = useState<Filtre>('tout');
  const [tri, setTri] = useState<CleTri>('date');
  const [ordre, setOrdre] = useState<Ordre>('desc');
  const [affichees, setAffichees] = useState(PAR_CHARGEMENT);
  const [choisie, setChoisie] = useState<Carte | null>(null);
  const [enCours, setEnCours] = useState<Set<string>>(new Set());
  const [recyclees, setRecyclees] = useState<Map<string, number>>(new Map());
  const [erreur, setErreur] = useState<string | null>(null);
  /** Mode sélection : les doublons choisis (null : mode désactivé). */
  const [selection, setSelection] = useState<Set<string> | null>(null);
  const [toutRecycler, setToutRecycler] = useState(false);
  /** Doublon à recycler seul, après confirmation. */
  const [unARecycler, setUnARecycler] = useState<Carte | null>(null);
  const enAttente = useRef(new Map<number, { recyclages: RecyclageSigne[]; minuteur: number }>());

  // Page quittée pendant une animation : les recyclages sont enregistrés quand même.
  useEffect(() => {
    const attente = enAttente.current;
    return () => {
      for (const { recyclages, minuteur } of attente.values()) {
        window.clearTimeout(minuteur);
        enregistrerRecyclages(recyclages);
      }
      attente.clear();
    };
  }, []);

  const infos = useMemo(() => possessions(ouvertures, recyclages), [ouvertures, recyclages]);

  const toutes = useMemo<Carte[]>(
    () =>
      cartesObtenues(ouvertures, recyclages).flatMap((c) => {
        const pays = carteParId(c.paysId);
        return pays ? [{ ...c, pays, rarete: rareteCarte(pays), prix: prixCarte(pays) }] : [];
      }),
    [ouvertures, recyclages],
  );

  const filtrees = useMemo(() => {
    const liste = toutes.filter((c) =>
      filtre === 'tout' ? true : filtre === 'doublons' ? c.doublon : c.rarete === filtre,
    );
    const cmp = comparer(tri);
    return liste.sort((a, b) => (ordre === 'asc' ? cmp(a, b) : cmp(b, a)));
  }, [toutes, filtre, tri, ordre]);
  const visibles = filtrees.slice(0, affichees);

  function choisirFiltre(f: Filtre) {
    setFiltre(f);
    setAffichees(PAR_CHARGEMENT);
  }

  const doublons = useMemo(() => toutes.filter((c) => c.doublon && !recyclees.has(c.cle)), [toutes, recyclees]);
  const choisies = selection ? doublons.filter((c) => selection.has(c.cle)) : [];

  function basculer(carte: Carte) {
    if (!carte.doublon) return;
    setSelection((s) => {
      const suite = new Set(s);
      if (!suite.delete(carte.cle)) suite.add(carte.cle);
      return suite;
    });
  }

  /** Recycle des doublons d'un coup : animation rapide, puis les cartes quittent la collection. */
  async function recycler(cartes: readonly Carte[]) {
    const aRecycler = cartes.filter((c) => c.doublon && !enCours.has(c.cle) && !recyclees.has(c.cle));
    if (aRecycler.length === 0) return;
    const cles = aRecycler.map((c) => c.cle);
    setErreur(null);
    setEnCours((s) => new Set([...s, ...cles]));
    try {
      for (const [i, lot] of lotsDeRecyclage(aRecycler).entries()) {
        const { recyclages } = await demanderRecyclage(lot);
        // Même son qu'un achat, une seule fois même pour une grosse vente.
        if (i === 0 && obtenirDonnees().sons) sonPieces();
        setRecyclees((m) => {
          const suite = new Map(m);
          for (const r of recyclages) suite.set(cleCarte(r.ouverture, r.index), r.pieces);
          return suite;
        });
        const numero = Date.now() + Math.random();
        const minuteur = window.setTimeout(() => {
          enAttente.current.delete(numero);
          enregistrerRecyclages(recyclages);
          setRecyclees((m) => {
            const suite = new Map(m);
            for (const r of recyclages) suite.delete(cleCarte(r.ouverture, r.index));
            return suite;
          });
        }, DUREE_ANIMATION_RECYCLAGE);
        enAttente.current.set(numero, { recyclages, minuteur });
      }
      setSelection(null);
    } catch (e) {
      setErreur(messageRecyclage(e));
    } finally {
      setEnCours((s) => {
        const suite = new Set(s);
        for (const cle of cles) suite.delete(cle);
        return suite;
      });
    }
  }

  return (
    <>
      <h1 className={page.titre}>Mes cartes</h1>
      <p className={page.intro}>
        Toutes vos cartes, doublons compris. Un doublon se recycle contre des pièces, seul, en sélection ou tous d’un coup.
      </p>

      {toutes.length === 0 ? (
        <section className={page.encart}>
          <p>
            Aucune carte pour l’instant : <Link to="/">ouvrez votre premier pack depuis l’accueil</Link>.
          </p>
        </section>
      ) : (
        <>
          <div className={styles.filtres} role="group" aria-label="Filtrer les cartes">
            {FILTRES.map((f) => (
              <button
                key={f.id}
                type="button"
                className={styles.filtre}
                aria-pressed={filtre === f.id}
                onClick={() => choisirFiltre(f.id)}
              >
                {f.libelle}
              </button>
            ))}
          </div>

          <div className={styles.tri}>
            <label>
              Trier par{' '}
              <select value={tri} onChange={(e) => setTri(e.target.value as CleTri)}>
                {TRIS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.libelle}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className={styles.ordre}
              onClick={() => setOrdre((o) => (o === 'desc' ? 'asc' : 'desc'))}
              aria-label={ordre === 'desc' ? 'Ordre décroissant (changer en croissant)' : 'Ordre croissant (changer en décroissant)'}
            >
              {ordre === 'desc' ? 'Décroissant ↓' : 'Croissant ↑'}
            </button>
          </div>

          {filtrees.length > 0 && (
            <p className={styles.compteur} aria-live="polite">
              {filtre === 'tout'
                ? pluriel(toutes.length, 'carte')
                : `${pluriel(filtrees.length, 'carte')} sur ${nombre(toutes.length)}`}
              {visibles.length < filtrees.length && ` · ${nombre(visibles.length)} affichées`}
            </p>
          )}

          {doublons.length > 0 && (
            <div className={styles.lot} role="group" aria-label="Recycler plusieurs doublons">
              <button
                type="button"
                className={styles.filtre}
                aria-pressed={selection !== null}
                onClick={() => setSelection((s) => (s ? null : new Set()))}
              >
                {selection ? 'Annuler la sélection' : 'Sélectionner des doublons'}
              </button>
              <button
                type="button"
                className={styles.recycler}
                onClick={() => setToutRecycler(true)}
                disabled={enCours.size > 0}
              >
                Recycler tous les doublons · {nombre(totalPrix(doublons))} <Piece />
              </button>
            </div>
          )}

          {erreur && (
            <p className={styles.erreur} role="alert">
              {erreur}
            </p>
          )}

          {filtrees.length === 0 ? (
            <p className={styles.vide}>Aucune carte pour ce filtre.</p>
          ) : (
            <ul className={styles.grille}>
              {visibles.map((c) => {
                const gain = recyclees.get(c.cle);
                return (
                  <li
                    key={c.cle}
                    className={styles.element}
                    data-recyclee={gain !== undefined}
                    data-choisie={selection?.has(c.cle) || undefined}
                    data-inactive={(selection && !c.doublon) || undefined}
                  >
                    <div className={styles.carte}>
                      <CarteJeu
                        carte={c.pays}
                        badge={c.doublon ? `Doublon ${c.exemplaire}/${c.total}` : undefined}
                        onSelection={() => (selection ? basculer(c) : setChoisie(c))}
                      />
                      {selection && c.doublon && (
                        <span className={styles.coche} aria-hidden="true">
                          {selection.has(c.cle) ? '✓' : ''}
                        </span>
                      )}
                    </div>
                    {gain !== undefined && (
                      <span className={styles.gain} aria-hidden="true">
                        +{gain} <Piece />
                      </span>
                    )}
                    <p className={styles.legende}>
                      {new Date(c.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}
                      {!c.doublon && c.total > 1 && ` · ${pluriel(c.total - 1, 'doublon')}`}
                    </p>
                    {c.doublon && selection && (
                      <button
                        type="button"
                        className={styles.recycler}
                        aria-pressed={selection.has(c.cle)}
                        onClick={() => basculer(c)}
                        disabled={enCours.has(c.cle) || gain !== undefined}
                      >
                        {selection.has(c.cle) ? 'Sélectionnée' : 'Sélectionner'} · {nombre(c.prix)} <Piece />
                      </button>
                    )}
                    {c.doublon && !selection && (
                      <button
                        type="button"
                        className={styles.recycler}
                        onClick={() => setUnARecycler(c)}
                        disabled={enCours.has(c.cle) || gain !== undefined}
                      >
                        Recycler · {nombre(c.prix)} <Piece />
                      </button>
                    )}
                    {!c.doublon && (
                      <p className={styles.prix}>
                        Valeur {nombre(c.prix)} <Piece />
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {visibles.length < filtrees.length && (
            <button type="button" className={styles.plus} onClick={() => setAffichees((n) => n + PAR_CHARGEMENT)}>
              Charger plus
            </button>
          )}
        </>
      )}

      {selection && (
        <div className={styles.barreSelection} role="region" aria-label="Doublons sélectionnés">
          <p aria-live="polite">
            <strong>{pluriel(choisies.length, 'doublon')}</strong> · {nombre(totalPrix(choisies))} <Piece />
          </p>
          <button
            type="button"
            className={styles.filtre}
            onClick={() => setSelection(new Set(filtrees.filter((c) => c.doublon && !recyclees.has(c.cle)).map((c) => c.cle)))}
          >
            Tout sélectionner
          </button>
          <button
            type="button"
            className={styles.recyclerGrand}
            onClick={() => void recycler(choisies)}
            disabled={choisies.length === 0 || enCours.size > 0}
          >
            {enCours.size > 0 ? 'Recyclage…' : 'Recycler la sélection'}
          </button>
        </div>
      )}

      {toutRecycler && (
        <Confirmation
          titre="Recycler tous les doublons ?"
          libelleConfirmer={`Recycler ${pluriel(doublons.length, 'doublon')}`}
          onAnnuler={() => setToutRecycler(false)}
          onConfirmer={() => {
            setToutRecycler(false);
            void recycler(doublons);
          }}
        >
          <p>
            Vous gardez un exemplaire de chaque carte et gagnez{' '}
            <strong>
              {nombre(totalPrix(doublons))} <Piece />
            </strong>
            .
          </p>
        </Confirmation>
      )}

      {unARecycler && (
        <Confirmation
          titre={`Recycler ce doublon de ${unARecycler.pays.nom} ?`}
          libelleConfirmer={`Recycler · ${nombre(unARecycler.prix)} pièces`}
          onAnnuler={() => setUnARecycler(null)}
          onConfirmer={() => {
            setUnARecycler(null);
            void recycler([unARecycler]);
          }}
        >
          <p>
            Vous gardez votre premier exemplaire et gagnez{' '}
            <strong>
              {nombre(unARecycler.prix)} <Piece />
            </strong>
            . Un recyclage ne peut pas être annulé.
          </p>
        </Confirmation>
      )}

      {choisie && (
        <CarteAgrandie
          carte={choisie.pays}
          info={infos.get(choisie.paysId)}
          exemplaire={{ rang: choisie.exemplaire, total: choisie.total, date: choisie.date }}
          onFermer={() => setChoisie(null)}
          action={
            choisie.doublon && !recyclees.has(choisie.cle) ? (
              <button
                type="button"
                className={styles.recyclerGrand}
                onClick={() => {
                  setUnARecycler(choisie);
                  setChoisie(null);
                }}
              >
                Recycler ce doublon · {nombre(choisie.prix)} <Piece />
              </button>
            ) : undefined
          }
        />
      )}
    </>
  );
}
