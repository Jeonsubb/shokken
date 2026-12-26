// 동네 가운데 좌표를 GeoNames(https://www.geonames.org, CC BY 4.0)의 일본 파일에서 찾아 data/geo/regions.json 에 둔다.
// "가까운 동네" 찾기와 지도의 점에만 쓴다. 파일은 한 번 내려받아 .cache/geonames 에 두고 다시 쓴다.
// 따로 묻지 않는 이름난 곳(src/dict/spots.mjs)의 좌표도 같은 파일에서 찾아 data/geo/spots.json 에 둔다.
//   node src/geo.mjs      (동네가 늘었을 때만 돌린다. unzip 이 있어야 한다)
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPOTS, SPOT_IDS } from './dict/spots.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KEEP = path.join(ROOT, '.cache', 'geonames'), OUT = path.join(ROOT, 'data', 'geo', 'regions.json');
const FROM = 'https://download.geonames.org/export/dump';
// 역 이름이 동네 이름과 달라 찾지 못하는 곳은 GeoNames 번호로 지정한다
const FIXED = { 'jp-osaka-namba': 7560268 /* 難波駅 */, 'jp-kyoto-shijo-kawaramachi': 7560896 /* 河原町駅 */, 'jp-fukuoka-kitakyushu': 1858955 /* 小倉駅 */ };

async function lines(url, file) {
  const zip = path.join(KEEP, file);
  const have = await readFile(zip).catch(() => null);
  if (!have) { const res = await fetch(url); if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`); await mkdir(KEEP, { recursive: true }); await writeFile(zip, Buffer.from(await res.arrayBuffer())); }
  const text = file.endsWith('.zip') ? execFileSync('unzip', ['-p', zip, 'JP.txt'], { maxBuffer: 1 << 28 }).toString() : (await readFile(zip, 'utf8'));
  return text.split('\n').filter(Boolean).map((l) => l.split('\t'));
}

const regions = JSON.parse(await readFile(path.join(ROOT, 'data', 'ja', 'regions.json'), 'utf8'));
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/-(ken|fu|to)$/, '');
const prefCode = new Map((await lines(`${FROM}/admin1CodesASCII.txt`, 'admin1.txt')).filter((x) => x[0].startsWith('JP.')).map((x) => [plain(x[2]), x[0].slice(3)]));
const places = new Map((await lines(`${FROM}/JP.zip`, 'JP.zip')).map((x) => [x[0], { id: x[0], name: x[1], lat: Number(x[4]), lon: Number(x[5]), kind: x[7], pref: x[10], people: Number(x[14]) || 0, names: new Set(x[3].split(',')) }]));
for (const x of await lines(`${FROM}/alternatenames/JP.zip`, 'altJP.zip')) if (x[2] === 'ja') places.get(x[1])?.names.add(x[3]);
const byName = new Map();
for (const p of places.values()) for (const n of p.names) (byName.get(n) || byName.set(n, []).get(n)).push(p);

/** 여행자는 역에서 움직이므로 같은 이름의 역을 먼저 찾고, 없으면 시나 구의 가운데를 쓴다 */
const STATION = ['RSTN', 'MTRO'], TOWN = ['PPLA', 'PPLC', 'PPLA2', 'PPLA3', 'PPL', 'PPLX', 'ADM2', 'ADM3'];
function find(r) {
  if (FIXED[r.slug]) return places.get(String(FIXED[r.slug]));
  const pref = prefCode.get(r.slug.split('-')[1]), bare = r.name_ja.replace(/駅$/, '');
  const hits = (names, kinds) => names.flatMap((n) => byName.get(n) || []).filter((p) => p.pref === pref && kinds.includes(p.kind));
  const station = () => hits([`${bare}駅`, bare], STATION)[0];
  const town = () => hits([bare, `${bare}市`, `${bare}区`], TOWN).sort((a, b) => TOWN.indexOf(a.kind) - TOWN.indexOf(b.kind) || b.people - a.people)[0];
  return station() || town();
}
const out = {}, missing = [];
for (const r of regions) { const p = find(r); if (p) out[r.slug] = { lat: Number(p.lat.toFixed(4)), lon: Number(p.lon.toFixed(4)), geoname: Number(p.id) }; else missing.push(`${r.slug} ${r.name_ja}`); }
const dest = process.env.GEO_OUT || OUT;
await mkdir(path.dirname(dest), { recursive: true });
await writeFile(dest, `{\n${Object.entries(out).sort().map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`);
console.log(`좌표 ${Object.keys(out).length}/${regions.length}${missing.length ? `, 못 찾음: ${missing.join(', ')}` : ''}`);

// 이름난 곳: 역, 시와 마을, 온천과 섬 순으로 찾는다
const ORDER = [...STATION, 'PPLA2', 'PPLA3', 'PPL', 'PPLX', 'PPLL', 'HTSP', 'SPNG', 'ISL', 'ADM2', 'ADM3', 'AREA'];
const spots = {}, lost = [];
for (const [ko, ja, pref, ...also] of SPOTS) {
  const names = [ja, ...also.filter((x) => /[\u3040-\u9fff]/.test(x))].flatMap((n) => [`${n}駅`, n, `${n}市`, `${n}町`, `${n}村`]);
  const p = SPOT_IDS[ko] ? places.get(String(SPOT_IDS[ko])) : names.flatMap((n) => byName.get(n) || []).filter((x) => x.pref === prefCode.get(pref) && ORDER.includes(x.kind)).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))[0];
  if (p) spots[ko] = { lat: Number(p.lat.toFixed(4)), lon: Number(p.lon.toFixed(4)), geoname: Number(p.id) }; else lost.push(`${ko} ${ja}`);
}
if (!process.env.GEO_OUT) await writeFile(path.join(ROOT, 'data', 'geo', 'spots.json'), `{\n${Object.entries(spots).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`);
console.log(`이름난 곳 ${Object.keys(spots).length}/${SPOTS.length}${lost.length ? `, 못 찾음: ${lost.join(', ')}` : ''}`);
