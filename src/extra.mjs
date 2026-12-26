// GenRank.com 밖에서 가져오는 두 가지: 엔-원 환율과 일본 공휴일. 받지 못하면 지난 파일을 그대로 둔다.
//   node src/extra.mjs
// 환율: 유럽중앙은행 고시를 Frankfurter(https://frankfurter.dev)가 내주는 값. 열쇠 없이 쓴다.
// 공휴일: 일본 내각부 "国民の祝日" CSV (https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html). 연말연시(12/29~1/3)는
//         行政機関の休日に関する法律이 정한 관공서 휴일이고, 이때 쉬는 가게가 많아 함께 싣는다.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(ROOT, 'data');
await mkdir(DATA, { recursive: true });
const keep = async (file, make) => {
  try { const v = await make(); await writeFile(path.join(DATA, file), JSON.stringify(v, null, 1) + '\n'); console.log(`${file} 새로 받음`); }
  catch (e) { const old = await readFile(path.join(DATA, file), 'utf8').catch(() => null); console.log(`${file} 받지 못함(${e.message})${old ? ', 지난 파일을 씀' : ''}`); }
};
const get = (url) => fetch(url, { signal: AbortSignal.timeout(20_000) }).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r; });

await keep('fx.json', async () => {
  const j = await (await get('https://api.frankfurter.dev/v1/latest?base=JPY&symbols=KRW')).json();
  if (!(j.rates?.KRW > 3 && j.rates.KRW < 30)) throw new Error('환율 값이 이상함');
  return { base: 'JPY', quote: 'KRW', rate: j.rates.KRW, date: j.date, source: 'European Central Bank reference rates via frankfurter.dev' };
});

await keep('holidays.json', async () => {
  const buf = Buffer.from(await (await get('https://www8.cao.go.jp/chosei/shukujitsu/syukujitsu.csv')).arrayBuffer());
  const rows = new TextDecoder('shift_jis').decode(buf).trim().split(/\r?\n/).slice(1).map((l) => l.split(','));
  const y = new Date().getUTCFullYear();
  const days = {};
  for (const [d, name] of rows) { const [yy, m, dd] = d.split('/').map(Number); if (yy >= y - 1 && yy <= y + 2) days[`${yy}-${String(m).padStart(2, '0')}-${String(dd).padStart(2, '0')}`] = name; }
  if (Object.keys(days).length < 20) throw new Error('공휴일이 너무 적음');
  const KO = { 元日: '설날(1월 1일)', 成人の日: '성인의 날', 建国記念の日: '건국기념일', 天皇誕生日: '일왕 생일', 春分の日: '춘분', 昭和の日: '쇼와의 날', 憲法記念日: '헌법기념일', みどりの日: '녹색의 날', こどもの日: '어린이날', 海の日: '바다의 날', 山の日: '산의 날', 敬老の日: '경로의 날', 秋分の日: '추분', スポーツの日: '스포츠의 날', 文化の日: '문화의 날', 勤労感謝の日: '근로감사의 날', 休日: '대체 휴일' };
  return { source: '内閣府 国民の祝日 CSV', yearend: { from: '12-29', to: '01-03', ja: '年末年始', ko: '연말연시 휴업 기간' }, ko: KO, days };
});
