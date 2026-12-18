import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import page from '@/shared/Page.module.css';
import { Piece } from '@/shared/Piece';
import { nombre, pluriel } from '@/shared/format';
import {
  CarteJeu,
  carteParId,
  prixCarte,
  RARETES,
  rareteCarte,
  type Carte as CarteDuJeu,
  type Rarete,
} from '@/entities/pays';
import { cartesObtenues, possessions, type CarteObtenue } from '@/entities/joueur/collection';
import { CarteAgrandie } from '@/entities/joueur/CarteAgrandie';
import { demanderRecyclage, ErreurJeu } from '@/entities/joueur/api';
import { enregistrerRecyclage, obtenirDonnees } from '@/entities/joueur/store';
import type { RecyclageSigne } from '@/shared/evenements';
import { useJoueur } from '@/entities/joueur/useJoueur';
import styles from './PageCartes.module.css';

const PAR_CHARGEMENT = 50;
const DUREE_ANIMATION_RECYCLAGE = 650;

type Filtre = 'tout' | 'doublons' | Rarete | 'continent';
type CleTri = 'date' | 'prix' | 'rarete';
type Ordre = 'desc' | 'asc';

const FILTRES: { id: Filtre; libelle: string }[] = [
  { id: 'tout', libelle: 'Tout' },
  { id: 'doublons', libelle: 'Doublons' },
  ...RARETES.map((r) => ({ id: r.id, libelle: r.nom })),
  { id: 'continent', libelle: 'Continents' },
];

const TRIS: { id: CleTri; libelle: string }[] = [
  { id: 'date', libelle: 'Date d’obtention' },
  { id: 'prix', libelle: 'Prix' },
  { id: 'rarete', libelle: 'Rareté' },
];

/** Les cartes continent se rangent au-dessus de toutes les raretés. */
const RANG_RARETE = new Map<Rarete | 'continent', number>([...RARETES.map((r, i) => [r.id, i] as const), ['continent', RARETES.length]]);

type Carte = CarteObtenue & { pays: CarteDuJeu; rarete: Rarete | 'continent'; prix: number };

const pourcent = (c: CarteDuJeu) => Math.round(((c.pouvoir + c.defense) / 200) * 100);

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
  }
}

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
  const enAttente = useRef(new Map<string, { recyclage: RecyclageSigne; minuteur: number }>());

  // Page quittée pendant une animation : le recyclage est enregistré quand même.
  useEffect(() => {
    const attente = enAttente.current;
    return () => {
      for (const { recyclage, minuteur } of attente.values()) {
        window.clearTimeout(minuteur);
        enregistrerRecyclage(recyclage);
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

  async function recycler(carte: Carte) {
    if (enCours.has(carte.cle) || recyclees.has(carte.cle)) return;
    const { ouvertures: toutesOuvertures, recyclages: dejaRecycles } = obtenirDonnees();
    // Preuve de doublon : le premier exemplaire restant du même pays.
    const premiere = cartesObtenues(toutesOuvertures, dejaRecycles).find(
      (c) => c.paysId === carte.paysId && c.cle !== carte.cle,
    );
    const ouverture = toutesOuvertures.find((o) => o.id === carte.ouverture);
    const ouverturePreuve = premiere && toutesOuvertures.find((o) => o.id === premiere.ouverture);
    if (!ouverture || !premiere || !ouverturePreuve || !carte.doublon) return;

    setErreur(null);
    setEnCours((s) => new Set(s).add(carte.cle));
    try {
      const { recyclage } = await demanderRecyclage(
        { ouverture, index: carte.index },
        { ouverture: ouverturePreuve, index: premiere.index },
      );
      // Animation rapide, puis la carte quitte la collection.
      setRecyclees((m) => new Map(m).set(carte.cle, recyclage.pieces));
      const minuteur = window.setTimeout(() => {
        enAttente.current.delete(carte.cle);
        enregistrerRecyclage(recyclage);
        setRecyclees((m) => {
          const suite = new Map(m);
          suite.delete(carte.cle);
          return suite;
        });
      }, DUREE_ANIMATION_RECYCLAGE);
      enAttente.current.set(carte.cle, { recyclage, minuteur });
    } catch (e) {
      setErreur(messageRecyclage(e));
    } finally {
      setEnCours((s) => {
        const suite = new Set(s);
        suite.delete(carte.cle);
        return suite;
      });
    }
  }

  return (
    <>
      <h1 className={page.titre}>Mes cartes</h1>
      <p className={page.intro}>
        Toutes vos cartes, doublons compris. Un doublon peut être recyclé contre des pièces.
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

          <p className={styles.compteur} aria-live="polite">
            {nombre(visibles.length)} {visibles.length > 1 ? 'cartes affichées' : 'carte affichée'} sur{' '}
            {nombre(filtrees.length)}
          </p>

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
                  <li key={c.cle} className={styles.element} data-recyclee={gain !== undefined}>
                    <div className={styles.carte}>
                      <CarteJeu
                        carte={c.pays}
                        badge={c.doublon ? `Doublon ${c.exemplaire}/${c.total}` : undefined}
                        onSelection={() => setChoisie(c)}
                      />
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
                    {c.doublon && (
                      <button
                        type="button"
                        className={styles.recycler}
                        onClick={() => void recycler(c)}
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
                  const carte = choisie;
                  setChoisie(null);
                  void recycler(carte);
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
