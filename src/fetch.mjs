// GenRank.com 일본 지수에서 식당, 카페, 목욕탕 질문의 답을 받아 .cache/edition 에 둔다.
//   node src/fetch.mjs            새 판이 나왔으면 받는다. 이미 받은 질문은 건너뛴다
//   node src/fetch.mjs --force    판이 같아도 처음부터 다시 받는다
//   node src/fetch.mjs --previous 견줄 지난 판이 없으면 남는 한도로 마저 받는다
//
// 질문 하나가 한도 한 건이다. 하루 한도가 100건인 보통 키로는 한 판(369개)을 나흘에 나눠 받는다.
// 다 받기 전에는 data/ja/source.json 을 바꾸지 않으므로, 사이트는 그동안 지난 판을 보여 준다.
// 받지 못해도 0 으로 끝나고 까닭을 data/status.json 에 적는다.
import { readFile, writeFile, appendFile, mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { get as getFromApi, quota, ROOT, ApiError } from './lib/genrank.mjs';

export const LANG = 'ja';
export const LEAVES = ['places-dining', 'places-cafes', 'places-bathhouses'];
const SPARE = 5; // 다음 확인에 쓸 몫으로 남겨 두는 한도
const readJson = (f, d = null) => readFile(f, 'utf8').then(JSON.parse).catch(() => d);
export const slugsOf = (regions) => regions.regions.flatMap((r) => r.leaves.filter((l) => LEAVES.includes(l.key)).map((l) => `${l.key}--${r.slug}`));

/** 수집 한 번. 시험에서는 get 과 root 를 바꿔 넣는다 */
export async function collect({ get = getFromApi, left = () => quota.day, root = ROOT, force = false, previous = false, log = console.log } = {}) {
  const DATA = path.join(root, 'data', LANG), dirOf = (week) => path.join(root, '.cache', 'edition', LANG, week);
  const had = async (week) => new Set((await readdir(dirOf(week)).catch(() => [])).filter((f) => f.endsWith('.json') && !f.startsWith('_')).map((f) => f.slice(0, -5)));
  const room = () => (left() == null ? Infinity : left() - SPARE);
  const save = (week, name, v) => writeFile(path.join(dirOf(week), `${name}.json`), JSON.stringify(v));

  const source = (await readJson(path.join(DATA, 'source.json'))) || {};
  const runs = await get(`/runs?language=${LANG}&scope=regional&weeks=12`, { fresh: true });
  const done = runs.runs.filter((r) => r.status === 'completed' && r.questions_total > 100).sort((a, b) => b.week_start.localeCompare(a.week_start));
  if (!done.length) throw new ApiError('NO_RUN', '끝난 측정이 없습니다.');
  const weeks = [...new Set(done.map((r) => r.week_start))], week = weeks[0];
  const running = runs.runs.find((r) => r.status === 'running')?.week_start || null;

  if (force) await rm(dirOf(week), { recursive: true, force: true });
  await mkdir(dirOf(week), { recursive: true });
  // 동네와 AI 목록은 판마다 한 번만 받는다
  const list = async (name, route) => { const f = path.join(dirOf(week), `_${name}.json`); const old = await readJson(f); if (old) return old; const v = await get(route, { fresh: true }); await writeFile(f, JSON.stringify(v)); return v; };
  const regions = await list('regions', `/regions?language=${LANG}`);
  await list('models', `/models?language=${LANG}&scope=regional`);
  await save(week, '_run', done.find((r) => r.week_start === week));

  const slugs = slugsOf(regions), gone = new Set((await readJson(path.join(dirOf(week), '_missing.json'))) || []);
  let have = await had(week);
  const todo = slugs.filter((s) => !have.has(s) && !gone.has(s)), start = todo.length;
  while (todo.length && room() > 0) {
    const part = todo.splice(0, Math.min(50, room()));
    const r = await get(`/questions/results?slugs=${part.join(',')}&language=${LANG}`, { fresh: true });
    // 답이 없는 질문과, 아직 이번 판으로 측정되지 않은 질문은 적어 두고 다시 묻지 않는다
    for (const x of r.results) if (x.week_start === week) await save(week, x.question.slug, x); else gone.add(x.question.slug);
    for (const s of r.missing || []) gone.add(s);
    await save(week, '_missing', [...gone]);
    log(`${week}: ${start - todo.length}/${start} 받음, 오늘 남은 한도 ${left() ?? '모름'}`);
  }
  have = await had(week);
  if (todo.length) {
    log(`${week}: 오늘 한도로는 여기까지. 남은 질문 ${todo.length}개는 다음에 이어 받습니다.`);
    return { ok: true, code: 'PARTIAL', week: source.week || null, next: week, got: have.size, todo: todo.length, running };
  }
  if (!have.size) throw new ApiError('EMPTY', `${week} 판에서 받은 답이 없습니다.`);

  const before = weeks.find((w) => w < week) || null;
  if (source.week !== week || force) {
    await mkdir(DATA, { recursive: true });
    await writeFile(path.join(DATA, 'source.json'), JSON.stringify({ language: LANG, week, previous_week: source.week && source.week < week ? source.week : before, questions: have.size, missing: [...gone], fetched_at: new Date().toISOString(), leaves: LEAVES }, null, 1) + '\n');
    for (const d of await readdir(path.dirname(dirOf(week)))) if (before && d < before) await rm(dirOf(d), { recursive: true, force: true }); // 견줄 지난 판까지만 둔다
  }
  // 지난번에도 나온 집인지 알려면 지난 판이 있어야 한다. 없어도 사이트는 만들어진다
  if (previous && before) {
    await mkdir(dirOf(before), { recursive: true });
    const old = await had(before), none = new Set((await readJson(path.join(dirOf(before), '_missing.json'))) || []);
    for (const slug of slugs) {
      if (old.has(slug) || none.has(slug)) continue;
      if (room() <= 0) { log(`${before}(지난 판): ${old.size}/${slugs.length} 받음. 나머지는 다음에 이어 받습니다.`); break; }
      try { await save(before, slug, await get(`/questions/${slug}/results?language=${LANG}&week=${before}`)); old.add(slug); }
      catch (e) { if (e.code !== 'WEEK_NOT_MEASURED' && e.code !== 'NOT_FOUND') throw e; none.add(slug); await save(before, '_missing', [...none]); }
    }
  }
  return { ok: true, code: source.week === week && !force ? 'UP_TO_DATE' : 'FETCHED', week, questions: have.size, missing: gone.size, running };
}

async function main() {
  const flag = (k) => process.argv.includes(`--${k}`);
  let s;
  try { s = await collect({ force: flag('force'), previous: flag('previous') }); }
  catch (e) {
    console.error(`받지 못함: ${e.code || 'ERROR'} ${e.message}`);
    s = { ok: false, code: e.code || 'ERROR', message: String(e.message).slice(0, 300), retry_at: e.retry_at || null, week: (await readJson(path.join(ROOT, 'data', LANG, 'source.json')))?.week || null };
  }
  await mkdir(path.join(ROOT, 'data'), { recursive: true });
  await writeFile(path.join(ROOT, 'data', 'status.json'), JSON.stringify({ ...s, stale: quota.stale, checked_at: new Date().toISOString(), quota_left: { day: quota.day, month: quota.month } }, null, 1) + '\n');
  console.log(`${s.code} ${s.week || ''} 남은 한도 하루 ${quota.day}, 달 ${quota.month}`);
  // GitHub Actions 에는 받은 만큼을 이름으로 넘겨, 다음 실행이 이어 받을 수 있게 한다
  if (process.env.GITHUB_OUTPUT) { const files = (await readdir(path.join(ROOT, '.cache', 'edition', LANG), { recursive: true }).catch(() => [])).filter((f) => f.endsWith('.json')).length; await appendFile(process.env.GITHUB_OUTPUT, `state=${files ? `${s.week || 'first'}-${files}` : ''}\n`); }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
