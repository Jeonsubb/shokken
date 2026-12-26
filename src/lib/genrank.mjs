// GenRank.com API v2 를 읽는 곳. 받은 응답은 .cache/raw 에 그대로 두어 같은 요청에 한도를 두 번 쓰지 않는다.
// 키는 환경 변수 GENRANK_API_KEY 나 .env 에서만 읽고, 어디에도 적지 않는다.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const CACHE = path.join(ROOT, '.cache', 'raw');
const BASE = 'https://www.genrank.com/api/v2';
const GAP = Number(process.env.GENRANK_GAP_MS || 2300); // 분당 30건 아래

export class ApiError extends Error {
  constructor(code, message, extra = {}) { super(message); this.code = code; Object.assign(this, extra); }
}

let KEY = process.env.GENRANK_API_KEY || null;
async function key() {
  if (KEY) return KEY;
  const env = await readFile(path.join(ROOT, '.env'), 'utf8').catch(() => '');
  const m = env.match(/^GENRANK_API_KEY=(.+)$/m);
  if (!m || !m[1].trim()) throw new ApiError('NO_KEY', 'GENRANK_API_KEY 가 없습니다. .env.example 을 보세요.');
  KEY = m[1].trim();
  return KEY;
}

const file = (route) => path.join(CACHE, `${route.replace(/[^a-zA-Z0-9_.-]+/g, '_').slice(0, 80)}__${createHash('sha1').update(route).digest('hex').slice(0, 16)}.json`);

export const quota = { day: null, month: null, calls: 0, cached: 0, stale: null };
let last = 0;

/** route 는 '/runs?language=ja' 처럼 /api/v2 뒤의 경로. fresh 면 저장해 둔 응답을 쓰지 않는다. */
export async function get(route, { fresh = false } = {}) {
  const f = file(route);
  if (!fresh) {
    const hit = await readFile(f, 'utf8').then(JSON.parse).catch(() => null);
    if (hit) { quota.cached++; return hit.body; }
  }
  for (let attempt = 0; attempt < 4; attempt++) {
    const wait = last + GAP - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    last = Date.now();
    let res;
    try {
      res = await fetch(BASE + route, { headers: { Authorization: `Bearer ${await key()}` }, signal: AbortSignal.timeout(45_000) });
    } catch (e) {
      if (e instanceof ApiError) throw e;
      if (attempt === 3) throw new ApiError(e.name === 'TimeoutError' ? 'TIMEOUT' : 'NETWORK', `GenRank API 에 닿지 못했습니다: ${e.message}`);
      await new Promise((r) => setTimeout(r, 4000 * (attempt + 1)));
      continue;
    }
    quota.calls++;
    const d = res.headers.get('x-quota-remaining'), m = res.headers.get('x-quota-month-remaining');
    if (d !== null) quota.day = Number(d);
    if (m !== null) quota.month = Number(m);
    const body = await res.json().catch(() => ({}));
    if (res.status === 429 || res.status === 503) {
      if (body.code === 'QUOTA_EXCEEDED') throw new ApiError('QUOTA_EXCEEDED', body.error || '한도를 다 썼습니다.', { retry_at: body.retry_at });
      if (attempt === 3) throw new ApiError(body.code || 'UNAVAILABLE', body.error || `HTTP ${res.status}`);
      await new Promise((r) => setTimeout(r, (Number(res.headers.get('retry-after') || 20) + 1) * 1000));
      continue;
    }
    if (!res.ok) throw new ApiError(body.code || `HTTP_${res.status}`, body.error || `HTTP ${res.status} ${route}`);
    const stale = res.headers.get('x-genrank-stale');
    if (stale) quota.stale = stale; // 지수가 제때 답하지 못해 앞서 계산한 답을 받은 경우
    await mkdir(CACHE, { recursive: true });
    await writeFile(f, JSON.stringify({ route, fetched_at: new Date().toISOString(), stale, body }));
    return body;
  }
}
