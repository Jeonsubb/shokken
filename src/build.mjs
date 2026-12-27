// data/ 의 자료로 site/ 에 정적 사이트를 만든다. 열쇠가 필요 없다.
//   SITE_URL=https://이름.github.io BASE=/shokken node src/build.mjs
// 쪽마다 주소, 제목, 설명, 공유 그림이 다르고, 본문은 모두 첫 HTML 에 들어 있다.
import { readFile, writeFile, mkdir, rm, copyFile, cp } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALSO, BUTTON, BUTTONS, PANELS, WHAT, shopNoun, wordsOf } from './dict/buttons.mjs';
import { SPOTS } from './dict/spots.mjs';
import { DISHES } from './dict/dishes.mjs';
import { SILENT, SPOKEN, MUST, sayOf } from './dict/labels.mjs';
import { SCENES, PEOPLE, AVOID } from './dict/phrases.mjs';
import { AREAS, PREF, prefOf } from './dict/pref.mjs';
import { KNOWN } from './dict/known.mjs';
import { SAME, PARTS, tidy, partsOf } from './lib/find.mjs';
import { esc, num, ja, josa, unit, page, machine, ticket, stub, tray, towns, mapSvg, editionText, budgetText, grEntity, GR, kindText, ticketPath, machinePath, SUB, liftText, lamps, monthDay, grCategory, origin, grQuestion, priceText } from './ui/render.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(ROOT, process.env.OUT_DIR || 'site');
const BASE = (process.env.BASE || '').replace(/\/$/, '');
const ORIGIN = (process.env.SITE_URL || 'http://localhost:8000').replace(/\/$/, '');
// 주소 없이 배포하면 대표 주소, 사이트맵, 공유 그림이 모두 localhost 를 가리킨다. 배포하는 곳에서는 멈추고, 내 컴퓨터에서는 알리기만 한다
if (!process.env.SITE_URL && !process.argv.includes('--sample')) {
  if (process.env.CI) { console.error('SITE_URL 이 비어 있어 멈춥니다. 예: SITE_URL=https://이름.github.io BASE=/shokken'); process.exit(1); }
  console.warn('SITE_URL 이 없어 http://localhost:8000 주소로 만듭니다. 이대로 올리지 마세요.');
}
const REPO = process.env.REPO_URL || '';
const HOME = 'jp-fukuoka-hakata', TOUR = [HOME, 'jp-osaka-namba', 'jp-tokyo-shinjuku', 'jp-kyoto-kyoto-station', 'jp-hokkaido-sapporo', 'jp-okinawa-naha'];
const readJson = (f, d = null) => readFile(path.join(ROOT, f), 'utf8').then(JSON.parse).catch(() => d);
const pct = (a, b, d = 0) => (b ? ((a / b) * 100).toFixed(d).replace(/\.0$/, '') : '0');
// 표 안의 비율. 있기는 있는데 0%로 적히면 없는 것처럼 보인다
const share = (a, b) => (a && (a / b) * 100 < 0.05 ? '0.1% 미만' : `${pct(a, b, 1)}%`);

// 전체 자료(data/ja)는 저장소에 없다. 없으면 동네 세 곳만 든 견본으로 만든다
const FROM = !process.argv.includes('--sample') && await readJson('data/ja/edition.json') ? 'data/ja' : 'data/sample/ja';
const ed = await readJson(`${FROM}/edition.json`);
if (!ed) throw new Error(`${FROM}/edition.json 이 없습니다. node src/digest.mjs 를 먼저 돌리세요.`);
const regions = await readJson(`${FROM}/regions.json`);
const facts = await readJson(`${FROM}/facts.json`);
const geo = await readJson('data/geo/regions.json', {}), spotGeo = await readJson('data/geo/spots.json', {});
/** 두 점 사이의 직선거리(km) */
const kmOf = (a, b) => { const r = Math.PI / 180, s = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(s)); };
// 따로 묻지 않는 이름난 곳마다 가까운 동네. 둘째는 첫째와 거리가 비슷할 때만, 80km 가 넘으면 이어 주지 않는다
const nearSpots = SPOTS.filter(([ko]) => spotGeo[ko]).map(([ko, ja, , ...also]) => {
  const by = regions.map((r, i) => (geo[r.slug] ? [i, kmOf(spotGeo[ko], geo[r.slug])] : null)).filter(Boolean).sort((a, b) => a[1] - b[1]);
  return [ko, [ko, ja, ...also], by.slice(0, 2).filter(([, d], n) => d <= 80 && (!n || d <= by[0][1] * 1.6 + 0.5)).map(([i, d]) => [i, d < 10 ? Number(d.toFixed(1)) : Math.round(d)])];
}).filter((x) => x[2].length);
const coast = await readJson('data/geo/coast.json', { rings: [] });
const fx = await readJson('data/fx.json', { rate: 9, date: '' });
const holidays = await readJson('data/holidays.json', { days: {}, ko: {} });
const status = await readJson('data/status.json', { ok: true });
const minify = (css) => { const at = css.indexOf('*/') + 2; return css.slice(0, at) + css.slice(at).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '').replace(/\s*([{};,>])\s*/g, '$1').replace(/:\s+/g, ':'); };
const css = minify(await readFile(path.join(ROOT, 'src/ui/style.css'), 'utf8'));
const v = `${ed.week.replace(/-/g, '')}-${Date.now().toString(36).slice(-5)}`;
const byslug = new Map(regions.map((r) => [r.slug, r]));
const edText = editionText(ed), weekText = `${monthDay(ed.week)} 주 측정`;
const c = {
  base: BASE, ed, edText, weekText, fx, status, v, geo, coast, staleText: `GenRank.com에서 새 자료를 받지 못해 ${edText} 자료를 그대로 보여 드려요.`, lastDay: facts.again ? monthDay(facts.again.from) : '',
  region: (slug) => byslug.get(slug), children: (slug) => regions.filter((r) => r.parent === slug),
  nation: Object.fromEntries(PANELS.map((p) => [p.leaf, Object.fromEntries([...facts.nation[p.leaf].buttons, ...facts.dish[p.leaf]])])),
};
const url = (p) => `${ORIGIN}${BASE}${p}`;
const og = (p) => `${ORIGIN}${BASE}/og/${p}.png`;
const ogJobs = [], pages = [];
async function put(rel, html, prio = 0.5) {
  const f = path.join(OUT, rel, 'index.html');
  await mkdir(path.dirname(f), { recursive: true });
  await writeFile(f, html);
  if (prio) pages.push({ loc: rel ? `/${rel}/` : '/', prio });
}
const nameOf = (slug) => byslug.get(slug).name_ko;
const aiName = (i) => ed.ais[i].name;
const tname = (t) => (t.read ? esc(t.read) : ja(t.name));
const D = facts.silent['places-dining'], A = facts.agree['places-dining'], AG = facts.again;
/** 두 번 물은 사이의 날수와, 그동안 새로 나온 집의 비율 */
const gap = AG ? Math.round((Date.parse(AG.to) - Date.parse(AG.from)) / 864e5) : 0, freshOf = (leaf) => pct(AG[leaf].fresh, AG[leaf].now);
const K = facts.known, ichiran = K.names.find((k) => k.ja === '一蘭');
// 남성 전용이라고 한 답이 있는 목욕 시설을 AI 가 H.told 번 추천했는데, 그 가운데 mute 번은 그 말이 없다
const H = facts.hush, mute = H.told - H.said;
const muteFact = mute ? `남성 전용이라고 적힌 ${WHAT['places-bathhouses']}을 AI가 ${H.told}번 추천했는데, 그중 ${mute}번은 남성 전용이라는 말이 없었어요.` : '';
const src = `출처: <a href="${GR}" rel="noopener">GenRank.com</a> 일본 지수, ${esc(edText)}`;
/** 자료를 보여 주는 묶음마다 다는 출처. 그 질문들이 모여 있는 GenRank.com 일본 지수의 종류별 쪽으로 간다 */
const from = (...leaves) => `<p class="from">출처: GenRank.com 일본 ${leaves.map((l) => `<a href="${grCategory(l)}" rel="noopener">${WHAT[l]}</a>`).join(', ')} 질문, ${weekText}</p>`;
const LEAVES = PANELS.map((p) => p.leaf), DINING = 'places-dining', BATH = 'places-bathhouses';
const N = facts.nation, inJapan = (leaf, id) => c.nation[leaf][id] || 0;
/** 찾아온 쪽이 어디 아래에 있는지 검색엔진에 알리는 구조화 자료 */
const trail = (...steps) => ({ '@type': 'BreadcrumbList', itemListElement: steps.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: url(p) })) });
const ask = (leaf, slug) => origin(grQuestion(`${leaf}--${slug}`), `${nameOf(slug)} ${WHAT[leaf]} 답`);
const seen = (t) => origin(grEntity(t.slug), t.read || t.name);

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

