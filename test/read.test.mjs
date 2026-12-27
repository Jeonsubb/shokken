// 답 원문 읽기 규칙. 글은 답의 꼴을 본떠 지은 것이다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ownPart, quoteOf, budgetOf, mealsOf, pauseOf, accessOf, hoursOf, agreeHours, closedOf, norm } from '../src/lib/read.mjs';
import { locate, storiesOf } from '../src/lib/locate.mjs';
import { mustFor, saidBy, whoOf, labelsFor, sayOf, wordFor } from '../src/dict/labels.mjs';
import { readFile } from 'node:fs/promises';
import { shareMust, sameSpot, fillFrom } from '../src/digest.mjs';

const own = (line, name, all) => ownPart(line, name, all.map(norm));

test('꾸밈말이 이름 앞에 붙은 목록: 설명은 바로 뒤에 오는 가게 몫이다', () => {
  const line = '- 昔ながらのレトロ喫茶「みどり屋」や、デミグラスソースが自慢の洋食「赤煉瓦亭」などが紹介されています。';
  const all = ['みどり屋', '赤煉瓦亭'];
  assert.match(own(line, 'みどり屋', all).own, /喫茶/); assert.doesNotMatch(own(line, 'みどり屋', all).own, /洋食/);
  assert.match(own(line, '赤煉瓦亭', all).own, /洋食/); assert.doesNotMatch(own(line, '赤煉瓦亭', all).own, /喫茶/);
});
test('이름 뒤에 설명이 오는 목록: 다음 이름 앞까지가 제 몫이다', () => {
  const line = '「山の湯」は寿司が評判で、「川の湯」は焼肉が人気です。', all = ['山の湯', '川の湯'];
  assert.match(own(line, '山の湯', all).own, /寿司/); assert.doesNotMatch(own(line, '山の湯', all).own, /焼肉/);
});
test('줄머리의 갈래는 함께 적힌 가게 모두에게 걸린다', () => {
  const line = '- **中華**：駅直結の「龍の庭」や、1967年創業の「朋の家」が候補になります。';
  assert.match(own(line, '朋の家', ['龍の庭', '朋の家']).common, /中華/); assert.match(own(line, '朋の家', ['龍の庭', '朋の家']).own, /1967年創業/);
});
test('문장 끝에 딸린 다음 가게 소개는 앞 가게에 붙이지 않는다', () => {
  const p = own('**台湾茶房**：牛肉麺を楽しめます。丁寧な仕事が光る蕎麦店「吉草」のような和食系もあります。', '台湾茶房', ['台湾茶房', '吉草']);
  assert.match(p.own, /牛肉麺/); assert.doesNotMatch(p.own, /蕎麦/);
});
const shops = (...names) => names.map((name, i) => ({ id: `s${i + 1}`, name, rank: i + 1 }));
const story = (text, list, id, place) => storiesOf(text, list, place).get(id);

