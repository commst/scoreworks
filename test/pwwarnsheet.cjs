const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 악보로 보기 [⚠ 경고 n] 시험(197번): NODE_PATH=/opt/npm-tools/node_modules node test/pwwarnsheet.cjs [접두어]
//  휴대폰: 악보로 보기에서 단추가 보이고 누르면 경고 창(모든 경고 마디, 붉은 줄), [마디로]를 누르면 창이 닫힘. 컴퓨터: 345번부터 휴대폰처럼 목록 숨김, [검토] 창에 [⚠ 경고]
const { chromium, devices } = require('playwright'); const fs = require('fs');
const pre = process.argv[2] || '2bc31eef', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
const HTML = 'file://' + require('path').resolve(process.env.HTML || __dirname + '/../dist/index.html');
const open = async (b, opt) => { const p = await (await b.newContext(opt)).newPage(); await p.addInitScript(() => { try { if (localStorage.getItem('hapju-warnopen') == null) localStorage.setItem('hapju-warnopen', '1'); } catch (e) {} }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
  await p.goto(HTML); await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => document.querySelectorAll('#lineList .lcard').length >= 1 && /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(1500); return { p, errs }; };
(async () => { const b = await chromium.launch();
  { const { p, errs } = await open(b, { ...devices['iPhone 13'] });
    await p.evaluate(() => { const v = [...document.querySelectorAll('button')].find(x => /악보로 보기/.test(x.textContent) && x.offsetParent); if (v) v.click(); }); await p.waitForTimeout(1500);
    ok('악보로 보기 중', await p.evaluate(() => document.body.classList.contains('sv-mode')));
    ok('경고 목록 숨김', !(await p.isVisible('#warnList')));
    ok('휴대폰: [확인 n]은 닫힌 [보기 설정] 안(364번)', !(await p.isVisible('#svRev')));
    await p.click('#svMore'); await p.waitForTimeout(300);   // 364번: 휴대폰은 [보기 설정 ▾]을 펴야 보임
    ok('[검토 n] 보임·수', await p.isVisible('#svRev') && /확인 \d+/.test(await p.textContent('#svRev')), await p.textContent('#svRev'));   // 248번: 경고는 [검토] 창 안
    ok('화면 폭 넘침 없음', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), await p.evaluate(() => document.documentElement.scrollWidth + '/' + innerWidth));   // 248번: 정보 줄 긴 글이 폭을 넓히던 것
    await p.click('#svRev'); await p.waitForTimeout(300); await p.screenshot({ path: '/tmp/revpop-phone.png' }); ok('[검토] 창이 화면 안', await p.evaluate(() => document.getElementById('svRevPop').getBoundingClientRect().right <= document.documentElement.clientWidth));
    ok('[⚠ 경고] 보임', await p.isVisible('#svWarn'), await p.textContent('#svWarn'));
    await p.click('#svWarn'); await p.waitForTimeout(400);
    ok('[검토] 창 닫힘', !(await p.isVisible('#svRevPop')));
    const r = await p.evaluate(() => ({ rows: document.querySelectorAll('.warn-dlg .msg').length, bad: document.querySelectorAll('.warn-dlg .msg.bad').length, n: document.getElementById('svWarnN').textContent }));
    ok('창: 경고 마디 모두', r.rows > 0 && String(r.rows) === r.n, JSON.stringify(r));
    await p.screenshot({ path: '/tmp/warnsheet-phone.png' });
    await p.locator('.warn-dlg .msg .wgo button').first().click(); await p.waitForTimeout(800);
    ok('[마디로] 누르면 창 닫힘', !(await p.$('.warn-dlg')));
    ok('페이지 오류 없음', !errs.length, errs.join(' | ')); }
  { const { p } = await open(b, { viewport: { width: 1366, height: 900 } });
    await p.evaluate(() => { const v = [...document.querySelectorAll('button')].find(x => /악보로 보기/.test(x.textContent) && x.offsetParent); if (v) v.click(); }); await p.waitForTimeout(1500);
    ok('컴퓨터: 경고 목록도 숨김(345번 — [검토 ▾] 창으로)', !(await p.isVisible('#warnList')));
    await p.click('#svRev'); await p.waitForTimeout(300); await p.screenshot({ path: '/tmp/revpop-pc.png' });
    ok('컴퓨터: [검토] 창에 경고·겹쳐 보기', await p.isVisible('#svWarn') && await p.isVisible('#svOver'));
    await p.keyboard.press('Escape'); await p.waitForTimeout(200); ok('Esc로 닫힘', !(await p.isVisible('#svRevPop'))); }
  await b.close(); console.log(fail ? `${fail}개 실패` : 'ALL OK'); process.exit(fail ? 1 : 0); })();
