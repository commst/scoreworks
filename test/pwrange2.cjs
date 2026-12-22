const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
const { chromium } = require((process.env.NPM_TOOLS || '/opt/npm-tools') + '/node_modules/playwright');
const fs = require('fs'); const SM = __SWR + '/samples/'; const pick = p => { const s = SM + fs.readdirSync(SM).find(f => f.startsWith(p)), t = '/tmp/pick-' + p + '.pdf'; fs.copyFileSync(s, t); return t; }   // 한글 파일 이름은 setInputFiles가 올리지 못해 영어 이름으로 복사;
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); const errs = [];
  await ctx.addInitScript(() => { try { if (!localStorage.getItem('hapju-layout')) localStorage.setItem('hapju-layout', JSON.stringify({ mode: 'push', side: true, top: true })); } catch (e) {} });   // 337번: 235번부터 왼쪽 패널이 처음엔 닫혀 [모두 끄기]가 안 보였음
  const open = async () => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'), contentType: 'text/javascript' }));
    await p.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
    await p.goto('file://' + __SWR + '/web/deploy-hapju/index.html'); await p.waitForTimeout(800);
    await p.setInputFiles('#pdfInput', pick('b3a31a97')); await p.waitForFunction(() => /마디를 읽었습니다|하나 이상 켜세요/.test(document.querySelector('#fileInfo').textContent), null, { timeout: 120000 }); await p.waitForTimeout(1200); return p; };
  // 337번: [모두 켜기·끄기]는 접힌 '악기 켜기·끄기' 줄(#quickLines) 안이라 보이지 않을 수 있어 스크립트로 누름
  const rng = async (p, t) => console.log(t, await p.inputValue('#from'), await p.inputValue('#to'), '| save', await p.inputValue('#sFrom'), await p.inputValue('#sTo'));
  let p = await open(); await rng(p, 'load');
  await p.evaluate(() => document.getElementById('allOff').click()); await p.waitForTimeout(1200); await rng(p, 'all off');
  await p.evaluate(() => document.querySelector('.lcard .seg button').click()); await p.waitForTimeout(1000); await rng(p, 'one on');
  await p.evaluate(() => document.getElementById('allOff').click()); await p.waitForTimeout(1500);   // 자동 저장
  p = await open(); await rng(p, 'reopen (saved while all off)'); await p.evaluate(() => document.querySelector('.lcard .seg button').click()); await p.waitForTimeout(1200); await rng(p, 'reopen then one on');
  await p.fill('#from', '5'); await p.dispatchEvent('#from', 'change'); await p.fill('#to', '20'); await p.dispatchEvent('#to', 'change');
  await p.evaluate(() => document.getElementById('allOn').click()); await p.waitForTimeout(1200); await rng(p, 'custom 5-20 then allOn');
  await p.evaluate(() => document.getElementById('allOff').click()); await p.waitForTimeout(800); await p.evaluate(() => document.querySelector('.lcard .seg button').click()); await p.waitForTimeout(1200); await rng(p, 'off/on keeps 5-20');
  { const f = await p.inputValue('#from'), t = await p.inputValue('#to'); const good = f === '5' && t === '20' && !errs.length; console.log(good ? 'ALL OK' : 'FAIL 끄고 켠 뒤에도 고른 범위 5~20이 남아야 함 / 페이지 오류 없어야 함'); if (!good) process.exitCode = 1; }   // 337번: 판정 줄
  console.log('errs', errs.join(';')); await b.close();
})();
