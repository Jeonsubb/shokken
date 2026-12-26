import { menuKo } from '../src/dict/menu.mjs';
import { menuOf } from '../src/lib/read.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { BUTTONS, buttonsFor, PANELS } from '../src/dict/buttons.mjs';
import { brandOf } from '../src/dict/brands.mjs';
import { DISHES, dishesOf } from '../src/dict/dishes.mjs';
import { kindOf } from '../src/dict/notshop.mjs';
import { SPOTS } from '../src/dict/spots.mjs';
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
test('버튼: 음식이 분명한 낱말이 있으면 재료나 분위기 말로 고르지 않는다', () => {
  assert.equal(buttonsFor(D, '花の家', said('イタリア料理の店で、新鮮な魚介を使ったパスタが人気です。'))[0], 'italian');
  assert.ok(!buttonsFor(D, '花の家', said('イタリア料理の店で、新鮮な魚介を使ったパスタが人気です。')).includes('kaisen'));
  assert.equal(buttonsFor(D, '花の家', said('新鮮な魚介を楽しめます。'))[0], 'kaisen');
});
test('버튼: 中華蕎麦는 라멘이고 메밀국수가 아니다', () => {
  const tags = buttonsFor(D, '中華蕎麦 花の家', said('行列のできる中華蕎麦の店で、つけ麺も人気です。')); assert.equal(tags[0], 'ramen'); assert.ok(!tags.includes('soba'));
});
test('버튼: 동네 이름이나 업종 표시에 든 글자로 고르지 않는다', () => {
  const C = 'places-cafes', B = 'places-bathhouses', dining = (name, own = '落ち着いた店です。') => buttonsFor(D, name, said(own)), cafe = (own, name = '花の家') => buttonsFor(C, name, said(own));
  for (const n of ['花の家 新横浜店', '花の家 海老名店', '花の家 上海', '北海道イタリアン 花の家']) assert.ok(!dining(n).includes('kaisen'), n);
  assert.ok(dining('魚市場食堂 花の家').includes('kaisen'));
  assert.ok(!dining('花の家酒家').includes('izakaya')); assert.ok(!dining('PIZZERIA BAR 花の家').includes('izakaya')); assert.ok(dining('酒と肴 花の家').includes('izakaya'));
  assert.ok(!dining('花の家', 'ホテル出身のシェフが、まるでホテルのような空間で迎えます。').includes('hotel'));
  assert.ok(!cafe('花の家（カフェ・喫茶、京都駅徒歩3分）ラテが人気です。').includes('kissa')); assert.ok(!cafe('コーヒーショップ・喫茶店').includes('kissa')); assert.ok(cafe('昔ながらの喫茶店です。').includes('kissa'));
  assert.ok(!cafe('エスプレッソ・ディー・ワークスの店舗です。').includes('dengen')); assert.ok(!cafe('駅前の店です。', '花の家 たまプラーザ テラス店').includes('terrace'));
  assert.ok(!buttonsFor(B, '花の湯', said('地下水かけ流しの水風呂があります。')).includes('onsen')); assert.ok(buttonsFor(B, '花の湯', said('源泉かけ流しの湯です。')).includes('onsen'));
});
test('음식 이름: 다른 낱말에 묻힌 글자는 음식으로 세지 않는다', () => {
  const ids = (own, name = '花の家', leaf = D) => dishesOf(leaf, name, said(own)).map((x) => x[0]);
  assert.deepEqual(ids('カジュアルかつおしゃれな空間です。'), []); assert.deepEqual(ids('鰹のたたきが名物です。'), ['katsuo']);
  assert.deepEqual(ids('スプリングロールとハイクラスな空間。'), []); assert.deepEqual(ids('', 'サバティーニ'), []); assert.deepEqual(ids('大ぶりのサバ定食です。'), ['saba']);
  assert.deepEqual(ids('ミルクレープが看板です。'), []); assert.deepEqual(ids('隠れ家系の店です。'), []); assert.deepEqual(ids('家系ラーメンの店です。'), ['iekei']);
  assert.equal(new Set([...BUTTONS, ...DISHES].map((b) => b.id)).size, BUTTONS.length + DISHES.length, '버튼과 음식 이름의 번호가 겹치지 않는다');
});
test('버튼: 널리 알려진 체인은 답에 음식 말이 없어도 이름으로 안다', () => {
  assert.equal(brandOf('一蘭 新宿中央東口店'), 'ramen'); assert.equal(buttonsFor(D, '一蘭 新宿中央東口店', said(''))[0], 'ramen');
  assert.equal(brandOf('花の一蘭'), null, '이름 첫머리가 아니면 다른 집이다');
});
test('가게가 아닌 이름은 식권으로 내지 않고, 식당가는 따로 모은다', () => {
  for (const n of ['食べログ', 'ホットペッパー', '一休.com', 'JRセントラルタワーズ', '名古屋駅周辺']) assert.equal(kindOf(n, D), 'no', n);
  assert.equal(kindOf('近江町市場', D), 'hall'); assert.equal(kindOf('近江町市場', 'places-cafes'), 'no');
  for (const n of ['一休庵', '駅前食堂', '市場食堂 花の家', 'カフェ ルミネ']) assert.equal(kindOf(n, D), null, n);
});
test('버튼 이름은 겹치지 않고 우리말, 일본어, 뜻이 모두 있다', () => {
  assert.equal(new Set(BUTTONS.map((b) => b.id)).size, BUTTONS.length);
  for (const b of BUTTONS) assert.ok(b.ko && b.ja && b.gloss && b.paper && PANELS.some((p) => p.leaf === b.leaf), b.id);
});
test('가게 이름 읽기: 확실하면 끝까지, 모르는 한자가 있으면 다 읽었다고 하지 않는다', async () => {
  const regions = JSON.parse(await readFile(new URL('../data/sample/ja/regions.json', import.meta.url), 'utf8'));
  const yomi = makeYomi(regions), say = (n) => yomi(n, 'jp-tokyo-shibuya');
  assert.deepEqual(say('THE RIGOLETTO 渋谷'), { text: 'THE RIGOLETTO 시부야', full: true, guess: false });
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
test('읽기 사전: 표에 없는 한자는 읽기 사전에서 찾고, 짐작이면 짐작이라고 표시한다', () => {
  const look = (ja) => ({ 灯環: { yo: 'とわ', sure: false }, きく田: { yo: 'きくた', sure: true } }[ja] || null), y = makeYomi([], look);
  assert.deepEqual(y('カフェ 灯環'), { text: '카페 토와', full: true, guess: true });
  assert.deepEqual(y('水炊き きく田'), { text: '미즈타키 키쿠타', full: true, guess: false });
  assert.equal(y('カフェ 鰯鯖庵').full, false, '사전에도 없으면 일본어로 남긴다');
});

test('읽기: 앞말이나 땅 이름에 붙는 한 글자는 띄우지 않는다', async () => {
  const { makeYomi } = await import('../src/lib/yomi.mjs'), { readKanji } = await import('../src/lib/names.mjs');
  const y = makeYomi([{ name_ja: '船橋', name_ko: '후나바시' }], readKanji), read = (n, r) => y(n, r)?.text;
  assert.equal(read('大和屋珈琲 高崎本店').startsWith('야마토야 커피'), true);
  assert.equal(read('アルマドカフェ東船橋店').endsWith('히가시후나바시점'), true);
  assert.equal(read('清水港 みなみ', 'jp-shizuoka'), '시미즈코 미나미'); // 교토의 清水는 기요미즈
  assert.equal(read('山形屋食堂', 'jp-kagoshima'), '야마카타야 쇼쿠도');
  assert.equal(read('中村藤𠮷 四条店').startsWith('나카무라 토키치'), true);
});

test('따로 묻지 않는 이름난 곳: 좌표가 있고, 동네 이름이나 서로의 이름과 겹치지 않는다', async () => {
  const at = JSON.parse(await readFile(new URL('../data/geo/spots.json', import.meta.url), 'utf8')), regions = JSON.parse(await readFile(new URL('../data/geo/regions.json', import.meta.url), 'utf8'));
  const names = SPOTS.flatMap(([ko, ja, , ...also]) => [ko, ...also]).map((n) => n.replace(/\s/g, '').toLowerCase());
  assert.equal(new Set(names).size, names.length);
  for (const [ko, , pref] of SPOTS) {
    assert.ok(at[ko], ko); assert.ok(at[ko].lat > 24 && at[ko].lat < 46 && at[ko].lon > 122 && at[ko].lon < 146, ko);
    // 같은 현의 동네가 하나라도 있으면 200km 안에 있어야 한다. 이름만 같은 다른 곳이 잡히면 걸린다
    const near = Object.entries(regions).filter(([slug]) => slug.split('-')[1] === pref).map(([, r]) => Math.hypot((r.lat - at[ko].lat) * 111, (r.lon - at[ko].lon) * 91)); if (near.length) assert.ok(Math.min(...near) < 200, ko);
  }
  assert.match(await readFile(new URL('../README.md', import.meta.url), 'utf8'), new RegExp(`따로 묻지 않는 곳 ${SPOTS.length}군데`));
});

test('버튼: 다른 가게나 주인 이야기, 낱말 속 낱말에 걸리지 않는다', () => {
  const D = 'places-dining', one = (name, own, more = {}) => buttonsFor(D, name, [{ own, common: '', as: name, shared: 0, ...more }]);
  assert.deepEqual(one('赤龍園', '赤龍園: 北京料理店です。'), ['chuka'], '北京料理 속의 京料理');
  assert.deepEqual(one('麺処 まるよし', '麺処 まるよし 特徴: フレンチ、イタリアン、和食の経験を持つ店主のラーメン店。'), ['ramen'], '주인의 경력');
  assert.deepEqual(one('天厨菜館 渋谷店', '「デ サリータ 渋谷」（隠れ家イタリアン）、 天厨菜館 渋谷店」（北京料理の老舗）', { as: '天厨菜館渋谷店' }), ['chuka'], '앞 가게의 괄호');
  assert.equal(one('アジアンビストロDai', 'タイやベトナムのエスニック料理を楽しめる店。')[0], 'kakkoku');
  assert.equal(one('ERICK SOUTH 八重洲店', '南インドの定食とビリヤニが名物です。')[0], 'kakkoku');
  assert.deepEqual(one('鉄板焼 桜', 'ホテルのレストラン各店（鉄板焼 桜、陳）本格的な四川料理、目の前で焼く鉄板焼き。', { shared: 2 }), ['steak', 'hotel'], '여러 집을 함께 말한 글');
  assert.equal(one('グリル満天星 新宿店', '洋食なら：グリル満天星 新宿店 — オムレツライスやハンバーグが定番。')[0], 'yoshoku', '쌍점 앞의 머리말');
  assert.equal(one('鮨とラーメン うおがしや', '鮨とラーメン うおがしや。ラーメンも人気。')[0] === 'ramen', false, '이름에 적힌 순서');
  assert.deepEqual(one('タイかぶれ食堂', 'タイかぶれ食堂: タイ料理の店です。'), ['kakkoku', 'teishoku'], '이름의 食堂');
});

test('버튼: 가타카나로 적은 스시, 홑으로 적은 소바도 알아본다', () => {
  const D = 'places-dining', one = (name, own) => buttonsFor(D, name, [{ own, common: '', as: name, shared: 0 }]);
  assert.deepEqual(one('スシとおでんほたる', 'スシとおでんほたる: 寿司とおでんを組み合わせた店です。'), ['sushi', 'nabe']);
  assert.equal(one('寿徳庵', '「寿徳庵」はそば、天ぷら、うなぎを出す店です。')[0], 'soba');
  assert.ok(!one('花の家', '花の家: 駅のすぐそば、公園の近くにある焼肉店です。').includes('soba'), '가깝다는 뜻의 そば');
});
