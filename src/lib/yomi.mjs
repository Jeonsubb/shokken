// 가게 이름을 한글로 읽는다. 낱말표(src/dict/yomi.mjs)와 가나 규칙(src/lib/kana.mjs)만 쓴다.
// 표에 없는 한자는 읽지 않고 일본어 그대로 남긴다: "博多水炊き とり田 博多本店" -> "하카타 미즈타키 とり田 하카타 본점"
import { PLACES, WORDS, BRANDS, LOAN, TAILS } from '../dict/yomi.mjs';
import { PLACES2, WORDS2, BRANDS2, BEFORE_NO, AFTER_NO, TAILS2, LOAN2 } from '../dict/yomi-more.mjs';
import { STATIONS, STATIONS_AT } from '../dict/stations.mjs';
import { PREF } from '../dict/pref.mjs';
import { WHOLE, PARTS } from '../dict/yomi-loan.mjs';
import { SHOPS, MORE, HERE, ALONE } from '../dict/yomi-shop.mjs';
import { kanaToHangul, sayName, isLoan, loanToHangul } from './kana.mjs';

const KANJI = /[\u4e00-\u9fff々〆]/, HIRA = /[ぁ-ゖ]/, KATA = /[ァ-ヺー]/, OTHER = /[A-Za-z0-9À-ɏ&'’.+%#@!?]/;
const kindOf = (c) => (KANJI.test(c) ? 'k' : HIRA.test(c) ? 'h' : KATA.test(c) ? 'K' : OTHER.test(c) ? 'o' : 's');
const SHORT_END = { バー: '바', バル: '바르', スパ: '스파' };
// 앞말에 붙여 읽는 글자(大和屋珈琲 -> 야마토야 커피)와, 뒤의 땅 이름에 붙여 읽는 글자(東船橋 -> 히가시후나바시)
const GLUE = /^[屋家亭舎庵苑園荘館楼樓閣軒堂坊丸川山島町県市駅港城橋口院宿座菜番平]$/, HEAD = /^[東西南北新本上下]$/;
// 히라가나 뒤의 긴소리 표시는 히라가나에 딸린다(はーばーど)
const runEnd = (s, i, kind) => { let j = i; while (j < s.length && (kindOf(s[j]) === kind || (kind === 'h' && j > i && s[j] === 'ー'))) j++; return j; };
// 이것만 읽혀서는 가게 이름을 읽은 것이 아니다: 본점, 역앞점, 동쪽 출구
const BRANCH = /^(?:총?본점|지점|분점|직영점|중앙점|역점|공원점|초메점|반가이점|가이점|도리점|히가시점|니시점|미나미점|기타점|본사|별관|본관|신관|.*역앞점?|.*출구점?)$/;

/**
 * 동네 이름(GenRank.com 의 name_ja, name_ko)을 더해 읽는 함수를 만든다.
 * read(한자 토막, 이름) 는 낱말표에 없는 한자의 읽는 법을 가나로 돌려주는 함수(src/lib/names.mjs). 없으면 그 한자는 일본어로 남는다
 */
export function makeYomi(regions = [], read = null) {
  const dict = new Map();
  const tails = { ...TAILS2, ...TAILS };
  for (const [ja, ko] of MORE) dict.set(ja, { ko, t: 'word' });
  for (const [ja, ko] of WORDS2) dict.set(ja, { ko, t: 'word' });
  for (const [ja, ko] of PLACES2) dict.set(ja, { ko, t: 'place' });
  for (const [ja, ko] of BRANDS2) dict.set(ja, { ko, t: 'brand' });
  for (const [ja, ko] of PLACES) dict.set(ja, { ko, t: 'place' });
  for (const r of regions) if (r.name_ja && r.name_ko && r.name_ja.length > 1) dict.set(r.name_ja, { ko: r.name_ko, t: 'place' });
  for (const [ja, ko] of Object.values(PREF)) dict.set(ja, { ko: ja === '北海道' ? ko : ko + { 都: '도', 府: '부', 県: '현' }[ja.slice(-1)], t: 'place' });
  for (const r of regions) if (r.name_ja && r.name_ko && r.name_ja.length > 1 && !/[市区町駅]$/.test(r.name_ja)) for (const [k, x] of [['市', '시'], ['区', '구']]) if (!dict.has(r.name_ja + k)) dict.set(r.name_ja + k, { ko: r.name_ko + x, t: 'place' });
  for (const [ja, ko] of WORDS) dict.set(ja, { ko, t: 'word' });
  for (const [ja, ko] of BRANDS) dict.set(ja, { ko, t: 'brand' });
  for (const [ja, ko] of SHOPS) if (!dict.has(ja)) dict.set(ja, { ko, t: 'brand' });
  const loan = new Map([...PARTS, ...LOAN2, ...LOAN]), whole = new Map(WHOLE);
  const sound = (w) => (isLoan(w) ? loanToHangul(w) : kanaToHangul(w));
  const stations = new Map(STATIONS);
  const max = Math.max(...[...dict.keys()].map((k) => k.length));
  const alone = new Map(ALONE), PREFIX = { 旧: '구', 新: '신' };

  // 가타카나 한 덩어리: 아는 말로 나뉘면 나누고, 남는 조각은 소리대로 적는다
  function kata(run) {
    if (loan.has(run) || whole.has(run)) return [loan.get(run) || whole.get(run)];
    const best = [{ cost: 0, out: [] }];
    for (let i = 0; i < run.length; i++) {
      if (!best[i]) continue;
      for (let j = i + 1; j <= run.length; j++) {
        const w = run.slice(i, j); const known = loan.get(w);
        const end = j === run.length && i > 0 && SHORT_END[w]; // レストランバー, リゾートスパ
        if (known && w.length < 3 && !end) continue; // 두 글자 이하는 다른 말 속에 섞이기 쉬워 덩어리 전체가 같을 때만 본다
        if (!known && (w.length < 2 || /^[ーンッァィゥェォャュョ]|ッ$/.test(w))) continue;
        if (known && /^[ーンッァィゥェォャュョ]/.test(run[j] || '')) continue;
        const cost = best[i].cost + (end ? 3 : known ? 1 : 2 + w.length);
        if (!best[j] || cost < best[j].cost) best[j] = { cost, out: [...best[i].out, end || known || whole.get(w) || sound(w)] };
      }
    }
    return best[run.length] ? best[run.length].out : [sound(run)];
  }

  /** 띄어쓰기 없는 한 덩어리를 조각으로 */
  function pieces(s, said = null) {
    const out = [];
    let i = 0;
    while (i < s.length) {
      const k = kindOf(s[i]);
      let hit = null;
      if (said) for (const [w, ko] of said) if (s.startsWith(w, i) && (!hit || w.length > hit.ja.length)) hit = { ja: w, ko, t: 'brand' };
      for (let L = Math.min(max, s.length - i); L >= 1 && !hit; L--) {
        const w = s.slice(i, i + L); const d = dict.get(w);
        if (!d) continue;
        if (/駅$/.test(w) && L > 1 && /^(?:前|ビル|[東西南北]口)/.test(s.slice(i + L))) continue; // 金沢駅前店은 金沢 + 駅前店
        if (/[市区]$/.test(w) && L > 1 && /^(?:役所|立)/.test(s.slice(i + L))) continue; // 水戸市役所前店은 水戸 + 市役所前 + 店
        if (/^[ァ-ヺー]+$/.test(w) && kindOf(s[i + L] || ' ') === 'K') continue;
        if (/^[ぁ-ゖ]+$/.test(w)) { // 히라가나 낱말은 덩어리의 처음이나 끝일 때만
          const atStart = i === 0 || kindOf(s[i - 1]) !== 'h', atEnd = kindOf(s[i + L] || ' ') !== 'h';
          if (!atStart && !atEnd) continue;
          if (L < 3 && !(atStart || atEnd)) continue;
        }
        hit = { ja: w, ko: d.ko, t: d.t };
      }
      if (!hit && k === 'k') {
        const L = kindOf(s[i - 1] || ' '), R = kindOf(s[i + 1] || ' '), word = [6, 5, 4, 3, 2].some((n) => dict.has(s.slice(i + 1, i + 1 + n))); // word: 뒤에 아는 낱말이 온다(蔵茶房)
        if (PREFIX[s[i]] && !['h', 'k'].includes(L) && (word || R === 'K' || /[”」』 ]/.test(s[i + 1] || ''))) hit = { ja: s[i], ko: PREFIX[s[i]], t: 'word', kun: true };
        else if (alone.has(s[i]) && !['h', 'k'].includes(L) && (!['h', 'k'].includes(R) || word || /^[のや]$/.test(s.slice(i + 1, runEnd(s, i + 1, 'h'))))) hit = { ja: s[i], ko: alone.get(s[i]), t: 'word', kun: true };
      }
      if (hit) { out.push(hit); i += hit.ja.length; continue; }
      const prev = out[out.length - 1];
      if (k === 'k') {
        const next = kindOf(s[i + 1] || ' ');
        if (s[i + 1] === 'の' && BEFORE_NO[s[i]] && kindOf(s[i - 1] || ' ') !== 'k') { out.push({ ja: s[i], ko: BEFORE_NO[s[i]], t: 'word', kun: true }); i++; continue; }
        if (AFTER_NO[s[i]] && prev && prev.ko && prev.t !== 'place' && /の$/.test(prev.ja) && next !== 'k') { out.push({ ja: s[i], ko: AFTER_NO[s[i]], t: 'tail' }); i++; continue; }
        if (tails[s[i]] && prev && prev.ko && next !== 'k') { out.push({ ja: s[i], ko: tails[s[i]], t: 'tail' }); i++; continue; }
        if (prev && prev.t === 'unknown') prev.ja += s[i]; else out.push({ ja: s[i], ko: null, t: 'unknown' });
        i++; continue;
      }
      if (k === 'h') {
        let j = runEnd(s, i, 'h');
        // 뒤쪽에 아는 낱말이 붙어 있으면 그 앞까지만 (예: まるうどん)
        for (let p = i + 1; p < j; p++) if ([...Array(j - p).keys()].some((n) => n + 1 >= 3 && p + n + 1 === j && dict.has(s.slice(p, j)))) { j = p; break; }
        if (j - i > 1 && s[j - 1] === 'お' && [6, 5, 4, 3, 2].some((n) => dict.has(s.slice(j - 1, j - 1 + n)))) j--;
        const w = s.slice(i, j);
        if (prev && w[0] === 'と' && w.length > 3 && [3, 4, 5].some((n) => dict.has(w.slice(1, 1 + n)))) { out.push({ ja: 'と', ko: '토', t: 'join' }); i++; continue; } // スシとおでん
        if (prev && w[0] === 'の' && w.length > 2) { out.push({ ja: 'の', ko: '노', t: 'join' }); out.push({ ja: w.slice(1), ko: kanaToHangul(w.slice(1)), t: 'kana' }); }
        else if (prev && ['の', 'と', 'や', 'な'].includes(w)) out.push({ ja: w, ko: kanaToHangul(w), t: 'join' });
        else out.push({ ja: w, ko: kanaToHangul(w), t: 'kana' });
        i = j; continue;
      }
      if (k === 'K') { const j = runEnd(s, i, 'K'); const w = s.slice(i, j); if (w === 'ヶ' || w === 'ケ') out.push({ ja: w, ko: '가', t: 'join' }); else if (prev && (w === 'ノ' || w === 'ト') && kindOf(s[i - 1]) === 'k' && kindOf(s[j] || ' ') === 'k') out.push({ ja: w, ko: { ノ: '노', ト: '토' }[w], t: 'join' }); else for (const [n, x] of kata(w).entries()) out.push({ ja: n ? '' : w, ko: x, t: 'kata' }); i = j; continue; }
      const j = Math.max(i + 1, runEnd(s, i, 'o'));
      out.push({ ja: s.slice(i, j), ko: s.slice(i, j), t: 'latin' }); i = j;
    }
    return out;
  }

  /** 역 이름. 모르는 한자가 하나라도 있으면 null (반만 읽은 역 이름은 길 찾는 데 쓸모가 없다) */
  function station(name, region = '') {
    const bare = name.normalize('NFKC').replace(/駅$/, '');
    const here = STATIONS_AT[region]?.[bare] || stations.get(bare);
    if (here) return `${here}역`;
    const ps = pieces(bare);
    if (!ps.length || ps.some((p) => p.ko == null || p.t === 'latin')) return null;
    return `${ps.map((p, i) => (i && p.t !== 'join' && p.t !== 'tail' ? ' ' : '') + p.ko).join('')}역`;
  }

  /** 모르는 한자와 거기 맞닿은 가나(とり田)를 한 토막으로 묶어 읽기 사전에서 찾는다 */
  function fill(ps, name, look) {
    for (let i = 0; i < ps.length; i++) {
      if (ps[i].t !== 'unknown') continue;
      let a = i, b = i; const with_ = (p) => p && (p.t === 'unknown' || p.t === 'kana' || (p.t === 'tail' && p.ko !== '점'));
      while (with_(ps[a - 1])) a--; while (with_(ps[b + 1])) b++;
      const ja = ps.slice(a, b + 1).map((p) => p.ja).join(''), got = look(ja, name);
      const shop = got && /店$/.test(ja) && /てん$/.test(got.yo); // 万世橋店 은 "만세이바시점"
      if (got) ps.splice(a, b - a + 1, { ja, ko: shop ? `${sayName(ja, got.yo.slice(0, -2))}점` : sayName(ja, got.yo), t: 'read', branch: shop, guess: !got.sure });
      i = got ? a : b;
    }
  }

  /** 이름 전체. 읽을 것이 없으면 null. said 는 답에 적힌 읽는 법(src/lib/ruby.mjs). guess 는 읽는 법을 짐작한 토막이 있다는 뜻 */
  const yomi = (name, region = '', said = null) => makeOne(name, region, said, read);
  function makeOne(name, region, said, read) {
    name = name.replaceAll('𠮷', '吉'); // 中村藤𠮷 처럼 같은 글자의 다른 꼴
    // 이름에 읽는 법이 딸려 있으면(盛喜（もりき）) 그것을 읽는다
    const paren = name.normalize('NFKC').match(/^([^()]+)\(([ぁ-ゖァ-ヺー・ &]{2,})\)(.*)$/);
    if (paren && !(/^[^A-Za-z]+$/.test(paren[1]) && /タワー|ビル|ホテル|モール|プラザ|パーク|ヒルズ|シティ/.test(paren[2]))) name = `${paren[2]} ${paren[3]}`;
    const s = name.normalize('NFKC').replace(/([ぁ-ゖァ-ヺ])[〜～~](?=[ぁ-ゖァ-ヺ])/g, '$1').replace(/([ぁ-ゖァ-ヺ])[ゝヽ]/g, '$1$1').replace(/(?<=[ァ-ヺ])[ゃゅょぁぃぅぇぉ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 96)).replace(/[／/|｜]/g, ' / ').replace(/[・･~〜～–—‐-]/g, ' ').replace(/([（(「『【〈])/g, ' $1').replace(/([)）」』】〉])/g, '$1 ').replace(/[、，]\s*/g, ', ').replace(/。/g, ' ').replace(/(\S+) \(\1\)/g, '$1').replace(/\s+/g, ' ').trim()
      .replace(/日本橋/g, region.startsWith('jp-osaka') ? 'ニッポンバシ' : 'ニホンバシ');
    const here = Object.entries(HERE).filter(([at]) => region === at || region.startsWith(`${at}-`)).flatMap(([, list]) => list);
    if (here.length) said = new Map([...here, ...(said || [])]);
    let core = 0, unread = 0, latin = 0, guess = 0; // latin: 영문 이름은 그대로 읽히므로, 뒤에 붙은 지명만 한글로 바꿔도 이름을 다 읽은 셈이다
    const words = s.split(' ').map((chunk) => {
      const m = chunk.match(/^([「『（(【〈"“]*)(.*?)([」』）)】〉"”、,。.]*)$/);
      const ps = pieces(m[2], said);
      // 한 글자 낱말(肉, 旬 따위)은 모르는 한자와 맞닿아 있으면 다른 낱말의 일부일 수 있어 읽지 않는다
      for (let i = 0; i < ps.length; i++) if (ps[i].ko && !ps[i].kun && ps[i].ja.length === 1 && ['word', 'place'].includes(ps[i].t) && [ps[i - 1], ps[i + 1]].some((q) => q && q.t === 'unknown')) ps[i] = { ...ps[i], ko: null, t: 'unknown' };
      if (read) fill(ps, name, read);
      // 모르는 한자와 맞닿은 가나는 한 낱말일 때가 많다(とり田). 함께 일본어로 남긴다
      for (let i = 0; i < ps.length; i++) if (ps[i].t === 'unknown') for (const j of [i - 1, i + 1]) if (ps[j] && ['kana', 'join', 'tail'].includes(ps[j].t)) ps[j] = { ...ps[j], ko: null, t: 'left' };
      let text = '';
      ps.forEach((p, i) => {
        const prev = ps[i - 1];
        const piece = p.ko ?? p.ja;
        if (!piece) return;
        const raw = p.ko == null, prevRaw = prev && prev.ko == null;
        // お江戸 의 お, 杉の子 의 子 처럼 한 글자로 끊기는 것과 역 이름의 역은 앞말에 붙인다
        const short = prev && (prev.ja === 'お' || p.ja === '駅' || (/^(?:[ぁ-ゖ]*の|ノ)$|[^ァ-ヺー]の$/.test(prev.ja) && piece.length === 1 && KANJI.test(p.ja[0]) && !raw && !prevRaw));
        const glue = !prev || short || p.t === 'join' || p.t === 'tail' || (raw && prevRaw) || (p.t === 'latin' && prev.t === 'latin') || (/^\d/.test(prev.ko || '') && p.t !== 'word' && p.t !== 'place')
          || (/점$/.test(p.ko || '') && p.ko === '점') || (p.t === 'read' && GLUE.test(p.ja) && !raw && !prevRaw && KANJI.test(prev.ja.slice(-1))) || (p.t === 'place' && HEAD.test(prev.ja) && ['read', 'word'].includes(prev.t)) || (prev.t === 'latin' && /^['&]/.test(p.ja)) || /^[”’]/.test(p.ja) || /[“‘]$/.test(prev.ja);
        text += (glue ? '' : ' ') + piece;
        if (p.guess) guess++;
        if (raw) unread++;
        else if (['word', 'brand', 'kana', 'kata', 'read'].includes(p.t) && /[가-힣]/.test(piece) && !BRANCH.test(piece) && !p.branch) core++;
        else if (p.t === 'latin' && /[A-Za-z]{3,}/.test(piece)) latin++;
      });
      return `${m[1]}${text}${m[3]}`;
    });
    const text = words.join(' ').replace(/\s+/g, ' ').replace(/([「『（(【〈]) /g, '$1').replace(/ ([」』）)】〉])/g, '$1').replace(/(\d) (?=초메)/g, '$1').trim()
      .replace(/ ?찬(?=야?(?:$|[\s)」』]))/g, (x) => (/ちゃん/.test(name) ? '짱' : x)); // 산짱, 킨짱야
    // 땅 이름과 지점 이름만 읽혔으면 가게 이름을 읽은 것이 아니다. 다만 이름 전체가 그것뿐이면(但馬屋, 銀座湯) 다 읽은 것이다
    if (!/[가-힣]/.test(text) || (!core && !latin && (unread || words.every((w) => BRANCH.test(w))))) return null;
    return { text, full: unread === 0, guess: guess > 0 };
  }
  /** 낱말표로 읽지 못한 토막들. 읽기 사전을 채울 때 쓴다 */
  yomi.pieces = (name, region = '') => name.normalize('NFKC').split(/\s+/).map((w) => { const ps = pieces(w); if (read) fill(ps, name, read); return ps; });
  yomi.unread = (name, region = '', said = null) => { const out = []; makeOne(name, region, said, (ja) => { out.push(ja); return null; }); return out; };
  yomi.station = station;
  yomi.known = (w) => dict.has(w) || stations.has(w) || stations.has(w.replace(/駅$/, ''));
  yomi.loan = (w) => loan.has(w) || whole.has(w);
  return yomi;
}