test('혼자 적힌 가게는 딸린 줄까지 함께 읽는다', () => {
  const text = '1. **海の家**\n   * 特徴: 新鮮な刺身が人気です。\n   * 予算: ¥2,000～¥3,000\n2. **山の家**\n   * 特徴: そばの店です。';
  const b = story(text, shops('海の家', '山の家'), 's1').raw;
  assert.match(b, /刺身/); assert.match(b, /2,000/); assert.doesNotMatch(b, /そば/);
});
test('제목 아래에 목록이 붙은 가게도 딸린 줄까지 읽는다', () => {
  const text = '### 1. 海の家（駅前）\n\n- **特徴**：刺身が評判です。\n- **予算**：¥2,000～¥3,000\n\n### 2. 山の家\n\n- **特徴**：そばの店です。';
  const b = story(text, shops('海の家', '山の家'), 's1').raw;
  assert.match(b, /刺身/); assert.match(b, /2,000/); assert.doesNotMatch(b, /そば/);
});
test('정식 이름의 앞부분이 다른 가게 줄에 들어 있어도 그 줄에 붙지 않는다', () => {
  // 정식 이름은 "港天然温泉 月の湯" 인데 답은 "月の湯" 로 적고, 바로 아래 호텔 줄에 "天然温泉港…" 이 들어 있는 꼴
  const text = '1. 月の湯 (温泉)\n   大浴場とジェットバスを楽しめます。\n2. ホテル星 天然温泉港駅前の湯 (ホテル)\n   館内にコンビニがあります。';
  const s = story(text, shops('港天然温泉 月の湯', 'ホテル星 天然温泉港駅前の湯'), 's1', ['港']);
  assert.match(s.own, /ジェットバス/); assert.doesNotMatch(s.own, /コンビニ/); assert.equal(s.name, norm('月の湯'));
});
test('이름이 통째로 적힌 줄이 앞 글자만 같은 줄보다 먼저다', () => {
  const text = '- **カフェ湊珈琲**：団子が人気です。\n- 「風琴」、「カフェ 青」が人気だそうです。';
  assert.doesNotMatch(story(text, shops('カフェ湊珈琲', '風琴', 'カフェ 青'), 's3').own, /団子/);
});
test('글자가 안 겹치면 앞뒤 가게 사이에 남은 줄이 하나일 때만 차례로 짝짓는다', () => {
  const one = '1. NUMBERFIVECAFE\n   ラテアートが人気です。\n2. 山の家\n   そばの店です。';
  assert.match(story(one, shops('ナンバーファイブカフェ', '山の家'), 's1').own, /ラテアート/);
  const two = '1. NUMBERFIVECAFE\n   ラテアートが人気です。\n2. SEVENBAR\n   酒の店です。\n3. 山の家\n   そばの店です。';
  assert.equal(locate(two, shops('ナンバーファイブカフェ', '山の家')).at.has('s1'), false);
});
test('동네 이름이나 흔한 말만 겹치는 줄에는 붙지 않는다', () => {
  const text = '自由が丘でおすすめのカフェを紹介します。\n- **山の家**（自由が丘）：そばの店です。';
  assert.equal(locate(text, shops('Amber 自由が丘', '山の家'), ['自由が丘']).at.has('s1'), false);
});
test('흔한 말이 이름 앞에 붙은 다른 가게 줄에 붙지 않는다', () => {
  // 정식 이름은 "サウナ＆カプセルホテル 月の館" 인데 답은 "HOTEL TSUKI（ホテル月の館）" 로 적고, 바로 위에 "サウナ＆カプセルホテル 星の館" 이 있는 꼴
  const text = '* **サウナ＆カプセルホテル 星の館**\n  * 特徴: 森のサウナが人気です。\n* **HOTEL TSUKI（ホテル月の館）**\n  * 特徴: 屋上の露天風呂が人気です。';
  const s = story(text, shops('星の館', 'サウナ＆カプセルホテル 月の館'), 's2');
  assert.match(s.own, /露天風呂/); assert.doesNotMatch(s.own, /森のサウナ/);
});
test('흔한 말뿐인 이름은 따로 떼어 적힌 줄만 본다', () => {
  const text = '- TENTO SAUNA\n  - 特徴: 女性専用の部屋があります。\n- SAUNA.（サウナドット）\n  - 特徴: 狭い一人用です。';
  assert.match(story(text, shops('TENTO SAUNA', 'SAUNA.'), 's2').own, /一人用/);
});
test('로마자 두 글자는 겹쳐도 같은 가게로 보지 않는다', () => {
  const text = '- 倉庫カフェ knot — 3.7★ (232 reviews)\n- 山の家 — そばの店です。';
  assert.equal(locate(text, shops('倉庫カフェ knot', '& aere Coffee Roasters', '山の家')).at.has('s2'), false);
});
test('빗금 뒤의 건물 이름은 그 건물의 다른 가게에도 붙으므로 가게 이름으로 치지 않는다', () => {
  const text = '- Hisopu — カフェ — 4F BIG GREEN STATION\n- ERUTAN — イタリア料理 — 1F BIG GREEN STATION';
  assert.match(story(text, shops('Hisopu/BIG GREEN STATION', 'ERUTAN / BIG GREEN STATION'), 's2').own, /イタリア/);
});
test('답 끝의 참고 목록은 AI 의 말로 읽지 않는다', () => {
  const text = '- 山の家 [0]\n  - 特徴: そばの店です。\n\n### References\n\n[0] [海の家](https://example.com) — 自家製パンが自慢の海の家です。';
  assert.equal(locate(text, shops('山の家', '海の家')).at.has('s2'), false);
});
test('따올 문장: 어떤 집인지 말한 한 문장만', () => {
  assert.equal(quoteOf('特徴: 秘伝のタレで焼く焼き鳥が名物の老舗です。住所: 東京都渋谷区1-2-3', '鳥の家').ja, '秘伝のタレで焼く焼き鳥が名物の老舗です。');
});
test('끊긴 토막, 순위, 목록에 올랐다는 말은 따오지 않는다', () => {
  for (const s of ['食べログのランキングでは、', '人気ランキングで1位に挙がっています。', '落ち着いた雰囲気で味わう、上品なお蕎麦のひととき「', 'ランキングで名前が挙がっています。', 'レトロな喫茶店気分 → 鳥の家']) assert.equal(quoteOf(s, '鳥の家'), null, s);
});
test('90자가 넘는 문장은 자르고 줄임표를 단다', () => {
  const q = quoteOf(`${'自家製の濃厚なスープと手打ちの麺が楽しめる店で、'.repeat(6)}人気です。`, '麺の家').ja;
  assert.ok(q.length <= 91 && q.endsWith('…'), q);
});
test('값, 역, 여는 때를 읽고, 없으면 비워 둔다', () => {
  assert.deepEqual([budgetOf('予算: ￥2,000～￥4,000').lo, budgetOf('予算: ￥2,000～￥4,000').hi], [2000, 4000]);
  assert.equal(budgetOf('落ち着いた店です。'), null);
  const a = accessOf('博多駅から徒歩約5分の場所にあります。', '海の家'); assert.equal(a.min, 5); assert.match(a.station, /博多/);
  assert.match(hoursOf('営業時間: 11:30～22:00'), /11:30.*22:00/); assert.equal(hoursOf('夜まで営業しています。'), null);
});
test('여는 시간이라고 적힌 것만 읽는다', () => {
  assert.equal(hoursOf('朝風呂（6:30〜9:00）にも対応しています。\n営業時間 ：6:30〜9:00、12:00〜23:30'), '6:30~9:00·12:00~23:30');
  assert.equal(hoursOf('朝割プラン（6:30〜12:00）も用意されています。'), null);
  assert.equal(hoursOf('営業時間・料金 ：24時間営業'), '24시간'); // 料金 의 金 은 금요일이 아니다
  assert.equal(hoursOf('営業時間: 月 10:00〜24:00、火〜土 24時間営業、日 0:00〜23:00'), '월 10:00~24:00, 화~토 24시간, 일 0:00~23:00');
  assert.equal(hoursOf('朝6時から深夜1時まで営業しています。'), '6:00~다음 날 1:00');
  assert.equal(hoursOf('営業時間：平日・日祝 9:00〜24:00、金土祝前日 9:00〜26:00'), '평일·일요일·공휴일 9:00~24:00, 금토·공휴일 전날 9:00~다음 날 2:00');
});
test('AI 마다 시간이 다르면 고르지 않고 모두 남긴다', () => {
  assert.deepEqual(agreeHours(['월~금 9:00~17:00', '평일 9:00~17:00', null]).differ, null);
  assert.deepEqual(agreeHours(['6:30~9:00·12:00~23:30', '6:30~9:30, 12:00~24:00']), { text: null, differ: ['6:30~9:00·12:00~23:30', '6:30~9:30, 12:00~24:00'] });
});
test('쉬는 날', () => {
  assert.equal(closedOf('日・月曜と祝日休みです。'), '일·월요일과 공휴일');
  assert.equal(closedOf('定休日は火曜日です（祝日の場合は翌平日が休み）。'), '화요일');
  assert.equal(closedOf('定休日は水曜・第3木曜です。'), '수요일, 셋째 주 목요일');
  assert.equal(closedOf('蟹シーズンは無休です。'), null); assert.equal(closedOf('ひと休みにぴったりです。'), null);
});
test('값에는 얹는 돈과 아이 값을 넣지 않는다', () => {
  assert.deepEqual(budgetOf('入浴料530円＋サウナ追加150円'), { lo: 530, hi: 530, open: false });
  assert.deepEqual(budgetOf('大人900円、小人400円、幼児100円'), { lo: 900, hi: 900, open: false });
  assert.deepEqual(budgetOf('海の家 — ¥1～1,000 — カフェ'), { lo: 1000, hi: 1000, open: false, upto: true });
  assert.deepEqual(budgetOf('— ¥1,000~2,000 — 名物のパン120円も人気'), { lo: 1000, hi: 2000, open: false });
});
test('버스 정류장과 역을 가른다', () => {
  assert.deepEqual(accessOf('(カフェ・喫茶、バス停中の瀬/熊本バスから徒歩6分)'), { station: null, min: 6, bus: true });
  assert.equal(accessOf('(カフェ・喫茶、県庁前(沖縄県)[出口]徒歩2分)').station, '県庁前駅');
});
test('누가 들어가는지는 답 한 편씩 따진다', () => {
  assert.deepEqual(mustFor('男性専用の老舗サウナです。'), ['men']);
  assert.deepEqual(mustFor(['男性専用です。', '女性専用エリアもあります。']), ['mixed'], '답이 갈리면 갈린다고 적는다');
  assert.deepEqual(mustFor('男性専用のロッカーと女性専用エリアがあります。'), [], '남녀 자리가 따로 있는 곳이다');
  assert.deepEqual(mustFor(['男性専用です。', '基本は男性専用ですが、月1回レディースデーも開催されます。']), ['ladiesday']);
  assert.deepEqual(mustFor('曜日で男女の利用日が分かれています。'), ['byday']);
  assert.deepEqual(mustFor('パブリックは男性専用、個室は男女利用可です。'), ['menpublic']);
  assert.deepEqual(mustFor('日本初の「トラムサウナ(※男性専用)」が見どころです。'), [], '그 방 하나 이야기다');
  assert.deepEqual(mustFor(['女性専用のスパ施設です。', '男性側は3種類のサウナがあります。'], '月のレディス'), ['women'], '이름이 여성용이면 그쪽을 따른다');
});
test('이런 집 표시: 다른 뜻으로 쓰인 낱말로는 찍지 않는다', () => {
  const has = (id, text) => labelsFor(text).includes(id);
  for (const [id, text] of [['kozure', '名古屋コーチンの親子丼が名物です。'], ['kozure', '親子4代にわたり受け継がれる味です。'], ['kozure', '子連れ不可です。'], ['koshitsu', '半個室もあります。'], ['koshitsu', '個室風の席です。'], ['hodai', 'パン食べ放題が人気です。'], ['shinise', '老舗で修業を積んだ店主の店です。'], ['shinise', '築100年の古民家です。'], ['shinise', '創業370年の「山すし」の系列店です。'], ['gyoretsu', '電車の待ち時間にも便利です。'], ['kanko', '観光客でも入りやすいです。'], ['tattoo', 'タトゥーのある方は利用不可なのでご注意を。'], ['hyakumeiten', 'ミシュラン星付き店などで修業したシェフの店です。']]) assert.equal(has(id, text), false, id + ' ' + text);
  for (const [id, text] of [['kozure', '親子で利用できるカフェです。'], ['koshitsu', '別料金の個室風呂もあります。'], ['hankoshitsu', '半個室もあります。'], ['hodai', '焼き鳥を食べ飲み放題で楽しめます。'], ['pan', '焼きたてのパンを食べ放題で楽しめます。'], ['shinise', '1956年創業の喫茶店です。'], ['gyoretsu', '行列が絶えない人気店です。'], ['kanko', '観光客でにぎわう店です。'], ['tattoo', 'タトゥーのある方も利用可能です。'], ['hyakumeiten', 'ミシュラン一つ星のフレンチです。']]) assert.equal(has(id, text), true, id + ' ' + text);
  assert.deepEqual(labelsFor('ミシュランガイドで3つ星を獲得した温泉です。', 'places-bathhouses'), [], '목욕 쪽 미쉐린은 관광지를 고르는 책이다');
});
test('나이 제한: 들어갈 수 없다는 말만 찍고, 값 이야기는 찍지 않는다', () => {
  const say = (text) => (mustFor(text).includes('age') ? sayOf('age', wordFor('age', [text])) : '');
  assert.equal(say('16歳以上の施設です。'), '16세 이상만 들어간다고 해요');
  assert.equal(say('10歳未満は利用できません。'), '10세 미만은 못 들어간다고 해요');
  assert.equal(say('未就学児は入店できないのでご注意を。'), '초등학교에 들어가기 전 아이는 못 들어간다고 해요');
  for (const text of ['12歳以上は大人料金です。', '3歳以下は無料です。', '60歳以上の会員向け割引があります。']) assert.equal(say(text), '', text);
});
test('예약: 저녁만, 도시락만처럼 일부에만 걸리는 말은 문 앞 조건이 아니다', () => {
  assert.deepEqual(mustFor('完全予約制・現金のみです。'), ['booking', 'cash']);
  assert.deepEqual(mustFor('フランス料理（完全予約制）'), ['booking']);
  for (const x of ['夜は本格コース（完全予約制）を提供する人気店です。', 'ディナーは完全予約制（前日まで）', '前日まで要予約の種類豊富なお弁当も評判です。', 'ふぐ料理は要予約。', '土日祝は予約必須と評判です。', '一人でこもれる「おこもりサウナ」（要予約）があります。']) assert.deepEqual(mustFor(x), [], x);
});
test('이웃 동네를 물은 답이 말한 문 앞 조건을 출처와 함께 옮겨 적는다', () => {
  const t = (region, name, must, ja) => ({ leaf: 'places-bathhouses', region, name, must, quotes: [{ ai: 0, ja }] });
  const a = t('jp-fukuoka-hakata', '月のサウナ 天神', [], '駅からすぐです。'), b = t('jp-fukuoka', '月のサウナ天神', ['men'], '男性専用のサウナです。'), far = t('jp-osaka', '月のサウナ 天神', [], '駅からすぐです。');
  shareMust([a, b, far]);
  assert.deepEqual(a.must, ['men']); assert.deepEqual(a.kin, [{ id: 'men', region: 'jp-fukuoka', ai: 0, ja: '男性専用のサウナです。' }]);
  assert.deepEqual(far.must, [], '다른 현의 같은 이름은 다른 가게일 수 있다'); assert.equal(b.kin, undefined);
  const c = t('jp-tokyo-ueno', '北の湯', ['men'], '男性専用です。'), d = t('jp-tokyo', '北の湯', ['ladiesday'], '男性専用（不定期でレディースデー有）');
  shareMust([c, d]); assert.deepEqual(c.must, ['ladiesday'], '더 자세한 쪽을 따른다'); assert.deepEqual(d.must, ['ladiesday']);
});

