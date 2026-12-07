// 264번 시험: 휴대폰은 음 편집을 막음([연습|편집] 스위치 숨김, body.no-edit), 태블릿·PC(좁힌 창 포함)는 그대로
// NODE_PATH=/opt/npm-tools/node_modules node test/pwnoedit.cjs [index.html]
const { chromium, devices } = require('playwright'); const path = require('path');
const HTML = 'file://' + path.resolve(process.argv[2] || __dirname + '/../dist/index.html');
const CASES = { 'iPhone 13': [{ ...devices['iPhone 13'] }, true], 'iPhone 13 가로': [{ ...devices['iPhone 13 landscape'] }, true], 'Galaxy S9+': [{ ...devices['Galaxy S9+'] }, true],
  'iPad Mini': [{ ...devices['iPad Mini'] }, false], 'iPad Pro 11 가로': [{ ...devices['iPad Pro 11 landscape'] }, false],
  'PC': [{ viewport: { width: 1440, height: 900 } }, false], 'PC 좁힌 창': [{ viewport: { width: 420, height: 800 } }, false] };
(async () => {
  const b = await chromium.launch(); let fail = 0;
  for (const [n, [opt, blocked]] of Object.entries(CASES)) {
    const ctx = await b.newContext(opt), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/cdn\.jsdelivr\.net|api\.github\.com|raw\.githubusercontent/, r => r.abort());
    await p.goto(HTML); await p.waitForTimeout(1200);
    const r = await p.evaluate(() => ({ cls: document.body.classList.contains('no-edit'), disp: getComputedStyle(document.getElementById('svModes')).display }));
    const good = r.cls === blocked && (r.disp === 'none') === blocked && !errs.length;
    if (!good) fail++; console.log((good ? 'ok   ' : 'FAIL ') + n + ' 편집 ' + (blocked ? '막힘' : '됨') + ' ' + JSON.stringify(r) + (errs.length ? ' 오류: ' + errs[0] : ''));
    await ctx.close();
  }
  await b.close(); console.log(fail ? `실패 ${fail}` : '모두 통과'); process.exit(fail ? 1 : 0);
})();
