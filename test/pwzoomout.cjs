const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 304번 악보 크기 100%보다 작게(50·75%) 시험: NODE_PATH=/opt/npm-tools/node_modules node test/pwzoomout.cjs [접두어] [phone]
//  ① [−]로 75%·50%, 더 누르면 50%에서 멈춤, 다시 [+]로 100% ② 원본 PDF: 쪽이 작아지고 가운데, 한꺼번에 그린 쪽 수·화소가 100%보다 크게 늘지 않음, 끝까지 굴려도 쪽이 다 그려짐
//  ③ 인식 악보: 오선이 작아지고 모든 마디를 그림(그리는 시간 100%와 견줌) ④ 나란히·'OO만' 띠 ⑤ 크기 기억(다시 열면 50%) ⑥ 페이지 오류 없음
const { chromium, devices } = require('playwright'); const fs = require('fs');
const pre = process.argv[2] || '9203ad49', phone = process.argv[3] === 'phone', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const VRV = process.env.VRV || __SWR + '/work/vrv/node_modules/verovio/dist/';
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
const HTML = 'file://' + require('path').resolve(process.env.HTML || __dirname + '/../dist/index.html');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext(phone ? { ...devices['iPhone 13'] } : { viewport: { width: 1280, height: 860 } });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
  await p.goto(HTML); await p.waitForTimeout(600);
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => document.querySelectorAll('#lineList .lcard').length >= 1 && /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 150000 });
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); const g = document.getElementById('ghOffer'); if (g) g.hidden = true; });
  const click = sel => p.evaluate(s => document.querySelector(s).click(), sel);
  const zv = () => p.textContent('#svZoomVal');
  // 원본 PDF 상태: 그린 쪽 수·화소, 쪽 폭(악보 칸 대비)·가운데
  const pdfSt = () => p.evaluate(() => { const w = document.getElementById('svWrap'), ps = [...w.querySelectorAll('.sv-page')], cs = ps.map(d => d.querySelector('canvas')).filter(Boolean), wb = w.getBoundingClientRect(), pb = ps[0] && ps[0].getBoundingClientRect();
    return { pages: ps.length, drawn: cs.length, mpx: Math.round(cs.reduce((a, c) => a + c.width * c.height, 0) / 1e5) / 10, ratio: pb ? Math.round(pb.width / w.clientWidth * 100) / 100 : 0, center: pb ? Math.abs((pb.left - wb.left) - (wb.right - pb.right - (w.offsetWidth - w.clientWidth))) < 4 : false }; });
  const settle = async () => { await p.waitForTimeout(400); await p.waitForFunction(() => { const ps = [...document.querySelectorAll('#svWrap .sv-page')]; const wb = document.getElementById('svWrap').getBoundingClientRect(); return ps.filter(d => { const r = d.getBoundingClientRect(); return r.bottom > wb.top && r.top < wb.bottom; }).every(d => d.querySelector('canvas')); }, null, { timeout: 30000 }); await p.waitForTimeout(500); };
  // 끝까지 굴리며 걸린 시간과 빈 쪽(보이는데 그림 없음) 셈
  const scrollAll = async () => { const t0 = Date.now(); let blank = 0, maxDrawn = 0;
    const H = await p.evaluate(() => document.getElementById('svWrap').scrollHeight), V = await p.evaluate(() => document.getElementById('svWrap').clientHeight);
    for (let y = 0; y < H; y += V * 0.8) { await p.evaluate(y => { document.getElementById('svWrap').scrollTop = y; }, y); await settle().catch(() => blank++); const s = await pdfSt(); maxDrawn = Math.max(maxDrawn, s.drawn); }
    await p.evaluate(() => { document.getElementById('svWrap').scrollTop = 0; }); await settle();
    return { ms: Date.now() - t0, blank, maxDrawn }; };
  ok('처음 100%', (await zv()) === '100%');
  await settle(); const s100 = await pdfSt();
  console.log('     100%:', JSON.stringify(s100));
  await click('#svZoomOut'); await settle();
  ok('[−] 한 번: 75%', (await zv()) === '75%');
  const s75 = await pdfSt(); ok('75%: 쪽 폭 100%의 0.75·가운데', Math.abs(s75.ratio / s100.ratio - 0.75) < 0.03 && s75.center, JSON.stringify(s75));
  await click('#svZoomOut'); await settle();
  const s50 = await pdfSt(); ok('[−] 두 번: 50%·쪽 폭 100%의 0.5·가운데', (await zv()) === '50%' && Math.abs(s50.ratio / s100.ratio - 0.5) < 0.03 && s50.center, JSON.stringify(s50));
  await click('#svZoomOut'); await p.waitForTimeout(300); ok('50%에서 더 줄지 않음', (await zv()) === '50%');
  const sc50 = await scrollAll(); console.log('      50%:', JSON.stringify(s50), JSON.stringify(sc50));
  ok('50%: 끝까지 굴려도 빈 쪽 없음', sc50.blank === 0);
  ok('50%: 한꺼번에 그린 쪽 화소가 100%보다 적음', s50.mpx <= s100.mpx, `${s50.mpx} ≤ ${s100.mpx} 백만 화소`);
  ok('50%: 굴리는 동안 그려 둔 쪽이 늘지 않음(100%와 같은 상한)', sc50.maxDrawn <= (phone ? 4 : 6) + 2, String(sc50.maxDrawn));
  // 크기 기억: 다시 열어도 50%
  ok('크기 기억(보기 설정)', await p.evaluate(() => JSON.parse(localStorage.getItem('hapju-view') || '{}').zoom === 0.5));
  // 인식 악보: 그리는 시간·오선 크기
  const recSt = () => p.evaluate(() => window.__recState());
  const drawnAll = () => p.waitForFunction(() => { const s = window.__recState(); return s.chunks.length && s.chunks[s.chunks.length - 1][1] >= s.nbars && s.chunks.every(c => c[2] === c[1] - c[0]); }, null, { timeout: 180000 });
  const sh = () => p.evaluate(() => Math.round(document.querySelector('#recWrap g.staff').getBoundingClientRect().height * 10) / 10);
  const redraw = async sel => { const d0 = await p.evaluate(() => document.documentElement.dataset.recDone), t0 = Date.now(); await click(sel); await click(sel);
    await p.waitForFunction(d0 => document.documentElement.dataset.recDone !== d0, d0, { timeout: 180000 }); await drawnAll(); return Date.now() - t0; };
  await click('#viewRec'); await drawnAll(); const h50 = await sh();
  const r100 = await redraw('#svZoomIn'), h100 = await sh(), c100 = (await recSt()).chunks.length;
  const r50 = await redraw('#svZoomOut'), c50 = (await recSt()).chunks.length;
  ok('인식 악보 50%: 오선이 100%의 약 절반', h50 < h100 * 0.65 && h50 > h100 * 0.35, `${h50} / ${h100}px`);
  console.log(`     인식 악보 그리기: 50% ${r50}ms(조각 ${c50}) · 100% ${r100}ms(조각 ${c100})`);
  ok('인식 악보 50%: 모든 마디(다시 그리는 시간 100%의 2배 안 — 이 기계는 시간이 고르지 않음)', r50 < Math.max(r100 * 2, r100 + 2000), `${r50} / ${r100}ms`);
  // 50%에서 마디 누르기 → 노란 칸
  await p.evaluate(() => { const ms = [...document.querySelectorAll('#recWrap g.measure')].filter(m => m.querySelector('g.note')); const m = ms[Math.min(6, ms.length - 1)], r = m.getBoundingClientRect(); m.closest('.rec-chunk').dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); });
  await p.waitForFunction(() => /마디/.test(window.__recState().hl), null, { timeout: 30000 }).catch(() => {});
  ok('인식 악보 50%: 마디 누르면 노란 칸', /마디/.test((await recSt()).hl), (await recSt()).hl);
  await click('#barsStopBtn'); await p.waitForTimeout(300);
  // 나란히
  await click('#viewSide'); await p.waitForTimeout(3000); await drawnAll().catch(() => {});
  await p.screenshot({ path: '/tmp/zoom50-side' + (phone ? '-phone' : '') + '.png' });
  ok('나란히 50%: 두 칸 다 보임', await p.evaluate(() => { const a = document.getElementById('svWrap').getBoundingClientRect(), c = document.getElementById('recWrap').getBoundingClientRect(); return a.width > 50 && c.width > 50; }));
  { const r = await p.evaluate(() => { const w = document.querySelector('#recWrap .rec-sheet').getBoundingClientRect(), c = document.querySelector('#recWrap .rec-chunk').getBoundingClientRect(); return { l: Math.round(c.left - w.left), r: Math.round(w.right - c.right), ratio: Math.round(c.width / w.width * 100) / 100 }; });
    ok('나란히 50%: 인식 악보도 가운데', r.ratio < 0.8 && Math.abs(r.l - r.r) < 4, JSON.stringify(r)); }
  // 'OO만' 띠(원본 PDF)
  await click('#viewScore'); await p.waitForTimeout(800);
  const opt = await p.evaluate(() => { const o = [...document.getElementById('svPartSel').options].find(o => o.value); return o ? o.value : null; });
  if (opt) { await p.selectOption('#svPartSel', opt).catch(async () => { await p.evaluate(v => { const s = document.getElementById('svPartSel'); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }, opt); }); await settle().catch(() => {});
    const st = await pdfSt(); ok("'OO만' 띠 50%", st.pages > 0 && Math.abs(st.ratio / s100.ratio - 0.5) < 0.03 && st.drawn > 0, JSON.stringify(st)); }
  else console.log('skip OO만(고를 줄 없음)');
  await p.screenshot({ path: '/tmp/zoom50-pdf' + (phone ? '-phone' : '') + '.png' });
  // 다시 열면 50%
  await p.reload(); await p.waitForTimeout(800); ok('다시 열면 50%', (await zv()) === '50%');
  ok('페이지 오류 0', errs.length === 0, errs.slice(0, 2).join(' | '));
  await b.close(); console.log(fail ? `FAILED ${fail}` : 'ALL OK');
})();
