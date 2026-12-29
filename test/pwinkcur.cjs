const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 431번 필기 도구 커서 — 펜·두꺼운 형광펜·지우개·고른 기호 모양(432번: 무채색 — 회색·검정만), 끝점(hotspot) = 실제로 그려지는 자리. 원본 악보 보기 [✏️ 메모 쓰기]와 연주모드 [메모] 둘 다
// node test/pwinkcur.cjs [총보 접두어=9203ad49]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [preS = '9203ad49'] = process.argv.slice(2), SM = __SWR + '/samples/';
const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const drag = async (p, a, c, steps = 10) => { await p.mouse.move(a.x, a.y); await p.mouse.down(); for (let i = 1; i <= steps; i++) await p.mouse.move(a.x + (c.x - a.x) * i / steps, a.y + (c.y - a.y) * i / steps); await p.mouse.up(); await p.waitForTimeout(150); };
// 그 자리 요소의 커서 → { url, hx, hy, fb }
const curAt = (p, q) => p.evaluate(q => { const e = document.elementFromPoint(q.x, q.y), c = getComputedStyle(e).cursor, m = c.match(/^url\("(.*)"\) (\d+) (\d+), (\w+)$/); return m ? { url: m[1], hx: +m[2], hy: +m[3], fb: m[4], el: e.className.baseVal != null ? e.className.baseVal : e.className } : { raw: c, el: e.className }; }, q);
// 커서 그림의 끝점에서 도구 쪽(오른쪽 위 45°)으로 d화소 안에 칠한 화소가 있는지(끝점이 그림 끝에 붙어 있는지), 끝점에서 반대쪽(왼쪽 아래)은 비어 있는지
const tipCheck = (p, c) => p.evaluate(async c => { const im = new Image(); im.src = c.url; await im.decode(); const cv = document.createElement('canvas'); cv.width = cv.height = 32; const x = cv.getContext('2d'); x.drawImage(im, 0, 0, 32, 32);
  const a = (dx, dy) => x.getImageData(Math.round(c.hx + dx), Math.round(c.hy + dy), 1, 1).data[3];
  let inside = 0; for (let d = 0; d <= 3; d++) inside = Math.max(inside, a(d * 0.7, -d * 0.7)); const out = Math.max(a(-3, 3), a(-3.5, 3.5));
  return { inside, out }; }, c);
// 커서 그림이 무채색인지(칠한 화소마다 R·G·B 차이 ≤ 10)
const gray = (p, c) => p.evaluate(async c => { const im = new Image(); im.src = c.url; await im.decode(); const cv = document.createElement('canvas'); cv.width = cv.height = 32; const x = cv.getContext('2d'); x.drawImage(im, 0, 0, 32, 32);
  const d = x.getImageData(0, 0, 32, 32).data; let worst = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40) { n++; worst = Math.max(worst, Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])); } return { worst, n }; }, c);
const symMid = (p, c) => p.evaluate(async c => { const im = new Image(); im.src = c.url; await im.decode(); const cv = document.createElement('canvas'); cv.width = cv.height = 32; const x = cv.getContext('2d'); x.drawImage(im, 0, 0, 32, 32);
  const d = x.getImageData(0, 0, 32, 32).data; let x0 = 99, x1 = -1, y0 = 99, y1 = -1; for (let i = 0; i < 1024; i++) if (d[i * 4 + 3] > 60) { const px = i % 32, py = i / 32 | 0; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0 }; }, c);
// 마지막 필기의 시작점(획) 또는 찍힌 자리(기호)를 화면 좌표로
const lastPt = (p, host) => p.evaluate(host => { const u = window.__ink.INK.undo, id = u.length && u[u.length - 1].add;   // 방금 그린 것
  const el = id && [...document.querySelectorAll(host + ` svg.ink-svg [data-ink="${id}"]`)].pop(); if (!el) return null; if (el.tagName === 'path') { const q = el.getPointAtLength(0), m = el.getScreenCTM(); return { x: m.a * q.x + m.c * q.y + m.e, y: m.b * q.x + m.d * q.y + m.f }; }
  const m = el.getScreenCTM(); return { x: m.e, y: m.f }; }, host);