// ── 옆 가게의 말이 섞이던 꼴들 ──
test('바로 옆 줄 가게의 "남성 전용"을 가져오지 않는다', () => {
  const text = '- **森のサウナ**（駅前）: 個室で1〜4名まで貸切利用できます。\n- **漢専用サウナ KAWA**: 男性専用のサウナです。';
  const list = shops('森のサウナ', '漢専用サウナ KAWA');
  assert.deepEqual(mustFor(story(text, list, 's1').own), []); assert.deepEqual(mustFor(story(text, list, 's2').own), ['men']);
});
test('다른 가게의 줄 속에 지나가듯 적힌 이름은 그 문장만 제 몫이고, 원래 가게의 이야기에서는 뺀다', () => {
  const text = '- **山の湯**\n  - 特徴: 露天風呂が自慢です。同じビルの「川のスパ」は女性専用です。\n- **海の湯**\n  - 特徴: 岩盤浴が人気です。';
  const list = shops('山の湯', '川のスパ', '海の湯');
  assert.match(story(text, list, 's1').own, /露天風呂/); assert.doesNotMatch(story(text, list, 's1').own, /女性専用/);
  assert.match(story(text, list, 's2').own, /女性専用/); assert.doesNotMatch(story(text, list, 's2').own, /露天風呂|岩盤浴/);
});
test('들른 곳, 자리, 술 이름으로 나온 이름은 추천한 가게로 세지 않는다', () => {
  const text = '- **川の湯**: 青山寺を参拝した後に立ち寄りやすい温泉です。\n- **茶寮みどり**: 青空神宮の境内にある茶房です。\n- **食堂あかね**: 黒虎など県内の地酒がそろいます。';
  const list = shops('川の湯', '青山寺', '茶寮みどり', '青空神宮', '食堂あかね', '黒虎'), at = storiesOf(text, list);
  for (const id of ['s2', 's4', 's6']) assert.equal(at.get(id)?.passing, true, id);
  for (const id of ['s1', 's3', 's5']) assert.equal(at.get(id).passing, false, id);
});
test('되묻는 맺음말은 마지막 가게의 이야기가 아니다', () => {
  const text = '- **焼鳥 みどり**: 地鶏の串焼きが評判です。\n\nご希望のジャンル（和食・焼肉・ラーメンなど）や予算を教えていただければ、さらに絞り込みます。';
  const s = story(text, shops('焼鳥 みどり'), 's1'); assert.match(s.own, /串焼き/); assert.doesNotMatch(s.own, /焼肉|ラーメン/);
});
test('괄호 속에 이름만 늘어놓은 줄에서 뒤 가게의 말을 가져오지 않는다', () => {
  const text = '- 夜の一杯なら（黒豚の店 みどり、海鮮寿司 あおい）。';
  assert.doesNotMatch(story(text, shops('黒豚の店 みどり', '海鮮寿司 あおい'), 's1').own, /寿司/);
});
test('"24時間営業日あり" 는 날마다 24시간 연다는 말이 아니다', () => {
  assert.equal(hoursOf('宇宙がテーマで、24時間営業日ありとされています。'), null); assert.equal(hoursOf('24時間営業です。'), '24시간');
});
test('점심 값과 저녁 값을 따로 적은 답은 둘을 나누어 읽는다', () => {
  assert.deepEqual(mealsOf('価格: ランチ 約2,000円〜3,000円 ／ ディナー 約6,000円〜15,000円'), { day: { lo: 2000, hi: 3000, open: false }, night: { lo: 6000, hi: 15000, open: false } });
  assert.equal(mealsOf('ランチ 1,200円が人気です。'), null, '하나만 적혀 있으면 나누지 않는다');
});
test('24시간 여는 곳도 청소로 못 쓰는 때를 따로 읽는다', () => {
  assert.equal(pauseOf('24時間営業ですが、浴場清掃のため毎日2:00〜4:00は利用不可です。'), '2:00~4:00');
  assert.equal(pauseOf('24時間営業です。'), null);
});
test('예약: 일부만 예약인 곳, 예약 없이도 된다는 곳은 빼고, 몇 편이 말했는지 센다', () => {
  for (const x of ['予約制（一部自由枠あり）の施設です。', '人数制限のため事前予約制をとっている日もあります。', '予約制の1人用「おこもりサウナ」を楽しめます。', '「滝のサウナ小屋」と「森のサウナ小屋」はいずれも完全予約制です。']) assert.deepEqual(mustFor(x), [], x);
  assert.deepEqual(mustFor(['完全予約制の施設です。', '予約せずに利用できます。']), [], '답이 어긋나면 찍지 않는다');
  assert.equal(saidBy('booking', ['完全予約制です。', '駅からすぐです。', '事前予約制です。']), 2);
});
test('남성 전용이고 여성 시설이 따로 있는 곳은 답이 갈린 것이 아니다', () => {
  assert.deepEqual(mustFor(['男性専用の老舗サウナです。', '女性は同じビルの月のレディススパへ。男性専用です。']), ['mensister']);
});
test('목욕탕: 남녀가 함께인지 따로인지, 말이 없으면 비워 둔다', () => {
  assert.equal(whoOf(['男女一緒に利用できる貸切サウナです。']), 'together'); assert.equal(whoOf(['男女別の大浴場があります。']), 'apart'); assert.equal(whoOf(['駅からすぐです。']), null);
  // "함께는 안 된다"를 함께로, "이용하는 요일이 다르다"를 함께로 읽지 않는다
  const kuuma = ['シェアルームは通常男性向け営業で、男女一緒には利用できません。'], desse = ['男女で利用できる曜日やエリアが異なるので、行く日のスケジュールを確認して。'];
  assert.equal(whoOf(kuuma), null); assert.deepEqual(mustFor(kuuma), ['samesex']);
  assert.equal(whoOf(desse), null); assert.deepEqual(mustFor(desse), ['byday']);
  assert.deepEqual(mustFor(['水着着用で男女一緒に利用できる大型サウナがあります。']), []);
});