const full = new Map(), shopsAll = [];
for (const r of regions) { const R = await readJson(`${FROM}/r/${r.slug}.json`); full.set(r.slug, R); shopsAll.push(...R.shops); }
// 음식 이름마다 답에 그 이름이 나온 집
const dishShops = new Map(DISHES.map((d) => [d.id, []]));
for (const t of shopsAll) for (const [id] of t.dish || []) dishShops.get(id).push(t);
const dishes = DISHES.map((d) => ({ d, list: dishShops.get(d.id) })).filter((x) => x.list.length), foods = dishes.filter((x) => x.d.leaf !== BATH);
c.dishes = foods.length;
{ const has = new Set(dishes.map((x) => x.d.id)); c.hasDish = (id) => has.has(id); } // 지난 측정의 답에만 나온 음식은 쪽이 없다

// ── 지도: 동네마다 유난히 자주 나온 음식 ──
const standOf = (r) => r.standout.find((s) => s.leaf === 'places-dining') || null;
const LABELS_ON_MAP = [['jp-hokkaido-sapporo', -22, -14, 'end'], ['jp-iwate-morioka', 26, 2], ['jp-miyagi-sendai', 24, 6], ['jp-tochigi-utsunomiya', 34, 4], ['jp-nagano', -34, -34, 'end'], ['jp-fukui', -26, -26, 'end'], ['jp-shizuoka-hamamatsu', 16, 36], ['jp-hyogo-kobe', 8, 54], ['jp-hiroshima', -10, -40, 'middle'], ['jp-kagawa-takamatsu', -4, 74], ['jp-fukuoka-hakata', 5, -20, 'middle'], ['jp-nagasaki', -4, 58], ['jp-okinawa-naha', 18, -30, 'middle']];
const standMap = (id) => mapSvg(c,
  regions.map((r) => { const s = standOf(r); return { slug: r.slug, r: s ? 4 : 2.6, paper: s ? BUTTON[s.id].paper : 'none', title: s ? `${r.name_ko}, ${BUTTON[s.id].ko} ${s.shops}집` : r.name_ko }; }),
  LABELS_ON_MAP.map(([slug, dx, dy, anchor]) => { const r = byslug.get(slug), s = r && standOf(r); return s ? { slug, dx, dy, anchor, town: r.name_ko, text: BUTTON[s.id].ko } : null; }).filter(Boolean),
  { id, title: '동네마다 일본어 답에 유난히 자주 나온 음식' });
const mapKey = `<p class="map-key">${[['men', '면'], ['niku', '고기'], ['umi', '해산물'], ['meshi', '밥과 반찬'], ['yo', '양식'], ['sake', '술집']].map(([p, t]) => `<span><i class="paper-${p}"></i>${t}</span>`).join('')}</p>`;

// ── 문 앞에서 돌아서게 되는 집: 답에 그런 말이 적힌 식권 ──
const doorOf = (id, leaf = null) => shopsAll.filter((t) => t.must.includes(id) && (!leaf || t.leaf === leaf)).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'ja'));
const mustAll = (id) => LEAVES.reduce((n, leaf) => n + (facts.must[leaf][id] || 0), 0);
/** 보기로 보여 줄 식권 한 장. 그 말이 든 문장을 따올 수 있고 여러 AI 가 추천한 집을 고른다 */
const stubOf = (id, leaf) => { const re = MUST.find((m) => m.id === id).re; const t = doorOf(id, leaf).find((x) => x.must.length === 1 && x.quotes.some((q) => re.test(q.ja))); return t ? stub(t, c, re) : ''; };

// ── 첫 화면 ──
{
  const R = full.get(HOME);
  // 누구나 아는 짝이 자료에서도 나오는지 보여 준다. 새 판에서 달라지면 말도 달라진다
  const pairs = ['jp-miyagi-sendai', 'jp-ehime-matsuyama', 'jp-kumamoto', 'jp-kochi', 'jp-fukuoka-hakata', 'jp-hokkaido-sapporo', 'jp-okinawa-naha'].map((s) => byslug.get(s)).filter((r) => r && standOf(r)).slice(0, 4).map((r) => `${r.name_ko}${josa(r.name_ko, '은', '는')} ${BUTTON[standOf(r).id].ko}`), lastPair = pairs.at(-1) || '';
  const title = '식권 자판기: 일본어로 물어 찾은 일본 맛집';
  const desc = `일본 여행 중 오늘 먹을 집을 뽑는 자판기예요. 일본 동네 ${ed.counts.regions}곳에서 일본어로 물었을 때 AI가 추천한 식당, 카페, 사우나를 음식 버튼으로 고르고, 가게 앞에서는 점원에게 보여줄 일본어를 띄워요. 출처 GenRank.com`;
  const jsonld = { '@context': 'https://schema.org', '@type': 'WebApplication', name: '식권 자판기', url: url('/'), applicationCategory: 'TravelApplication', inLanguage: 'ko', description: desc, isAccessibleForFree: true, operatingSystem: 'Any', isBasedOn: grCategory(DINING) };
  const body = `<section class="hero"><h1>일본어로 물어 찾은 <span class="nb">일본 맛집</span></h1><div><p>숙소를 나서며 오늘 먹을 집을 뽑는 자판기예요. 버튼을 누르면 AI가 일본어로 추천한 집이 식권으로 나와요.</p><p class="hero-src">출처: <a href="${grCategory(DINING)}" rel="noopener">GenRank.com</a>, ${weekText}</p></div></section>
${towns(HOME, DINING, c)}
${machine(R, DINING, c, { home: true })}
<section class="sec" id="door"><h2>모르고 가면 문 앞에서 돌아서는 집</h2><p>${muteFact || `남성 전용, 예약 필수 같은 말은 긴 답 속에 한 줄씩 묻혀 있어요.`} AI 한 곳에만 물으면 모르고 갈 수 있어서, 여러 답을 모아 식권 맨 위에 찍었어요.</p>
<ul class="stubs">${stubOf('men', BATH)}${stubOf('booking', DINING)}${stubOf('cash', 'places-cafes')}</ul><p>옆에 적은 일본어는 답에 나온 낱말이라 가게 문의 안내문과 맞춰 볼 수 있어요. <a class="nb" href="${BASE}/facts/#door">그렇게 적힌 집 모두 보기</a></p>${from(...LEAVES)}</section>
<section class="sec talk"><div><h2>말이 안 통해도 괜찮아요</h2><p>식권에서 ‘점원에게 보여주기’를 누르면 일본어가 화면 가득 떠요. 휴대폰을 앞으로 기울이면 글자가 점원 쪽으로 돌아서고, 소리로 읽어 주기도 해요.</p><p>새우나 메밀처럼 못 먹는 음식은 한 번만 골라 두면 다음 가게에서도 그대로 나와요.</p><p><button class="btn btn-red" type="button" data-show>지금 열어 보기</button></p></div>
<div class="phones" aria-hidden="true"><div class="phone"><p class="ph-ja" lang="ja">えびが<br>食べられません。<br>この料理に<br>入っていますか？</p><p class="ph-ko">새우를 못 먹어요. 이 음식에 들어 있나요?</p></div><div class="phone is-tilt"><p class="ph-ja" lang="ja">えびが<br>食べられません。<br>この料理に<br>入っていますか？</p></div></div></section>
<section class="sec"><h2>동네마다 대표 버튼이 달라요</h2><div class="two two-map"><div><p>일본어 답에 유난히 자주 나온 음식을 동네마다 하나씩 골라 찍었어요. ${pairs.length > 1 ? `답을 세기만 했는데 ${esc(pairs.join(', '))}${josa(lastPair, '이', '가')} 나와요.` : ''} 지도의 점을 누르면 그 동네 자판기로 가요.</p><ul class="rows">${facts.standout.filter((x) => x.leaf === DINING).slice(0, 6).map((x) => `<li><a href="${BASE}${machinePath(x.region, DINING)}#${x.id}"><b>${esc(BUTTON[x.id].ko)}</b><span>${esc(nameOf(x.region))}, ${liftText(x.shops, x.lift, inJapan(DINING, x.id))}</span></a>${ask(DINING, x.region)}</li>`).join('')}</ul>${from(DINING)}<p><a href="${BASE}/d/">음식 이름으로 찾기</a></p></div><div>${standMap('map-home')}${mapKey}</div></div></section>
${AG ? `<section class="sec"><h2>떠나기 전에 한 번 더 뽑아 보세요</h2><p>GenRank.com이 같은 AI에 같은 질문을 ${gap}일 뒤에 다시 물었더니 추천한 식당의 ${freshOf(DINING)}%가 새 집이었어요. 일본 자료는 한 달에 한 번 새로 나와요.</p><p>마음에 드는 식권은 담아 두세요. 새 자료에도 그 집이 있는지, 가려는 날이 일본 공휴일인지 알려 드려요.</p><p><a class="btn" href="${BASE}/wallet/">내 식권 열기</a></p>${from(DINING)}</section>` : ''}`;
  await put('', page({ title, desc, url: url('/'), image: og('home'), c, jsonld }, body), 1);
  ogJobs.push({ out: 'home', kind: 'home', title: '일본어로 물어 찾은\n일본 맛집', sub: `일본 동네 ${ed.counts.regions}곳의 식당, 카페, 사우나`, keys: ['mizutaki', 'ramen', 'sushi', 'gyutan', 'unagi', 'curry', 'udon', 'izakaya'].map((id) => [BUTTON[id].ko, BUTTON[id].ja, BUTTON[id].paper]) });
}

