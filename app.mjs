import {
  address,
  candidate,
  fold,
  layer,
  nearby,
  parseOrigin,
  matchOrigins,
} from "./core.mjs";
const $ = (id) => document.getElementById(id);
const el = (tag, text, cls) => {
  const n = document.createElement(tag);
  n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
const say = (s) => ($("status").textContent = s);
const fail = (msg) => {
  throw new Error(msg);
};
let center,
  rows = [],
  limit = 12,
  map,
  markers,
  mapLoad,
  loading = false;
const gpsText =
  "Location unavailable. Allow location access or enter an address or ZIP code.";
async function get(url) {
  const ctrl = new AbortController(),
    timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const response = await fetch(url, {
      signal: ctrl.signal,
      cache: "no-store",
      credentials: "omit",
    });
    if (!response.ok) throw Error();
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}
const photon = (q, n) =>
  get(
    "https://photon.komoot.io/api/?" +
      new URLSearchParams({ q, limit: n, lang: "en" }),
  );
const valid = ([x, y]) => x >= -125 && x <= -114 && y >= 32 && y <= 43;
async function zipCenter(q) {
  const z = await get("https://api.zippopotam.us/us/" + q).catch(() =>
    fail("Couldn’t look up this ZIP. Check the code or try an address."),
  );
  const p = z.places?.find((p) => p["state abbreviation"] === "CA");
  if (!p || z["post code"] !== q) fail("Enter a California ZIP code.");
  return {
    xy: [+p.longitude, +p.latitude],
    label: q + " · approximate ZIP center",
  };
}
async function manual() {
  const input = parseOrigin($("place").value);
  if (input.invalid)
    fail("Enter a street number, street and city, or a five-digit ZIP code.");
  if (!input.queries.length) return zipCenter(input.zip);
  let choices = new Map(),
    unavailable = false;
  for (const q of input.queries) {
    try {
      const data = await photon(q, 10);
      if (!Array.isArray(data.features)) throw Error();
      choices = matchOrigins(input, data.features);
      if (choices.size) break;
    } catch {
      unavailable = true;
      break;
    }
  }
  if (!choices.size) {
    const reason = unavailable
      ? "Address lookup is unavailable."
      : "The map couldn’t pinpoint this building.";
    if (!input.zip) fail(reason + " Try a ZIP code or use your location.");
    say(reason + " You can search from the approximate ZIP center instead.");
    const btn = el("button", "Search near the center of " + input.zip);
    btn.onclick = () => run(() => zipCenter(input.zip));
    $("choices").append(btn);
  } else {
    say("Confirm your starting address before searching.");
    for (const [label, xy] of choices) {
      const btn = el("button", label);
      btn.onclick = () => run(() => ({ label, xy }));
      $("choices").append(btn);
    }
  }
  $("choices").firstChild.focus();
}
function locate() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(Error(gpsText));
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) =>
        resolve({
          xy: [c.longitude, c.latitude],
          label:
            "Your location · accuracy about " +
            Math.ceil(c.accuracy * 3.281) +
            " ft",
        }),
      (e) =>
        reject(
          Error(
            e.code === 1
              ? "Location permission denied. Enter an address or ZIP code instead."
              : gpsText,
          ),
        ),
      { timeout: 15000, maximumAge: 30000 },
    );
  });
}
function hideMap() {
  $("map").hidden = true;
  $("toggle").textContent = "Show map";
  $("toggle").setAttribute("aria-expanded", "false");
  $("mapNote").textContent = "";
}
async function run(resolve) {
  if (loading) return;
  loading = true;
  $("results").hidden = true;
  $("list").replaceChildren();
  $("choices").replaceChildren();
  hideMap();
  rows = [];
  center = null;
  const controls = [...$("search").elements];
  controls.forEach((n) => (n.disabled = true));
  try {
    if (!navigator.onLine)
      fail("You’re offline. Reconnect to search live listings.");
    say(
      resolve === locate
        ? "Waiting for location permission…"
        : "Checking location…",
    );
    const point = await resolve();
    if (!point) return;
    if (!valid(point.xy))
      fail("Search near California or enter a California ZIP code.");
    center = point.xy;
    say("Checking USDA restaurant listings…");
    const radius = +$("radius").value;
    const [data, date] = await Promise.all([
      nearby(center, radius, get).catch(() =>
        fail(
          "Couldn’t load complete USDA results. Try again or use the California EBT locator below.",
        ),
      ),
      get(layer + "?f=json")
        .then((j) => j.editingInfo?.dataLastEditDate)
        .catch(() => null),
    ]);
    rows = data.rows;
    if (!rows.length && !data.skipped) {
      say(
        "No USDA RMP listings within " +
          radius +
          " mi of " +
          point.label +
          ". Try a larger radius or another location.",
      );
      return;
    }
    $("origin").textContent = point.label;
    const age = (Date.now() - date) / 86400000;
    const stamp =
      Number.isFinite(date) && age >= -1
        ? "Feed updated " +
          new Date(date).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          }) +
          (age > 31 ? " · Older than a month. Verify before traveling." : ".")
        : "Update date unavailable.";
    $("source").textContent =
      "USDA RMP · " +
      radius +
      " mi radius · straight-line distances. " +
      stamp +
      " California list not cross-checked live." +
      (data.skipped
        ? " " + data.skipped + " incomplete records omitted."
        : "") +
      (data.duplicates ? " " + data.duplicates + " duplicates hidden." : "");
    $("filter").value = "";
    limit = 12;
    $("results").hidden = false;
    say("");
    render();
    $("origin").tabIndex = -1;
    $("origin").focus();
    $("origin").scrollIntoView({ block: "start" });
  } catch (e) {
    say(e.message || "Search unavailable. Please try again.");
  } finally {
    controls.forEach((n) => (n.disabled = false));
    loading = false;
  }
}
$("search").onsubmit = (e) => {
  e.preventDefault();
  run(manual);
};
$("gps").onclick = () => run(locate);
$("place").oninput = () => {
  $("choices").replaceChildren();
  if (!loading) {
    say("");
    center = null;
    $("results").hidden = true;
    hideMap();
  }
};
$("radius").onchange = () => {
  if (center && !$("results").hidden) {
    const xy = center,
      label = $("origin").textContent;
    run(() => ({ xy, label }));
  }
};
$("share").onclick = async () => {
  const url = new URL("./", location.href).href;
  try {
    if (navigator.share) await navigator.share({ title: "Grub Finder", url });
    else {
      await navigator.clipboard.writeText(url);
      say("Grub Finder link copied.");
    }
  } catch (e) {
    if (e.name !== "AbortError") window.prompt("Copy this link", url);
  }
};
function card(r, i) {
  const li = el("li", ""),
    line = el("div", "", "row"),
    h = el("h3", i + 1 + ". " + (r.suggestion || r.name));
  h.id = "result-" + i;
  h.tabIndex = -1;
  line.append(
    h,
    el("strong", r.d < 0.05 ? "< 0.1 mi" : r.d.toFixed(1) + " mi"),
  );
  li.append(line, el("p", address(r)));
  if (r.suggestion)
    li.append(
      el("p", "Possible storefront · OpenStreetMap, unverified", "sub"),
    );
  if (r.suggestion || r.Store_Name !== r.name)
    li.append(el("p", "USDA listing · " + r.Store_Name, "sub"));
  if (r.ambiguous)
    li.append(
      el("p", "Multiple listings at this address. Verify the business.", "sub"),
    );
  else if (
    !r.suggestion &&
    /\b(llc|inc|corp|enterprises|holdings|investments|management|group|ventures|foods)\b/i.test(
      r.name,
    )
  ) {
    const btn = el("button", "Check storefront name"),
      note = el("p", r.note || "", "sub");
    note.setAttribute("role", "status");
    btn.onclick = async () => {
      btn.disabled = true;
      note.textContent = "Checking OpenStreetMap…";
      try {
        const data = await photon(address(r), 50);
        if (!Array.isArray(data.features)) throw Error();
        const found = candidate(r, data.features);
        if (found && fold(found) !== fold(r.name)) {
          r.suggestion = found;
          if (rows.includes(r)) {
            render();
            $("filter").focus();
          }
          return;
        }
        r.note = "No unique storefront match. Check the address on Maps.";
      } catch {
        r.note = "Storefront lookup unavailable.";
      }
      note.textContent = r.note;
      btn.disabled = false;
    };
    li.append(btn, note);
  }
  const links = el("div", "", "links");
  for (const [label, mode] of [
    ["Walk", "walking"],
    ["Transit", "transit"],
    ["Drive", "driving"],
  ]) {
    const a = el("a", label);
    a.href =
      "https://www.google.com/maps/dir/?" +
      new URLSearchParams({
        api: 1,
        destination: address(r),
        travelmode: mode,
      });
    a.setAttribute(
      "aria-label",
      label + " to " + (r.suggestion || r.name) + " in Google Maps",
    );
    links.append(a);
  }
  li.append(links);
  return li;
}
function filtered() {
  const q = fold($("filter").value);
  return rows.filter((r) =>
    [r.name, r.Store_Name, r.suggestion].some((s) => fold(s).includes(q)),
  );
}
function render() {
  const all = filtered(),
    shown = all.slice(0, limit);
  $("count").textContent = all.length
    ? shown.length + " of " + all.length + " nearby"
    : "No matches. Try another name.";
  $("list").replaceChildren(...shown.map(card));
  $("more").hidden = shown.length >= all.length;
  if (!$("map").hidden && map) plot(shown);
}
$("filter").oninput = () => {
  limit = 12;
  render();
};
$("more").onclick = () => {
  const first = limit;
  limit += 12;
  render();
  $("result-" + first)?.focus();
};
function plot(shown) {
  markers.clearLayers();
  const start = [center[1], center[0]],
    points = [start];
  L.circleMarker(start, {
    radius: 8,
    color: "#fff",
    fillColor: "#075393",
    fillOpacity: 1,
  })
    .bindTooltip("Search center")
    .addTo(markers);
  shown.forEach((r, i) => {
    const point = [r.Latitude, r.Longitude],
      link = el("a", r.suggestion || r.name);
    link.href = "#result-" + i;
    L.marker(point, {
      title: link.textContent,
      icon: L.divIcon({
        className: "pin",
        html: String(i + 1),
        iconSize: [32, 32],
      }),
    })
      .bindPopup(link)
      .addTo(markers);
    points.push(point);
  });
  map.invalidateSize();
  map.fitBounds(points, { padding: [30, 30], maxZoom: 16 });
  $("mapNote").textContent =
    "Blue dot marks the search center. Numbers match the visible list.";
}
$("toggle").onclick = async () => {
  if (!$("map").hidden) return hideMap();
  $("toggle").disabled = true;
  try {
    if (!mapLoad)
      mapLoad = Promise.all(
        ["css", "js"].map(
          (ext) =>
            new Promise((resolve, reject) => {
              const tag = document.createElement(
                ext === "css" ? "link" : "script",
              );
              if (ext === "css") {
                tag.rel = "stylesheet";
                tag.href = "map/leaflet.css";
              } else tag.src = "map/leaflet.js";
              tag.onload = resolve;
              tag.onerror = () => {
                tag.remove();
                reject();
              };
              document.head.append(tag);
            }),
        ),
      );
    await mapLoad;
    if ($("results").hidden) return;
    $("map").hidden = false;
    $("toggle").textContent = "Hide map";
    $("toggle").setAttribute("aria-expanded", "true");
    if (!map) {
      map = L.map("map");
      markers = L.layerGroup().addTo(map);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      })
        .on("tileerror", () => {
          $("mapNote").textContent =
            "Some map tiles unavailable. Use the list below.";
        })
        .addTo(map);
    }
    render();
    $("toggle").scrollIntoView({ block: "start" });
  } catch {
    hideMap();
    mapLoad = null;
    $("mapNote").textContent = "Map unavailable. Use the list below.";
  } finally {
    $("toggle").disabled = false;
  }
};
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js").catch(() => {});
if (!navigator.onLine)
  say("You’re offline. Reconnect to search live listings.");
