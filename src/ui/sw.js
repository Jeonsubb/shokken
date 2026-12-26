// 식권 자판기의 오프라인 저장. 가게 문 앞이나 지하에서 인터넷이 끊겨도 본 적 있는 자판기와 내 식권이 열리게 한다.
// build.mjs 가 __V__(판과 빌드 시각)와 __BASE__(사이트가 놓인 경로)를 채운다.
const V = 'shokken-__V__';
const BASE = '__BASE__';
const SHELL = [`${BASE}/`, `${BASE}/wallet/`, `${BASE}/regions/`, `${BASE}/style.css?v=__V__`, `${BASE}/app.js?v=__V__`, `${BASE}/data/regions.json`, `${BASE}/data/calendar.json`, `${BASE}/manifest.webmanifest`, `${BASE}/icon.svg`, `${BASE}/fonts/sans-regular.woff2`, `${BASE}/fonts/sans-bold.woff2`, `${BASE}/fonts/dot.woff2`];
const PAGES = 'shokken-pages'; // 본 쪽은 판이 바뀌어도 남긴다. 새 판을 받지 못하는 곳에서도 열려야 하므로
const MAX_PAGES = 400;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(V).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('shokken-') && k !== V && k !== PAGES).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

async function trim(cache) {
  const keys = await cache.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_PAGES))) await cache.delete(k);
}
const offline = () => new Response(`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>인터넷이 끊겼어요 | 식권 자판기</title><body style="margin:0;padding:24px 16px;font:16px/1.65 sans-serif;color:#15191b"><h1 style="font-size:24px;line-height:1.3">인터넷이 끊겨서 이 쪽을 열지 못했어요</h1><p>전에 열어 본 자판기와 담아 둔 식권은 볼 수 있어요.</p><p><a href="${BASE}/wallet/" style="color:inherit;font-weight:700">내 식권 열기</a>&nbsp;&nbsp;<a href="${BASE}/" style="color:inherit;font-weight:700">자판기로</a></p></body></html>`, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });

// 쪽(HTML): 먼저 인터넷에서 받고, 3초 안에 못 받으면 전에 받아 둔 것을 준다
async function pageFirst(req) {
  const cache = await caches.open(PAGES);
  const plain = new URL(req.url); plain.search = ''; // 같은 쪽은 주소 뒤에 무엇이 붙든 한 벌만 둔다
  const fromNet = fetch(req).then((res) => { if (res.ok) { cache.put(plain.href, res.clone()).then(() => trim(cache)); } return res; });
  const had = await cache.match(plain.href) || await caches.match(req, { ignoreSearch: true });
  if (!had) return fromNet.catch(offline);
  const slow = new Promise((ok) => setTimeout(() => ok(null), 3000));
  return (await Promise.race([fromNet.catch(() => null), slow])) || had;
}
// 꾸밈, 동작, 자료, 그림: 받아 둔 것을 바로 주고 뒤에서 새로 받는다
async function stale(req) {
  const cache = await caches.open(V);
  const had = await cache.match(req);
  const fromNet = fetch(req).then((res) => { if (res.ok || res.type === 'opaque') cache.put(req, res.clone()); return res; }).catch(() => null);
  // 받아 둔 옛 쪽은 지난 판의 style.css?v=… 를 찾는다. 끊긴 채로 열면 지금 판의 것이라도 준다
  return had || (await fromNet) || (await cache.match(req, { ignoreSearch: true })) || Response.error();
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (!url.pathname.startsWith(`${BASE}/`)) return;
    if (req.mode === 'navigate') return e.respondWith(pageFirst(req));
    if (url.pathname.startsWith(`${BASE}/og/`)) return; // 공유 그림은 저장하지 않는다
    return e.respondWith(stale(req));
  }
});

// 담은 식권의 가게 쪽을 미리 받아 둔다
self.addEventListener('message', (e) => {
  if (e.data?.type !== 'keep' || typeof e.data.url !== 'string') return;
  const url = new URL(e.data.url, location.origin);
  if (url.origin !== location.origin || !/^\/(shop|r)\//.test(url.pathname.slice(BASE.length))) return;
  e.waitUntil(caches.open(PAGES).then((c) => c.add(url.href)).catch(() => {}));
});