// ── 동네 자판기: GenRank.com 의 질문 하나가 쪽 하나 ──
const NOUN = { 'places-dining': '맛집', 'places-cafes': '카페', 'places-bathhouses': WHAT[BATH] };
const ogOf = (slug, leaf) => `r/${slug}${leaf === DINING ? '' : `-${SUB[leaf].slice(0, -1)}`}`;
for (const r of regions) for (const leaf of LEAVES.filter((l) => r.count[l])) {
  const R = full.get(r.slug), [, prefKo] = prefOf(r.slug), st = R.standout.find((x) => x.leaf === leaf), n = R.count[leaf], Q = R.questions[leaf], here = machinePath(r.slug, leaf);
  const title = `${r.name_ko} ${NOUN[leaf]}, 일본어로 물으면 나오는 ${n}곳 | 식권 자판기`;
  const mine = R.shops.filter((t) => t.leaf === leaf), count = (f) => mine.filter(f).length, told = [['값', count((t) => t.budget || t.meals)], ['가는 길', count((t) => t.access)], ['여는 때', count((t) => t.hours || t.differ)]].filter(([, k]) => k).map(([w, k], i) => `${w}${josa(w, '은', '는')} ${k}곳${i ? '' : '에'}`).join(', ').replace(/곳$/, '곳에 적혀 있어요');
  const desc = `${prefKo} ${r.name_ko}에서 일본어로 「${Q.text}」라고 물었을 때 AI가 추천한 ${WHAT[leaf]} ${n}곳.${st ? ` ${BUTTON[st.id].ko}${josa(BUTTON[st.id].ko, '이', '가')} 유난히 자주 나와요.` : ''}${told ? ` ${told}.` : ''} 출처 GenRank.com, ${edText}`;
  const others = regions.filter((x) => x.slug !== r.slug && x.count[leaf] && geo[x.slug] && geo[r.slug]).map((x) => ({ x, d: Math.hypot((geo[x.slug].lon - geo[r.slug].lon) * 0.8, geo[x.slug].lat - geo[r.slug].lat) })).sort((a, b) => a.d - b.d).slice(0, 8);
  const body = `${towns(r.slug, leaf, c)}
${machine(R, leaf, c)}
<section class="sec"><h2>${esc(r.name_ko)}에서 가까운 ${WHAT[leaf]} 자판기</h2><ul class="rows rows-2">${others.map(({ x }) => { const s = x.standout.find((y) => y.leaf === leaf); return `<li><a href="${BASE}${machinePath(x.slug, leaf)}"><b>${esc(x.name_ko)}</b> ${ja(x.name_ja)}<span>${s ? `${esc(BUTTON[s.id].ko)}${josa(BUTTON[s.id].ko, '이', '가')} 자주 나와요` : `식권 ${x.count[leaf]}장`}</span></a>${ask(leaf, x.slug)}</li>`; }).join('')}</ul>${from(leaf)}</section>`;
  const jsonld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'CollectionPage', name: title, description: desc, url: url(here), inLanguage: 'ko', isBasedOn: grQuestion(Q.slug), dateModified: (ed.run_completed_at || ed.week).slice(0, 10), about: { '@type': 'Place', name: r.name_ja, alternateName: r.name_ko },
      mainEntity: { '@type': 'ItemList', itemListOrder: 'https://schema.org/ItemListUnordered', numberOfItems: n, itemListElement: R.shops.filter((t) => t.leaf === leaf && t.n >= 2).slice(0, 20).map((t) => ({ '@type': 'ListItem', name: t.name, url: url(ticketPath(t)) })) } },
    trail(['식권 자판기', '/'], ['동네', '/regions/'], [`${r.name_ko} ${NOUN[leaf]}`, here])] };
  await put(here.slice(1, -1), page({ title, desc, url: url(here), image: og(ogOf(r.slug, leaf)), c, jsonld }, body), 0.8);
  const top = (R.buttons[leaf] || []).filter((b) => BUTTON[b[0]].re).sort((a, b) => (b[0] === st?.id) - (a[0] === st?.id)).slice(0, 8);
  ogJobs.push({ out: ogOf(r.slug, leaf), kind: 'region', title: r.name_ko, ja: r.name_ja, sub: `일본어로 물으면 나오는 ${WHAT[leaf]}`, foot: `${n}곳, 음식 버튼으로 고르기`.replace('음식 버튼', leaf === DINING ? '음식 버튼' : '버튼'), keys: top.map((b) => [BUTTON[b[0]].ko, BUTTON[b[0]].ja, BUTTON[b[0]].paper]) });
}

// ── 가게 한 곳: AI 두 곳 이상이 추천한 집만 쪽을 만든다 ──
const shopPages = shopsAll.filter((t) => t.n >= 2), named = new Set();
for (const t of shopPages) {
  const r = byslug.get(t.region), kind = kindText(t)[0], what = shopNoun(kind);
  // 한글로 읽으면 같아지는 이름이 있어, 겹치면 일본어 이름을, 그래도 겹치면 쪽 이름을 붙인다
  const tail = [`, ${r.name_ko} ${what}`, ` ${t.name}, ${r.name_ko} ${what}`, ` ${t.name}, ${r.name_ko} ${what} (${WHAT[t.leaf]})`].find((x) => !named.has((t.read || t.name) + x)) || `, ${r.name_ko} ${what} (${t.id})`;
  named.add((t.read || t.name) + tail);
  const title = `${t.read || t.name}${tail} | 식권 자판기`;
  const price = priceText(t, fx.rate);
  const must = MUST.filter((m) => t.must.includes(m.id)).map((m) => `${sayOf(m.id, t.word?.[m.id])}.`).join(' ');
  const bits = [price ? `값 ${price}` : '', t.access?.ko ? `${t.access.ko}${t.access.min != null ? `에서 걸어서 ${t.access.min}분` : ' 근처'}` : '', t.hours ? `여는 때 ${t.hours}` : ''].filter(Boolean).join(', ');
  const desc = `${r.name_ko}에서 일본어로 물었을 때 AI ${t.n}곳이 추천한 ${what} ${t.name}.${must ? ` ${must}` : ''}${bits ? ` ${bits}.` : ''} 추천한 AI: ${t.ai.map(aiName).join(', ')}. 출처 GenRank.com, ${edText}`;
  const same = full.get(t.region).shops.filter((x) => x.leaf === t.leaf && x.id !== t.id && x.tags.includes(t.tags[0])).slice(0, 6);
  const back = `${BASE}${machinePath(r.slug, t.leaf)}#${kind.id}`;
  const body = `<p class="crumbs"><a href="${BASE}${machinePath(r.slug, t.leaf)}">${esc(r.name_ko)} ${WHAT[t.leaf]}</a> <a href="${back}">${esc(kind.ko)}</a></p>
<div class="one">${tray(ticket(t, c, { all: true, heading: 'h1' }), { single: true })}
<div><h2>${esc(r.name_ko)}의 ${esc(kind.ko)} 식권${same.length ? ' 더 보기' : '은 이 한 장뿐이에요'}</h2>${same.length ? `<ul class="rows">${same.map((x) => `<li><a href="${BASE}${ticketPath(x)}"><b>${tname(x)}</b><span>AI ${x.n}곳</span></a>${seen(x)}</li>`).join('')}</ul>${from(t.leaf)}` : ''}<p><a class="btn" href="${back}">${esc(r.name_ko)} 자판기로</a></p></div></div>`;
  const jsonld = { '@context': 'https://schema.org', '@graph': [trail(['식권 자판기', '/'], [`${r.name_ko} ${NOUN[t.leaf]}`, machinePath(r.slug, t.leaf)], [t.read || t.name, `/shop/${t.id}/`]), { '@type': 'WebPage', name: title, description: desc, url: url(`/shop/${t.id}/`), isBasedOn: grEntity(t.slug), about: { '@type': t.leaf === 'places-dining' ? 'Restaurant' : t.leaf === 'places-cafes' ? 'CafeOrCoffeeShop' : 'LocalBusiness', name: t.name, address: { '@type': 'PostalAddress', addressCountry: 'JP', addressRegion: prefOf(t.region)[0] } } }] };
  await put(`shop/${t.id}`, page({ title, desc, url: url(`/shop/${t.id}/`), image: og(`shop/${t.id}`), c, type: 'article', jsonld }, body), 0.4);
  ogJobs.push({ out: `shop/${t.id}`, kind: 'shop', title: t.read || t.name, ja: t.read ? t.name : '', sub: `${r.name_ko} ${kind.ko}`, foot: `일본어로 물었을 때 AI ${t.n}곳이 추천`, paper: kind.paper });
}

