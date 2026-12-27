const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 396번: 휴대폰·태블릿 세로(900px 이하)에서 [연주모드]가 [보기 설정 ▾] 안에 숨어 있던 것 → 보기 줄 오른쪽 #vsPerform. node test/pwperform8.cjs [총보 접두어=9203ad49]
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path');
const [preS = '9203ad49'] = process.argv.slice(2), SM = __SWR + '/samples/', pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch();
  for (const [name, opt] of [['iPhone 13', { ...devices['iPhone 13'] }], ['iPhone SE', { ...devices['iPhone SE'] }], ['iPad 세로', { ...devices['iPad (gen 7)'] }], ['휴대폰 320px', { ...devices['iPhone SE'], viewport: { width: 320, height: 640 } }], ['PC', { viewport: { width: 1366, height: 860 } }]]) {
    const ctx = await b.newContext(opt); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
    await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
    await p.addInitScript(() => { window.__pfNoFs = 1; });
    await p.goto('file://' + path.resolve(__dirname, '../dist/index.html')); await p.waitForFunction(() => window.__appReady === 'ok');
    ok(await p.evaluate(() => !document.getElementById('vsPerform').offsetParent), `${name}: 첫 화면에는 없음`);
    await p.setInputFiles('#pdfInput', pick(preS)); await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(1500);
    await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); }); await p.waitForTimeout(300);
    const s = await p.evaluate(() => { const v = document.getElementById('vsPerform'), r = v.getBoundingClientRect(), sw = document.querySelector('#vsBar .view-switch').getBoundingClientRect(), bar = document.getElementById('vsBar'), sp = document.getElementById('svPerform'); return { vis: !!v.offsetParent, r: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], sw: [Math.round(sw.right), Math.round(sw.top)], same: Math.abs(r.top + r.height / 2 - (sw.top + sw.height / 2)) < 4, vw: innerWidth, pad: bar.classList.contains('tgl-pad'), sp: !!sp.offsetParent, modes: document.getElementById('svModes').parentElement.id || document.getElementById('svModes').parentElement.className }; });
    console.log('  ', name, JSON.stringify(s));
    if (name === 'PC') ok(!s.vis && s.sp, 'PC: 보기 줄 단추는 없고 원래 [연주모드] 그대로');
    else { const ov = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); ok(ov <= 0, `${name}: 화면 밖으로 넘치지 않음(${ov}px)`);
      ok(s.vis && s.same && s.r[2] <= s.vw && s.r[0] > s.sw[0], `${name}: 보기 줄 오른쪽에 [연주모드] 보임`); ok(!s.sp, `${name}: [보기 설정 ▾] 안 단추는 뺌`); }
    if (name !== 'PC') { await p.click('#vsPerform'); await p.waitForFunction(() => window.__pf.PF.on, null, { timeout: 30000 }); ok(true, `${name}: 누르면 연주모드`); await p.evaluate(() => window.__pf.exit(true)); }
    ok(!errs.length, `${name}: 화면 오류 ${errs.length}`); await ctx.close();
  }
  await b.close(); console.log(bad ? 'FAIL ' + bad : 'ALL OK');
})();
