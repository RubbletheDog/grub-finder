# Grub Finder 001 · Validation

Checked December 6, 2026 (Los Angeles). Local build. Physical device checks remain pending.

## Public deployment · December 7, 2026

[GitHub Pages deployment](https://github.com/RubbletheDog/grub-finder/actions/runs/47792912009) succeeded with HTTPS enforced. The [public site](https://rubblethedog.github.io/grub-finder/) returned 33 listings within 2 miles of ZIP 91402. Filtering for `mcdonalds` returned six. Walking, transit and driving links for 9107 Van Nuys Blvd contained the correct destination and modes.

## Evidence and source choice

- The [CDSS workbook](https://www.cdss.ca.gov/Portals/9/CalFresh/RMP/restaurant-list.xlsx) returned 6,394 rows after three introductory rows. HTTP Last-Modified was September 14, 2026. It supplied no cross-origin allow header for a Pages origin and advertised a year of HTTP caching. The [California locator](https://www.ebt.ca.gov/locator/index.html#/locator.page) is a manual check. Its page advertised a restricted origin. Neither is represented as a live in-app comparison.
- The [USDA FNS layer](https://www.arcgis.com/home/item.html?id=8b260f9a10b0459aa441ad8588c2251c) supported browser CORS and ordered pagination. The data edit timestamp was December 2, 2026. Its item describes biweekly updates. A distinct-value query confirmed the literal Store_Type value “Restaurant Meals Program”. The statewide CA query returned 6,632 such records over seven nonempty pages (1,000 per page maximum). General SNAP rows are excluded. The separate [RMP layer](https://www.arcgis.com/home/item.html?id=26aa1baef9134f78ac7981194d908913) was last edited in July 2022 and excluded.
- The app queries a bounding box, verifies the state and category, calculates great-circle miles and sorts locally. It uses the source’s spelling Additonal_Address. Repeated IDs or failed pages stop the search. Incomplete rows are counted and omitted. Feed dates older than 31 days trigger a warning, a local threshold. An update date is for the layer, not an individual terminal.
- The static alternative is a live federal RMP search plus separate state verification. No proxy, mirrored spreadsheet or scheduled job. State-only sites may be absent. A federal listing may differ from California's. Neither proves the terminal works today.

## LA County reconciliation

The audit compares original house number, normalized street and directional, suite, city and five-digit ZIP. No fuzzy neighbor matching. It counts state rows, not distinct restaurants.

|Outcome|Rows|
|---|---:|
|Unique address and matching cleaned name|1,679|
|Unique address with distinct cleaned name|260|
|No matching key|271|
|Multiple records on either side|13|
|Incomplete key|1|
|Total|2,224|

Name differences include store numbers and spelling. CDSS “Subeay #423” and USDA “Subway #423” shared 17261 Ventura Blvd in Encino. At 321 E Willow St in Long Beach, both Fish Bone and Subway appeared. Neither inherited the other’s name. McDonald’s at 9107 and 7945 Van Nuys Blvd and Domino’s at 14550 Chase St #74 matched both sources. No validation records ship as app data.

## Dependencies and limits

[Photon](https://github.com/komoot/photon) receives submitted addresses and optional business lookups only. Its public demo allows reasonable use with no uptime guarantee. [Zippopotam.us](https://www.zippopotam.us/) supplies approximate ZIP points. No service-level guarantee or fixed production quota was established. The app does no bulk geocoding. Only an explicit lookup on an unresolved company name can suggest an OSM food business. It requires one matching address, unit, city and ZIP within 0.05 mi among returned candidates. Coverage and unit metadata can be incomplete. The suggestion remains unverified. The filter searches listed names and any returned suggestions. Unresolved businesses may remain under legal names.

[OpenStreetMap tiles](https://operations.osmfoundation.org/policies/tiles/) load on demand with attribution, normal browser caching and referrer. No tile prefetch or offline maps. Google Maps receives a destination and travel mode on navigation. No scraping. The app does not log or store searches.

## Checks

- Chromium on localhost, 320 and 390 CSS pixel mobile layouts. The test browser needed a local TLS exception for the test network’s certificate issuer. No exception is included in the app. Live ZIP 91402 returned 33 within 2 mi. A confirmed 200 North Spring Street, Los Angeles address returned 59. Simulated GPS returned 33 near Panorama City. Denial, forced query outage and offline reload displayed recovery guidance. Cache Storage held 13 shell URLs only.
- Keyboard Tab and Enter, filter without punctuation, all three Google Maps destination URLs, list expansion, stale date, radius change and zero filter matches checked. Recorded responses were used for repeatable radius, stale date and expansion tests. Node checks cover suites, duplicates, incorrect classifications, conflicting names, distance, ambiguous identity, pagination, error and empty pages.
- Automated axe scans reported no violations on the tested initial, results and map screens. Throttled Chromium at 64 kB/s and 250 ms latency returned live results. Map pins rendered before the tile background. A separate 320 px test loaded six live map tiles. This is not a full accessibility audit.
- Untested on physical Android Chrome, Safari, VoiceOver and TalkBack. Manifest and icon dimensions checked. Actual home-screen installation, native share sheet, navigation handoff, live successful OSM name substitution and terminal operation remain unverified.
