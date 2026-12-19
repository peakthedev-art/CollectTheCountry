/**
 * Génère src/data/pays.json et src/data/sources.json, et copie les drapeaux dans public/drapeaux/.
 *
 *   node scripts/calculer-scores.ts               calcule et écrit
 *   node scripts/calculer-scores.ts --renumeroter autorise à changer les numéros déjà publiés
 *
 * Sources lues (téléchargées une fois par scripts/telecharger-sources.ts) : donnees-sources/*.csv
 * Estimations à la main : donnees-sources/estimations.json
 */
import { copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { CAPITALE_RETENUE, CAPITALES, CODES, NOMS } from './reference-pays.ts';

const racine = new URL('../', import.meta.url);
const chemin = (relatif: string) => new URL(relatif, racine);
const require = createRequire(import.meta.url);

type PaysSource = {
  cca2: string;
  cca3: string;
  unMember: boolean;
  capital: string[];
  region: string;
  subregion: string;
  translations: { fra: { common: string } };
};

export const CONTINENTS = ['afrique', 'amerique-nord', 'amerique-sud', 'asie', 'europe', 'oceanie'] as const;
type Continent = (typeof CONTINENTS)[number];
const HORS_ONU = ['VAT', 'PSE', 'UNK', 'TWN'];

function continentDe(p: PaysSource): Continent {
  switch (p.region) {
    case 'Africa':
      return 'afrique';
    case 'Americas':
      return p.subregion === 'South America' ? 'amerique-sud' : 'amerique-nord';
    case 'Asia':
      return 'asie';
    case 'Europe':
      return 'europe';
    case 'Oceania':
      return 'oceanie';
    default:
      throw new Error(`Région inconnue pour ${p.cca3} : ${p.region}`);
  }
}

type Valeur = { valeur: number; annee: number };

async function lireSerie(fichier: string): Promise<{ valeurs: Map<string, Valeur>; entete: string }> {
  const texte = await readFile(chemin(`donnees-sources/${fichier}`), 'utf8');
  const lignes = texte.trim().split('\n');
  const entete = lignes[0] ?? '';
  const valeurs = new Map<string, Valeur>();
  for (const ligne of lignes.slice(2)) {
    const [code, annee, valeur] = ligne.split(',');
    if (!code || !annee || !valeur) continue;
    const v = { valeur: Number(valeur), annee: Number(annee) };
    const actuelle = valeurs.get(code);
    // Dernière année disponible, valeur strictement positive (le logarithme l'exige).
    if (v.valeur > 0 && (!actuelle || v.annee > actuelle.annee)) valeurs.set(code, v);
  }
  return { valeurs, entete };
}

type Estimation = {
  pib?: number;
  depensesMilitaires?: number;
  effectifs?: number;
  pouvoir?: number;
  defense?: number;
  note: string;
};

const arrondi = (n: number) => Math.round(n);

function echelle(valeurs: number[]): (v: number) => number {
  const lnMin = Math.log(Math.min(...valeurs));
  const lnMax = Math.log(Math.max(...valeurs));
  return (v) => Math.min(100, Math.max(0, arrondi((100 * (Math.log(v) - lnMin)) / (lnMax - lnMin))));
}

async function principal() {
  const renumeroter = process.argv.includes('--renumeroter');
  const tous = require('world-countries') as PaysSource[];
  const choisis = tous.filter((p) => p.unMember || HORS_ONU.includes(p.cca3));
  if (choisis.length !== 197) throw new Error(`Attendu 197 pays, trouvé ${choisis.length}`);

  const pib = await lireSerie('pib.csv');
  const milex = await lireSerie('depenses-militaires.csv');
  const effectifs = await lireSerie('effectifs-armees.csv');
  const estimations = JSON.parse(await readFile(chemin('donnees-sources/estimations.json'), 'utf8')) as Record<
    string,
    Estimation
  >;

  const base = choisis.map((p) => {
    const code = CODES[p.cca3] ?? p.cca3;
    const capitaleEn = CAPITALE_RETENUE[code] ?? p.capital[0];
    if (!capitaleEn) throw new Error(`Pas de capitale pour ${code}`);
    return {
      code,
      cca2: p.cca2.toLowerCase(),
      nom: NOMS[code] ?? p.translations.fra.common,
      capitale: CAPITALES[capitaleEn] ?? capitaleEn,
      continent: continentDe(p),
    };
  });

  // Valeurs brutes : source d'abord, estimation sinon.
  const brutes = base.map((p) => {
    const e = estimations[p.code];
    return {
      ...p,
      pib: pib.valeurs.get(p.code)?.valeur ?? e?.pib,
      milex: milex.valeurs.get(p.code)?.valeur ?? e?.depensesMilitaires,
      effectifs: effectifs.valeurs.get(p.code)?.valeur ?? e?.effectifs,
      estimation: e,
      sourceManquante: {
        pib: !pib.valeurs.has(p.code),
        milex: !milex.valeurs.has(p.code),
        effectifs: !effectifs.valeurs.has(p.code),
      },
    };
  });

  // L'échelle (minimum, maximum) ne vient que des données sources : une estimation s'y place sans la déplacer.
  const sourcesSeules = (s: Map<string, Valeur>) =>
    base.map((p) => s.get(p.code)?.valeur).filter((v): v is number => v !== undefined);
  const scorePib = echelle(sourcesSeules(pib.valeurs));
  const scoreMilex = echelle(sourcesSeules(milex.valeurs));
  const scoreEffectifs = echelle(sourcesSeules(effectifs.valeurs));

  const problemes: string[] = [];
  /** Rareté Ultime : scores fixés à la main, au-delà des 200 des autres pays (choix de jeu). */
  const ULTIMES: Record<string, { pouvoir: number; defense: number }> = {
    USA: { pouvoir: 230, defense: 250 },
    RUS: { pouvoir: 250, defense: 230 },
  };
  /** Les autres pays : score sur 100 (échelle logarithmique, estimations comprises), doublé pour aller jusqu'à 200. */
  const DOUBLE = 2;
  const calcules = brutes.map((p) => {
    const ultime = ULTIMES[p.code];
    if (ultime) return { ...p, ...ultime, estime: false };
    const e = p.estimation;
    let pouvoir = e?.pouvoir ?? (p.pib !== undefined ? scorePib(p.pib) : undefined);
    let defense = e?.defense;
    if (defense === undefined) {
      const m = p.milex !== undefined ? scoreMilex(p.milex) : undefined;
      const f = p.effectifs !== undefined ? scoreEffectifs(p.effectifs) : undefined;
      if (m !== undefined && f !== undefined) defense = arrondi(0.7 * m + 0.3 * f);
      else defense = m ?? f; // une seule composante connue : on garde celle-là
    }
    if (pouvoir === undefined) problemes.push(`${p.code} ${p.nom} : pouvoir sans donnée ni estimation`);
    if (defense === undefined) problemes.push(`${p.code} ${p.nom} : défense sans donnée ni estimation`);
    pouvoir = (pouvoir ?? 0) * DOUBLE;
    defense = (defense ?? 0) * DOUBLE;
    const estime =
      e !== undefined &&
      (e.pouvoir !== undefined ||
        e.defense !== undefined ||
        (e.pib !== undefined && p.sourceManquante.pib) ||
        (e.depensesMilitaires !== undefined && p.sourceManquante.milex) ||
        (e.effectifs !== undefined && p.sourceManquante.effectifs));
    return { ...p, pouvoir, defense, estime };
  });

  if (problemes.length > 0) {
    console.error(problemes.join('\n'));
    process.exitCode = 1;
    return;
  }

  // Numéros : par continent, puis ordre alphabétique français.
  const ordre = [...calcules].sort(
    (a, b) =>
      CONTINENTS.indexOf(a.continent) - CONTINENTS.indexOf(b.continent) ||
      a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }),
  );
  const fichierPays = chemin('src/data/pays.json');
  const anciens = existsSync(fichierPays)
    ? new Map((JSON.parse(await readFile(fichierPays, 'utf8')) as { id: string; code: string }[]).map((p) => [p.code, p.id]))
    : null;
  const pays = ordre.map((p, i) => {
    const id = String(i + 1).padStart(3, '0');
    const ancien = anciens?.get(p.code);
    if (ancien !== undefined && ancien !== id && !renumeroter) {
      throw new Error(`Le numéro de ${p.nom} passerait de ${ancien} à ${id} : refusé (--renumeroter pour forcer).`);
    }
    return {
      id,
      code: p.code,
      nom: p.nom,
      capitale: p.capitale,
      continent: p.continent,
      pouvoir: p.pouvoir,
      defense: p.defense,
      estime: p.estime,
    };
  });

  await writeFile(fichierPays, JSON.stringify(pays, null, 2) + '\n');

  const anneeMax = (s: Map<string, Valeur>) =>
    Math.max(...base.map((p) => s.get(p.code)?.annee ?? 0));
  const sources = {
    genereLe: new Date().toISOString().slice(0, 10),
    series: [
      { usage: 'Pouvoir', nom: 'PIB en dollars courants', indicateur: 'NY.GDP.MKTP.CD', annee: anneeMax(pib.valeurs), detail: pib.entete.replace(/^# /, '') },
      { usage: 'Défense (70 %)', nom: 'Dépenses militaires (SIPRI)', indicateur: 'MS.MIL.XPND.CD', annee: anneeMax(milex.valeurs), detail: milex.entete.replace(/^# /, '') },
      { usage: 'Défense (30 %)', nom: 'Effectifs des forces armées (IISS)', indicateur: 'MS.MIL.TOTL.P1', annee: anneeMax(effectifs.valeurs), detail: effectifs.entete.replace(/^# /, '') },
    ],
    estimes: pays.filter((p) => p.estime).map((p) => p.nom),
  };
  await writeFile(chemin('src/data/sources.json'), JSON.stringify(sources, null, 2) + '\n');

  // Drapeaux (flag-icons, MIT), renommés par code alpha-3.
  const dossierDrapeaux = chemin('public/drapeaux/');
  await mkdir(dossierDrapeaux, { recursive: true });
  for (const f of await readdir(dossierDrapeaux)) if (f.endsWith('.svg')) await rm(new URL(f, dossierDrapeaux));
  const drapeauxSource = new URL('flags/4x3/', `file://${require.resolve('flag-icons/package.json').replace('package.json', '')}`);
  for (const p of calcules) {
    await copyFile(new URL(`${p.cca2}.svg`, drapeauxSource), new URL(`${p.code}.svg`, dossierDrapeaux));
  }

  // Résumé
  const parRarete = new Map<string, number>();
  for (const p of pays) {
    const pct = Math.round(((p.pouvoir + p.defense) / 400) * 100);
    const r =
      pct <= 20 ? 'Commun' : pct <= 40 ? 'Rare' : pct <= 60 ? 'Epic' : pct <= 80 ? 'Légendaire' : pct <= 99 ? 'Mythique' : 'Ultime';
    parRarete.set(r, (parRarete.get(r) ?? 0) + 1);
  }
  console.log(`${pays.length} pays écrits. Raretés :`, Object.fromEntries(parRarete));
  console.log(`Estimés : ${sources.estimes.length} (${sources.estimes.join(', ')})`);
  for (const code of ['USA', 'CHN', 'IND', 'RUS', 'DEU', 'FRA', 'ISR', 'EGY', 'NGA', 'LUX']) {
    const p = pays.find((x) => x.code === code);
    if (p) console.log(`  ${p.id} ${p.nom} ${p.pouvoir} / ${p.defense}`);
  }
  const unSeul = calcules.filter((p) => p.estimation?.defense === undefined && (p.milex === undefined) !== (p.effectifs === undefined));
  if (unSeul.length) console.log(`Défense sur une seule composante : ${unSeul.map((p) => `${p.code}${p.milex === undefined ? '(sans dépenses)' : '(sans effectifs)'}`).join(', ')}`);
}

await principal();
