// 열쇠 없이도 사이트를 만들어 볼 수 있게, 동네 세 곳만 담은 견본(data/sample/ja)을 만든다.
//   node src/sample.mjs
// 전체 자료(data/ja)는 저장소에 올리지 않는다. GenRank.com 약관은 지수의 전부나 상당 부분을 자료로 다시 내놓으려면 서면 허가를 받으라고 한다.
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FROM = path.join(ROOT, 'data', 'ja'), TO = path.join(ROOT, 'data', 'sample', 'ja');
export const PICK = ['jp-fukuoka-hakata', 'jp-tokyo-shibuya', 'jp-osaka-namba'];
const read = (f) => readFile(path.join(FROM, f), 'utf8').then(JSON.parse);
const write = (f, v) => writeFile(path.join(TO, f), JSON.stringify(v, null, 1) + '\n');
const has = (slug) => PICK.includes(slug);

await rm(TO, { recursive: true, force: true });
await mkdir(path.join(TO, 'r'), { recursive: true });
const full = [];
for (const slug of PICK) { const R = await read(`r/${slug}.json`); if (!has(R.parent)) R.parent = null; full.push(R); await write(`r/${slug}.json`, R); }
const shops = full.flatMap((R) => R.shops), qs = full.flatMap((R) => Object.values(R.questions));

const ed = await read('edition.json');
const by_leaf = {}; for (const t of shops) by_leaf[t.leaf] = (by_leaf[t.leaf] || 0) + 1;
await write('edition.json', { ...ed, sample: true, counts: { regions: PICK.length, questions: qs.length, answers: qs.flatMap((q) => q.answers).filter((a) => a.ok).length, shops: shops.length, by_leaf } });
await write('regions.json', (await read('regions.json')).filter((r) => has(r.slug)).map((r) => ({ ...r, parent: has(r.parent) ? r.parent : null })));
await write('index.json', (await read('index.json')).filter((x) => has(x[2])));

// 세어 낸 숫자는 전국 것을 그대로 두고, 가게나 동네를 가리키는 보기만 견본에 있는 것으로 줄인다
const f = await read('facts.json');
for (const leaf of Object.keys(f.silent)) for (const t of Object.values(f.silent[leaf].terms)) t.ex = t.ex.filter((e) => has(e.region));
for (const a of Object.values(f.agree)) a.top = a.top.filter((t) => has(t.region));
f.standout = f.standout.filter((s) => has(s.region));
for (const k of f.known.names) k.regions = k.regions.filter(has);
await write('facts.json', f);
console.log(`data/sample/ja: 동네 ${PICK.length}곳, 식권 ${shops.length}장`);
