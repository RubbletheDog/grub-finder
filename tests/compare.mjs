import { key, addressKey, fold, title } from "../core.mjs";
import fs from "node:fs";
const [a, b] = JSON.parse(fs.readFileSync(0));
function group(rows, k) {
  return Map.groupBy(rows, k);
}
let A = group(a, addressKey),
  B = group(b, (x) => key(x[1] + " " + x[2], x[3], x[4], x[5]));
let counts = {},
  examples = {};
for (const x of b.filter((x) => x[6] === "LOS ANGELES")) {
  let k = key(x[1] + " " + x[2], x[3], x[4], x[5]),
    m = A.get(k),
    t = !k
      ? "incomplete"
      : !m
        ? "noMatch"
        : m.length !== 1 || B.get(k).length !== 1
          ? "ambiguous"
          : fold(title(m[0].Store_Name)) === fold(title(x[0]))
            ? "agree"
            : "different";
  counts[t] = (counts[t] || 0) + 1;
  (examples[t] ??= []).push([
    x[0],
    x[1],
    x[2],
    x[3],
    x[4],
    m?.map((y) => y.Store_Name),
  ]);
}
console.log(counts);
for (let k in examples) console.log(k, examples[k].slice(0, 3));
