import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { collect } from '../src/fetch.mjs';

/** 동네 60곳, 질문 120개짜리 가짜 GenRank. 실제 한도 규칙대로 질문 하나를 한 건으로 센다 */
function fake({ day, week = '2026-12-27', weeks = [week, '2026-11-29'], absent = [], broken = false }) {
  const state = { day, asked: [], calls: 0 };
  const regions = { regions: Array.from({ length: 60 }, (_, i) => ({ slug: `jp-t${i}`, leaves: [{ key: 'places-dining' }, { key: 'places-cafes' }, { key: 'places-hotels' }] })) };
  const spend = (n) => { if (n > state.day) throw Object.assign(new Error('한도'), { code: 'QUOTA_EXCEEDED' }); state.day -= n; state.calls++; };
  const get = async (route) => {
    if (broken) throw Object.assign(new Error('끊김'), { code: 'NETWORK' });
    if (route.startsWith('/runs')) { spend(1); return { runs: weeks.map((w) => ({ week_start: w, status: 'completed', questions_total: 1700 })) }; }
    if (route.startsWith('/regions')) { spend(1); return regions; }
    if (route.startsWith('/models')) { spend(1); return { models: [] }; }
    const many = route.match(/^\/questions\/results\?slugs=([^&]+)/);
    if (many) { const slugs = many[1].split(','); assert.ok(slugs.length <= 50); spend(slugs.length); state.asked.push(...slugs); return { results: slugs.filter((s) => !absent.includes(s)).map((slug) => ({ week_start: week, question: { slug } })), missing: slugs.filter((s) => absent.includes(s)) }; }
    const one = route.match(/^\/questions\/(.+)\/results\?.*week=(.+)$/); spend(1); state.asked.push(one[1]); return { week_start: one[2], question: { slug: one[1] } };
  };
  return { state, get, left: () => state.day };
}
const home = async (t, source) => { const root = await mkdtemp(path.join(os.tmpdir(), 'shokken-')); t.after(() => rm(root, { recursive: true, force: true })); if (source) { await mkdir(path.join(root, 'data', 'ja'), { recursive: true }); await writeFile(path.join(root, 'data', 'ja', 'source.json'), JSON.stringify(source)); } return root; };
const week = async (root) => JSON.parse(await readFile(path.join(root, 'data', 'ja', 'source.json'), 'utf8')).week;
const quiet = { log: () => {} };

test('수집: 하루 한도가 모자라면 나눠 받고, 다 받기 전에는 지난 판을 바꾸지 않는다', async (t) => {
  const root = await home(t, { week: '2026-11-29' }), api = fake({ day: 100 });
  const first = await collect({ ...quiet, ...api, root });
  assert.equal(first.code, 'PARTIAL'); assert.equal(await week(root), '2026-11-29'); assert.ok(api.state.day >= 0);
  api.state.day = 100;
  const second = await collect({ ...quiet, ...api, root });
  assert.equal(second.code, 'FETCHED'); assert.equal(second.questions, 120); assert.equal(await week(root), '2026-12-27');
  assert.equal(new Set(api.state.asked).size, 120); assert.equal(api.state.asked.length, 120, '같은 질문을 두 번 묻지 않는다');
});
test('수집: 새 판이 없으면 확인 한 번으로 끝난다', async (t) => {
  const root = await home(t), api = fake({ day: 1000 });
  await collect({ ...quiet, ...api, root }); const calls = api.state.calls;
  const again = await collect({ ...quiet, ...api, root });
  assert.equal(again.code, 'UP_TO_DATE'); assert.equal(api.state.calls, calls + 1);
});
test('수집: 답이 없는 질문은 적어 두고 날마다 다시 묻지 않는다', async (t) => {
  const root = await home(t), api = fake({ day: 1000, absent: ['places-dining--jp-t3'] });
  const s = await collect({ ...quiet, ...api, root }); assert.equal(s.questions, 119); assert.equal(s.missing, 1);
  const asked = api.state.asked.length; await collect({ ...quiet, ...api, root }); assert.equal(api.state.asked.length, asked);
});
test('수집: 지난 판도 한도 안에서 이어 받는다', async (t) => {
  const root = await home(t), api = fake({ day: 200 });
  await collect({ ...quiet, ...api, root, previous: true }); assert.ok(api.state.day >= 0 && api.state.asked.length < 240);
  api.state.day = 200; await collect({ ...quiet, ...api, root, previous: true }); assert.equal(api.state.asked.length, 240);
});
test('수집: 끊기면 던지고 지난 판은 그대로 둔다', async (t) => {
  const root = await home(t, { week: '2026-11-29' });
  await assert.rejects(collect({ ...quiet, ...fake({ day: 100, broken: true }), root })); assert.equal(await week(root), '2026-11-29');
});