test('맺음말과 정리 문단은 가게 소개로 쓰지 않는다', () => {
  const text = ['- **港らしいものを食べたい：みどり屋** — 港のそばのお好み焼き店。人気店なので、行列は覚悟しておくとよさそうです。', '- **さっとランチ：赤煉瓦亭 本店** — 名物「牛すじ煮」を食べるならここ。', '', '**初めてなら「みどり屋」**、手早く名物を味わうなら**「赤煉瓦亭」**が選びやすいです。予算が決まっていたら、もう少し絞っておすすめします。'].join('\n');
  const st = storiesOf(text, [{ id: 'a', name: 'みどり屋', rank: 1 }, { id: 'b', name: '赤煉瓦亭 本店', rank: 2 }]);
  assert.match(st.get('a').own, /お好み焼き店/); assert.doesNotMatch(st.get('a').own, /絞って/); assert.match(st.get('b').own, /牛すじ煮/);
});
test('두 가게를 한 제목에 묶은 줄보다 제 이름으로 시작한 줄을 고른다', () => {
  const text = ['### 5. 【隠れ家系】カフェ 山猫 / 喫茶みどり', '- 喫茶みどり — 4.1★ — テラスからの眺めがよい喫茶店。'].join('\n');
  const { lines, at } = locate(text, [{ id: 'a', name: 'カフェ 山猫', rank: 1 }, { id: 'b', name: '喫茶みどり', rank: 2 }]);
  assert.match(lines[at.get('b').line], /テラス/);
});
test('한 글자 이름은 따로 떼어 적힌 곳에서만, 지점을 묶어 적은 줄은 그 지점마다 제 줄로 본다', () => {
  const text = ['- **蕎麦なら「玄」**：予約制の手打ちそば。', '- **面白い庭のある茶屋**：玄関の前に席があります。', '* **月の湯 川端店 / 松原店 / 丘上店**', '  * 特徴: 炭酸泉と露天風呂。'].join('\n');
  const { at } = locate(text, [{ id: 'g', name: '玄', rank: 1 }, { id: 'w', name: '白', rank: 2 }, { id: 'k', name: '月の湯 川端店', rank: 3 }, { id: 'm', name: '月の湯 松原店', rank: 4 }]);
  assert.equal(at.get('g').line, 0); assert.equal(at.has('w'), false); assert.equal(at.get('m').line, 2);
});
test('"○○は平日13:00〜"처럼 이름 뒤에 바로 이어지는 여는 때도 읽는다', () => {
  assert.equal(hoursOf('月の庭は平日13:00〜23:00／土日祝10:00〜23:00。'), '평일 13:00~23:00, 토일·공휴일 10:00~23:00');
});