// ── 음식 버튼: 그 음식이 자주 나온 동네 ──
for (const b of BUTTONS) {
  if (!b.re) continue;
  const u = unit(b.leaf);
  const rows = regions.map((r) => { const hit = full.get(r.slug).buttons[b.leaf]?.find((x) => x[0] === b.id); return hit ? { r, n: hit[1], lift: hit[2], of: r.count[b.leaf] } : null; }).filter(Boolean).sort((x, y) => y.n - x.n || y.lift - x.lift);
  const total = c.nation[b.leaf][b.id] || 0;
  const best = shopsAll.filter((t) => t.leaf === b.leaf && t.tags[0] === b.id && t.n >= 2).sort((x, y) => y.n - x.n).slice(0, 24);
  const noun = b.leaf === 'places-dining' ? `${b.ko} 맛집` : shopNoun(b);
  const title = `${rows.length ? `${noun}${josa(noun, '이', '가')} 많은 일본 동네 ${Math.min(rows.length, 30)}곳` : `${b.ko} ${b.ja}`} | 식권 자판기`;
  const desc = `${b.ko}(${b.ja}, ${b.gloss}). 일본어로 물었을 때 AI가 ${b.ko}${josa(b.ko, '을', '를')} 가장 많이 추천한 동네는 ${rows.slice(0, 3).map((x) => `${x.r.name_ko} ${x.n}${u}`).join(', ')}이에요. 출처 GenRank.com, ${edText}`;
  const link = (r) => `${machinePath(r.slug, b.leaf)}#${b.id}`;
  const map = mapSvg(c, rows.map((x) => ({ slug: x.r.slug, r: 2.4 + Math.sqrt(x.n) * 1.7, paper: b.paper, href: link(x.r), title: `${x.r.name_ko} ${x.n}${u}` })), [], { id: `map-${b.id}`, title: `${b.ko} 추천이 많은 동네` });
  const body = `<p class="crumbs"><a href="${BASE}/">자판기</a> <a href="${BASE}/regions/">동네</a></p>
<section class="sec sec-first"><h1 class="kind"><i class="paper-${b.paper}"></i>${esc(b.ko)}${rows.length ? `${josa(b.ko, '이', '가')} 나오는 동네` : `${josa(b.ko, '은', '는')} 이번 답에 없어요`} <small lang="ja">${esc(b.ja)}</small></h1>
<p>${esc(b.gloss)}. 일본어로 물었을 때 AI가 추천한 ${WHAT[b.leaf]} 식권 ${num(facts.nation[b.leaf].shops)}장 가운데 ${num(total)}장이 이 버튼에 들어 있어요. 누르면 그 동네 자판기에서 뽑을 수 있어요.</p>
${rows.length ? `<div class="two two-map"><ul class="rows rows-t">${rows.slice(0, 30).map((x) => `<li><a href="${BASE}${link(x.r)}"><b>${esc(x.r.name_ko)}</b> ${ja(x.r.name_ja)}<span>${x.n}${u}${x.lift >= 2 && x.n >= 3 ? `, ${liftText(x.n, x.lift, total)}` : ''}</span></a>${ask(b.leaf, x.r.slug)}</li>`).join('')}</ul>${map}</div>${from(b.leaf)}` : ''}</section>
${best.length ? `<section class="sec"><h2>여러 AI가 함께 추천한 ${esc(b.ko)} ${u}</h2><ul class="rows rows-2">${best.map((t) => `<li><a href="${BASE}/shop/${t.id}/"><b>${tname(t)}</b><span>${esc(nameOf(t.region))}, AI ${t.n}곳</span></a>${seen(t)}</li>`).join('')}</ul>${from(b.leaf)}</section>` : ''}
<p class="fine sec">가게 이름이나 그 집을 소개한 문장에 ${ja(wordsOf(b).join('、'))} 같은 말이 있으면 이 버튼에 넣었어요. 맛이나 품질의 순위가 아니에요.</p>`;
  await put(`d/${b.id}`, page({ title, desc, url: url(`/d/${b.id}/`), image: og(`d/${b.id}`), c }, body), 0.6);
  ogJobs.push({ out: `d/${b.id}`, kind: 'dish', title: b.ko, ja: b.ja, sub: '일본어 답에 나온 동네', foot: rows.slice(0, 3).map((x) => `${x.r.name_ko} ${x.n}${u}`).join('  '), paper: b.paper });
}

// ── 음식 이름 하나: 답에 그 음식이 나온 집 ──
const dishNoun = (x) => (x.d.leaf === BATH ? '사우나·목욕탕' : x.list.filter((t) => t.leaf !== DINING).length > x.list.length / 2 ? '카페' : '맛집');
/** 그 음식을 동네 자판기의 버튼으로 둔 곳이면 버튼까지, 아니면 자판기까지 */
const dishAt = (slug, leaf, id) => `${machinePath(slug, leaf)}${full.get(slug).buttons[leaf]?.some((b) => b[0] === id) ? `#${id}` : ''}`;
for (const x of dishes) {
  const { d, list } = x, u = unit(d.leaf), n = list.length, by = {};
  for (const t of list) (by[t.region] ||= []).push(t);
  const groups = Object.entries(by).map(([slug, ts]) => ({ r: byslug.get(slug), ts: ts.sort((a, b) => b.n - a.n) })).sort((a, b) => b.ts.length - a.ts.length || a.r.name_ko.localeCompare(b.r.name_ko, 'ko'));
  const home = facts.origin.find((o) => o.id === d.id && !ed.sample), noun = dishNoun(x), leafOf = (ts) => (ts.filter((t) => t.leaf !== ts[0].leaf).length ? DINING : ts[0].leaf);
  const title = `일본 ${d.ko} ${noun} ${n}곳${groups.length > 1 ? `: ${groups.slice(0, 3).map((g) => g.r.name_ko).join(', ')}` : `, ${groups[0].r.name_ko}`} | 식권 자판기`;
  const where = home ? `${home.all}${u} 가운데 ${home.n === home.all ? '모두' : `${home.n}${u}${josa(u, '이', '가')}`} ${home.pref}에 있어요.` : groups[0].ts.length >= 3 ? `${groups[0].r.name_ko}에서 ${groups[0].ts.length}${u}으로 가장 많이 나왔어요.`.replace('집으로', '집으로') : '';
  const desc = `${d.ko}(${d.ja}, ${d.gloss}). 일본어로 물은 AI의 답에 ${d.ko}${josa(d.ko, '이', '가')} 나온 ${noun === '맛집' ? '집' : noun} ${n}곳이에요. ${where} 출처 GenRank.com, ${edText}`;
  const row = (t, town) => { const price = priceText(t, fx.rate); return `<li><a href="${BASE}${ticketPath(t)}"><b>${tname(t)}</b>${t.read ? ` ${ja(t.name)}` : ''}<span>${town ? `${esc(nameOf(t.region))}, ` : ''}AI ${t.n}곳${price ? `, ${price}` : ''}</span></a>${seen(t)}</li>`; };
  const map = mapSvg(c, groups.map((g) => ({ slug: g.r.slug, r: 2.8 + Math.sqrt(g.ts.length) * 1.7, paper: d.paper, href: dishAt(g.r.slug, leafOf(g.ts), d.id), title: `${g.r.name_ko} ${g.ts.length}${u}` })), [], { id: `map-${d.id}`, title: `${d.ko}${josa(d.ko, '이', '가')} 답에 나온 동네` });
  const near = dishes.filter((o) => o.d.paper === d.paper && o.d.leaf === d.leaf && o !== x).sort((a, b) => b.list.length - a.list.length).slice(0, 10);
  const long = n > 80, leaves = LEAVES.filter((l) => list.some((t) => t.leaf === l));
  const body = `<p class="crumbs"><a href="${BASE}/">자판기</a> <a href="${BASE}/d/">음식 이름</a></p>
<section class="sec sec-first"><h1 class="kind"><i class="paper-${d.paper}"></i>${esc(d.ko)}, 답에 나온 집 ${num(n)}곳 <small lang="ja">${esc(d.ja)}</small></h1>
<p>${esc(d.gloss)}. AI가 일본어로 그 집을 소개한 글에 ${ja(d.ja)} 같은 말이 나온 집이에요.${where ? ` ${where}` : ''}</p>
<div class="two two-map">${long ? `<ul class="rows rows-t">${groups.slice(0, 30).map((g) => `<li><a href="${BASE}${dishAt(g.r.slug, leafOf(g.ts), d.id)}"><b>${esc(g.r.name_ko)}</b> ${ja(g.r.name_ja)}<span>${g.ts.length}${u}</span></a>${ask(leafOf(g.ts), g.r.slug)}</li>`).join('')}</ul>`
    : `<div>${groups.map((g) => `<h2 class="at" id="${g.r.slug}"><a href="${BASE}${dishAt(g.r.slug, leafOf(g.ts), d.id)}">${esc(g.r.name_ko)}</a> <small>${g.ts.length}${u}</small></h2><ul class="rows rows-t">${g.ts.map((t) => row(t)).join('')}</ul>`).join('')}</div>`}<div class="map-side">${map}</div></div>${from(...leaves)}</section>
${long ? `<section class="sec"><h2>여러 AI가 함께 추천한 집</h2><ul class="rows rows-t rows-2">${[...list].sort((a, b) => b.n - a.n).slice(0, 30).map((t) => row(t, true)).join('')}</ul>${from(...leaves)}</section>` : ''}
<section class="sec"><h2>비슷한 것</h2><p class="hit-chips">${near.map((o) => `<a class="chip" href="${BASE}/d/${o.d.id}/">${esc(o.d.ko)} ${o.list.length}</a>`).join('')}<a class="chip" href="${BASE}/d/">모두 보기</a></p>
<p class="fine">답의 글에 있는 말로 골랐어요. 가게의 차림표를 본 것이 아니라서 지금은 팔지 않을 수도 있어요. 맛의 순위가 아니에요.</p></section>`;
  await put(`d/${d.id}`, page({ title, desc, url: url(`/d/${d.id}/`), image: og(`d/${d.id}`), c }, body), n < 3 ? 0 : 0.5); // 세 집이 안 되는 음식 쪽은 내용이 적어 사이트맵에서만 뺀다
  ogJobs.push({ out: `d/${d.id}`, kind: 'dish', title: d.ko, ja: d.ja, sub: `답에 나온 집 ${num(n)}곳`, foot: groups.slice(0, 3).map((g) => `${g.r.name_ko} ${g.ts.length}${u}`).join('  '), paper: d.paper });
}
/** 한 고장에 몰린 음식의 표. 음식, 답에 나온 식권 수, 그 가운데 그 고장의 식권 수 */
const origins = facts.origin.filter((o) => dishShops.get(o.id).length);
const originRow = (o) => `<li><a href="${BASE}/d/${o.id}/"><b>${esc(BUTTON[o.id].ko)}</b> ${ja(BUTTON[o.id].ja)}<span>${o.all}장 ${o.n === o.all ? '모두' : `중 ${o.n}장`} ${esc(o.pref)}</span></a></li>`, originRows = (max) => origins.slice(0, max).map(originRow).join('');

