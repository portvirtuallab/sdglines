# Image credits

## hero-container-ship.jpg

Aerial view of a container ship at sea.

- **Source:** Unsplash, photo `0A7YwYhZhWw`
- **Licence:** [Unsplash Licence](https://unsplash.com/license) — free to use, including
  commercially, with no permission or attribution required. The credit here is courtesy, not an
  obligation.
- **Why this photograph:** it shows containerised cargo without any legible third-party carrier
  branding. Several otherwise better-composed terminal photographs were rejected because Maersk,
  Evergreen, ONE and OOCL marks were clearly readable in them. SDG Lines is a simulated carrier, and
  putting a real carrier's containers on its home page would suggest an association that does not
  exist and would confuse a learner about what SDG Lines is.

## sdg-lines-logo.png, sdg-lines-mark.png

The SDG Lines brand artwork, supplied by the product owner. Trimmed of transparent padding; the
mark was cropped from the full logo for use as a favicon and in the social sharing image. The
artwork itself is unaltered: no colour has been changed.

Owned by Escola Europea de Short Sea Shipping AEIE. Not covered by the site licence.

## sdg-lines-logo-horizontal.png, public/favicon.svg

The horizontal lockup and the vector favicon, taken from the brand assets published on
sdglines.com (`logo_sdglines_apaisado.png` and `favicon_sdglines.svg`). Unaltered.

The horizontal lockup carries the tagline **Shipping Digital Game**, which is what SDG stands for
in the brand's own artwork. The site's written content has always read it as the Sustainable
Development Goals instead. Both appear on the legacy site, so both are presented on
`/about/sustainability` rather than one being asserted as the origin. Which was meant first is a
question for the product owner; see `docs/open-questions.md`.

Owned by Escola Europea de Short Sea Shipping AEIE. Not covered by the site licence.

## src/data/worldLand.ts — the coastline on the network charts

The land drawn behind the route lines on the home page, the routes index and every route page.

- **Source:** [Natural Earth](https://www.naturalearthdata.com/) 1:110m "land", via
  [nvkelso/natural-earth-vector](https://github.com/nvkelso/natural-earth-vector).
- **Licence:** [public domain](https://www.naturalearthdata.com/about/terms-of-use/). Natural Earth
  asks for neither permission nor attribution. The credit here is courtesy, not an obligation.
- **How it got here:** `scripts/build-world-land.mjs` simplifies the polygons and writes the
  generated file, which is checked in so that a build never touches the network. Re-run the script
  only to change the simplification.
- **Why it is vendored rather than fetched from a tile service:** these charts sit above the fold on
  the home page and on every route page. Tiles would mean a mapping library and a stream of
  third-party requests before the first sentence is read, and would hand every visitor's IP address
  to a tile host on every page view. The full slippy map at `/ports/map` does use OpenStreetMap
  tiles, because a visitor chooses to open that page.
- **What it is not:** a survey. It is simplified to about a quarter of a degree, so a river port
  such as Antwerp or Hamburg sits on drawn land. Nothing should ever be measured from it.
