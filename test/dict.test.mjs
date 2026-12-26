import { menuKo } from '../src/dict/menu.mjs';
import { menuOf } from '../src/lib/read.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { BUTTONS, buttonsFor, PANELS } from '../src/dict/buttons.mjs';
import { SCENES, AVOID, PEOPLE } from '../src/dict/phrases.mjs';
import { makeYomi } from '../src/lib/yomi.mjs';
import { rubyOf, align, romajiToHira } from '../src/lib/ruby.mjs';

const said = (own, common = '') => [{ own, common }];
const D = 'places-dining';
test('버튼: 이름과 소개 글의 낱말로 나눈다', () => {
  assert.equal(buttonsFor(D, '博多水炊き 花の家', said('鶏のだしが自慢です。'))[0], 'mizutaki');
  assert.equal(buttonsFor(D, '花の家', said('秘伝のタレで食べる鰻が評判です。'))[0], 'unagi');
  assert.equal(buttonsFor(D, '花の家', said('落ち着いた店です。'))[0], 'sonota');
});
test('버튼: 닭으로 만든 ひつまぶし는 장어가 아니다', () => {
  assert.ok(!buttonsFor(D, '花の家', said('ひつまぶしの鶏肉版が楽しめる鶏料理の店です。')).includes('unagi'));
  assert.ok(!buttonsFor(D, '花の家', said('のどぐろをひつまぶしスタイルで味わえます。')).includes('unagi'));
});
test('버튼: 제 몫의 글에 단서가 없을 때만 함께 걸리는 말을 본다', () => {
  assert.equal(buttonsFor(D, '花の家', said('手打ちそばの店', '焼肉なら'))[0], 'soba');
  assert.equal(buttonsFor(D, '花の家', said('', '焼肉なら'))[0], 'yakiniku');
});
test('버튼 이름은 겹치지 않고 우리말, 일본어, 뜻이 모두 있다', () => {
  assert.equal(new Set(BUTTONS.map((b) => b.id)).size, BUTTONS.length);
  for (const b of BUTTONS) assert.ok(b.ko && b.ja && b.gloss && b.paper && PANELS.some((p) => p.leaf === b.leaf), b.id);
});
test('가게 이름 읽기: 확실하면 끝까지, 모르는 한자가 있으면 다 읽었다고 하지 않는다', async () => {
  const regions = JSON.parse(await readFile(new URL('../data/sample/ja/regions.json', import.meta.url), 'utf8'));
  const yomi = makeYomi(regions), say = (n) => yomi(n, 'jp-tokyo-shibuya');
  assert.deepEqual(say('THE RIGOLETTO 渋谷'), { text: 'THE RIGOLETTO 시부야', full: true });
  assert.equal(say('一蘭 渋谷店').text, '이치란 시부야점');
  const odd = say('鰯鯖鯵庵 渋谷店'); assert.ok(!odd || odd.full === false);
});
test('점원에게 보여줄 말: 모두 일본어, 읽는 법, 뜻이 있고 빈칸이 채워진다', () => {
  for (const [leaf, scenes] of Object.entries(SCENES)) for (const sc of scenes) for (const l of sc.list) {
    assert.ok(l.ja && l.ko, `${leaf} ${sc.scene} ${l.id}`); assert.match(l.ja, /[ぁ-んァ-ヶ一-龥]/); assert.doesNotMatch(l.ja, /[가-힣]/);
    for (const m of l.ja.match(/\{\w+\}/g) || []) assert.ok(['{x}', '{n}', '{N}', '{menu}'].includes(m), `${l.id} ${m}`);
  }
  // [우리말, 일본어, 소리]. 넷째 칸이 있으면 알레르기를 말할 때 쓰는 같은 꼴의 묶음이다
  for (const a of AVOID.flatMap((x) => [x.slice(0, 3), ...(x[3] ? [x[3]] : [])])) { assert.equal(a.length, 3); assert.match(a[0], /[가-힣]/); assert.doesNotMatch(a[1], /[가-힣]/); assert.match(a[2], /[가-힣]/); }
  assert.ok(PEOPLE[1] && PEOPLE[12]);
});
test('읽기: 외래어는 외래어 표기에 가깝게, 일본말 이름은 소리대로', () => {
  const y = makeYomi([]), read = (w) => y(w)?.text;
  assert.equal(read('カフェ モーツァルト'), '카페 모차르트');
  assert.equal(read('アンリ・シャルパンティエ'), '앙리 샤르팡티에');
  assert.equal(read('ドルチェ'), '돌체');
  assert.equal(read('グリンコーヒー'), '그린 커피');
  assert.equal(read('カフェ フィオーレ'), '카페 피오레');
  assert.equal(read('レストラン ピエール'), '레스토랑 피에르');
  assert.equal(read('カフェ ハルカス'), '카페 하루카스');
  assert.equal(read('喫茶 タルマーリー'), '킷사 타루마리');
});
test('읽기: 한 글자 이름은 홀로 서 있을 때만, 지점 이름만으로는 읽었다고 하지 않는다', () => {
  const y = makeYomi([{ slug: 'jp-ishikawa-kanazawa', name_ja: '金沢駅', name_ko: '가나자와역' }, { slug: 'x', name_ja: '金沢', name_ko: '가나자와' }]), read = (w) => y(w);
  assert.equal(read('鉄板焼 匠').text, '텟판야키 타쿠미');
  assert.equal(read('すし匠').text, '스시쇼');
  assert.equal(read('仁亭'), null);
  assert.equal(read('星乃珈琲店').text, '호시노 커피점');
  assert.equal(read('本店'), null);
  assert.equal(read('もりもり寿し 金沢駅前店').text, '모리모리 스시 가나자와 역앞점');
});
test('답에 적힌 읽는 법: 한자 수에 맞고, 다른 답 두 편 이상이 똑같이 적었을 때만 받는다', () => {
  assert.equal(align('五志喜', 'ごしき'), 'ごしき');
  assert.equal(align('春日井店', 'うなぎ'), null);
  assert.equal(align('とり田', 'とりでん'), 'とりでん');
  assert.equal(align('とり田', 'すしでん'), null);
  assert.equal(romajiToHira('Tenkodo'), 'てんこど');
  assert.equal(romajiToHira('UNITED COFFEE'), null);
  const a = '**花苑堂（かえんどう）** は老舗です。', b = '花苑堂 本店（かえんどう）が人気です。', c = '花苑堂（はなぞのどう）', d = '花苑堂（うどん）';
  assert.deepEqual([...rubyOf('花苑堂 本店', [a, b])], [['花苑堂', '카엔도']]);
  assert.equal(rubyOf('花苑堂 本店', [a]).size, 0);
  assert.equal(rubyOf('花苑堂 本店', [a, a, c, c]).size, 0);
  assert.deepEqual([...rubyOf('花苑堂 本店', [a, b, c, d])], [['花苑堂', '카엔도']]);
});

test('메뉴 풀이: 끝까지 풀리는 이름만 우리말로 옮기고, 모르는 글자가 남으면 비워 둔다', () => {
  for (const [ja, ko] of [['明太たまご雑炊', '명란 달걀 죽'], ['トリュフリゾット', '트러플 리소토'], ['季節のパフェ', '제철 파르페'], ['大海老フライ＆ひれかつ定食', '왕새우 튀김 & 안심 돈카츠 정식'], ['味噌カレー牛乳ラーメン', '미소 카레 우유 라멘'], ['BIBIバーガー', 'BIBI 버거']]) assert.equal(menuKo(ja), ko);
  for (const ja of ['美桜鶏の柔ら丼', 'ペアソーダ', '潮ラーメン', 'BIBI', '']) assert.equal(menuKo(ja), '', ja);
});

test('메뉴 이름: 대회 이름이나 가게 이름은 메뉴로 세지 않는다', () => {
  const text = '「からあげグランプリ」で金賞の「チキン南蛮」が名物。「丸美珈琲店」も近く、「上野とんかつ御三家」のひとつです。';
  assert.deepEqual(menuOf(text, '食堂あおい', []), ['チキン南蛮']);
});
