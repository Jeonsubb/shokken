// 식권 자판기의 동작. 자바스크립트가 꺼져 있어도 버튼 이름과 식권은 모두 보인다(첫 HTML 에 있다).
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const WORDS = /*WORDS*/null;
  const base = document.body.dataset.base || '';
  const demo = new URLSearchParams(location.search).get('demo'); // 안 될 때의 화면을 미리 보는 주소: ?demo=slow|fail|empty|api|nogeo|novoice|day
  const STORE = 'shokken.v1';
  const read = () => { try { return { kept: {}, ...JSON.parse(localStorage.getItem(STORE)) }; } catch { return { kept: {} }; } };
  const write = (s) => { try { localStorage.setItem(STORE, JSON.stringify(s)); return true; } catch { toast('이 브라우저에는 식권을 담아 둘 수 없어요. 저장이 막혀 있어요.'); return false; } };
  const num = (n) => Number(n).toLocaleString('ko-KR');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wide = () => matchMedia('(min-width: 900px)').matches;
  const josa = (w, a, b) => { const c = String(w).replace(/\)$/, '').slice(-1).charCodeAt(0) - 0xac00; return c >= 0 && c < 11172 && c % 28 ? a : b; };

  let toastTimer;
  function toast(msg, undo) {
    const t = $('.toast'); if (!t) return;
    ($('dialog[open]') || document.body).append(t); // 점원 화면은 맨 위 층에 떠서, 그 안에 넣지 않으면 가려진다
    t.textContent = msg; t.hidden = false;
    if (undo) { const b = document.createElement('button'); b.type = 'button'; b.className = 'link'; b.textContent = '되돌리기'; b.onclick = () => { t.hidden = true; undo(); }; t.append(' ', b); }
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, undo ? 8000 : 3600);
  }
  /** 한 점에서 다른 점까지의 직선거리(km)를 재는 함수. 자리를 모르는 곳은 아주 멀다고 친다 */
  const kmFrom = (a) => { const r = Math.PI / 180; return (b) => (b?.lat == null ? 1e9 : 12742 * Math.asin(Math.sqrt(Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2))); };
  const kmText = (km) => (km < 1 ? '1km 안' : km < 10 ? `${km.toFixed(1)}km` : `${Math.round(km)}km`);
  const countKept = () => { const n = Object.values(read().kept).filter((k) => !k.torn).length; $$('[data-wallet-count]').forEach((el) => { el.textContent = n; }); };

  /** 자료 받기. 0.4초 뒤 "받는 중", 3초 뒤 "느려요", 15초가 넘거나 끊기면 다시 받기 단추를 box 에 띄운다 */
  async function load(path, box, what) {
    const say = (kind, msg) => { if (box) { box.hidden = false; box.dataset.kind = kind; box.innerHTML = msg; } };
    const t1 = setTimeout(() => say('wait', `${what} 받고 있어요.`), 400);
    const t2 = setTimeout(() => say('wait', `연결이 느려요. ${what} 계속 받고 있어요.`), 3000);
    try {
      if (demo === 'slow') await new Promise((r) => setTimeout(r, 4500));
      if (demo === 'fail') throw new Error('demo');
      const ctl = new AbortController(); const t3 = setTimeout(() => ctl.abort(), 15000);
      const res = await fetch(base + path, { signal: ctl.signal }); clearTimeout(t3);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (box) box.hidden = true;
      return json;
    } catch (e) {
      say('bad', `${what} 받지 못했어요. ${navigator.onLine === false ? '인터넷이 끊겨 있어요.' : '잠시 뒤에 다시 눌러 주세요.'} <button class="link" type="button" data-retry>다시 받기</button>`);
      throw e;
    } finally { clearTimeout(t1); clearTimeout(t2); }
  }

  // ── 자판기 ──
  const machine = $('.machine');
  const led = $('[data-led]');
  const light = (msg) => { if (led) led.textContent = msg; };
  const dataOf = (el) => { try { return JSON.parse(el.dataset.t); } catch { return null; } };
  const current = (tray) => $('.ticket.is-out', tray) || $('.ticket', tray);
  // 빼고 뽑기: 남성 전용, 예약 필수 같은 집을 미리 뺀다. 고른 것은 다른 동네에서도 그대로다
  let out = new Set(read().sift || []);
  const fits = (t) => !(t.dataset.no || '').split(' ').some((k) => k && out.has(k));

  /** 식권 한 장을 내준다. 쟁반에는 늘 한 장만 놓인다 */
  function issue(panel, { quiet = false } = {}) {
    const tray = $('.tray', panel), list = panel._list, at = panel._at, t = list[at];
    $$('.ticket.is-out', tray).forEach((x) => x.classList.remove('is-out', 'is-new'));
    t.classList.add('is-out');
    // 식권 머리에는 누른 버튼의 이름을 찍는다. 모츠나베와 미즈타키를 함께 하는 집은 어느 버튼으로 뽑았느냐에 따라 다르게 찍힌다
    const [, ko, , , paper] = WORDS.panel[panel._key || t.dataset.tags.split(' ')[0]], head = $('.tk-top', t); head.className = `tk-top paper-${paper}`; $('b', head).textContent = ko;
    if (!quiet) { void t.offsetWidth; t.classList.add('is-new'); if (navigator.vibrate) navigator.vibrate(18); }
    $('[data-tray-count]', tray).textContent = `${at + 1} / ${list.length}장`;
    $('[data-prev]', tray).disabled = at === 0;
    const next = $('[data-next]', tray); next.disabled = at === list.length - 1;
    dress(tray);
  }
  /** 쟁반 아래 단추들을 지금 놓인 식권에 맞춘다 */
  function dress(tray) {
    const t = current(tray); if (!t) return;
    const d = dataOf(t), on = !!read().kept[d.id], keep = $('[data-keep]', tray);
    $('[data-map]', tray).href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${d.name} ${d.rja}`)}`;
    keep.setAttribute('aria-pressed', String(on)); keep.textContent = on ? '담았어요' : '담기';
  }
  const fold = (tray, open) => { tray.classList.toggle('is-open', open); const b = $('[data-toggle]', tray); if (b) { b.setAttribute('aria-expanded', String(open)); b.textContent = open ? '접기' : '펼치기'; } };
  const goTo = (el) => el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  /** 접힌 쟁반이 누른 버튼을 덮거나 아래가 잘리면, 버튼과 식권이 함께 보일 만큼 화면을 올린다. 전광판이 아직 화면 안에 있으면 전광판을 맨 위에 맞춘다 */
  function lift(key, panel) {
    if (wide()) return;
    const room = innerHeight - $('.tray', panel).offsetHeight, k = key.getBoundingClientRect();
    const need = Math.max(k.bottom + 12 - room, panel.getBoundingClientRect().top + 10 - room); if (need <= 0) return;
    scrollBy({ top: Math.min(Math.max(need, machine.getBoundingClientRect().top), k.top - 8), behavior: calm ? 'auto' : 'smooth' });
  }

  /** 값, 가는 길, 여는 때, 메뉴 가운데 하나라도 적힌 집 */
  const useful = (t) => !t.hasAttribute('data-thin') && !t.hasAttribute('data-bare');
  /** 지점이 여럿인 이름은 한 장만 먼저 내주고 나머지는 뒤로 */
  const varied = (list) => { const seen = new Set(), rest = []; return [...list.filter((t) => { const k = t.dataset.same; if (!k || !seen.has(k)) { seen.add(k); return true; } rest.push(t); return false; }), ...rest]; };
  function press(panel, id, { quiet = false, ticket = '' } = {}) {
    const key = $(`.key[data-button="${CSS.escape(id)}"]`, panel); if (!key) return false;
    $$('.key[aria-pressed], .key[data-any]', panel).forEach((k) => k.setAttribute('aria-pressed', String(k === key)));
    panel._key = id;
    const has = $$('.ticket', panel).filter((t) => t.dataset.tags.split(' ').includes(id) && (fits(t) || t.id === `t-${ticket}`)), main = (t) => t.dataset.tags.split(' ')[0] === id;
    if (!has.length) return false;
    panel._list = varied([[1, 1], [1, 0], [0, 1], [0, 0]].flatMap(([told, own]) => has.filter((t) => useful(t) === !!told && main(t) === !!own))); // 값이나 길, 메뉴가 적힌 집 먼저, 그 안에서는 그 음식이 주력인 집 먼저
    panel._at = Math.max(0, panel._list.findIndex((t) => t.id === `t-${ticket}`));
    issue(panel, { quiet });
    if (!quiet) { fold($('.tray', panel), false); history.replaceState(null, '', `#${id}`); const [, ko, , unit] = WORDS.panel[id]; light(`${ko} ${panel._list.length}${unit} 있어요`); }
    return true;
  }
  function anything(panel) {
    const all = $$('.ticket', panel).filter(fits), told = all.filter((t) => !t.hasAttribute('data-bare')), list = told.length ? told : all; // 이름만 나온 집은 뺀다
    if (!list.length) return;
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    $$('.key[aria-pressed], .key[data-any]', panel).forEach((k) => k.setAttribute('aria-pressed', String(k.hasAttribute('data-any'))));
    panel._list = varied([...list.filter(useful), ...list.filter((t) => !useful(t))]); panel._at = 0; panel._key = null;
    issue(panel); fold($('.tray', panel), false); light('오늘은 여기 어때요?');
  }
  /** 뺀 집을 버튼의 수에서도 뺀다. 남은 집이 없는 버튼은 눌리지 않는다 */
  function sift(panel) {
    $$('[data-sift]', machine).forEach((b) => { const on = out.has(b.dataset.sift); b.setAttribute('aria-pressed', String(on)); });
    const left = $$('.ticket', panel).filter(fits);
    $$('.key[data-button]', panel).forEach((k) => { const n = left.filter((t) => t.dataset.tags.split(' ').includes(k.dataset.button)).length; $('.key-n', k).textContent = `${n}${WORDS.panel[k.dataset.button][3]}`; k.disabled = !n; });
    const told = left.filter((t) => !t.hasAttribute('data-bare')).length || left.length; // 아무거나는 이름만 나온 집을 빼고 뽑는다
    $('[data-any] .key-n', panel).textContent = `${told}${WORDS.panel[$('.key[data-button]', panel).dataset.button][3]}`;
  }
  if (machine) {
    // 주소는 #버튼/식권. 보낸 식권을 열면 그 식권이 펼쳐진 채로 나온다
    const panel = $('.panel', machine), [bid, tid] = decodeURIComponent(location.hash.slice(1)).split('/');
    const start = () => press(panel, panel.dataset.first, { quiet: true }) || $$('.key[data-button]', panel).some((k) => press(panel, k.dataset.button, { quiet: true }));
    if (out.size) sift(panel);
    if (!(bid && press(panel, bid, { quiet: true, ticket: tid }))) { start(); const no = WORDS.panel[bid]; if (no) light(`${no[1]}${josa(no[1], '은', '는')} 이 동네 답에 없어요`); }
    fold($('.tray', panel), true); // 처음에는 버튼이 보이게 식권을 아래에 펼쳐 두고, 버튼을 누르면 접혀서 화면 아래로 나온다
    if (tid && !wide()) setTimeout(() => goTo($('.tray', panel)), 60);
    const turn = (step) => { if (!panel._list?.[panel._at + step]) return; panel._at += step; issue(panel); if (!wide() && $('.tray', panel).classList.contains('is-open')) goTo($('.tray', panel)); }; // 접힌 채로 넘길 때는 화면을 움직이지 않는다
    let from = null; // 식권을 옆으로 밀어도 넘어간다
    $('.tickets', panel).addEventListener('touchstart', (e) => { from = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
    $('.tickets', panel).addEventListener('touchend', (e) => { if (!from) return; const to = e.changedTouches[0], x = to.clientX - from.clientX, y = to.clientY - from.clientY; from = null; if (Math.abs(x) > 56 && Math.abs(x) > 2 * Math.abs(y)) turn(x < 0 ? 1 : -1); }, { passive: true });
    addEventListener('hashchange', () => { const [b, t] = decodeURIComponent(location.hash.slice(1)).split('/'); if (b) press(panel, b, { quiet: true, ticket: t }); });
    machine.addEventListener('click', (e) => {
      const cut = e.target.closest('[data-sift]');
      if (cut) {
        const k = cut.dataset.sift, on = !out.has(k); on ? out.add(k) : out.delete(k);
        const s = read(); s.sift = [...out]; write(s); sift(panel);
        if (!(panel._key && press(panel, panel._key, { quiet: true }))) start();
        light(k === 'her' ? (on ? `여성도 되는 곳 ${cut.dataset.count}곳만` : '모두 다시 넣었어요') : `${cut.dataset.ko} ${cut.dataset.count}${WORDS.panel[panel.dataset.first][3]} ${on ? '뺐어요' : '다시 넣었어요'}`); return;
      }
      if (!e.target.closest('.panel')) return;
      const key = e.target.closest('.key[data-button]'); if (key) { press(panel, key.dataset.button); lift(key, panel); return; }
      const any = e.target.closest('[data-any]'); if (any) { anything(panel); lift(any, panel); return; }
      const step = e.target.closest('[data-next]') ? 1 : e.target.closest('[data-prev]') ? -1 : 0;
      if (step) return turn(step);
      const tray = e.target.closest('.tray'); if (!tray) return;
      const toggle = e.target.closest('[data-toggle]'), peek = !tray.classList.contains('is-open') && !wide();
      if (toggle || (peek && e.target.closest('.tickets') && !e.target.closest('a, button'))) { const open = !tray.classList.contains('is-open'); fold(tray, open); if (open) goTo(tray); }
    });
    if (machine.hasAttribute('data-home')) {
      const last = read().prev; // 첫 화면에서는 지난번에 본 동네를 띠의 앞쪽에 끼워 준다
      const row = $('.towns');
      if (row && last && last.slug !== machine.dataset.region) {
        $$('.chip', row).filter((a) => a.getAttribute('href') === `${base}/r/${last.slug}/`).forEach((a) => a.remove());
        const a = document.createElement('a'); a.className = 'chip'; a.href = `${base}/r/${last.slug}/`; a.textContent = `${last.ko} 이어 보기`;
        $('[data-near]', row).after(a);
      }
    } else { const s = read(); s.prev = { slug: machine.dataset.region, ko: machine.dataset.rko }; try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { /* 저장이 막혀 있어도 자판기는 쓴다 */ } }
  }
  // 넓은 화면에서는 동네 줄이 자판기 밖으로 나가지 않게 끝을 덜어 낸다. 휴대폰에서는 옆으로 밀어 본다
  { const row = $('.towns'), chips = row ? $$('.chip', row) : [], edge = row && row.getBoundingClientRect().right - parseFloat(getComputedStyle(row).paddingRight); while (wide() && chips.length > 3 && chips.at(-1).getBoundingClientRect().right > edge + 1) chips.pop().remove(); }
  $$('.one .tray').forEach(dress);
  if (demo === 'api' && !$('[data-api-notice]')) $('#main').insertAdjacentHTML('afterbegin', `<p class="notice" data-api-notice>${WORDS.stale}</p>`);
  dayNotice();

  // ── 전등판: 이름을 고르면 그 이름이 나온 답에 불이 들어온다 ──
  $$('.lamps').forEach((box) => {
    const names = JSON.parse(box.dataset.lamps), bulbs = $$('.bulbs i', box);
    box.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-lamp]'); if (!btn) return;
      const k = names[btn.dataset.lamp];
      $$('[data-lamp]', box).forEach((x) => x.setAttribute('aria-pressed', String(x === btn)));
      bulbs.forEach((x, i) => x.classList.toggle('on', k.at.includes(i)));
      $('.lamp-led', box).textContent = k.led; $('.lamp-say', box).innerHTML = k.say;
    });
  });

  // ── 지도: 점이 작아 손끝으로 누르기 어렵다. 가까운 점이 하나면 바로 열고, 여럿이 몰려 있으면 지도 아래에 이름을 늘어놓아 고르게 한다 ──
  const thumb = matchMedia('(pointer: coarse)').matches;
  $$('svg.map').forEach((map) => map.addEventListener('click', (e) => {
    if (e.target.closest('a') && !thumb) return;
    const close = $$('a', map).map((a) => { const r = $('circle', a).getBoundingClientRect(); return { a, d: Math.hypot(r.x + r.width / 2 - e.clientX, r.y + r.height / 2 - e.clientY) }; }).filter((x) => x.d <= 24).sort((x, y) => x.d - y.d);
    if (!close.length) return;
    e.preventDefault();
    if (close.length === 1) { location.href = close[0].a.getAttribute('href'); return; }
    let box = map.nextElementSibling; if (!box?.matches('.map-pick')) { box = document.createElement('p'); box.className = 'map-pick'; box.setAttribute('role', 'status'); map.after(box); }
    box.innerHTML = `<span>누른 곳 가까이</span>${close.slice(0, 10).map(({ a }) => `<a class="chip" href="${esc(a.getAttribute('href'))}">${esc(a.getAttribute('aria-label').split(',')[0])}</a>`).join('')}`;
  }));

  // ── 식권으로 하는 일 ──
  document.addEventListener('click', async (e) => {
    const on = (sel) => e.target.closest(sel);
    if (on('[data-tr]')) return translate(on('[data-tr]'));
    if (on('[data-near]')) return near();
    const tray = on('.tray');
    const show = on('[data-show]');
    if (show) {
      const holder = show.closest('[data-t]');
      const d = holder ? dataOf(holder) : tray ? dataOf(current(tray)) : null;
      if (d) return openShow(d, { line: d.ask }); // 예약해야 들어간다는 집은 예약 없이 괜찮은지부터 묻는다
      return openShow(null, { scene: 'avoid', sample: true });
    }
    if (!tray) return;
    const d = dataOf(current(tray));
    if (on('[data-keep]')) {
      const s = read();
      if (s.kept[d.id]) delete s.kept[d.id]; else s.kept[d.id] = { ...d, at: Date.now(), gr: $('.tk-foot a[href*="genrank.com/"]', current(tray))?.href };
      if (!write(s)) return;
      dress(tray); countKept();
      if (s.kept[d.id] && navigator.serviceWorker?.controller) navigator.serviceWorker.controller.postMessage({ type: 'keep', url: `${base}${d.url.split('#')[0]}` });
      toast(s.kept[d.id] ? '내 식권에 담았어요. 인터넷이 끊겨도 열려요.' : '내 식권에서 뺐어요.');
    } else if (on('[data-send]')) {
      send(d.read || d.name, full(d), linkOf(d));
    }
  });
  const linkOf = (d) => `${location.origin}${base}${d.url || `/shop/${d.id}/`}`, full = (d) => `${d.read ? `${d.read} (${d.name})` : d.name}, ${d.rko} ${d.kind}`; // 받는 사람이 간판과 맞춰 볼 수 있게 일본어 이름을 함께 보낸다
  async function send(title, text, url) {
    try {
      if (navigator.share) await navigator.share({ title, text, ...(url && { url }) });
      else { await navigator.clipboard.writeText([text, url].filter(Boolean).join('\n')); toast('복사했어요. 일행에게 붙여 보내세요.'); }
    } catch (err) { if (err.name !== 'AbortError') toast('보내지 못했어요. 주소창의 주소를 복사해 주세요.'); }
  }
  /** 답에서 따온 일본어를 우리말로. 크롬에 든 번역기가 있으면 그 자리에서, 없으면 파파고를 연다 */
  async function translate(btn) {
    const fig = btn.closest('.tk-say'), text = $('blockquote', fig).textContent;
    const papago = `https://papago.naver.com/?sl=ja&tl=ko&st=${encodeURIComponent(text)}`;
    if (!('Translator' in self)) { window.open(papago, '_blank', 'noopener'); return; }
    const opt = { sourceLanguage: 'ja', targetLanguage: 'ko' };
    try {
      btn.disabled = true; btn.textContent = '옮기는 중이에요';
      if (await self.Translator.availability(opt) === 'unavailable') throw new Error('none');
      const tr = await self.Translator.create(opt);
      const p = document.createElement('p'); p.className = 'tk-ko'; p.textContent = await tr.translate(text);
      $('blockquote', fig).after(p); btn.replaceWith('(브라우저가 옮긴 말)');
    } catch { btn.outerHTML = `<a href="${papago}" target="_blank" rel="noopener">파파고에서 보기</a>`; }
  }

  // ── 점원에게 보여주기 ──
  let dlg, cur, scene, lineId, menu = 0, sample = null, auto = true, felt = false, lock = null;
  const people = () => read().people || 2;
  const cannot = () => read().avoid || [], shown = () => (cannot().length ? cannot() : sample || []); // 고른 것이 없으면 첫 화면에서는 새우를 보기로 띄운다
  function build() {
    dlg = document.createElement('dialog');
    dlg.className = 'show'; dlg.setAttribute('aria-label', '점원에게 보여주는 말');
    dlg.innerHTML = `<div class="show-bar"><button class="btn" type="button" data-x>닫기</button><button class="btn" type="button" data-flip aria-pressed="false">점원 쪽으로 돌리기</button><button class="btn" type="button" data-say>소리로 말하기</button></div>
<div class="show-face"><p class="show-ja" lang="ja"></p><p class="show-shop" lang="ja" hidden></p></div>
<div class="show-pick"><div class="show-me"><p class="show-ko"></p><p class="show-say"></p></div><div class="show-opts" data-opts></div><div class="show-row" data-lines></div><div class="show-scenes" data-scenes></div><p class="show-hint" data-hint></p></div>`;
    document.body.append(dlg);
    dlg.addEventListener('click', (e) => {
      const on = (sel) => e.target.closest(sel);
      if (on('[data-x]')) return dlg.close();
      if (on('[data-flip]')) { auto = false; return flip(!dlg.classList.contains('is-flip')); }
      if (on('[data-say]')) return speak();
      if (on('[data-scene]')) { scene = on('[data-scene]').dataset.scene; lineId = null; return paint(); }
      if (on('[data-line]')) { lineId = on('[data-line]').dataset.line; return paint(); }
      if (on('[data-m]')) { menu = Number(on('[data-m]').dataset.m); return paint(); }
      if (on('[data-n]')) { const s = read(); s.people = Math.min(12, Math.max(1, people() + Number(on('[data-n]').dataset.n))); write(s); return paint(); }
      if (on('[data-a]')) { const k = on('[data-a]').dataset.a, s = read(), l = cannot(); s.avoid = l.includes(k) ? l.filter((x) => x !== k) : [...l, k]; sample = null; write(s); return paint(); }
      if (on('[data-al]')) { const s = read(); s.allergy = !s.allergy; write(s); return paint(); } // 못 먹는 음식과 알레르기는 다음 가게에서도 그대로다
    });
    // 휴대폰의 뒤로 가기는 이 화면만 닫는다. 열 때 기록을 하나 쌓고, 닫을 때 치운다
    addEventListener('popstate', () => { if (dlg.open) dlg.close(); });
    addEventListener('resize', () => { if (dlg.open) fit(); });
    dlg.addEventListener('close', () => { if (history.state?.show) history.back(); removeEventListener('deviceorientation', tilt); lock?.release().catch(() => {}); lock = null; window.speechSynthesis?.cancel(); });
  }
  const flip = (on) => { dlg.classList.toggle('is-flip', on); const b = $('[data-flip]', dlg); b.setAttribute('aria-pressed', String(on)); b.textContent = on ? '내 쪽으로 돌리기' : '점원 쪽으로 돌리기'; };
  // 휴대폰을 세워 들면 beta 가 60도쯤, 앞으로 기울이면 20도 아래. 그 사이에서는 바꾸지 않아 글이 떨지 않는다.
  function tilt(e) { if (e.beta == null) return; felt = true; if (!auto) return; if (e.beta < 20) flip(true); else if (e.beta > 42) flip(false); }
  const linesOf = (sc) => sc.list.filter((l) => l.needs !== 'menu' || cur.menu.length);
  function phrase() {
    const scenes = WORDS.scenes[cur.leaf], sc = scenes.find((x) => x.scene === scene) || scenes[0], lines = linesOf(sc), pick = lines.find((x) => x.id === lineId) || lines[0], sick = pick.allergy && read().allergy, l = sick ? { ...pick, ...pick.allergy } : pick;
    const n = people(), foods = shown().map((k) => WORDS.avoid.find((x) => x[0] === k)).filter(Boolean).map((x) => (sick && x[3]) || x);
    if (l.needs === 'avoid' && !foods.length) return { sc, lines, l, ja: '食べられない|ものが|あります。', ko: '아래에서 못 먹는 음식을 골라 주세요.', say: '타베라레나이 모노가 아리마스.' };
    const ko = foods.map((x) => x[0]).join(', ');
    const m = cur.menu[menu] || { ja: '', ko: '' };
    const fill = (s, ko1) => s.replace('{n}', n).replace('{N}', WORDS.people[n]).replace('{menu}', (ko1 && m.ko) || m.ja).replace('{y}', ko).replace('{s}', foods.map((x) => x[2]).join(', '));
    return { sc, lines, l, ja: fill(l.ja).replace('{x}', foods.map((x) => x[1]).join('、|')), ko: fill(l.ko, true).replace('{x}', ko ? `${ko}${josa(ko, '을', '를')}` : ''), say: fill(l.say) };
  }
  const TILT = '휴대폰을 앞으로 기울이면 글자가 점원 쪽으로 돌아서요.', NOTILT = '이 기기는 기울기를 알 수 없어요. ‘점원 쪽으로 돌리기’를 눌러 주세요.';
  let tiltHint = TILT;
  function paint() {
    const p = phrase(); scene = p.sc.scene; lineId = p.l.id;
    $('.show-ja', dlg).innerHTML = esc(p.ja).replaceAll('|', '<wbr>'); $('.show-ko', dlg).textContent = p.ko; $('.show-say', dlg).textContent = p.say ? `읽는 소리 ${p.say}` : ''; $('.show-say', dlg).hidden = !p.say;
    $('[data-hint]', dlg).textContent = p.l.needs !== 'avoid' ? tiltHint : !cannot().length && sample ? '새우는 보기예요. 못 먹는 음식을 골라 두면 다음 가게에서도 그대로 나와요.' : '알레르기가 심하면 이 문장만 믿지 말고, 가게에 꼭 한 번 더 확인하세요.';
    const shop = $('.show-shop', dlg); shop.hidden = !(p.l.shop && cur.name); shop.textContent = cur.name;
    const chip = (attr, val, label, on, ja) => `<button class="chip" type="button" data-${attr}="${esc(val)}" aria-pressed="${on}"${ja ? ' lang="ja"' : ''}>${esc(label)}</button>`;
    $('[data-opts]', dlg).innerHTML = p.l.needs === 'n' ? `<span class="show-n"><button type="button" data-n="-1" aria-label="한 명 줄이기">−</button><output>${people()}명</output><button type="button" data-n="1" aria-label="한 명 늘리기">+</button></span>`
      : p.l.needs === 'menu' ? cur.menu.map((m, i) => chip('m', i, m.ko || m.ja, i === menu, !m.ko)).join('')
      : p.l.needs === 'avoid' ? `${WORDS.avoid.map((x) => chip('a', x[0], x[0], cannot().includes(x[0]))).join('')}<button class="show-al" type="button" role="checkbox" data-al aria-checked="${!!read().allergy}">알레르기예요</button>` : '';
    $('[data-lines]', dlg).innerHTML = p.lines.length > 1 ? p.lines.map((x) => chip('line', x.id, x.tab, x.id === p.l.id)).join('') : '';
    $('[data-scenes]', dlg).innerHTML = WORDS.scenes[cur.leaf].map((s) => `<button type="button" data-scene="${s.scene}" aria-pressed="${s.scene === scene}">${esc(s.ko)}</button>`).join('');
    $('[data-scenes] [aria-pressed="true"]', dlg).scrollIntoView({ block: 'nearest', inline: 'nearest' });
    fit();
  }
  /** 글자를 화면에 꽉 차게. 마디(ja 의 | 사이)가 줄 가운데서 끊기지 않고 모든 줄이 자리에 들어가는 가장 큰 크기를 찾는다 */
  function fit() {
    const el = $('.show-ja', dlg), face = $('.show-face', dlg); if (!face.clientHeight) return;
    const ok = (px) => { el.style.fontSize = `${px}px`; return el.scrollWidth <= el.clientWidth && face.scrollHeight <= face.clientHeight; };
    let lo = 26, hi = wide() ? 140 : 92;
    el.style.overflowWrap = 'normal';
    if (!ok(lo)) { el.style.overflowWrap = 'anywhere'; hi = 40; } // 이름이 아주 긴 메뉴는 이름 안에서도 줄을 바꾼다
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (ok(mid)) lo = mid; else hi = mid; }
    ok(lo);
  }
  function speak() {
    const synth = window.speechSynthesis;
    if (!synth || demo === 'novoice') return toast('이 기기는 소리로 말하지 못해요. 글자를 보여 주세요.');
    const voices = synth.getVoices(), voice = voices.find((v) => v.lang === 'ja-JP') || voices.find((v) => /^ja/i.test(v.lang));
    if (voices.length && !voice) return toast('이 기기에 일본어 목소리가 없어요. 글자를 보여 주세요.');
    const p = phrase(), u = new SpeechSynthesisUtterance(p.ja.replaceAll('|', '') + (p.l.shop ? ` ${cur.name}` : ''));
    u.lang = 'ja-JP'; if (voice) u.voice = voice; u.rate = 0.88;
    const btn = $('[data-say]', dlg), quiet = () => { btn.setAttribute('aria-pressed', 'false'); btn.textContent = '소리로 말하기'; };
    if (btn.getAttribute('aria-pressed') === 'true') { synth.cancel(); return quiet(); } // 말하는 중에 다시 누르면 멈춘다
    u.onstart = () => { btn.setAttribute('aria-pressed', 'true'); btn.textContent = '말하는 중'; }; u.onend = quiet;
    u.onerror = (ev) => { quiet(); if (!/interrupted|canceled/.test(ev.error)) toast('소리를 내지 못했어요. 글자를 보여 주세요.'); };
    synth.cancel(); synth.speak(u);
  }
  async function openShow(d, opt = {}) {
    if (!dlg) build();
    cur = d || { leaf: 'places-dining', name: '', menu: [] };
    scene = opt.scene || 'door'; lineId = opt.line || null; menu = 0; auto = true;
    sample = opt.sample && !(read().avoid || []).length ? ['새우'] : null;
    tiltHint = TILT; flip(false); paint();
    const noTilt = () => { tiltHint = NOTILT; paint(); };
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    if (!history.state?.show) history.pushState({ show: 1 }, '');
    fit();
    try {
      const DO = window.DeviceOrientationEvent; if (!DO) throw new Error('none');
      if (typeof DO.requestPermission === 'function' && await DO.requestPermission() !== 'granted') throw new Error('denied');
      felt = false; addEventListener('deviceorientation', tilt);
      setTimeout(() => { if (!felt && dlg.open) noTilt(); }, 1500);
    } catch { noTilt(); }
    try { lock = await navigator.wakeLock?.request('screen'); } catch { /* 화면이 꺼지는 것을 막지 못해도 쓰는 데는 지장이 없다 */ }
  }

  // ── 내 주변 ──
  async function near() {
    const box = $('[data-near-state]');
    const say = (kind, msg) => { box.hidden = false; box.dataset.kind = kind; box.innerHTML = msg; box.scrollIntoView({ block: 'nearest' }); };
    const pick = `<a href="${base}/regions/">동네 목록</a>에서 골라 주세요.`;
    if (!navigator.geolocation || demo === 'nogeo') return say('bad', `이 기기에서는 위치를 알 수 없어요. ${pick}`);
    say('wait', '지금 있는 곳을 찾고 있어요.');
    let pos;
    try { pos = await new Promise((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, { timeout: 12000, maximumAge: 300000 })); }
    catch (e) { return say('bad', e.code === 1 ? `위치 권한이 꺼져 있어요. 브라우저 설정에서 켜거나 ${pick}` : `위치를 찾지 못했어요. 창가에서 다시 누르거나 ${pick}`); }
    let list;
    try { list = await load('/data/regions.json', box, '동네 목록을'); } catch { $('[data-retry]', box)?.addEventListener('click', near); return; }
    const km = kmFrom({ lat: pos.coords.latitude, lon: pos.coords.longitude });
    const best = list.filter((r) => r.lat != null).map((r) => ({ ...r, km: km(r) })).sort((a, b) => a.km - b.km).slice(0, 3);
    if (!best.length || demo === 'empty') return say('bad', `가까운 동네를 찾지 못했어요. ${pick}`);
    if (best[0].km > 60) return say('bad', `가장 가까운 자판기는 ${esc(best[0].ko)}인데 ${num(Math.round(best[0].km))}km 떨어져 있어요. 여행 전이라면 ${pick}`);
    say('ok', `가까운 자판기는 ${best.map((r) => `<a href="${base}/r/${r.s}/">${esc(r.ko)}</a> ${kmText(r.km)}`).join(', ')}이에요.`);
  }

  // ── 일본 공휴일과 연말연시 ──
  async function dayNotice() {
    const box = $('[data-day-notice]'); if (!box || !machine) return;
    let cal; try { cal = await (await fetch(`${base}/data/calendar.json`)).json(); } catch { return; }
    const iso = (d) => d.toISOString().slice(0, 10), now = Date.now() + 9 * 3600e3;
    const today = iso(new Date(now)), tomorrow = iso(new Date(now + 864e5)), md = today.slice(5);
    const name = (d) => (cal.days[d] ? cal.ko[cal.days[d]] || cal.days[d] : '');
    const soon = md >= '12-15' && md < cal.yearend.from;
    const msg = demo === 'day' || md >= cal.yearend.from || md <= cal.yearend.to ? '지금 일본은 연말연시(12월 29일~1월 3일)라 쉬는 가게가 많아요. 가기 전에 지도에서 확인하세요.'
      : soon ? '12월 29일~1월 3일은 일본 연말연시라 쉬는 가게가 많아요. 그때 가신다면 지도에서 먼저 확인하세요.'
      : name(today) ? `오늘은 일본 공휴일(${name(today)})이에요. 붐비거나 쉬는 가게가 있으니 지도에서 확인하세요.`
      : name(tomorrow) ? `내일은 일본 공휴일(${name(tomorrow)})이에요. 예약이 일찍 찰 수 있어요.` : '';
    if (msg) { box.textContent = msg; box.hidden = false; }
  }

  // ── 찾기 한 칸: 동네, 음식, 가게 이름을 함께 찾는다 ──
  // 글자를 다듬는 법과 조각 번호는 src/lib/find.mjs 와 같다
  const tidy = (x) => WORDS.same.reduce((t, [a, b]) => t.replaceAll(a, b), String(x).normalize('NFKC').toLowerCase().replace(/[\s・･·.,'’&\-‐−–—~〜()（）「」『』]/g, ''));
  const partOf = (two) => { let h = 7; for (const c of two) h = (h * 31 + c.codePointAt(0)) % 65521; return h % WORDS.parts; };
  const form = $('[data-find-form]');
  if (form) {
    const box = $('.find', form), hits = $('[data-hits]'), rest = $$('[data-all], [data-tip]'), parts = new Map();
    const places = $$('[data-find]').map((a) => ({ ko: a.textContent, href: a.getAttribute('href'), i: Number(a.dataset.i), slug: a.getAttribute('href').split('/').at(-2), hay: a.dataset.find.split('|').map(tidy) }));
    let towns = null, where = null, timer, turn = 0;
    const done = (ko) => ko && !/[\u3400-\u9fff々]/.test(ko); // 한자가 남은 읽기는 찾는 데만 쓰고 보이지는 않는다
    const group = (title, inner) => (inner ? `<h2>${title}</h2>${inner}` : '');
    const chips = (list) => (list.length ? `<p class="hit-chips">${list.map((x) => `<a class="chip" href="${esc(x.href)}">${esc(x.ko)}</a>`).join('')}</p>` : '');
    /** 친 말에 맞는 음식 버튼과 음식 이름. 제 이름이 딱 맞는 것, 다른 이름이 맞는 것, 그 말로 시작하는 것, 그 말이 들어 있는 것 순이고 같으면 많이 나온 것 먼저 */
    function foods(q) {
      const fit = (w, i) => { const t = tidy(w); return !t ? 9 : t === q ? (i ? 1 : 0) : q.length < 2 ? 9 : t.startsWith(q) ? 2 : t.length > 1 && q.startsWith(t) && t.length / q.length > 0.5 ? 3 : t.includes(q) ? 4 : 9; };
      return Object.entries(WORDS.panel).filter(([, p]) => p[5]).map(([id, p]) => [id, p, Math.min(...`${p[5]} ${id}`.split(' ').map(fit))]).filter((x) => x[2] < 9).sort((a, b) => a[2] - b[2] || b[1][6] - a[1][6]);
    }
    const PLAIN = /^(맛집|가게|추천|음식|음식점|전문점|밥집|식당)$/, KIND = [[PLAIN, 'places-dining', '식당', '집'], [/^(카페|찻집|커피숍)$/, 'places-cafes', '카페', '집'], [/^(목욕|목욕탕|온천|사우나)$/, 'places-bathhouses', '사우나·목욕탕', '곳']];
    /** 그 동네 자판기의 그 버튼으로. 버튼이 없는 잔 음식 이름이면 음식 쪽의 그 동네 자리로 */
    const dishHref = (slug, id, sub) => (sub ? `${base}/r/${slug}/${sub === 1 ? '' : `${sub}/`}#${id}` : `${base}/d/${id}/#${slug}`);
    /** 동네와 음식을 함께 찾는다. 어느 동네의 답에 그 음식이 몇 집 나왔는지는 where.json 에 있다 */
    async function together(words) {
      const near1 = (p, w) => (p.hay[0] === w || p.hay[1] === w ? 0 : p.hay.includes(w) ? 1 : p.hay.some((h) => h.startsWith(w)) ? 2 : 9);
      const town = (ws) => places.map((p) => ({ p, k: Math.min(near1(p, ws.join('')), ws.every((w) => near1(p, w) < 9) ? Math.min(...ws.map((w) => near1(p, w))) : 9) })).filter((x) => x.k < 9).sort((a, b) => a.k - b.k);
      for (let cut = 1; cut < words.length; cut++) for (const [a, b] of [[words.slice(0, cut), words.slice(cut)], [words.slice(cut), words.slice(0, cut)]]) {
        const ts = town(a); if (!ts.length) continue;
        const more = b.filter((w) => !PLAIN.test(w)), kind = b.length === 1 || !more.length ? KIND.find(([re]) => re.test(b.at(-1))) : null, all = foods((more.length ? more : b).join('')), fs = all.filter((x) => x[2] === (all[0][2] || 0)).slice(0, 4);
        if (!kind && !(fs.length && fs[0][2] < 4)) continue;
        try { where ||= await load('/data/where.json', null, ''); } catch { return ''; }
        const whole = kind ? where[`@${kind[1]}`].flatMap(([i, n, sub]) => { const t = ts.find((x) => x.p.i === i); return t ? [{ ko: `${t.p.ko} ${kind[2]} ${n}${kind[3]}`, k: t.k, n, href: `${base}/r/${t.p.slug}/${sub === 1 ? '' : `${sub}/`}` }] : []; }).sort((x, y) => x.k - y.k || y.n - x.n).slice(0, 8) : [];
        const found = ts.flatMap((t) => fs.map(([id, p]) => { const hit = (where[id] || []).find((x) => x[0] === t.p.i); return hit && { ko: `${t.p.ko} ${p[1]} ${hit[1]}${p[3]}`, n: hit[1], k: t.k, href: dishHref(t.p.slug, id, hit[2]) }; })).filter(Boolean).sort((x, y) => x.k - y.k || y.n - x.n).slice(0, 12);
        if (whole.length) return group('자판기', chips(whole)) + (found.length ? group('동네와 음식', chips(found)) : '');
        const near = chips(ts.slice(0, 6).map((t) => t.p)) + chips(fs.map(([id, p]) => ({ ko: `${p[1]} ${num(p[6])}${p[3]}`, href: `${base}/d/${id}/` })));
        if (found.length) return group('동네와 음식', chips(found)) + group('따로 보기', near);
        // 그 동네에 없으면 그 음식이 나온 가까운 동네부터
        const t0 = ts[0].p, f0 = fs[0][1][1]; try { towns ||= await load('/data/regions.json', null, ''); } catch { towns = null; }
        const far = towns?.[t0.i]?.lat != null ? kmFrom(towns[t0.i]) : () => 1e9;
        const close = fs.flatMap(([id, p]) => (where[id] || []).map(([i, n, sub]) => ({ id, p, n, sub, km: far(towns?.[i]), at: places.find((x) => x.i === i) }))).filter((x) => x.at && x.km <= 60).sort((x, y) => x.km - y.km).slice(0, 4);
        return `<p data-stay>${esc(t0.ko)}${josa(t0.ko, '을', '를')} 물은 답에는 ${esc(f0)}${josa(f0, '이', '가')} 나온 집이 없어요.${close.length ? ' 가까운 동네에는 있어요.' : ' 다른 동네에서 찾아보세요.'}</p>${chips(close.map((x) => ({ ko: `${x.at.ko} ${x.p[1]} ${x.n}${x.p[3]}, ${kmText(x.km)}`, href: dishHref(x.at.slug, x.id, x.sub) })))}${group('따로 보기', near)}`;
      }
      return '';
    }
    // '하카타역', '난바 근처'처럼 덧붙인 말은 떼고 찾는다. '교토역'처럼 역 이름 그대로인 동네가 있으면 떼지 않는다
    const AROUND = /(근처|주변|부근|일대|가까운곳|쪽|에서|에)$/, STATION = /(역|駅)$/, named = (w) => places.some((p) => p.hay.includes(w)) || !!spotOf(w);
    /** 코베와 고베, 텐진과 덴진처럼 첫소리의 세기만 다르게 적은 이름을 한쪽으로 모은다 */
    const soft = (x) => [...x].map((c) => { const n = c.charCodeAt(0) - 0xac00; if (n < 0 || n >= 11172) return c; const i = Math.floor(n / 588); return String.fromCharCode(0xac00 + ({ 1: 0, 15: 0, 4: 3, 16: 3, 8: 7, 17: 7, 10: 9, 13: 12, 14: 12 }[i] ?? i) * 588 + (n % 588)); }).join('');
    const same = new Map([...WORDS.spots.flatMap((s) => s[1].map((n) => [soft(tidy(n)), tidy(n)])), ...places.map((p) => [soft(p.hay[0]), p.hay[0]])]);
    function plain(w) {
      const tries = [w, w.replace(AROUND, ''), w.replace(STATION, ''), w.replace(AROUND, '').replace(STATION, '')].filter((x) => x.length > 1);
      return tries.find(named) ?? (foods(w).some((x) => x[2] < 2) ? w : tries.map((x) => same.get(soft(x))).find(Boolean)) ?? w.replace(/(근처|주변|부근)$/, '');
    }
    /** GenRank.com이 따로 묻지 않는 이름난 곳. '벳푸온천'처럼 덧붙인 말은 rest 에 남긴다 */
    function spotOf(q) {
      const hit = WORDS.spots.flatMap((s) => s[1].map((n) => [s, tidy(n), n])).filter(([, n]) => q.startsWith(n)).sort((a, b) => b[1].length - a[1].length)[0]; if (!hit) return null;
      const rest = q.slice(hit[1].length); return !rest || KIND.some(([re]) => re.test(rest)) || foods(rest).some((x) => x[2] < 2) ? { ko: /[가-힣]/.test(hit[2]) && hit[1].slice(0, 2) !== tidy(hit[0][0]).slice(0, 2) ? `${hit[2]}(${hit[0][0]})` : hit[0][0], near: hit[0][2].map(([i, km]) => ({ p: places.find((x) => x.i === i), km })).filter((x) => x.p), rest } : null;
    }
    /** 그곳에서 가장 가까운 동네의 자판기들 */
    async function nearby({ ko, near, rest }) {
      try { where ||= await load('/data/where.json', null, ''); } catch { where = null; }
      const only = KIND.find(([re]) => re.test(rest)), [a, b] = near, km = (x) => `직선으로 ${x.km}km`;
      const say = a.km < 0.6 ? `<p data-stay>${esc(ko)}${josa(ko, '은', '는')} ${esc(a.p.ko)} 자판기에서 보세요.</p>` : `<p data-stay>${esc(ko)}${josa(ko, '은', '는')} GenRank.com이 따로 묻지 않는 곳이에요. ${a.km > 30 ? `가장 가까운 ${esc(a.p.ko)}도 ${km(a)} 떨어져 있어요.` : `${esc(a.p.ko)}${josa(a.p.ko, '이', '가')} 가장 가까워요(${km(a)}).`}</p>`;
      if (rest && !only) { const both = await together([tidy(a.p.ko), rest]); if (both) return say + both; }
      const list = near.flatMap(({ p }) => KIND.filter((k) => !only || k === only).flatMap((k) => { const n = where?.[`@${k[1]}`]?.find((x) => x[0] === p.i); return n ? [{ ko: `${p.ko} ${k[2]} ${n[1]}${k[3]}`, href: `${base}/r/${p.slug}/${n[2] === 1 ? '' : `${n[2]}/`}` }] : []; }));
      return say + (list.length ? group('가까운 자판기', chips(list)) : chips(near.map((x) => x.p)));
    }
    async function shops(q, state) {
      const two = [...q].slice(0, 2).join(''), n = partOf(two);
      if (!parts.has(n)) parts.set(n, await load(`/data/find/${n}.json`, state, '가게 이름을'));
      towns ||= await load('/data/regions.json', null, '');
      return parts.get(n).filter((x) => tidy(x[1]).includes(q) || (x[5] && tidy(x[5]).includes(q)));
    }
    async function find(raw = box.value.trim()) {
      const q = tidy(raw), mine = ++turn;
      hits.hidden = !q; rest.forEach((x) => { x.hidden = !!q; }); if (!q) { hits.innerHTML = ''; return; }
      const words = raw.split(/\s+/).map(tidy).filter(Boolean), kept = named(q) ? words : words.map(plain).filter((w) => w && !/^(근처|주변|부근|일대|쪽|앞|옆|안|가까운|가까운곳|에서)$/.test(w));
      if (kept.length && kept.join(' ') !== words.join(' ')) return find(kept.join(' '));
      const spot = places.some((p) => p.hay.includes(q)) ? null : spotOf(q), near = spot ? await nearby(spot) : ''; if (mine !== turn) return;
      if (!spot && words.length === 1 && !foods(q).some((x) => x[2] === 0)) { // '교토카페', '오사카규카츠'처럼 동네와 음식을 붙여 친 말
        const p = places.filter((x) => q.startsWith(x.hay[0]) && q.length > x.hay[0].length).sort((a, b) => b.hay[0].length - a.hay[0].length)[0], more = p && q.slice(p.hay[0].length); // '도쿄역라멘'은 도쿄가 아니라 도쿄역
        if (p && (KIND.some(([re]) => re.test(more)) || foods(more).some((x) => x[2] < 2))) return find(`${p.ko} ${more}`);
      }
      // 동네: 이름이 딱 맞는 것, 그 말로 시작하는 것, 현 이름까지 들어 있는 것 순. "오사카 난바"처럼 띄어 친 말은 모두 들어 있어야 한다
      const rank = (p) => (p.hay.includes(q) ? 0 : p.hay.some((h) => h.startsWith(q)) ? 1 : 2);
      const known = q.length > 1 ? WORDS.known.find(([ko, ja]) => tidy(ko).includes(q) || tidy(ja).includes(q)) : null, never = known && known[2] === 0 && known.slice(0, 2).some((x) => tidy(x) === q);
      const at = spot ? [] : places.filter((p) => p.hay.join(' ').includes(q) || words.every((w) => p.hay.some((h) => h.includes(w)))).sort((a, b) => rank(a) - rank(b)).slice(0, 24);
      const dishes = (spot ? [] : foods(q).filter((x) => !never || x[2] < 2)).slice(0, 10).map(([id, p]) => ({ ko: `${p[1]} ${num(p[6])}${p[3]}`, href: `${base}/d/${id}/` }));
      if (!spot && words.length > 1 && !at.length) { // "후쿠오카 모츠나베"처럼 동네와 음식을 함께 친 말
        const both = await together(words); if (mine !== turn) return;
        if (both) { const own = foods(q).filter((x) => x[2] === 0).map(([id, p]) => ({ ko: `${p[1]} ${num(p[6])}${p[3]}`, href: `${base}/d/${id}/` })); hits.innerHTML = group('음식', chips(own)) + both; return; } // '하카타 라멘'은 그 자체로 음식 이름이기도 하다
      }
      const kind = KIND.find(([re]) => re.test(q)); let most = ''; // '맛집', '카페'만 친 말에는 그 집이 많이 나온 동네부터
      if (kind) { try { where ||= await load('/data/where.json', null, ''); } catch { where = null; } if (mine !== turn) return; if (where) most = group(`${kind[2]}${josa(kind[2], '이', '가')} 많이 나온 동네`, chips(where[`@${kind[1]}`].map(([i, n, sub]) => { const p = places.find((x) => x.i === i); return { ko: `${p.ko} ${n}${kind[3]}`, n, href: `${base}/r/${p.slug}/${sub === 1 ? '' : `${sub}/`}` }; }).sort((a, b) => b.n - a.n).slice(0, 10))); }
      const top = near + most + group('동네', chips(at)) + group('음식', chips(dishes)) + (known ? `<p class="${never ? '' : 'fine'}"${never ? ' data-stay' : ''}>${esc(known[0])}${josa(known[0], '은', '는')} 일본어로 물은 식당 답 ${num(WORDS.dining)}편 ${known[2] ? `중 ${known[2]}편에 나와요` : '어디에도 나오지 않았어요'}. <a href="${base}/facts/#known">다른 이름도 보기</a></p>` : '');
      hits.innerHTML = `${top}<p class="notice" data-shop-state hidden></p><div data-shops></div>`;
      if ([...q].length < 2) { if (!top) $('[data-shops]', hits).innerHTML = '<p>두 글자부터 가게 이름도 찾아요.</p>'; return; }
      let found; const state = $('[data-shop-state]', hits);
      try { found = demo === 'empty' ? [] : await shops(q, state); } catch { if (mine === turn) $('[data-retry]', state)?.addEventListener('click', () => find()); return; }
      if (mine !== turn) return; // 그사이 글자를 더 쳤다
      if (!found.length && !at.length && !dishes.length && !most && !near) { // '우동 맛집'처럼 덧붙인 말은 떼고 한 번 더 찾는다
        const bare = raw.replace(/\s*(맛집|추천|가게|전문점|밥집)$/, ''); if (bare && bare !== raw) return find(bare);
      }
      const shown = found.sort((a, b) => b[4] - a[4]).slice(0, 40);
      $('[data-shops]', hits).innerHTML = shown.length ? group(`가게 ${found.length > 40 ? '40곳만 먼저' : `${found.length}곳`}`, `<ul class="rows">${shown.map(([id, name, i, tag, own, ko]) => { const [sub, kind] = WORDS.panel[tag], t = towns[i]; return `<li><a href="${base}${own ? `/shop/${id}/` : `/r/${t.s}/${sub}#${tag}/${id}`}"><b>${done(ko) ? esc(ko) : `<span lang="ja">${esc(name)}</span>`}</b>${done(ko) ? ` <span lang="ja">${esc(name)}</span>` : ''}<span>${esc(t.ko)}, ${esc(kind)}</span></a></li>`; }).join('')}</ul>`) + WORDS.src
        : at.length || dishes.length || most || near || known ? '' : `<p>‘${esc(box.value.trim())}’에 맞는 동네, 음식, 가게가 없어요. 한국에서 유명한 집도 일본어 답에는 안 나올 때가 많아요. 일본어 이름으로도 찾아보세요.</p>`;
    }
    box.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => find(), 180); });
    form.addEventListener('submit', async (e) => { e.preventDefault(); clearTimeout(timer); await find(); if ($('[data-stay]', hits)) return box.blur(); const first = $('.hit-chips a, .rows a', hits); if (first && box.value.trim()) location.href = first.href; else box.focus(); });
    const asked = new URLSearchParams(location.search).get('q'); if (asked) { box.value = asked; find(); }
  }

  // ── 내 식권 ──
  const book = $('[data-book]');
  if (book) {
    const stubs = $('[data-stubs]'), day = (ts) => { const d = new Date(ts); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };
    let cal = null, index = null;
    const noteFor = (iso) => {
      if (!iso) return '';
      const md = iso.slice(5);
      return !cal ? '' : cal.days[iso] ? `일본 공휴일(${cal.ko[cal.days[iso]] || cal.days[iso]})이라 붐비거나 쉬는 가게가 있어요.` : md >= cal.yearend.from || md <= cal.yearend.to ? '일본 연말연시라 쉬는 가게가 많아요.' : '';
    };
    const dayOf = (iso) => (iso ? `${'일월화수목금토'[new Date(`${iso}T00:00:00Z`).getUTCDay()]}요일` : '');
    const ics = (k) => { const d = k.day.replace(/-/g, ''), next = new Date(Date.parse(`${k.day}T00:00:00Z`) + 864e5).toISOString().slice(0, 10).replace(/-/g, ''); return `data:text/calendar;charset=utf-8,${encodeURIComponent(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//shokken//KO', 'BEGIN:VEVENT', `UID:${k.id}@shokken`, `DTSTAMP:${d}T000000Z`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${next}`, `SUMMARY:${k.read || k.name} (${k.rko} ${k.kind})`, `DESCRIPTION:${location.origin}${base}${k.url || '/'}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'))}`; };
    const title = (k) => (k.read ? `${esc(k.read)}<small lang="ja">${esc(k.name)}</small>` : `<span lang="ja">${esc(k.name)}</span>`);
    function draw() {
      const all = Object.values(read().kept).sort((a, b) => (a.day || '9').localeCompare(b.day || '9') || b.at - a.at), live = all.filter((k) => !k.torn), torn = all.filter((k) => k.torn);
      $('[data-book-empty]').hidden = live.length > 0;
      book.innerHTML = live.map((k) => `<div class="kept" data-t='${esc(JSON.stringify(k))}'><h2><a href="${base}${k.url || `/shop/${k.id}/`}">${title(k)}</a></h2><p>${esc(k.rko)} ${esc(k.kind)}, ${day(k.at)}에 담음${k.gr ? `. <a href="${esc(k.gr)}" rel="noopener">GenRank.com에서 보기</a>` : ''}</p>${k.must ? `<p class="tk-must">${k.must.map((m) => `<span>${esc(m)}</span>`).join(' ')}</p>` : ''}${index && !index.has(k.id) ? '<p>새 자료에는 이 집이 없어요. 담아 둔 식권은 그대로 둘게요.</p>' : ''}<p class="kept-day"><label>갈 날 <input type="date" data-day value="${esc(k.day || '')}"></label> ${dayOf(k.day)}</p>${k.day ? `<p>${noteFor(k.day)} <a class="nb" download="shokken-${k.id}.ics" href="${ics(k)}">달력에 넣기</a></p>` : ''}<div class="kept-acts"><button class="btn btn-red" type="button" data-show>점원에게 보여주기</button><a class="btn" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${k.name} ${k.rja}`)}" rel="noopener">지도</a><button class="btn" type="button" data-torn>다녀왔어요</button><button class="link" type="button" data-pass>보내기</button><button class="link" type="button" data-drop>빼기</button></div></div>`).join('');
      $('[data-pass-all]').hidden = live.length < 2;
      stubs.innerHTML = torn.length ? torn.map((k) => `<div class="kept is-torn" data-t='${esc(JSON.stringify(k))}'><h2>${title(k)}</h2><p>${esc(k.rko)} ${esc(k.kind)}, ${day(k.torn)}에 다녀왔어요. <button class="link" type="button" data-untorn>되돌리기</button></p></div>`).join('') : '<p>아직 없어요.</p>';
      countKept();
    }
    const edit = (el, fn) => { const s = read(), id = dataOf(el.closest('[data-t]')).id; if (s.kept[id]) { fn(s.kept[id], s); write(s); draw(); } };
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-torn]')) { edit(e.target, (k) => { k.torn = Date.now(); }); navigator.vibrate?.([12, 40, 12]); toast('‘다녀온 곳’으로 옮겼어요.'); }
      else if (e.target.closest('[data-untorn]')) edit(e.target, (k) => { delete k.torn; });
      else if (e.target.closest('[data-drop]')) { const gone = dataOf(e.target.closest('[data-t]')); edit(e.target, (k, s) => { delete s.kept[k.id]; }); toast(`${gone.read || gone.name}${josa(gone.read || gone.name, '을', '를')} 뺐어요.`, () => { const s = read(); s.kept[gone.id] = gone; write(s); draw(); }); }
      else if (e.target.closest('[data-pass]')) { const k = dataOf(e.target.closest('[data-t]')); send(k.read || k.name, full(k), linkOf(k)); }
      else if (e.target.closest('[data-pass-all]')) { const live = Object.values(read().kept).filter((k) => !k.torn); send(`일본에서 갈 집 ${live.length}곳`, live.map((k, i) => `${i + 1}. ${full(k)}\n${linkOf(k)}`).join('\n')); }
    });
    document.addEventListener('change', (e) => { if (e.target.matches('[data-day]')) edit(e.target, (k) => { k.day = e.target.value || undefined; }); });
    draw();
    (async () => {
      try { cal = await (await fetch(`${base}/data/calendar.json`)).json(); draw(); } catch { /* 달력이 없어도 식권은 보인다 */ }
      if (!Object.keys(read().kept).length) return;
      const box = $('[data-book-state]');
      const check = async () => { try { const heads = [...new Set(Object.keys(read().kept).map((id) => id[0]))]; index = new Set((await Promise.all(heads.map((h) => load(`/data/ids/${h}.json`, box, '새 자료에 그 집이 있는지')))).flat()); draw(); } catch { $('[data-retry]', box)?.addEventListener('click', check); } };
      check();
    })();
  }

  // ── 환율: 하루에 한 번 새로 받아 원화를 고친다. 받지 못하면 만들 때의 값을 그대로 둔다 ──
  (async () => {
    const wons = $$('.won'); if (!wons.length) return;
    const today = new Date().toISOString().slice(0, 10); let fx = read().fx;
    if (!fx || fx.got !== today) {
      try { const j = await (await fetch('https://api.frankfurter.dev/v1/latest?base=JPY&symbols=KRW', { signal: AbortSignal.timeout(6000) })).json(); if (!(j.rates?.KRW > 3)) return; fx = { rate: j.rates.KRW, date: j.date, got: today }; const s = read(); s.fx = fx; localStorage.setItem(STORE, JSON.stringify(s)); } catch { return; }
    }
    if (fx.date <= document.body.dataset.fxDate) return;
    const won = (yen) => { const v = Math.round((yen * fx.rate) / 100) * 100, man = Math.floor(v / 10000), rest = v % 10000; return v < 10000 ? `${num(v)}원` : rest ? `${num(man)}만 ${num(rest)}원` : `${num(man)}만 원`; };
    wons.forEach((el) => { const { lo, hi } = el.dataset; el.textContent = lo === hi ? `약 ${won(lo)}` : `약 ${won(lo)}~${won(hi)}`; });
    const note = $('[data-fx-note]'); if (note) note.textContent = `${fx.date} 환율(100엔 = ${num(Math.round(fx.rate * 100))}원, 유럽중앙은행)`;
  })();

  countKept();
  addEventListener('offline', () => toast('인터넷이 끊겼어요. 봤던 자판기와 내 식권은 열려요.'));
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register(`${base}/sw.js`).catch(() => {});
})();
