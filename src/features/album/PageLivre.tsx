import { CarteJeu, CARTES_CONTINENT, CARTES_OBJET, CHANCE_OBJET, CONTINENTS, OBJETS_PAR_PARTIE, PAYS, type Carte, type Continent } from '@/entities/pays';
import { nombre } from '@/shared/format';
import { CarteDuContinent } from './CarteDuContinent';
import { Case, CaseObjet } from './Case';
import type { PageAlbum } from './pages';
import styles from './Album.module.css';

type Props = {
  page: PageAlbum;
  possedes: Set<string>;
  nouveaux: Set<string>;
  pose: string | null;
  onAgrandir: (carte: Carte) => void;
  onAllerContinent: (c: Continent) => void;
  onAllerObjets: () => void;
};

const nomContinent = (id: Continent) => CONTINENTS.find((c) => c.id === id)?.nom ?? id;

function Progression({ obtenus, total, libelle, unite = 'pays' }: { obtenus: number; total: number; libelle: string; unite?: string }) {
  return (
    <div className={styles.progression}>
      <p>
        <strong>{nombre(obtenus)}</strong> / {nombre(total)} {unite}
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
export function PageLivre({ page, possedes, nouveaux, pose, onAgrandir, onAllerContinent, onAllerObjets }: Props) {
  const objetsObtenus = CARTES_OBJET.filter((o) => possedes.has(o.id)).length;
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
            <li>
              <button type="button" onClick={onAllerObjets}>
                <span>Objets</span>
                <span className={styles.pointilles} aria-hidden="true" />
                <span>
                  {objetsObtenus} / {CARTES_OBJET.length}
                </span>
              </button>
            </li>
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

    case 'introObjets':
      return (
        <section className={`${styles.page} ${styles.intro}`} aria-label="Objets">
          <h2 className={styles.titreContinent}>Objets</h2>
          <p className={styles.texteObjets}>
            Des coups spéciaux pour vos combats. Emportez-en {OBJETS_PAR_PARTIE} par partie ; chacun sert une fois, et vous
            ne perdez jamais la carte.
          </p>
          <Progression obtenus={objetsObtenus} total={CARTES_OBJET.length} libelle="Progression : objets" unite="objets" />
          <p className={styles.numeros}>
            Cartes {CARTES_OBJET[0]?.id} à {CARTES_OBJET.at(-1)?.id} · {CHANCE_OBJET} % de chances par carte de pack
          </p>
        </section>
      );

    case 'objets':
      return (
        <section className={styles.page} aria-label="Cartes objets">
          <p className={styles.entetePage} aria-hidden="true">
            Objets
          </p>
          <ul className={styles.cases}>
            {CARTES_OBJET.map((o) => (
              <li key={o.id}>
                <CaseObjet
                  objet={o}
                  obtenu={possedes.has(o.id)}
                  nouveau={nouveaux.has(o.id)}
                  pose={pose === o.id}
                  onAgrandir={onAgrandir}
                />
              </li>
            ))}
          </ul>
        </section>
      );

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
