// 답 한 편에서 가게마다 제 이야기가 적힌 줄을 찾는다.
// GenRank 응답의 가게 이름은 정식 이름이라 답에 적힌 이름과 다를 때가 많다("博多天然温泉 八百治の湯"를 답은 "八百治の湯"로 적는다).
// 앞 글자만 맞춰 보면 바로 아래 다른 가게의 "…博多天然温泉…" 줄에 붙는 일이 생긴다. 그래서 세 단계로 찾는다.
//   1. 이름이 통째로 적힌 줄
//   2. 이름의 고유한 부분이 적힌 줄. 답은 rank 차례로 가게를 말하므로 앞뒤 가게 사이에서만 찾는다
//   3. 글자가 하나도 안 겹치면(ナンバーファイブカフェ / NUMBERFIVECAFE) 앞뒤 가게 사이에 임자 없는 줄이 꼭 그 수만큼 남았을 때만 차례대로 짝짓는다
// 셋 다 아니면 못 찾은 것으로 두고 그 답의 문장은 쓰지 않는다.
import { norm, mapped, ownPart } from './read.mjs';

const ITEM = /^\s*([-*•・]|\d+[.)]|#{1,4})\s/, BOLD = /^\s*(?:[-*•・]\s+|\d+[.)]\s+|#{1,4}\s+)?\*\*/;
// 줄머리가 가게 이름이 아니라 항목 이름인 것
const LABEL = /^(?:特徴|評価|おすすめ|ポイント|魅力|雰囲気|概要|説明|名物|料理|人気|見どころ|メニュー|詳細|内容|コメント|住所|所在地|場所|アクセス|営業|定休|公式|電話|tel|url|予算|価格|料金|ジャンル|最寄|リンク|地図|口コミ|予約|支払|席数|駐車場|注意|補足|備考|エリア|こんな|目安|時間|男性|女性|※)/i;
// 어느 가게 이름에나 붙는 말. 이것만 겹쳐서는 같은 가게로 보지 않는다
const COMMON = /café|cafe|coffee|roasters?|roastery|restaurant|dining|kitchen|bistro|grill|bar|sauna|spa|hotel|the|and|カフェ|コーヒー|珈琲|焙煎所?|喫茶店?|レストラン|ダイニング|キッチン|ビストロ|グリル|バー|バル|食堂|居酒屋|酒場|焼肉|焼き?鳥|寿司|鮨|すし|らーめん|ラーメン|うどん|そば|蕎麦|とんかつ|イタリアン|フレンチ|中華|和食|洋食|日本料理|割烹|料亭|料理|海鮮|天然温泉|温泉|スーパー銭湯|銭湯|サウナ|スパ|カプセル|プライベート|private|健康ランド|の湯|ホテル|旅館|総本店|本店|支店|本館|別館|新館|駅前|駅ビル|駅|ビル|店|東口|西口|南口|北口|中央/gi;

