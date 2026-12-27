// 받아 둔 GenRank.com 응답(.cache/edition)을 읽어 사이트가 쓰는 자료(data/ja)로 줄인다.
//   node src/digest.mjs
// 화면에 나오는 숫자는 모두 여기서 응답을 세어 만든다. 손으로 적어 넣는 숫자는 없다.
import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clean, norm, budgetOf, mealsOf, pauseOf, accessOf, hoursOf, agreeHours, closedOf, menuOf, quoteOf } from './lib/read.mjs';
import { storiesOf, ownLetters } from './lib/locate.mjs';
import { BUTTONS, PANELS, buttonsFor, OTHER } from './dict/buttons.mjs';
import { SILENT, SPOKEN, MUST, SEX, labelsFor, mustFor, wordFor, saidBy, whoOf, fromSection, MANLY } from './dict/labels.mjs';
import { kindOf } from './dict/notshop.mjs';
import { glossOf } from './dict/glossary.mjs';
import { menuKo } from './dict/menu.mjs';
import { dishesOf } from './dict/dishes.mjs';
import { KNOWN } from './dict/known.mjs';
import { prefOf } from './dict/pref.mjs';
import { makeYomi } from './lib/yomi.mjs';
import { rubyOf } from './lib/ruby.mjs';
import { readKanji } from './lib/names.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LANG = 'ja';
const DATA = path.join(ROOT, 'data', LANG);
const readJson = (f, d = null) => readFile(f, 'utf8').then(JSON.parse).catch(() => d);
const LEAVES = PANELS.map((p) => p.leaf);
const SUFFIX = { 'places-dining': '', 'places-cafes': 'c', 'places-bathhouses': 'b' };
const leafOf = (slug) => slug.split('--')[0];
const regionOf = (slug) => slug.split('--')[1];

/** 그 동네를 부르는 이름들. 가게 이름에 동네만 겹치는 것을 가려내는 데 쓴다 */
const namesOf = (slug, meta) => [meta?.name_ja, meta?.name_ja?.replace(/[市区町村]$/, ''), ...slug.replace(/^jp-/, '').split('-').filter((w) => w.length >= 4)].filter(Boolean);

async function loadEdition(week) {
  const dir = path.join(ROOT, '.cache', 'edition', LANG, week);
  const files = (await readdir(dir).catch(() => [])).filter((f) => f.endsWith('.json') && !f.startsWith('_'));
  const qs = [];
  for (const f of files) { const x = await readJson(path.join(dir, f)); if (x && LEAVES.includes(leafOf(x.question.slug))) qs.push(x); }
  return { dir, qs, regions: (await readJson(path.join(dir, '_regions.json')))?.regions || [], models: (await readJson(path.join(dir, '_models.json')))?.models || [], run: await readJson(path.join(dir, '_run.json')) };
}

/** 이름 뒤 괄호와 지점 이름을 뗀 것. 판이 바뀌면 같은 집도 표기가 조금 달라진다 */
const stem = (name) => norm(name.replace(/[（(][^)）]*[)）]/g, '').replace(/\s+(?:総本店|本店|\S{1,8}店)$/, ''));
/** 이 답들에 그 가게가 나왔는지 묻는 함수. 같은 가게 번호, 같은 이름, 글 속에 적힌 이름 가운데 하나면 나온 것으로 친다 */
export function mentionedIn(responses) {
  const es = responses.flatMap((r) => r.entities), ids = new Set(es.map((e) => e.id)), names = new Set(es.map((e) => stem(e.name)).filter(Boolean)), text = norm(responses.map((r) => r.response_text).join('\n'));
  return ({ id, name }) => { const s = stem(name); return ids.has(id) || names.has(s) || (s.length >= 3 && ownLetters(s) >= 2 && text.includes(s)); };
}

/**
 * 지점이 여럿이거나 이름이 두 가지로 적힌 집에 같은 번호(same)를 붙인다. 버튼을 눌렀을 때 하나미도리 넉 장이 잇달아 나오지 않고 서로 다른 집이 먼저 나오게 하는 데 쓴다.
 * 동네 이름을 뗀 나머지가 한쪽 이름의 머리나 꼬리와 같으면 같은 이름으로 본다.
 */
export function markSame(list, place = []) {
  const bare = (t) => { let s = t.hall ? '' : stem(t.name); for (const p of place) { const n = norm(p); if (n.length >= 2 && s.length > n.length + 2) s = s.startsWith(n) ? s.slice(n.length) : s.endsWith(n) ? s.slice(0, -n.length) : s; } return place.some((p) => norm(p) === s) ? '' : s; };
  const s = list.map(bare), g = list.map((_, i) => i), root = (i) => (g[i] === i ? i : root(g[i]));
  for (let i = 0; i < s.length; i++) for (let j = 0; j < i; j++) { const [a, b] = s[i].length < s[j].length ? [s[i], s[j]] : [s[j], s[i]]; if (a.length >= 3 && ownLetters(a) >= 3 && (b.startsWith(a) || b.endsWith(a))) g[root(i)] = root(j); }
  const by = new Map(); list.forEach((t, i) => by.set(root(i), [...(by.get(root(i)) || []), t]));
  let k = 0; for (const x of by.values()) if (x.length > 1) { k++; for (const t of x) t.same = k; }
  return list;
}

/** 답에 이름만 나온 집: 값도 길도 메뉴도 따올 문장도 없다 */
export const isBare = (t) => !(t.budget || t.access || t.hours || t.differ || t.closed || t.menu.length || t.dish.some((d) => d[1]) || t.menu0 || t.quote0 || t.labels.length || t.must.length || t.quotes.length);

