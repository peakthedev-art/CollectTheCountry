import { useId } from 'react';
import page from '@/shared/Page.module.css';
import { modifierProfil, type Theme } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';
import styles from './PageProfil.module.css';

const THEMES: { id: Theme; libelle: string }[] = [
  { id: 'sombre', libelle: 'Sombre' },
  { id: 'clair', libelle: 'Clair' },
];

export function PageProfil() {
  const { profil } = useJoueur();
  const idPrenom = useId();

  return (
    <>
      <h1 className={page.titre}>Profil</h1>
      <section className={page.encart} aria-labelledby="titre-identite">
        <h2 id="titre-identite">Vous</h2>
        <label htmlFor={idPrenom} className={styles.libelle}>
          Prénom
        </label>
        <input
          id={idPrenom}
          className={styles.champ}
          type="text"
          autoComplete="given-name"
          maxLength={40}
          value={profil.prenom}
          onChange={(e) => modifierProfil({ prenom: e.target.value })}
        />
      </section>
      <section className={page.encart}>
        <fieldset className={styles.groupe}>
          <legend>
            <h2>Thème</h2>
          </legend>
          <div className={styles.choix}>
            {THEMES.map((t) => (
              <label key={t.id} className={styles.option}>
                <input
                  type="radio"
                  name="theme"
                  value={t.id}
                  checked={profil.theme === t.id}
                  onChange={() => modifierProfil({ theme: t.id })}
                />
                {t.libelle}
              </label>
            ))}
          </div>
        </fieldset>
      </section>
      <section className={page.encart} aria-labelledby="titre-donnees">
        <h2 id="titre-donnees">Données</h2>
        <p className={styles.note}>Export signé, import et effacement arrivent avec le lot 5.</p>
      </section>
    </>
  );
}
