// 답 원문에서 한 가게를 말한 대목을 찾고, 그 대목에서 값, 역과 걷는 시간, 여닫는 시간, 따옴표 속 메뉴 이름, 링크를 읽는다.
// 모두 정규식 규칙이다. 지어내는 값은 없고, 못 읽으면 비워 둔다.

export const norm = (s) => s.normalize('NFKC').toLowerCase().replace(/[\s\u3000\\*_`「」『』（）()\[\]【】・･,，、。.:：\-‐−–—~〜／/&＆'’"“”!！?？]/g, '');

const ITEM = /^\s*([-*•・]|\d+[.)]|#{1,4})\s/;

/** 답 원문에서 이 가게를 말한 줄과 그 아래 딸린 줄. 못 찾으면 null. others 는 같은 답에 나온 다른 가게 이름(norm 을 거친 것) */
export function blockOf(text, name, others = []) {
  const lines = text.split('\n');
  const n = norm(name);
  if (!n) return null;
  const foreign = others.filter((o) => o.length >= 3 && !o.includes(n) && !n.includes(o));
  let best = -1, bestScore = -1;
  for (let i = 0; i < lines.length; i++) {
    const ln = norm(lines[i]);
    if (!ln) continue;
    let pos = ln.indexOf(n), len = n.length;
    if (pos < 0) {
      for (let L = n.length - 1; L >= Math.max(3, Math.ceil(n.length * 0.5)); L--) {
        pos = ln.indexOf(n.slice(0, L));
        if (pos >= 0) { len = L; break; }
      }
    }
    if (pos < 0) continue;
    const score = (len / n.length) * 3 + (ITEM.test(lines[i]) ? 2 : 0) + (pos < 12 ? 2 : 0) + (lines[i].includes('|') ? -2 : 0);
    if (score > bestScore) { bestScore = score; best = i; }
  }
  if (best < 0) return null;
  const indent = (s) => s.match(/^\s*/)[0].length;
  const base = indent(lines[best]);
  const out = [lines[best]];
  for (let j = best + 1; j < lines.length && out.length < 8; j++) {
    const l = lines[j];
    if (!l.trim()) { if (lines[j + 1] && indent(lines[j + 1]) > base) continue; break; }
    if (foreign.length) { const ln = norm(l); if (!ln.includes(n) && foreign.some((o) => { const p = ln.indexOf(o); return p >= 0 && (p < 3 || indent(l) <= base); })) break; } // 다음 줄부터 다른 가게 이야기
    if (indent(l) > base) out.push(l);
    else if (!ITEM.test(l) && !/^\s*\*\*/.test(l) && out.length === 1 && l.length > 12 && !/^[-=]{3,}/.test(l)) out.push(l);
    else break;
  }
  return out.join('\n');
}

/** 글자마다 norm 을 거친 글자와 원래 자리를 짝지어, norm 글에서 찾은 자리를 원문 자리로 되돌린다 */
function mapped(line) {
  let flat = ''; const at = [];
  for (let i = 0; i < line.length; i++) for (const c of norm(line[i])) { flat += c; at.push(i); }
  return { flat, at };
}
// 가게 이름 바로 뒤의 닫는 따옴표, 링크 주소, 괄호까지. "「가게」（駅近）や" 에서 "や" 자리를 돌려준다
const afterName = (line, i) => i + line.slice(i).match(/^(?:[^「『」』、。\n]{0,20}(?=[」』]))?[」』”"*\]]*(?:\s*[（(][^（()）]*[）)])*[」』”"*]*/)[0].length;
const JOIN = /^\s*(?:(?:や|と(?=[、「『*])|、|，|または|および)\s*)+/;
const bare = (s) => s.replace(/^(?:[\s\-*・•]|\d+[.)]\s)+/, '').replace(/[「『“"*\[\s]+$/, '');
/**
 * 한 줄에 여러 가게가 함께 적힌 대목에서 이 가게 몫의 글을 뗀다.
 *   own    이 가게를 말한 글 (딸린 줄은 그대로)
 *   common 여러 가게에 함께 걸리는 말. own 에 단서가 없을 때만 쓴다
 * 글이 이어지는 꼴에 따라 몫이 다르다.
 *   "喫茶「A」や、洋食「B」が…"  이름 뒤가 바로 や·、면 꾸밈말은 이름 앞에 붙는다. A 는 喫茶, B 는 洋食
 *   "Aは寿司、Bは焼肉…"          그 밖에는 이름부터 다음 이름 앞까지가 제 몫이다
 * 혼자 적힌 대목이면 own 이 대목 전체이고 common 은 비어 있다.
 */
export function ownPart(block, name, others = []) {
  const [line, ...rest] = block.split('\n');
  const n = norm(name);
  const { flat, at } = mapped(line);
  let from = flat.indexOf(n), len = n.length;
  if (from < 0) for (let L = n.length - 1; L >= Math.max(3, Math.ceil(n.length * 0.5)) && from < 0; L--) { from = flat.indexOf(n.slice(0, L)); len = L; }
  if (from < 0) return { own: block, common: '', shared: 0 };
  const spots = [];
  for (const o of others) {
    if (o.length < 2 || o === n || o.includes(n) || n.includes(o)) continue;
    const p = flat.indexOf(o);
    if (p >= 0 && (p + o.length <= from || p >= from + len)) spots.push([p, p + o.length]);
  }
  if (!spots.length) return { own: block, common: '', shared: 0 };
  // 이름들을 적힌 차례로. 겹쳐 잡힌 이름은 긴 쪽만 남긴다
  const names = [[from, from + len], ...spots].sort((x, y) => x[0] - y[0] || y[1] - x[1]).filter((x, i, l) => x[0] === from || !l.some((y, j) => j !== i && y[0] <= x[0] && y[1] >= x[1] && (y[1] - y[0] > x[1] - x[0] || j < i)))
    .map(([a, b]) => { const s = at[a], e = afterName(line, at[b - 1] + 1); return { a, s, e, joined: JOIN.test(line.slice(e)) }; });
  const me = names.findIndex((x) => x.a === from), last = names.length - 1;
  const tail = line.slice(names[last].e);
  const lead = (k) => bare(line.slice(k ? names[k - 1].e : 0, names[k].s).replace(k ? JOIN : /^/, '').split('。').pop());
  if ((me < last && names[me].joined) || (me > 0 && names[me - 1].joined)) {
    let k = me; while (k > 0 && !lead(k) && names[k - 1].joined) k--; // "寿司なら A、B" 의 B 는 앞에 걸린 말을 함께 쓴다
    const topic = line.slice(0, names[0].s).match(/^.*?(?:[:：]|なら|では|は、)/)?.[0] || ''; // "中華：…" 처럼 줄 전체에 걸리는 갈래
    return { own: [`${lead(me)} ${line.slice(names[me].s, names[me].e)}`.trim(), ...rest].join('\n'), common: `${topic} ${k === me ? '' : lead(k)} ${tail}`.trim(), shared: spots.length, lead: lead(me) };
  }
  const next = me < last ? names[me + 1].s : line.length;
  let own = line.slice(names[me].s, next);
  if (me === last) { const m = own.match(/^[^、。:：]*?(?:[（(][^）)]*[）)])?/); own = m && m[0] ? m[0] : own; } // 마지막 가게 뒤의 말은 모두에게 걸릴 수 있다
  else own = own.replace(/[^、。]*[「『“"]\**$/, ''); // "…。近くの蕎麦店「B」" 의 꼬리는 다음 가게 이야기다
  return { own: [own, ...rest].join('\n'), common: `${line.slice(0, names[0].s)} ${tail}`, shared: spots.length };
}

/** 대목 안의 링크 주소 (가게 누리집이나 소개 글) */
export function linksOf(block) {
  const out = [];
  for (const m of block.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)) {
    try {
      const u = new URL(m[1]);
      for (const k of [...u.searchParams.keys()]) if (/^utm_|^srsltid$/.test(k)) u.searchParams.delete(k);
      const href = u.toString().replace(/\?$/, '');
      if (!out.some((x) => x.url === href)) out.push({ url: href, host: u.hostname.replace(/^www\./, '') });
    } catch { /* 잘못된 주소는 버린다 */ }
  }
  return out.slice(0, 3);
}

/** 화면에 보일 글: 마크다운 기호와 링크, 구글 장소 카드의 별점 줄을 걷어 낸다 */
export function clean(block) {
  return block
    .replace(/\(\[[^\]]*\]\([^)]*\)\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\*\*|__|`/g, '')
    .replace(/\s*\[\d+\]/g, '')
    .replace(/\\([()\-.!&])/g, '$1')
    .replace(/\s*—\s*[\d.]+★\s*\([\d,]+\s*reviews?\)/g, '')
    .replace(/評価・予算：[\d.]+\/5（[\d,]+件）、/g, '予算：')
    .replace(/（Google評価[^）]*）/g, '')
    .replace(/\s*—\s*営業時間[中外]/g, '')
    .replace(/^\s*([-*•・]|\d+[.)]|#{1,4})\s+/gm, '')
    .replace(/(?<=\S)\*(?=\S)|(?<=\s)\*(?=\S)|(?<=\S)\*(?=[\s。、])/g, '')
    .replace(/[ \t]+/g, ' ')
    .split('\n').map((l) => l.trim()).filter(Boolean).join('\n')
    .trim();
}

const num = (s) => Number(s.normalize('NFKC').replace(/[,，]/g, ''));

/** 값: 대목에 적힌 엔 금액의 가장 낮은 값과 높은 값 */
export function budgetOf(text) {
  const t = text.normalize('NFKC');
  const vals = [];
  for (const m of t.matchAll(/[¥￥]\s?([\d,]{3,7})(?:\s?[~〜～\-–]\s?[¥￥]?\s?([\d,]{3,7}))?|([\d,]{3,7})\s?(?:[~〜～\-–]\s?([\d,]{3,7})\s?)?円/g)) {
    for (const g of [m[1], m[2], m[3], m[4]]) if (g) { const v = num(g); if (v >= 100 && v <= 100000) vals.push(v); }
  }
  if (!vals.length) return null;
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const open = /以上|〜\s*$|~\s*$/.test(t.slice(t.search(/[¥￥]|[\d,]{3,7}\s?円/), t.search(/[¥￥]|[\d,]{3,7}\s?円/) + 24)) && lo === hi;
  return { lo, hi, open };
}

// 히라가나가 든 역 이름. 이 밖에는 히라가나를 역 이름의 끝으로 보고 그 뒤만 쓴다("本店は函館駅" -> "函館駅")
const HIRA_STATION = /(?:流山おおたかの森|松江しんじ湖温泉|びわ湖浜大津|たまプラーザ|豊水すすきの|すすきの|なかもず|つくば|千葉みなと|みなとみらい|あおば通|さくら夙川|かしわ台|なんば|はりまや橋|藤の牛島|溝の口|自由が丘|島の関|ときわ台|第一通り|さっぽろ|あびこ|いわき|さいたま新都心|新さっぽろ|ひばりヶ丘|つきみ野|あざみ野|ことでん瓦町|むつ湊|うるま|おもろまち|てだこ浦西|ふじみ野|みどり台|西なかじま南方)駅$/;
/** 글 끝에 붙은 역 이름만 떼어 낸다. 역 이름으로 볼 수 없으면 null */
export function stationOf(s) {
  const h = s.match(HIRA_STATION); if (h) return h[0];
  s = s.replace(/駅駅$/, '駅').replace(/^.*(?:地下鉄|電車|鉄道|バス停|停留所|天然温泉)(?=.{2,}駅$)/, '');
  let w = s.match(/[\p{Script=Han}々ヶケヵノァ-ヴー0-9]+駅$/u)?.[0]; if (!w) return null;
  w = w.replace(/^.*[線]/, '').replace(/^.*(?:都|道|府|県|市|区|町)(?=.{2,}駅$)(?=[^場]*駅$)/, (m) => (w.length > 7 ? '' : m));
  const han = w.match(/[\p{Script=Han}々ヶケヵノ]{2,}駅$/u)?.[0]; // "イワロイネットホテル秋田駅" -> "秋田駅"
  if (han && /[ァ-ヴー]/.test(w.slice(0, w.length - han.length)) && han.length >= 3) w = han;
  return w.length >= 2 && w.length <= 9 && !/^(最寄|最寄り|各|同|隣|前|両|当|本|同じ|東口|西口|南口|北口|中央口|道の)駅$/.test(w) ? w : null;
}
/** 역과 걷는 시간: "天神南駅から徒歩約3分" 같은 말. 가게 이름("助六 青森駅前店")과 주소("川崎区駅前本町")에 든 역은 세지 않는다 */
export function accessOf(text, name = '') {
  let t = text.normalize('NFKC').replace(/元町・中華街/g, '元町中華街');
  for (const w of [name.normalize('NFKC'), name.normalize('NFKC').replace(/\s+/g, '')]) if (w.length > 2) t = t.replaceAll(w, ' ');
  let m = t.match(/([^\s、。,（()「」:：・\/|]{1,16}?駅)[^。\n]{0,14}?徒歩\s?約?\s?(\d{1,2})\s?分/);
  if (m) return { station: stationOf(m[1]), min: Number(m[2]) };
  m = t.match(/([^\s、。,（()「」:：・\/\[|]{1,20})\[[^\]]{1,8}\]\s?徒歩\s?(\d{1,2})\s?分/); // Yahoo! JAPAN 의 "松戸[東口1]徒歩2分"
  if (m) return { station: `${m[1].replace(/駅$/, '')}駅`, min: Number(m[2]) };
  m = t.match(/徒歩\s?約?\s?(\d{1,2})\s?分/);
  if (m) return { station: null, min: Number(m[1]) };
  for (const x of t.matchAll(/([^\s、。,（()「」『』:：・\/|]{1,16}?駅)(直結|すぐ|前|近く)(?!本?町|本?通|[^\s、。]{0,4}店)([^。\n]{0,10})/g)) {
    const st = stationOf(x[1]);
    if (st && !/離れ|遠|ではな|より/.test(x[3])) return { station: st, min: null, near: x[2] };
  }
  return null;
}

const DAY_KO = { 月: '월', 火: '화', 水: '수', 木: '목', 金: '금', 土: '토', 日: '일', 祝: '공휴일' };
const daysKo = (s) => s.replace(/平日/g, '평일').replace(/祝前日|祝日前/g, '공휴일 전날').replace(/曜日|曜/g, '')
  .replace(/[月火水木金土日祝]/g, (d) => DAY_KO[d]).replace(/[〜～]/g, '~').replace(/[・、]/g, '·').replace(/([월화수목금토일])(공휴일)/g, '$1·$2').trim();
const TIME = '\\d{1,2}[:時]\\d{0,2}分?', RANGE = `${TIME}\\s?[~〜\\-–]\\s?翌?(?:${TIME})`;
const DAYS = '(?:平日|[月火水木金土日祝](?![^\\s\\d]*円)[月火水木金土日祝曜前・、〜~平]*)';
const SEG = new RegExp(`^[\\s、/・と]*(?:のみ)?((?:(?:${DAYS})\\s?[:：]?\\s?)?)(${RANGE}(?:\\s?[・、/]\\s?(?:夜|昼|ディナー|ランチ)?\\s?${RANGE})*)((?:\\s?\\([^)]{1,24}\\))?)`);
/** 여닫는 시간을 우리말로: "月〜金 11:30〜16:00・17:00〜23:00、土日 11:30〜23:00" -> "월~금 11:30~16:00·17:00~23:00, 토일 11:30~23:00" */
export function hoursOf(text) {
  const t = text.normalize('NFKC').replace(/[～]/g, '〜');
  if (/営業時間[^\d\n]{0,8}24時間|24時間(営業|オープン)/.test(t)) return '24시간';
  const at = t.search(new RegExp(`(?:${DAYS}\\s?[:：]?\\s?)?${RANGE}`)); if (at < 0) return null;
  const word = t.slice(Math.max(0, at - 10), at);
  if (/ランチ|昼|朝食|モーニング|ディナー|清掃|ティー/.test(word) && !/営業/.test(word)) return null; // 점심 시간만 적힌 것은 여닫는 시간이 아니다
  let rest = t.slice(at); const out = [];
  while (out.length < 4) {
    const m = rest.match(SEG); if (!m) break;
    const lo = m[3].match(/L\.?O\.?\s?(\d{1,2}:\d{2})/i);
    const time = m[2].replace(/時(\d{2})分?/g, ':$1').replace(/時/g, ':00').replace(/\s/g, '').replace(/[〜\-–]/g, '~').replace(/[・、/]/g, '·').replace(/(夜|昼|ディナー|ランチ)/g, '').replace(/翌/g, '다음 날 ');
    out.push(`${m[1] ? `${daysKo(m[1].replace(/[:：]/g, ''))} ` : ''}${time}${lo ? `(주문은 ${lo[1]}까지)` : ''}`);
    rest = rest.slice(m[0].length);
  }
  if (out.length === 1 && /^\s*(は|の(?!間)|に|ランチ|限定|ティー)/.test(rest)) return null; // "11:30〜14:30はランチも" 는 점심 이야기다
  return out.length ? out.join(', ') : null;
}
const ORDINAL = { 1: '첫째', 2: '둘째', 3: '셋째', 4: '넷째', 5: '다섯째' };
/** 쉬는 날을 적은 말: "火曜定休" -> "화요일". 답이 좀처럼 적지 않아서 있으면 따로 찍는다 */
export function closedOf(text) {
  const t = text.normalize('NFKC');
  const D = '(?:第[\\d・]+)?[月火水木金土日](?:曜日?)?', L = `(${D}(?:[・、/と]${D})*)`;
  const m = t.match(new RegExp(`${L}(?:が|は)?(?:定休|休み|休業|休館|店休)`)) || t.match(new RegExp(`(?:定休日|休業日|休館日)[はが:：\\s(]*${L}(?!本)`));
  if (m && !/^日$/.test(m[1])) return m[1].replace(/第([\d・]+)/g, (x, n) => ` ${n.split('・').map((k) => ORDINAL[k] || `${k}째`).join('·')} 주 `).replace(/曜日?/g, '').replace(/[月火水木金土日]/g, (d) => DAY_KO[d]).replace(/[・、/と]/g, '·').replace(/·\s+/g, ', ').trim() + '요일';
  if (/不定休/.test(t)) return '정해진 요일 없음';
  if (/年中無休|無休/.test(t)) return '쉬는 날 없음';
  return null;
}

// 메뉴로 볼 낱말: 이 가운데 하나가 들어 있어야 음식 이름으로 본다
const DISH = /ラーメン|らーめん|らあめん|つけ麺|担々麺|担担麺|そば|蕎麦|うどん|うどん|パスタ|スパゲ|ナポリタン|ボロネーゼ|カルボナーラ|ピザ|ピッツァ|マルゲリータ|リゾット|丼|どん$|重$|めし|飯$|ごはん|ライス|カレー|カリー|ハンバーグ|ステーキ|ビーフ|ポーク|チキン|ローストビーフ|とんかつ|カツ|かつ|フライ|コロッケ|唐揚|からあげ|ザンギ|天ぷら|天丼|とり天|焼き鳥|焼鳥|つくね|手羽|串|餃子|焼売|小籠包|麻婆|炒飯|チャーハン|ちゃんぽん|皿うどん|鍋|しゃぶ|すき焼|すきやき|おでん|寿司|鮨|すし|刺身|刺し|さば|鯖|鯛|まぐろ|マグロ|うなぎ|鰻|うな重|ひつまぶし|牡蠣|カキ|海老|エビ|えび|蟹|かに|カニ|いくら|ウニ|うに|明太|めんたい|味噌煮|味噌カツ|もつ|ホルモン|牛タン|牛たん|カルビ|ロース|ジンギスカン|お好み焼|もんじゃ|たこ焼|明石焼|焼きそば|オムライス|シチュー|グラタン|ドリア|サラダ|スープ|サンド|トースト|ホットドッグ|バーガー|パンケーキ|ホットケーキ|フレンチトースト|ワッフル|ケーキ|タルト|パフェ|プリン|ぜんざい|あんみつ|わらび餅|団子|大福|どら焼|かき氷|アイス|ソフトクリーム|ジェラート|クリームソーダ|ソーダ|コーヒー|珈琲|ラテ|カプチーノ|エスプレッソ|抹茶|ほうじ茶|紅茶|ココア|スムージー|クロワッサン|ドーナツ|マフィン|スコーン|シュークリーム|モンブラン|カヌレ|クレープ|ガレット|おにぎり|定食|御膳|プレート|モーニング|湯豆腐|湯葉|豆腐|漬け|焼き$|煮$|揚げ$|雑炊|茶漬|トルコライス|タコライス|ゴーヤ|ソーキ|きりたんぽ|せんべい汁|冷麺|じゃじゃ麺|ほうとう|きしめん|あんかけ/;
const NOT_DISH = /[街区町村聖]$|激戦区|聖地|専門店|食堂|レストラン|カフェ|喫茶|酒場|倶楽部|クラブ|協会|本舗|本家|商店|市場|横丁|通り|フェア|セット内容|コース|ランチ$|ディナー|グルメ|名物$|文化|発祥|シリーズ|メニュー|ランキング|放題|体験|グランプリ|決定戦|元祖$|珈琲店|館$|屋さん|やさん|邸宅|専門|を求めて|御三家|No\.?\d|一頭買い|おいしい$|らしい$|のみ$|で美味し|との|とワイン|蕎麦前|^よるごはん$|山本$/;

/**
 * 따옴표 「」 안에 든 메뉴 이름. 음식 낱말이 든 것만 고르고, 가게 이름(others)과 겹치면 버린다.
 * 점원에게 내미는 "○○ 하나 주세요"에 그대로 들어가므로 애매하면 뺀다.
 */
export function menuOf(text, name, others = []) {
  const out = [];
  const n = norm(name);
  for (const m of text.matchAll(/[「『]([^」』\n]{2,16})[」』]/g)) {
    const w = m[1].trim();
    const wn = norm(w);
    if (wn.length < 2 || n.includes(wn) || wn.includes(n) || others.some((o) => o.length >= 3 && (o.includes(wn) || wn.includes(o)))) continue;
    if (/[。、！!？?（(）)・／/\s]/.test(w) || !DISH.test(w) || NOT_DISH.test(w)) continue;
    if (!out.includes(w)) out.push(w);
  }
  return out.slice(0, 4);
}

const META = /^(?:住所|所在地|場所|アクセス|営業時間|定休日|公式|電話|TEL|URL|予算|価格|料金|評価|ジャンル|最寄|リンク|ウェブ|地図|口コミ|予約|支払|席数|駐車場)/i;
const LEAD = /^(?:(?:特徴|評価|おすすめポイント|おすすめ理由|おすすめ|ポイント|魅力|こんな人に|雰囲気|概要|説明|名物|料理|人気メニュー|見どころ|メニュー|詳細|内容|コメント)[・／/と]?)+\s*[:：]\s*/;
// 목록에 이름이 올랐다는 말뿐이고 어떤 집인지는 말하지 않는 문장
const LISTED = /挙が|挙げ|選ばれてい|選出され|紹介され|掲載|載って|ランキング|ランクイン|首位|上位|候補|選択肢|入っています|名前が|リスト|検索結果|とのことです|確認して|おすすめです。?$|があります。?$|人気(?:です|があります|だそうです|とされています)。?$/;
const TELLS = /楽しめ|味わえ|味わう|食べられ|飲める|過ごせ|自慢|名物|看板|老舗|創業|こだわ|専門|手打ち|自家製|炭火|炭焼|窯|絶品|限定|雰囲気|個室|眺め|景色|夜景|庭|古民家|レトロ|源泉|露天|サウナ|泉質|客席|カウンター|テラス|焙煎|手作り|手づくり|新鮮|濃厚|ふわ|とろ|サクサク|もちもち|ボリューム/;
/** 닫히지 않은 괄호와 따옴표 뒤를 자르고, 말이 끝나지 않은 토막이면 버린다 */
function whole(s) {
  for (const [a, b] of ['()', '（）', '「」', '『』']) if (s.split(a).length > s.split(b).length) s = s.slice(0, s.lastIndexOf(a));
  s = s.trim();
  return /(?:[、,・:：]|[はがをにでとやのもへて]|から|なら|まで|より)$/.test(s) ? '' : s;
}
const ENDS = /(?:[。！!]|です|ます|ました|ません|でした|評判|人気|魅力|自慢|名物|絶品)$/;
/**
 * 식권에 따올 한 문장. 답 원문에서 그 가게가 어떤 집인지 말한 문장 하나만 고른다(길어도 90자).
 * 주소, 시간, 값만 적힌 토막은 고르지 않는다. 마땅한 문장이 없으면 null. 전체 답은 GenRank.com 링크로 보낸다.
 */
export function quoteOf(text, name, { phrase = false } = {}) { // phrase: 이름 앞에 붙은 꾸밈말. 문장이 아니라 “…が楽しめる蕎麦店” 꼴이다
  const n = norm(name), shop = name.normalize('NFKC');
  const flat = text.normalize('NFKC').replace(/\s*—\s*[￥¥][\d,~～〜\-– ]+(?:以上)?/g, '');
  let best = null, top = -99;
  for (const line of flat.split('\n')) {
    let l = line.trim().replace(LEAD, '');
    if (META.test(l)) continue;
    // "가게 이름: 설명", "갈래: 가게 이름 — 설명", "가게 이름は、설명"은 이름을 뗀 설명만 본다
    const { flat: lf, at } = mapped(l);
    let from = lf.indexOf(n), len = n.length;
    for (let L = n.length - 1; from < 0 && L >= Math.max(3, Math.ceil(n.length * 0.6)); L--) { from = lf.indexOf(n.slice(0, L)); len = L; }
    if (from >= 0 && from <= 24) {
      const rest = l.slice(at[from + len - 1] + 1).replace(/^[」』"”）)]*\s*(?:[（(][^）)]*[）)])?/, '');
      const cut = rest.match(/^[^。、:：—–]{0,14}?\s*(?:[:：]|—|–|\s-\s|は、?|も、?|[、,])\s*(.{10,})$/);
      if (cut) l = cut[1].replace(LEAD, '');
    }
    for (const raw of l.split(/(?<=[。！!])/)) {
      let s = raw.trim().replace(/[（(]出典.*$/, '').replace(/^[、。・\-—–:：\s]+/, '').replace(/^[^:：。「」\d]{1,14}[:：]\s*/, '').replace(/[（(][^）)]{0,60}(?:徒歩|駅|丁目|円|時|評価|予算|¥|[\d,]+件)[^）)]{0,40}[）)]/g, '').trim();
      s = whole(s.replace(/^[^、。「」]{1,14}(?:では|なら|として|としては|の中では|に|は)、/, (m) => (/(?:では|なら|として|としては)、$/.test(m) ? '' : m)));
      if (/→|【|^\d+[.)]|\d位|\d\.\d{2}(?!\d)/.test(s) || !(phrase ? TELLS.test(s) : ENDS.test(s))) continue;
      const said = s.split(shop).join(''); // 가게 이름에 든 음식 낱말(吉塚うなぎ屋)은 설명으로 치지 않는다
      if (LISTED.test(s) && !TELLS.test(said) && !DISH.test(said) && !/百名店|ミシュラン|受賞|選べる/.test(said)) continue;
      if (META.test(s) || s.length < 12 || norm(s).length < n.length + 6 && norm(s).includes(n.slice(0, 4))) continue;
      if (!/[ぁ-ん]/.test(s) || /https?:|\d{2,4}-\d{2,4}-\d{3,4}|〒/.test(s)) continue;
      if (s.length > 90) { const cut = s.slice(0, 88); const at = Math.max(cut.lastIndexOf('、'), cut.lastIndexOf('。')); s = `${whole(`${cut.slice(0, at > 40 ? at : 86)}`) || cut.slice(0, 86)}…`; }
      const point = 10 - Math.abs(s.length - 46) / 12 + (DISH.test(s) ? 3 : 0) + (/人気|名物|評判|自慢|楽しめ|味わえ|こだわ|おすすめ|地元|老舗|看板|絶品|雰囲気/.test(s) ? 3 : 0) - (/丁目|番地|徒歩|\d{1,2}:\d{2}/.test(s) ? 5 : 0) - (/掲載|ランキング|候補|選択肢|紹介されて|などが(?:あり|人気|挙)|Yahoo|食べログ|口コミ評価|評価は|\d\.\d{1,2}/.test(s) ? 5 : 0) - (norm(s).startsWith(n) ? 1 : 0);
      if (point > top) { top = point; best = s; }
    }
  }
  return best && { ja: best, point: top };
}
