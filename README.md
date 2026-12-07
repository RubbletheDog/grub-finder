![Bulldog Labs. Design for agency, not for Agencies.](release-card-baseline-rules-1200x420.png)

# Grub Finder · Release 001

Find California Restaurant Meals Program listings by distance and name. No build, API key, account or database. Online service required for searches.

## Run

From the extracted directory run `python3 -m http.server 8000` and open http://localhost:8000/. File URLs do not support the module and service worker setup.

## Deploy

Publish the contents at the root of the dedicated public GitHub repository on main. Under Settings → Pages choose Deploy from a branch → main → / (root). Enable HTTPS. Use the URL shown by Pages. Check a ZIP, deny GPS, open a direction link and reload offline. Bump the cache version in sw.js whenever shell files change.

## Verify

Run `node tests/check.mjs` for offline tests. For a new California comparison run `python3 tests/audit.py` with openpyxl and Node 22 or newer. The audit reads both live sources into memory. Never commit downloaded restaurant lists or location logs.

See [validation and limitations](VALIDATION.md). Leaflet 1.9.4 is bundled under map/ with its license. Only opening the map loads it.
