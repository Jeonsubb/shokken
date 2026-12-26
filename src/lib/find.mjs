// 이름으로 찾기. 사이트를 만들 때 색인을 조각으로 나눠 두고, 화면에서는 친 글자에 맞는 조각 하나만 받는다.
// 화면 쪽(src/ui/app.js)도 같은 규칙으로 글자를 다듬고 같은 번호를 셈한다. test/dict.test.mjs 가 둘이 같은지 본다.
/** 사람마다 다르게 적는 한글 표기를 한쪽으로 모은다: 마츠야마와 마쓰야마, 쥬와 주, 삿뽀로와 삿포로 */
export const SAME = [['츠', '쓰'], ['쯔', '쓰'], ['쥬', '주'], ['쵸', '초'], ['츄', '추'], ['죠', '조'], ['까', '카'], ['꾸', '쿠'], ['꼬', '코'], ['끼', '키'], ['께', '케'], ['따', '타'], ['또', '토'], ['떼', '테'], ['빠', '파'], ['뽀', '포'], ['뿌', '푸'], ['삐', '피'], ['뻬', '페'], ['짱', '창'], ['셜', '설'], ['꼳', '콧'], ['오오', '오'], ['우우', '우'], ['에이', '에'], ['동경', '도쿄'], ['대판', '오사카'], ['경도', '교토']];
export const PARTS = 512;
export const tidy = (s) => SAME.reduce((t, [a, b]) => t.replaceAll(a, b), String(s).normalize('NFKC').toLowerCase().replace(/[\s・･·.,'’&\-‐−–—~〜()（）「」『』]/g, ''));
/** 두 글자를 조각 번호로 */
export const partOf = (two) => { let h = 7; for (const c of two) h = (h * 31 + c.codePointAt(0)) % 65521; return h % PARTS; };
/** 이름 하나가 들어갈 조각들. 일본어 이름은 어느 두 글자로 찾아도 나오게, 한글 읽기는 낱말 첫머리로 찾으면 나오게 한다 */
export function partsOf(name, ko) {
  const out = new Set(), ja = [...tidy(name)];
  for (let i = 0; i + 1 < ja.length; i++) out.add(partOf(ja[i] + ja[i + 1]));
  const words = String(ko || '').split(/\s+/).filter(Boolean);
  words.forEach((_, i) => { const w = [...tidy(words.slice(i).join(''))]; if (w.length > 1) out.add(partOf(w[0] + w[1])); });
  return out;
}
