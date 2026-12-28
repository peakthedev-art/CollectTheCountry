import { useEffect } from 'react';
import page from '@/shared/Page.module.css';
import sources from '@/data/sources.json';
import { CAPITALES, CARTES_CONTINENT, CARTES_OBJET, RARETES, TOTAL_CARTES, TOTAL_PAYS } from '@/entities/pays';
import { noterDecouverte } from '@/entities/joueur/store';
import styles from './PageAPropos.module.css';

export function PageAPropos() {
  // Page lue : succès « Nerd originel ».
  useEffect(() => {
    noterDecouverte('apropos');
  }, []);

  return (
    <>
      <h1 className={page.titre}>À propos</h1>
      <p className={page.intro}>
        Collect The Country réunit {TOTAL_PAYS} pays : les 193 membres de l’ONU, le Vatican, la Palestine, le Kosovo et
        Taïwan. Avec {CARTES_CONTINENT.length} cartes continent et {CARTES_OBJET.length} objets, l’album compte{' '}
        {TOTAL_CARTES} cartes ; les {CAPITALES.length} capitales ont le leur. Chaque carte de pays ou de capitale montre deux repères réels, ramenés sur une échelle de 0 à 200.
      </p>

      <section className={page.encart} aria-labelledby="titre-calcul">
        <h2 id="titre-calcul">Calcul des points</h2>
        <ul className={styles.liste}>
          <li>
            <strong>Pouvoir (ATQ)</strong> : le PIB du pays.
          </li>
          <li>
            <strong>Défense (DEF)</strong> : 70 % les dépenses militaires, 30 % les effectifs des forces armées.
          </li>
          <li>
            <strong>Capitales</strong> : le pouvoir vient des touristes étrangers par an, la défense du PIB de la ville. Même échelle, avec une
            courbe qui creuse l’écart entre petites et grandes villes (puissance 1,6), pour des raretés réparties à peu près comme celles des pays.
          </li>
          <li>
            Échelle logarithmique : score = 2 × arrondi(100 × (ln valeur − ln minimum) ÷ (ln maximum − ln minimum)), soit
            de 0 à 200.
          </li>
          <li>
            Les huit cartes Ultimes sortent de l’échelle : États-Unis, Chine, Tokyo et Séoul 230 de pouvoir et 250 de défense,
            Russie, Inde, Paris et Londres 250 de pouvoir et 230 de défense.
          </li>
          <li>
            Rareté : total des deux scores sur 400 —{' '}
            {RARETES.filter((r) => r.id !== 'ultime')
              .map((r) => `${r.nom} jusqu’à ${r.id === 'mythique' ? 100 : r.maxPourcent} %`)
              .join(', ')}
            , Ultime au-delà (ces huit cartes seulement).
          </li>
        </ul>
      </section>

      <section className={page.encart} aria-labelledby="titre-sources">
        <h2 id="titre-sources">Sources</h2>
        <div className={styles.tableau}>
          <table>
            <thead>
              <tr>
                <th scope="col">Usage</th>
                <th scope="col">Série</th>
                <th scope="col">Dernière année</th>
              </tr>
            </thead>
            <tbody>
              {sources.series.map((s) => (
                <tr key={s.indicateur}>
                  <td>{s.usage}</td>
                  <td>
                    {s.nom} <span className={styles.code}>({s.indicateur})</span>
                  </td>
                  <td>{s.annee}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className={styles.liste}>
          <li>
            PIB et effectifs : Banque mondiale, licence CC BY 4.0. Effectifs d’après l’IISS (The Military Balance).
          </li>
          <li>
            Dépenses militaires : SIPRI Military Expenditure Database, via la Banque mondiale, usage non commercial avec
            citation.
          </li>
          <li>Liste des pays et capitales : projet mledoze/countries, licence ODbL 1.0.</li>
          <li>
            Capitales, touristes : Euromonitor (Top 100 City Destinations 2025) pour Bangkok, Londres, Paris et Kuala Lumpur ; les
            autres sont estimés, souvent à partir de chiffres plus anciens réunis par Wikipédia (List of cities by international visitors).
          </li>
          <li>
            Capitales, PIB : dernière valeur trouvée dans les listes de Wikipédia (List of cities by GDP, List of metropolitan areas by
            GDP, List of EU metropolitan regions by GDP), licence CC BY-SA 4.0 ; sinon une part estimée du PIB du pays.
          </li>
          <li>Drapeaux : projet lipis/flag-icons, licence MIT.</li>
          <li>Polices : Bricolage Grotesque et Inter, licence SIL Open Font License.</li>
        </ul>
        <p className={styles.note}>
          Pour chaque pays, la dernière valeur disponible est retenue. Données calculées le{' '}
          {new Date(sources.genereLe).toLocaleDateString('fr-FR', { dateStyle: 'long' })}.
        </p>
      </section>

      <section className={page.encart} aria-labelledby="titre-estimes">
        <h2 id="titre-estimes">Scores estimés à la main</h2>
        <p>
          Faute de donnée publiée, un score a été estimé pour {sources.estimes.length} pays ; un pays sans armée reçoit
          une défense de 0 à 5.
        </p>
        <p className={styles.note}>{sources.estimes.join(', ')}.</p>
        <p>
          Capitales : {CAPITALES.filter((c) => c.estime).length} cartes sur {CAPITALES.length} ont au moins un score estimé. Prenez-les comme des ordres
          de grandeur ; chacune le signale quand on l’agrandit.
        </p>
      </section>
    </>
  );
}
