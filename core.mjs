export const layer =
  "https://services1.arcgis.com/RLQu0rK7h4kbsBq5/arcgis/rest/services/snap_retailer_location_data/FeatureServer/0";
export const type = "Restaurant Meals Program";
const dict = {
  north: "n",
  south: "s",
  east: "e",
  west: "w",
  avenue: "ave",
  street: "st",
  boulevard: "blvd",
  drive: "dr",
  road: "rd",
  lane: "ln",
  highway: "hwy",
  parkway: "pkwy",
  place: "pl",
  court: "ct",
  circle: "cir",
  terrace: "ter",
  suite: "unit",
  ste: "unit",
  apt: "unit",
};
export const norm = (s) =>
  String(s ?? "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f.'’]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b[a-z]+\b/g, (w) => dict[w] || w);
export const fold = (s) => norm(s).replace(/[^a-z0-9]/g, "");
export function key(street, unit, city, zip) {
  const s = norm(street),
    c = norm(city),
    z = String(zip || "").split("-")[0];
  if (!/^\d+\S* .+/.test(s) || !c || !/^\d{5}$/.test(z)) return null;
  const parts = s.split(/\s+(?:unit\s*#?|#)\s*/);
  const u = norm(unit).replace(/^(?:unit\s*#?|#)\s*/, "");
  if (
    parts.length > 2 ||
    (parts.length === 2 && (!parts[1] || (u && u !== parts[1])))
  )
    return null;
  return JSON.stringify([parts[0], parts[1] || u, c, z]);
}
export const addressKey = (r) =>
  key(r.Store_Street_Address, r.Additonal_Address, r.City, r.Zip_Code);
export const address = (r) =>
  [r.Store_Street_Address, r.Additonal_Address, r.City, "CA " + r.Zip_Code]
    .filter(Boolean)
    .join(", ");
export function title(name) {
  const clean =
    name
      .trim()
      .split(/\b(?:d\.?b\.?a\.?|doing business as)\b[ :/-]*/i)
      .pop()
      .trim() || name;
  const tail = clean.match(
    /\b(?:llc|inc\.?|corp\.?)\s+(?:ba\s+)?((?:jack in the box|denny'?s|pizza hut|carl'?s jr|burger king|subway|mcdonald'?s|wingstop|taco bell|kfc)\b.*)$/i,
  );
  return (tail?.[1] || clean).replace(/\s*#\s*\d+\s*$/, "").trim() || name;
}
export function distance([x, y], [lon, lat]) {
  const rad = Math.PI / 180;
  return (
    7917.52 *
    Math.asin(
      Math.min(
        1,
        Math.sqrt(
          Math.sin(((lat - y) * rad) / 2) ** 2 +
            Math.cos(y * rad) *
              Math.cos(lat * rad) *
              Math.sin(((lon - x) * rad) / 2) ** 2,
        ),
      ),
    )
  );
}
export function reconcile(records, center, radius) {
  const unique = new Map(),
    counts = new Map();
  let skipped = 0,
    duplicates = 0;
  for (const r of records) {
    if (
      r.State !== "CA" ||
      r.Store_Type !== type ||
      !r.Store_Name?.trim() ||
      !addressKey(r) ||
      !Number.isFinite(r.Longitude) ||
      !Number.isFinite(r.Latitude) ||
      r.Latitude < 32 ||
      r.Latitude > 43 ||
      r.Longitude < -125 ||
      r.Longitude > -114
    ) {
      skipped++;
      continue;
    }
    const d = distance(center, [r.Longitude, r.Latitude]);
    if (d > radius) continue;
    const k = addressKey(r),
      id = JSON.stringify([k, norm(r.Store_Name), r.Latitude, r.Longitude]);
    if (unique.has(id)) {
      duplicates++;
      continue;
    }
    counts.set(k, (counts.get(k) || 0) + 1);
    unique.set(id, { ...r, d, k, name: title(r.Store_Name) });
  }
  const rows = [...unique.values()].sort((a, b) => a.d - b.d);
  for (const r of rows) r.ambiguous = counts.get(r.k) > 1;
  return { rows, skipped, duplicates };
}
export async function nearby([x, y], radius, get) {
  const dy = radius / 68,
    dx = dy / Math.cos(((y + dy) * Math.PI) / 180),
    records = [],
    seen = new Set();
  for (;;) {
    const params = new URLSearchParams({
      where: "State='CA' AND Store_Type='" + type + "'",
      geometry: [x - dx, y - dy, x + dx, y + dy].join(","),
      geometryType: "esriGeometryEnvelope",
      inSR: 4326,
      spatialRel: "esriSpatialRelIntersects",
      outFields:
        "ObjectId,Store_Name,Store_Street_Address,Additonal_Address,City,State,Zip_Code,Store_Type,Latitude,Longitude",
      returnGeometry: false,
      orderByFields: "ObjectId ASC",
      resultOffset: records.length,
      resultRecordCount: 1000,
      f: "json",
    });
    const page = await get(layer + "/query?" + params);
    if (!Array.isArray(page.features) || page.error) throw Error();
    for (const { attributes: r } of page.features) {
      if (
        !r?.ObjectId ||
        seen.has(r.ObjectId) ||
        r.Store_Type !== type ||
        r.State !== "CA"
      )
        throw Error();
      seen.add(r.ObjectId);
      records.push(r);
    }
    if (!page.exceededTransferLimit && page.features.length < 1000) break;
    if (!page.features.length || records.length > 50000) throw Error();
  }
  return reconcile(records, [x, y], radius);
}
export function candidate(r, features) {
  if (r.ambiguous || features.length >= 50) return;
  const matches = features.filter(
    ({ properties: p, geometry: g }) =>
      p.countrycode === "US" &&
      p.state === "California" &&
      p.osm_key === "amenity" &&
      ["restaurant", "fast_food", "cafe"].includes(p.osm_value) &&
      p.name &&
      p.street &&
      p.housenumber &&
      key(p.housenumber + " " + p.street, p.unit, p.city, p.postcode) === r.k &&
      distance([r.Longitude, r.Latitude], g.coordinates) < 0.05,
  );
  if (matches.length === 1) return matches[0].properties.name;
}

// Normalize only the search origin. Restaurant suite numbers must stay intact.
export function parseOrigin(raw) {
  const line = raw
    .trim()
    .replace(/[.,\s]+$/g, "")
    .replace(/(?:,?\s+)(?:USA|United States(?: of America)?)$/i, "")
    .replace(/\s+/g, " ")
    .replace(/\s*,\s*/g, ", ")
    .replace(/[, ]+$/, "");
  const zip = line.match(/(?:^|[ ,])(\d{5})(?:-\d{4})?$/)?.[1];
  let base = (zip ? line.replace(/\d{5}(?:-\d{4})?$/, "") : line)
    .replace(/[, ]+$/, "")
    .replace(/(?:^|[ ,]+)(?:ca|california)\.?$/i, "")
    .replace(
      /(?:^|[ ,]+)(?:(?:apartment|apt|unit|suite|ste)(?:\.\s*|\s+|(?=[#0-9]))#?\s*|#\s*)[a-z0-9-]+(?=[ ,]|$)/gi,
      "",
    )
    .replace(/[, ]+$/, "")
    .trim();
  if (!base && zip) return { zip, queries: [] };
  if (!/^\d+\S*\s+\S+/.test(base)) return { queries: [], invalid: true, zip };
  const number = base.split(/\s/)[0];
  const queries = [base + ", California" + (zip ? " " + zip : "")];
  const city = base.replace(/(?:,\s*|\s+)encino$/i, ", Los Angeles");
  if (city !== base || zip) queries.push(city + ", California");
  return { number, zip, queries };
}
export function matchOrigins(input, features) {
  const choices = new Map();
  for (const { properties: p, geometry: g } of features) {
    if (
      !p ||
      p.countrycode !== "US" ||
      p.state !== "California" ||
      !p.street ||
      norm(p.housenumber) !== norm(input.number) ||
      !g?.coordinates
    )
      continue;
    const [x, y] = g.coordinates;
    if (!(x >= -125 && x <= -114 && y >= 32 && y <= 43)) continue;
    if (
      input.zip &&
      p.postcode &&
      String(p.postcode).split("-")[0] !== input.zip
    )
      continue;
    const street = norm(p.street).replace(/^(?:n|s|e|w) /, "");
    const query = norm(input.queries[0])
      .replace(/,/g, "")
      .split(/ +/)
      .slice(1)
      .join(" ")
      .replace(/^(?:n|s|e|w) /, "");
    if (!(query + " ").startsWith(street + " ")) continue;
    const city = p.city || p.locality || p.district;
    if (!city && !p.postcode) continue;
    const label = [
      p.housenumber + " " + p.street,
      city,
      "CA " + (p.postcode || ""),
    ]
      .filter(Boolean)
      .join(", ")
      .trim();
    if (!choices.has(label)) choices.set(label, g.coordinates);
  }
  return choices;
}
