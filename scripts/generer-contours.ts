/**
 * Génère les silhouettes grises des cases vides de l'album (public/contours/CODE.svg)
 * et les cartes stylisées des continents (public/continents/ID.svg), plus leurs tracés pays par pays
 * (src/data/continents.json) pour colorier dans l'album les pays dont on a la carte.
 * Source : Natural Earth via le paquet world-atlas (domaine public) : 1:10m pour les
 * silhouettes (Tuvalu n'existe pas en 1:50m), 1:50m pour les continents.
 *
 * Silhouette = bloc principal du pays : son plus grand territoire et les îles proches, de proche
 * en proche (archipels compris). Les territoires lointains sont écartés (Guyane, Réunion pour la
 * France ; Alaska, Hawaï pour les États-Unis ; Svalbard ; Canaries…), sinon le pays devient un point.
 *
 *   node scripts/generer-contours.ts
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { geoArea, geoCentroid, geoDistance, geoMercator, geoPath, type GeoPermissibleObjects } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Feature, FeatureCollection, Geometry, Position } from 'geojson';
import type { Topology, GeometryCollection } from 'topojson-specification';
import { CODES } from './reference-pays.ts';

const require = createRequire(import.meta.url);
const racine = new URL('../', import.meta.url);

type PaysJson = { code: string; continent: string };
type PaysSource = { cca3: string; ccn3: string; name: { common: string } };

type Atlas = Topology<{ countries: GeometryCollection<{ name: string }> }>;
type Index = { parNumero: Map<string, Feature<Geometry, { name: string }>>; parNom: Map<string, Feature<Geometry, { name: string }>> };

function indexer(atlas: Atlas): Index {
  const formes = feature(atlas, atlas.objects.countries) as FeatureCollection<Geometry, { name: string }>;
  return {
    // Premier arrivé gardé : 036 désigne aussi les îles Ashmore-et-Cartier, après l'Australie.
    parNumero: formes.features.reduce((m, f) => {
      if (f.id !== undefined && !m.has(String(f.id))) m.set(String(f.id), f);
      return m;
    }, new Map<string, Feature<Geometry, { name: string }>>()),
    parNom: new Map(formes.features.map((f) => [f.properties.name, f])),
  };
}

const fin = indexer(require('world-atlas/countries-10m.json') as Atlas);
const moyen = indexer(require('world-atlas/countries-50m.json') as Atlas);

/** Régions sans numéro ISO dans Natural Earth, rattachées au pays reconnu. */
const RATTACHEMENTS: Record<string, string[]> = { SOM: ['Somaliland'], CYP: ['N. Cyprus'] };

/** Distance maximale (en degrés) entre deux morceaux d'un même bloc. */
const SAUT_MAX = 5;

function polygonesDe(g: Geometry): Position[][][] {
  if (g.type === 'Polygon') return [g.coordinates];
  if (g.type === 'MultiPolygon') return g.coordinates;
  if (g.type === 'GeometryCollection') return g.geometries.flatMap(polygonesDe);
  return [];
}

