const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 356번 시험(기능 ④): 악보에서 두 마디를 눌러 A–B 반복 — [⟲ 구간 고르기] → A(노란 테두리) → B = 구간 + 구간 반복, 거꾸로 눌러도, Esc 취소,
// 재생 중이면 A부터 바로 되풀이, PC Shift+누르기, 다시 그린 악보에서도, 휴대폰
// NODE_PATH=/opt/npm-tools/node_modules node test/pwab.cjs [index.html]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const HTML = 'file://' + path.resolve(process.argv[2] || __dirname + '/../dist/index.html'), SM = __SWR + '/samples/', VRV = __SWR + '/work/vrv/node_modules/verovio/dist/';
const pre = process.env.PRE || '9203ad49', t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch();
  for (const [name, o] of [['PC', { viewport: { width: 1280, height: 800 } }], ['휴대폰', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]]) {
    const ctx = await b.newContext(o), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
    await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
    await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
    await p.goto(HTML); await p.waitForFunction(() => window.__appReady === 'ok');
    await p.setInputFiles('#pdfInput', t);
    await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent) && !document.body.classList.contains('welcome'), null, { timeout: 150000 }); await p.waitForTimeout(1500);
    await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
    const AB = () => p.evaluate(() => window.__ab()), msg = () => p.evaluate(() => document.getElementById('msg').textContent);
    // 363번: [구간 고르기]는 연주 막대 [⟲ 구간 반복] 옆(휴대폰은 서랍 안)
    const pickBtn = async () => { if (name !== 'PC' && !(await p.isVisible('#abPick'))) { await p.click('#dockMore'); await p.waitForTimeout(250); } await p.click('#abPick'); };
    ok(name + ': [구간 고르기]는 연주 막대 안 [구간 반복] 옆', await p.evaluate(() => { const a = document.getElementById('abPick'); return !!a.closest('#dock') && a.previousElementSibling && a.previousElementSibling.id === 'dockLoop'; }));
    if (name === 'PC') {
      ok('PC: [구간 고르기] 보임', await p.isVisible('#abPick'));
      ok('PC 1280: 도구 줄 한 줄([보기 설정]이 첫 단추와 같은 높이)', await p.evaluate(() => Math.abs(document.getElementById('svMore').getBoundingClientRect().top - document.getElementById('svPartBtn').getBoundingClientRect().top) < 8));
      ok('PC 1280: 연주 막대 한 줄', await p.evaluate(() => { const r = [...document.querySelector('.dock-row').children].filter(e => e.offsetParent).map(e => e.getBoundingClientRect()); return Math.max(...r.map(x => x.top)) - Math.min(...r.map(x => x.top)) < 20; }));
    } else ok('휴대폰: 서랍을 닫으면 안 보임', !(await p.isVisible('#abPick')));
    await pickBtn(); await p.waitForTimeout(200);
    if (name !== 'PC') ok('휴대폰: 누르면 서랍이 닫혀 악보가 보임', await p.evaluate(() => !document.getElementById('dock').classList.contains('dm-open')));
    ok(name + ': 누르면 고르는 중', (await AB()).pick === 'ab' && (await p.getAttribute('#abPick', 'aria-pressed')) === 'true' && /첫 마디/.test(await msg()), await msg());
    await p.evaluate(() => window.__barClick(12)); await p.waitForTimeout(400);
    let a = await AB();
    ok(name + ': A = 12마디, 노란 테두리', a.a === 12 && a.marks >= 1 && a.pick === 'ab' && /A: 12마디/.test(await msg()), JSON.stringify(a));
    await p.evaluate(() => window.__barClick(8)); await p.waitForTimeout(400); a = await AB();
    ok(name + ': B를 앞 마디로 눌러도 8~12마디 + 구간 반복', a.from === 8 && a.to === 12 && a.loop && a.pick === null && a.marks === 0 && (await p.getAttribute('#dockLoop', 'aria-pressed')) === 'true', JSON.stringify(a));
    // Esc 취소
    await pickBtn(); await p.evaluate(() => window.__barClick(30)); await p.keyboard.press('Escape'); await p.waitForTimeout(200); a = await AB();
    ok(name + ': Esc → 취소(구간 그대로)', a.pick === null && a.marks === 0 && a.from === 8 && a.to === 12, JSON.stringify(a));
    if (name === 'PC') {
      // 재생 중 고르기 → A부터 되풀이
      await p.click('#playBtn'); await p.waitForFunction(() => /마디/.test(document.getElementById('nowText').textContent), null, { timeout: 60000 }); await p.waitForTimeout(800);
      await pickBtn(); await p.evaluate(() => { window.__barClick(20); window.__barClick(22); });
      await p.waitForFunction(() => { const m = /(\d+)\s*마디/.exec(document.getElementById('nowText').textContent); return m && +m[1] >= 20 && +m[1] <= 22; }, null, { timeout: 60000 }).catch(() => {});
      const now = await p.textContent('#nowText'); a = await AB();
      ok('PC: 재생 중이면 A(20마디)부터 바로 되풀이', a.from === 20 && a.to === 22 && /\b2[0-2]\s*마디/.test(now), now + ' ' + JSON.stringify(a));
      await p.click('#playBtn'); await p.waitForTimeout(300);
      // Shift+누르기
      await p.evaluate(() => window.__barClick(40)); await p.waitForTimeout(300); await p.evaluate(() => window.__barClick(44, { shiftKey: true })); await p.waitForTimeout(400); a = await AB();
      ok('PC: 마디를 누른 뒤 Shift+누르기 → 40~44', a.from === 40 && a.to === 44 && a.loop, JSON.stringify(a));
      if (await p.evaluate(() => !!document.getElementById('dock') && /재생|일시/.test(document.getElementById('playBtn').getAttribute('aria-label') || ''))) {}
      await p.click('#barsStopBtn').catch(() => {});
      // 다시 그린 악보
      await p.click('#viewRec'); await p.waitForFunction(() => document.querySelectorAll('#recWrap svg g.measure').length > 5, null, { timeout: 90000 }); await p.waitForTimeout(800);
      await pickBtn(); await p.evaluate(() => window.__barClick(5)); await p.waitForTimeout(400); a = await AB();
      ok('PC: 다시 그린 악보에서도 A 표시', a.a === 5 && a.marks >= 1, JSON.stringify(a));
      await p.evaluate(() => window.__barClick(6)); await p.waitForTimeout(300); a = await AB();
      ok('PC: 다시 그린 악보 5~6', a.from === 5 && a.to === 6, JSON.stringify(a));
    } else {
      await pickBtn(); await p.evaluate(() => { window.__barClick(3); window.__barClick(3); }); await p.waitForTimeout(400); a = await AB();
      ok('휴대폰: 같은 마디 두 번 = 그 한 마디', a.from === 3 && a.to === 3 && a.loop, JSON.stringify(a));
      ok('휴대폰: 서랍 손잡이에 반복 표시', /⟲ 3마디 반복/.test(await p.textContent('#dockMoreLab')), await p.textContent('#dockMoreLab'));
    }
    ok(name + ' 페이지 오류 0', !errs.length, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }
  await b.close(); console.log(fail ? 'FAILS ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