/** 답의 어느 줄에서든 이 가게 이름과 함께 남자 이야기를 했나. 맺음말에만 적은 답도 말해 준 답으로 센다 */
const manlyAt = (text, names) => text.split(/\n|(?<=。)/).some((l) => MANLY.test(l) && names.some((n) => n && norm(l).includes(n)));
/** 값, 가는 길, 여는 때, 메뉴가 하나도 없는 집. 뽑아도 정할 거리가 없어 뒤에 내준다 */
const isThin = (t) => !(t.budget || t.meals || t.access || t.hours || t.differ || t.menu.length || t.menu0 || t.dish.some((d) => d[1]));

/** 글에서 다른 가게의 이름을 〓로 가린다. "ハジメ、鮨 三心、ラシーム" 처럼 늘어놓은 글의 鮨 는 三心 의 것이지 ハジメ 의 것이 아니다. 호텔 이름은 이 가게가 든 곳일 때가 많아 둔다 */
export function hideOthers(text, mine, names) {
  if (!text) return text;
  const me = norm(mine);
  return names.filter((n) => n.length >= 3 && !/ホテル|hotel/i.test(n) && !me.includes(norm(n)) && !norm(n).includes(me)).sort((x, y) => y.length - x.length)
    .reduce((s, n) => { for (const w of new Set([n, n.replace(/\s+/g, '')])) s = s.split(w).join('〓'); return s; }, text);
}

/** 간판에 없는 말을 이름에서 뗀다: 겹쳐 적힌 이름(兎に角(兎に角))과 운영 회사("株式会社オペレーションファクトリー 梅田 ちょうつがひ") */
export const tidyName = (name) => name.replace(/(\S+)([（(])\1[）)]/g, '$1').replace(/^(?:株式会社|有限会社|合同会社)\S+\s+(?=\S)/, '').replace(/株式会社|有限会社|合同会社/g, '').trim() || name;

