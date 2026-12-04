import { describe, expect, it } from 'vitest';
import { WORLD_LAND } from '@/data/worldLand';
import { ports } from '@/data/ports';

/**
 * The coastline the network charts are drawn on.
 *
 * This file is generated and simplified, and both of those can go wrong
 * quietly. A tolerance nudged too far, a ring dropped, or the interior rings
 * left out again, and the chart still renders: it just tells the reader that
 * Barcelona is inland, or that the Caspian is a desert. Nothing throws and
 * nothing looks broken, which is exactly the kind of failure this project
 * tries not to ship.
 *
 * So the test asks the only question that matters of a map: is this place
 * land or is it water.
 */

/**
 * Even-odd point in polygon, over every ring at once.
 *
 * Ray casting with XOR across all rings is the even-odd rule, which is what
 * the chart fills with, so a hole such as the Caspian comes out as water here
 * for the same reason it does on screen.
 */
function isLand(lon: number, lat: number): boolean {
  let inside = false;

  for (const ring of WORLD_LAND) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      const straddles = yi > lat !== yj > lat;
      if (!straddles) continue;
      if (lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }

  return inside;
}

describe('the sea is not drawn as land', () => {
  const water: [string, number, number][] = [
    ['the Ionian Sea', 18, 35],
    ['the Balearic Sea', 5, 40],
    ['the Bay of Biscay', -6, 45],
    ['the Aegean', 25, 38],
    ['the North Sea', 3, 56],
    ['the Tyrrhenian Sea', 12, 40],
    ['the Adriatic', 15, 43],
    ['the Black Sea', 34, 43],
    ['the Red Sea', 38.5, 20],
    ['the mid Atlantic', -40, 35],
    // The one interior ring in the source data. Drop it and this becomes land.
    ['the Caspian Sea', 51, 41],
  ];

  for (const [name, lon, lat] of water) {
    it(`${name} is water`, () => {
      expect(isLand(lon, lat), `${name} is being drawn as land`).toBe(false);
    });
  }
});

describe('the land is drawn as land', () => {
  const land: [string, number, number][] = [
    ['central Spain', -3, 40],
    ['northern Italy', 10, 45],
    ['Germany', 10, 50],
    ['inland Algeria', 3, 30],
    ['inland Egypt', 30, 27],
    ['inland Turkey', 33, 39],
    ['central France', 2, 47],
    ['the American midwest', -98, 40],
    ['central Brazil', -50, -10],
  ];

  for (const [name, lon, lat] of land) {
    it(`${name} is land`, () => {
      expect(isLand(lon, lat), `${name} is being drawn as sea`).toBe(true);
    });
  }
});

describe('the rings themselves', () => {
  it('there are rings to draw', () => {
    expect(WORLD_LAND.length).toBeGreaterThan(50);
  });

  it('every ring has enough points to enclose an area', () => {
    for (const ring of WORLD_LAND) {
      expect(ring.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('every coordinate is a real longitude and latitude', () => {
    for (const ring of WORLD_LAND) {
      for (const [lon, lat] of ring) {
        expect(Number.isFinite(lon) && Number.isFinite(lat)).toBe(true);
        expect(lon).toBeGreaterThanOrEqual(-180);
        expect(lon).toBeLessThanOrEqual(180);
        expect(lat).toBeGreaterThanOrEqual(-90);
        expect(lat).toBeLessThanOrEqual(90);
      }
    }
  });

  it('stays small enough to inline on a page that is above the fold', () => {
    const points = WORLD_LAND.reduce((sum, ring) => sum + ring.length, 0);
    expect(points, 'the coastline has grown; re-check the page weight').toBeLessThan(6000);
  });
});

describe('the ports sit where the coastline says the coast is', () => {
  /*
   * A seaport is on the coast, so at this simplification it should read as
   * water or sit within a few tens of kilometres of water. This is the check
   * that catches a projection or a sign error: get either wrong and the whole
   * network lands in the middle of a continent while every individual
   * coordinate still looks plausible in the data file.
   *
   * Four ports genuinely fail it, and widening the tolerance until they pass
   * would cost the test most of its power. They are named here instead,
   * because each is a fact about the coastline rather than about the port:
   *
   *   Antwerp   80 km up the Scheldt
   *   Hamburg   100 km up the Elbe
   *   Izmir     at the head of a gulf narrower than this scale resolves
   *   Aqaba     at the head of a gulf about 25 km wide
   *
   * A 1:110m coastline cannot hold a river or a narrow gulf, so these sit on
   * drawn land. They are drawn in the right place; it is the water that is
   * missing. A fifth name appearing in this list is worth looking at.
   */
  const ESTUARY_PORTS = new Set(['Antwerp', 'Hamburg', 'Izmir', 'Aqaba']);

  it('no port is deep inland', () => {
    const stranded: string[] = [];

    for (const port of ports) {
      if (ESTUARY_PORTS.has(port.name)) continue;
      const [lat, lon] = port.coordinates;

      // Half a degree is roughly 55 km, comfortably more than the error a
      // 1:110m coastline introduces, and far less than a continent.
      const nearWater = [
        [0, 0],
        [0.5, 0],
        [-0.5, 0],
        [0, 0.5],
        [0, -0.5],
      ].some(([dLon, dLat]) => !isLand(lon + dLon, lat + dLat));

      if (!nearWater) stranded.push(`${port.name} (${lat}, ${lon})`);
    }

    expect(stranded, 'these ports are drawn inland').toEqual([]);
  });

  it('the named estuary ports are still the only exceptions', () => {
    /*
     * Guards the list above from quietly becoming a place to put failures.
     * If one of these is ever reachable from water again - a finer coastline,
     * a corrected coordinate - it should come off the list.
     */
    const stillInland = [...ESTUARY_PORTS].filter((name) => {
      const port = ports.find((candidate) => candidate.name === name);
      if (!port) return false;
      const [lat, lon] = port.coordinates;
      return isLand(lon, lat);
    });

    expect(stillInland.sort()).toEqual([...ESTUARY_PORTS].sort());
  });
});