// ── 음식 이름 목록 ──
{
  // 종이색은 식당, 카페, 목욕에서 저마다 다른 뜻으로 쓰므로 먼저 셋으로 나누고, 식당만 종이색으로 다시 나눈다
  const kinds = [['면', 'men'], ['해산물', 'umi'], ['고기', 'niku'], ['밥과 반찬', 'meshi'], ['양식', 'yo'], ['술집과 식당가', 'sake'], ['카페', 'cha'], ['목욕', 'yu']];
  const kindOf = (b) => (b.leaf === BATH ? 'yu' : b.leaf !== DINING ? 'cha' : b.paper === 'yu' ? 'sake' : b.paper);
  const chip = (id, ko, n, paper) => `<a class="chip paper-${paper}" href="${BASE}/d/${id}/"><b>${esc(ko)}</b> ${num(n)}</a>`, name = (id, ko, n) => `<a href="${BASE}/d/${id}/">${esc(ko)}</a>&nbsp;${num(n)}`;
  const total = (b) => inJapan(b.leaf, b.id), groups = kinds.map(([ko, paper]) => [ko, paper, BUTTONS.filter((b) => b.re && kindOf(b) === paper && total(b)).sort((a, b) => total(b) - total(a)), dishes.filter((x) => kindOf(x.d) === paper).sort((a, b) => b.list.length - a.list.length)]).filter((g) => g[2].length + g[3].length);
  const title = `일본 음식 이름 ${foods.length}가지로 맛집 찾기 | 식권 자판기`;
  const desc = `도미밥, 규카츠, 명란, 수프 카레처럼 먹고 싶은 음식 이름으로 찾아요. 일본어로 물은 AI의 답에 그 음식이 나온 식당, 카페, 사우나를 모았어요. 출처 GenRank.com, ${edText}`;
  const body = `<section class="sec sec-first"><h1>무엇을 드시고 싶으세요?</h1><p>색칠한 것은 자판기 버튼이고, 그 아래는 더 잘게 나눈 음식 이름 ${foods.length}가지와 목욕 시설 이름 ${dishes.length - foods.length}가지예요. 숫자는 AI가 일본어로 소개한 글에 그 말이 나온 식권의 수예요. ${weekText}.</p></section>
${origins.length ? `<section class="sec"><h2>한 고장에 몰린 음식</h2><p>묻는 말에는 음식 이름이 없어요. 그런데도 답에 나온 음식은 제 고장을 찾아가 있었어요.</p><ul class="rows rows-t rows-2">${originRows(16)}</ul>${from(DINING, 'places-cafes')}</section>` : ''}
${groups.map(([ko, paper, bs, ds]) => `<section class="sec"><h2 class="kind"><i class="paper-${paper}"></i>${ko}</h2><p class="hit-chips">${bs.map((b) => chip(b.id, b.ko, total(b), b.paper)).join('')}</p>${ds.length ? `<p class="names">${ds.map((x) => `<span>${name(x.d.id, x.d.ko, x.list.length)}</span>`).join(' ')}</p>` : ''}</section>`).join('\n')}`;
  await put('d', page({ title, desc, url: url('/d/'), image: og('d'), c }, body), 0.7);
  ogJobs.push({ out: 'd', kind: 'home', title: '무엇을\n드시고 싶으세요?', sub: `일본어 답에 나온 음식 이름 ${foods.length}가지`, keys: ['taimeshi', 'gyukatsu', 'mentaiko', 'soup-curry', 'turkey-rice', 'kurobuta', 'purin', 'omurice'].filter((id) => dishShops.get(id).length).map((id) => [BUTTON[id].ko, BUTTON[id].ja, BUTTON[id].paper]) });
}

// ── 동네 목록 ──
{
  const byPref = {};
  for (const r of regions) (byPref[r.slug.split('-')[1]] ||= []).push(r);
  const hay = (r) => [r.name_ko, r.name_ja, r.name_en, PREF[r.slug.split('-')[1]]?.[1]].filter(Boolean).join('|').toLowerCase();
  const total = (r) => Object.values(r.count).reduce((a, b) => a + b, 0);
  const blocks = AREAS.map(([area, areaKo]) => {
    const prefs = Object.keys(PREF).filter((p) => PREF[p][2] === area && byPref[p]);
    const solo = prefs.filter((p) => byPref[p].length === 1 && PREF[p][1].startsWith(byPref[p][0].name_ko)), town = (r) => `<a class="chip" href="${BASE}/r/${r.slug}/" data-i="${regions.indexOf(r)}" data-find="${esc(hay(r))}">${esc(r.name_ko)}</a>`;
    const inner = (solo.length ? `<li class="is-solo"><p>${solo.map((p) => town(byPref[p][0])).join('')}</p></li>` : '') + prefs.filter((p) => !solo.includes(p)).map((p) => `<li data-pref><h3>${esc(PREF[p][1])}</h3><p>${byPref[p].sort((a, b) => (a.parent ? 1 : 0) - (b.parent ? 1 : 0) || total(b) - total(a)).map(town).join('')}</p></li>`).join('');
    return `<section class="area" data-area><h2>${areaKo}</h2><ul>${inner}</ul></section>`;
  }).join('');
  const title = `일본 동네 ${regions.length}곳에서 고르기 | 식권 자판기`;
  const desc = `후쿠오카, 오사카, 도쿄, 교토, 삿포로, 나하까지 일본 동네 ${regions.length}곳. 동네나 가게 이름으로 찾으면 일본어로 물었을 때 AI가 추천한 식당, 카페, 사우나가 나와요. 출처 GenRank.com`;
  const body = `<section class="sec sec-first"><h1>어느 동네에서 드세요?</h1>
<form class="finds" role="search" action="${BASE}/regions/" data-find-form><label for="q">동네, 음식, 가게 이름</label><input class="find" id="q" name="q" type="search" placeholder="하카타역, 라멘, 이치란" autocomplete="off" enterkeyhint="go"><button class="btn btn-red" type="submit">찾기</button><button class="btn" type="button" data-near>내 주변</button></form>
<p class="fine" data-tip>‘후쿠오카 모츠나베’처럼 함께 넣어도 돼요. <a href="${BASE}/d/">음식 이름 ${foods.length}가지에서 고르기</a></p>
<div data-hits aria-live="polite" hidden></div></section>
<div class="two two-map sec" data-all><div>${blocks}</div><div class="map-side">${standMap('map-regions')}${mapKey}${from(DINING)}</div></div>`;
  await put('regions', page({ title, desc, url: url('/regions/'), image: og('regions'), c }, body), 0.7);
  ogJobs.push({ out: 'regions', kind: 'home', title: `일본 동네 ${regions.length}곳`, sub: '일본어로 물으면 나오는 집', keys: ['하카타', '난바', '신주쿠', '삿포로', '교토역', '나하', '센다이', '히로시마'].map((k, i) => { const r = regions.find((x) => x.name_ko === k); return [k, r?.name_ja || '', ['niku', 'meshi', 'yo', 'umi', 'cha', 'sake', 'niku', 'men'][i]]; }) });
}

