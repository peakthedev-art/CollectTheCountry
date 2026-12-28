import { CAPITALES, CarteJeu, CARTES_CONTINENT, CARTES_OBJET, CARTES_SPECIALES, compterAlbum, compterCapitales, CONTINENTS, OBJETS_PAR_PARTIE, PAYS, TROPHEES_TROISIEME_OBJET, TOTAL_CARTES, type Carte, type Continent } from '@/entities/pays';
import { nombre } from '@/shared/format';
import { CarteDuContinent } from './CarteDuContinent';
import { Case, CaseObjet, CaseSpeciale } from './Case';
import type { NomLivre, PageAlbum } from './pages';
import styles from './Album.module.css';

type Props = {
  page: PageAlbum;
  livre: NomLivre;
  possedes: Set<string>;
  nouveaux: Set<string>;
  pose: string | null;
  onAgrandir: (carte: Carte) => void;
  onAllerContinent: (c: Continent) => void;
  onAllerObjets: () => void;
  onAllerSpeciales: () => void;
};

/** Cases de la page des cartes spéciales : celles du jeu, puis de la place pour les prochaines. */
const CASES_SPECIALES = 9;

const nomContinent = (id: Continent) => CONTINENTS.find((c) => c.id === id)?.nom ?? id;

/** Cartes à réunir pour un continent : ses pays et sa carte continent, ou ses capitales. */
const cartesDuContinent = (id: Continent, livre: NomLivre) => (livre === 'capitales' ? CAPITALES : [...PAYS, ...CARTES_CONTINENT]).filter((c) => c.continent === id);

export function Progression({ obtenus, total, libelle, unite = 'cartes' }: { obtenus: number; total: number; libelle: string; unite?: string }) {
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
export function PageLivre({ page, livre, possedes, nouveaux, pose, onAgrandir, onAllerContinent, onAllerObjets, onAllerSpeciales }: Props) {
  const capitales = livre === 'capitales';
  const objetsObtenus = CARTES_OBJET.filter((o) => possedes.has(o.id)).length;
  const specialesObtenues = CARTES_SPECIALES.filter((c) => possedes.has(c.id)).length;
  switch (page.type) {
    case 'blanche':
      return <div className={styles.page} aria-hidden="true" />;

    case 'sommaire':
      return (
        <section className={styles.page} aria-label="Sommaire">
          <h2 className={styles.titrePage}>Sommaire</h2>
          <Progression obtenus={capitales ? compterCapitales(possedes) : compterAlbum(possedes)} total={capitales ? CAPITALES.length : TOTAL_CARTES} libelle="Progression de l’album" />
          <ol className={styles.sommaire}>
            {CONTINENTS.map((c) => {
              const cartes = cartesDuContinent(c.id, livre);
              const obtenus = cartes.filter((x) => possedes.has(x.id)).length;
              return (
                <li key={c.id}>
                  <button type="button" onClick={() => onAllerContinent(c.id)}>
                    <span>{c.nom}</span>
                    <span className={styles.pointilles} aria-hidden="true" />
                    <span>
                      {obtenus} / {cartes.length}
                    </span>
                  </button>
                </li>
              );
            })}
            {!capitales && (
              <>
                <li>
                  <button type="button" onClick={onAllerObjets}>
                    <span>Objets</span>
                    <span className={styles.pointilles} aria-hidden="true" />
                    <span>
                      {objetsObtenus} / {CARTES_OBJET.length}
                    </span>
                  </button>
                </li>
                <li>
                  <button type="button" onClick={onAllerSpeciales}>
                    <span>Cartes spéciales</span>
                    <span className={styles.pointilles} aria-hidden="true" />
                    <span>
                      {specialesObtenues} / {CARTES_SPECIALES.length}
                    </span>
                  </button>
                </li>
              </>
            )}
          </ol>
        </section>
      );

    case 'intro': {
      const pays = (capitales ? CAPITALES : PAYS).filter((p) => p.continent === page.continent);
      const cartes = cartesDuContinent(page.continent, livre);
      const obtenus = cartes.filter((c) => possedes.has(c.id)).length;
      const carte = capitales ? undefined : CARTES_CONTINENT.find((c) => c.continent === page.continent);
      const carteObtenue = carte !== undefined && possedes.has(carte.id);
      return (
        <section className={`${styles.page} ${styles.intro}`} aria-label={nomContinent(page.continent)}>
          <h2 className={styles.titreContinent}>{nomContinent(page.continent)}</h2>
          <div className={styles.introCartes}>
            <CarteDuContinent continent={page.continent} possedes={possedes} capitales={capitales} />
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
          <Progression obtenus={obtenus} total={cartes.length} libelle={`Progression : ${nomContinent(page.continent)}`} />
          <p className={styles.numeros}>
            Cartes {pays[0]?.id} à {pays.at(-1)?.id}{!capitales && ', plus la carte continent'}
          </p>
        </section>
      );
    }

    case 'introObjets':
      return (
        <section className={`${styles.page} ${styles.intro}`} aria-label="Objets">
          <h2 className={styles.titreContinent}>Objets</h2>
          <p className={styles.texteObjets}>
            Des coups spéciaux pour vos combats. Emportez-en {OBJETS_PAR_PARTIE} au plus par combat ({OBJETS_PAR_PARTIE + 1} contre le bot dès {nombre(TROPHEES_TROISIEME_OBJET)} trophées) ; chacun sert une fois.
          </p>
          <Progression obtenus={objetsObtenus} total={CARTES_OBJET.length} libelle="Progression : objets" unite="objets" />
        </section>
      );

    case 'objets':
      return (
        <section className={styles.page} aria-label={`Cartes objets, page ${page.rang}`}>
          <p className={styles.entetePage} aria-hidden="true">
            Objets · {page.rang}
          </p>
          <ul className={styles.cases}>
            {page.objets.map((o) => (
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

    case 'introSpeciales':
      return (
        <section className={`${styles.page} ${styles.intro}`} aria-label="Cartes spéciales">
          <h2 className={styles.titreContinent}>Cartes spéciales</h2>
          <p className={styles.texteObjets}>
            Des coups rares, gagnés lors d’évènements ou en fouillant bien. En combat, une carte spéciale s’utilise comme un
            objet, mais prend 2 places à elle seule. Elles sont hors du compte de l’album.
          </p>
          <Progression obtenus={specialesObtenues} total={CARTES_SPECIALES.length} libelle="Progression : cartes spéciales" />
        </section>
      );

    case 'speciales':
      return (
        <section className={styles.page} aria-label="Cases des cartes spéciales">
          <p className={styles.entetePage} aria-hidden="true">
            Cartes spéciales
          </p>
          <ul className={styles.cases}>
            {Array.from({ length: Math.max(CASES_SPECIALES, CARTES_SPECIALES.length) }, (_, i) => {
              const c = CARTES_SPECIALES[i];
              return (
                <li key={i}>
                  {c ? (
                    <CaseSpeciale
                      carte={c}
                      obtenu={possedes.has(c.id)}
                      nouveau={nouveaux.has(c.id)}
                      pose={pose === c.id}
                      onAgrandir={onAgrandir}
                    />
                  ) : (
                    <div className={`${styles.caseVide} ${styles.aVenir}`}>À venir</div>
                  )}
                </li>
              );
            })}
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