test('이름만 같은 다른 집의 답은 옮기지 않는다', async () => {
  const geo = JSON.parse(await readFile(new URL('../data/geo/regions.json', import.meta.url), 'utf8'));
  assert.equal(sameSpot('jp-tokyo-shimbashi', 'jp-tokyo-shinagawa', '金春湯', geo), false, '긴자와 오사키에 같은 이름의 목욕탕이 있다');
  assert.equal(sameSpot('jp-tokyo-shinagawa', 'jp-tokyo', '品川サウナ', geo), true, '도쿄 전체를 물은 답');
  assert.equal(sameSpot('jp-tokyo-tokyo-station', 'jp-tokyo-kinshicho', '両国湯屋江戸遊', geo), true, '긴 이름은 겹치지 않는다');
  assert.equal(sameSpot('jp-saitama-kawaguchi', 'jp-saitama-omiya', 'BLOOMY’S', geo), false, '지점이 여럿인 가게');
});
test('이번 답에 없는 칸만 채우고 어디서 왔는지 남긴다', () => {
  const now = { leaf: 'places-cafes', tags: ['cafe'], menu: [], dish: [], labels: ['asa'], must: [], quotes: [{ ai: 0, ja: '朝からにぎわう店です。' }], budget: { lo: 500, hi: 900 } };
  const old = { leaf: 'places-cafes', tags: ['cafe'], menu: [{ ja: 'プリン', ko: '푸딩' }], dish: [], labels: ['yasui'], must: [], quotes: [{ by: 'X', ja: 'プリンが人気です。' }], budget: { lo: 300, hi: 400 }, access: { station: '京都駅', min: 8 } };
  fillFrom(now, old, 'past');
  assert.deepEqual(now.budget, { lo: 500, hi: 900 }, '이번 답에 있는 값은 바꾸지 않는다'); assert.deepEqual(now.labels, ['asa']);
  assert.deepEqual(now.access, { station: '京都駅', min: 8 }); assert.equal(now.menu.length, 0, '세는 칸에는 넣지 않는다'); assert.equal(now.menu0[0].ko, '푸딩');
  assert.deepEqual(now.from, { access: 'past', menu: 'past' });
});
