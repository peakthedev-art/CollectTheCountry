import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import page from '@/shared/Page.module.css';
import { FOND_DEFAUT, FONDS, Pack, SKIN_DEFAUT, SKINS } from '@/entities/marche';
import { Fond } from '@/entities/marche/Fond';
import { skinsPossedes } from '@/entities/joueur/collection';
import { activerSons, choisirFondSite, choisirSkinPack, modifierProfil, noterDecouverte, type Theme } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';
import styles from './PageParametres.module.css';

const THEMES: { id: Theme; libelle: string }[] = [
  { id: 'sombre', libelle: 'Nuit' },
  { id: 'clair', libelle: 'Jour' },
];

/** Paramètres : thème du site, fond, sons et décoration des packs (les decks se composent dans « Jouer »). */
export function PageParametres() {
  const { profil, achats, skinPack, fondSite, sons } = useJoueur();
  const possedes = useMemo(() => skinsPossedes(achats, SKIN_DEFAUT), [achats]);
  const actuel = skinPack !== null && possedes.has(skinPack) ? skinPack : SKIN_DEFAUT;
  const fondsPossedes = useMemo(() => skinsPossedes(achats, FOND_DEFAUT), [achats]);
  const fond = fondSite !== null && fondsPossedes.has(fondSite) ? fondSite : FOND_DEFAUT;

  return (
    <>
      <h1 className={page.titre}>Paramètres</h1>

      <section className={page.encart}>
        <fieldset className={styles.groupe}>
          <legend>
            <h2>Thème du site</h2>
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

      <section className={page.encart}>
        <fieldset className={styles.groupe}>
          <legend>
            <h2>Fond du site</h2>
          </legend>
          <p className={styles.note}>
            Chaque fond a une version jour et une version nuit. Ils s’achètent au <Link to="/marche">Marché</Link>.
          </p>
          <ul className={`${styles.skins} ${styles.fonds}`}>
            {FONDS.map((f) => {
              const possede = fondsPossedes.has(f.id);
              return (
                <li key={f.id}>
                  <label className={styles.skin} data-verrouille={!possede}>
                    <input
                      type="radio"
                      name="fond"
                      value={f.id}
                      checked={fond === f.id}
                      disabled={!possede}
                      onChange={() => choisirFondSite(f.id)}
                    />
                    <span className={styles.apercuFond}>
                      <Fond id={f.id} apercu />
                    </span>
                    <span className={styles.nom}>{f.nom}</span>
                    <span className={styles.etat}>{fond === f.id ? 'Utilisé' : possede ? 'Possédé' : 'Au Marché'}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      </section>

      <section className={page.encart}>
        <h2>Sons</h2>
        <label className={styles.option}>
          <input type="checkbox" checked={sons} onChange={(e) => activerSons(e.target.checked)} />
          Sons des packs, des cartes, de l’album, du marché et du pile ou face
        </label>
      </section>

      <section className={page.encart}>
        <fieldset className={styles.groupe}>
          <legend>
            <h2>Décoration des packs</h2>
          </legend>
          <p className={styles.note}>
            Un pack muté prend toujours la couleur de sa rareté. D’autres décorations s’achètent au{' '}
            <Link to="/marche">Marché</Link>.
          </p>
          <ul className={styles.skins}>
            {SKINS.map((s) => {
              const possede = possedes.has(s.id);
              return (
                <li key={s.id}>
                  <label className={styles.skin} data-verrouille={!possede}>
                    <input
                      type="radio"
                      name="skin"
                      value={s.id}
                      checked={actuel === s.id}
                      disabled={!possede}
                      onChange={() => {
                        choisirSkinPack(s.id);
                        noterDecouverte('decor');
                      }}
                    />
                    <span className={styles.visuel}>
                      <Pack skin={s.id} />
                    </span>
                    <span className={styles.nom}>{s.nom}</span>
                    <span className={styles.etat}>
                      {actuel === s.id ? 'Utilisée' : possede ? 'Possédée' : 'Au Marché'}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      </section>
    </>
  );
}
