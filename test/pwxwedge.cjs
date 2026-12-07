const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소)
// 274번 시험: 인식 악보 조각 경계를 넘는 꺾쇠(< >) 겉그림 — node test/pwxwedge.cjs [접두어(기본 프론티어 총보)] [phone] (모든 줄 켬, ALL=0이면 그대로)
// 조각 끝의 시작만 있는 줄·조각 처음의 끝만 있는 줄을 그렸는지, 겉그림이 누르기를 막지 않는지, 페이지 오류. 그림 /tmp/xwedge.png
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path');
const pre = process.argv[2] || '9203ad49', phone = process.argv[3] === 'phone', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/', HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext(phone ? { ...devices['iPhone 13'] } : { viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (/조각 경계/.test(m.text())) errs.push(m.text()); });
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.goto(HTML); await p.waitForTimeout(800);
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(800); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  await p.evaluate(() => { for (const i of document.querySelectorAll('#tempoRows input[type=number]')) if (!+i.value) { i.value = 120; i.dispatchEvent(new Event('change', { bubbles: true })); } });
  const drawn = () => p.waitForFunction(() => { const s = window.__recState(); return s.chunks.length && s.chunks[s.chunks.length - 1][1] >= s.nbars && s.chunks.every(c => c[2] === c[1] - c[0]); }, null, { timeout: 180000 });
  if (process.env.ALL !== '0') { await p.evaluate(() => { const b = document.getElementById('allOn'); if (b) b.click(); }); await p.waitForTimeout(3000); }
  await p.click('#viewRec'); await drawn(); await p.waitForTimeout(800);
  const info = await p.evaluate(() => { const ps = [...document.querySelectorAll('#recWrap svg.rec-xtie path.wedge')];
    const kinds = {}; for (const x of ps) kinds[x.dataset.kind] = (kinds[x.dataset.kind] || 0) + 1;
    // 짝: 조각 끝 붙임줄 시작이 있으면 다음 조각 처음에 끝도 있어야
    const chunks = [...document.querySelectorAll('#recWrap .rec-chunk')];
    const bad = ps.filter(x => { const r = x.getBoundingClientRect(), c = x.closest('.rec-chunk').getBoundingClientRect(); return !(r.width > 2 && r.left >= c.left - 2 && r.right <= c.right + 2 && r.top >= c.top - 30 && r.bottom <= c.bottom + 30); }).length;
    const first = ps.find(x => x.dataset.kind === 'start-wedge') || ps[0]; let shot = null;
    if (first) { first.scrollIntoView({ block: 'center' }); const r = first.getBoundingClientRect(); shot = { x: Math.max(0, r.left - 300), y: Math.max(0, r.top - 120), w: 700, h: 240 }; }
    return { n: ps.length, kinds, chunks: chunks.length, bad, shot, pe: ps.length ? getComputedStyle(ps[0].closest('svg')).pointerEvents : '' }; });
  ok('조각 경계 줄을 그림', info.n > 0, JSON.stringify(info.kinds) + ' 조각 ' + info.chunks);
  ok('  꺾쇠 시작·끝 모두', (info.kinds['start-wedge'] || 0) > 0 && (info.kinds['stop-wedge'] || 0) > 0);
  // 짝: 조각 끝 꺾쇠 시작 수 = 다음 조각들 처음 꺾쇠 끝 수(같은 줄이 모두 그려졌으면)
  const pair = await p.evaluate(() => { const cs = [...document.querySelectorAll('#recWrap .rec-chunk')]; let bad = 0;
    for (let i = 0; i + 1 < cs.length; i++) { const a = cs[i].querySelectorAll('path.wedge[data-kind=start-wedge]').length, b = cs[i + 1].querySelectorAll('path.wedge[data-kind=stop-wedge]').length; if (a > b) bad++; } return bad; });
  ok('  시작 꺾쇠마다 다음 조각에 끝', pair === 0, 'bad ' + pair);
  ok('  모두 조각 안 제자리', info.bad === 0, 'bad ' + info.bad);
  ok('  누르기 안 받음', info.pe === 'none');
  if (info.shot) { await p.waitForTimeout(300); const s = await p.evaluate(() => { const x = [...document.querySelectorAll('#recWrap svg.rec-xtie path.wedge')].find(x => x.dataset.kind === 'start-wedge'); const r = x.getBoundingClientRect(); return { x: Math.max(0, r.left - 350), y: Math.max(0, r.top - 120), width: 700, height: 260 }; }); await p.screenshot({ path: '/tmp/xwedge.png', clip: s }); }
  // 다음 조각 처음 끝 줄 그림
  const s2 = await p.evaluate(() => { const x = [...document.querySelectorAll('#recWrap svg.rec-xtie path.wedge')].find(x => x.dataset.kind === 'stop-wedge'); if (!x) return null; x.scrollIntoView({ block: 'center' }); const r = x.getBoundingClientRect(); return { x: Math.max(0, r.left - 150), y: Math.max(0, r.top - 120), width: 600, height: 260 }; });
  if (s2) { await p.waitForTimeout(300); await p.screenshot({ path: '/tmp/xwedge2.png', clip: s2 }); }
  // 줄 바꿔 다시 그려도 겹쳐 쌓이지 않음
  const n1 = await p.evaluate(() => document.querySelectorAll('#recWrap svg.rec-xtie').length);
  await p.click('#svZoomIn'); await p.waitForTimeout(500); await drawn(); await p.waitForTimeout(800);
  const n2 = await p.evaluate(() => ({ svg: document.querySelectorAll('#recWrap svg.rec-xtie').length, dup: [...document.querySelectorAll('#recWrap .rec-chunk')].some(c => c.querySelectorAll(':scope > svg.rec-xtie').length > 1) }));
  ok('  크기 바꿔 다시 그려도 한 겹', !n2.dup && n2.svg > 0, `${n1} → ${n2.svg}`);
  ok('페이지 오류 없음', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log(fail ? `FAIL ${fail}` : 'ALL OK'); await b.close(); process.exit(fail ? 1 : 0);
})();
