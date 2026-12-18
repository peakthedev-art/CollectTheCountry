/**
 * Génère les silhouettes grises des cases vides de l'album (public/contours/CODE.svg)
 * et les cartes stylisées des continents (public/continents/ID.svg).
 * Source : Natural Earth 1:50m via le paquet world-atlas (domaine public).
 *
 *   node scripts/generer-contours.ts
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { geoMercator, geoPath, geoCentroid, type GeoPermissibleObjects } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import type { Topology, GeometryCollection } from 'topojson-specification';
import { CODES } from './reference-pays.ts';

const require = createRequire(import.meta.url);
const racine = new URL('../', import.meta.url);

type PaysJson = { code: string; continent: string };
type PaysSource = { cca3: string; ccn3: string; name: { common: string } };

const topologie = require('world-atlas/countries-50m.json') as Topology<{ countries: GeometryCollection<{ name: string }> }>;
const formes = feature(topologie, topologie.objects.countries) as FeatureCollection<Geometry, { name: string }>;
const parNumero = new Map(formes.features.filter((f) => f.id !== undefined).map((f) => [String(f.id), f]));
const parNom = new Map(formes.features.map((f) => [f.properties.name, f]));

const pays = JSON.parse(await readFile(new URL('src/data/pays.json', racine), 'utf8')) as PaysJson[];
const sources = require('world-countries') as PaysSource[];
const numeros = new Map(sources.map((s) => [CODES[s.cca3] ?? s.cca3, s]));

/**
 * Contexte de tracé : garde un point seulement s'il est à `pas` du précédent (simplification),
 * arrondit à 0,1 et retire les îlots plus petits que `surfaceMin`.
 */
function tracer(
  objet: GeoPermissibleObjects,
  projection: ReturnType<typeof geoMercator>,
  surfaceMin: number,
  pas: number,
): string {
  const anneaux: [number, number][][] = [];
  let courant: [number, number][] = [];
  const contexte = {
    moveTo(x: number, y: number) {
      courant = [[x, y]];
    },
    lineTo(x: number, y: number) {
      courant.push([x, y]);
    },
    closePath() {
      anneaux.push(courant);
      courant = [];
    },
    beginPath() {},
    arc() {},
  };
  geoPath(projection, contexte as unknown as CanvasRenderingContext2D)(objet);
  const r = (n: number) => Math.round(n * 10) / 10;
  return anneaux
    .filter((a) => {
      const xs = a.map((p) => p[0]);
      const ys = a.map((p) => p[1]);
      return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)) >= surfaceMin;
    })
    .map((a) => {
      const points: string[] = [];
      let dernier: [number, number] | null = null;
      for (const [x, y] of a) {
        if (dernier && Math.hypot(x - dernier[0], y - dernier[1]) < pas) continue;
        dernier = [x, y];
        points.push(`${r(x)} ${r(y)}`);
      }
      return points.length > 2 ? `M${points.join('L')}Z` : '';
    })
    .join('');
}

function projectionPour(objet: GeoPermissibleObjects, taille: [number, number], marge: number) {
  const [lon] = geoCentroid(objet);
  return geoMercator()
    .rotate([-lon, 0])
    .fitExtent(
      [
        [marge, marge],
        [taille[0] - marge, taille[1] - marge],
      ],
      objet,
    );
}

const GRIS = '#7d8594';

await rm(new URL('public/contours/', racine), { recursive: true, force: true });
await mkdir(new URL('public/contours/', racine), { recursive: true });
const sansForme: string[] = [];
const formesParContinent = new Map<string, Feature<Geometry>[]>();

for (const p of pays) {
  const source = numeros.get(p.code);
  const forme = (source && parNumero.get(source.ccn3)) ?? (source && parNom.get(source.name.common));
  if (!forme) {
    sansForme.push(p.code);
    continue;
  }
  const liste = formesParContinent.get(p.continent) ?? [];
  liste.push(forme);
  formesParContinent.set(p.continent, liste);
  const projection = projectionPour(forme, [100, 100], 4);
  let d = tracer(forme, projection, 0.3, 0.7);
  if (!d) d = tracer(forme, projection, 0, 0.2); // pays fait d'îlots : on les garde tous
  await writeFile(
    new URL(`public/contours/${p.code}.svg`, racine),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="${GRIS}" d="${d}"/></svg>\n`,
  );
}

await rm(new URL('public/continents/', racine), { recursive: true, force: true });
await mkdir(new URL('public/continents/', racine), { recursive: true });
for (const [continent, liste] of formesParContinent) {
  const collection: FeatureCollection = { type: 'FeatureCollection', features: liste };
  const projection = projectionPour(collection, [300, 220], 6);
  const chemins = liste
    .map((f) => tracer(f, projection, 1.5, 1.2))
    .filter(Boolean)
    .map((d) => `<path d="${d}"/>`)
    .join('');
  await writeFile(
    new URL(`public/continents/${continent}.svg`, racine),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 220"><g fill="${GRIS}" fill-opacity=".55" stroke="#c9a35a" stroke-width=".6" stroke-linejoin="round">${chemins}</g></svg>\n`,
  );
}

console.log(`${pays.length - sansForme.length} contours, ${formesParContinent.size} continents. Sans forme : ${sansForme.join(', ') || 'aucun'}`);
