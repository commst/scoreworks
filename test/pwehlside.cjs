const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 284번 시험: 편집 모드 나란히 보기 — 한쪽 악보에서 마우스로 가리킨 마디(파란 점선 칸)가 다른 쪽 악보의 같은 마디에도 보임
// NODE_PATH=$NPM_TOOLS/node_modules node test/pwehlside.cjs [접두어]
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path');
const pre = process.argv[2] || '9203ad49', phone = process.argv[3] === 'phone', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/', HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext(phone ? { ...devices['iPhone 13'] } : { viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.goto(HTML); await p.waitForTimeout(800);
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(800); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  const drawn = () => p.waitForFunction(() => { const s = window.__recState(); return s.chunks.length && s.chunks[s.chunks.length - 1][1] >= s.nbars && s.chunks.every(c => c[2] === c[1] - c[0]); }, null, { timeout: 180000 });
  await p.click('#svEdit'); await p.waitForTimeout(300); await p.click('#viewSide'); await p.waitForTimeout(500); await drawn(); await p.waitForTimeout(600);
  await p.waitForTimeout(800);
  const mode = await p.evaluate(() => [document.getElementById('viewSide').getAttribute('aria-pressed'), document.getElementById('svEdit').getAttribute('aria-pressed'), !!document.querySelector('#svWrap .sv-page, #svWrap canvas')]);
  ok('나란히 + 편집', mode[0] === 'true' && mode[1] === 'true', JSON.stringify(mode));
  const vis = sel => p.evaluate(sel => { const e = document.querySelector(sel); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return { t: e.textContent, w: r.width, h: r.height, x: r.left, y: r.top }; }, sel);
  // ① 인식 악보 쪽 10마디 위에 마우스 → PDF 쪽에도 10마디 칸
  const K = 9;
  const pt = await p.evaluate(K => { const m = document.querySelectorAll('#recWrap g.measure')[K]; m.scrollIntoView({ block: 'center' }); const st = m.querySelector(':scope > g.staff'), r = (st || m).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 12) }; }, K);
  await p.evaluate(K => window.__svShowBar ? 0 : 0, K);
  await p.waitForTimeout(400); await p.mouse.move(pt.x - 3, pt.y); await p.mouse.move(pt.x, pt.y); await p.waitForTimeout(300);
  const own = await vis('#recWrap .sv-ehl:not(.mirror)'), mir = await vis('#svWrap .sv-ehl.mirror');
  ok('① 인식 악보 쪽 칸', own && /마디 고치기/.test(own.t), JSON.stringify(own));
  const n1 = own && own.t.match(/(\d+)마디/)[1];
  ok('  원본 PDF 쪽 같은 마디에도 칸', mir && mir.w > 10 && mir.t === n1 + '마디', JSON.stringify(mir));
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '-1.png' });
  // ② 원본 PDF 쪽 마디 위에 마우스 → 인식 악보 쪽 같은 마디에 칸
  if (mir) {
    const q = { x: mir.x + mir.w * 0.6, y: mir.y + Math.min(mir.h / 2, 20) };
    await p.mouse.move(q.x - 3, q.y); await p.mouse.move(q.x, q.y); await p.waitForTimeout(300);
    const own2 = await vis('#svWrap .sv-ehl:not(.mirror)'), mir2 = await vis('#recWrap .sv-ehl.mirror'), gone = await vis('#svWrap .sv-ehl.mirror');
    ok('② 원본 PDF 쪽 칸', own2 && /마디 고치기/.test(own2.t), JSON.stringify(own2));
    const n2 = own2 && own2.t.match(/(\d+)마디/)[1];
    ok('  인식 악보 쪽 같은 마디에도 칸', mir2 && mir2.w > 10 && mir2.t === n2 + '마디', JSON.stringify(mir2));
    ok('  인식 악보에서 나오면 PDF 쪽 따라 칸은 사라짐', !gone, JSON.stringify(gone));
    ok('  인식 악보 쪽 자기 칸도 사라짐(283번에서 mouseleave가 주석에 가렸던 것)', !(await vis('#recWrap .sv-ehl:not(.mirror)')));
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '-2.png' });
  }
  // ③ 연습 모드로 돌아가면 칸 없음
  await p.click('#svPractice'); await p.waitForTimeout(500);
  ok('③ 연습 모드에서는 따라 칸 없음', !(await vis('.sv-ehl.mirror')));
  ok('페이지 오류 없음', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fail ? 'FAIL ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
