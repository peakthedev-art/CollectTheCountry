/**
 * Génère src/data/capitales.json : une carte par capitale, dans l'ordre et avec le numéro de son pays (C001 à C197).
 *
 *   node scripts/calculer-capitales.ts
 *
 * Attaque : touristes par an. Défense : PIB de la ville. Même échelle logarithmique que les pays, sur 200.
 * Données : donnees-sources/capitales.csv ; faute de PIB publié, une part estimée du PIB du pays (pib.csv).
 */
import { readFile, writeFile } from 'node:fs/promises';
import { RARETES, rareteDe } from '../src/entities/pays/rarete.ts';

const chemin = (relatif: string) => new URL(`../${relatif}`, import.meta.url);
type Pays = { id: string; code: string; nom: string; capitale: string; continent: string };

/** Capitales Ultimes : scores fixés à la main, au-delà des 200 des autres (choix de jeu). */
const ULTIMES: Record<string, { pouvoir: number; defense: number }> = {
  JPN: { pouvoir: 230, defense: 250 },
  FRA: { pouvoir: 250, defense: 230 },
  GBR: { pouvoir: 250, defense: 230 },
  KOR: { pouvoir: 230, defense: 250 },
};
/** PIB, en milliards de dollars, des pays absents de pib.csv ou trop vieux dans ce fichier. */
const PIB_ESTIMES: Record<string, number> = { VAT: 0.3, PRK: 18, TWN: 800, ERI: 2.5, SSD: 6, VEN: 110, CUB: 107, YEM: 19, SYR: 21, AFG: 17, TKM: 64, LIE: 8, MCO: 10, SMR: 2 };

const lignes = async (fichier: string) => (await readFile(chemin(fichier), 'utf8')).trim().split('\n').slice(2).map((l) => l.split(','));

const pibPays = new Map<string, { annee: number; valeur: number }>();
for (const [code, annee, valeur] of await lignes('donnees-sources/pib.csv')) {
  if (!code || !(Number(valeur) > 0)) continue;
  if (Number(annee) > (pibPays.get(code)?.annee ?? 0)) pibPays.set(code, { annee: Number(annee), valeur: Number(valeur) / 1e9 });
}

const donnees = new Map(
  (await lignes('donnees-sources/capitales.csv')).map(([code, touristes, source, pib, part]) => {
    const national = PIB_ESTIMES[code!] ?? pibPays.get(code!)?.valeur;
    const ville = pib ? Number(pib) : national === undefined ? NaN : national * Number(part);
    if (!(ville > 0) || !(Number(touristes) > 0)) throw new Error(`Donnée manquante : ${code}`);
    return [code!, { touristes: Number(touristes), pib: ville, estime: source !== 'publie-2025' || !pib }] as const;
  }),
);

/** Courbe qui creuse l'écart entre petites et grandes villes, réglée pour que les raretés se répartissent à peu près comme celles des pays. */
const COURBE = 1.6;

/** De 0 (la plus petite valeur) à 200 (la plus grande), en échelle logarithmique courbée, par pas de 2 comme les pays. */
function echelle(valeurs: number[]): (v: number) => number {
  const min = Math.log(Math.min(...valeurs));
  const max = Math.log(Math.max(...valeurs));
  return (v) => 2 * Math.round(100 * ((Math.log(v) - min) / (max - min)) ** COURBE);
}
const scoreTouristes = echelle([...donnees.values()].map((d) => d.touristes));
const scorePib = echelle([...donnees.values()].map((d) => d.pib));

const pays = JSON.parse(await readFile(chemin('src/data/pays.json'), 'utf8')) as Pays[];
const capitales = pays.map((p) => {
  const d = donnees.get(p.code);
  if (!d) throw new Error(`Pas de donnée pour ${p.capitale}`);
  const ultime = ULTIMES[p.code];
  return {
    id: `C${p.id}`,
    code: p.code,
    nom: p.code === 'VAT' ? 'Cité du Vatican' : p.capitale === p.nom ? `${p.nom} (ville)` : p.capitale,
    capitale: p.nom,
    continent: p.continent,
    pouvoir: ultime?.pouvoir ?? scoreTouristes(d.touristes),
    defense: ultime?.defense ?? scorePib(d.pib),
    estime: ultime === undefined && d.estime,
  };
});
await writeFile(chemin('src/data/capitales.json'), JSON.stringify(capitales, null, 2) + '\n');

for (const r of RARETES) {
  const noms = capitales.filter((c) => rareteDe(c.pouvoir, c.defense) === r.id).map((c) => `${c.nom} ${c.pouvoir}/${c.defense}`);
  console.log(`${r.nom} (${noms.length}) : ${noms.join(', ')}`);
}