/** 한 질문의 답들을 가게별 식권으로. place 는 그 동네를 부르는 일본어 이름들, firmOf 는 AI 를 만든 회사 */
function ticketsOf(x, aiIndex, place = [], firmOf = (i) => i) {
  const leaf = leafOf(x.question.slug), region = regionOf(x.question.slug);
  const names = [...new Set([...(x.entities || []), ...x.responses.flatMap((r) => r.entities)].map((e) => norm(e.name)))].filter((n) => n.length >= 2);
  const names0 = [...new Set(x.responses.flatMap((r) => r.entities.map((e) => e.name)))]; // 답에 적힌 그대로의 이름
  const by = new Map();
  for (const r of x.responses) {
    if (r.status !== 'ok') continue;
    const ai = aiIndex(r.model_id), named = r.entities.filter((e) => !e.role || e.role === 'answer');
    const stories = storiesOf(r.response_text, named, place);
    for (const e of named) {
      const kind = kindOf(e.name, leaf), p = stories.get(e.id);
      if (kind === 'no' || p?.passing) continue;
      let t = by.get(e.id);
      if (!t) by.set(e.id, (t = { eid: e.id, slug: e.slug, name: tidyName(e.name), leaf, region, said: [], ...(kind && { hall: 1 }) }));
      if (t.said.some((s) => s.ai === ai)) continue; // 한 답에 같은 가게가 두 번 잡힌 경우
      // text 는 원문 대목, own 은 그 가운데 이 가게 몫, common 은 함께 적힌 가게 모두에게 걸리는 말, as 는 답에 적힌 이름
      t.said.push({ ai, rank: e.rank ?? null, as: p?.name || '', text: p ? clean(p.raw).slice(0, 600) : '', own: p ? clean(p.own) : '', common: p ? clean(p.common) : '', shared: p?.shared || 0, lead: p?.lead || '', sect: p ? clean(p.sect) : '', manly: leaf === 'places-bathhouses' && manlyAt(r.response_text, [p?.name, norm(e.name)]) });
    }
  }
  const out = [];
  for (const t of by.values()) {
    t.said.sort((a, b) => a.ai - b.ai);
    const all = t.said.map((s) => s.own).filter(Boolean).join('\n');
    t.ai = [...new Set(t.said.map((s) => s.ai))];
    t.n = t.ai.length;
    t.best = Math.min(...t.said.map((s) => s.rank ?? 99));
    const plain = t.said.map((s) => ({ ...s, own: hideOthers(s.own, t.name, names0), common: hideOthers(s.common, t.name, names0) })); // 함께 적힌 다른 가게의 이름은 가리고 본다
    t.tags = buttonsFor(leaf, t.name, plain); if (t.hall) t.tags = ['gai', ...t.tags.filter((b) => b !== OTHER[leaf]).slice(0, 2)];
    const spoke = t.said.map((s) => fromSection(s.sect) + s.own); // 묶음 제목에 걸린 문 앞 조건을 함께 본다
    t.must = mustFor(spoke, t.name); // 가기 전에 알 것
    if (t.must.length) t.word = Object.fromEntries(t.must.map((id) => [id, wordFor(id, spoke)])); // 답에 적힌 그 낱말
    if (t.must.length) { const told = spoke.filter(Boolean); t.told = told.length; t.by = Object.fromEntries(t.must.map((id) => [id, saidBy(id, told)])); if (t.by.men) t.by.men = t.said.filter((s, i) => spoke[i] && (MANLY.test(s.own) || MANLY.test(s.sect) || s.manly)).length; } // 이 가게를 말한 답 가운데 몇 편이 그렇게 말했나
    t.labels = labelsFor(all, leaf).filter((l) => !(l === 'yoyaku' && t.must.includes('booking')));
    // 풀리지 않은 「○○珈琲」「○○鮨」는 메뉴가 아니라 가게 이름일 때가 많아 뺀다
    t.menu = leaf === 'places-bathhouses' ? [] : menuOf(all, t.name, names).map((ja) => ({ ja, ko: menuKo(ja) })).filter((m) => m.ko || !/珈琲|コーヒー|鮨|寿司|すし|屋/.test(m.ja));
    t.dish = dishesOf(leaf, t.name, t.said); // 답에서 이 집을 말한 대목에 나온 음식(목욕은 시설) 이름과 그렇게 말한 답의 수
    t.budget = budgetOf(all);
    if (leaf === 'places-dining' && t.budget && t.budget.hi < 500) t.budget = null; // 한 접시나 한 잔의 값이지 한 끼 값이 아니다
    if (leaf === 'places-dining') { const meals = t.said.map((s) => mealsOf(s.own)).find(Boolean); if (meals) t.meals = meals; }
    t.access = accessOf(all, t.name);
    const hours = agreeHours(t.said.map((s) => hoursOf(s.own)));
    t.hours = hours.text; if (hours.differ) t.differ = hours.differ; // AI 마다 다르게 적었으면 하나를 고르지 않고 모두 보인다
    t.closed = t.said.map((s) => closedOf(s.own)).find(Boolean) || null;
    if (leaf === 'places-bathhouses') { const pause = t.said.map((s) => pauseOf(s.own)).find(Boolean); if (pause) t.pause = pause; if (!t.must.some((m) => SEX.includes(m) || m === 'samesex')) t.who = whoOf(spoke); }
    // 화면에 따올 문장. 답마다 하나까지, 같은 문장은 한 번만. 답 전체는 싣지 않고 GenRank.com 으로 보낸다
    t.quotes = [];
    const want = MUST.filter((m) => t.must.includes(m.id)).map((m) => m.re); // 가기 전에 알 것은 그 말이 든 문장을 따와 근거로 보인다
    for (const s of [...t.said].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))) { const ja = s.own ? quoteOf(!s.shared ? s.text : s.lead ? clean(s.lead) : s.own, t.name, { phrase: !!s.shared && !!s.lead, as: s.as, want }) : null; if (ja && !t.quotes.some((q) => q.ja === ja.ja)) t.quotes.push({ ai: s.ai, ...ja }); }
    t.quotes = t.quotes.sort((a, b) => b.point - a.point).map(({ ai, ja }) => ({ ai, ja }));
    if (isThin(t)) t.thin = 1;
    if (t.said.every((s) => !s.text)) t.lost = 1; // 답에서 이 집을 말한 대목을 찾지 못했다. 답에 이름만 나온 것과는 다르다
    t.gloss = glossOf(t.quotes.slice(0, 1).map((q) => q.ja).join('\n'), 4);
    out.push(t);
  }
  return markSame(arrange(out, firmOf), place);
}
/** 내주는 차례: 문을 닫았다는 집과 이름만 나온 집은 맨 뒤, 값도 길도 때도 메뉴도 없는 집은 그 앞. 나머지는 서로 다른 회사의 AI 가 많이 추천한 집부터(구글 것만 셋이라 AI 수만 세면 기운다), 추천한 AI 가 많은 집, 답에서 먼저 나온 집 순 */
export function arrange(list, firmOf = (i) => i) {
  const late = (t) => (t.must.includes('closed') ? 3 : isBare(t) ? 2 : isThin(t) ? 1 : 0), firms = (t) => new Set(t.ai.map(firmOf)).size;
  return list.sort((a, b) => late(a) - late(b) || firms(b) - firms(a) || b.n - a.n || a.best - b.best || a.name.localeCompare(b.name, 'ja'));
}

/**
 * 이번 답에 없는 칸을 같은 집을 말한 다른 답에서 채운다. src 는 어디서 가져왔는지: 이웃 동네의 번호, 지난 측정이면 'past'.
 * 칸마다 from 에 남겨 식권에 함께 찍는다. 이번 답을 세는 숫자(몇 편 중 몇 편, 전국 몇 장)에는 넣지 않으려고 메뉴와 문장은 따로(menu0, dish0, quote0) 둔다.
 */
