const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 408번 시험(사용자 12-28 '따라가기: 다음 줄 두 번째 마디에서야 화면이 내려감', 소나기 총보): 악보를 키워 옆으로 넘칠 때
// 새 줄 첫 마디에서 세로·가로를 한 번에 옮겨, 첫 마디 안에(0.9초 안) 노란 칸이 악보 칸 안에 보임. 예전에는 가로 옮기기가 세로를 끊어 그대로였음
// NODE_PATH=/opt/npm-tools/node_modules node test/pw408.cjs [index.html]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const HTML = 'file://' + path.resolve(process.argv[2] || __dirname + '/../dist/index.html'), SM = __SWR + '/samples/', VRV = __SWR + '/work/vrv/node_modules/verovio/dist/';
const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
const A = pick(process.env.PRE || '61c75dd1');   // 소나기 총보(한 쪽 = 한 단, 10·8·8마디)
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 820, height: 1180 } }), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());   // 태블릿 세로 — 단이 화면 안에 들어가 부드럽게 옮김
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.goto(HTML); await p.waitForFunction(() => window.__appReady === 'ok');
  await p.setInputFiles('#pdfInput', A); await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent) && !document.body.classList.contains('welcome'), null, { timeout: 180000 }); await p.waitForTimeout(1500);
  await p.evaluate(() => { for (const r of window.__st.tempoRows) if (!(r.bpm > 0)) r.bpm = 80; const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  await p.evaluate(() => document.getElementById('viewScore').click()); await p.waitForTimeout(3000);
  for (let i = 0; i < 2; i++) { await p.click('#svZoomIn'); await p.waitForTimeout(500); }
  await p.waitForTimeout(2000);
  const W = await p.evaluate(() => { const w = document.getElementById('svWrap'); return { sw: w.scrollWidth, cw: w.clientWidth }; });
  ok('악보를 키워 옆으로 넘침(시험 전제)', W.sw > W.cw + 100, JSON.stringify(W));
  await p.evaluate(() => { const f = document.getElementById('from'); f.value = 9; f.dispatchEvent(new Event('change', { bubbles: true })); document.getElementById('playBtn').click(); });
  await p.waitForFunction(() => window.__st.playing && !/카운트|만드는/.test(document.getElementById('nowText').textContent), null, { timeout: 180000 });
  // 마디마다 처음 보인 때와 0.9초 뒤 노란 칸 자리(악보 칸 안 좌표)를 적음
  await p.evaluate(() => {
    window.__lg = {}; const w = document.getElementById('svWrap');
    const f = () => { if (!window.__st.playing) return; const hl = w.querySelector('.sv-hl'); if (hl && !hl.hidden) { const n = parseInt(hl.textContent), wb = w.getBoundingClientRect(), hb = hl.getBoundingClientRect(), now = performance.now();
      const L = window.__lg[n] || (window.__lg[n] = { t0: now }); if (now - L.t0 <= 900) L.v = { top: Math.round(hb.top - wb.top), bot: Math.round(hb.bottom - wb.top), left: Math.round(hb.left - wb.left), right: Math.round(hb.right - wb.left), ch: w.clientHeight, cw: w.clientWidth, st: Math.round(w.scrollTop) }; }
      requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });
  await p.waitForFunction(() => window.__lg[20], null, { timeout: 60000 }); await p.waitForTimeout(300);
  await p.evaluate(() => document.getElementById('playBtn').click());
  const lg = await p.evaluate(() => window.__lg), seen = v => v && v.top >= -2 && v.bot <= v.ch + 2 && v.left >= -2 && v.left < v.cw - 40;
  ok('줄 끝 마디(10마디) 노란 칸이 보임', seen(lg[10] && lg[10].v), JSON.stringify(lg[10]));
  ok('다음 줄 첫 마디(11마디)에 바로 내려감 — 0.9초 안에 노란 칸이 악보 칸 안', seen(lg[11] && lg[11].v) && lg[11].v.st > (lg[10].v.st + 200), JSON.stringify({ 10: lg[10], 11: lg[11] }));
  ok('그다음 줄 첫 마디(19마디)도 바로', seen(lg[19] && lg[19].v) && lg[19].v.st > lg[18].v.st + 200, JSON.stringify({ 18: lg[18], 19: lg[19] }));
  ok('줄 안 마디(12·20마디)는 화면이 그대로', lg[12] && lg[11] && Math.abs(lg[12].v.st - lg[11].v.st) < 4 && lg[20] && Math.abs(lg[20].v.st - lg[19].v.st) < 4, JSON.stringify({ 12: lg[12], 20: lg[20] }));
  ok('페이지 오류 0', !errs.length, errs.slice(0, 2).join(' | '));
  await b.close(); console.log(fail ? `FAILED ${fail}` : 'ALL OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
