import assert from "node:assert/strict";
import { key, nearby, reconcile, type, title, candidate } from "../core.mjs";
const origin = [-118.44, 34.22];
const r = {
  ObjectId: 1,
  State: "CA",
  Store_Type: type,
  Store_Name: "Example LLC dba Lunch #42",
  Store_Street_Address: "100 North Example Blvd",
  City: "Test",
  Zip_Code: "90001",
  Latitude: 34.22,
  Longitude: -118.44,
};
assert.equal(title(r.Store_Name), "Lunch");
const k = (s, u) => key(s, u, "Test", "90001");
assert.equal(
  k("100 N. Example Boulevard Suite B"),
  k("100 North Example Blvd", "#B"),
);
assert.notEqual(k("100 N Example Blvd", "A"), k("100 N Example Blvd", "B"));
assert.notEqual(k("100 N Example Blvd", "A"), k("100 N Example Blvd", ""));
assert.notEqual(k("100 N Example Blvd"), k("101 N Example Blvd"));
const data = reconcile(
  [
    r,
    r,
    { ...r, Store_Name: "Another" },
    { ...r, Additonal_Address: "Ste A" },
    { ...r, Store_Type: "Grocery Store" },
    { ...r, Latitude: null },
    { ...r, Latitude: 36 },
  ],
  origin,
  2,
);
assert.equal(data.duplicates, 1);
assert.equal(data.skipped, 2);
assert.deepEqual(
  data.rows.map((x) => x.ambiguous),
  [true, true, false],
);
const a = reconcile([r], origin, 1).rows[0];
const f = {
  properties: {
    osm_key: "amenity",
    osm_value: "restaurant",
    name: "Lunch",
    street: "N Example Boulevard",
    housenumber: "100",
    city: "Test",
    state: "California",
    postcode: "90001",
    countrycode: "US",
  },
  geometry: { coordinates: origin },
};
assert.equal(candidate(a, [f]), "Lunch");
assert.equal(candidate(a, [f, f]), undefined);
assert.equal(candidate(data.rows[2], [f]), undefined);
assert.equal(
  candidate(a, [{ ...f, geometry: { coordinates: [-118.45, 34.22] } }]),
  undefined,
);
const page = { features: [{ attributes: r }], exceededTransferLimit: true };
let calls = 0;
const result = await nearby(origin, 2, async (url) => {
  assert.equal(+new URL(url).searchParams.get("resultOffset"), calls);
  return calls++
    ? { features: [{ attributes: { ...r, ObjectId: 2, Latitude: 34.221 } }] }
    : page;
});
assert.equal(result.rows.length, 2);
assert(result.rows[0].d < result.rows[1].d);
for (const response of [
  page,
  { error: {} },
  { features: [{ attributes: { ...r, Store_Type: "Other" } }] },
])
  await assert.rejects(nearby(origin, 2, async () => response));
assert.equal(
  (await nearby(origin, 2, async () => ({ features: [] }))).rows.length,
  0,
);
console.log("Reconciliation, filtering, pagination and failure tests passed.");
