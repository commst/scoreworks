const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리 — 맥 등은 SW_ROOT로 바꿈
// 254번 시험(사용자 문제점 6): [문제점 신고하기] 창에서 글 칸을 누른 채 끌어 창 바깥에서 놓아도 창이 닫히지 않음(적은 글 그대로),
// 바깥(뒤판)을 그냥 누르면 예전처럼 닫힘. 마디 음 수정 창(openEditor)도 같음
// NODE_PATH=/opt/npm-tools/node_modules node test/pwdlgdrag.cjs
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const SM = __SWR + '/samples/', t = '/tmp/pick-9203ad49.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith('9203ad49')), t);
const HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.goto(HTML); await p.waitForTimeout(800);
  const open = () => p.evaluate(() => !!document.querySelector('.edit-back .rep-dlg'));
  await p.click('#helpBtn'); await p.waitForTimeout(300); await p.click('#reportBtn3'); await p.waitForTimeout(400);   // 347번: 신고는 사용법 창 머리
  ok('신고 창 열림', await open());
  await p.fill('#repBody', '시험 글 — 끌어도 남아야 함'); await p.waitForTimeout(100);
  const ta = await p.evaluate(() => { const r = document.getElementById('repBody').getBoundingClientRect(); return [r.left + 20, r.top + 10]; });
  // 글 칸에서 눌러 창 바깥(왼쪽 위 모서리 뒤판)까지 끌어 놓기
  await p.mouse.move(ta[0], ta[1]); await p.mouse.down();
  for (let i = 1; i <= 10; i++) await p.mouse.move(ta[0] - (ta[0] - 5) * i / 10, ta[1] - (ta[1] - 5) * i / 10);
  await p.mouse.up(); await p.waitForTimeout(400);
  ok('글 칸에서 끌어 바깥에 놓아도 창이 남음', await open());
  ok('  적은 글 그대로', (await p.evaluate(() => (document.getElementById('repBody') || {}).value)) === '시험 글 — 끌어도 남아야 함');
  // 창 안 다른 곳(제목)에서 눌러 바깥에서 놓기
  const h = await p.evaluate(() => { const r = document.getElementById('repTitle').getBoundingClientRect(); return [r.left + 10, r.top + 5]; });
  await p.mouse.move(h[0], h[1]); await p.mouse.down(); await p.mouse.move(8, 8, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300);
  ok('제목에서 끌어 바깥에 놓아도 창이 남음', await open());
  // 뒤판을 그냥 누르면 닫힘
  await p.mouse.click(8, 8); await p.waitForTimeout(300);
  ok('바깥을 누르면 닫힘(예전대로)', !(await open()));
  // 마디 음 수정 창도
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(800); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); window.__openEditor(10); });
  await p.waitForTimeout(500);
  const ed = () => p.evaluate(() => !!document.querySelector('.edit-back .edit-dlg[aria-label$="음 수정"]'));
  ok('음 수정 창 열림', await ed());
  const d = await p.evaluate(() => { const r = document.querySelector('.edit-back .edit-dlg h2').getBoundingClientRect(); return [r.left + 10, r.top + 5]; });
  await p.mouse.move(d[0], d[1]); await p.mouse.down(); await p.mouse.move(8, 8, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300);
  ok('음 수정 창: 끌어 바깥에 놓아도 남음', await ed());
  await p.mouse.click(8, 8); await p.waitForTimeout(300);
  ok('음 수정 창: 바깥을 누르면 닫힘', !(await ed()));
  ok('페이지 오류 0', !errs.length, errs.slice(0, 2).join(' | '));
  await b.close();
  console.log(fail ? `FAILED ${fail}` : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
