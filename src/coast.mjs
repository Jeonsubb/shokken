// 일본 해안선을 화면에 그릴 만큼만 줄여 data/geo/coast.json 에 둔다. 한 번만 돌리면 된다.
//   node src/coast.mjs countries-50m.json     (https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json)
// 자료: Natural Earth 1:50m (퍼블릭 도메인), TopoJSON 묶음은 world-atlas(ISC)
import { readFile, writeFile } from 'node:fs/promises';

const topo = JSON.parse(await readFile(process.argv[2], 'utf8'));
const { scale, translate } = topo.transform;
const arcs = topo.arcs.map((a) => { let x = 0, y = 0; return a.map(([dx, dy]) => [(x += dx) * scale[0] + translate[0], (y += dy) * scale[1] + translate[1]]); });
const ringOf = (ids) => ids.flatMap((i, n) => { const a = i >= 0 ? arcs[i] : [...arcs[~i]].reverse(); return n ? a.slice(1) : a; });
const jp = topo.objects.countries.geometries.find((g) => g.id === '392');
const polys = (jp.type === 'Polygon' ? [jp.arcs] : jp.arcs).map((p) => ringOf(p[0]));

// 더글러스-포이커: 곧은 곳의 점을 덜어 낸다
function simplify(pts, tol) {
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let far = 0, at = -1;
    const [x1, y1] = pts[a], [x2, y2] = pts[b], len = Math.hypot(x2 - x1, y2 - y1) || 1e-9;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((x2 - x1) * (y1 - pts[i][1]) - (x1 - pts[i][0]) * (y2 - y1)) / len; if (d > far) { far = d; at = i; } }
    if (far > tol) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const area = (r) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
const rings = [];
for (const r of polys) {
  if (area(r) < 0.008) continue; // 지도에서 점으로도 안 보이는 섬은 뺀다
  const half = Math.floor(r.length / 2); // 닫힌 고리는 둘로 나눠 줄인다
  const s = [...simplify(r.slice(0, half + 1), 0.025).slice(0, -1), ...simplify(r.slice(half), 0.025)];
  rings.push(s.map(([x, y]) => [Number(x.toFixed(2)), Number(y.toFixed(2))]));
}
await writeFile(new URL('../data/geo/coast.json', import.meta.url), JSON.stringify({ source: 'Natural Earth 1:50m (public domain) via world-atlas', rings }));
const all = rings.flat(); const r = (k, f) => f(...all.map((p) => p[k])).toFixed(1);
console.log(`고리 ${rings.length}개, 점 ${all.length}개, 경도 ${r(0, Math.min)}~${r(0, Math.max)}, 위도 ${r(1, Math.min)}~${r(1, Math.max)}`);