export function fillFrom(t, o, src) {
  const from = { ...t.from }, put = (k) => { from[k] = src; };
  if (!t.budget && !t.meals && (o.budget || o.meals)) { t.budget = o.budget; if (o.meals) t.meals = o.meals; put('price'); }
  if (!t.access && o.access) { t.access = { ...o.access }; put('access'); }
  if (!t.hours && !t.differ && !t.closed && !t.pause && (o.hours || o.differ || o.closed || o.pause)) { t.hours = o.hours; t.closed = o.closed; if (o.differ) t.differ = o.differ; if (o.pause) t.pause = o.pause; put('hours'); }
  if (!t.menu.length && !t.dish.some((d) => d[1]) && !t.menu0 && (o.menu.length || o.dish.some((d) => d[1]))) { t.menu0 = o.menu; t.dish0 = o.dish.filter((d) => d[1]).map((d) => d[0]); put('menu'); }
  if (!t.labels.length && o.labels.length) { t.labels = o.labels.filter((l) => !(l === 'yoyaku' && t.must.includes('booking'))); if (t.labels.length) put('labels'); }
  if (!t.who && o.who && !t.must.some((m) => SEX.includes(m) || m === 'samesex')) { t.who = o.who; put('who'); }
  if (!t.quotes.length && !t.kin?.length && !t.quote0 && o.quotes.length) { t.quote0 = o.quotes[0]; t.gloss = glossOf(o.quotes[0].ja, 4); put('quote'); }
  if (Object.keys(from).length) t.from = from;
  if (isThin(t)) t.thin = 1; else delete t.thin;
  return t;
}
/** 이번 답에 음식 이야기가 없어 '그 밖의 집'에 든 식권은, 같은 집을 말한 다른 답이 가리킨 버튼을 따른다. donors 는 가까운 것부터 */
export function kindFrom(t, donors) {
  if (t.tags.length !== 1 || t.tags[0] !== OTHER[t.leaf]) return t;
  for (const o of donors) { const ids = o.tags.filter((id) => id !== OTHER[t.leaf] && id !== 'gai'); if (ids.length) { t.tags = ids.slice(0, 2); break; } }
  return t;
}

/**
 * 두 동네의 답에 나온 같은 이름이 같은 집인가. 긴자와 시나가와에는 이름이 같은 다른 목욕탕(金春湯)이 있다.
 * 동네가 4.5km 안이거나, 도쿄 전체를 물은 답이거나, 이름이 일곱 자가 넘고 12km 안이면 같은 집으로 본다. 위치를 모르는 동네는 따지지 않는다
 */
export function sameSpot(a, b, name, geo = {}) {
  const A = geo[a], B = geo[b]; if (a === b || !A || !B) return true;
  const r = Math.PI / 180, km = 6371 * Math.hypot((B.lon - A.lon) * r * Math.cos(((A.lat + B.lat) / 2) * r), (B.lat - A.lat) * r);
  return km <= 4.5 || (km <= 8 && (a === 'jp-tokyo' || b === 'jp-tokyo')) || (km <= 12 && norm(name).length >= 7);
}
/**
 * 같은 현의 다른 동네를 물은 답이 같은 이름의 가게를 두고 문 앞 조건을 말했으면 옮겨 적는다.
 * 하카타 쪽 식권에는 "남성 전용"이 없고 후쿠오카 쪽에만 있으면, 하카타에서 뽑은 사람은 모르고 가게 된다.
 * 어느 동네를 물은 답의 어느 문장인지 kin 에 남겨 식권에 함께 보인다. 따올 문장이 없으면 옮기지 않는다.
 */
export function shareMust(all, pastOf = () => null, geo = {}) {
  const twins = new Map(), order = MUST.map((m) => m.id);
  for (const t of all) { const k = `${t.leaf} ${t.region.split('-')[1]} ${norm(t.name)}`; twins.set(k, [...(twins.get(k) || []), t]); }
  for (const list of twins.values()) {
    const had = list.map((t) => t.must);
    if (list.length > 1) list.forEach((t, i) => list.forEach((o, j) => { if (i !== j) for (const id of had[j]) {
      if (t.must.includes(id) || !sameSpot(t.region, o.region, t.name, geo)) continue;
      const mine = SEX.includes(id) && t.must.find((m) => SEX.includes(m));
      if (mine && mine !== 'men') continue; // "남성 전용"보다 "여성은 정해진 날만"이 더 자세하다. 나머지는 제 동네 답을 따른다
      const q = o.quotes.find((x) => MUST[order.indexOf(id)].re.test(x.ja)); if (!q) continue;
      t.must = [...t.must.filter((m) => m !== mine), id].sort((a, b) => order.indexOf(a) - order.indexOf(b));
      t.word = { ...t.word, [id]: wordFor(id, [q.ja]) }; if (mine) { delete t.word[mine]; delete t.by?.[mine]; }
      t.kin = [...(t.kin || []), { id, region: o.region, ai: q.ai, ja: q.ja }];
    } }));
  }
  // 같은 질문에 대한 지난 측정의 답이 말한 조건. 이번 답이 여성도 들어간다고 적었으면 남녀 이야기는 이번 답을 따른다. 문을 닫았다는 말은 옮기지 않는다(이번에도 추천됐다)
  for (const t of all) {
    const o = pastOf(t); if (!o) continue;
    for (const id of o.must) {
      if (id === 'closed' || t.must.includes(id) || (SEX.includes(id) && (t.who || t.must.some((m) => SEX.includes(m) || m === 'samesex')))) continue;
      const q = o.quotes.find((x) => MUST[order.indexOf(id)].re.test(x.ja)); if (!q) continue;
      t.must = [...t.must, id].sort((a, b) => order.indexOf(a) - order.indexOf(b));
      t.word = { ...t.word, [id]: wordFor(id, [q.ja]) };
      t.kin = [...(t.kin || []), { id, past: 1, by: q.by, ja: q.ja }];
    }
  }
  return all;
}

/** 낱말이 든 문장만 80자 안으로 */
function around(text, re) {
  const at = text.search(re); if (at < 0) return '';
  const from = Math.max(text.lastIndexOf('。', at) + 1, text.lastIndexOf('\n', at) + 1, at - 40);
  const end = text.slice(at).search(/[。\n]/);
  return text.slice(from, end < 0 ? from + 80 : Math.min(at + end + 1, from + 80)).trim();
}

