/**
 * Télécharge UNE FOIS les séries de la Banque mondiale dans donnees-sources/.
 * Le site n'appelle jamais d'API : seul scripts/calculer-scores.ts lit ces fichiers.
 *
 *   node scripts/telecharger-sources.ts
 */
import { writeFile } from 'node:fs/promises';

const SERIES = [
  { indicateur: 'NY.GDP.MKTP.CD', fichier: 'pib.csv' },
  { indicateur: 'MS.MIL.XPND.CD', fichier: 'depenses-militaires.csv' },
  { indicateur: 'MS.MIL.TOTL.P1', fichier: 'effectifs-armees.csv' },
] as const;

const PERIODE = '2010:2025';

type Observation = { countryiso3code: string; date: string; value: number | null };

for (const serie of SERIES) {
  const url = `https://api.worldbank.org/v2/country/all/indicator/${serie.indicateur}?format=json&per_page=20000&date=${PERIODE}`;
  const reponse = await fetch(url);
  if (!reponse.ok) throw new Error(`${serie.indicateur} : HTTP ${reponse.status}`);
  const [meta, observations] = (await reponse.json()) as [{ lastupdated: string }, Observation[]];
  const lignes = observations
    .filter((o) => o.value !== null && /^[A-Z]{3}$/.test(o.countryiso3code))
    .map((o) => `${o.countryiso3code},${o.date},${o.value}`)
    .sort();
  const entete = `# Banque mondiale, ${serie.indicateur}, mise à jour ${meta.lastupdated}, téléchargé le ${new Date().toISOString().slice(0, 10)}\ncode,annee,valeur\n`;
  await writeFile(new URL(`../donnees-sources/${serie.fichier}`, import.meta.url), entete + lignes.join('\n') + '\n');
  console.log(`${serie.fichier} : ${lignes.length} observations`);
}
