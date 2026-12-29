const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js) — 맥 등은 SW_ROOT로 바꿈
// 437번: 연주모드 버그 찾기(사용자 12-29 '버그를 찾아 수정하고 코드를 리뷰') — 찾은 것마다 다시 나지 않는지
// node test/pwperform19.cjs [총보 접두어=9203ad49] [html=dist/index.html] [묶음=1234]   — 묶음을 나눠 함께 돌리면 빠름, 마이크는 가짜 장치(삐 소리)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [preS = '9203ad49', html = 'dist/index.html', only = '1234'] = process.argv.slice(2), SM = __SWR + '/samples/';
const pick = pre => { const t = '/tmp/pick-' + pre + '-19-' + process.pid + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
async function open(b, perf) {
  const ctx = await b.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true, permissions: ['microphone'] }), p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => { p.errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(o => { window.__pfNoFs = 1; localStorage.setItem('hapju-tips-test', '1'); localStorage.setItem('hapju-perform', JSON.stringify(o)); }, perf);
  await p.goto('file://' + path.resolve(html)); await p.waitForFunction(() => window.__appReady === 'ok'); await p.setInputFiles('#pdfInput', pick(preS));
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(800);
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); }); return p;
}
const enter = async p => { await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.on && window.__pf.PF.V && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 90000 }); await p.waitForTimeout(300); };
const tapReady = p => p.waitForFunction(() => window.__pf.PF.mst === 'tap' && window.__pf.PF.trk, null, { timeout: 120000 });
const S = p => p.evaluate(() => { const P = window.__pf.PF, k = P.pos ? window.__pf.order()[P.pos.i] : null; return { st: P.mst, hp: P.hp, bar: k != null && window.__st.bars[k] ? window.__st.bars[k].number : 0, i: P.pos ? P.pos.i : -1, page: P.view ? P.view.slots[0].page : -1, mk: [...document.querySelectorAll('#pfStage .pf-mk')].filter(e => e.getClientRects().length).length, chip: document.getElementById('pfMicTxt').textContent, toast: document.getElementById('pfToast').textContent }; });
const pageBars = p => p.evaluate(() => { const P = window.__pf.PF, m = {}; window.__st.bars.forEach((b, k) => { const r = P.V.rects[k]; if (r) (m[r.page] = m[r.page] || []).push(b.number); }); return P.pages.map(q => m[q] || []); });
const kOf = (p, n) => p.evaluate(n => window.__st.bars.findIndex(b => b.number === n), n);
const xyOf = (p, n) => p.evaluate(n => { const P = window.__pf.PF, k = window.__st.bars.findIndex(b => b.number === n), r = P.V.rects[k], h = r && [...document.querySelectorAll('#pfStage .pf-pg')].find(d => +d.dataset.page === r.page), vp = r && P.vps.get(r.page); if (!h) return null; const b = h.getBoundingClientRect(); return { x: b.left + (r.x0 + r.x1) / 2 / vp.w * b.width, y: b.top + (r.y0 + (r.y1 - r.y0) * 0.12) / vp.h * b.height }; }, n);
// 처음 기준 소리(__c0)와 칸마다 음 높이가 얼마나 닮았나(1 = 같음. 사람처럼 치기 흔들림이 있어 똑같지는 않음)
const sim = p => p.evaluate(() => { const R = window.__pf.PF.ref.R; if (!window.__c0) window.__c0 = R.c.slice(); const A = window.__c0; let d = 0, n = 0; for (let j = 0; j < Math.min(R.n, A.length / 12); j++) { let x = 0, a = 0, b = 0; for (let k = 0; k < 12; k++) { x += A[j * 12 + k] * R.c[j * 12 + k]; a += A[j * 12 + k] ** 2; b += R.c[j * 12 + k] ** 2; } if (a > 0.5) { n++; d += x; } } return d / n; });
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  let p, s, PB, xy;
  if (only.includes('1')) {
  p = await open(b, { v: 2, src: 'mic' }); console.log('── ① 기준 소리');
  // 준비하는 동안 악보만 보기로 바꾸면 상태 글이 '준비 중'으로 남지 않음
  await enter(p); await p.waitForFunction(() => window.__pf.PF.mst === 'prep', null, { timeout: 60000 }).catch(() => {});
  await p.evaluate(() => { window.__pf.setOpen(true); document.querySelector('#pfSrc button[data-src="hand"]').click(); window.__pf.setOpen(false); });
  await p.waitForFunction(() => !window.__pf.PF.refBusy, null, { timeout: 120000 }); await p.waitForTimeout(300); s = await S(p);
  ok(/악보만 보기/.test(s.chip), `준비 중에 악보만 보기로 바꾸면 상태 '${s.chip}'`);
  // 악보만 보기에서 길게 눌러도 마커·'따라갑니다'가 나오지 않음
  PB = await pageBars(p); xy = await xyOf(p, PB[0][1]); await p.evaluate(() => { document.getElementById('pfToast').textContent = ''; });
  await p.mouse.move(xy.x, xy.y); await p.mouse.down(); await p.waitForTimeout(800); await p.mouse.up(); await p.waitForTimeout(200); s = await S(p);
  ok(s.i < 0 && !s.mk && !/따라갑니다/.test(s.toast), `악보만 보기: 길게 눌러도 마커 없음(자리 ${s.i}, 마커 ${s.mk}, '${s.toast}')`);
  await p.evaluate(() => { window.__pf.setOpen(true); document.querySelector('#pfSrc button[data-src="mic"]').click(); window.__pf.setOpen(false); }); await tapReady(p); await sim(p);
  await p.evaluate(() => window.__pf.exit(true)); await p.waitForTimeout(300);
  // 솔로·음소거를 켠 채 들어와도 합주 기준 소리는 켠 악기 모두
  await p.evaluate(() => { const st = window.__st, k = [...new Set(st.lineIds.map(i => Object.keys(st.lineCfg).find(c => c === i) || i))]; st.__k = Object.keys(st.lineCfg).filter(c => st.lineCfg[c].role === 'melody'); st.solo.add(st.__k[0]); window.__pf.PF.ref = null; });
  await enter(p); await tapReady(p); const r1 = await sim(p); ok(r1 > 0.97, `한 악기를 [솔로]로 듣다 들어와도 합주 소리로 따라감(닮음 ${r1.toFixed(3)})`);
  await p.evaluate(() => { window.__pf.exit(true); const st = window.__st; st.solo.clear(); st.mute.add(st.__k[0]); window.__pf.PF.ref = null; }); await p.waitForTimeout(300);
  await enter(p); await tapReady(p); const r2 = await sim(p); ok(r2 > 0.97, `[내 줄 빼고 반주](음소거)를 켠 채 들어와도 같음(닮음 ${r2.toFixed(3)})`);
  await p.evaluate(() => { window.__pf.exit(true); window.__st.mute.clear(); }); await p.waitForTimeout(300);
  // 음을 고치고(마디 목록이 새로 만들어짐) 다시 들어오면 기준 소리도 새로
  await p.evaluate(() => { const st = window.__st; st.bars = st.bars.map(b => ({ ...b, events: b.events.map(e => ({ ...e, ...(e.midi != null ? { midi: e.midi + 1 } : {}), ...(Array.isArray(e.notes) ? { notes: e.notes.map(n => typeof n === 'number' ? n + 1 : { ...n, midi: n.midi + 1 }) } : {}), ...(Array.isArray(e.midis) ? { midis: e.midis.map(n => n + 1) } : {}) })) })); window.__r0 = window.__pf.PF.ref; });
  await enter(p); await tapReady(p); ok(await p.evaluate(() => window.__pf.PF.ref !== window.__r0), `음을 고친 뒤 다시 들어오면 기준 소리를 새로 만듦`);
  ok(!p.errs.length, `화면 오류 ${p.errs.length}`); await p.context().close(); }

  if (/[23]/.test(only)) {
  p = await open(b, { v: 2, src: 'mic' }); await enter(p); await tapReady(p); PB = await pageBars(p); const n1 = PB[1][0], n0 = PB[0][1], k0 = await kOf(p, n0);
  if (only.includes('2')) { console.log('── ② 멈춤·이어서·설정');
  // 멈춘 뒤 다른 쪽을 보다가 [이어서] → 그 마디가 있는 쪽으로
  await p.evaluate(k => window.__pf.from(k), k0); await p.waitForTimeout(200); await p.evaluate(() => document.getElementById('pfPlay').click()); await p.waitForTimeout(300); s = await S(p);
  await p.evaluate(() => window.__pf.hold(true)); const pg0 = (await S(p)).page; await p.evaluate(() => window.__pf.turn(1)); await p.waitForTimeout(200); const pg1 = (await S(p)).page;
  await p.evaluate(() => document.getElementById('pfResume').click()); await p.waitForTimeout(300); s = await S(p); ok(pg1 > pg0 && s.page === pg0 && s.mk > 0, `다른 쪽(${pg1 + 1})을 보다 [이어서] → 멈춘 마디 쪽(${s.page + 1})·마커 보임`);
  // 설정에서 처음 빠르기를 바꿔도 설정 창 뒤에서 듣기 시작하지 않음
  await p.evaluate(() => { window.__pf.setOpen(true); document.querySelector('#pfRate button[data-v]:not([aria-pressed="true"])').click(); }); await p.waitForTimeout(200); s = await S(p); ok(s.st !== 'wait' || s.hp, `소리 기다리다 설정에서 처음 빠르기를 바꾸면 듣지 않음(${s.st})`);
  await p.evaluate(() => { document.querySelector('#pfRate button[data-v="1"]').click(); window.__pf.setOpen(false); });
  // 마이크가 끊긴 채 설정 창 → 마이크가 돌아와도 창 뒤에서 따라가지 않음
  await p.evaluate(k => window.__pf.from(k), k0); await p.waitForTimeout(200); await p.evaluate(() => document.getElementById('pfPlay').click()); await p.waitForTimeout(500);
  await p.evaluate(() => window.__pf.PF.mic.sp.disconnect()); await p.waitForFunction(() => window.__pf.PF.mst === 'micx', null, { timeout: 6000 }).catch(() => {}); const mx = (await S(p)).st;
  await p.evaluate(() => { window.__pf.setOpen(true); const m = window.__pf.PF.mic; m.sp.connect(m.mute); }); await p.waitForTimeout(900); s = await S(p); ok(mx === 'micx' && s.hp, `끊긴 마이크가 설정 창을 연 동안 돌아와도 듣지 않음(${mx} → ${s.st}, 쉼 ${s.hp})`);
  await p.evaluate(() => window.__pf.setOpen(false)); }

  if (only.includes('3')) { console.log('── ③ 누르기·페달');
  const c = await p.context().newCDPSession(p), tch = (type, pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  // 두 손가락(하나는 가만히) → 마디 누르기로 보지 않음
  await p.evaluate(k => window.__pf.from(k), k0); await p.waitForTimeout(200); await p.evaluate(() => document.getElementById('pfPlay').click()); await p.waitForTimeout(1700);
  const far = PB[0][PB[0].length - 1]; xy = await xyOf(p, far); const i0 = await p.evaluate(() => window.__pf.PF.posI0);
  await tch('touchStart', [{ x: 200, y: 900, id: 2 }]); await tch('touchStart', [{ x: 200, y: 900, id: 2 }, { x: xy.x, y: xy.y, id: 1 }]); await p.waitForTimeout(80);   // 나중에 닿은 손가락(id 1)이 먼저 떨어짐
  await tch('touchMove', [{ x: 170, y: 930, id: 2 }, { x: xy.x, y: xy.y, id: 1 }]); await p.waitForTimeout(60); await tch('touchEnd', []); await p.waitForTimeout(500);
  let i1 = await p.evaluate(() => window.__pf.PF.posI0); ok(i1 === i0, `두 손가락으로 확대하다 뗀 손가락을 마디 누르기로 보지 않음(시작 차례 ${i0} → ${i1})`);
  await p.evaluate(() => window.__pf.zoom('page')); await p.waitForTimeout(300);
  // 누르고 있는 사이 쪽이 저절로 넘어가면 새 쪽의 마디로 가지 않음
  await p.evaluate(k => window.__pf.from(k), k0); await p.waitForTimeout(1700); xy = await xyOf(p, far); const k1 = await kOf(p, PB[1][1]), o1 = await p.evaluate(k => window.__pf.order().indexOf(k), k1);
  await p.evaluate(() => { const P = window.__pf.PF; P.hp = true; P.__i = P.posI0; });
  await tch('touchStart', [{ x: xy.x, y: xy.y, id: 1 }]); await p.waitForTimeout(150); await p.evaluate(i => window.__pf.setPos(i, 0), o1); await p.waitForTimeout(700); await tch('touchEnd', []); await p.waitForTimeout(200);
  const g = await p.evaluate(() => [window.__pf.PF.__i, window.__pf.PF.posI0]); ok(g[0] === g[1], `누르고 있는 사이 쪽이 넘어가면 옮기지 않음(${g[0]} → ${g[1]})`);
  // 페달을 오래 밟아도(되풀이 자판) 한 쪽만
  await p.evaluate(() => window.__pf.hold(true)); await p.evaluate(() => { while (window.__pf.PF.view.slots[0].page > window.__pf.PF.pages[0]) window.__pf.turn(-1); }); await p.waitForTimeout(200); const a = (await S(p)).page;
  await p.keyboard.down('PageDown'); await p.keyboard.down('PageDown'); await p.keyboard.down('PageDown'); await p.keyboard.up('PageDown'); await p.waitForTimeout(300); s = await S(p); ok(s.page === a + 1, `페달을 오래 밟아도 한 쪽만(${a + 1} → ${s.page + 1}쪽)`);
  // 확대한 채 소리를 못 맞춰도(빠르기대로) 화면이 마커를 따라감
  await p.evaluate(k => { window.__pf.from(k); }, k0); await p.evaluate(() => window.__pf.zoom('width')); await p.waitForTimeout(800);
  const z = await p.evaluate(o => { const P = window.__pf.PF; P.hp = true; P.zPanned = false; P.mst = 'lost'; window.__pf.setPos(o, 0); return document.getElementById('pfStage').scrollTop; }, o1); await p.waitForTimeout(1500);
  const vis = await p.evaluate(() => { const P = window.__pf.PF, m = document.querySelector('#pfStage .pf-mk'), st = document.getElementById('pfStage').getBoundingClientRect(); if (!m) return false; const r = m.getBoundingClientRect(); return r.bottom > st.top && r.top < st.bottom; }); ok(vis, `확대한 채 '소리를 못 맞춤 · 빠르기대로'여도 화면이 마커를 따라감`);
  await p.evaluate(() => { window.__pf.zoom('page'); window.__pf.exit(true); }); }
  ok(!p.errs.length, `화면 오류 ${p.errs.length}`); await p.context().close(); }

  if (only.includes('4')) { console.log('── ④ 방법 바꾸기·되풀이');
  p = await open(b, { v: 2, src: 'beat' });
  await p.evaluate(() => { const st = window.__st; const f = document.getElementById('from'), t = document.getElementById('to'); window.__n = st.bars[Math.min(20, st.bars.length - 2)].number; f.value = window.__n; t.value = st.bars[st.bars.length - 1].number; f.dispatchEvent(new Event('change', { bubbles: true })); });
  await enter(p); const nb = await p.evaluate(() => window.__n); await p.evaluate(k => window.__pf.from(k), await kOf(p, nb + 2)); await p.waitForFunction(() => window.__st.playing && window.__pf.PF.pos, null, { timeout: 90000 }); await p.waitForTimeout(500); const s1 = await S(p);
  await p.evaluate(() => { document.querySelector('#pfSrc button[data-src="mic"]').click(); }); await tapReady(p); ok(s1.bar >= nb + 2 && s1.bar <= nb + 4, `빠르기대로 + 구간(${nb}마디~): 마커가 소리 나는 마디에(${nb + 2}마디 누름 → ${s1.bar}마디)`); s = await S(p); ok(Math.abs(s.bar - s1.bar) <= 1, `구간 연습(${nb}마디~) 중 소리 듣고로 바꿔도 같은 마디(${s1.bar} → ${s.bar}마디)`);
  // 앱 연주: 도돌이표 둘째 차례에서 누르면 둘째 차례에서
  await p.evaluate(() => { const f = document.getElementById('from'); f.value = window.__st.bars[0].number; f.dispatchEvent(new Event('change', { bubbles: true })); document.querySelector('#pfSrc button[data-src="beat"]').click(); });
  await p.evaluate(() => window.__pf.from(0)); await p.waitForFunction(() => window.__st.playing && window.__st.rendered.plan.barTimes[0].idx === 0, null, { timeout: 90000 });
  const dup = await p.evaluate(() => { const o = window.__pf.order(), j = o.findIndex((k, j) => o.indexOf(k) < j); return j < 0 ? null : { j, k: o[j], n: window.__st.bars[o[j]].number }; });
  if (dup) { await p.evaluate(d => { window.__pf.PF.pos = { i: d.j, f: 0 }; window.__pf.from(d.k); }, dup); await p.waitForTimeout(600); s = await S(p); ok(s.i >= dup.j && s.i <= dup.j + 1, `되풀이 둘째 차례(${dup.n}마디)를 누르면 둘째 차례에서(차례 ${dup.j} → ${s.i})`); } else console.log('(도돌이표 없음 — 건너뜀)');
  await p.evaluate(() => window.__pf.exit(true)); ok(!p.errs.length, `화면 오류 ${p.errs.length}`); }
  await b.close(); console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