async function main() {
  const source = await readJson(path.join(DATA, 'source.json'));
  if (!source?.week) throw new Error('data/ja/source.json 이 없습니다. node src/fetch.mjs 를 먼저 돌리세요.');
  const cur = await loadEdition(source.week);
  if (!cur.qs.length) {
    // 받아 둔 응답이 없으면(키 없이 저장소만 받은 경우) 올라와 있는 data/ja 를 그대로 쓴다
    console.log(`받아 둔 응답이 없어 data/${LANG} 를 그대로 둡니다.`);
    return;
  }
  const prev = source.previous_week ? await loadEdition(source.previous_week) : { qs: [] };
  const models = cur.models.length ? cur.models : cur.qs[0].models;
  const order = models.map((m) => m.model_id);
  for (const x of cur.qs) for (const r of x.responses) if (!order.includes(r.model_id)) order.push(r.model_id);
  const aiIndex = (id) => order.indexOf(id);
  const ais = order.map((id) => { const m = models.find((k) => k.model_id === id) || cur.qs.flatMap((x) => x.models).find((k) => k.model_id === id) || {}; return { id, name: m.name || id, provider: m.provider || '' }; });

  const answered = (x) => x.responses.filter((r) => r.status === 'ok');
  const before = new Map(prev.qs.map((x) => [x.question.slug, { x, had: mentionedIn(answered(x)) }])); // 지난 판의 답

  const regionMeta = new Map(cur.regions.map((r) => [r.slug, r]));
  const byRegion = new Map();
  const plain = makeYomi(cur.regions), yomi = makeYomi(cur.regions, readKanji); // plain 은 낱말표만, yomi 는 이름 읽기 표까지
  // 그 동네를 물은 답 모두(이번 판과 지난 판). 가게 이름 뒤 괄호에 적힌 읽는 법을 여기서 찾는다
  const textsAt = new Map();
  for (const x of [...cur.qs, ...prev.qs]) { const at = regionOf(x.question.slug); textsAt.set(at, [...(textsAt.get(at) || []), ...x.responses.filter((r) => r.status === 'ok').map((r) => r.response_text.normalize('NFKC'))]); }
  /** 가게 이름의 한글 읽기. 낱말표, 답 두 편 이상이 똑같이 적은 읽는 법, 이름 읽기 표 순. 짐작인 읽기는 답 한 편이라도 적은 것이 있으면 그것으로 바꾸되 짐작 표시는 남긴다 */
  const readName = (name, region) => {
    const first = plain(name, region); if (first?.full) return first;
    const texts = textsAt.get(region), twice = rubyOf(name, texts, plain), best = yomi(name, region, twice.size ? twice : null) || first;
    if (!best?.guess || /[A-Za-z]{3}/.test(name)) return best;
    const once = rubyOf(name, texts, { known: plain.known, loan: plain.loan, need: 1 }), other = once.size ? yomi(name, region, once) : null;
    return other?.full ? { ...other, guess: true } : best;
  };
  const ids = new Map();
  const find = new Map(); // 검색에만 쓰는 한글 읽기. 모르는 한자가 섞여 있어 화면에는 내지 않는 것까지 담는다
  const all = [];
  for (const x of cur.qs) {
    const leaf = leafOf(x.question.slug), region = regionOf(x.question.slug);
    const meta = regionMeta.get(region), tickets = ticketsOf(x, aiIndex, namesOf(region, meta), (i) => ais[i].provider || ais[i].name);
    const was = before.get(x.question.slug);
    for (const t of tickets) {
      if (t.access?.station) t.access.ko = yomi.station(t.access.station, region); // 역 이름 읽기. 확실하지 않으면 null
      const say = readName(t.name, region);
      t.read = say?.full ? say.text : null; if (t.read && say.guess) t.guess = 1; find.set(t, say?.text || 0); // 가게 이름을 한글로 읽은 것. 읽을 낱말이 없으면 null
      t.again = was ? was.had({ id: t.eid, name: t.name }) : null; // 지난 판의 답에도 나온 집인가. 지난 판이 없으면 null
      let id = t.eid.slice(0, 8) + SUFFIX[leaf];
      if (ids.has(id) && ids.get(id) !== t.eid) id = t.eid.slice(0, 12) + SUFFIX[leaf];
      ids.set(id, t.eid); t.id = id;
      all.push(t);
    }
    if (!byRegion.has(region)) byRegion.set(region, { questions: {}, shops: [] });
    const R = byRegion.get(region);
    R.shops.push(...tickets);
    const hosts = {};
    for (const r of x.responses) for (const c of r.citations || []) hosts[c.domain] = (hosts[c.domain] || 0) + 1;
    R.questions[leaf] = {
      slug: x.question.slug, text: x.question.text, week: x.week_start,
      answers: x.responses.map((r) => ({ ai: aiIndex(r.model_id), ok: r.status === 'ok', shops: r.entities.length, chars: (r.response_text || '').length, at: r.measured_at })).sort((a, b) => a.ai - b.ai),
      cited: Object.entries(hosts).sort((a, b) => b[1] - a[1]).slice(0, 6),
    };
  }

  // 지난 판의 식권. 이번 답에 없는 칸을 채우는 데만 쓰고 세지 않는다
  const firmOf = (i) => ais[i].provider || ais[i].name, past = new Map(), pastNear = new Map(), near = new Map(), far = new Map();
  const spot = (t) => `${t.leaf} ${t.region.split('-')[1]}`, push = (m, k, t) => m.set(k, [...(m.get(k) || []), t]);
  const wasAis = [...new Set(prev.qs.flatMap((x) => x.responses.map((r) => r.model_id)))], wasName = new Map([...prev.models, ...prev.qs.flatMap((x) => x.models || [])].map((m) => [m.model_id, m.name])); // 지난번에는 물었지만 이번에는 묻지 않은 AI 도 있다
  for (const x of prev.qs) { const region = regionOf(x.question.slug); for (const t of ticketsOf(x, (id) => wasAis.indexOf(id), namesOf(region, regionMeta.get(region)))) { t.quotes = t.quotes.map((q) => ({ ja: q.ja, by: wasName.get(wasAis[q.ai]) || wasAis[q.ai] })); for (const k of [`${t.leaf} ${region} ${t.eid}`, `${t.leaf} ${region} ${norm(t.name)}`]) if (!past.has(k)) past.set(k, t); push(pastNear, `${spot(t)} ${stem(t.name)}`, t); } }
  const pastOf = (t) => past.get(`${t.leaf} ${t.region} ${t.eid}`) || past.get(`${t.leaf} ${t.region} ${norm(t.name)}`) || null;
  const asSaid = new Map(all.map((t) => [t, { ...t }])); // 채우기 전의 모습. 채운 것을 다시 옮기지 않는다
  for (const t of all) { push(near, `${spot(t)} ${norm(t.name)}`, asSaid.get(t)); push(far, `${spot(t)} ${stem(t.name)}`, asSaid.get(t)); }
  const geo = await readJson(path.join(ROOT, 'data', 'geo', 'regions.json'), {});
  shareMust(all, pastOf, geo);
  for (const t of all) {
    if (t.must.includes('booking')) t.labels = t.labels.filter((l) => l !== 'yoyaku');
    const old = pastOf(t), others = (m, k) => (m.get(k) || []).filter((o) => o.region !== t.region || o.eid !== t.eid), twins = others(near, `${spot(t)} ${norm(t.name)}`).filter((o) => sameSpot(t.region, o.region, t.name, geo)), name = stem(t.name);
    kindFrom(t, [...twins, ...(old ? [old] : []), ...(name.length >= 2 ? [...others(far, `${spot(t)} ${name}`), ...(pastNear.get(`${spot(t)} ${name}`) || [])].filter((o) => name.length >= 4 || sameSpot(t.region, o.region, '', geo)) : [])]);
    if (!t.must.includes('closed')) { for (const o of twins) fillFrom(t, o, o.region); if (old) fillFrom(t, old, 'past'); }
    if (t.from?.access && t.access.station) t.access.ko = yomi.station(t.access.station, t.region);
  }
  for (const R of byRegion.values()) R.shops = LEAVES.flatMap((leaf) => arrange(R.shops.filter((t) => t.leaf === leaf), firmOf));

  // 버튼별 가게 수: 동네, 전국
  const nation = {};
  const leafTotal = {};
  for (const t of all) { leafTotal[t.leaf] = (leafTotal[t.leaf] || 0) + 1; for (const b of t.tags) nation[b] = (nation[b] || 0) + 1; }
  // 음식 이름별 식권 수. 식당, 카페, 목욕을 따로 센다
  const dishAll = Object.fromEntries(LEAVES.map((leaf) => [leaf, {}]));
  for (const t of all) for (const [id] of t.dish) dishAll[t.leaf][id] = (dishAll[t.leaf][id] || 0) + 1;
  const regionsOut = [];
  await rm(path.join(DATA, 'r'), { recursive: true, force: true });
  await mkdir(path.join(DATA, 'r'), { recursive: true });
  for (const [slug, R] of byRegion) {
    const meta = regionMeta.get(slug) || { slug, name_ko: slug, name_ja: slug, name_en: slug, level: 'sigungu' };
    const buttons = {};
    const count = {};
    for (const leaf of LEAVES) {
      const mine = R.shops.filter((t) => t.leaf === leaf);
      if (!mine.length) continue;
      count[leaf] = mine.length;
      const c = {};
      for (const t of mine) for (const b of t.tags) c[b] = (c[b] || 0) + 1;
      // 두드러짐: 이 동네에서 그 버튼이 차지하는 몫 ÷ 전국에서 차지하는 몫
      const lift = (k, whole) => Number(((k / mine.length) / (whole / leafTotal[leaf])).toFixed(2));
      // 한 동네에 몰린 음식: 세 집 이상이고 전국 식권의 15% 이상이 이 동네에서 나온 것. 마쓰야마의 도미밥처럼 그 동네 자판기에서만 버튼이 된다
      const d = {}; for (const t of mine) for (const [id] of t.dish) d[id] = (d[id] || 0) + 1;
      const local = leaf === 'places-bathhouses' ? [] : Object.entries(d).filter(([id, k]) => k >= 3 && k / dishAll[leaf][id] >= 0.15).map(([id, k]) => [id, k, lift(k, dishAll[leaf][id])]);
      for (const t of mine) t.tags = [...t.tags, ...t.dish.map((x) => x[0]).filter((id) => local.some((x) => x[0] === id))];
      buttons[leaf] = [...Object.entries(c).map(([b, k]) => [b, k, lift(k, nation[b])]), ...local]
        .sort((a, b) => (b[0].startsWith('sonota') ? -1 : 0) - (a[0].startsWith('sonota') ? -1 : 0) || b[1] - a[1] || b[2] - a[2]);
    }
    // 가장 두드러진 버튼(체인 카페는 빼고): 가게가 셋 이상이고 몫이 전국의 두 배를 넘는 것 가운데 하나. 배수만 보면 드문 음식일수록 커지고 장수만 보면 어디나 있는 음식이 이겨서, 장수에 배수의 로그를 곱해 견준다(말뭉치에서 어느 글에 유난히 많은 낱말을 고르는 셈). 질문(식당, 카페, 목욕)마다 하나씩
    const weight = (x) => x.shops * Math.log(x.lift);
    const stand = Object.entries(buttons).flatMap(([leaf, list]) => list.filter((b) => b[1] >= 3 && b[2] >= 2 && !b[0].startsWith('sonota') && b[0] !== 'chain').map((b) => ({ leaf, id: b[0], shops: b[1], lift: b[2] }))).sort((a, b) => weight(b) - weight(a)).filter((x, i, a) => a.findIndex((y) => y.leaf === x.leaf) === i);
    const parent = cur.regions.find((r) => r.id === meta.parent_id);
    const rec = { slug, name_ko: meta.name_ko, name_ja: meta.name_ja || meta.name_en, name_en: meta.name_en, level: meta.level, parent: parent?.slug || null, count, standout: stand };
    regionsOut.push(rec);
    await writeFile(path.join(DATA, 'r', `${slug}.json`), JSON.stringify({ ...rec, week: source.week, questions: R.questions, buttons, shops: R.shops.map(({ best, eid, said, ...t }) => ({ ...t, quotes: t.n >= 2 ? t.quotes : t.quotes.slice(0, 1) })) }));
  }
  regionsOut.sort((a, b) => a.slug.localeCompare(b.slug));

  // ── 안내문에 쓰는 사실들 ──
  const facts = {};
  // 1. 답이 말하는 것과 말하지 않는 것 (가게를 말한 대목마다 센다)
  facts.silent = {};
  for (const leaf of LEAVES) {
    const mentions = all.filter((t) => t.leaf === leaf).flatMap((t) => t.said.filter((s) => s.own).map((s) => ({ t, s })));
    const row = { mentions: mentions.length, terms: {} };
    for (const term of [...SPOKEN, ...SILENT]) {
      const hit = mentions.filter(({ s }) => term.re.test(s.own));
      row.terms[term.id] = { n: hit.length, ex: hit.slice(0, 4).map(({ t, s }) => ({ id: t.id, n: t.n, name: t.name, region: t.region, ai: s.ai, text: around(s.own, term.re) })) };
    }
    facts.silent[leaf] = row;
  }
  // 가기 전에 알 것이 적힌 집의 수
  facts.must = Object.fromEntries(LEAVES.map((leaf) => [leaf, Object.fromEntries(MUST.map((m) => [m.id, all.filter((t) => t.leaf === leaf && t.must.includes(m.id)).length]))]));
  // 남성 전용이라고 한 답이 있는 목욕 시설을, AI 가 몇 번 추천했고 그 가운데 몇 번이 그 말을 했나. 식권 띠의 "답 5편 중 3편"을 더한 것과 같다.
  // 한 답이 두 곳을 추천하면 두 번으로 센다. sure 는 두 편 이상이 남성 전용이라고 적은 식권만 센 것
  const men = all.filter((t) => t.leaf === 'places-bathhouses' && t.by?.men), count = (l) => ({ shops: l.length, told: l.reduce((n, t) => n + t.told, 0), said: l.reduce((n, t) => n + t.by.men, 0) });
  facts.hush = { ...count(men), sure: count(men.filter((t) => t.by.men > 1)) };
  // 2. AI 여럿이 함께 댄 집
  facts.agree = {};
  for (const leaf of LEAVES) {
    const mine = all.filter((t) => t.leaf === leaf);
    const dist = {};
    for (const t of mine) dist[t.n] = (dist[t.n] || 0) + 1;
    const top = mine.filter((t) => t.n >= 4).sort((a, b) => b.n - a.n || a.best - b.best).slice(0, 40).map((t) => ({ id: t.id, name: t.name, region: t.region, n: t.n }));
    facts.agree[leaf] = { shops: mine.length, dist, four: mine.filter((t) => t.n >= 4).length, one: mine.filter((t) => t.n === 1).length, top };
  }
  // 3. 동네마다 두드러진 버튼
  facts.standout = regionsOut.filter((r) => r.standout.length).map((r) => ({ region: r.slug, ...r.standout[0], of: r.count[r.standout[0].leaf] })).sort((a, b) => b.shops * Math.log(b.lift) - a.shops * Math.log(a.lift)).slice(0, 60);
  // 4. 전국 버튼별 가게 수
  facts.nation = Object.fromEntries(LEAVES.map((leaf) => [leaf, { shops: leafTotal[leaf] || 0, buttons: BUTTONS.filter((b) => b.leaf === leaf && nation[b.id]).map((b) => [b.id, nation[b.id]]).sort((a, b) => b[1] - a[1]) }]));
  facts.dish = Object.fromEntries(LEAVES.map((leaf) => [leaf, Object.entries(dishAll[leaf]).sort((a, b) => b[1] - a[1])]));
  // 한 고장에 몰린 음식: 식당과 카페 식권 다섯 장 이상에 나온 음식의 절반 이상이 한 현에 있는 것. 도쿄처럼 식권이 원래 많은 곳은 그만큼 더 몰려 있어야(다섯 배) 넣는다
  const spread = {}, prefAll = {}; let foodAll = 0;
  for (const t of all) if (t.leaf !== 'places-bathhouses') { const [, pref] = prefOf(t.region); prefAll[pref] = (prefAll[pref] || 0) + 1; foodAll++; }
  for (const t of all) if (t.leaf !== 'places-bathhouses') for (const [id] of t.dish) { const [, pref] = prefOf(t.region), x = (spread[id] ||= { all: 0, by: {} }); x.all++; (x.by[pref] ||= []).push(t.region); }
  facts.origin = Object.entries(spread).filter(([, x]) => x.all >= 5).map(([id, x]) => { const [pref, at] = Object.entries(x.by).sort((a, b) => b[1].length - a[1].length)[0]; const c = {}; for (const r of at) c[r] = (c[r] || 0) + 1; return { id, all: x.all, pref, n: at.length, regions: Object.entries(c).sort((a, b) => b[1] - a[1]).map((r) => r[0]) }; }).filter((x) => x.n / x.all >= 0.5 && x.n / x.all >= 5 * (prefAll[x.pref] / foodAll)).sort((a, b) => b.n / b.all - a.n / a.all || b.n - a.n);
  facts.originOf = Object.values(spread).filter((x) => x.all >= 5).length;
  // 5. 지난 판에서 이번 판으로
  if (prev.qs.length) {
    // 측정하는 AI 가 판마다 달라지므로 두 번 다 답한 AI 의 답끼리만 견준다. 날짜는 측정을 마친 날(일본 시각)
    const day = (e) => new Date(new Date(e.run?.completed_at || e.qs[0].responses[0].measured_at).getTime() + 9 * 3600e3).toISOString().slice(0, 10);
    facts.again = { from: day(prev), to: day(cur) };
    for (const leaf of LEAVES) {
      let now = 0, kept = 0;
      for (const x of cur.qs) {
        const old = before.get(x.question.slug)?.x; if (leafOf(x.question.slug) !== leaf || !old) continue;
        const both = answered(x).map((r) => r.model_id).filter((id) => answered(old).some((r) => r.model_id === id)), pick = (q) => answered(q).filter((r) => both.includes(r.model_id));
        const had = mentionedIn(pick(old)), shops = new Map(pick(x).flatMap((r) => r.entities.filter((e) => (!e.role || e.role === 'answer') && kindOf(e.name, leaf) !== 'no').map((e) => [e.id, e])));
        for (const e of shops.values()) { now++; if (had(e)) kept++; }
      }
      facts.again[leaf] = { now, kept, fresh: now - kept };
    }
  }
  // 6. 답이 근거로 단 사이트
  facts.cited = {};
  for (const leaf of LEAVES) {
    const hosts = {}; let answers = 0, withCite = 0;
    for (const x of cur.qs) if (leafOf(x.question.slug) === leaf) for (const r of x.responses) if (r.status === 'ok') { answers++; if (r.citations?.length) withCite++; for (const d of new Set((r.citations || []).map((c) => c.domain))) hosts[d] = (hosts[d] || 0) + 1; }
    facts.cited[leaf] = { answers, withCite, top: Object.entries(hosts).sort((a, b) => b[1] - a[1]).slice(0, 10) };
  }
  // 7. 한국 여행자에게 낯익은 이름이 일본어 답에는 몇 편 나오나 (식당 질문의 답 원문에서 센다). at 은 전등판에서 불을 켤 답의 자리
  const dining = cur.qs.filter((x) => leafOf(x.question.slug) === 'places-dining');
  const diningAnswers = dining.flatMap((x) => x.responses.filter((r) => r.status === 'ok').map((r) => ({ q: x.question.slug, text: r.response_text })));
  facts.known = { answers: diningAnswers.length, names: KNOWN.map((k) => { const at = diningAnswers.flatMap((a, i) => (k.re.test(a.text) ? [i] : [])); return { ko: k.ko, ja: k.ja, answers: at.length, at, regions: [...new Set(at.map((i) => regionOf(diningAnswers[i].q)))] }; }) };
  // 8. AI 서비스마다 답한 질문 수와 댄 가게 수
  facts.ai = ais.map((a, i) => { const rs = cur.qs.flatMap((x) => x.responses.filter((r) => aiIndex(r.model_id) === i)); return { ...a, asked: rs.length, answered: rs.filter((r) => r.status === 'ok').length, shops: rs.reduce((s, r) => s + r.entities.length, 0) }; });

  const answers = cur.qs.flatMap((x) => x.responses).filter((r) => r.status === 'ok').length;
  const edition = {
    language: LANG, week: source.week, previous_week: prev.qs.length ? source.previous_week : null,
    run_completed_at: cur.run?.completed_at || null, methodology_version: cur.qs[0].methodology_version,
    fetched_at: source.fetched_at, ais,
    counts: { regions: regionsOut.length, questions: cur.qs.length, answers, shops: all.length, by_leaf: leafTotal, guess: all.filter((t) => t.guess).length },
  };
  await writeFile(path.join(DATA, 'edition.json'), JSON.stringify(edition, null, 1) + '\n');
  await writeFile(path.join(DATA, 'regions.json'), JSON.stringify(regionsOut));
  await writeFile(path.join(DATA, 'facts.json'), JSON.stringify(facts));
  await writeFile(path.join(DATA, 'index.json'), JSON.stringify([...all].sort((a, b) => b.n - a.n).map((t) => [t.id, t.name, t.region, t.tags[0], t.n >= 2 ? 1 : 0, find.get(t)])));
  console.log(`${source.week} 판: 동네 ${regionsOut.length}, 질문 ${cur.qs.length}, 답 ${answers}, 식권 ${all.length} (${LEAVES.map((l) => `${l.split('-')[1]} ${leafTotal[l] || 0}`).join(', ')})`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
export { ticketsOf, loadEdition };
