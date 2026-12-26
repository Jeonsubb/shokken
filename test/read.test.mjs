// 답 원문 읽기 규칙. 글은 답의 꼴을 본떠 지은 것이다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ownPart, quoteOf, budgetOf, accessOf, hoursOf, agreeHours, closedOf, norm } from '../src/lib/read.mjs';
import { locate, storiesOf } from '../src/lib/locate.mjs';
import { mustFor } from '../src/dict/labels.mjs';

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
  assert.equal(hoursOf('営業時間：平日・日祝 9:00〜24:00、金土祝前日 9:00〜26:00'), '평일·일·공휴일 9:00~24:00, 금토·공휴일 전날 9:00~다음 날 2:00');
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
test('가기 전에 알 것: 다른 답이 반대로 말하면 찍지 않는다', () => {
  assert.deepEqual(mustFor('男性専用の老舗サウナです。'), ['men']);
  assert.deepEqual(mustFor('男性専用です。\n女性専用エリアもあります。'), []);
  assert.deepEqual(mustFor('完全予約制・現金のみです。'), ['booking', 'cash']);
  assert.deepEqual(mustFor('夜は本格コース（完全予約制）を提供する人気店です。'), []);
});
