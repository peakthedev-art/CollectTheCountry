import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import page from '@/shared/Page.module.css';
import { CartePays, paysParId, RARETES, rareteDe, type Pays, type Rarete } from '@/entities/pays';
import { cartesObtenues, possessions, type CarteObtenue } from '@/entities/joueur/collection';
import { CarteAgrandie } from '@/entities/joueur/CarteAgrandie';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { nombre, pluriel } from '@/shared/format';
import styles from './PageCartes.module.css';

const PAR_CHARGEMENT = 20;

type Filtre = 'tout' | 'doublons' | Rarete;

const FILTRES: { id: Filtre; libelle: string }[] = [
  { id: 'tout', libelle: 'Tout' },
  { id: 'doublons', libelle: 'Doublons' },
  ...RARETES.map((r) => ({ id: r.id, libelle: r.nom })),
];

export function PageCartes() {
  const { ouvertures } = useJoueur();
  const [filtre, setFiltre] = useState<Filtre>('tout');
  const [affichees, setAffichees] = useState(PAR_CHARGEMENT);
  const [choisie, setChoisie] = useState<(CarteObtenue & { pays: Pays }) | null>(null);
  const infos = useMemo(() => possessions(ouvertures), [ouvertures]);

  // De la plus récente à la plus ancienne ; un doublon est une carte à part.
  const toutes = useMemo(
    () =>
      cartesObtenues(ouvertures)
        .reverse()
        .flatMap((c) => {
          const pays = paysParId(c.paysId);
          return pays ? [{ ...c, pays, rarete: rareteDe(pays.pouvoir, pays.defense) }] : [];
        }),
    [ouvertures],
  );

  const filtrees = useMemo(
    () =>
      toutes.filter((c) => (filtre === 'tout' ? true : filtre === 'doublons' ? c.doublon : c.rarete === filtre)),
    [toutes, filtre],
  );
  const visibles = filtrees.slice(0, affichees);

  function choisirFiltre(f: Filtre) {
    setFiltre(f);
    setAffichees(PAR_CHARGEMENT);
  }

  return (
    <>
      <h1 className={page.titre}>Mes cartes</h1>
      <p className={page.intro}>Toutes vos cartes, doublons compris, de la plus récente à la plus ancienne.</p>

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

          <p className={styles.compteur} aria-live="polite">
            {nombre(visibles.length)} {visibles.length > 1 ? 'cartes affichées' : 'carte affichée'} sur{' '}
            {nombre(filtrees.length)}
          </p>

          {filtrees.length === 0 ? (
            <p className={styles.vide}>Aucune carte pour ce filtre.</p>
          ) : (
            <ul className={styles.grille}>
              {visibles.map((c) => (
                <li key={c.cle}>
                  <CartePays
                    pays={c.pays}
                    badge={c.doublon ? `Doublon ${c.exemplaire}/${c.total}` : undefined}
                    onSelection={() => setChoisie(c)}
                  />
                  <p className={styles.date}>
                    {new Date(c.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}
                    {!c.doublon && c.total > 1 && ` · ${pluriel(c.total - 1, 'doublon')}`}
                  </p>
                </li>
              ))}
            </ul>
          )}

          {visibles.length < filtrees.length && (
            <button
              type="button"
              className={styles.plus}
              onClick={() => setAffichees((n) => n + PAR_CHARGEMENT)}
            >
              Charger plus
            </button>
          )}
        </>
      )}

      {choisie && (
        <CarteAgrandie
          pays={choisie.pays}
          info={infos.get(choisie.paysId)}
          exemplaire={{ rang: choisie.exemplaire, total: choisie.total, date: choisie.date }}
          onFermer={() => setChoisie(null)}
        />
      )}
    </>
  );
}
