// 답에 적힌 읽는 법을 찾는다: "郷土料理 五志喜（ごしき）" -> 五志喜 = ごしき
// 이름 바로 뒤 괄호만 보고, 한자 수와 이름 속 가나에 맞지 않으면 버린다: "春日井店（うなぎ）"는 읽는 법이 아니다.
import { kanaToHangul } from './kana.mjs';

const KANJI = '\\u4e00-\\u9fff々〆';
const hira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const quote = (s) => s.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&');
// 이름 끝에 붙는 흔한 말. 읽는 법에서 떼어 내면 앞의 이름만 남고, 떼어 낸 말은 낱말표가 우리말로 바꾼다
const TAIL = [['珈琲店', 'こーひーてん'], ['珈琲店', 'こーひー'], ['珈琲', 'こーひー'], ['喫茶店', 'きっさてん'], ['喫茶室', 'きっさしつ'], ['喫茶', 'きっさ'], ['食堂', 'しょくどう'], ['茶房', 'さぼう'], ['茶寮', 'さりょう'], ['茶屋', 'ちゃや'], ['温泉', 'おんせん'], ['本店', 'ほんてん'], ['総本店', 'そうほんてん'],
  ['寿司', 'ずし'], ['寿司', 'すし'], ['寿し', 'ずし'], ['鮨', 'ずし'], ['鮨', 'すし'], ['酒場', 'さかば'], ['料理', 'りょうり'], ['蕎麦', 'そば'], ['焼肉', 'やきにく'], ['製麺', 'せいめん'], ['製麺所', 'せいめんじょ'], ['酒蔵', 'さかぐら'], ['飯店', 'はんてん'], ['菜館', 'さいかん'], ['料亭', 'りょうてい'], ['割烹', 'かっぽう'], ['カフェ', 'かふぇ'], ['コーヒー', 'こーひー'], ['うどん', 'うどん'], ['そば', 'そば'], ['餃子', 'ぎょうざ']].sort((a, b) => b[0].length - a[0].length || b[1].length - a[1].length);

