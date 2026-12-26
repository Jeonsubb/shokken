// 답 원문 읽기 규칙. 글은 답의 꼴을 본떠 지은 것이다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { blockOf, ownPart, quoteOf, budgetOf, accessOf, hoursOf, norm } from '../src/lib/read.mjs';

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
test('혼자 적힌 가게는 딸린 줄까지 함께 읽는다', () => {
  const text = '1. **海の家**\n   * 特徴: 新鮮な刺身が人気です。\n   * 予算: ¥2,000～¥3,000\n2. **山の家**\n   * 特徴: そばの店です。';
  const b = blockOf(text, '海の家', [norm('海の家'), norm('山の家')]);
  assert.match(b, /刺身/); assert.match(b, /2,000/); assert.doesNotMatch(b, /そば/);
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
