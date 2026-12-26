// 견본으로 사이트를 만들어 쪽마다 살펴본다. 열쇠도 인터넷도 필요 없다. FULL=1 이면 받아 둔 전체 자료로 본다.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, '.cache', 'test-site');
const env = { ...process.env, OUT_DIR: OUT, SITE_URL: 'https://example.test', BASE: '/shokken', GENRANK_API_KEY: '' };
const pages = new Map(); let files;
before(async () => {
  execFileSync(process.execPath, ['src/build.mjs', ...(process.env.FULL ? [] : ['--sample'])], { cwd: ROOT, env });
  files = (await readdir(OUT, { recursive: true })).filter((f) => /\.(html|js|json|css|xml|txt|webmanifest)$/.test(f));
  for (const f of files) if (f.endsWith('.html')) pages.set(f, await readFile(path.join(OUT, f), 'utf8'));
});
const pick = (html, re) => html.match(re)?.[1];

test('쪽마다 주소, 제목, 설명, 공유 그림이 있고 서로 다르다', () => {
  const titles = new Map(), descs = new Map();
  for (const [f, html] of pages) {
    const title = pick(html, /<title>([^<]+)<\/title>/), desc = pick(html, /name="description" content="([^"]+)"/), canon = pick(html, /rel="canonical" href="([^"]+)"/), img = pick(html, /property="og:image" content="([^"]+)"/);
    assert.ok(title && desc && canon && img, f);
    assert.ok(!titles.has(title), `제목이 겹침: ${f} ${titles.get(title)} ${title}`); titles.set(title, f);
    assert.ok(!descs.has(desc), `설명이 겹침: ${f} ${descs.get(desc)}`); descs.set(desc, f);
    if (f !== '404.html') assert.equal(canon, `https://example.test/shokken/${f.replace(/index\.html$/, '')}`);
    assert.match(img, /^https:\/\/example\.test\/shokken\/og\/.+\.png$/);
  }
});
test('안쪽 링크가 모두 있는 쪽으로 이어진다', () => {
  for (const [f, html] of pages) for (const m of html.matchAll(/href="(\/shokken\/[^"#?]*)/g)) {
    const p = m[1].slice('/shokken/'.length); if (/^(fonts|og)\/|\.(png|svg)$/.test(p)) continue;
    assert.ok(existsSync(path.join(OUT, p, p.endsWith('/') || !p ? 'index.html' : '')), `${f} → ${m[1]}`);
  }
});
test('출처와 이용 조건: 쪽마다 GenRank.com 링크, 열쇠 없음, 점수 없음', async () => {
  for (const [f, html] of pages) assert.match(html, /<a href="https:\/\/www\.genrank\.com[^"]*"/, f);
  const key = (await readFile(path.join(ROOT, '.env'), 'utf8').catch(() => '')).match(/^GENRANK_API_KEY=(.+)$/m)?.[1]?.trim();
  for (const f of files) {
    const s = await readFile(path.join(OUT, f), 'utf8');
    assert.doesNotMatch(s, /GENRANK_API_KEY|Bearer /, f); if (key) assert.ok(!s.includes(key), `열쇠가 들어 있음: ${f}`);
    assert.doesNotMatch(s, /"(?:score|rank|visibility|response_text)"/, f);
  }
});
test('답은 AI마다 한 문장, 90자 안으로만 따온다', () => {
  let n = 0;
  for (const html of pages.values()) for (const m of html.matchAll(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/g)) { n++; assert.ok(m[1].replace(/<[^>]+>/g, '').trim().length <= 93, m[1]); }
  assert.ok(n > 100);
});
test('질문 하나에 쪽 하나: 자바스크립트가 없어도 그 질문의 식권이 모두 첫 HTML 에 있다', async () => {
  const data = path.join(ROOT, process.env.FULL ? 'data/ja' : 'data/sample/ja'), SUB = { 'places-dining': '', 'places-cafes': 'cafe/', 'places-bathhouses': 'bath/' };
  const ed = JSON.parse(await readFile(path.join(data, 'edition.json'), 'utf8')); let n = 0;
  for (const f of await readdir(path.join(data, 'r'))) {
    const R = JSON.parse(await readFile(path.join(data, 'r', f), 'utf8'));
    for (const leaf of Object.keys(R.questions)) {
      const at = `r/${R.slug}/${SUB[leaf]}index.html`, html = pages.get(at); n++; assert.ok(html, at);
      assert.equal((html.match(/<li class="ticket"/g) || []).length, R.count[leaf], at);
      assert.ok(html.includes(`https://www.genrank.com/ko-kr/q/${R.questions[leaf].slug}"`), `${at} 에 그 질문의 원문 링크`);
    }
  }
  assert.equal(n, ed.counts.questions);
  const hakata = pages.get('r/jp-fukuoka-hakata/index.html'); assert.match(hakata, /미즈타키/); assert.match(hakata, /水炊き/);
});
test('버튼에 적힌 수만큼 식권이 나온다', () => {
  let machines = 0;
  for (const [f, html] of pages) {
    if (!/data-any/.test(html)) continue; machines++;
    const tickets = [...html.matchAll(/<li class="ticket"[^>]*?data-tags="([^"]*)"([^>]*)/g)].map((m) => ({ tags: m[1].split(' '), bare: / data-bare(?=[ >]|$)/.test(m[2].split(" data-t='")[0]) }));
    for (const m of html.matchAll(/data-button="([^"]+)"[\s\S]*?class="key-n">(\d+)/g)) assert.equal(tickets.filter((t) => t.tags.includes(m[1])).length, Number(m[2]), `${f} ${m[1]}`);
    const told = tickets.filter((t) => !t.bare).length || tickets.length;
    assert.equal(Number(pick(html, /data-any[\s\S]*?class="key-n">(\d+)/)), told, `${f} 아무거나`);
  }
  assert.ok(machines >= 3, `자판기 ${machines}대`);
});
test('모든 쪽에 읽을 수 있는 출처와 측정한 주가 있고, 검색을 막지 않는다', () => {
  for (const [f, html] of pages) {
    const text = html.replace(/<(script|style|head)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ');
    assert.match(text, /출처:\s*GenRank\.com/, f); assert.match(text, /\d+월 \d+일 주/, f); assert.doesNotMatch(html, /noindex/, f);
  }
});
test('구조화 자료가 올바른 JSON 이다', () => {
  for (const [f, html] of pages) for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) assert.ok(JSON.parse(m[1])['@context'], f);
});
test('빈말과 기호를 쓰지 않는다', () => {
  const NO = /AI 기반|한눈에|인사이트|혁신|완벽한|손쉽게|간편하게|스마트한|맞춤형|차별화|극대화|솔루션|여정|[\u{1F300}-\u{1FAFF}—]/u;
  for (const [f, html] of pages) {
    const text = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]*lang="ja"[^>]*>[\s\S]*?<\/[^>]+>/g, '').replace(/<[^>]+>/g, ' ');
    const hit = text.match(NO); assert.ok(!hit, `${f}: ${hit && text.slice(hit.index - 30, hit.index + 30)}`);
  }
});
test('찾아 쓰는 파일이 모두 있다', () => {
  for (const f of ['app.js', 'style.css', 'sw.js', 'manifest.webmanifest', 'robots.txt', 'sitemap.xml', '404.html', 'icon.svg', 'icon-180.png', 'data/find/0.json', 'data/ids/0.json', 'data/regions.json', 'data/calendar.json']) assert.ok(existsSync(path.join(OUT, f)), f);
  execFileSync(process.execPath, ['--check', path.join(OUT, 'app.js')]); execFileSync(process.execPath, ['--check', path.join(OUT, 'sw.js')]);
});
test('전등판: 전등 수는 답의 수, 켜진 전등은 그 이름이 나온 답의 수와 같다', async () => {
  const facts = JSON.parse(await readFile(path.join(ROOT, process.env.FULL ? 'data/ja' : 'data/sample/ja', 'facts.json'), 'utf8')), K = facts.known;
  for (const k of K.names) { assert.equal(k.at.length, k.answers, k.ko); assert.ok(k.at.every((i) => i >= 0 && i < K.answers), k.ko); }
  for (const f of ['index.html', 'facts/index.html']) {
    const board = pick(pages.get(f), /<p class="bulbs"[^>]*>([\s\S]*?)<\/p>/);
    assert.equal((board.match(/<i/g) || []).length, K.answers, f); assert.equal((board.match(/class="on"/g) || []).length, K.names.find((k) => k.ko === '이치란').answers, f);
  }
});