const close = (a, b, tol = 1.6) => a && b && Math.abs(a.x - b.x) <= tol && Math.abs(a.y - b.y) <= tol;
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } }); const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => { p.errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(() => { window.__pfNoFs = 1; localStorage.setItem('hapju-tips-test', '1'); localStorage.setItem('hapju-perform', JSON.stringify({ v: 2, src: 'hand' })); });
  await p.goto('file://' + path.resolve('dist/index.html')); await p.waitForFunction(() => window.__appReady === 'ok');
  await p.setInputFiles('#pdfInput', pick(preS));
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(800);
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); for (const m of window.__memo.list()) window.__memo.set(m.n, '', null, { id: m.id }); for (const id of Object.keys(window.__ink.all())) window.__ink.put(id, null); });
  await p.waitForFunction(() => document.querySelector('#svWrap .sv-page canvas'), null, { timeout: 60000 });
  await p.evaluate(() => document.querySelector('#svWrap .sv-page').scrollIntoView({ block: 'start' })); await p.waitForTimeout(500);
  await p.click('#svMemo'); await p.waitForTimeout(150); await p.click('#memoModeBtn'); await p.waitForTimeout(200);
  const pt = (fx, y) => p.evaluate(([fx, y]) => { const d = document.querySelector('#svWrap .sv-page'), r = d.getBoundingClientRect(); return { x: Math.round(r.left + r.width * fx), y: Math.round(Math.max(r.top + 30, 380) + y) }; }, [fx, y]);
  const A = await pt(0.35, 0);
  // ── 원본 악보 보기
  let c = await curAt(p, A); ok(!c.url, `글 도구: 그림 커서 아님(${c.raw})`);
  await p.click('#pfInkTool button[data-t="pen"]'); await p.click('#pfInkCols button[data-c="#d63a3a"]'); await p.waitForTimeout(100); await p.mouse.move(A.x, A.y);
  c = await curAt(p, A); let g = await gray(p, c); ok(c.url && c.hx === 3 && c.hy === 29 && c.fb === 'crosshair' && g.n > 80 && g.worst <= 10, `펜: 펜 모양 커서, 끝점 ${c.hx},${c.hy}, 빨강을 골라도 무채색(색 차이 ${g.worst}) — 요소 ${c.el}`);
  let t = await tipCheck(p, c); ok(t.inside > 100 && t.out < 30, `펜: 끝점이 펜촉 끝(안 ${t.inside}, 바깥 ${t.out})`);
  const penUrl = c.url;
  await drag(p, A, { x: A.x + 60, y: A.y + 20 }); let q = await lastPt(p, '#svWrap');
  ok(close(q, A), `펜: 그린 획의 시작 = 커서 끝점(누른 자리 ${A.x},${A.y} → 획 ${q && q.x.toFixed(1)},${q && q.y.toFixed(1)})`);
  await p.click('#pfInkCols button[data-c="#2f5bd3"]'); await p.waitForTimeout(80); c = await curAt(p, A); ok(c.url === penUrl, '펜: 색을 바꿔도 커서는 그대로(무채색)');
  await p.click('#pfInkTool button[data-t="hl"]'); await p.waitForTimeout(80); c = await curAt(p, A);
  g = await gray(p, c); ok(c.url && c.hx === 5 && c.hy === 27 && g.worst <= 10, `형광펜: 두꺼운 형광펜 커서, 끝점 ${c.hx},${c.hy}, 무채색(색 차이 ${g.worst})`);
  t = await tipCheck(p, c); ok(t.inside > 100 && t.out < 30, `형광펜: 끝점이 빗면 끝(안 ${t.inside}, 바깥 ${t.out})`);
  const B = { x: A.x, y: A.y + 70 }; await drag(p, B, { x: B.x + 80, y: B.y }); q = await lastPt(p, '#svWrap'); ok(close(q, B), `형광펜: 칠한 줄의 시작 = 커서 끝점(${q && q.x.toFixed(1)},${q && q.y.toFixed(1)})`);
  await p.click('#pfInkTool button[data-t="sym"]'); await p.click('#pfInkSyms button[data-g="fm"]'); await p.waitForTimeout(80); c = await curAt(p, A);
  g = await gray(p, c); ok(c.url && c.hx === 16 && c.hy === 16 && g.worst <= 10, `기호(늘임표): 기호 모양 커서, 끝점 가운데 ${c.hx},${c.hy}, 무채색(색 차이 ${g.worst})`);
  let s = await symMid(p, c); ok(Math.abs(s.cx - 16) <= 2 && s.w >= 12, `기호: 그림 가운데가 끝점(가운데 ${s.cx},${s.cy}, 너비 ${s.w})`);
  const fmUrl = c.url; await p.click('#pfInkSyms button[data-g="mf"]'); await p.waitForTimeout(80); c = await curAt(p, A); ok(c.url && c.url !== fmUrl, '기호: 다른 기호(mf)를 고르면 커서도 그 기호');
  const C = { x: A.x + 150, y: A.y + 40 }; await p.mouse.click(C.x, C.y); await p.waitForTimeout(150); q = await lastPt(p, '#svWrap'); ok(close(q, C), `기호: 찍힌 자리 = 커서 끝점(${q && q.x.toFixed(1)},${q && q.y.toFixed(1)} / ${C.x},${C.y})`);
  await p.click('#pfInkTool button[data-t="er"]'); await p.waitForTimeout(80); c = await curAt(p, A);
  g = await gray(p, c); ok(c.url && c.hx === 6 && c.hy === 26 && c.fb === 'cell' && g.worst <= 10, `지우개: 지우개 모양 커서, 끝점 ${c.hx},${c.hy}(대신 cell), 무채색(색 차이 ${g.worst})`);
  t = await tipCheck(p, c); ok(t.inside > 100 && t.out < 30, `지우개: 끝점이 닿는 면(안 ${t.inside}, 바깥 ${t.out})`);
  // 도구 줄 높이가 바뀌면 악보가 조금 움직이므로 기호 자리를 다시 잼
  const E = await p.evaluate(() => { const id = Object.keys(window.__ink.all()).find(k => window.__ink.all()[k].g === 'mf'), m = document.querySelector(`#svWrap svg.ink-svg [data-ink="${id}"]`).getScreenCTM(); return { x: m.e, y: m.f }; });
  const n0 = await p.evaluate(() => Object.values(window.__ink.all()).filter(v => v.g === 'mf').length); await drag(p, { x: E.x + 3, y: E.y + 2 }, { x: E.x + 5, y: E.y + 3 }, 3);
  await drag(p, { x: C.x + 3, y: C.y + 2 }, { x: C.x + 5, y: C.y + 3 }, 3);
  ok(n0 === 1 && await p.evaluate(() => Object.values(window.__ink.all()).filter(v => v.g === 'mf').length) === 0, '지우개: 커서 끝점을 기호 위에 대고 문지르면 지워짐');
  await p.click('#pfInkTool button[data-t="text"]'); await p.waitForTimeout(80); c = await curAt(p, A); ok(!c.url, `다시 글: 그림 커서 없어짐(${c.raw})`);
  // ── 연주모드 [메모]
  await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.on && window.__pf.PF.V && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 90000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { document.getElementById('pf').classList.add('pf-bars'); clearTimeout(window.__pf.PF.hideT); }); await p.click('#pfMemoBtn'); await p.waitForTimeout(200);
  const P = await p.evaluate(() => { const d = document.querySelector('#pfStage .pf-pg:not(.pf-up)'), r = d.getBoundingClientRect(); return { x: Math.round(r.left + r.width * 0.4), y: Math.round(r.top + r.height * 0.35) }; });
  for (const [tl, hx, hy, nm] of [['pen', 3, 29, '펜'], ['hl', 5, 27, '형광펜'], ['er', 6, 26, '지우개']]) {
    await p.click(`#pfInkTool button[data-t="${tl}"]`); await p.waitForTimeout(80); c = await curAt(p, P); ok(c.url && c.hx === hx && c.hy === hy, `연주모드 ${nm}: 모양 커서, 끝점 ${c.hx},${c.hy} — 요소 ${c.el}`); }
  await p.click('#pfInkTool button[data-t="pen"]'); await p.waitForTimeout(80); await drag(p, P, { x: P.x + 50, y: P.y + 10 }); q = await lastPt(p, '#pfStage');
  ok(close(q, P), `연주모드 펜: 그린 획의 시작 = 커서 끝점(${q && q.x.toFixed(1)},${q && q.y.toFixed(1)} / ${P.x},${P.y})`);
  await p.click('#pfInkTool button[data-t="sym"]'); await p.click('#pfInkSyms button[data-g="br"]'); await p.waitForTimeout(80); c = await curAt(p, P); ok(c.url && c.hx === 16 && c.hy === 16, '연주모드 기호(숨표): 기호 모양 커서');
  const D = { x: P.x + 90, y: P.y + 30 }; await p.mouse.click(D.x, D.y); await p.waitForTimeout(150); q = await lastPt(p, '#pfStage'); ok(close(q, D), `연주모드 기호: 찍힌 자리 = 커서 끝점(${q && q.x.toFixed(1)},${q && q.y.toFixed(1)} / ${D.x},${D.y})`);
  await p.click('#pfInkTool button[data-t="text"]'); await p.waitForTimeout(80); c = await curAt(p, P); ok(!c.url, `연주모드 글: 그림 커서 없음(${c.raw})`);
  ok(!p.errs.length, '앱 오류 없음');
  await b.close(); console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
})();