// ── 알아낸 것 ──
{
  const row = (leaf) => facts.silent[leaf], P = PANELS;
  const table = (head, rows) => `<div class="scroll"><table class="tbl"><thead><tr><th>${head}</th>${P.map((p) => `<th class="n">${WHAT[p.leaf]}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
  const silentTbl = table('답에 적힌 것', [...SPOKEN, ...SILENT].map((t) => `<tr><td>${esc(t.ko)}</td>${P.map((p) => { const n = row(p.leaf).terms[t.id].n; return `<td class="n">${num(n)}번<small>${share(n, row(p.leaf).mentions)}</small></td>`; }).join('')}</tr>`).join(''));
  const doors = MUST.map((m) => ({ ...m, all: mustAll(m.id), list: doorOf(m.id) })).filter((m) => m.all).sort((a, b) => b.all - a.all);
  const doorRow = (m) => `<tr><td>${esc(m.ko)}${ja(m.ja).replace('<span', ' <span')}</td>${P.map((p) => { const n = facts.must[p.leaf][m.id] || 0; return `<td class="n${n ? '' : ' is-zero'}">${n ? `${n}장` : '0'}</td>`; }).join('')}</tr>`;
  const doorTbl = `${table('답에 적힌 말', doors.slice(0, 8).map(doorRow).join(''))}${doors.length > 8 ? `<details class="more"><summary>드물게 나온 말 ${doors.length - 8}가지 더 보기</summary>${table('답에 적힌 말', doors.slice(8).map(doorRow).join(''))}</details>` : ''}`;
  const shopRow = (t, more) => `<li><a href="${BASE}${ticketPath(t)}"><b>${tname(t)}</b><span>${more}</span></a>${seen(t)}</li>`;
  const doorList = `<details class="more"><summary>그렇게 적힌 집 모두 보기</summary>${doors.filter((m) => m.list.length).map((m) => `<h3>${esc(m.ko)} ${m.list.length}장</h3><ul class="rows">${m.list.map((t) => shopRow(t, `${esc(nameOf(t.region))} ${esc(kindText(t)[0].ko)}`)).join('')}</ul>`).join('')}</details>`;
  // 남성 전용이라고 한 답과 그 말이 없는 답이 섞여 있는 곳. 두 편 이상이 그렇게 적은 곳을 앞에 두고, 그 안에서는 말이 없는 답이 많은 곳부터
  const men = doorOf('men', BATH), muted = men.filter((t) => t.by?.men && t.by.men < t.told).sort((a, b) => (b.by.men > 1) - (a.by.men > 1) || (b.told - b.by.men) - (a.told - a.by.men) || b.told - a.told), muteRow = (t) => shopRow(t, `${esc(nameOf(t.region))}, 답 ${t.told}편 중 ${t.by.men}편만 남성 전용이라고 적음`);
  const dishes = N[DINING].buttons.filter((x) => BUTTON[x[0]].re).slice(0, 14), maxN = dishes[0][1];
  const western = ['italian', 'french', 'yoshoku', 'steak', 'hotel', 'kakkoku', 'cafe'];
  const bars = `<ul class="bars">${dishes.map(([id, n]) => `<li><a href="${BASE}/d/${id}/">${esc(BUTTON[id].ko)}</a><span><i${western.includes(id) ? ' class="paper-yo"' : ''} style="width:${((n / maxN) * 100).toFixed(1)}%"></i></span><b>${num(n)}</b></li>`).join('')}</ul><p class="bar-key"><i class="paper-yo"></i> 서양식 <i></i> 일본·아시아 음식. 숫자는 식권의 수</p>`;
  const most = BUTTON[dishes[0][0]].ko, ra = dishes[0][0] === 'ramen' ? null : dishes.find((x) => x[0] === 'ramen')?.[1];
  const known = [...K.names].sort((a, b) => b.answers - a.answers), never = known.filter((k) => !k.answers).length;
  const title = mute ? `남성 전용이라는 말이 빠진 일본 사우나 추천 ${mute}번 | 식권 자판기` : '답을 세어 알아낸 것 | 식권 자판기';
  const desc = `${muteFact || `일본어로 물은 AI의 답 ${num(ed.counts.answers)}편을 세었어요.`} 예약해야 들어간다고 적힌 집, ${gap ? `${gap}일 뒤에 다시 물으면 바뀌는 집, ` : ''}한 고장에 몰린 음식을 세는 방법과 함께 적었어요. 출처 GenRank.com, ${edText}`;
  const fresh = AG ? freshOf(DINING) : 0;
  const some = (list, k, row, more) => `<ul class="rows rows-t">${list.slice(0, k).map(row).join('')}</ul>${list.length > k ? `<details class="more"><summary>${more}</summary><ul class="rows rows-t">${list.slice(k).map(row).join('')}</ul></details>` : ''}`;
  const zero = known.filter((k) => !k.answers), named = known.filter((k) => k.answers);
  const body = `<article class="read"><h1>답을 세어 알아낸 것</h1>
<p>GenRank.com이 일본어로 물어 모은 답 ${num(ed.counts.answers)}편을 세었어요. 동네 ${ed.counts.regions}곳의 식당, 카페, ${WHAT[BATH]} 질문 ${ed.counts.questions}개의 답이에요. 아래 숫자는 우리가 센 것이고 GenRank.com의 점수나 순위가 아니에요. ${src}</p>

<section id="door"><h2>남성 전용이라는 말이 빠진 추천이 있어요</h2>
${mute ? `<p class="big"><b>${H.told}번 중 ${mute}번</b>남성 전용이라고 적힌 목욕 시설을 그 말 없이 추천</p>
<p>동네마다 AI 여러 곳의 답을 모아 보니 ${WHAT[BATH]} 식권 ${H.shops}장에 남성 전용이라는 말이 있었어요. 그런데 AI가 그곳들을 추천한 ${H.told}번 가운데 ${mute}번은 남자 이야기가 한 마디도 없어요. 두 편 이상이 남성 전용이라고 적은 ${H.sure.shops}장만 따로 세어도 ${H.sure.told}번 가운데 ${H.sure.told - H.sure.said}번이 그래요.</p>
<p>말이 없는 답이 틀렸다는 뜻은 아니에요. 그사이 여성도 들어가게 바뀌었을 수도 있어요. 어느 쪽인지 답만 보고는 알 수 없어서, 식권에는 몇 편이 그렇게 적었는지 함께 찍었어요.</p>
${some(muted, 6, muteRow, `나머지 ${muted.length - 6}장 보기`)}` : ''}
<p>남성 전용 말고도 모르고 가면 돌아서게 되는 말이 긴 답 속에 한 줄씩 묻혀 있어요. 그런 말이 있는 집은 식권 맨 위에 크게 찍었어요.</p>
${doorTbl}${mute && men.length > H.shops ? `<p class="fine">남성 전용 ${men.length}장 가운데 ${men.length - H.shops}장은 같은 시설을 말한 이웃 동네의 답에서 옮겨 적었어요.</p>` : ''}
${doorList}${from(...LEAVES)}</section>

<section id="standout"><h2>세기만 했는데 향토 음식 지도가 나왔어요</h2>
<p>묻는 말은 ${ja('「松山でおすすめのレストランは？」')}처럼 추천 식당이나 카페를 묻는 것뿐이고, 질문 ${num(ed.counts.questions)}개 어디에도 음식 이름은 없어요. 그런데 식권 다섯 장 이상에 나온 음식 ${facts.originOf}가지 가운데 ${facts.origin.length}가지는 그 식권의 절반 이상이 한 현에 몰려 있어요.</p>
${standMap('map-facts')}${mapKey}
<p class="fine">지도에는 동네마다 유난히 자주 나온 음식을 하나씩 찍었어요. 세 장 이상이고 전국 평균의 두 배가 넘는 것 가운데 장수와 배수를 함께 봐서 골라요. 이 음식이 그 동네 자판기의 큰 버튼이 돼요.</p>
${some(origins, 6, originRow, `나머지 ${origins.length - 6}가지 보기`)}
<p class="fine">도쿄처럼 식권이 원래 많은 현은 무엇이든 많이 나와요. 그래서 그 현의 몫보다 다섯 배 넘게 몰린 것만 넣었어요.</p>${from(DINING, 'places-cafes')}</section>

${AG ? `<section id="again"><h2>${gap}일 뒤에 다시 물으니 식당의 <span class="nb">${fresh}%가</span> 새 집이에요</h2>
<p>GenRank.com이 ${monthDay(AG.from)}과 ${monthDay(AG.to)}에 같은 질문을 같은 AI에 물은 답을 견줬어요. 이름 표기가 조금 달라도 같은 집이면 같은 집으로 셌어요. 카페는 ${freshOf('places-cafes')}%, ${WHAT[BATH]}은 ${freshOf(BATH)}%가 새 집이에요. 한 번 나온 추천이 그 동네의 정답은 아니라는 뜻이에요. 두 번 다 나온 집은 식권에 그렇게 적어 두었어요.</p>${from(...LEAVES)}</section>` : ''}

<section id="word"><h2>‘레스토랑’이라고 물으면 ${esc(most)}${josa(most, '이', '가')} 가장 많아요</h2>
<p>${esc(most)} 식권이 ${num(maxN)}장${ra ? `이고 라멘은 ${num(ra)}장` : ''}이에요. GenRank.com의 질문은 ${ja('「博多でおすすめのレストランは？」')}처럼 생겨서, 라멘집이나 우동집은 뒤로 밀리고 서양 음식점이 앞에 나와요. 그래서 답을 그대로 늘어놓지 않고 음식 버튼으로 다시 나눴어요.</p>
${bars}${from(DINING)}</section>

<section id="known"><h2>낯익은 이름은 거의 안 나와요</h2>
<p>한국 여행자에게 낯익은 이름 ${known.length}개를 우리가 골라 식당 답 ${num(K.answers)}편에서 찾아봤어요. 전등 하나가 답 한 편이에요. 이름을 누르면 그 집이 나온 답에 불이 들어와요.</p>
${lamps(K, c)}
<p>가장 많이 나온 ${esc(known[0].ko)}도 ${known[0].answers}편이에요.${zero.length ? ` ${esc(zero.map((k) => k.ko).join(', '))}${josa(zero.at(-1).ko, '은', '는')} 한 번도 나오지 않았어요.` : ''} 맛이 없다는 뜻은 아니에요. 질문이 ‘추천 레스토랑’이라 체인점은 원래 잘 안 나와요.</p>
<details class="more"><summary>이름마다 나온 답 보기</summary><div class="scroll"><table class="tbl"><thead><tr><th>이름</th><th class="n">나온 답</th><th>GenRank.com 원문</th></tr></thead><tbody>${named.map((k) => `<tr><td>${esc(k.ko)}<small lang="ja">${esc(k.ja)}</small></td><td class="n">${k.answers}편</td><td>${k.regions.slice(0, 8).map((s) => (byslug.has(s) ? `<a href="${grQuestion(`${DINING}--${s}`)}" rel="noopener">${esc(nameOf(s))}</a>` : esc(s))).join(', ')}${k.regions.length > 8 ? ` 외 ${k.regions.length - 8}곳` : ''}</td></tr>`).join('')}</tbody></table></div></details>${from(DINING)}</section>

<section id="silent"><h2>쉬는 날은 거의 알려 주지 않아요</h2>
<p>식당을 ${num(D.mentions)}번 소개하는 동안 쉬는 날을 말한 것은 ${D.terms.teikyu.n}번이에요. 값은 ${pct(D.terms.yosan.n, D.mentions)}%, 역에서 걷는 시간은 ${pct(D.terms.toho.n, D.mentions)}%가 적어 줘요. 현금만 받는지, 외국어 메뉴가 있는지도 거의 없어요. 그래서 식권마다 지도 단추를 두고, 점원에게 물어볼 말을 넣었어요.</p>
${silentTbl}${from(...LEAVES)}</section>
</article>`;
  await put('facts', page({ title, desc, url: url('/facts/'), image: og('facts'), c }, body), 0.9);
  ogJobs.push(mute ? { out: 'facts', kind: 'fact', title: `${H.told}번 중 ${mute}번`, sub: '남성 전용이라고 적힌 사우나를 그 말 없이 추천', at: Array.from({ length: mute }, (_, i) => i), all: H.told } : { out: 'facts', kind: 'fact', title: `${num(K.answers)}편 중 ${ichiran.answers}편`, sub: '일본어로 물은 식당 답에 이치란이 나온 수', at: ichiran.at, all: K.answers });
}

