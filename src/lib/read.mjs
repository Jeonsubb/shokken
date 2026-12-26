// 한 가게를 말한 대목에서 값, 역과 걷는 시간, 여닫는 시간, 쉬는 날, 따옴표 속 메뉴 이름, 따올 문장을 읽는다.
// 대목을 찾는 일은 locate.mjs 가 한다. 모두 정규식 규칙이다. 지어내는 값은 없고, 못 읽으면 비워 둔다.

export const norm = (s) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').normalize('NFKC').toLowerCase().replace(/[\s\u3000\\*_`「」『』（）()\[\]【】・･,，、。.:：\-‐−–—~〜／/&＆'’"“”!！?？]/g, '');

/** 글자마다 norm 을 거친 글자와 원래 자리를 짝지어, norm 글에서 찾은 자리를 원문 자리로 되돌린다 */
export function mapped(line) {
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
    const told = norm(tail); // "A、B：「B」は…" 처럼 뒤의 말이 그 가운데 한 집만 가리키면 나머지에는 붙이지 않는다
    if (/^[\s*]*[:：]/.test(tail) && names.every((x, i) => i === last || x.joined) && (told.includes(n) || !others.some((o) => o.length >= 3 && told.includes(o)))) return { own: [`${lead(me)} ${line.slice(names[me].s, names[me].e)}${tail.split(/(?<=。)/)[0]}`.trim(), ...rest].join('\n'), common: '', shared: spots.length, lead: '' }; // "A、B：どちらも銭湯で…" 는 둘 다의 이야기다
    return { own: [`${lead(me)} ${line.slice(names[me].s, names[me].e)}`.trim(), ...rest].join('\n'), common: `${topic} ${k === me ? '' : lead(k)} ${tail}`.trim(), shared: spots.length, lead: lead(me) };
  }
  const next = me < last ? names[me + 1].s : line.length;
  let own = line.slice(names[me].s, next);
  if (me === last) { if (/^\s*(?:[、,／/・]|[）)][^。]{0,3}$)/.test(line.slice(names[me].e))) own = line.slice(names[me].s, names[me].e); } // "…A、이 가게、ひょうたん寿司）。" 뒤에 이어 적힌 것은 우리가 모르는 다른 가게다
  else own = own.replace(/[^、。]*[「『“"]\**$/, ''); // "…。近くの蕎麦店「B」" 의 꼬리는 다음 가게 이야기다
  return { own: [own, ...rest].join('\n'), common: `${line.slice(0, names[0].s)} ${tail}`, shared: spots.length };
}

/** 화면에 보일 글: 마크다운 기호와 링크, 구글 장소 카드의 별점 줄을 걷어 낸다 */
export function clean(block) {
  return block
    .replace(/^\s*\|(.*)\|\s*$/gm, (x, row) => row.split('|').map((c) => c.trim()).filter(Boolean).join('\n')) // 표로 적은 답은 칸마다 한 줄
    .replace(/\(\[[^\]]*\]\([^)]*\)\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\*\*|__|`/g, '')
    .replace(/（(?:\[\d+(?:-\d+)?\][、,\s]*)+）|\s*\[\d+(?:-\d+)?\]/g, '')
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

// 본값에 얹는 돈과 아이 값. "サウナ追加150円", "入湯税150円", "幼児100円" 은 그 집에서 쓰는 값이 아니다
const EXTRA = /(?:追加|入湯税|別途|[+＋]|プラス|割引|タオル|レンタル|館内着|ロッカー|延長|幼児|小人|子ども|子供|こども|(?:小学生|中学生|高校生)(?!以上)|駐車|回数券|ポイント|クーポン|キャンセル)[^\d、。]{0,8}$/;
const LESS = /^\s?円?\s?(?:増|引|割|オフ|off|追加|お得|以上のお会計)/i;
/** 값. 값대로 적은 말("— ¥1,000~2,000 —", "予算: ¥2,000〜3,000")이 있으면 그것만, 없으면 낱낱이 적힌 값의 가장 낮은 것과 높은 것 */
export function budgetOf(text) {
  const t = text.normalize('NFKC').replace(/[〜～]/g, '~');
  const lows = [], highs = []; let upto = false;
  for (const m of t.matchAll(/(?:—|予算|価格帯|目安|客単価)[^\d¥\n。]{0,12}¥?\s?([\d,]{1,7})?\s?~\s?¥?\s?([\d,]{3,7})\s?円?/g)) {
    const lo = m[1] ? num(m[1]) : 0, hi = num(m[2]); if (hi < 100 || hi > 100000) continue;
    if (lo < 100) upto = true; else lows.push(lo); highs.push(hi);
  }
  if (highs.length) return lows.length ? { lo: Math.min(...lows), hi: Math.max(...highs), open: false } : { lo: Math.max(...highs), hi: Math.max(...highs), open: false, upto };
  const vals = [], from = []; // from: "700円〜" 처럼 부터로 적힌 값
  for (const m of t.matchAll(/¥\s?([\d,]{3,7})(?:\s?[~\-–]\s?¥?\s?([\d,]{3,7}))?|([\d,]{3,7})\s?(?:円\s?)?(?:[~\-–]\s?([\d,]{3,7})\s?)?円/g)) {
    if (EXTRA.test(t.slice(Math.max(0, m.index - 14), m.index)) || LESS.test(t.slice(m.index + m[0].length, m.index + m[0].length + 8))) continue;
    const got = [m[1], m[2], m[3], m[4]].filter(Boolean).map(num).filter((v) => v >= 100 && v <= 100000); vals.push(...got);
    if (got.length === 1 && /^\s?(?:前後|程度|ほど|台)?\s?(?:以上|~|から|より)/.test(t.slice(m.index + m[0].length))) from.push(got[0]);
  }
  if (!vals.length) return null;
  const lo = Math.min(...vals), hi = Math.max(...vals);
  return from.includes(hi) ? { lo, hi: lo, open: true } : { lo, hi, open: false }; // 가장 높은 값이 "1,180円〜"이면 위로는 끝을 모른다
}

const MEAL = /(ランチ|昼|ディナー|夜)(?:平均|コース|タイム|予算|目安|の?目安|の?予算|の?平均)?[^\d¥。\n]{0,8}¥?\s?([\d,]{3,7})\s?円?(?:\s?(?:~|-|–)\s?¥?\s?([\d,]{3,7}))?\s?円?\s?(~|前後|程度|以上|から|台|未満)?/g;
/** 점심 값과 저녁 값을 따로 적은 답: "ランチ 約1,800円〜3,000円 ／ ディナー 約6,000円〜15,000円". 둘 다 있을 때만 읽는다 */
export function mealsOf(text) {
  const t = text.normalize('NFKC').replace(/[〜～]/g, '~').replace(/\\~/g, '~');
  for (const line of t.split('\n')) {
    const got = {};
    for (const m of line.matchAll(MEAL)) {
      const k = /ランチ|昼/.test(m[1]) ? 'day' : 'night'; if (got[k]) continue;
      if (LESS.test(line.slice(m.index + m[0].length, m.index + m[0].length + 6))) continue;
      const lo = num(m[2]), hi = m[3] ? num(m[3]) : lo; if (lo < 300 || hi > 100000 || hi < lo) continue;
      got[k] = m[4] === '未満' ? { lo: hi, hi, upto: true } : { lo, hi, open: !m[3] && /~|以上|から|台/.test(m[4] || '') };
    }
    if (got.day && got.night) return got;
  }
  return null;
}
const CLK = '(\\d{1,2})(?::(\\d{2})|時)?';
/** 여는 동안에도 청소로 못 쓰는 때: "24時間営業ですが、浴室は毎日8:30〜10:30に清掃で利用できません" */
export function pauseOf(text) {
  const t = text.normalize('NFKC').replace(/[〜～]/g, '~');
  const m = t.match(new RegExp(`${CLK}\\s?[~\\-–]\\s?${CLK}\\s?(?:は|に|の間は|まで|\\))?[^。\\n\\d]{0,10}(?:清掃|利用不可|入浴不可|利用できません|入浴できません)`)) || t.match(new RegExp(`清掃(?:時間|のため)?\\s?[:は(]?\\s?(?:毎日)?\\s?${CLK}\\s?[~\\-–]\\s?${CLK}`));
  return m ? `${m[1]}:${m[2] || '00'}~${m[3]}:${m[4] || '00'}` : null;
}

// 히라가나가 든 역 이름. 이 밖에는 히라가나를 역 이름의 끝으로 보고 그 뒤만 쓴다("本店は函館駅" -> "函館駅")
const HIRA_STATION = /(?:流山おおたかの森|おおたかの森|松江しんじ湖温泉|びわ湖浜大津|たまプラーザ|豊水すすきの|すすきの|なかもず|つくば|千葉みなと|みなとみらい|あおば通|さくら夙川|かしわ台|なんば|はりまや橋|藤の牛島|溝の口|自由が丘|島の関|ときわ台|第一通り|さっぽろ|あびこ|いわき|さいたま新都心|新さっぽろ|ひばりヶ丘|つきみ野|あざみ野|ことでん瓦町|むつ湊|うるま|おもろまち|てだこ浦西|ふじみ野|みどり台|西なかじま南方)駅$/;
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
  let m = t.match(/バス停[^。\n]{0,24}?徒歩\s?約?\s?(\d{1,2})\s?分/);
  if (m && !/駅[^。\n]{0,14}徒歩/.test(m[0])) return { station: null, min: Number(m[1]), bus: true };
  m = t.match(/([^\s、。,（()「」:：・\/|]{1,16}?駅)[^。\n]{0,14}?徒歩\s?約?\s?(\d{1,2})\s?分/);
  if (m) return { station: stationOf(m[1]), min: Number(m[2]) };
  m = t.match(/([^\s、。,（()「」:：・\/\[|]{1,20})(?:\([^)]{1,12}\))?\[[^\]]{1,20}\]\s?徒歩\s?(\d{1,2})\s?分/) || t.match(/、([^\s、。,（()「」:：・\/\[|]{1,12})(?:\([^)]{1,12}\))?徒歩\s?(\d{1,2})\s?分\)/); // Yahoo! JAPAN 의 "松戸[東口1]徒歩2分", "県庁前(沖縄県)[出口]徒歩2分"
  if (m) return { station: `${m[1].replace(/駅$/, '')}駅`, min: Number(m[2]) };
  m = t.match(/([^\s、。,（()「」:：・\/|]{1,16}?駅)[^。\n]{0,14}?(?:歩いて|徒歩で)\s?約?\s?(\d{1,2})\s?分/);
  if (m) return { station: stationOf(m[1]), min: Number(m[2]) };
  m = t.match(/徒歩\s?約?\s?(\d{1,2})\s?分/);
  if (m) return { station: null, min: Number(m[1]) };
  m = t.match(/([^\s、。,（()「」:：・\/|]{1,16}?駅)(?:の?[^\s、。]{0,4}(?:出)?口)?から\s?約?\s?(\d{2,3})\s?(?:m|メートル)(?![a-z])/i); // "銭座町駅から226m"
  if (m && stationOf(m[1])) return { station: stationOf(m[1]), min: null, m: Number(m[2]) };
  for (const x of t.matchAll(/([^\s、。,（()「」『』:：・\/|]{1,16}?駅)(?:(?:の?[^\s、。駅]{0,5}口)?(?:から)?(?:地下街)?(直結|すぐ)|(前(?!本?町|本?通|[^\s、。]{0,4}店)|近く))([^。\n]{0,10})/g)) {
    const st = stationOf(x[1]);
    if (st && !/離れ|遠|ではな|より/.test(x[4])) return { station: st, min: null, near: x[2] || x[3] };
  }
  return null;
}

const DAY_KO = { 月: '월', 火: '화', 水: '수', 木: '목', 金: '금', 土: '토', 日: '일', 祝: '공휴일' };
const daysKo = (s) => s.replace(/[:：は]/g, '').replace(/平日/g, '평일').replace(/祝前日|祝日前/g, '공휴일 전날').replace(/祝日/g, '祝').replace(/曜日|曜/g, '')
  .replace(/[月火水木金土日祝]/g, (d) => DAY_KO[d]).replace(/[〜～]/g, '~').replace(/[・、と]/g, '·').replace(/([월화수목금토일])(공휴일)/g, '$1·$2').replace(/평일·일(?!요일)/, '평일·일요일').trim();
const TIME = '\\d{1,2}[:時]\\d{0,2}分?', RANGE = `${TIME}\\s?[~〜\\-–]\\s?翌?(?:${TIME})`;
const DAY = '(?:平日|祝前日|祝日前|祝日|祝|[月火水木金土日](?:曜日?)?)', DAYS = `(?<![料賃税資代貯本当休毎翌定末連])${DAY}(?:[・、〜~と\\-–]?${DAY})*`; // "料金" 의 金 은 금요일이 아니다
const SPAN = `(?:${RANGE}(?:\\s?[・、/]\\s?(?:夜|昼|ディナー|ランチ)?\\s?${RANGE})*|24時間(?!営業日)(?:営業)?)`;
const SEG = new RegExp(`^[\\s、/・と]*(?:のみ)?((?:(?:${DAYS})\\s?[:：は]?\\s?)?)(${SPAN})((?:\\s?\\([^)]{1,24}\\))?)`);
// 하루 가운데 한때나 일부 손님에게만 걸리는 시간. 여닫는 시간이 아니다
const PART = /ランチ|昼|朝食|朝風呂|朝割|モーニング|ディナー|夜|清掃|ティー|プラン|割引?|限定|受付|女性|男性|レディース|メンズ|コース|特典|イベント|ロウリュ|アウフグース|貸切|予約|電話|チェック|シャトル|バス|混雑|時間帯|ハッピー|滞在/;
/** "朝6時から深夜1時まで" -> "6:00〜翌1:00" */
const clock = (t) => t.replace(/(?:朝|午前)?(\d{1,2})時(?:(\d{1,2})分)?から(深夜|翌日?|夜|午後)?(\d{1,2})時(?:(\d{1,2})分)?(?:まで)?/g, (x, h, m, w, H, M) => { const e = Number(H); return `${h}:${m || '00'}〜${/深夜|翌/.test(w || '') && e < 12 ? '翌' : ''}${/夜|午後/.test(w || '') && !/深夜/.test(w) && e < 12 ? e + 12 : e}:${M || '00'}`; });
/** 여닫는 시간을 우리말로: "月〜金 11:30〜16:00・17:00〜23:00、土日 11:30〜23:00" -> "월~금 11:30~16:00·17:00~23:00, 토일 11:30~23:00". 여는 시간이라고 분명히 적힌 것만 읽는다 */
export function hoursOf(text) {
  const t = clock(text.normalize('NFKC').replace(/[～]/g, '〜'));
  let at = -1, good = 0;
  for (const m of t.matchAll(new RegExp(`(?:${DAYS}\\s?[:：は]?\\s?)?${SPAN}`, 'g'))) {
    const head = t.slice(Math.max(0, m.index - 24), m.index).split(/[。\n]/).pop(), tail = t.slice(m.index + m[0].length, m.index + m[0].length + 10);
    const label = head.match(/(?:営業時間|利用時間|開館時間|入浴時間|営業)(?:・[^\s:：]{1,6})?\s*(\([^)]*\))?\s*[:：はが]?\s*(?:通常は?|基本|目安|毎日|連日)?\s*$/) || head.match(/(?:毎日|連日)\s*$/);
    const said = (label && !PART.test(label[1] || '')) || /^\s?(?:で|に|まで|の)?(?:営業|オープン)/.test(tail) || /24時間営業/.test(m[0]) || /^24時間/.test(m[0]) && /^(?:年中無休|オープン)/.test(tail);
    const loose = !/^24時間/.test(m[0]) && /(?:^|[。、,・／/]|円|お風呂は|大浴場は|浴場は|入浴は|通常は?|サウナは|公式(?:案内|サイト)?では)\s*$/.test(head) && !PART.test(head.slice(-12)) || (/^(?:平日|月)/.test(m[0]) && /[^\s、。]{2,}は\s*$/.test(head) && !PART.test(head.slice(-14))); // "Moiは平日13:00〜23:00／土日祝10:00〜23:00"
    if (said && (label || /24時間/.test(m[0]) || !PART.test(head.slice(-8)))) { at = m.index; good = 2; break; }
    if (loose && !good) { at = m.index; good = 1; }
  }
  if (at < 0) return null;
  let rest = t.slice(at); const out = [];
  while (out.length < 4) {
    const m = rest.match(SEG); if (!m) break;
    const lo = m[3].match(/L\.?O\.?\s?(\d{1,2}:\d{2})/i), till = m[3].match(new RegExp(`\\((${DAYS})は?\\s?[〜~](\\d{1,2}:\\d{2})(?:まで)?\\)`)); // "(金・土は〜22:00)"
    const time = m[2].replace(/24時間(?:営業)?/, '24시간').replace(/時(\d{2})分?/g, ':$1').replace(/時/g, ':00').replace(/\s/g, '').replace(/[〜\-–]/g, '~').replace(/[・、/]/g, '·').replace(/(夜|昼|ディナー|ランチ)/g, '').replace(/翌/g, '다음 날 ').replace(/~(2[4-9]|3\d):(\d\d)/g, (x, h, mm) => (h === '24' && mm === '00' ? x : `~다음 날 ${h - 24}:${mm}`)).replace(/^0:00~24:00$/, '24시간');
    out.push(`${m[1] && !/^월~일$/.test(daysKo(m[1])) ? `${daysKo(m[1])} ` : ''}${time}${lo ? `(주문은 ${lo[1]}까지)` : till ? `(${daysKo(till[1])} ${till[2]}까지)` : ''}`);
    rest = rest.slice(m[0].length);
  }
  if (!out.length || /^\s?(?:PM|AM)/i.test(rest)) return null;
  if (out.length === 1 && !/24시간/.test(out[0]) && /^\s*(?:は|の(?!間)|に(?!営業)|ランチ|限定|ティー)/.test(rest)) return null; // "11:30〜14:30はランチも" 는 점심 이야기다
  return out.join(', ');
}
/** 여러 AI 가 적은 여는 시간을 견준다. 적는 방식만 다르면(平日 / 月〜金) 같은 것으로 보고 자세한 쪽을 쓴다. 정말 다르면 differ 에 모두 담는다 */
export function agreeHours(list) {
  const key = (h) => h.replace(/월~금/g, '평일').replace(/·공휴일(?= )/g, '').replace(/토·일/g, '토일').replace(/, (?=\d)/g, '·');
  const by = new Map(); for (const h of list.filter(Boolean)) if (!by.has(key(h)) || by.get(key(h)).length < h.length) by.set(key(h), h);
  const all = [...by.values()];
  return all.length > 1 ? { text: null, differ: all } : { text: all[0] || null, differ: null };
}
const ORDINAL = { 1: '첫째', 2: '둘째', 3: '셋째', 4: '넷째', 5: '다섯째' };
const REST = '(?:定休|休み|休業|休館|店休)', DAY1 = '(?:第[\\d・]+)?(?:[月火水木金土日](?:曜日?)?|祝日?)', DAYLIST = `((?<![平休定毎翌前当本末連]|\\d)${DAY1}(?:[・、/と]${DAY1})*)`;
/** 쉬는 날을 적은 말: "火曜定休" -> "화요일", "日・月曜と祝日休み" -> "일·월요일과 공휴일". 답이 좀처럼 적지 않아서 있으면 따로 찍는다 */
export function closedOf(text) {
  const t = text.normalize('NFKC');
  for (const re of [new RegExp(`${DAYLIST}(?:が|は)?${REST}`, 'g'), new RegExp(`(?:定休日|休業日|休館日)[はが:：\\s(]*${DAYLIST}(?!本)`, 'g')]) for (const m of t.matchAll(re)) {
    const days = [], nth = []; let holiday = false;
    for (const x of m[1].matchAll(/(?:第([\d・]+))?(?:([月火水木金土日])(?:曜日?)?|祝日?)/g)) {
      if (!x[2]) holiday = true; else if (x[1]) nth.push(`${x[1].split('・').map((k) => ORDINAL[k] || `${k}째`).join('·')} 주 ${DAY_KO[x[2]]}요일`); else days.push(DAY_KO[x[2]]);
    }
    const list = [days.length ? `${days.join('·')}요일` : '', ...nth].filter(Boolean).join(', ');
    if (list) return holiday ? `${list}과 공휴일` : list;
  }
  if (/不定休/.test(t)) return '정해진 요일 없음';
  if (/(?<!シーズン[はも]?|期間中?[はも]?|時期[はも]?)(?:年中)?無休/.test(t)) return '쉬는 날 없음';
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
const LEAD = /^(?:(?:特徴|評価|おすすめポイント|おすすめ理由|おすすめ|ポイント|魅力|こんな人に|雰囲気|概要|説明|名物|料理|人気メニュー|見どころ|メニュー|詳細|内容|コメント)[・／/と]?)+\s*(?:[:：]\s*|\.\s+)/;
// 답을 맺으며 묻는 사람에게 건네는 말(「もう少し絞っておすすめします」)은 가게 이야기가 아니다
const CHAT = /(?:もう少し|もっと|さらに)絞っ(?:て|た)|絞って(?:紹介|おすすめ|ご案内|提案)|^私(?:は|が|の|なら)|^迷ったら、/;
// 목록에 이름이 올랐다는 말뿐이고 어떤 집인지는 말하지 않는 문장
// 가게가 아니라 다른 데를 보라는 말(「営業情報は公式Instagramをチェック」)
const GOSEE = /をチェック|(?:Instagram|インスタグラム|公式(?:サイト|HP|ホームページ|ページ|情報|案内)?)[^。\n]{0,16}(?:で|に|は|では)[^。\n]{0,20}(?:案内|告知|確認|発信|掲載)|(?:ご|要|お)確認(?:ください|を|が必要)|お問い?合わ?せ/;
const LISTED = /挙が|挙げ|選ばれてい|選出され|紹介され|掲載|載って|ランキング|ランクイン|首位|上位|候補|選択肢|入っています|名前が|リスト|検索結果|とのことです|確認して|おすすめです。?$|があります。?$|人気(?:です|があります|だそうです|とされています)。?$/;
const TELLS = /料理(?:の(?:店|専門|名店)|店|を(?:提供|使|楽|味))|食材を|楽しめ|味わえ|味わう|食べられ|飲める|過ごせ|自慢|名物|看板|老舗|創業|こだわ|専門|手打ち|自家製|炭火|炭焼|窯|絶品|限定|雰囲気|個室|眺め|景色|夜景|庭|古民家|レトロ|源泉|露天|サウナ|泉質|客席|カウンター|テラス|焙煎|手作り|手づくり|新鮮|濃厚|ふわ|とろ|サクサク|もちもち|ボリューム/;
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
export function quoteOf(text, name, { phrase = false, as = '', want = [] } = {}) { // phrase: 이름 앞에 붙은 꾸밈말. 문장이 아니라 “…が楽しめる蕎麦店” 꼴이다. want: 이 말이 든 문장을 먼저 고른다
  const n = as || norm(name), shop = name.normalize('NFKC'); // as: 이 답에 적힌 이름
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
      let s = raw.trim().replace(/^[」』）)】]+(?:は|も|が)?、?\s*/, '').replace(/^(?:[^—。]{1,24}\s—\s){1,3}(?=[^—]{12,}$)/, '').replace(/[（(]出典.*$/, '').replace(/^[、。・\-—–:：\s]+/, '').replace(/^[^:：。「」\d]{1,14}[:：]\s*/, '').replace(/[（(][^）)]{0,60}(?:徒歩|駅|丁目|円|時|評価|予算|¥|[\d,]+件)[^）)]{0,40}[）)]/g, '').trim();
      s = whole(s.replace(/^[^、。「」]{1,14}(?:では|なら|として|としては|の中では|に|は)、/, (m) => (/(?:では|なら|として|としては)、$/.test(m) ? '' : m)));
      if (/→|【|^\d+[.)]|\d位|\d\.\d{2}(?!\d)/.test(s) || !(phrase ? TELLS.test(s) : ENDS.test(s))) continue;
      const said = s.split(shop).join(''); // 가게 이름에 든 음식 낱말(吉塚うなぎ屋)은 설명으로 치지 않는다
      if (LISTED.test(s) && !TELLS.test(said) && !DISH.test(said) && !/百名店|ミシュラン|受賞|選べる/.test(said)) continue;
      if (CHAT.test(s) || GOSEE.test(s) || /\p{Extended_Pictographic}/u.test(s)) continue; // 그림 글자가 든 문장은 따오지 않는다. 떼어 내면 원문과 달라진다
      const why = want.some((re) => re.test(s)); // 문 앞 조건을 말한 문장. "予約優先で、未就学児は入店できないので…。"처럼 안내 항목 같은 말로 시작해도 온전한 문장이면 받는다
      if ((META.test(s) && !(why && /[。！!]$/.test(s))) || s.length < 12 || norm(s).length < n.length + 6 && norm(s).includes(n.slice(0, 4))) continue;
      if (!/[ぁ-ん]/.test(s) || /https?:|\d{2,4}-\d{2,4}-\d{3,4}|〒/.test(s)) continue;
      if (s.length > 90) { const cut = s.slice(0, 88); const at = Math.max(cut.lastIndexOf('、'), cut.lastIndexOf('。')); s = `${whole(`${cut.slice(0, at > 40 ? at : 86)}`) || cut.slice(0, 86)}…`; }
      const point = 10 - Math.abs(s.length - 46) / 12 + (DISH.test(s) ? 3 : 0) + (/人気|名物|評判|自慢|楽しめ|味わえ|こだわ|おすすめ|地元|老舗|看板|絶品|雰囲気/.test(s) ? 3 : 0) - (/丁目|番地|徒歩|\d{1,2}:\d{2}/.test(s) ? 5 : 0) - (/掲載|ランキング|候補|選択肢|紹介されて|などが(?:あり|人気|挙)|Yahoo|食べログ|口コミ評価|評価は|\d\.\d{1,2}/.test(s) ? 5 : 0) - (norm(s).startsWith(n) ? 1 : 0) - (/^(?:ただし|なお|また|さらに|一方|そのため|しかし|他にも|ほかにも)/.test(s) ? 4 : 0) + (why ? 12 : 0); // 앞 문장이 있어야 뜻이 통하는 문장은 뒤로
      if (point > top) { top = point; best = s; }
    }
  }
  return best && { ja: best, point: top };
}