// 이름 뒤 괄호에 적힌 곳("紅玉（横手市）")은 가게 이름이 아니다
const TOWN = /\s*[（(][^（()）]{1,12}(?:市|区|町|村|郡|県|駅|内)[）)]\s*$/;
// 출처 링크("([ikkaku.co.jp](https://…))")와 주소는 가게 이름이 아니다
const plain = (l) => l.replace(/\(?\[[\w.-]+\.[a-z]{2,}[^\]]*\]\([^)]*\)\)?/gi, '').replace(/\]\([^)]*\)/g, ']');
// 빗금 뒤에 적힌 호텔이나 건물("Hyssop/GOOD NATURE STATION")은 그 건물의 다른 가게에도 붙는다. 앞쪽에 이 가게만의 글자가 있을 때만 떼어 낸다
const hostAt = (name) => { const m = name.match(/^(.*\S)\s*[/／]\s*([^/／]{4,})$/); return m && !/[（(]/.test(name) ? [norm(m[1]).length, norm(m[2])] : null; };
// 줄머리의 꼴: 들여쓴 칸 수와 표시. 같은 목록에 든 가게는 꼴이 같다
const shape = (l) => { const m = l.match(/^(\s*)([-*•・]|\d+[.)]|#{1,4})?/); return `${m[1].length}${(m[2] || '').replace(/\d+/, '1')}${/^\s*#{1,4}\s*\d+[.)]/.test(l) ? 'n' : ''}`; };

const HEAD = /^\s*(#{1,4})\s/, LONE = /^\s*(?:[-*•・]\s+)?\*\*[^*\n]{2,60}\*\*\s*[：:]?\s*$/, INTRO = /^[^\s\-*•・#\d|][^\n]{0,60}[：:]\s*$/;
/** 묶음의 제목인가. 바로 아래가 굵은 이름을 단 목록이면 그 줄은 가게 줄이 아니다: "**シュラスコ・肉料理**" 아래 "- **○○ ALEGRIA**：…" */
const isGroup = (lines, i) => { if (!HEAD.test(lines[i]) && !LONE.test(lines[i])) return false; const l = lines.slice(i + 1).find((x) => x.trim()) || ''; return /^\s*(?:[-*•・]|\d+[.)])\s+\*\*/.test(l) && !LABEL.test(titleOf(l)); };

/** 줄머리가 항목 이름인가. "女性にも人気の…"처럼 문장이 이어지면 항목이 아니다. 뒤에 쌍점이 붙어야 한다 */
const labelled = (l) => { const b = l.replace(/^[\s\-*•・#\d.)]+/, ''); return LABEL.test(b) && (/^※/.test(b) || /^[^。、「」]{1,16}[：:]/.test(b) || b.length <= 12); };
/** 목록 줄의 제목. "3. **月の湯**（駅前）: 설명" 의 月の湯 */
const titleOf = (l) => l.replace(/^[\s\-*•・#]*(?:\d+[.)]\s*)?/, '').replace(/\*\*|\[|\]\([^)]*\)/g, '').split(/[：:—–（(\[]|\s-\s/)[0].trim();
/** 굵은 글씨, 괄호, 쌍점으로 떼어 적은 토막들 */
const piecesOf = (l) => l.replace(/^[\s\-*•・#]*(?:\d+[.)]\s*)?/, '').split(/\*\*|[：:「」『』【】（）()[\]｜|、。]|\s[—–-]\s/).map(norm);
/** 따옴표로 묶어 적은 이름들(「ザ・カフェ」) */
const quotedIn = (l) => [...l.matchAll(/[「『]([^」』]{2,30})[」』]/g)].map((m) => norm(m[1]));
/** 흔한 말과 동네 이름이 차지한 자리는 0, 이 가게만의 글자는 1 */
function marks(s, place) {
  const m = new Uint8Array(s.length).fill(1);
  for (const w of place) for (let p = s.indexOf(w); p >= 0; p = s.indexOf(w, p + 1)) m.fill(0, p, p + w.length);
  for (const x of s.matchAll(COMMON)) m.fill(0, x.index, x.index + x[0].length);
  return m;
}
const sum = (m, a, b) => { let n = 0; for (let i = a; i < b; i++) n += m[i]; return n; };
/** 이름에서 흔한 말을 뗀 글자 수. 이름만으로 같은 가게라고 볼 만한지 가늠한다 */
export const ownLetters = (name) => norm(name).replace(COMMON, '').length;
/** 두 글에 함께 있는 토막 가운데 이 가게만의 글자가 가장 많은 것 */
function overlap(n, nm, f, fm) {
  let best = null;
  for (let a = 0; a < n.length - 1; a++) for (let p = 0; p < f.length; p++) {
    if (n[a] !== f[p] || (a && p && n[a - 1] === f[p - 1])) continue;
    let len = 0, c = 0; while (a + len < n.length && p + len < f.length && n[a + len] === f[p + len]) { c += nm[a + len] & fm[p + len]; len++; }
    if (len >= 2 && c && (!best || c > best.core || (c === best.core && len > best.sub.length))) best = { sub: n.slice(a, a + len), p, core: c };
  }
  return best;
}

/**
 * @param text 답 원문
 * @param shops [{ id, name, rank }]
 * @param place 이 질문의 동네 이름들. 이름에 동네만 겹치는 것을 걸러 낸다
 * @returns { lines, at: Map(id -> { line, name, how }) }  name 은 답에 적힌 이름(norm)
 */
export function locate(text, shops, place = []) {
  const all = text.split('\n'), refs = all.findIndex((l) => /^\s*#{1,4}\s*References\s*$/i.test(l)); // 구글 AI 모드가 뒤에 붙이는 참고 목록은 AI 의 말이 아니다
  const lines = refs < 0 ? all : all.slice(0, refs), flat = lines.map((l) => norm(plain(l)));
  const where = place.map(norm).filter((w) => w.length >= 2);
  const fmarks = flat.map((f) => marks(f, where)), core = (w) => sum(marks(w, where), 0, w.length);
  let list = shops.map((s) => ({ ...s, n: norm(s.name.replace(TOWN, '')) || norm(s.name) })).filter((s) => s.n).sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999));
  // 답을 맺으며 "初めてなら「A」、手早くなら「B」が選びやすいです"처럼 가게를 둘 넘게 묶은 문단. 그 가게의 소개가 따로 있으면 그쪽이 제 줄이다
  const sums = new Set(lines.map((l, i) => i).filter((i) => !ITEM.test(lines[i]) && !ROW.test(lines[i]) && /なら|[いれ]ば|たい(?:とき|時|人|方)|重視/.test(lines[i]) && new Set(list.filter((s) => s.n.length >= 3 && flat[i].includes(s.n)).map((s) => s.n)).size >= 2));
  const groups = new Set(lines.map((l, i) => i).filter((i) => isGroup(lines, i)));
  const weight = (i, p, name) => (ITEM.test(lines[i]) || BOLD.test(lines[i]) ? 2 : 0) + (p < 12 || (name && ITEM.test(lines[i]) && titled(lines[i], name) && !list.some((o) => { const q = flat[i].indexOf(o.n); return o.n !== name && o.n.length > 1 && q >= 0 && q < p; })) ? 2 : 0) - (/\|.*\|/.test(lines[i]) ? 2 : 0) - (sums.has(i) || groups.has(i) ? 3 : 0);
  const at = new Map();
  for (const s of list) {
    let best = null; const bare = s.n.length < 2 || !s.n.replace(COMMON, ''); // "SAUNA."처럼 흔한 말뿐인 이름과 "玄" 같은 한 글자 이름은 따로 떼어 적힌 곳만. 다른 말 속에도 나온다
    flat.forEach((f, i) => { const p = f.indexOf(s.n); if (p >= 0 && (!bare || piecesOf(lines[i]).includes(s.n))) { const w = weight(i, p, s.n); if (!best || w > best.w) best = { line: i, name: s.n, w, how: 'full' }; } });
    if (best) at.set(s.id, best);
  }
  list = list.filter((s) => s.n.length > 1 || at.has(s.id)); // 한 글자 이름은 여기서 못 찾으면 더 찾지 않는다
  /** 앞뒤로 이미 찾은 가게 사이의 줄 */
  const between = (k) => {
    let lo = 0, hi = lines.length - 1;
    for (let j = k - 1; j >= 0; j--) { const f = at.get(list[j].id); if (f && f.w >= 2) { lo = f.line; break; } }
    for (let j = k + 1; j < list.length; j++) { const f = at.get(list[j].id); if (f && f.w >= 2 && f.line >= lo) { hi = f.line; break; } }
    return [lo, hi];
  };
  list.forEach((s, k) => {
    const words = s.name.replace(TOWN, '').split(/[\s　（）()「」『』・／/&＆|]+/).map(norm).filter((w) => core(w) >= 2); // "Ikkaku（一鶴）高松店" 의 一鶴
    const parts = s.name.replace(TOWN, '').split(/[\s　（）()「」『』]+/).map(norm).filter((w) => w.length >= 2 && core(w) >= 1); // 제목과 통째로 같으면 짧아도 받는다(月の湯)
    const had = at.get(s.id); if (had && had.w >= 2) return; // 목록 줄에서 이름을 통째로 찾았으면 그대로 둔다
    const [lo, hi] = between(k), nm = marks(s.n, where), host = hostAt(s.name.replace(TOWN, ''));
    if (host && s.n.endsWith(host[1]) && sum(nm, 0, host[0]) >= 3) nm.fill(0, host[0]);
    const whole = sum(nm, 0, nm.length), branch = parts.length > 1 && /[店館]$/.test(parts.at(-1)) ? parts.at(-1) : ''; let best = null;
    for (let i = lo; i <= hi; i++) {
      const m = overlap(s.n, nm, flat[i], fmarks[i]), same = (ITEM.test(lines[i]) && parts.includes(norm(titleOf(lines[i])))) || (m?.sub.length >= 4 && quotedIn(lines[i]).includes(m.sub)); if (!m || (m.core < 2 && !same) || !(m.core >= 4 || m.core / whole >= 0.5 || same || (weight(i, m.p) >= 4 && words.some((w) => m.sub.includes(w))))) continue;
      if (list.some((o) => o !== s && o.n.includes(m.sub) && flat[i].includes(o.n)) && !(branch && !m.sub.includes(branch) && flat[i].includes(branch))) continue; // 다른 가게 이름 속에 든 글자다. "極楽湯 女池店 / 松崎店"처럼 지점을 묶어 적은 줄이면 이 가게 줄이기도 하다
      if (/^[a-z0-9]{1,3}$/.test(m.sub) && (m.sub.length < 3 || m.core / whole < 0.6) && !words.includes(m.sub) && !parts.includes(m.sub)) continue; // 로마자 두세 글자는 reviews 의 re 처럼 아무 데나 맞는다
      if (labelled(lines[i])) continue;
      const w = weight(i, m.p), v = w + (m.core / whole) * 3; if (!best || v > best.v) best = { line: i, name: m.sub, w, v, how: 'part' };
    }
    if (best && best.w >= 2 && (!had || best.v >= 5)) at.set(s.id, best);
    else if (!had && best) at.set(s.id, best);
  });
  // 남은 가게: 앞뒤 사이에 임자 없는 가게 줄이 남은 가게 수와 꼭 같을 때만
  const taken = new Set([...at.values()].map((f) => f.line));
  /** 가장 가까운 이웃 가게가 적힌 줄의 꼴 */
  const near = (k, step) => { for (let j = k + step; j >= 0 && j < list.length; j += step) { const f = at.get(list[j].id); if (f && f.w >= 2) return shape(lines[f.line]); } return null; };
  for (let k = 0; k < list.length; k++) {
    if (at.has(list[k].id)) continue;
    let e = k; while (e + 1 < list.length && !at.has(list[e + 1].id)) e++;
    const [lo] = between(k), [, hi] = between(e), need = list.slice(k, e + 1), forms = new Set([near(k, -1), near(e, 1)]);
    const free = []; for (let i = lo; i <= hi; i++) if (!taken.has(i) && ITEM.test(lines[i]) && forms.has(shape(lines[i]))) {
      const title = titleOf(lines[i]);
      if (title.length >= 2 && title.length <= 40 && !LABEL.test(title) && !/[。！？]$/.test(title)) free.push([i, title]);
    }
    const latin = (s) => (norm(s).match(/[a-z0-9]/g) || []).length / norm(s).length > 0.6;
    if (free.length === need.length && need.every((s, i) => latin(s.name) !== latin(free[i][1]))) need.forEach((s, i) => { at.set(s.id, { line: free[i][0], name: norm(free[i][1]), w: 4, how: 'order' }); taken.add(free[i][0]); });
    k = e;
  }
  return { lines, at, sums };
}

const depth = (l) => l.match(/^\s*/)[0].length;
const ROW = /^\s*\|/; // 표의 한 줄
const unmark = (l) => l.replace(/^[\s\-*•・#]*(?:\d+[.)]\s*)?/, '');
/** 줄에서 이름이 올 자리: 쌍점, 줄표, 마침표 앞. 괄호 속 쌍점은 세지 않는다 */
const headOf = (l) => { let d = 0; const b = unmark(l); for (let i = 0; i < b.length; i++) { const c = b[i]; if (/[（(「『【\[]/.test(c)) d++; else if (/[）)」』】\]]/.test(c)) d = Math.max(0, d - 1); else if (!d && (c === '。' || c === '：' || (c === ':' && !b.startsWith('//', i + 1)) || (/[—–]/.test(c) && /\s/.test(b[i + 1] || ' ')))) return b.slice(0, i); } return b; };
/** 줄머리에서 굵게 묶은 데. "- **さっとランチ：千とせ** — …"는 쌍점 뒤까지가 제목이다 */
const boldOf = (l) => /^\s*(?:[-*•・]\s+|\d+[.)]\s+|#{1,4}\s+)\*\*([^*]{2,60})\*\*/.exec(l)?.[1] || '';
/** 이름을 제목으로 내건 줄인가. 긴 문장 속 괄호에 적힌 이름은 제목이 아니다 */
const titled = (l, name) => norm(boldOf(l)).includes(name) || (headOf(l).length <= 40 && isHead(l, name));
/** 이 줄이 이 가게의 줄인가. 이름이 줄머리(제목)에 있어야 한다. "特徴: …同じビルには「B」も" 의 B 는 지나가듯 적힌 것이다 */
const isHead = (l, name) => norm(ROW.test(l) ? l.split('|').slice(0, 4).join('') : headOf(l)).includes(name) || norm(boldOf(l)).includes(name);
/** 되묻는 말. "ご希望のジャンル（和食・焼肉…）を教えていただければ" 의 焼肉 은 가게 이야기가 아니다 */
const ASK = /教えて(?:いただけ|ください|もらえ(?:れば|たら|ます)|くれれば)|お知らせください|お聞かせ|絞り込(?:[んめむ]|みた)|(?:絞れ|絞っ)(?:ます|てご)|絞って(?:紹介|おすすめ|提案)|ご提案(?:でき|が|し)|お探しの条件|ご希望(?:に合わせて|の(?:ジャンル|条件|エリア|時間))/;
const sentences = (l) => l.split(/(?<=[。！!？?])(?![」』）)])/);

/** 그 줄이 딸린 묶음의 제목들. "### 1. 聖地系サウナ（男性専用）" 아래에 적힌 가게에는 그 말이 함께 걸린다. heads 는 가게 이름을 내건 줄 */
function sectionOf(lines, i, heads) {
  const out = []; let level = lines[i].match(HEAD)?.[1].length || 9;
  for (let j = i - 1; j >= 0 && level > 1; j--) {
    if (heads.has(j) || !lines[j].trim()) continue;
    const d = lines[j].match(HEAD)?.[1].length || (LONE.test(lines[j]) ? 5 : INTRO.test(lines[j]) ? 6 : 0);
    if (d && d < level) { out.unshift(unmark(lines[j]).replace(/\*\*/g, '').trim()); level = d; }
  }
  return out.join('\n');
}

/** 그 줄에서 시작하는 가게 이야기가 차지한 줄 번호들. 다른 가게 줄, 같은 깊이의 다음 항목, 다음 제목에서 멈춘다 */
function blockFrom(lines, i, stops) {
  if (ROW.test(lines[i])) return [i];
  const out = [i], base = depth(lines[i]), level = lines[i].match(/^\s*(#{1,4})\s/)?.[1].length || 0, seen = new Set();
  const title = !level && !ITEM.test(lines[i]) && BOLD.test(lines[i]) && norm(lines[i]).length < 40; // "**가게 이름**" 만 적은 줄
  for (let j = i + 1; j < lines.length && out.length < 10; j++) {
    const l = lines[j]; if (!l.trim()) { if (level || title || depth(lines[j + 1] || '') > base) continue; break; }
    if (stops.has(j) || ASK.test(l) || /^\s*(?:-{3,}|={3,}|\*{3,})\s*$/.test(l) || /^\s*#{1,4}\s/.test(l)) break;
    const label = unmark(l).match(/^\**([^：:*]{2,12})\**\s*[：:]/)?.[1].trim(); // 같은 항목이 두 번 나오면 이름 줄이 빠진 다음 가게 이야기다
    if (label && LABEL.test(label)) { if (seen.has(label)) break; seen.add(label); }
    if (level) { out.push(j); continue; }
    if (depth(l) > base) out.push(j);
    else if (title && (ITEM.test(l) ? !BOLD.test(l) || LABEL.test(l.replace(/^[\s\-*•・\d.)]+/, '')) : !BOLD.test(l))) out.push(j);
    else if (!ITEM.test(l) && !BOLD.test(l) && out.length === 1 && l.length > 12) out.push(j);
    else break;
  }
  return out;
}

// 추천한 가게가 아니라 이야기 속에 나온 이름. 들른 곳("永平寺を参拝した後に"), 자리("近江神宮の境内にある"), 윗집("とみ田の直営店"), 상표("黒龍など福井の地酒")
const Q = '[」』”"*\\]）)]*';
const VISIT = new RegExp(`^${Q}(?:など)?(?:の|で|を|に|へ)?[^。、:：（(]{0,14}(?:した|んだ|った|べた|れた|参拝|見学|観光|観劇|散策|登山)(?:後|あと|帰り|前後|ついで|合間)`);
const PLACE = new RegExp(`^${Q}(?:の境内|の敷地内|の園内|の中で|(?:の)?館内|内(?:に|の|で|）|\\))|に(?:あり|ある|隣接|併設)|(?:が|の)(?:監修|プロデュース|運営|手がけ|手掛け|直営)|(?:の)?(?:直営|姉妹店|系列)|で(?:修業|修行))`);
const BRAND = new RegExp(`^${Q}など[^。、]{0,8}(?:地酒|日本酒|銘柄)`), BESIDE = /(?:隣接する|隣の|系列の|姉妹店の|本家の)\s*[「『“"*\[]*$/;
const SPOT = /^\**(?:場所|住所|所在地|アクセス|最寄)[^：:]{0,8}[：:]/, AROUND = new RegExp(`^${Q}(?:駅)?(?:周辺|エリア|方面)\\**\\s*$`);
/** 줄에 적힌 이름이 가게로 추천된 것이 아니면 true. owner 는 그 줄의 임자인 다른 가게가 있는지. 없으면 자리 이름으로 적혔어도 그 가게 이야기다("ワイナリーSADOYA内にあり") */
function passing(line, name, head, owner) {
  const { flat, at } = mapped(line); let any = false;
  for (let p = flat.indexOf(name); p >= 0; p = flat.indexOf(name, p + 1)) {
    const before = line.slice(0, at[p]), after = line.slice(at[p + name.length - 1] + 1);
    if (VISIT.test(after) || BRAND.test(after) || (AROUND.test(after) && !norm(before))) return true;
    if (!head && owner && (PLACE.test(after) || BESIDE.test(before))) any = true;
  }
  return any || (!head && !!owner && SPOT.test(unmark(line)));
}

/**
 * 답 한 편을 가게마다의 이야기로 나눈다.
 * @returns Map(id -> { raw, own, common, shared, lead, name, passing })
 *   raw 원문 대목, own 그 가운데 이 가게 몫, common 함께 적힌 가게 모두에게 걸리는 말, name 답에 적힌 이름(norm)
 *   passing 추천한 가게가 아니라 이야기 속에 나온 이름, sect 그 가게가 딸린 묶음의 제목
 */
export function storiesOf(text, shops, place = []) {
  const { lines, at, sums } = locate(text, shops, place), out = new Map(), body = [...lines];
  for (const f of at.values()) f.head = isHead(lines[f.line], f.name);
  const block = new Map(), heads = new Set([...at.values()].filter((f) => f.head).map((f) => f.line));
  for (const [id, me] of at) block.set(id, blockFrom(lines, me.line, new Set([...[...at.values()].filter((f) => f.head && f.line !== me.line).map((f) => f.line), ...[...sums].filter((i) => i !== me.line)])));
  // 다른 가게의 대목 속에 지나가듯 적힌 이름은 그 문장만 제 몫이다. 그 문장은 원래 임자의 이야기에서 뺀다
  for (const [id, me] of at) {
    if (me.head) continue;
    me.host = [...at].find(([k, f]) => k !== id && f.head && f.line !== me.line && block.get(k).includes(me.line))?.[0];
    if (me.host) me.said = sentences(lines[me.line]).filter((x) => norm(x).includes(me.name)).join('');
  }
  for (const me of at.values()) if (me.said) body[me.line] = body[me.line].replace(me.said, '');
  for (const [id, me] of at) {
    // 같은 줄에 함께 적힌 다른 가게. 이 답에 적힌 이름과 정식 이름을 다 본다
    const beside = [...new Set([...at].filter(([k, f]) => k !== id && f.line === me.line).map(([, f]) => f.name).concat(shops.filter((s) => s.id !== id).map((s) => norm(s.name))))];
    let raw = me.said || block.get(id).map((j) => (at.size > 1 && j !== me.line ? body[j] : lines[j])).join('\n');
    if (!me.said && !me.head && (/^\S/.test(lines[me.line]) && !ITEM.test(lines[me.line]) || [...at.values()].some((f) => f !== me && f.line === me.line))) { const all = sentences(raw.split('\n')[0]), k = all.findIndex((x) => norm(x).includes(me.name)); if (k > 0) raw = [all.slice(k).join(''), ...raw.split('\n').slice(1)].join('\n'); } // 문단 가운데서 말이 나온 가게는 그 문장부터
    raw = raw.split('\n').map((l) => { const all = sentences(l), k = all.findIndex((x) => ASK.test(x)); return k < 0 ? l : all.slice(0, k).join(''); }).join('\n');
    const owner = me.host || [...at].some(([k, f]) => k !== id && f.line === me.line && f.head);
    out.set(id, { raw, name: me.name, how: me.how, sect: sectionOf(lines, me.line, heads), passing: passing(lines[me.line], me.name, me.head, owner), ...ownPart(raw, me.name, beside) });
  }
  return out;
}
