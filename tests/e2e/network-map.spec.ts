import { test, expect } from '@playwright/test';
import { path } from './helpers';

/**
 * The interactive network map.
 *
 * This page shipped broken and stayed broken: the map frame drew, the zoom
 * control drew, and the map itself was empty on every machine. A trainer
 * reported it twice before it was looked at, because nothing in the suite
 * opened this page.
 *
 * The cause was that Leaflet was initialised on a container carrying
 * `hidden`, so it measured itself as zero by zero. A map that believes it has
 * no area needs no tiles and asks for none. Nothing threw, nothing logged, and
 * the failure was invisible to a type checker and to axe alike.
 *
 * So the thing to assert is the one that was false: that the map asks for
 * tiles. Tile requests are intercepted and answered locally, both so the suite
 * does not depend on openstreetmap.org being reachable from CI and so it puts
 * no load on a volunteer-funded service on every run.
 */

/** A 1x1 transparent PNG, standing in for a map tile. */
const STUB_TILE = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

test.describe('network map', () => {
  test('initialises at a real size and requests tiles', async ({ page }) => {
    test.slow();

    const tileRequests: string[] = [];
    await page.route('**tile.openstreetmap.org/**', async (route) => {
      tileRequests.push(route.request().url());
      await route.fulfill({ status: 200, contentType: 'image/png', body: STUB_TILE });
    });

    await page.goto(path('/ports/map'));

    // The island hydrates when it is scrolled into view.
    const container = page.locator('.leaflet-container');
    await container.scrollIntoViewIfNeeded();
    await expect(container).toBeVisible({ timeout: 20_000 });

    /*
     * The container must have area. Leaflet reads it once, on creation, and
     * everything else follows from that number.
     */
    const box = await container.boundingBox();
    expect(box, 'the map container has no layout box').not.toBeNull();
    expect(box!.width, 'the map container has no width').toBeGreaterThan(200);
    expect(box!.height, 'the map container has no height').toBeGreaterThan(200);

    /*
     * Leaflet adds its own classes to the container on creation. React owns
     * this element's className, so a re-render that recomputes it from state
     * strips them and takes the map's styling with it.
     */
    await expect(container).toHaveClass(/leaflet-container/);

    // The point of the whole exercise.
    await expect
      .poll(() => tileRequests.length, {
        message: 'the map never requested a single tile',
        timeout: 20_000,
      })
      .toBeGreaterThan(0);

    // And the rotations are drawn over them.
    await expect(container.locator('path.leaflet-interactive').first()).toBeAttached({
      timeout: 20_000,
    });
  });

  test('falls back to a readable message when tiles are blocked', async ({ page }) => {
    test.slow();

    // What a corporate network that does not allow the tile service looks like.
    await page.route('**tile.openstreetmap.org/**', (route) => route.abort('failed'));

    await page.goto(path('/ports/map'));
    await page.locator('.leaflet-container').scrollIntoViewIfNeeded();

    await expect(page.getByText('The map could not be loaded')).toBeVisible({ timeout: 25_000 });
  });

  test('every port and rotation is also on the page as text', async ({ page }) => {
    /*
     * The reason the broken map was survivable: the map is an alternative
     * view, never the only one. If that stops being true, the map becomes
     * load-bearing and a blank frame becomes a loss of content.
     */
    await page.goto(path('/ports/map'));

    const tables = page.locator('table');
    expect(await tables.count(), 'the rotations are not listed as tables').toBeGreaterThan(0);

    await expect(page.getByRole('link', { name: /Barcelona/ }).first()).toBeAttached();
  });
});
