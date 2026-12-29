const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js) — 맥 등은 SW_ROOT로 바꿈
// 435번: 마디 누르기 = 바로 그 마디로(빠르기대로 — 마이크 없이) · 마우스로 끌면 쪽 넘김 · 길게 눌러도 한 번만 · 악보만 보기는 예전처럼 양옆 누르기 = 쪽 넘김 · 안내 글
// node test/pwperform17.cjs [총보 접두어=9203ad49]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [preS = '9203ad49'] = process.argv.slice(2), SM = __SWR + '/samples/';
const pick = pre => { const t = '/tmp/pick-' + pre + '-17.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const barXY = (p, n) => p.evaluate(n => { const P = window.__pf.PF, k = window.__st.bars.findIndex(b => b.number === n), r = P.V.rects[k]; if (!r) return null; const h = [...document.querySelectorAll('#pfStage .pf-pg')].find(d => +d.dataset.page === r.page), vp = P.vps.get(r.page); if (!h || !vp) return null; const b = h.getBoundingClientRect(); return { x: b.left + (r.x0 + r.x1) / 2 / vp.w * b.width, y: b.top + (r.y0 + (r.y1 - r.y0) * 0.3) / vp.h * b.height }; }, n);
const S = p => p.evaluate(() => { const P = window.__pf.PF, k = P.pos ? window.__pf.order()[P.pos.i] : null; return { bar: k != null ? window.__st.bars[k].number : 0, page: P.view.slots[0].page, hint: document.getElementById('pfHint').textContent }; });
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage(), errs = []; p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, headers: { 'access-control-allow-origin': '*' } }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(() => { window.__pfNoFs = 1; localStorage.setItem('hapju-tips-test', '1'); localStorage.setItem('hapju-perform', JSON.stringify({ v: 2, src: 'beat' })); });
  await p.goto('file://' + path.resolve('dist/index.html')); await p.waitForFunction(() => window.__appReady === 'ok'); await p.setInputFiles('#pdfInput', pick(preS));
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(600);
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); }); await p.evaluate(() => window.__pf.enter());
  await p.waitForFunction(() => window.__pf.PF.on && window.__pf.PF.V && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 90000 }); await p.evaluate(() => window.__pf.setOpen(false)); await p.waitForTimeout(400);
  let s = await S(p); ok(/마디 누르기/.test(s.hint) && !/양옆/.test(s.hint), `안내: ${s.hint}`);
  const pg0 = s.page; await p.mouse.move(900, 420); await p.mouse.down(); await p.mouse.move(700, 425, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(400); s = await S(p); ok(s.page > pg0, `마우스로 왼쪽으로 끌면 다음 쪽(${pg0 + 1} → ${s.page + 1}쪽)`);
  await p.mouse.move(500, 420); await p.mouse.down(); await p.mouse.move(700, 425, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(400); s = await S(p); ok(s.page === pg0, `오른쪽으로 끌면 앞 쪽(${s.page + 1}쪽)`);
  const vis = await p.evaluate(() => { const P = window.__pf.PF, pg = new Set(P.view.slots.map(x => x.page)); return window.__st.bars.map((b, k) => [b.number, P.V.rects[k]]).filter(x => x[1] && pg.has(x[1].page)).map(x => x[0]); });
  const t = vis[Math.min(4, vis.length - 1)]; let xy = await barXY(p, t); await p.mouse.click(xy.x, xy.y); await p.waitForFunction(() => window.__st.playing, null, { timeout: 60000 }); await p.waitForTimeout(300); s = await S(p); ok(s.bar === t || s.bar === t + 1, `빠르기대로: 마디를 누르면 거기부터(${t} → ${s.bar}마디)`);
  const last = vis[vis.length - 1]; xy = await barXY(p, last); await p.evaluate(() => { window.__n17 = 0; const f = window.__pf.PF; let v = f.longAt; Object.defineProperty(f, 'longAt', { get: () => v, set: x => { if (x) window.__n17++; v = x; } }); });
  await p.mouse.move(xy.x, xy.y); await p.mouse.down(); await p.waitForTimeout(1500); s = await S(p); const h1 = await p.evaluate(() => document.getElementById('pf').classList.contains('pf-bars')); await p.mouse.up(); await p.waitForTimeout(150); const s2 = await S(p), h2 = await p.evaluate(() => document.getElementById('pf').classList.contains('pf-bars')); ok(s.bar >= last && s2.bar >= s.bar && h1 === h2 && await p.evaluate(() => window.__n17) === 1, `길게 눌러도 한 번만 옮김(${s.bar} → ${s2.bar}마디)`);
  // 악보만 보기: 예전처럼
  await p.evaluate(() => window.__pf.src ? window.__pf.src('hand') : document.querySelector('#pfSrc [data-src="hand"]').click()); await p.waitForTimeout(300); s = await S(p); ok(/양옆/.test(s.hint) && s.bar === 0, `악보만 보기 안내: ${s.hint}`);
  const pg1 = s.page; await p.mouse.click(1200, 400); await p.waitForTimeout(400); s = await S(p); ok(s.page > pg1 && s.bar === 0, `악보만 보기: 오른쪽 누르기 = 다음 쪽(${pg1 + 1} → ${s.page + 1}쪽)`);
  await p.mouse.click(60, 400); await p.waitForTimeout(400); s = await S(p); ok(s.page === pg1, `왼쪽 누르기 = 앞 쪽(${s.page + 1}쪽)`);
  ok(!errs.length, '오류 없음'); await b.close(); console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
})();
