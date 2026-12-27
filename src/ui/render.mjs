// 화면 조각. build.mjs 가 자료를 넣어 HTML 로 만든다. 본문은 모두 첫 HTML 에 들어 있고, app.js 는 누르는 동작만 맡는다.
import { BUTTON, BUTTONS, PANELS, WHAT } from '../dict/buttons.mjs';
import { LABELS, MUST, SEX, WHO, sayOf } from '../dict/labels.mjs';
import { prefOf } from '../dict/pref.mjs';
import { canOrder } from '../dict/dishes.mjs';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const num = (n) => Number(n).toLocaleString('ko-KR');
/** 일본어 토막. 짧은 낱말은 줄 끝에서 갈라지지 않게 묶는다 */
export const ja = (s) => `<span lang="ja"${String(s).length <= 8 ? ' class="nb"' : ''}>${esc(s)}</span>`;
const LABEL = Object.fromEntries(LABELS.map((l) => [l.id, l])), MUSTS = Object.fromEntries(MUST.map((m) => [m.id, m]));
export const PANEL = Object.fromEntries(PANELS.map((p) => [p.leaf, p]));
export const unit = (leaf) => (leaf === 'places-bathhouses' ? '곳' : '집');
/** 받침이 있으면 앞의 것, 없으면 뒤의 것: josa('소바', '이', '가') -> 가 */
export const josa = (w, a, b) => { const c = String(w).replace(/[^가-힣0-9A-Za-z]+$/, '').slice(-1).charCodeAt(0) - 0xac00; return c >= 0 && c < 11172 ? (c % 28 ? a : b) : b; };

export const GR = 'https://www.genrank.com/ko-kr';
export const grEntity = (slug) => `${GR}/e/${encodeURIComponent(slug)}`;
export const grQuestion = (slug) => `${GR}/q/${slug}`;
export const grCategory = (leaf) => `https://www.genrank.com/ja-jp/c/${leaf}`; // 일본 지수의 종류별 쪽은 ja-jp 아래에 있다
/** 숫자 바로 옆에 다는 작은 링크. 그 숫자를 센 GenRank.com 의 질문이나 가게 쪽으로 간다 */
export const origin = (href, what) => `<a class="gr" href="${esc(href)}" rel="noopener" aria-label="원문, GenRank.com에서 ${esc(what)} 보기">원문</a>`;
export const mapUrl = (name, region) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${region.name_ja}`)}`;

