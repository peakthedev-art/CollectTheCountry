import { useEffect } from 'react';
import page from '@/shared/Page.module.css';
import { VERSION } from '@/shared/version';
import { TYPES, VERSIONS } from './versions';
import styles from './PageMisesAJour.module.css';

const FORMAT = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' });

/** Journal des versions : ce qui a été ajouté, modifié, corrigé ou retiré depuis la 1.0.0. */
export function PageMisesAJour() {
  // On y vient par le pied de page : sans cela, la page s'ouvrirait sur les plus anciennes versions.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <>
      <h1 className={page.titre}>Mises à jour</h1>
      <p className={page.intro}>Tout ce qui a changé dans le jeu depuis la version 1.0.0, de la plus récente à la plus ancienne.</p>
      {VERSIONS.map((v) => (
        <section key={v.version} className={page.encart} aria-labelledby={`version-${v.version}`}>
          <header className={styles.entete}>
            <h2 id={`version-${v.version}`}>
              <span className={styles.numero}>{v.version}</span> {v.titre}
            </h2>
            <p>
              {v.version === VERSION && <strong>Version actuelle · </strong>}
              <time dateTime={v.date}>{FORMAT.format(new Date(v.date))}</time>
            </p>
          </header>
          <ul className={styles.liste}>
            {v.changements.map(([type, texte]) => (
              <li key={texte}>
                <span className={styles.type} data-type={type}>
                  {TYPES[type]}
                </span>
                <span>{texte}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