// ── 만든 방법과 한계 ──
{
  const title = '만든 방법과 한계 | 식권 자판기', dine = (f) => shopsAll.filter((t) => t.leaf === DINING && f(t)).length;
  const desc = `GenRank.com API로 받은 일본어 답 ${num(ed.counts.answers)}편이 식권 ${num(ed.counts.shops)}장이 되기까지, 어떤 규칙을 썼고 무엇을 믿으면 안 되는지 적었어요.`;
  const body = `<article class="read"><h1>만든 방법과 한계</h1>
<section><h2>누구를 위한 자판기인가요</h2><p>일본에서 오늘 먹을 집을 정해야 하는데 일본어를 모르는 여행자예요. 숙소를 나서면서 동네와 음식을 골라 식권을 뽑고, 가게 문 앞에서 점원에게 보여주면 돼요. 일본어로 묻고 읽어야 나오는 답을 한국어 버튼으로 바꿨어요.</p></section>
<section><h2>식권은 이렇게 만들어요</h2><ol class="steps"><li>GenRank.com이 한 달에 한 번 AI ${ed.ais.length}곳에 일본어로 물은 답을 API로 받아요. 동네 ${ed.counts.regions}곳, 질문 ${ed.counts.questions}개예요. 식당 질문은 ${ja('「博多でおすすめのレストランは？」')} 꼴이고 동네 이름만 바뀌어요. 질문 하나마다 자판기 쪽이 하나씩 있어요.</li><li>답에서 가게 하나를 소개한 부분만 떼어 음식, 값, 역, 여는 때를 규칙으로 읽어요. 이번 답에 없는 칸은 같은 가게를 말한 이웃 동네의 답이나 지난 측정의 답에서 채우고, 어느 답에서 가져왔는지 식권에 적어요. 추천 수를 셀 때는 이번 답만 세요. 어디에도 없으면 비워 둬요. 식당 식권 ${num(A.shops)}장 가운데 값이 적힌 것은 ${pct(dine((t) => t.budget || t.meals), A.shops)}%, 가는 길은 ${pct(dine((t) => t.access), A.shops)}%, 여는 때는 ${pct(dine((t) => t.hours || t.differ), A.shops)}%뿐이에요. AI에게 요약이나 번역을 시키지 않아요.</li><li>‘남성 전용’, ‘예약 필수’처럼 모르고 가면 돌아서게 되는 말은 식권 맨 위에 찍어요. 답마다 여는 때가 다르면 하나를 고르지 않고 모두 적어요.</li><li>음식 낱말로 버튼 ${BUTTONS.filter((b) => b.re).length}개에 나눠 담아요. 낱말 목록은 미리 정해 두었고, 가게 이름과 답의 글에 그 낱말이 있으면 넣어요. 스시로, 이치란처럼 이름난 체인은 답에 이름만 나올 때가 많아 따로 적어 둔 표를 보고 넣어요. 도미밥, 규카츠처럼 더 잘게 나눈 음식 이름 ${foods.length}가지도 찾아서 식권의 메뉴에 적고, 전국 식권의 15% 이상이 한 동네에 몰린 음식은 그 동네 자판기의 버튼으로 올려요.</li><li>서로 다른 회사의 AI가 많이 추천한 집부터 내줘요. AI ${ed.ais.length}곳 중 ${ed.ais.filter((a) => a.provider === 'Google').length}곳이 구글 것이라, AI 수만 세면 구글 답에 기울어요. 같으면 답에서 먼저 나온 집이 앞이에요. 값도 가는 길도 여는 때도 메뉴도 없는 집은 뒤로, 이름만 나온 집은 맨 뒤로 보내고, 지점이 여럿인 이름은 한 장만 먼저 내줘요. 식당 식권 ${num(A.shops)}장 중 ${num(A.one)}장은 AI 한 곳만 추천한 집이에요.</li></ol></section>
<section><h2>믿으면 안 되는 것</h2><ul class="dots"><li>AI가 추천했다는 건 맛있다는 뜻이 아니에요. 답에 이름이 나왔다는 뜻이에요.</li><li>문을 닫았거나 이름이 바뀐 가게가 섞여 있을 수 있어요. 값과 여는 때도 옛날 것일 수 있어요. 가기 전에 지도를 꼭 확인하세요.</li><li>질문 하나에 AI마다 답이 하나씩이라, 다시 물으면 다른 집이 나올 수 있어요.</li><li>일본 자료는 한 달에 한 번 새로 나오니 그사이 바뀐 것은 몰라요. 지금 자료는 ${esc(edText)}이에요.</li><li>가게 이름의 한글 읽기는 틀릴 수 있어요. 사람이나 가게 이름은 같은 한자도 여러 가지로 읽어요. 읽는 법이 확실하지 않은 ${num(ed.counts.guess)}장에는 ‘읽기는 짐작이에요’라고 적었어요. 점원에게는 일본어 이름을 보여 주세요. 메뉴는 낱말표로 끝까지 풀리는 것만 우리말로 적었어요.</li><li>가게 이름 읽기와 점원에게 보여주는 일본어 문장은 일본어를 모어로 쓰는 사람의 확인을 아직 받지 못했어요. 일본 가게에서 써 보지도 못했어요. 알레르기가 심하면 화면만 믿지 말고 가게에 꼭 다시 확인하세요.</li></ul></section>
<section><h2>쓴 자료</h2>
<h3>GenRank.com API, 일본 지수</h3><p>이번 측정과 지난 측정의 답, 측정하는 동네와 AI 목록을 받아요. 새 측정이 끝났는지는 날마다 확인해요. 답 전체는 싣지 않아요. 가게를 소개한 문장을 답마다 하나까지만 따오고, 나머지는 GenRank.com 링크로 볼 수 있게 했어요. API 열쇠는 자료를 받을 때만 쓰고 사이트에는 들어 있지 않아요.</p>
<h3>함께 쓴 자료</h3><ul class="dots"><li>환율: 유럽중앙은행 고시(frankfurter.dev)</li><li>일본 공휴일: 일본 내각부 공개 자료</li><li>동네 위치: GeoNames(CC BY 4.0)</li><li>지도 바탕: Natural Earth</li><li>글꼴: IBM Plex Sans KR·JP, 갈무리11(모두 OFL)</li></ul></section>
<section><h2>만든 까닭</h2><p>GenRank.com 개발·영상 공모전 2027에 낸 작품이에요. GenRank.com이 만들거나 보증한 서비스가 아니에요.${REPO ? ` 코드는 <a href="${esc(REPO)}" rel="noopener">GitHub</a>에 있어요.` : ''}</p></section></article>`;
  await put('about', page({ title, desc, url: url('/about/'), image: og('home'), c }, body), 0.5);
}

