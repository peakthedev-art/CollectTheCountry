import { useMemo } from 'react';
import page from '@/shared/Page.module.css';
import { FOND_DEFAUT, FONDS, Pack, SKIN_CARTE_DEFAUT, SKIN_DEFAUT, SKINS, SKINS_CARTES } from '@/entities/marche';
import { ApercuSkinCarte, PAYS_APERCU } from '@/entities/pays';
import { Fond } from '@/entities/marche/Fond';
import { skinsPossedes } from '@/entities/joueur/collection';
import { activerSons, choisirFondSite, choisirSkinCarte, choisirSkinPack, modifierProfil, noterDecouverte, type Theme } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { ChoixDecor } from './ChoixDecor';
import styles from './PageParametres.module.css';

const THEMES: { id: Theme; libelle: string }[] = [
  { id: 'sombre', libelle: 'Nuit' },
  { id: 'clair', libelle: 'Jour' },
];

/** Paramètres : thème du site, fond, sons, skin des cartes et décoration des packs (les decks se composent dans « Jouer »). */
export function PageParametres() {
  const { profil, achats, skinPack, skinCarte, fondSite, sons } = useJoueur();
  const possedes = useMemo(() => skinsPossedes(achats, SKIN_DEFAUT), [achats]);
  const actuel = skinPack !== null && possedes.has(skinPack) ? skinPack : SKIN_DEFAUT;
  const fondsPossedes = useMemo(() => skinsPossedes(achats, FOND_DEFAUT), [achats]);
  const fond = fondSite !== null && fondsPossedes.has(fondSite) ? fondSite : FOND_DEFAUT;
  const cartesPossedees = useMemo(() => skinsPossedes(achats, SKIN_CARTE_DEFAUT), [achats]);
  const carte = skinCarte !== null && cartesPossedees.has(skinCarte) ? skinCarte : SKIN_CARTE_DEFAUT;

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
            Chaque fond a une version jour et une version nuit.
          </p>
          <ChoixDecor
            nom="fond"
            articles={FONDS.filter((f) => !f.retire || fondsPossedes.has(f.id))}
            possedes={fondsPossedes}
            actuel={fond}
            large
            apercu={(id) => (
              <span className={styles.apercuFond}>
                <Fond id={id} apercu />
              </span>
            )}
            onChoisir={choisirFondSite}
          />
        </fieldset>
      </section>

      <section className={page.encart}>
        <h2>Sons</h2>
        <label className={styles.option}>
          <input type="checkbox" checked={sons} onChange={(e) => activerSons(e.target.checked)} />
          Sons des packs, des cartes, de l’album, du marché et des combats
        </label>
      </section>

      <section className={page.encart}>
        <fieldset className={styles.groupe}>
          <legend>
            <h2>Skin des cartes</h2>
          </legend>
          <p className={styles.note}>Pour toutes vos cartes de pays, même en combat.</p>
          <ChoixDecor
            nom="skin-carte"
            articles={SKINS_CARTES}
            possedes={cartesPossedees}
            actuel={carte}
            apercu={(id) => (
              <span className={`${styles.visuel} ${styles.visuelCarte}`}>
                <ApercuSkinCarte skin={id} pays={PAYS_APERCU} />
              </span>
            )}
            onChoisir={choisirSkinCarte}
          />
        </fieldset>
      </section>

      <section className={page.encart}>
        <fieldset className={styles.groupe}>
          <legend>
            <h2>Décoration des packs</h2>
          </legend>
          <p className={styles.note}>
            Un pack muté prend toujours la couleur de sa rareté.
          </p>
          <ChoixDecor
            nom="skin"
            articles={SKINS}
            possedes={possedes}
            actuel={actuel}
            apercu={(id) => (
              <span className={styles.visuel}>
                <Pack skin={id} />
              </span>
            )}
            onChoisir={(id) => {
              choisirSkinPack(id);
              noterDecouverte('decor');
            }}
          />
        </fieldset>
      </section>
    </>
  );
}