// 로마자로 적힌 읽는 법(Keya Coffee)을 가나로
const SYL = Object.fromEntries('a あ i い u う e え o お ka か ki き ku く ke け ko こ sa さ shi し si し su す se せ so そ ta た chi ち ti ち tsu つ tu つ te て to と na な ni に nu ぬ ne ね no の ha は hi ひ fu ふ hu ふ he へ ho ほ ma ま mi み mu む me め mo も ya や yu ゆ yo よ ra ら ri り ru る re れ ro ろ wa わ wo を ga が gi ぎ gu ぐ ge げ go ご za ざ ji じ zi じ zu ず ze ぜ zo ぞ da だ de で do ど ba ば bi び bu ぶ be べ bo ぼ pa ぱ pi ぴ pu ぷ pe ぺ po ぽ kya きゃ kyu きゅ kyo きょ sha しゃ shu しゅ sho しょ cha ちゃ chu ちゅ cho ちょ nya にゃ nyu にゅ nyo にょ hya ひゃ hyu ひゅ hyo ひょ mya みゃ myu みゅ myo みょ rya りゃ ryu りゅ ryo りょ gya ぎゃ gyu ぎゅ gyo ぎょ ja じゃ ju じゅ jo じょ bya びゃ byu びゅ byo びょ pya ぴゃ pyu ぴゅ pyo ぴょ'.split(' ').reduce((a, x, i, l) => (i % 2 ? a : [...a, [x, l[i + 1]]]), []));
export function romajiToHira(text) {
  const words = text.toLowerCase().replace(/ā/g, 'aa').replace(/ī/g, 'ii').replace(/[ūû]/g, 'uu').replace(/ē/g, 'ee').replace(/[ōô]/g, 'ou').replace(/[’'’]/g, "'").trim().split(/[\s-]+/);
  const out = words.map((w) => {
    if (w === 'coffee') return 'こーひー';
    if (w === 'cafe' || w === 'café') return 'かふぇ';
    let s = w.replace(/oh(?![aiueoy])/g, 'ou'), r = '';
    while (s) {
      const m = s.match(/^(?:[bcdfghjkmnprstwyz]{0,3}[aiueo])/);
      if (m && SYL[m[0]]) { r += SYL[m[0]]; s = s.slice(m[0].length); continue; }
      if (/^n'?(?![aiueoy])/.test(s) || /^m(?=[bmp])/.test(s)) { r += 'ん'; s = s.replace(/^[nm]'?/, ''); continue; }
      if (/^([bcdfghjkmprstwyz])\1/.test(s) || /^tch/.test(s)) { r += 'っ'; s = s.slice(1); continue; }
      return null;
    }
    return r;
  });
  return out.includes(null) ? null : out.join(' ');
}

/** 이름 한 토막과 읽는 법을 맞춰 본다. 한자 수와 이름 속 가나가 맞으면 읽는 법을, 아니면 null 을 준다 */
export function align(part, reading) {
  const said = hira(reading).replace(/こーひい|こうひい|こおひい/g, 'こーひー').replace(/[\s　]+/g, '');
  const runs = [...part.matchAll(new RegExp(`([${KANJI}]+)|([ぁ-ゖァ-ヺー]+)|(.)`, 'g'))];
  if (runs.some((m) => m[3])) return null;
  const re = runs.map((m) => (m[1] ? `[ぁ-ゖー]{${m[1].length},${m[1].length < 2 ? 5 : m[1].length * 3}}` : quote(hira(m[2])))).join('');
  return new RegExp(`^${re}$`).test(said) ? said : null;
}

// 괄호 안에 읽는 법 대신 적히는 말: "赤坂味一（ラーメン）"
const NOT_NAME = /うどん|そば|らーめん|らあめん|つけめん|きしめん|すし$|うなぎ|とんかつ|かれー|すてーき|はんばーぐ|やきとり|てんぷら|おでん|とろろ|あさり|れすとらん|いたりあん|ふれんち|ばー$|びーる|わいん|さうな|すぱ$|ほてる|かふぇ|べーかりー|かじゅある|ふぁみれす|しゅらすこ|ねっと|びゅっふぇ|ちぇーん/;

/**
 * 가게 이름 하나에 대해 답들에서 찾은 읽는 법: Map(토막 -> 한글).
 * AI 가 읽는 법을 지어낼 때가 있어, 서로 다른 답 두 편 이상이 똑같이 적었을 때만 받아들인다.
 */
export function rubyOf(name, texts, { known = () => false, loan = () => false, need = 2 } = {}) {
  const has = new RegExp(`[${KANJI}]`), core = name.normalize('NFKC').replace(/\(.*?\)/g, ' ').replace(/[・･/|「」『』【】〈〉]/g, ' ').replace(/\s+/g, ' ').trim();
  const words = core.split(' '), out = new Map();
  const branch = (w) => known(w) || /店$/.test(w);
  words.forEach((word, at) => {
    if (!has.test(word) || known(word) || (/店$/.test(word) && at > 0) || /[A-Za-z0-9]/.test(word)) return; // 아는 말과 지점 이름은 찾지 않는다
    const parts = [word];
    for (let i = 1; i < word.length - 1; i++) if (known(word.slice(0, i)) && has.test(word.slice(i)) && !known(word.slice(i)) && !/^.?店$/.test(word.slice(i))) parts.push(word.slice(i)); // 珈琲美美（びみ）
    const after = words.slice(at + 1), rest = after.every(branch) ? after.map((w) => `(?:[\\s　・]*${quote(w)})?`).join('') : ''; // 舟和 本店（ふなわ）
    const prev = words[at - 1] || '', mixedUp = prev && has.test(prev) && !known(prev); // 앞 토막도 모르는 이름이면 읽는 법이 둘 모두의 것일 수 있다
    const votes = new Map();
    for (const part of parts) {
      const re = new RegExp(`${quote(part)}${rest}[*_\\s」』]*[(（]\\s*(?:読み(?:方)?[:：]?\\s*)?([ぁ-ゖァ-ヺー・\\s]{2,30}|[A-Za-zĀ-ſ'’\\-\\s]{3,40})\\s*[)）,、/]`, 'g');
      texts.forEach((text, nth) => {
        for (const m of text.matchAll(re)) {
          const kata = /^[ァ-ヺー・\s]+$/.test(m[1]), mixed = !kata && /[ァ-ヺ]/.test(m[1]) && !/[ァ-ヺ]/.test(part);
          const said = /[A-Za-z]/.test(m[1]) ? romajiToHira(m[1]) : m[1].replace(/・/g, ' ');
          if (!said || mixed || loan(m[1].trim()) || known(m[1].trim())) continue;
          let yo = hira(said).replace(/[\s　]+/g, ''), ja = part;
          const lead = TAIL.find(([k, y]) => prev.endsWith(k) && yo.length > y.length && yo.startsWith(y)); // 喫茶 蔵（きっさくら）
          if (lead) yo = yo.slice(lead[1].length);
          yo = align(part, yo);
          if (!yo || (NOT_NAME.test(yo) && !NOT_NAME.test(hira(part)) && !/[珈蕎鮨寿鰻麺]/.test(part))) continue;
          if (mixedUp && yo.length > ja.length * 2 + 1) continue;
          const tail = TAIL.find(([k, y]) => ja.length > k.length && ja.endsWith(k) && yo.length > y.length && yo.endsWith(y));
          if (tail) { ja = ja.slice(0, -tail[0].length); yo = yo.slice(0, -tail[1].length); }
          const head = TAIL.find(([k, y]) => ja.length > k.length && ja.startsWith(k) && yo.length > y.length && yo.startsWith(y));
          if (head) { ja = ja.slice(head[0].length); yo = yo.slice(head[1].length); }
          if (!has.test(ja) || !align(ja, yo)) continue;
          const v = votes.get(ja) || votes.set(ja, new Map()).get(ja), ko = kanaToHangul(yo);
          (v.get(ko) || v.set(ko, new Set()).get(ko)).add(nth);
        }
      });
    }
    for (const [ja, v] of votes) { const [a, b] = [...v].sort((x, y) => y[1].size - x[1].size); if (a[1].size >= need && (!b || a[1].size > b[1].size)) out.set(ja, a[0]); }
  });
  return out;
}