// ── 내 식권, 없는 쪽 ──
{
  const body = `<section class="sec sec-first"><h1>내 식권</h1><p>담아 둔 식권은 이 휴대폰에만 남고, 인터넷이 끊겨도 열려요.</p>
<p class="notice" data-book-state hidden></p><div class="book" data-book></div><p><button class="btn" type="button" data-pass-all hidden>모두 보내기</button></p>
<div class="blank" data-book-empty hidden><p class="tk-top"><span lang="ja">食券</span><b>아직 빈 식권이에요</b></p><p>자판기에서 뽑은 식권에 있는 <span class="nb">‘담기’를</span> 누르면 여기에 모여요. 갈 날을 정하고, 한꺼번에 일행에게 보낼 수 있어요.</p><p><a class="btn btn-red" href="${BASE}/">자판기로</a></p></div>
<p class="fine">지금 자료는 ${esc(edText)}이에요. 일본 자료는 한 달에 한 번 새로 나와요. 담아 둔 집이 새 자료에서 빠지면 그 식권에 적어 드려요.</p></section>
<section class="sec"><h2>다녀온 곳</h2><p>‘다녀왔어요’를 누르면 식권이 여기로 옮겨져요.</p><div class="book" data-stubs></div>
<noscript><p>내 식권은 자바스크립트를 켜야 볼 수 있어요. 자판기와 식권은 꺼져 있어도 볼 수 있어요.</p></noscript></section>`;
  await put('wallet', page({ title: '내 식권 | 식권 자판기', desc: '식권 자판기에서 담은 식권을 모아 봐요. 갈 날을 정하면 일본 공휴일인지 알려 주고, 새 자료에도 그 집이 나오는지 알려 줘요.', url: url('/wallet/'), image: og('home'), c }, body), 0);
  await writeFile(path.join(OUT, '404.html'), page({ title: '없는 쪽이에요 | 식권 자판기', desc: '찾는 쪽이 없어요.', url: url('/404.html'), image: og('home'), c }, `<section class="sec sec-first"><h1>품절이에요 ${ja('売切')}</h1><p>주소가 틀렸거나, 새 자료에서 그 가게가 빠졌어요.</p><p><a class="btn btn-red" href="${BASE}/">자판기로</a> <a class="btn" href="${BASE}/regions/">동네 고르기</a></p></section>`));
}

// ── 화면이 받아 쓰는 자료 ──
await mkdir(path.join(OUT, 'data'), { recursive: true });
await writeFile(path.join(OUT, 'data', 'regions.json'), JSON.stringify(regions.map((r) => ({ s: r.slug, ko: r.name_ko, ja: r.name_ja, lat: geo[r.slug]?.lat ?? null, lon: geo[r.slug]?.lon ?? null }))));
// 가게 이름 색인. 한 덩이로 두면 무겁고 지수의 가게 목록을 통째로 내주는 셈이라, 두 글자마다 조각을 나눠 찾을 때 하나만 받게 한다
{
  const index = await readJson(`${FROM}/index.json`), at = new Map(regions.map((r, i) => [r.slug, i])), parts = Array.from({ length: PARTS }, () => []), ids = {};
  for (const [id, name, slug, tag, own, ko] of index) { for (const p of partsOf(name, ko)) parts[p].push([id, name, at.get(slug), tag, own, ko]); (ids[id[0]] ||= []).push(id); }
  await mkdir(path.join(OUT, 'data', 'find'), { recursive: true }); await mkdir(path.join(OUT, 'data', 'ids'), { recursive: true });
  await Promise.all(parts.map((p, i) => writeFile(path.join(OUT, 'data', 'find', `${i}.json`), JSON.stringify(p))));
  await Promise.all([...'0123456789abcdef'].map((h) => writeFile(path.join(OUT, 'data', 'ids', `${h}.json`), JSON.stringify(ids[h] || [])))); // 담아 둔 식권이 새 판에도 있는지 볼 때 쓴다
}
// 동네와 음식을 함께 찾을 때 쓴다: 음식마다 [동네, 집 수, 버튼이 있는 쪽]. 버튼이 없으면 음식 쪽의 그 동네 자리로 보낸다
{
  const where = {}, sub = { [DINING]: 1, 'places-cafes': 'cafe', [BATH]: 'bath' };
  for (const leaf of LEAVES) where[`@${leaf}`] = regions.flatMap((r, i) => (r.count[leaf] ? [[i, r.count[leaf], sub[leaf]]] : []));
  for (const r of regions) for (const [leaf, list] of Object.entries(full.get(r.slug).buttons)) for (const [id, n] of list) if (!BUTTON[id].dish && BUTTON[id].re) (where[id] ||= []).push([regions.indexOf(r), n, sub[leaf]]);
  for (const { d, list } of dishes) { const by = {}; for (const t of list) (by[t.region] ||= []).push(t); for (const [slug, ts] of Object.entries(by)) { const leaf = LEAVES.find((l) => full.get(slug).buttons[l]?.some((b) => b[0] === d.id)); const i = regions.findIndex((r) => r.slug === slug); (where[d.id] ||= []).push(leaf ? [i, ts.length, sub[leaf]] : [i, ts.length]); } }
  await writeFile(path.join(OUT, 'data', 'where.json'), JSON.stringify(where));
}
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
await writeFile(path.join(OUT, 'data', 'calendar.json'), JSON.stringify({ yearend: holidays.yearend, ko: holidays.ko, days: Object.fromEntries(Object.entries(holidays.days).filter(([d]) => d >= `${today.slice(0, 4)}-01-01`)) }));

// ── 꾸밈, 동작, 아이콘, 색인 ──
await cp(path.join(ROOT, 'public'), OUT, { recursive: true }).catch(() => {});
await writeFile(path.join(OUT, 'style.css'), css);
// 점원에게 보여 줄 말은 인터넷이 끊겨도 떠야 해서 app.js 안에 넣는다
const appJs = await readFile(path.join(ROOT, 'src/ui/app.js'), 'utf8');
if (!appJs.includes('/*WORDS*/null')) throw new Error('app.js 에 /*WORDS*/null 자리가 없습니다.');
await writeFile(path.join(OUT, 'app.js'), appJs.replace('/*WORDS*/null', JSON.stringify({ scenes: SCENES, people: PEOPLE, avoid: AVOID, panel: Object.fromEntries(BUTTONS.map((b) => [b.id, [SUB[b.leaf], b.ko, b.ja, unit(b.leaf), b.paper, ...(b.re ? [`${b.ko} ${b.ja} ${ALSO[b.id] || ''}`, inJapan(b.leaf, b.id)] : [])]]).concat(dishes.map(({ d, list }) => [d.id, [SUB[d.leaf], d.ko, d.ja, unit(d.leaf), d.paper, `${d.ko.replace(/ /g, '')} ${d.ja} ${d.also}`, list.length]]))), same: SAME, parts: PARTS, known: K.names.map((k) => [k.ko, k.ja, k.answers]), spots: nearSpots, dining: K.answers, stale: c.staleText, src: from(...LEAVES) })));
await writeFile(path.join(OUT, 'sw.js'), (await readFile(path.join(ROOT, 'src/ui/sw.js'), 'utf8')).replaceAll('__V__', v).replaceAll('__BASE__', BASE));
await writeFile(path.join(OUT, 'manifest.webmanifest'), JSON.stringify({ name: '식권 자판기', short_name: '식권', description: '일본어로 물어 찾은 일본 맛집을 식권으로', start_url: `${BASE}/`, scope: `${BASE}/`, display: 'standalone', background_color: '#ffffff', theme_color: '#ffffff', lang: 'ko', icons: [{ src: `${BASE}/icon-192.png`, sizes: '192x192', type: 'image/png' }, { src: `${BASE}/icon-512.png`, sizes: '512x512', type: 'image/png' }, { src: `${BASE}/icon.svg`, sizes: 'any', type: 'image/svg+xml' }] }));
await writeFile(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${url('/sitemap.xml')}\n`);
await writeFile(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `<url><loc>${url(p.loc)}</loc><lastmod>${(ed.fetched_at || '').slice(0, 10)}</lastmod><priority>${p.prio}</priority></url>`).join('\n')}\n</urlset>\n`);
await writeFile(path.join(OUT, '.nojekyll'), '');
await mkdir(path.join(ROOT, '.cache'), { recursive: true });
await writeFile(path.join(ROOT, '.cache', 'og-jobs.json'), JSON.stringify(ogJobs));
console.log(`site/: 쪽 ${num(pages.length)}개 (동네 ${regions.length}, 가게 ${num(shopPages.length)}, 음식 ${BUTTONS.filter((b) => b.re).length}), 공유 그림 ${num(ogJobs.length)}장 예정. ${edText}`);
