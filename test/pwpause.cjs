const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
const { chromium } = require((process.env.NPM_TOOLS || '/opt/npm-tools') + '/node_modules/playwright');
const fs = require('fs'); const SM = __SWR + '/samples/'; const pick = p => { const s = SM + fs.readdirSync(SM).find(f => f.startsWith(p)), t = '/tmp/pick-' + p + '.pdf'; fs.copyFileSync(s, t); return t; }   // 한글 파일 이름은 setInputFiles가 올리지 못해 영어 이름으로 복사;
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const p = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'), contentType: 'text/javascript' }));
  await p.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
  await p.goto('file://' + __SWR + '/web/deploy-hapju/index.html#allpanes'); await p.waitForTimeout(800);
  await p.setInputFiles('#pdfInput', pick('b3a31a97')); await p.waitForFunction(() => /마디를 읽었습니다/.test(document.querySelector('#fileInfo').textContent), null, { timeout: 120000 }); await p.waitForTimeout(800);
  const now = () => p.textContent('#nowText');
  await p.evaluate(() => window.__barClick(20)); await p.waitForFunction(() => /20마디/.test(document.querySelector('#nowText').textContent), null, { timeout: 120000 }); await p.waitForTimeout(2500);
  const a = await now(); await p.click('#playBtn'); await p.waitForTimeout(300); const pa = await now();
  await p.waitForTimeout(800); await p.click('#playBtn'); await p.waitForTimeout(700); const r1 = await now();
  console.log('playing', a, '| paused', pa, '| resumed', r1);
  await p.keyboard.press('Space'); await p.waitForTimeout(300); const ps = await now(); await p.keyboard.press('Space'); await p.waitForTimeout(700); console.log('space pause', ps, '| space resume', await now());
  // 연주 중 속도 바꾸기 → 일시정지 → 다시 재생은 그 마디부터(새로 만든 소리)
  await p.$eval('#speed', e => { e.value = 80; e.dispatchEvent(new Event('input', { bubbles: true })); }); await p.waitForTimeout(300); const pc = await now();
  // 속도만 바꾸면 멈추지 않고 그대로 이어 연주한다 (뒤에서 새 속도 소리로 바꿔 끼움)
  if (!/\d+마디 ·/.test(pc) || /일시정지/.test(pc)) { console.log('FAIL speed change paused playback:', pc); process.exitCode = 1; }
  await p.waitForTimeout(4000);
  console.log('after speed change', pc, '| resumed', await now());
  // 정지 단추 → 처음부터
  await p.click('#barsStopBtn'); await p.waitForTimeout(200); console.log('stop', await now()); await p.click('#playBtn'); await p.waitForTimeout(1200); console.log('after stop play', await now());
  await p.click('#playBtn');
  // 360번: 악기 켜고 끄기 → 멈추지 않고 그대로 이어 연주('바꾸는 중…'), 몇 초 뒤 새 소리로 바꿔 끼움(예전에는 일시정지)
  await p.click('#playBtn'); await p.waitForTimeout(1500); await p.locator('.lcard').nth(1).locator('.seg button').last().click(); await p.waitForTimeout(300); const pl = await now();   // 337번: 줄 카드 단추가 [선율|타악|끄기] — [끄기]로 줄을 끔
  await p.waitForFunction(() => /\d+마디 ·/.test(document.querySelector('#nowText').textContent) && !/바꾸는 중|일시정지|만드는/.test(document.querySelector('#nowText').textContent), null, { timeout: 120000 }).catch(() => {}); await p.waitForTimeout(500);
  const rl = await now(); console.log('line toggle', pl, '| swapped', rl);
  if (/일시정지/.test(pl) || !/바꾸는 중/.test(pl) || !/\d+마디 ·/.test(rl) || /바꾸는 중/.test(rl)) { console.log('FAIL line toggle should keep playing, then swap'); process.exitCode = 1; }
  console.log('errs', errs.join(';')); await b.close();
})();