/** 판 이름: GenRank.com 이 부르는 대로 측정을 마친 날짜로 적고, 측정한 주를 함께 적는다 */
export function editionText(ed) {
  const w = ed.week.split('-').map(Number);
  const week = `${w[1]}월 ${w[2]}일 주 측정`;
  if (!ed.run_completed_at) return `${w[0]}년 ${week}`;
  const d = new Date(new Date(ed.run_completed_at).getTime() + 9 * 3600e3);
  return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 판(${week})`;
}
export function wonText(yen, rate) {
  const v = Math.round((yen * rate) / 100) * 100;
  if (v < 10000) return `${num(v)}원`;
  const man = Math.floor(v / 10000), rest = v % 10000;
  return rest ? `${num(man)}만 ${num(rest)}원` : `${num(man)}만 원`;
}
export function budgetText(b, rate) {
  if (!b) return null;
  const end = b.upto ? ' 이하' : b.open ? '부터' : '', one = b.lo === b.hi;
  return { yen: one ? `¥${num(b.lo)}${end}` : `¥${num(b.lo)}~${num(b.hi)}`, won: one ? `약 ${wonText(b.lo, rate)}` : `약 ${wonText(b.lo, rate)}~${wonText(b.hi, rate)}` };
}
const NEAR = { 直結: (s) => `${s}과 바로 이어져요`, すぐ: (s) => `${s} 바로 앞`, 前: (s) => `${s} 앞`, 近く: (s) => `${s} 근처` };
export function accessText(a) {
  if (!a) return null;
  const st = a.station ? (a.ko ? `${esc(a.ko)}(${ja(a.station)})` : ja(a.station)) : '';
  if (a.min != null) return `${st || (a.bus ? '버스 정류장' : '가까운 역')}에서 걸어서 ${a.min}분`;
  return st ? (NEAR[a.near] || NEAR['近く'])(st) : null;
}
/** 2026-11-29 -> 11월 29일 */
export const monthDay = (iso) => { const [, m, d] = iso.split('-').map(Number); return `${m}월 ${d}일`; };
export const kindText = (t) => t.tags.map((id) => BUTTON[id]).filter(Boolean);
/** 자판기 주소. GenRank.com 의 질문 하나가 쪽 하나다: /r/동네/ 는 식당, /r/동네/cafe/ 는 카페, /r/동네/bath/ 는 사우나·목욕탕 */
export const SUB = { 'places-dining': '', 'places-cafes': 'cafe/', 'places-bathhouses': 'bath/' };
export const machinePath = (slug, leaf) => `/r/${slug}/${SUB[leaf]}`;
/** 식권 주소: AI 두 곳 이상이 추천한 집은 쪽이 따로 있고, 나머지는 동네 자판기 안의 자리로 간다 */
export const ticketPath = (t) => (t.n >= 2 ? `/shop/${t.id}/` : `${machinePath(t.region, t.leaf)}#${t.tags[0]}/${t.id}`);

const FIRM = { Google: '구글' };
/** 추천한 AI 가 모두 한 회사 것이면 그렇다고 적는다. 구글 것이 셋이라 'AI 3곳'이 세 회사라는 뜻은 아니다 */
const sameFirm = (t, c) => { const f = [...new Set(t.ai.map((i) => c.ed.ais[i].provider))]; return t.n > 1 && f.length === 1 ? ` (모두 ${FIRM[f[0]] || f[0]} AI예요)` : ''; };
const mustOf = (t) => (t.must || []).map((id) => sayOf(id, t.word?.[id]));
/** 띠에 적는 근거의 크기: 이 가게를 말한 답 몇 편 가운데 몇 편이 그렇게 적었나. 다른 동네 답에서 옮겨 적은 것은 어느 동네 답인지 적는다 */
const toldBy = (t, id, c) => { const kin = t.kin?.find((k) => k.id === id); if (kin) return kin.past ? `${c.lastDay} 답` : `${c.region(kin.region)?.name_ko || ''} 답`; const n = t.by?.[id]; return !n ? '' : t.told === 1 ? '답 한 편' : n === t.told ? `답 ${n}편 모두` : `답 ${t.told}편 중 ${n}편`; };
/** 빼고 뽑기: 모르고 가면 돌아서는 집을 미리 빼는 단추. 한 번 고르면 다른 동네에서도 그대로다. 첫 단추(her)는 거꾸로 여성도 들어간다고 적힌 곳만 남긴다 */
export const SIFT = [['her', '여성도 되는 곳만', null], ['men', '남성 전용', ['men', 'mensister']], ['days', '여성 요일제', ['ladiesday', 'byday']], ['women', '여성 전용', ['women']], ['age', '나이 제한', ['age']], ['booking', '예약 필수', ['booking']], ['cash', '현금만', ['cash']]];
const forHer = (t) => !!t.who || !!t.must?.some((id) => id === 'women' || id === 'mixedw');
const siftOf = (t) => SIFT.filter(([k, , ids]) => (k === 'her' ? t.leaf === 'places-bathhouses' && !forHer(t) : ids.some((id) => t.must?.includes(id)))).map(([k]) => k);
/** 요일과 시간, 값과 단위는 줄이 바뀔 때 떨어지지 않게 묶는다 */
const tie = (s) => esc(s).replace(/([가-힣·]) (?=\d)/g, '$1&nbsp;');
const top = (t, c) => { const main = kindText(t)[0]; return `<p class="tk-top paper-${main?.paper || 'meshi'}"><span lang="ja">食券</span><b>${esc(main?.ko || '')}</b><span class="tk-where">${esc(c.region(t.region).name_ko)}</span></p>${t.must?.length ? `<p class="tk-must">${t.must.map((id) => `<span>${esc(sayOf(id, t.word?.[id]))} <i lang="ja">${esc(t.word?.[id] || MUSTS[id].ja)}</i>${toldBy(t, id, c) ? ` <small>${esc(toldBy(t, id, c))}</small>` : ''}</span>`).join(' ')}</p>` : ''}`; };
/** 따온 문장에서 문 앞 조건을 말한 낱말에 표시를 한다. 일본어를 몰라도 어느 말이 근거인지 보인다 */
const marked = (q, t) => { for (const id of t.must || []) { const m = MUSTS[id].re.exec(q); if (m) return `${esc(q.slice(0, m.index))}<mark>${esc(m[0])}</mark>${esc(q.slice(m.index + m[0].length))}`; } return esc(q); };
const nameHtml = (t) => (t.read ? `${esc(t.read)}<small><span lang="ja">${esc(t.name)}</span>${t.guess ? ' <i>읽기는 짐작이에요</i>' : ''}</small>` : `<span lang="ja">${esc(t.name)}</span>`);
const yenHtml = (b, rate) => { const x = budgetText(b, rate); return `${x.yen} <span class="won" data-lo="${b.lo}" data-hi="${b.hi}">${x.won}</span>`; };
/** 값 한 줄. 점심과 저녁을 따로 적은 답이 있으면 나눠 적는다 */
export const priceText = (t, rate) => (t.meals ? `점심 ${budgetText(t.meals.day, rate).yen}, 저녁 ${budgetText(t.meals.night, rate).yen}` : t.budget ? budgetText(t.budget, rate).yen : '');

/** 답에 이름만 나온 집. 가게 이름에만 음식 이름이 있는 집도 여기에 든다 */
const nameOnly = (t) => !t.quotes.length && !t.quote0 && !t.menu0 && !t.kin?.length && !t.must?.length && !(t.dish || []).some((d) => d[1]) && !(t.budget || t.meals || accessText(t.access) || t.hours || t.differ || t.closed || t.pause || t.menu.length || t.labels.some((id) => LABEL[id]));
/** 식권 한 장. all 이면 AI 마다 한 문장씩 모두 보인다(가게 쪽) */
export function ticket(t, c, { all = false, heading = 'h3' } = {}) {
  const region = c.region(t.region), main = kindText(t)[0];
  const b = budgetText(t.budget, c.fx.rate), acc = accessText(t.access);
  const labels = t.labels.map((id) => LABEL[id]?.ko).filter(Boolean);
  const ais = t.ai.map((i) => c.ed.ais[i].name).join(', ');
  const rest = !t.closed ? '' : /(?:요일|공휴일)$/.test(t.closed) ? `${t.closed}에 쉼` : t.closed === '정해진 요일 없음' ? '쉬는 날은 그때그때 다름' : t.closed;
  // 답이 「」로 묶어 적은 메뉴가 먼저, 그다음은 답에 나온 음식 이름(목욕은 시설 이름). 같은 음식을 두 번 적지 않는다
  const menus = t.menu0 || t.menu, dish = [...new Set([...(t.dish0 || []), ...(t.dish || []).map(([id]) => id)])].map((id) => BUTTON[id]).filter((d) => d && !menus.some((m) => d.re.test(m.ja))).slice(0, 6), bath = t.leaf === 'places-bathhouses';
  const menu = menus.map((m) => (m.ko ? `<span class="mn">${esc(m.ko)} <small lang="ja">${esc(m.ja)}</small></span>` : `<span class="mn" lang="ja">${esc(m.ja)}</span>`)).join('') + (dish.length ? `<span class="mn">${dish.map((d, i) => `${c.hasDish(d.id) ? `<a href="${c.base}/d/${d.id}/">${esc(d.ko)}</a>` : esc(d.ko)} <small lang="ja">${esc(d.ja)}${i < dish.length - 1 ? ',' : ''}</small>`).join(' ')}</span>` : '');
  const time = (t.differ ? `답마다 달라요${[...t.differ, rest].filter(Boolean).map((h) => `<span class="alt">${tie(h)}</span>`).join('')}` : tie([t.hours, rest].filter(Boolean).join(', '))) + (t.pause ? `<span class="alt">청소 시간 ${esc(t.pause)}</span>` : '');
  const told = [
    t.meals ? `<div><dt>값</dt><dd><span class="alt">점심 ${yenHtml(t.meals.day, c.fx.rate)}</span><span class="alt">저녁 ${yenHtml(t.meals.night, c.fx.rate)}</span></dd></div>` : b ? `<div><dt>값</dt><dd>${yenHtml(t.budget, c.fx.rate)}</dd></div>` : '',
    acc ? `<div><dt>가는 길</dt><dd>${acc}</dd></div>` : '',
    time ? `<div><dt>여는 때</dt><dd>${time}</dd></div>` : '',
    menu ? `<div><dt>${bath ? '있는 것' : '메뉴'}</dt><dd>${menu}</dd></div>` : '',
    labels.length ? `<div><dt>이런 집</dt><dd>${esc(labels.join(', '))}</dd></div>` : '',
  ].join('');
  const say = (q, whose) => `<figure class="tk-say"><blockquote lang="ja">${marked(q.ja, t)}</blockquote><figcaption>${whose} ${esc(q.by || c.ed.ais[q.ai].name)}의 답에서 <button type="button" class="link" data-tr>우리말로 보기</button></figcaption></figure>`.replace('<figcaption> ', '<figcaption>');
  const asked = (region) => { const at = region ? c.region(region)?.name_ko || '' : ''; return region ? `${esc(at)}${josa(at, '을', '를')} 물었을 때` : `${c.lastDay}에 물었을 때`; };
  const quotes = (all ? t.quotes : t.quotes.slice(0, 1)).map((q) => say(q, '')).join('') + (t.quote0 ? say(t.quote0, asked(t.from.quote === 'past' ? null : t.from.quote)) : '') + (t.kin || []).filter((q, i, l) => l.findIndex((x) => x.ja === q.ja) === i).map((q) => say(q, asked(q.past ? null : q.region))).join('');
  const words = t.gloss.filter((g) => !(g.mean === g.ko && kindText(t).some((k) => k.ko === g.ko)) && ![...menus, ...dish].some((m) => m.ko && m.ja === g.ja)); // 버튼 이름과 같은 낱말(サウナ 사우나), 바로 위 메뉴에 우리말로 적은 낱말은 풀지 않는다
  const gloss = words.length && (t.quotes.length || t.quote0) ? `<p class="tk-gloss">${words.map((g) => `<span>${ja(g.ja)} ${esc(g.ko)}${g.mean === g.ko ? '' : `, ${esc(g.mean)}`}</span>`).join(' ')}</p>` : '';
  const bare = nameOnly(t);
  // 목욕 쪽은 누가 들어가는지를 늘 적는다. 답에 말이 없으면 없다고 적어야 남성 전용인 줄 모르고 가지 않는다.
  // 동네 목욕탕(銭湯)은 식권을 세어 보니 남성 전용이 거의 없어서 남성 전용 이야기를 꺼내지 않는다
  const who = t.leaf === 'places-bathhouses' && !bare && !t.must?.some((m) => SEX.includes(m) || m === 'samesex') ? `<div><dt>남녀</dt><dd>${WHO[t.who]?.ko || `답에 없어요. ${t.tags.includes('sento') ? '' : '남성 전용일 수도 있으니 '}지도에서 먼저 확인하세요`}</dd></div>` : '';
  // 이번 답에 없어 이웃 동네나 지난 측정의 답에서 가져온 칸은 어느 답인지 표 아래에 적는다
  const cells = { who: who && '남녀', price: '값', access: '가는 길', hours: '여는 때', menu: bath ? '있는 것' : '메뉴', labels: '이런 집' }, srcs = {};
  for (const [k, cell] of Object.entries(cells)) if (cell && t.from?.[k]) (srcs[t.from[k]] ||= []).push(cell);
  const taken = Object.entries(srcs).map(([s, l]) => { const at = s === 'past' ? '' : c.region(s)?.name_ko || ''; return `${l.join(', ')}${josa(l.at(-1), '은', '는')} ${at ? `${esc(at)}${josa(at, '을', '를')} 물은 답` : `${c.lastDay} 답`}에서 가져왔어요.`; }).join(' ');
  const rows = who + told, no = siftOf(t);
  const data = { id: t.id, name: t.name, read: t.read || '', leaf: t.leaf, region: t.region, rko: region.name_ko, rja: region.name_ja, kind: main?.ko || '', menu: [...menus, ...dish.filter((d) => canOrder(d.id)).map(({ ko, ja: name }) => ({ ja: name, ko }))], ...(t.must?.length ? { must: mustOf(t), ask: t.must.includes('booking') ? 'walkin' : '' } : {}), url: ticketPath(t) };
  // 휴대폰에서 접혀 있을 때만 보이는 한 줄. 넘겨 보며 고를 때 쓴다
  const brief = [`AI ${t.n}곳 추천`, t.meals ? `점심 ${budgetText(t.meals.day, c.fx.rate).yen}` : b?.yen, t.access?.min != null ? `${t.access.ko || '역'} ${t.access.min}분` : ''].filter(Boolean).join(', ');
  return `<li class="ticket" id="t-${t.id}" data-tags="${t.tags.join(' ')}"${no.length ? ` data-no="${no.join(' ')}"` : ''}${bare ? ' data-bare' : t.thin ? ' data-thin' : ''}${t.same ? ` data-same="${t.same}"` : ''} data-t='${esc(JSON.stringify(data))}'>
${top(t, c)}
<div class="tk-body">
<${heading} class="tk-name">${nameHtml(t)}</${heading}>
<p class="tk-brief" aria-hidden="true">${esc(brief)}</p>
<p class="tk-ai"><b>AI ${t.n}곳이 추천</b> ${esc(ais)}${sameFirm(t, c)}</p>
${t.again && c.lastDay ? `<p class="tk-again">${c.lastDay} 측정의 답에도 나온 집이에요</p>` : ''}
${rows ? `<dl class="tk-rows">${rows}</dl>` : ''}${taken ? `<p class="tk-from">${taken}</p>` : ''}${bare ? `<p class="tk-bare">${t.lost ? '답에서 이 집 이야기를 찾아내지 못했어요. GenRank.com에서 답을 먼저 보세요.' : '답에 이름만 나온 집이에요. 지도에서 사진과 후기를 먼저 보세요.'}</p>` : ''}
${quotes}${gloss}
<p class="tk-foot"><a href="${esc(mapUrl(t.name, region))}" rel="noopener">지도에서 찾기</a> <a href="${esc(grEntity(t.slug))}" rel="noopener">GenRank.com에서 보기</a> <span>${esc(c.weekText)}</span></p>
</div>
</li>`;
}
/** 식권 윗부분만. 문 앞 조건이 어떻게 찍히는지 보기로 보여 줄 때 쓴다. re 는 근거 문장을 고르는 정규식 */
export function stub(t, c, re) {
  const q = t.quotes.find((x) => re.test(x.ja));
  return `<li class="ticket is-stub">${top(t, c)}<div class="tk-body"><h3 class="tk-name"><a href="${c.base}${ticketPath(t)}">${nameHtml(t)}</a></h3>${q ? `<figure class="tk-say"><blockquote lang="ja">${marked(q.ja, t)}</blockquote><figcaption>${esc(c.ed.ais[q.ai].name)}의 답에서 ${origin(grEntity(t.slug), t.read || t.name)}</figcaption></figure>` : ''}</div></li>`;
}

/** 그 동네에서 그 음식이 얼마나 두드러지는지. 전국 식권의 상당수가 한 동네에 몰려 있으면 배수보다 장수가 잘 와닿는다. 같은 집이 이웃한 두 동네의 답에 다 나올 수 있어 '집'이 아니라 '장'으로 센다 */
export const liftText = (n, lift, all) => (n === all ? `전국 식권 ${all}장 모두` : n / all >= 0.15 ? `전국 식권 ${all}장 중 ${n}장` : `전국 평균의 ${lift >= 10 ? Math.round(lift) : lift.toFixed(1)}배`);
const whyText = (n, lift, all) => (n === all ? `전국 ${all}장이 모두 여기` : n / all >= 0.15 ? `전국 ${all}장 중 ${n}장이 여기` : `전국 평균의 ${lift >= 10 ? Math.round(lift) : lift.toFixed(1)}배로 자주 나와요`);
/** 자판기 버튼. big 은 그 동네에서 유난히 자주 나온 것, small 은 한 집뿐인 것 */
export function key(bt, shops, lift, size, all) {
  const big = size === 'big', small = size === 'small';
  return `<button class="key paper-${bt.paper}${big ? ' is-big' : ''}" type="button" data-button="${bt.id}" aria-pressed="false" title="${esc(bt.gloss)}"><span class="key-ko">${esc(bt.ko)}</span>${small ? '' : `<span class="key-ja" lang="ja">${esc(bt.ja)}</span>`}${big ? `<span class="key-why">${whyText(shops, lift, all)}</span>` : ''}<span class="key-n">${shops}${unit(bt.leaf)}</span></button>`;
}

/** 식권 나오는 곳 */
export const tray = (tickets, { single = false } = {}) => `<div class="tray${single ? ' is-open' : ''}">
<p class="tray-bar"><span>나오는 곳 <small lang="ja">取出口</small></span><b data-tray-count>${single ? '식권 한 장' : ''}</b>${single ? '' : '<button type="button" class="tray-toggle" data-toggle aria-expanded="false">펼치기</button>'}</p>
<ol class="tickets">
${tickets}
</ol>
<div class="tray-acts"><button class="btn btn-red" type="button" data-show>점원에게 보여주기</button><a class="btn" data-map href="#" rel="noopener">지도</a><button class="btn" type="button" data-keep aria-pressed="false">담기</button><button class="btn" type="button" data-send>보내기</button>${single ? '' : '<button class="btn" type="button" data-prev>이전</button><button class="btn btn-next" type="button" data-next>다음<span> 식권</span></button>'}</div>
</div>`;

/** 자판기 한 대: 동네 하나, 질문 하나 */
export function machine(R, leaf, c, { home = false } = {}) {
  const [, prefKo] = prefOf(R.slug), Q = R.questions[leaf], shops = R.shops.filter((t) => t.leaf === leaf), list = R.buttons[leaf];
  const tabs = `<nav class="tabs" aria-label="무엇을 뽑을지">${PANELS.filter((p) => R.count[p.leaf]).map((p) => `<a href="${c.base}${machinePath(R.slug, p.leaf)}"${p.leaf === leaf ? ' aria-current="page"' : ''}>${p.ko}<span lang="ja">${p.ja}</span><i>${R.count[p.leaf]}</i></a>`).join('')}</nav>`;
  const stand = R.standout.find((s) => s.leaf === leaf)?.id, order = c.nation[leaf], other = (id) => id.startsWith('sonota');
  // 처음 켜 둘 버튼은 유난히 자주 나온 것. 거기 든 집에 값도 길도 메뉴도 없으면, 그런 것이 적힌 집이 있는 버튼 가운데 가장 많이 나온 것을 켠다
  const useful = (id) => shops.some((t) => t.tags.includes(id) && !t.thin && !nameOnly(t)), first = (stand && useful(stand) ? stand : list.find(([id]) => !other(id) && useful(id))?.[0]) || stand || list[0][0];
  const cut = ([id, n, lift], size) => key(BUTTON[id], n, lift, size, order[id]);
  const big = list.filter(([id]) => id === stand), many = list.filter(([id, n]) => id !== stand && n > 1), once = list.filter(([id, n]) => id !== stand && n === 1);
  const told = shops.filter((t) => !nameOnly(t)).length || shops.length; // 아무거나 버튼은 이름만 나온 집을 빼고 뽑는다(app.js 의 anything 과 같은 셈)
  const cells = big.length * 2 + many.length, fill = (k) => (cells % k ? k - (cells % k) : k); // 아무거나 버튼이 마지막 줄의 빈칸을 채운다
  const any = `<button class="key is-any" type="button" data-any style="${[2, 3, 4].map((k) => `--c${k}:${fill(k)}${fill(k) === k ? `;--h${k}:52px` : ''}`).join(';')}" title="무엇이 나올지는 자판기 마음. 이름만 나온 집은 빼요"><span class="key-ko">아무거나</span><span class="key-ja" lang="ja">おまかせ</span><span class="key-n">${told}${unit(leaf)}</span></button>`;
  // 이 동네 답에 한 번도 나오지 않은 것. 누르면 그것이 많이 나온 동네로 간다. 카페는 옆 자판기에 따로 있다
  const none = BUTTONS.filter((b) => b.leaf === leaf && b.re && order[b.id] && !(b.id === 'cafe' && R.count['places-cafes']) && !list.some((x) => x[0] === b.id)).sort((a, b) => order[b.id] - order[a.id]).slice(0, 4);
  const sold = none.length ? `<p class="sold"><span lang="ja">売切</span> 이 동네 답에 없는 것 ${none.map((b) => `<a href="${c.base}/d/${b.id}/">${esc(b.ko)}</a>`).join(' ')}</p>` : '';
  const answered = Q.answers.filter((a) => a.ok).length, H = home ? 'h2' : 'h1';
  const outs = SIFT.map(([k, ko]) => [k, ko, shops.filter((t) => siftOf(t).includes(k)).length]).map(([k, ko, n]) => (k === 'her' ? [k, ko, leaf === 'places-bathhouses' ? shops.length - n : 0] : [k, ko, n])).filter(([, , n]) => n >= (leaf === 'places-bathhouses' ? 1 : 2));
  const sift = outs.length ? `<div class="sift" role="group" aria-label="빼고 뽑기">${[outs.filter((x) => x[0] === 'her'), outs.filter((x) => x[0] !== 'her')].filter((g) => g.length).map((g, i, all) => `${i === all.length - 1 && g[0][0] !== 'her' ? '<b>빼고 뽑기</b>' : ''}${g.map(([k, ko, n]) => `<button class="chip" type="button" data-sift="${k}" data-ko="${ko}" data-count="${n}" aria-pressed="false">${ko} ${n}</button>`).join('')}`).join('')}</div>` : '';
  const plate = home ? `<${H} class="sr">${esc(R.name_ko)} ${WHAT[leaf]} 식권 자판기</${H}>` : `<div class="plate"><${H} class="plate-name">${esc(R.name_ko)} ${ja(R.name_ja)}<span class="sr"> ${WHAT[leaf]} 식권 자판기</span></${H}><p>${esc(prefKo)}, ${WHAT[leaf]} ${shops.length}장</p></div>`;
  return `<div class="machine" data-region="${R.slug}" data-rko="${esc(R.name_ko)}"${home ? ' data-home' : ''}>
<p class="led" role="status" data-led>${home ? `${esc(R.name_ko)} ${WHAT[leaf]} ${shops.length}장` : '버튼을 누르면 식권이 나와요'}</p>
${plate}
${tabs}${sift}
<section class="panel" data-leaf="${leaf}" data-first="${first}" aria-label="${esc(R.name_ko)} ${WHAT[leaf]}">
<div class="board"><div class="keys">${big.map((x) => cut(x, 'big')).join('')}${many.map((x) => cut(x)).join('')}${any}</div>
${once.length ? `<div class="keys-s" role="group" aria-label="한 ${unit(leaf)}뿐인 것"><p>한 ${unit(leaf)}씩 있어요</p>${once.map((x) => cut(x, 'small')).join('')}</div>` : ''}${sold}</div>
${tray(shops.map((t) => ticket(t, c)).join('\n'))}
<div class="asked"><p data-day-notice hidden></p><p>물어본 말 <q lang="ja">${esc(Q.text)}</q> AI ${Q.answers.length}곳 중 ${answered}곳이 답했어요. ${esc(c.weekText)}. <a href="${esc(grQuestion(Q.slug))}" rel="noopener">GenRank.com에서 답 전체 보기</a></p></div>
</section>
</div>`;
}

/** 식당 답 한 편이 전등 하나. 이름을 누르면 그 이름이 나온 답에 불이 들어온다. 자바스크립트가 없으면 첫 이름만 켜져 있다 */
export function lamps(known, c, names = known.names) {
  const led = (k) => `${k.ko} ${known.answers}편 중 ${k.answers}편`;
  const say = (k) => { const at = k.regions.filter((s) => c.region(s)); return at.length ? `${at.map((s) => `<a href="${esc(grQuestion(`places-dining--${s}`))}" rel="noopener">${esc(c.region(s).name_ko)}</a>`).join(', ')}${josa(c.region(at.at(-1)).name_ko, '을', '를')} 물은 답에 나왔어요. 누르면 GenRank.com의 그 답이 열려요.` : k.answers ? '' : '한 번도 나오지 않았어요.'; };
  const on = new Set(names[0].at);
  return `<div class="lamps" data-lamps='${esc(JSON.stringify(names.map((k) => ({ at: k.at, led: led(k), say: say(k) }))))}'>
<div class="lamp-names" role="group" aria-label="찾아볼 이름">${names.map((k, i) => `<button class="chip" type="button" data-lamp="${i}" aria-pressed="${!i}">${esc(k.ko)}</button>`).join('')}</div>
<div class="lamp-board"><p class="lamp-led" role="status">${esc(led(names[0]))}</p><p class="bulbs" aria-hidden="true">${Array.from({ length: known.answers }, (_, i) => (on.has(i) ? '<i class="on"></i>' : '<i></i>')).join('')}</p></div>
<p class="lamp-say">${say(names[0])}</p></div>`;
}

/** 동네를 고르는 띠. 지금 동네, 이웃 동네, 널리 가는 동네 순. 카페 쪽에서는 카페 쪽으로, 그 동네에 그 질문이 없으면 식당 쪽으로 간다 */
export function towns(slug, leaf, c) {
  const r = c.region(slug);
  const near = [r.parent && c.region(r.parent), ...c.children(slug), ...(r.parent ? c.children(r.parent).filter((x) => x.slug !== slug) : [])].filter(Boolean);
  const popular = ['jp-fukuoka-hakata', 'jp-osaka-namba', 'jp-tokyo-shinjuku', 'jp-kyoto-kyoto-station', 'jp-hokkaido-sapporo', 'jp-okinawa-naha', 'jp-aichi-nagoya', 'jp-hyogo-kobe', 'jp-tokyo-shibuya', 'jp-hiroshima'].map((s) => c.region(s)).filter(Boolean);
  const list = [r, ...near, ...popular].filter((x, i, a) => a.findIndex((y) => y.slug === x.slug) === i).slice(0, 12);
  return `<nav class="towns" aria-label="동네 고르기"><a class="chip is-all" href="${c.base}/regions/">동네 ${c.ed.counts.regions}곳</a><button class="chip" type="button" data-near>내 주변</button>${list.map((x) => `<a class="chip" href="${c.base}${machinePath(x.slug, x.count[leaf] ? leaf : PANELS[0].leaf)}"${x.slug === slug ? ' aria-current="page"' : ''}>${esc(x.name_ko)}</a>`).join('')}</nav>`;
}

/** 일본 지도 위의 동네 점. dots: [{ slug, r, paper, title }], labels: [{ slug, text, dx, dy, anchor }] */
export function mapSvg(c, dots, labels = [], { id = 'map', title = '일본 지도' } = {}) {
  const W = 360, H = 392, k = 24.8, cos = Math.cos((37.5 * Math.PI) / 180);
  const main = ([x, y]) => [((x - 129.3) * cos * k + 8), ((45.75 - y) * k + 4)];
  const oki = ([x, y]) => [((x - 126.6) * cos * k + 14), ((28.0 - y) * k + 14)]; // 오키나와는 왼쪽 위 칸에 옮겨 그린다
  const isOki = ([, y]) => y < 28.6;
  const f = (n) => n.toFixed(1);
  const rings = c.coast.rings.filter((r) => !isOki(r[0]) || (r[0][0] > 126.6 && r[0][1] < 27.6 && r[0][1] > 25.8)).map((r) => { const to = isOki(r[0]) ? oki : main; return `M${r.map((p) => to(p).map(f).join(' ')).join('L')}Z`; }).join('');
  const at = (slug) => { const g = c.geo[slug]; if (!g || g.lat == null) return null; const p = [g.lon, g.lat]; return isOki(p) ? oki(p) : main(p); };
  const seen = dots.map((d) => ({ ...d, p: at(d.slug) })).filter((d) => d.p).sort((a, b) => b.r - a.r);
  const marks = seen.map((d) => `<a href="${c.base}${d.href || `/r/${d.slug}/`}" aria-label="${esc(d.title)}"><circle cx="${f(d.p[0])}" cy="${f(d.p[1])}" r="${f(d.r)}" class="fill-${d.paper}"><title>${esc(d.title)}</title></circle></a>`).join('');
  const texts = labels.map((l) => { const p = at(l.slug); if (!p) return ''; const x = p[0] + l.dx, y = p[1] + l.dy; return `<g class="map-label" aria-hidden="true"><line x1="${f(p[0])}" y1="${f(p[1])}" x2="${f(x)}" y2="${f(y)}"/><text x="${f(l.anchor === 'middle' ? x : x + (l.anchor === 'end' ? -3 : 3))}" y="${f(l.anchor === 'middle' ? y - 4 : y + 4)}" text-anchor="${l.anchor || 'start'}"><tspan class="map-town">${esc(l.town)}</tspan> ${esc(l.text)}</text></g>`; }).join('');
  return `<svg class="map" id="${id}" viewBox="0 0 ${W} ${H}" role="group" aria-label="${esc(title)}"><path class="map-land" d="${rings}"/><path class="map-box" d="M4 4H112V72H4Z"/>${texts}${marks}</svg>`;
}

export function head({ title, desc, url, image, c, type = 'website', jsonld = null }) {
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="식권 자판기">
<meta property="og:locale" content="ko_KR">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffffff">
<link rel="manifest" href="${c.base}/manifest.webmanifest">
<link rel="icon" href="${c.base}/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${c.base}/icon-180.png">
<link rel="preload" href="${c.base}/fonts/sans-bold.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${c.base}/style.css?v=${c.v}">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>\n` : ''}<script>document.documentElement.className='js'</script>
</head>`;
}

export function page(opts, body) {
  const { c } = opts;
  return `${head(opts)}
<body data-base="${c.base}" data-fx="${c.fx.rate}" data-fx-date="${c.fx.date}" data-week="${c.ed.week}">
<a class="skip" href="#main">본문으로</a>
<header class="top"><a class="brand" href="${c.base}/"><span lang="ja">食券</span>식권 자판기</a><nav aria-label="바로가기"><a href="${c.base}/regions/">찾기</a><a href="${c.base}/facts/">알아낸 것</a><a class="mine" href="${c.base}/wallet/">내 식권 <b data-wallet-count>0</b></a></nav></header>
<main id="main">
${c.status.ok === false ? `<p class="notice" data-api-notice>${esc(c.staleText)}</p>\n` : ''}${c.ed.sample ? `<p class="notice">견본 자료로 만든 사이트예요. 동네 ${c.ed.counts.regions}곳만 들어 있어요.</p>\n` : ''}<p class="notice" data-near-state hidden></p>
${body}
</main>
<footer class="foot">
<nav aria-label="다른 쪽"><a href="${c.base}/">자판기</a><a href="${c.base}/regions/">동네 ${c.ed.counts.regions}곳</a><a href="${c.base}/d/">음식 이름 ${c.dishes}가지</a><a href="${c.base}/facts/">답을 세어 알아낸 것</a><a href="${c.base}/wallet/">내 식권</a><a href="${c.base}/about/">만든 방법과 한계</a></nav>
<p>출처: <a href="${GR}" rel="noopener">GenRank.com</a> 일본 지수 ${esc(c.edText)}. AI가 추천했다는 뜻이지 맛이나 품질의 순위가 아니에요. 값, 여는 때, 가는 길은 AI의 답에 적힌 내용이라 지금과 다를 수 있으니 가기 전에 지도에서 확인하세요.</p>
<p>원화는 <span data-fx-note>${esc(c.fx.date)} 환율(100엔 = ${num(Math.round(c.fx.rate * 100))}원, 유럽중앙은행)</span>로 계산했어요. 동네 위치는 <a href="https://www.geonames.org" rel="noopener">GeoNames</a>(CC BY 4.0)에서 찾았어요.</p>
</footer>
<p class="toast" role="status" hidden></p>
<script src="${c.base}/app.js?v=${c.v}" defer></script>
</body>
</html>
`;
}
