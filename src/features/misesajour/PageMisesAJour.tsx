import { useEffect, useState } from 'react';
import page from '@/shared/Page.module.css';
import { VERSION } from '@/shared/version';
import { TYPES, VERSIONS } from './versions';
import styles from './PageMisesAJour.module.css';

const FORMAT = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' });
/** Espaces insécables : ni guillemet ni ponctuation seuls en bout de ligne. */
const typographie = (texte: string) => texte.replace(/« /g, '«\u00a0').replace(/ ([»:;!?%])/g, '\u00a0$1');
const dateDe = (jour: string) => FORMAT.format(new Date(jour));

/** Journal des versions : la liste des numéros à gauche, ce qui a changé dans la version choisie à droite. */
export function PageMisesAJour() {
  /** À l'arrivée : la plus récente déjà sortie. */
  const [choisie, setChoisie] = useState(() => VERSIONS.find((v) => !v.aVenir) ?? VERSIONS[0]!);
  // On y vient par le pied de page : sans cela, la page s'ouvrirait déjà défilée.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <div className={styles.page}>
      <h1 className={page.titre}>Mises à jour</h1>
      <p className={page.intro}>Tout ce qui a changé dans le jeu depuis la version 1.0.0. Choisissez une version pour voir le détail.</p>
      <div className={styles.journal}>
        <nav className={styles.menu} aria-label="Versions">
          <ul>
            {VERSIONS.map((v) => (
              <li key={v.version}>
                <button
                  type="button"
                  data-a-venir={v.aVenir ? true : undefined}
                  aria-current={v === choisie || undefined}
                  aria-controls="detail-version"
                  onClick={() => setChoisie(v)}
                >
                  <strong>{v.version}</strong>
                  <small>{v.titre}</small>
                </button>
              </li>
            ))}
          </ul>
        </nav>

        {/* `key` : chaque version s'affiche depuis le haut. */}
        <section key={choisie.version} id="detail-version" className={`${page.encart} ${styles.detail}`} tabIndex={0} aria-labelledby="titre-version" aria-live="polite">
          <h2 id="titre-version">
            <span className={styles.numero}>{choisie.version}</span> {choisie.titre}
          </h2>
          <p className={styles.date}>
            {choisie.version === VERSION && <strong>Version actuelle · </strong>}
            {choisie.aVenir && 'Sortie prévue : '}
            <time dateTime={choisie.date}>{choisie.aVenir ?? dateDe(choisie.date)}</time>
          </p>
          {choisie.aVenir && <p className={styles.attente}>Cette version n’est pas encore sortie. Ses changements s’afficheront ici.</p>}
          <ul className={styles.liste}>
            {(choisie.aVenir ? [] : choisie.changements).map(([type, texte]) => (
              <li key={texte}>
                <span className={styles.type} data-type={type}>
                  {TYPES[type]}
                </span>
                <span>{typographie(texte)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
