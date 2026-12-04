/**
 * Turn Natural Earth land polygons into the coastline the charts draw.
 *
 * The network charts plotted real port coordinates onto an empty rectangle,
 * which asks the reader to know where Valencia is before the picture can tell
 * them anything. A trainer asked for the land behind it, twice.
 *
 * The obvious way to get a coastline is to load a tile map, and that is the
 * wrong trade here: these charts sit above the fold on the home page and on
 * every route page, so tiles would mean a mapping library and a stream of
 * third-party requests before the first sentence is read, and would hand a
 * visitor's IP address to a tile host on every page view. Instead the
 * coastline is baked into the repository as plain numbers and drawn with the
 * same projection as the routes, costing no requests at all.
 *
 * Source: Natural Earth 1:110m "land", public domain.
 *   https://github.com/nvkelso/natural-earth-vector
 *   https://www.naturalearthdata.com/about/terms-of-use/
 * Natural Earth places its data in the public domain and asks for no
 * permission or attribution, which is why it can be vendored here at all.
 *
 * Usage:
 *   node scripts/build-world-land.mjs <path-to-ne_110m_land.geojson>
 *
 * Re-run it only to change the simplification; the generated file is checked
 * in so that a build never depends on the network.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { argv } from 'node:process';

/** Degrees. Coarser than the eye can see at the sizes these charts render. */
const TOLERANCE = 0.22;

/** Rings smaller than this across are dropped: at 110m they are noise. */
const MIN_SPAN_DEGREES = 0.45;

/** Decimal places kept. Two is about a kilometre, far finer than one pixel. */
const PRECISION = 2;

/** Perpendicular distance from a point to the line through two others. */
function perpendicularDistance([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  if (dx === 0 && dy === 0) return Math.hypot(px - ax, py - ay);
  const t = ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy);
  const clamped = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + clamped * dx), py - (ay + clamped * dy));
}

/** Ramer-Douglas-Peucker, iterative so a long coastline cannot blow the stack. */
function simplify(points, tolerance) {
  if (points.length < 3) return points;

  const keep = new Array(points.length).fill(false);
  keep[0] = true;
  keep[points.length - 1] = true;

  const stack = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [first, last] = stack.pop();
    let furthest = -1;
    let worst = tolerance;

    for (let i = first + 1; i < last; i += 1) {
      const distance = perpendicularDistance(points[i], points[first], points[last]);
      if (distance > worst) {
        worst = distance;
        furthest = i;
      }
    }

    if (furthest !== -1) {
      keep[furthest] = true;
      stack.push([first, furthest], [furthest, last]);
    }
  }

  return points.filter((_, index) => keep[index]);
}

/**
 * Every ring in a Polygon or MultiPolygon, as [lon, lat] pairs.
 *
 * Interior rings are kept as well as exterior ones. There is exactly one in
 * this dataset - the Caspian Sea - and dropping it drew the Caspian as land.
 * The chart fills with the even-odd rule, so a ring inside another ring
 * becomes a hole without the two needing to be told apart here.
 */
function allRings(geometry) {
  if (geometry.type === 'Polygon') return geometry.coordinates;
  if (geometry.type === 'MultiPolygon') return geometry.coordinates.flat();
  return [];
}

const input = argv[2];
if (!input) {
  console.error('Usage: node scripts/build-world-land.mjs <ne_110m_land.geojson>');
  process.exit(1);
}

const geojson = JSON.parse(readFileSync(input, 'utf8'));
if (geojson.type !== 'FeatureCollection') {
  throw new Error(`Expected a FeatureCollection, got ${geojson.type}`);
}

const rings = [];
let dropped = 0;

for (const feature of geojson.features) {
  for (const ring of allRings(feature.geometry)) {
    const lons = ring.map((p) => p[0]);
    const lats = ring.map((p) => p[1]);
    const span = Math.max(Math.max(...lons) - Math.min(...lons), Math.max(...lats) - Math.min(...lats));

    if (span < MIN_SPAN_DEGREES) {
      dropped += 1;
      continue;
    }

    const simplified = simplify(ring, TOLERANCE).map(([lon, lat]) => [
      Number(lon.toFixed(PRECISION)),
      Number(lat.toFixed(PRECISION)),
    ]);

    if (simplified.length >= 4) rings.push(simplified);
  }
}

rings.sort((a, b) => b.length - a.length);

const pointCount = rings.reduce((sum, ring) => sum + ring.length, 0);

const body = `/**
 * World coastline, for the network charts.
 *
 * GENERATED FILE - do not edit by hand.
 * Produced by scripts/build-world-land.mjs, which documents the method.
 *
 * Source: Natural Earth 1:110m "land", which its authors place in the public
 * domain and for which they ask neither permission nor attribution:
 *   https://github.com/nvkelso/natural-earth-vector
 *   https://www.naturalearthdata.com/about/terms-of-use/
 *
 * Simplified with Ramer-Douglas-Peucker at a tolerance of ${TOLERANCE} degrees and
 * rounded to ${PRECISION} decimal places, which is finer than a pixel at the sizes
 * these charts are drawn. Interior rings are kept alongside exterior ones and
 * the chart fills with the even-odd rule, so the Caspian - the one hole in
 * this dataset - is water rather than land.
 * Rings spanning less than ${MIN_SPAN_DEGREES} degrees are left out as noise.
 *
 * ${rings.length} rings, ${pointCount} points. This is a drawing of the coast, not a
 * survey of it: it is here so that a reader can see where the ports are, and
 * it should never be used to measure anything.
 */

/** One closed ring of coastline, as [longitude, latitude] in degrees. */
export type LandRing = [number, number][];

export const WORLD_LAND: LandRing[] = ${JSON.stringify(rings)};
`;

const out = new URL('../src/data/worldLand.ts', import.meta.url);
writeFileSync(out, body, 'utf8');

console.log(
  `Wrote ${rings.length} rings and ${pointCount} points ` +
    `(${(body.length / 1024).toFixed(1)} kB), dropping ${dropped} rings below ${MIN_SPAN_DEGREES} degrees.`,
);
