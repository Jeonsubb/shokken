// 가나를 한글 소리로 적는다. 여행자들이 흔히 쓰는 적기를 따랐다(카·타·토로 시작, 츠, 긴소리 오우는 오).
// 국립국어원 외래어 표기법과 다른 곳이 있다: 돈코츠, 츠케멘처럼 한국어 여행 글에서 굳은 적기를 고른 것이다.
const BASE = {
  ア: '아', イ: '이', ウ: '우', エ: '에', オ: '오', カ: '카', キ: '키', ク: '쿠', ケ: '케', コ: '코', ガ: '가', ギ: '기', グ: '구', ゲ: '게', ゴ: '고',
  サ: '사', シ: '시', ス: '스', セ: '세', ソ: '소', ザ: '자', ジ: '지', ズ: '즈', ゼ: '제', ゾ: '조', タ: '타', チ: '치', ツ: '츠', テ: '테', ト: '토',
  ダ: '다', ヂ: '지', ヅ: '즈', デ: '데', ド: '도', ナ: '나', ニ: '니', ヌ: '누', ネ: '네', ノ: '노', ハ: '하', ヒ: '히', フ: '후', ヘ: '헤', ホ: '호',
  バ: '바', ビ: '비', ブ: '부', ベ: '베', ボ: '보', パ: '파', ピ: '피', プ: '푸', ペ: '페', ポ: '포', マ: '마', ミ: '미', ム: '무', メ: '메', モ: '모',
  ヤ: '야', ユ: '유', ヨ: '요', ラ: '라', リ: '리', ル: '루', レ: '레', ロ: '로', ワ: '와', ヰ: '이', ヱ: '에', ヲ: '오', ヴ: '부',
  ァ: '아', ィ: '이', ゥ: '우', ェ: '에', ォ: '오', ャ: '야', ュ: '유', ョ: '요', ヮ: '와', ヵ: '카', ヶ: '가',
};
const PAIR = {
  キャ: '캬', キュ: '큐', キョ: '쿄', ギャ: '갸', ギュ: '규', ギョ: '교', シャ: '샤', シュ: '슈', ショ: '쇼', ジャ: '자', ジュ: '주', ジョ: '조', チャ: '차', チュ: '추', チョ: '초', ヂャ: '자', ヂュ: '주', ヂョ: '조',
  ニャ: '냐', ニュ: '뉴', ニョ: '뇨', ヒャ: '햐', ヒュ: '휴', ヒョ: '효', ビャ: '뱌', ビュ: '뷰', ビョ: '뵤', ピャ: '퍄', ピュ: '퓨', ピョ: '표', ミャ: '먀', ミュ: '뮤', ミョ: '묘', リャ: '랴', リュ: '류', リョ: '료',
  ファ: '파', フィ: '피', フェ: '페', フォ: '포', フュ: '퓨', ティ: '티', ディ: '디', デュ: '듀', テュ: '튜', トゥ: '투', ドゥ: '두', ウィ: '위', ウェ: '웨', ウォ: '워', ヴァ: '바', ヴィ: '비', ヴェ: '베', ヴォ: '보', ヴュ: '뷰',
  チェ: '체', ジェ: '제', シェ: '셰', ツァ: '차', ツィ: '치', ツェ: '체', ツォ: '초', イェ: '예', クァ: '콰', クィ: '퀴', クェ: '퀘', クォ: '쿼', グァ: '과', グィ: '귀', グェ: '궤', グォ: '궈', スィ: '시', ズィ: '지',
};
const toKata = (s) => s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
const addFinal = (syl, jong) => { const c = syl.charCodeAt(syl.length - 1) - 0xac00; if (c < 0 || c > 11171 || c % 28) return syl + (jong === 4 ? 'ㄴ' : ''); return syl.slice(0, -1) + String.fromCharCode(0xac00 + c + jong); };
// 앞 소리의 모음이 오/우/에인지 (긴소리를 줄일 때 쓴다)
const vowel = (syl) => { const c = syl ? syl.charCodeAt(syl.length - 1) - 0xac00 : -1; if (c < 0) return ''; return ['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ'][Math.floor((c % 588) / 28)]; };

