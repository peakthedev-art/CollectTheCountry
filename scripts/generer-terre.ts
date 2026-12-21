/**
 * Génère src/shared/terre.ts : les terres émergées pour les globes des logos et des fonds.
 * Source : Natural Earth 1:110m via world-atlas (domaine public). À lancer : node scripts/generer-terre.ts
 */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { geoOrthographic, geoPath, geoProjection, type GeoProjection } from 'd3-geo';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';

const atlas = createRequire(import.meta.url)('world-atlas/land-110m.json') as Topology<{ land: GeometryCollection }>;
const terres = feature(atlas, atlas.objects.land);

/** Écart minimal entre deux points : le dessin reste léger. */
const PAS = 2;

/** Tracé arrondi et allégé, sans les îles trop petites pour se voir. */
function tracer(projection: GeoProjection, tailleMin: number): string {
  const blocs = (geoPath(projection)(terres) ?? '').split(/(?=M)/);
  return blocs
    .map((bloc) => {
      const points = [...bloc.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
      const etendue = (k: 0 | 1) => Math.max(...points.map((p) => p[k])) - Math.min(...points.map((p) => p[k]));
      if (points.length < 3 || etendue(0) + etendue(1) < tailleMin) return '';
      const gardes: (readonly [number, number])[] = [];
      for (const p of points) {
        const d = gardes.at(-1);
        if (!d || Math.hypot(p[0] - d[0], p[1] - d[1]) >= PAS) gardes.push(p);
      }
      return `M${gardes.map(([x, y]) => `${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`).join('L')}z`;
    })
    .join('');
}

const globe = geoOrthographic().rotate([-12, -18]).translate([0, 0]).scale(100).precision(0.5);
// Projection cylindrique : un globe de rayon 100 vu de face, déroulé sur 400 de large.
const deroulee = geoProjection((lambda, phi) => [(2 * lambda) / Math.PI, Math.sin(phi)]).translate([0, 0]).scale(100).precision(0.5);

writeFileSync(
  new URL('../src/shared/terre.ts', import.meta.url),
  `/** Fichier généré par scripts/generer-terre.ts : ne pas modifier à la main. */

/** Terres d'un globe de rayon 100 centré en 0,0 (Europe et Afrique de face). */
export const TERRE_GLOBE =
  '${tracer(globe, 7)}';

/** Terres déroulées : x de −200 à 200, y de −100 à 100. */
export const TERRE_DEROULEE =
  '${tracer(deroulee, 7)}';
`,
);
