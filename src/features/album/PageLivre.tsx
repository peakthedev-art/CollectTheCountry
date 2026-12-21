import { CarteJeu, CARTES_CONTINENT, CONTINENTS, PAYS, type Carte, type Continent } from '@/entities/pays';
import { nombre } from '@/shared/format';
import { CarteDuContinent } from './CarteDuContinent';
import { Case } from './Case';
import type { PageAlbum } from './pages';
import styles from './Album.module.css';

type Props = {
  page: PageAlbum;
  possedes: Set<string>;
  nouveaux: Set<string>;
  pose: string | null;
  onAgrandir: (carte: Carte) => void;
  onAllerContinent: (c: Continent) => void;
};

const nomContinent = (id: Continent) => CONTINENTS.find((c) => c.id === id)?.nom ?? id;

function Progression({ obtenus, total, libelle }: { obtenus: number; total: number; libelle: string }) {
  return (
    <div className={styles.progression}>
      <p>
        <strong>{nombre(obtenus)}</strong> / {nombre(total)} pays
      </p>
      <div
        className={styles.barre}
        role="progressbar"
        aria-label={libelle}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={obtenus}
      >
        <span style={{ transform: `scaleX(${total ? obtenus / total : 0})` }} />
      </div>
    </div>
  );
}

/** Contenu d'une page du livre. */
export function PageLivre({ page, possedes, nouveaux, pose, onAgrandir, onAllerContinent }: Props) {
  switch (page.type) {
    case 'blanche':
      return <div className={styles.page} aria-hidden="true" />;

    case 'sommaire':
      return (
        <section className={styles.page} aria-label="Sommaire">
          <h2 className={styles.titrePage}>Sommaire</h2>
          <Progression obtenus={PAYS.filter((p) => possedes.has(p.id)).length} total={PAYS.length} libelle="Progression de l’album" />
          <ol className={styles.sommaire}>
            {CONTINENTS.map((c) => {
              const pays = PAYS.filter((p) => p.continent === c.id);
              const obtenus = pays.filter((p) => possedes.has(p.id)).length;
              return (
                <li key={c.id}>
                  <button type="button" onClick={() => onAllerContinent(c.id)}>
                    <span>{c.nom}</span>
                    <span className={styles.pointilles} aria-hidden="true" />
                    <span>
                      {obtenus} / {pays.length}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      );

    case 'intro': {
      const pays = PAYS.filter((p) => p.continent === page.continent);
      const obtenus = pays.filter((p) => possedes.has(p.id)).length;
      const carte = CARTES_CONTINENT.find((c) => c.continent === page.continent);
      const carteObtenue = carte !== undefined && possedes.has(carte.id);
      return (
        <section className={`${styles.page} ${styles.intro}`} aria-label={nomContinent(page.continent)}>
          <h2 className={styles.titreContinent}>{nomContinent(page.continent)}</h2>
          <div className={styles.introCartes}>
            <CarteDuContinent continent={page.continent} possedes={possedes} />
            {carte && (
              <div className={styles.caseContinent} data-obtenue={carteObtenue} data-pose={pose === carte.id}>
                {carteObtenue ? (
                  <CarteJeu
                    carte={carte}
                    badge={nouveaux.has(carte.id) ? 'Nouveau' : undefined}
                    onSelection={() => onAgrandir(carte)}
                  />
                ) : (
                  <p>
                    Carte continent
                    <span>Pack continent au Marché</span>
                  </p>
                )}
              </div>
            )}
          </div>
          <Progression obtenus={obtenus} total={pays.length} libelle={`Progression : ${nomContinent(page.continent)}`} />
          <p className={styles.numeros}>
            Cartes {pays[0]?.id} à {pays.at(-1)?.id}
          </p>
        </section>
      );
    }

    case 'cases':
      return (
        <section
          className={styles.page}
          aria-label={`${nomContinent(page.continent)}, page ${page.rang} sur ${page.nombre}`}
        >
          <p className={styles.entetePage} aria-hidden="true">
            {nomContinent(page.continent)} · {page.rang} / {page.nombre}
          </p>
          <ul className={styles.cases}>
            {page.pays.map((p) => (
              <li key={p.id}>
                <Case
                  pays={p}
                  obtenu={possedes.has(p.id)}
                  nouveau={nouveaux.has(p.id)}
                  pose={pose === p.id}
                  onAgrandir={onAgrandir}
                />
              </li>
            ))}
          </ul>
        </section>
      );
  }
}