/** 가나로만 된 글을 한글 소리로. 가나가 아닌 글자는 그대로 둔다 */
export function kanaToHangul(text) {
  const s = toKata(text);
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const two = PAIR[s.slice(i, i + 2)];
    if (two) { out += two; i++; continue; }
    const ch = s[i];
    if (ch === 'ー' || ch === '〜') continue;
    if (ch === 'ン') { out = out ? addFinal(out, 4) : '은'; continue; }
    if (ch === 'ッ') { if (out && BASE[s[i + 1]]) out = addFinal(out, 19); continue; }
    if (ch === 'ウ' && out && ['ㅗ', 'ㅛ'].includes(vowel(out)) && i > 0 && !'ーウ'.includes(s[i - 1])) continue; // 오우 -> 오. 쇼우운(祥雲)의 둘째 우는 남긴다
    if (ch === 'ウ' && /[ュユフク]/.test(s[i - 1] || '')) continue; // 슈우 -> 슈, 후우 -> 후. 마츠우라(松浦)처럼 낱말이 갈리는 츠우는 둔다
    out += BASE[ch] || ch;
  }
  return out;
}
/** 한자 이름 ja 를 읽는 법 yo 대로. 堂の浦(どうのうら)의 う 는 긴소리가 아니라 浦 의 첫소리라 살려 적는다 */
export const sayName = (ja, yo) => kanaToHangul(/[のノ][\u4e00-\u9fff]/.test(ja) && yo.split('の').length === 2 ? yo.replace('のう', 'の|う') : yo).replace('|', '');
/** 외래어로 볼 만한 표시(긴소리, 작은 모음, ッ으로 닫힌 끝소리)가 있는가. アスナル 같은 일본말 이름은 소리대로 둔다 */
export const isLoan = (w) => /[ァィゥェォヴー]|デュ|(?:ッ[クグトドプジ]|ッシュ|ックス|ン[クグトドプ]|ル[クトドスズ])$/.test(w);
const FINAL = { ㄱ: 1, ㄴ: 4, ㄹ: 8, ㅁ: 16, ㅂ: 17, ㅇ: 21 };
const close = (out, jong) => { const c = out ? out.charCodeAt(out.length - 1) - 0xac00 : -1; if (c < 0 || c > 11171 || c % 28) return null; return out.slice(0, -1) + String.fromCharCode(0xac00 + c + FINAL[jong]); };
const BARE = { ト: '트', ド: '드', ク: '크', グ: '그', プ: '프', ブ: '브', フ: '프', ヴ: '브' };
const ER = { ター: '터', ダー: '더', カー: '커', ガー: '거', サー: '서', ザー: '저', ナー: '너', バー: '버', パー: '퍼', マー: '머', ラー: '러', ファー: '퍼', ヴァー: '버', チャー: '처', ジャー: '저', シャー: '셔' };

/** 외래어를 외래어 표기에 가깝게: パシフィック -> 파시픽, クラフト -> 크라프트. 규칙이 못 맞히는 이름은 낱말표에 적는다 */
export function loanToHangul(text) {
  let s = toKata(text), tail = '';
  const plural = s.length >= 6 && s.endsWith('ーズ'), stem = plural ? s.slice(0, -1) : s;
  const er = stem.length >= 4 && Object.keys(ER).sort((a, b) => b.length - a.length).find((k) => stem.endsWith(k));
  if (er) { tail = ER[er] + (plural ? '즈' : ''); s = stem.slice(0, -er.length); }
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const rest = s.slice(i), nx = s[i + 1] || (tail ? 'タ' : ''), last = i + 1 >= s.length && !tail;
    const hard = last || /[カ-ヂツ-モラ-ロワヴ]/.test(nx); // 뒤에 모음이 오지 않는 자리
    if (/^ション/.test(rest)) { out += '션'; i += 2; continue; }
    if (!tail && /^ッシュ$/.test(rest)) { out += '시'; break; }
    if (!tail && /^ケット$/.test(rest)) { out += '켓'; break; }
    if (!tail && /^ーヌ$/.test(rest) && close(out, 'ㄴ')) { out = close(out, 'ㄴ'); break; }
    if (!tail && /^ール$/.test(rest) && /(?:[イキギシジチニヒビピミリィ]エ|ワ|ュ)$/.test(s.slice(0, i))) { out += '르'; break; } // 프랑스말 끝소리: ピエール, テロワール
    if (/^[ケゲセゼテデネベペメレ]ー(?:[クグトドプブスムンパタカキ]|ジ(?!ュ))/.test(rest)) { out += `${BASE[s[i]]}이`; i++; continue; }
    const two = s.slice(i, i + 2);
    if (two === 'キャ' || two === 'ギャ') { out += two === 'キャ' ? '캐' : '개'; i++; continue; }
    if (PAIR[two]) { out += PAIR[two]; i++; continue; }
    const ch = s[i];
    if (ch === 'ー') continue;
    if (/^[スズツ]ー/.test(rest)) { out += { ス: '수', ズ: '주', ツ: '투' }[ch]; i++; continue; }
    if (ch === 'ン') {
      if (!tail && /^ング$/.test(rest) && close(out, 'ㅇ')) { out = close(out, 'ㅇ'); break; }
      out = close(out, /[バパビピブプベペボポ]/.test(nx) ? 'ㅁ' : /[カ-ゴ]/.test(nx) ? 'ㅇ' : 'ㄴ') || `${out}은`; continue;
    }
    if (ch === 'ッ') {
      const c = s[i + 1], after = s[i + 2], shut = !after ? !tail : c === 'ク' && after === 'ス';
      if (shut && c === 'ク' && close(out, 'ㄱ')) { out = close(out, 'ㄱ'); i++; }
      else if (shut && c === 'プ' && close(out, 'ㅂ')) { out = close(out, 'ㅂ'); i++; }
      continue; // 겹소리는 적지 않는다: ピアッザ -> 피아자
    }
    if (hard && ch === 'ル' && out) { out = close(out, 'ㄹ') || `${out}르`; continue; }
    if (hard && ch === 'ム' && close(out, 'ㅁ')) { out = close(out, 'ㅁ'); continue; }
    if (hard && BARE[ch] && (out || /[ラ-ロ]/.test(nx) && !/^.ル(?:$|[カ-ヂツ-モラ-ロワヴ])/.test(rest))) { out += BARE[ch]; continue; } // 말머리에서는 ラ행 앞에서만: トレス, ドロップ
    out += (ch === 'フ' ? '푸' : BASE[ch]) || ch;
  }
  return out + tail;
}
export const isKana = (s) => /^[\u3040-\u30ffー]+$/.test(s);
