// data/ 의 자료로 site/ 에 정적 사이트를 만든다. 열쇠가 필요 없다.
//   SITE_URL=https://이름.github.io BASE=/shokken node src/build.mjs
// 쪽마다 주소, 제목, 설명, 공유 그림이 다르고, 본문은 모두 첫 HTML 에 들어 있다.
import { readFile, writeFile, mkdir, rm, copyFile, cp } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUTTON, BUTTONS, PANELS, WHAT, shopNoun, wordsOf } from './dict/buttons.mjs';
import { SILENT, SPOKEN } from './dict/labels.mjs';
import { SCENES, PEOPLE, AVOID } from './dict/phrases.mjs';
import { AREAS, PREF, prefOf } from './dict/pref.mjs';
import { KNOWN } from './dict/known.mjs';
import { esc, num, ja, josa, unit, page, machine, ticket, tray, towns, mapSvg, editionText, budgetText, PANEL, grEntity, GR, kindText, ticketPath, lamps, monthDay, grCategory, origin, grQuestion } from './ui/render.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(ROOT, process.env.OUT_DIR || 'site');
const BASE = (process.env.BASE || '').replace(/\/$/, '');
const ORIGIN = (process.env.SITE_URL || 'http://localhost:8000').replace(/\/$/, '');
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
const geo = await readJson('data/geo/regions.json', {});
const coast = await readJson('data/geo/coast.json', { rings: [] });
const fx = await readJson('data/fx.json', { rate: 9, date: '' });
const holidays = await readJson('data/holidays.json', { days: {}, ko: {} });
const status = await readJson('data/status.json', { ok: true });
// 첫 화면의 전등판에 올리는 이름. 첫 이름이 켜진 채로 나온다
const HOME_NAMES = ['이치란', '규카츠 모토무라', '스시로', '잇푸도', '토리키조쿠', '551 호라이', '야바톤', '조조엔'];
const minify = (css) => { const at = css.indexOf('*/') + 2; return css.slice(0, at) + css.slice(at).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '').replace(/\s*([{};,>])\s*/g, '$1').replace(/:\s+/g, ':'); };
const css = minify(await readFile(path.join(ROOT, 'src/ui/style.css'), 'utf8'));
const v = `${ed.week.replace(/-/g, '')}-${Date.now().toString(36).slice(-5)}`;
const byslug = new Map(regions.map((r) => [r.slug, r]));
const edText = editionText(ed), weekText = `${monthDay(ed.week)} 주 측정`;
const c = {
  base: BASE, ed, edText, weekText, fx, status, v, geo, coast,
  region: (slug) => byslug.get(slug), children: (slug) => regions.filter((r) => r.parent === slug),
  nation: Object.fromEntries(PANELS.map((p) => [p.leaf, Object.fromEntries(facts.nation[p.leaf].buttons)])),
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
const rlink = (slug, hash = '') => `<a href="${BASE}/r/${slug}/${hash}">${esc(nameOf(slug))}</a>`;
const aiName = (i) => ed.ais[i].name;
const tname = (t) => (t.read ? esc(t.read) : ja(t.name));
const D = facts.silent['places-dining'], A = facts.agree['places-dining'], AG = facts.again;
const K = facts.known, ichiran = K.names.find((k) => k.ja === '一蘭');
/** 이치란이 몇 편에 나왔는지. 새 판에서 숫자가 달라져도 말이 틀리지 않게 나눠 적는다 */
const ichiranText = `이치란은 식당 답 ${num(K.answers)}편 ${!ichiran.answers ? '어디에도 나오지 않아요' : `중 ${ichiran.answers}편에${ichiran.answers / K.answers < 0.01 ? '만' : ''} 나와요`}`;
const src = `출처: <a href="${GR}" rel="noopener">GenRank.com</a> 일본 지수, ${esc(edText)}`;
/** 자료를 보여 주는 묶음마다 다는 출처. 그 질문들이 모여 있는 GenRank.com 일본 지수의 종류별 쪽으로 간다 */
const from = (...leaves) => `<p class="from">출처: GenRank.com 일본 ${leaves.map((l) => `<a href="${grCategory(l)}" rel="noopener">${WHAT[l]}</a>`).join(', ')} 질문, ${weekText}</p>`;
const LEAVES = PANELS.map((p) => p.leaf), DINING = 'places-dining';
const ask = (leaf, slug) => origin(grQuestion(`${leaf}--${slug}`), `${nameOf(slug)} ${WHAT[leaf]} 답`);
const seen = (t) => origin(grEntity(t.slug), t.read || t.name);

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

const full = new Map(), shopsAll = [];
for (const r of regions) { const R = await readJson(`${FROM}/r/${r.slug}.json`); full.set(r.slug, R); shopsAll.push(...R.shops); }

// ── 지도: 동네마다 유난히 자주 나온 음식 ──
const standOf = (r) => r.standout.find((s) => s.leaf === 'places-dining') || null;
const LABELS_ON_MAP = [['jp-hokkaido-sapporo', -22, -14, 'end'], ['jp-iwate-morioka', 26, 2], ['jp-miyagi-sendai', 24, 6], ['jp-tochigi-utsunomiya', 34, 4], ['jp-nagano', -34, -34, 'end'], ['jp-fukui', -26, -26, 'end'], ['jp-shizuoka-hamamatsu', 16, 36], ['jp-hyogo-kobe', 8, 54], ['jp-hiroshima', -10, -40, 'middle'], ['jp-kagawa-takamatsu', -4, 74], ['jp-fukuoka-hakata', 5, -20, 'middle'], ['jp-nagasaki', -4, 46], ['jp-okinawa-naha', 18, -30, 'middle']];
const standMap = (id) => mapSvg(c,
  regions.map((r) => { const s = standOf(r); return { slug: r.slug, r: s ? 4 : 2.6, paper: s ? BUTTON[s.id].paper : 'none', title: s ? `${r.name_ko}, ${BUTTON[s.id].ko} ${s.shops}집` : r.name_ko }; }),
  LABELS_ON_MAP.map(([slug, dx, dy, anchor]) => { const r = byslug.get(slug), s = r && standOf(r); return s ? { slug, dx, dy, anchor, town: r.name_ko, text: BUTTON[s.id].ko } : null; }).filter(Boolean),
  { id, title: '동네마다 일본어 답에 유난히 자주 나온 음식' });
const mapKey = `<p class="map-key">${[['men', '면'], ['niku', '고기'], ['umi', '해산물'], ['meshi', '밥과 반찬'], ['yo', '양식'], ['sake', '술집']].map(([p, t]) => `<span><i class="paper-${p}"></i>${t}</span>`).join('')}</p>`;

// ── 첫 화면 ──
{
  const R = full.get(HOME);
  // 누구나 아는 짝이 자료에서도 나오는지 보여 준다. 새 판에서 달라지면 말도 달라진다
  const pairs = ['jp-fukuoka-hakata', 'jp-miyagi-sendai', 'jp-hokkaido-sapporo', 'jp-okinawa-naha', 'jp-hiroshima', 'jp-tochigi-utsunomiya', 'jp-kagawa-takamatsu'].map((s) => byslug.get(s)).filter((r) => r && standOf(r)).slice(0, 3).map((r) => `${r.name_ko}${josa(r.name_ko, '은', '는')} ${BUTTON[standOf(r).id].ko}`), lastPair = pairs.at(-1) || '';
  const title = '식권 자판기: 일본어로 물어 찾은 일본 맛집';
  const desc = `일본 동네 ${ed.counts.regions}곳에서 일본어로 물었을 때 AI가 추천한 식당, 카페, 온천을 음식 버튼으로 뽑아 보세요. 식권마다 원화 값, 가는 길, 점원에게 보여줄 일본어가 들어 있어요. 출처 GenRank.com`;
  const jsonld = { '@context': 'https://schema.org', '@type': 'WebApplication', name: '식권 자판기', url: url('/'), applicationCategory: 'TravelApplication', inLanguage: 'ko', description: desc, isAccessibleForFree: true, operatingSystem: 'Any' };
  const body = `<section class="hero"><h1>일본어로 물어 찾은 일본 맛집</h1><p>일본 여행 중 어디서 먹을지 정할 때 쓰는 자판기예요. 먹고 싶은 버튼을 누르면, 일본어로 물었을 때 AI가 추천한 집이 식권으로 나와요.</p><p class="hero-src"><a href="${grCategory(DINING)}" rel="noopener">GenRank.com</a>이 AI ${ed.ais.length}곳에 물은 동네 ${ed.counts.regions}곳의 답이에요(${weekText}). 한국에서 유명한 ${ichiranText}.</p></section>
${towns(HOME, c)}
${machine(R, c, { home: true })}
<section class="sec" id="known"><h2>낯익은 이름은 거의 안 나와요</h2>
<div class="two"><div><p>전등 하나가 일본어로 물은 식당 답 한 편이에요. 이름을 누르면 그 집이 나온 답에 불이 들어와요.</p>
${lamps(K, c, HOME_NAMES.map((ko) => K.names.find((k) => k.ko === ko)))}
<p class="fine">이름은 우리가 골랐어요. ‘추천 레스토랑’을 묻는 말이라 체인점은 원래 잘 안 나와요. 맛과는 상관없어요. <a href="${BASE}/facts/#known">이름 ${K.names.length}개 모두 보기</a></p></div>
<div><h3>대신 이런 집이 나와요</h3><ul class="rows">${TOUR.filter((s) => full.has(s)).map((s) => full.get(s).shops.filter((t) => t.leaf === 'places-dining' && !KNOWN.some((k) => k.re.test(t.name))).sort((x, y) => y.n - x.n)[0]).map((t) => `<li><a href="${BASE}${ticketPath(t)}"><b>${tname(t)}</b><span>${esc(nameOf(t.region))} ${esc(kindText(t)[0].ko)}, AI ${t.n}곳</span></a>${seen(t)}</li>`).join('')}</ul><p class="fine">낯익은 이름을 빼고, 동네마다 가장 많은 AI가 추천한 식당이에요.</p></div></div>${from(DINING)}</section>
<section class="sec talk"><div><h2>말이 안 통해도 괜찮아요</h2><p>식권에서 ‘점원에게 보여주기’를 누르면 일본어가 화면 가득 떠요. 휴대폰을 앞으로 기울이면 글자가 점원 쪽으로 돌아서고, 소리로 읽어 주기도 해요.</p><p>새우나 메밀처럼 못 먹는 음식은 한 번만 골라 두면 다음 가게에서도 그대로 나와요.</p><p><button class="btn btn-red" type="button" data-show>지금 열어 보기</button></p></div>
<div class="phones" aria-hidden="true"><div class="phone"><p class="ph-ja" lang="ja">えびが<br>食べられません。<br>この料理に<br>入っていますか？</p><p class="ph-ko">새우를 못 먹어요. 이 음식에 들어 있나요?</p></div><div class="phone is-tilt"><p class="ph-ja" lang="ja">えびが<br>食べられません。<br>この料理に<br>入っていますか？</p></div></div></section>
<section class="sec"><h2>동네마다 대표 버튼이 달라요</h2><div class="two two-map"><div><p>일본어 답에 유난히 자주 나온 음식을 동네마다 하나씩 골라 찍었어요. ${pairs.length > 1 ? `답을 세기만 했는데 ${esc(pairs.join(', '))}${josa(lastPair, '이', '가')} 나와요.` : ''}</p>${mapKey}<ul class="rows">${facts.standout.filter((x) => BUTTON[x.id].leaf === 'places-dining').slice(0, 6).map((x) => `<li><a href="${BASE}/r/${x.region}/#meshi/${x.id}"><b>${esc(BUTTON[x.id].ko)}</b><span>${esc(nameOf(x.region))}, 전국 평균의 ${Math.round(x.lift)}배</span></a>${ask(DINING, x.region)}</li>`).join('')}</ul>${from(DINING)}<p>지도의 점을 누르면 그 동네 자판기로 가요. <a href="${BASE}/regions/">동네 이름으로 찾기</a></p></div>${standMap('map-home')}</div></section>
<section class="sec"><h2>답 ${num(ed.counts.answers)}편을 세어 보니</h2><ul class="found">
<li><p>식당을 ${num(D.mentions)}번 소개하는 동안 쉬는 날을 알려 준 건 ${D.terms.teikyu.n}번뿐이에요. 가기 전에 지도를 한 번 더 보세요.</p><a href="${BASE}/facts/#silent">답이 빠뜨리는 것</a></li>
${AG ? `<li><p>질문은 지난번과 같은데, 지난번에도 나온 식당은 ${pct(AG['places-dining'].kept, AG['places-dining'].now)}%예요. 매달 새로 측정하니 떠나기 전에 다시 뽑아 보세요.</p><a href="${BASE}/facts/#again">다시 나온 집</a></li>` : ''}
<li><p>식당 ${num(A.shops)}곳 가운데 ${pct(A.one, A.shops)}%는 AI 한 곳만 추천했어요. 그래서 여러 AI가 함께 추천한 집부터 나오게 했어요.</p><a href="${BASE}/facts/#agree">함께 추천한 집</a></li>
</ul>${from(...LEAVES)}</section>`;
  await put('', page({ title, desc, url: url('/'), image: og('home'), c, jsonld }, body), 1);
  ogJobs.push({ out: 'home', kind: 'home', title: '일본어로 물어 찾은\n일본 맛집', sub: `일본 동네 ${ed.counts.regions}곳의 식당, 카페, 온천`, keys: ['mizutaki', 'ramen', 'sushi', 'gyutan', 'unagi', 'curry', 'udon', 'izakaya'].map((id) => [BUTTON[id].ko, BUTTON[id].ja, BUTTON[id].paper]) });
}

// ── 동네 자판기 ──
for (const r of regions) {
  const R = full.get(r.slug), [, prefKo] = prefOf(r.slug), st = R.standout[0];
  const counts = PANELS.filter((p) => R.count[p.leaf]).map((p) => `${WHAT[p.leaf]} ${R.count[p.leaf]}곳`).join(', ');
  const total = Object.values(R.count).reduce((a, b) => a + b, 0);
  const title = `${r.name_ko} 맛집, 일본어로 물으면 나오는 ${total}곳 | 식권 자판기`;
  const desc = `${prefKo} ${r.name_ko}(${r.name_ja})에서 일본어로 물었을 때 AI가 추천한 ${counts}.${st ? ` ${BUTTON[st.id].ko}${josa(BUTTON[st.id].ko, '이', '가')} 유난히 자주 나와요.` : ''} 음식 버튼을 누르면 가게 이름, 원화 값, 가는 길, 점원에게 보여줄 일본어가 나와요. 출처 GenRank.com, ${edText}`;
  const others = regions.filter((x) => x.slug !== r.slug && geo[x.slug] && geo[r.slug]).map((x) => ({ x, d: Math.hypot((geo[x.slug].lon - geo[r.slug].lon) * 0.8, geo[x.slug].lat - geo[r.slug].lat) })).sort((a, b) => a.d - b.d).slice(0, 8);
  const body = `${towns(r.slug, c)}
${machine(R, c)}
<section class="sec"><h2>${esc(r.name_ko)}에서 가까운 자판기</h2><ul class="rows">${others.map(({ x }) => { const s = x.standout[0]; return `<li><a href="${BASE}/r/${x.slug}/"><b>${esc(x.name_ko)}</b> ${ja(x.name_ja)}<span>${s ? `${esc(BUTTON[s.id].ko)}${josa(BUTTON[s.id].ko, '이', '가')} 자주 나와요` : `식권 ${Object.values(x.count).reduce((a, b) => a + b, 0)}장`}</span></a>${ask(s?.leaf || DINING, x.slug)}</li>`; }).join('')}</ul>${from(...LEAVES)}</section>`;
  await put(`r/${r.slug}`, page({ title, desc, url: url(`/r/${r.slug}/`), image: og(`r/${r.slug}`), c }, body), 0.8);
  const top = PANELS.flatMap((p) => (R.buttons[p.leaf] || []).filter((b) => BUTTON[b[0]].re).slice(0, 5).map((b) => [b, p])).slice(0, 8);
  ogJobs.push({ out: `r/${r.slug}`, kind: 'region', title: r.name_ko, ja: r.name_ja, sub: '일본어로 물으면 나오는 집', foot: counts, keys: top.map(([b]) => [BUTTON[b[0]].ko, BUTTON[b[0]].ja, BUTTON[b[0]].paper]) });
}

// ── 가게 한 곳: AI 두 곳 이상이 추천한 집만 쪽을 만든다 ──
const shopPages = shopsAll.filter((t) => t.n >= 2), named = new Set();
for (const t of shopPages) {
  const r = byslug.get(t.region), kind = kindText(t)[0], what = shopNoun(kind);
  // 한글로 읽으면 같아지는 이름이 있어, 겹치면 일본어 이름을, 그래도 겹치면 쪽 이름을 붙인다
  const tail = [`, ${r.name_ko} ${what}`, ` ${t.name}, ${r.name_ko} ${what}`, ` ${t.name}, ${r.name_ko} ${what} (${WHAT[t.leaf]})`].find((x) => !named.has((t.read || t.name) + x)) || `, ${r.name_ko} ${what} (${t.id})`;
  named.add((t.read || t.name) + tail);
  const title = `${t.read || t.name}${tail} | 식권 자판기`;
  const b = budgetText(t.budget, fx.rate);
  const bits = [b ? `값 ${b.yen}(${b.won})` : '', t.access?.ko ? `${t.access.ko}${t.access.min != null ? `에서 걸어서 ${t.access.min}분` : ' 근처'}` : '', t.hours ? `여는 때 ${t.hours}` : ''].filter(Boolean).join(', ');
  const desc = `${r.name_ko}에서 일본어로 물었을 때 AI ${t.n}곳이 추천한 ${what} ${t.name}.${bits ? ` ${bits}.` : ''} 추천한 AI: ${t.ai.map(aiName).join(', ')}. 출처 GenRank.com, ${edText}`;
  const same = full.get(t.region).shops.filter((x) => x.leaf === t.leaf && x.id !== t.id && x.tags.includes(t.tags[0])).slice(0, 6);
  const back = `${BASE}/r/${r.slug}/#${PANEL[t.leaf].id}/${kind.id}`;
  const body = `<p class="crumbs"><a href="${BASE}/r/${r.slug}/">${esc(r.name_ko)} 자판기</a> <a href="${back}">${esc(kind.ko)}</a></p>
<div class="one">${tray(ticket(t, c, { all: true, heading: 'h1' }), { single: true })}
<div><h2>${esc(r.name_ko)}의 ${esc(kind.ko)} 식권${same.length ? ' 더 보기' : '은 이 한 장뿐이에요'}</h2>${same.length ? `<ul class="rows">${same.map((x) => `<li><a href="${BASE}${ticketPath(x)}"><b>${tname(x)}</b><span>AI ${x.n}곳</span></a>${seen(x)}</li>`).join('')}</ul>${from(t.leaf)}` : ''}<p><a class="btn" href="${back}">${esc(r.name_ko)} 자판기로</a></p></div></div>`;
  const jsonld = { '@context': 'https://schema.org', '@type': 'WebPage', name: title, description: desc, url: url(`/shop/${t.id}/`), isBasedOn: grEntity(t.slug), about: { '@type': t.leaf === 'places-dining' ? 'Restaurant' : t.leaf === 'places-cafes' ? 'CafeOrCoffeeShop' : 'LocalBusiness', name: t.name, address: { '@type': 'PostalAddress', addressCountry: 'JP', addressRegion: prefOf(t.region)[0] } } };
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
  const link = (r) => `${BASE}/r/${r.slug}/#${PANEL[b.leaf].id}/${b.id}`;
  const map = mapSvg(c, rows.map((x) => ({ slug: x.r.slug, r: 2.4 + Math.sqrt(x.n) * 1.7, paper: b.paper, hash: `#${PANEL[b.leaf].id}/${b.id}`, title: `${x.r.name_ko} ${x.n}${u}` })), [], { id: `map-${b.id}`, title: `${b.ko} 추천이 많은 동네` });
  const body = `<p class="crumbs"><a href="${BASE}/">자판기</a> <a href="${BASE}/regions/">동네</a></p>
<section class="sec sec-first"><h1 class="dish"><span class="dish-key paper-${b.paper}">${esc(b.ko)}<small lang="ja">${esc(b.ja)}</small></span>${rows.length ? '많이 추천받은 동네' : '이번 답에는 없어요'}</h1>
<p>${esc(b.gloss)}. 일본어로 물었을 때 AI가 추천한 ${WHAT[b.leaf]} ${num(facts.nation[b.leaf].shops)}곳 가운데 ${num(total)}곳이 이 버튼에 들어 있어요.</p>
${rows.length ? `<div class="two two-map"><ul class="rows rows-n">${rows.slice(0, 30).map((x) => `<li><a href="${link(x.r)}"><b>${esc(x.r.name_ko)}</b> ${ja(x.r.name_ja)}<span>${x.n}${u}${x.lift >= 2 ? `, 전국 평균의 ${x.lift >= 10 ? Math.round(x.lift) : x.lift.toFixed(1)}배` : ''}</span></a>${ask(b.leaf, x.r.slug)}</li>`).join('')}</ul>${map}</div>${from(b.leaf)}` : ''}</section>
${best.length ? `<section class="sec"><h2>여러 AI가 함께 추천한 ${esc(b.ko)} ${u}</h2><ul class="rows rows-2">${best.map((t) => `<li><a href="${BASE}/shop/${t.id}/"><b>${tname(t)}</b><span>${esc(nameOf(t.region))}, AI ${t.n}곳</span></a>${seen(t)}</li>`).join('')}</ul>${from(b.leaf)}</section>` : ''}
<p class="fine sec">가게 이름이나 그 집을 소개한 문장에 ${ja(wordsOf(b).join('、'))} 같은 말이 있으면 이 버튼에 넣었어요. 맛의 순위가 아니에요.</p>`;
  await put(`d/${b.id}`, page({ title, desc, url: url(`/d/${b.id}/`), image: og(`d/${b.id}`), c }, body), 0.6);
  ogJobs.push({ out: `d/${b.id}`, kind: 'dish', title: b.ko, ja: b.ja, sub: '많이 추천받은 동네', foot: rows.slice(0, 3).map((x) => `${x.r.name_ko} ${x.n}${u}`).join('  '), paper: b.paper });
}

// ── 동네 목록 ──
{
  const byPref = {};
  for (const r of regions) (byPref[r.slug.split('-')[1]] ||= []).push(r);
  const hay = (r) => [r.name_ko, r.name_ja, r.name_en, PREF[r.slug.split('-')[1]]?.[1]].join(' ').toLowerCase();
  const total = (r) => Object.values(r.count).reduce((a, b) => a + b, 0);
  const blocks = AREAS.map(([area, areaKo]) => {
    const prefs = Object.keys(PREF).filter((p) => PREF[p][2] === area && byPref[p]);
    const inner = prefs.map((p) => `<li data-pref><h3>${esc(PREF[p][1])}</h3><p>${byPref[p].sort((a, b) => (a.parent ? 1 : 0) - (b.parent ? 1 : 0) || total(b) - total(a)).map((r) => `<a class="chip" href="${BASE}/r/${r.slug}/" data-find="${esc(hay(r))}">${esc(r.name_ko)}</a>`).join('')}</p></li>`).join('');
    return `<section class="area" data-area><h2>${areaKo}</h2><ul>${inner}</ul></section>`;
  }).join('');
  const title = `일본 동네 ${regions.length}곳에서 고르기 | 식권 자판기`;
  const desc = `후쿠오카, 오사카, 도쿄, 교토, 삿포로, 나하까지 일본 동네 ${regions.length}곳. 동네나 가게 이름으로 찾으면 일본어로 물었을 때 AI가 추천한 식당, 카페, 온천이 나와요. 출처 GenRank.com`;
  const body = `<section class="sec sec-first"><h1>어느 동네에서 드세요?</h1>
<div class="finds"><div><label for="find-region">동네 이름</label><input class="find" id="find-region" type="search" placeholder="난바, 梅田, sapporo" autocomplete="off" data-find-region></div><div><label for="find-shop">가게 이름</label><input class="find" id="find-shop" type="search" placeholder="이치란, 一蘭, 킷사" autocomplete="off" data-find-shop></div><button class="btn" type="button" data-near>내 주변 찾기</button></div>
<p class="notice" data-region-empty hidden>그 이름의 동네는 아직 없어요. GenRank.com이 측정하는 일본 동네는 ${regions.length}곳이에요.</p>
<p class="notice" data-shop-state hidden></p><ul class="rows" data-shop-hits></ul></section>
<div class="two two-map sec"><div>${blocks}</div><div class="map-side">${standMap('map-regions')}${mapKey}${from(DINING)}</div></div>`;
  await put('regions', page({ title, desc, url: url('/regions/'), image: og('regions'), c }, body), 0.7);
  ogJobs.push({ out: 'regions', kind: 'home', title: `일본 동네 ${regions.length}곳`, sub: '일본어로 물으면 나오는 집', keys: ['하카타', '난바', '신주쿠', '삿포로', '교토역', '나하', '센다이', '히로시마'].map((k, i) => { const r = regions.find((x) => x.name_ko === k); return [k, r?.name_ja || '', ['niku', 'meshi', 'yo', 'umi', 'cha', 'sake', 'niku', 'men'][i]]; }) });
}

// ── 알아낸 것 ──
{
  const row = (leaf) => facts.silent[leaf];
  const P = PANELS;
  const silentTbl = `<div class="scroll"><table class="tbl"><thead><tr><th>답에 적힌 것</th>${P.map((p) => `<th class="n">${WHAT[p.leaf]}</th>`).join('')}</tr></thead><tbody>${[...SPOKEN, ...SILENT].map((t) => `<tr><td>${esc(t.ko)}</td>${P.map((p) => { const n = row(p.leaf).terms[t.id].n; return `<td class="n">${num(n)}번<small>${share(n, row(p.leaf).mentions)}</small></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
  const says = (id, k = 3) => D.terms[id].ex.slice(0, k).map((e) => `<li><q lang="ja">${esc(e.text)}</q><span>${rlink(e.region)}, ${esc(aiName(e.ai))} ${ask(DINING, e.region)}</span></li>`).join('');
  const agreeTbl = `<div class="scroll"><table class="tbl"><thead><tr><th>함께 추천한 AI</th>${P.map((p) => `<th class="n">${WHAT[p.leaf]}</th>`).join('')}</tr></thead><tbody>${[1, 2, 3, 4, 5, 6].filter((k) => P.some((p) => facts.agree[p.leaf].dist[k])).map((k) => `<tr><td>${k}곳</td>${P.map((p) => { const a = facts.agree[p.leaf], n = a.dist[k] || 0; return `<td class="n">${num(n)}곳<small>${share(n, a.shops)}</small></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
  const dishes = facts.nation['places-dining'].buttons.filter((x) => BUTTON[x[0]].re).slice(0, 14), maxN = dishes[0][1];
  const western = ['italian', 'french', 'yoshoku', 'steak', 'hotel', 'kakkoku', 'cafe'];
  const bars = `<ul class="bars">${dishes.map(([id, n]) => `<li><a href="${BASE}/d/${id}/">${esc(BUTTON[id].ko)}</a><span><i class="paper-${western.includes(id) ? 'yo' : 'umi'}" style="width:${((n / maxN) * 100).toFixed(1)}%"></i></span><b>${num(n)}</b></li>`).join('')}</ul><p class="bar-key"><i class="paper-yo"></i> 서양식 <i class="paper-umi"></i> 일본·아시아 음식</p>`;
  const most = BUTTON[dishes[0][0]].ko, ra = dishes[0][0] === 'ramen' ? null : dishes.find((x) => x[0] === 'ramen')?.[1];
  const known = [...K.names].sort((a, b) => b.answers - a.answers), never = known.filter((k) => !k.answers).length;
  const title = `이치란은 일본어 답 ${num(K.answers)}편 중 ${ichiran.answers}편 | 식권 자판기`;
  const desc = `한국 여행자에게 낯익은 이름 ${known.length}개를 일본어로 물은 AI의 식당 답 ${num(K.answers)}편에서 찾아봤어요. 식당의 ${pct(A.one, A.shops)}%는 AI 한 곳만 추천했고, 쉬는 날을 알려 준 건 ${D.terms.teikyu.n}번뿐이에요. 출처 GenRank.com`;
  const top = facts.standout[0];
  const body = `<article class="read"><h1>답을 세어 알아낸 것</h1>
<p>GenRank.com이 일본어로 물어 모은 답 가운데 동네 ${ed.counts.regions}곳의 식당, 카페, 온천 질문 ${ed.counts.questions}개, 답 ${num(ed.counts.answers)}편을 세었어요. 아래 숫자는 우리가 센 것이고 GenRank.com의 점수나 순위가 아니에요. ${src}</p>

<section id="known"><h2>낯익은 이름은 거의 안 나와요</h2>
<p class="big"><b>${num(K.answers)}편 중 ${ichiran.answers}편</b>일본어로 물은 식당 답 가운데 이치란이 나온 답</p>
<p>한국 여행자에게 낯익은 이름 ${known.length}개를 우리가 골라 찾아봤어요. ${never ? `${never}개는 한 번도 나오지 않았고, ` : ''}가장 많이 나온 ${esc(known[0].ko)}도 ${known[0].answers}편이에요. 전등 하나가 답 한 편이에요. 이름을 눌러 보세요.</p>
${lamps(K, c)}
<p>적게 나온다고 맛이 없다는 뜻은 아니에요. 질문이 ‘추천 레스토랑’이라 체인점은 원래 잘 안 나와요.</p>
<div class="scroll"><table class="tbl"><thead><tr><th>이름</th><th class="n">나온 답</th><th>GenRank.com의 그 답</th></tr></thead><tbody>${known.map((k) => `<tr><td>${esc(k.ko)} ${ja(k.ja)}</td><td class="n">${k.answers}편</td><td>${k.regions.slice(0, 8).map((s) => (byslug.has(s) ? `<a href="${grQuestion(`${DINING}--${s}`)}" rel="noopener">${esc(nameOf(s))}</a>` : esc(s))).join(', ') || '없음'}${k.regions.length > 8 ? ` 외 ${k.regions.length - 8}곳` : ''}</td></tr>`).join('')}</tbody></table></div>${from(DINING)}</section>

<section id="standout"><h2>세기만 했는데 향토 음식 지도가 나왔어요</h2>
<p class="big"><b>${Math.round(top.lift)}배</b>${esc(nameOf(top.region))} 답에서 ${esc(BUTTON[top.id].ko)}가 나온 비율, 전국 평균 대비</p>
${standMap('map-facts')}${mapKey}
<p>동네마다 그 음식이 차지하는 비율을 전국 평균으로 나눴어요. 세 집 이상이고 두 배가 넘는 음식 가운데 가장 큰 것이 자판기의 큰 버튼이 돼요.</p>${from(DINING)}</section>

<section id="word"><h2>‘레스토랑’이라고 물으면 ${esc(most)}${josa(most, '이', '가')} 가장 많아요</h2>
<p class="big"><b>${num(maxN)}집</b>${esc(most)}${ra ? `. 라멘은 ${num(ra)}집` : ''}</p>
<p>GenRank.com의 질문은 ${ja('「博多でおすすめのレストランは？」')}처럼 생겼어요. 음식 이름을 넣지 않고 묻는 말이라 라멘집이나 우동집은 뒤로 밀리고, 서양 음식점이 앞에 나와요. 그래서 답을 그대로 늘어놓지 않고 음식 버튼으로 다시 나눴어요.</p>
${bars}${from(DINING)}</section>

<section id="silent"><h2>쉬는 날은 거의 알려 주지 않아요</h2>
<p class="big"><b>${D.terms.teikyu.n}번</b>식당을 ${num(D.mentions)}번 소개하는 동안 쉬는 날을 말한 횟수</p>
<p>값은 ${pct(D.terms.yosan.n, D.mentions)}%, 역에서 걷는 시간은 ${pct(D.terms.toho.n, D.mentions)}%가 적어 줘요. 하지만 문 앞에서 필요한 쉬는 날, 현금만 받는지, 외국어 메뉴가 있는지는 거의 없어요. 그래서 식권마다 지도 단추를 두고, 점원에게 물어볼 말을 넣었어요.</p>
${silentTbl}
<h3>드물게 쉬는 날을 알려 준 답</h3><ul class="says">${says('teikyu')}</ul>${from(...LEAVES)}</section>

<section id="agree"><h2>여러 AI가 함께 추천한 식당은 드물어요</h2>
<p class="big"><b>${pct(A.one, A.shops)}%</b>식당 ${num(A.shops)}곳 중 AI 한 곳만 추천한 집</p>
${agreeTbl}
<p>AI 네 곳 이상이 함께 추천한 집은 식당이 ${A.four}곳, 카페가 ${facts.agree['places-cafes'].four}곳, 온천·목욕탕이 ${facts.agree['places-bathhouses'].four}곳이에요. AI 하나에만 물으면 우연히 나온 집일 수 있어서, 자판기는 여러 AI가 추천한 식권부터 내줘요.</p>
<h3>AI 네 곳 이상이 추천한 식당</h3><ul class="rows">${A.top.map((t) => `<li><a href="${BASE}/shop/${t.id}/"><b>${tname(shopsAll.find((x) => x.id === t.id) || t)}</b><span>${esc(nameOf(t.region))}, AI ${t.n}곳</span></a>${seen(shopsAll.find((x) => x.id === t.id) || t)}</li>`).join('')}</ul>${from(...LEAVES)}</section>

${AG ? `
<section id="again"><h2>같은 질문인데 ${AG['places-dining'].kept * 2 < AG['places-dining'].now ? '식당이 절반 넘게 바뀌었어요' : '이만큼 다시 나왔어요'}</h2>
<p class="big"><b>${pct(AG['places-dining'].kept, AG['places-dining'].now)}%</b>이번에 나온 식당 중 지난번에도 나온 집</p>
<p>${monthDay(AG.from)} 주와 ${monthDay(AG.to)} 주 측정을 견준 결과예요. 카페는 ${pct(AG['places-cafes'].kept, AG['places-cafes'].now)}%, 온천·목욕탕은 ${pct(AG['places-bathhouses'].kept, AG['places-bathhouses'].now)}%가 다시 나왔어요. 두 번 다 나온 집은 식권에 표시했어요.</p>${from(...LEAVES)}</section>` : ''}
</article>`;
  await put('facts', page({ title, desc, url: url('/facts/'), image: og('facts'), c }, body), 0.9);
  ogJobs.push({ out: 'facts', kind: 'fact', title: `${num(K.answers)}편 중 ${ichiran.answers}편`, sub: '일본어로 물은 식당 답에 이치란이 나온 수', at: ichiran.at, all: K.answers });
}

// ── 만든 방법과 한계 ──
{
  const title = '만든 방법과 한계 | 식권 자판기';
  const desc = `GenRank.com API로 받은 일본어 답 ${num(ed.counts.answers)}편이 식권 ${num(ed.counts.shops)}장이 되기까지, 어떤 규칙을 썼고 무엇을 믿으면 안 되는지 적었어요.`;
  const body = `<article class="read"><h1>만든 방법과 한계</h1>
<section><h2>누구를 위한 자판기인가요</h2><p>일본에서 저녁 먹을 집을 정해야 하는 여행자요. 숙소를 나서기 전에 동네와 음식을 골라 식권을 뽑고, 가게 문 앞에서 점원에게 보여주면 돼요. 일본어를 모르면 일본어로 묻기도, 답을 읽기도 어려우니 일본어로 물은 답을 한국어 버튼으로 바꿨어요.</p></section>
<section><h2>식권은 이렇게 만들어요</h2><ol class="steps"><li>GenRank.com이 매달 1일 일본에서 AI ${ed.ais.length}곳에 일본어로 물은 답을 API로 받아요. 동네 ${ed.counts.regions}곳, 질문 ${ed.counts.questions}개예요. 식당 질문은 ${ja('「博多でおすすめのレストランは？」')} 꼴이고 동네 이름만 바뀌어요.</li><li>답에서 가게 하나를 소개한 부분만 떼어 음식, 값, 역, 여는 때를 규칙으로 읽어요. 못 읽으면 비워 둬요. AI에게 요약이나 번역을 시키지 않아요.</li><li>음식 낱말로 버튼 ${BUTTONS.filter((b) => b.re).length}개에 나눠 담아요. 낱말 목록은 미리 정해 두었고, 어느 버튼에 들어갈지는 답의 글이 정해요.</li><li>여러 AI가 추천한 집부터, 같으면 답에서 먼저 나온 집부터 내줘요.</li></ol></section>
<section><h2>믿으면 안 되는 것</h2><ul class="dots"><li>AI가 추천했다는 건 맛있다는 뜻이 아니에요. 답에 이름이 나왔다는 뜻이에요.</li><li>문을 닫았거나 이름이 바뀐 가게가 섞여 있을 수 있어요. 값과 여는 때도 옛날 것일 수 있어요. 가기 전에 지도를 꼭 확인하세요.</li><li>질문 하나에 AI마다 답이 하나씩이라, 다시 물으면 다른 집이 나올 수 있어요.</li><li>일본 자료는 한 달에 한 번 새로 나와요. 지금 자료는 ${esc(edText)}이에요.</li><li>가게 이름의 한글 읽기는 낱말표에 있는 글자와, 서로 다른 답 두 편 이상이 똑같이 적은 읽는 법만 써요. 모르는 한자가 남으면 일본어로만 보여 드려요. 메뉴도 낱말표로 끝까지 풀리는 것만 우리말로 적었어요.</li><li>낱말표와 점원에게 보여주는 일본어 문장은 AI 도구(Claude)로 만들었어요. 일본어를 모어로 쓰는 사람의 확인은 아직 받지 못했어요. 알레르기가 심하면 화면만 믿지 말고 가게에 꼭 다시 확인하세요.</li></ul></section>
<section><h2>쓴 자료</h2>
<h3>GenRank.com API v2, 일본 지수</h3><ul class="dots"><li><code>/runs</code> 새 측정이 끝났는지 날마다 확인해요.</li><li><code>/regions</code>, <code>/models</code> 측정하는 동네와 AI 목록이에요.</li><li><code>/questions/results</code>, <code>/questions/{slug}/results</code> 이번 측정과 지난 측정의 답이에요.</li></ul>
<p>답 전체는 싣지 않아요. 가게마다 한 문장만 따오고, 나머지는 GenRank.com 링크로 볼 수 있게 했어요. API 열쇠는 자료를 받을 때만 쓰고 사이트에는 들어 있지 않아요.</p>
<h3>함께 쓴 자료</h3><ul class="dots"><li>환율: 유럽중앙은행 고시(frankfurter.dev)</li><li>일본 공휴일: 일본 내각부 공개 자료</li><li>동네 위치: GeoNames(CC BY 4.0)</li><li>지도 바탕: Natural Earth</li><li>글꼴: IBM Plex Sans KR, 갈무리(모두 OFL)</li></ul></section>
<section><h2>AI마다 답한 수</h2><div class="scroll"><table class="tbl"><thead><tr><th>AI</th><th class="n">답한 질문</th><th class="n">추천한 가게</th></tr></thead><tbody>${facts.ai.map((a) => `<tr><td>${esc(a.name)}</td><td class="n">${a.answered}/${a.asked}</td><td class="n">${num(a.shops)}</td></tr>`).join('')}</tbody></table></div></section>
<section><h2>만든 사람</h2><p>네 사람이 만든 GenRank.com 개발·영상 공모전 2027 출품작이에요. GenRank.com이 만들거나 보증한 서비스가 아니에요.${REPO ? ` 코드는 <a href="${esc(REPO)}" rel="noopener">GitHub</a>에 있어요.` : ''}</p></section></article>`;
  await put('about', page({ title, desc, url: url('/about/'), image: og('home'), c }, body), 0.5);
}

// ── 내 식권, 없는 쪽 ──
{
  const body = `<section class="sec sec-first"><h1>내 식권</h1><p>담아 둔 식권은 이 휴대폰에만 남아요. 로그인은 없고 인터넷이 끊겨도 열려요.</p>
<p class="notice" data-book-state hidden></p><div class="book" data-book></div>
<div data-book-empty hidden><p>아직 담은 식권이 없어요. 자판기에서 식권을 뽑고 ‘담기’를 눌러 보세요.</p><p><a class="btn btn-red" href="${BASE}/">자판기로</a></p></div></section>
<section class="sec"><h2>다녀온 곳</h2><p>‘다녀왔어요’를 누르면 식권이 반으로 찢겨 여기에 남아요.</p><div class="book" data-stubs></div>
<noscript><p>내 식권은 자바스크립트를 켜야 볼 수 있어요. 자판기와 식권은 꺼져 있어도 볼 수 있어요.</p></noscript></section>`;
  await put('wallet', page({ title: '내 식권 | 식권 자판기', desc: '식권 자판기에서 담은 식권을 모아 봐요. 갈 날을 정하면 일본 공휴일인지 알려 주고, 새 자료에도 그 집이 나오는지 알려 줘요.', url: url('/wallet/'), image: og('home'), c, noindex: true }, body), 0);
  await writeFile(path.join(OUT, '404.html'), page({ title: '없는 쪽이에요 | 식권 자판기', desc: '찾는 쪽이 없어요.', url: url('/404.html'), image: og('home'), c, noindex: true }, `<section class="sec sec-first"><h1>품절이에요 ${ja('売切')}</h1><p>주소가 틀렸거나, 새 자료에서 그 가게가 빠졌어요.</p><p><a class="btn btn-red" href="${BASE}/">자판기로</a> <a class="btn" href="${BASE}/regions/">동네 고르기</a></p></section>`));
}

// ── 화면이 받아 쓰는 자료 ──
await mkdir(path.join(OUT, 'data'), { recursive: true });
await writeFile(path.join(OUT, 'data', 'regions.json'), JSON.stringify(regions.map((r) => ({ s: r.slug, ko: r.name_ko, ja: r.name_ja, lat: geo[r.slug]?.lat ?? null, lon: geo[r.slug]?.lon ?? null }))));
await copyFile(path.join(ROOT, FROM, 'index.json'), path.join(OUT, 'data', 'index.json'));
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
await writeFile(path.join(OUT, 'data', 'calendar.json'), JSON.stringify({ yearend: holidays.yearend, ko: holidays.ko, days: Object.fromEntries(Object.entries(holidays.days).filter(([d]) => d >= `${today.slice(0, 4)}-01-01`)) }));

// ── 꾸밈, 동작, 아이콘, 색인 ──
await cp(path.join(ROOT, 'public'), OUT, { recursive: true }).catch(() => {});
await writeFile(path.join(OUT, 'style.css'), css);
// 점원에게 보여 줄 말은 인터넷이 끊겨도 떠야 해서 app.js 안에 넣는다
const appJs = await readFile(path.join(ROOT, 'src/ui/app.js'), 'utf8');
if (!appJs.includes('/*WORDS*/null')) throw new Error('app.js 에 /*WORDS*/null 자리가 없습니다.');
await writeFile(path.join(OUT, 'app.js'), appJs.replace('/*WORDS*/null', JSON.stringify({ scenes: SCENES, people: PEOPLE, avoid: AVOID, panel: Object.fromEntries(BUTTONS.map((b) => [b.id, [PANEL[b.leaf].id, b.ko, b.ja, unit(b.leaf)]])) })));
await writeFile(path.join(OUT, 'sw.js'), (await readFile(path.join(ROOT, 'src/ui/sw.js'), 'utf8')).replaceAll('__V__', v).replaceAll('__BASE__', BASE));
await writeFile(path.join(OUT, 'manifest.webmanifest'), JSON.stringify({ name: '식권 자판기', short_name: '식권', description: '일본어로 물어 찾은 일본 맛집을 식권으로', start_url: `${BASE}/`, scope: `${BASE}/`, display: 'standalone', background_color: '#ffffff', theme_color: '#ffffff', lang: 'ko', icons: [{ src: `${BASE}/icon-192.png`, sizes: '192x192', type: 'image/png' }, { src: `${BASE}/icon-512.png`, sizes: '512x512', type: 'image/png' }, { src: `${BASE}/icon.svg`, sizes: 'any', type: 'image/svg+xml' }] }));
await writeFile(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${url('/sitemap.xml')}\n`);
await writeFile(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `<url><loc>${url(p.loc)}</loc><lastmod>${(ed.fetched_at || '').slice(0, 10)}</lastmod><priority>${p.prio}</priority></url>`).join('\n')}\n</urlset>\n`);
await writeFile(path.join(OUT, '.nojekyll'), '');
await mkdir(path.join(ROOT, '.cache'), { recursive: true });
await writeFile(path.join(ROOT, '.cache', 'og-jobs.json'), JSON.stringify(ogJobs));
console.log(`site/: 쪽 ${num(pages.length)}개 (동네 ${regions.length}, 가게 ${num(shopPages.length)}, 음식 ${BUTTONS.filter((b) => b.re).length}), 공유 그림 ${num(ogJobs.length)}장 예정. ${edText}`);