/** Bloc principal : le plus grand polygone, puis les polygones proches, de proche en proche. */
function blocPrincipal(polygones: Position[][][]): Geometry {
  const morceaux = polygones.map((brut) => {
    // Anneau mal orienté : d3 le lit comme « tout le globe sauf lui » ; on le retourne.
    const inverse = geoArea({ type: 'Polygon', coordinates: brut }) > 2 * Math.PI;
    const coordinates = inverse ? brut.map((anneau) => [...anneau].reverse()) : brut;
    const g: Geometry = { type: 'Polygon', coordinates };
    const aire = geoArea(g);
    return { coordinates, aire, centre: geoCentroid(g) as [number, number], points: coordinates[0]! };
  });
  morceaux.sort((a, b) => b.aire - a.aire);
  const gardes = morceaux.slice(0, 1);
  const restants = morceaux.slice(1);
  let ajout = true;
  while (ajout) {
    ajout = false;
    for (let i = restants.length - 1; i >= 0; i--) {
      const m = restants[i]!;
      const proche = gardes.some((g) => {
        // Distance du centre du morceau au point le plus proche d'un morceau gardé (échantillonné).
        const pas = Math.max(1, Math.floor(g.points.length / 400));
        for (let k = 0; k < g.points.length; k += pas) {
          const p = g.points[k]! as [number, number];
          if ((geoDistance(m.centre, p) * 180) / Math.PI <= SAUT_MAX) return true;
        }
        return false;
      });
      if (proche) {
        gardes.push(m);
        restants.splice(i, 1);
        ajout = true;
      }
    }
  }
  return { type: 'MultiPolygon', coordinates: gardes.map((g) => g.coordinates) };
}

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
const formesParContinent = new Map<string, { code: string; forme: Feature<Geometry> }[]>();

function trouver(index: Index, code: string): Feature<Geometry, { name: string }> | undefined {
  const source = numeros.get(code);
  return (source && index.parNom.get(source.name.common)) ?? (source && index.parNumero.get(source.ccn3));
}

for (const p of pays) {
  const forme = trouver(fin, p.code);
  if (!forme) {
    sansForme.push(p.code);
    continue;
  }
  const liste = formesParContinent.get(p.continent) ?? [];
  const formeContinent = trouver(moyen, p.code);
  if (formeContinent) liste.push({ code: p.code, forme: formeContinent });
  for (const nom of RATTACHEMENTS[p.code] ?? []) {
    const r = moyen.parNom.get(nom);
    if (r) liste.push({ code: p.code, forme: r });
  }
  formesParContinent.set(p.continent, liste);

  const polygones = [
    ...polygonesDe(forme.geometry),
    ...(RATTACHEMENTS[p.code] ?? []).flatMap((nom) => {
      const r = fin.parNom.get(nom);
      return r ? polygonesDe(r.geometry) : [];
    }),
  ];
  const bloc: Feature<Geometry> = { type: 'Feature', properties: {}, geometry: blocPrincipal(polygones) };
  const projection = projectionPour(bloc, [100, 100], 4);
  let d = tracer(bloc, projection, 0.3, 0.6);
  if (!d) d = tracer(bloc, projection, 0, 0.2); // pays fait d'îlots : on les garde tous
  await writeFile(
    new URL(`public/contours/${p.code}.svg`, racine),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="${GRIS}" d="${d}"/></svg>\n`,
  );
}

await rm(new URL('public/continents/', racine), { recursive: true, force: true });
await mkdir(new URL('public/continents/', racine), { recursive: true });
/** Par continent : le tracé de chaque pays (code → chemin SVG), dans un repère 300 × 220. */
const traces: Record<string, Record<string, string>> = {};
for (const [continent, liste] of formesParContinent) {
  const collection: FeatureCollection = { type: 'FeatureCollection', features: liste.map((x) => x.forme) };
  const projection = projectionPour(collection, [300, 220], 6);
  const parCode: Record<string, string> = {};
  for (const { code, forme } of liste) {
    const d = tracer(forme, projection, 1.5, 1.2);
    if (d) parCode[code] = (parCode[code] ?? '') + d;
  }
  traces[continent] = parCode;
  const chemins = Object.values(parCode)
    .map((d) => `<path d="${d}"/>`)
    .join('');
  await writeFile(
    new URL(`public/continents/${continent}.svg`, racine),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 220"><g fill="${GRIS}" fill-opacity=".55" stroke="#c9a35a" stroke-width=".6" stroke-linejoin="round">${chemins}</g></svg>\n`,
  );
}

await writeFile(new URL('src/data/continents.json', racine), `${JSON.stringify(traces)}\n`);

console.log(`${pays.length - sansForme.length} contours, ${formesParContinent.size} continents. Sans forme : ${sansForme.join(', ') || 'aucun'}`);
