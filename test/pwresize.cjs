const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리 — 맥 등은 SW_ROOT로 바꿈
// 254번 시험(사용자 문제점 5): 마우스 화면(PC)에서 브라우저 창을 1440px → 390px로 줄여 가며 화면 밖(오른쪽)으로 나가 잘리는 메뉴·단추가 없는지
// (처음 화면·악보를 연 화면·편집 화면). 연습 번호 줄·음표판은 줄을 바꾸고, 600~900px 위 막대에 이력·설명서·신고가 보이는지
// NODE_PATH=/opt/npm-tools/node_modules node test/pwresize.cjs
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
const SM = __SWR + '/samples/'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith('9203ad49')), '/tmp/pick-9203ad49.pdf');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.goto(HTML); await p.waitForTimeout(800);
  const probe = () => p.evaluate(() => {
    const vw = document.documentElement.clientWidth, sw = document.documentElement.scrollWidth, bw = document.body.scrollWidth;
    const wide = [];
    for (const e of document.querySelectorAll('body *')) {
      if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') continue;
      const r = e.getBoundingClientRect(); if (r.width === 0) continue;
      if (r.right > vw + 1 && wide.length < 8) { const cs = getComputedStyle(e); if (cs.visibility === 'hidden') continue; wide.push((e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + [...e.classList].join('.')) + ' r=' + Math.round(r.right) + ' w=' + Math.round(r.width)); }
    }
    return { vw, sw, bw, scrollX: scrollX, wide };
  });
  const sweep = async label => {
    for (const w of [1440, 1280, 1180, 1100, 1024, 980, 940, 901, 900, 860, 820, 768, 700, 640, 600, 560, 520, 480, 420, 390]) {
      await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(350);
      const r = await probe();
      ok(`${label} ${w}px: 화면 밖으로 나간 것 없음`, r.sw <= r.vw + 1 && !r.wide.length, r.wide.slice(0, 4).join(' | '));
      if (label !== 'welcome' && w > 600 && w <= 900) ok(`  ${w}px 위 막대 이력·설명서·신고 보임`, await p.evaluate(() => ['histBtn', 'manualBtn', 'reportBtn'].every(id => { const e = document.getElementById(id); return e && e.offsetWidth > 0; })));
    }
  };
  await sweep('welcome');
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.setInputFiles('#pdfInput', '/tmp/pick-9203ad49.pdf');
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(1500); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  await sweep('loaded');
  await p.click('#svEdit').catch(() => {}); await p.waitForTimeout(1500);
  await p.evaluate(() => { const x = document.getElementById('edTips'); if (x) x.hidden = true; });
  await sweep('edit');
  await b.close();
  console.log(fail ? `FAILED ${fail}` : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
