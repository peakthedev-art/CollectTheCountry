# Données sources

Téléchargées une seule fois (`node scripts/telecharger-sources.ts`), puis lues par
`node scripts/calculer-scores.ts`, qui écrit `src/data/pays.json`, `src/data/sources.json`
et copie les drapeaux dans `public/drapeaux/`. Le site n'appelle aucune API.

| Fichier | Source | Usage | Conditions |
| --- | --- | --- | --- |
| `pib.csv` | Banque mondiale, NY.GDP.MKTP.CD | Pouvoir | CC BY 4.0 |
| `depenses-militaires.csv` | SIPRI via la Banque mondiale, MS.MIL.XPND.CD | Défense, 70 % | SIPRI : usage non commercial avec citation (un site avec publicité demande une licence) |
| `effectifs-armees.csv` | Banque mondiale / IISS, MS.MIL.TOTL.P1 | Défense, 30 % | CC BY 4.0 |
| `estimations.json` | Estimations à la main, chacune avec sa note | Pays sans donnée | — |

Autres données (paquets npm de développement, utilisés seulement par le script) :

- Liste des pays, noms français, capitales, régions : `world-countries` (mledoze/countries), ODbL 1.0.
  Corrections françaises dans `scripts/reference-pays.ts`.
- Drapeaux SVG : `flag-icons` (lipis/flag-icons), MIT.

Règles de calcul :

- Dernière valeur disponible (2010 à 2025) de chaque série, pour chaque pays.
- score = arrondi(100 × (ln v − ln min) ÷ (ln max − ln min)) ; min et max viennent des seules données sources.
- Défense = arrondi(0,7 × score dépenses + 0,3 × score effectifs) ; une seule composante connue : celle-là.
- Continent : région de world-countries (Amériques coupées en Amérique du Sud / Amérique du Nord et centrale).
- Numéros : par continent, puis ordre alphabétique ; un numéro publié ne change plus (le script refuse).

## Capitales

`node scripts/calculer-capitales.ts` lit `capitales.csv` et `pib.csv`, et écrit `src/data/capitales.json`.

- `touristes` : visiteurs internationaux par an, en milliers. `publie-2025` : Euromonitor, Top 100 City Destinations 2025.
  Les autres sont des estimations à la main, souvent projetées depuis des chiffres plus anciens (Wikipédia, List of cities by
  international visitors) ; pour les petites capitales, ce sont de simples ordres de grandeur.
- `pib` : milliards de dollars, d'années différentes selon la ville (Wikipédia, List of cities by GDP, List of metropolitan areas
  by GDP, List of EU metropolitan regions by GDP, CC BY-SA 4.0) ; valeurs en euros de 2021 converties à 1,18 dollar. Faute de valeur : `part_pib`, part estimée du PIB du pays.
- Score = 2 × arrondi(100 × ((ln v − ln min) ÷ (ln max − ln min))^1,6). La puissance règle la répartition des raretés.
- Tokyo, Paris, Londres et Séoul : scores fixés à la main.
