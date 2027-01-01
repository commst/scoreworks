const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소)
// 277번 시험: 웹 주소 판(가벼운 판 index.html, 약 1.3MB) — 장구·타악 녹음(banks/perc.json)·악기 녹음(banks/*.mp3)을 따로 받아 재생하는지
// NODE_PATH=/opt/npm-tools/node_modules node test/pwsplit.cjs [접두어(기본 프론티어)]
// 앱은 http://sw.test/ 가짜 주소로(Playwright가 저장소 파일을 돌려줌 — file://에서는 따로 받기가 막힘). 둘째 판: perc.json을 막으면 합성음 + 알림
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const pre = process.argv[2] || '9203ad49', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const REPO = path.resolve(__dirname, '..');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
async function run(b, blockPerc) {
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(); const errs = [], got = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.route(/^https:\/\/(api\.github\.com|raw\.githubusercontent\.com)\//, r => r.abort());
  await p.route('http://sw.test/**', r => {
    const u = new globalThis.URL(r.request().url()), f = REPO + u.pathname; got.push(u.pathname);
    if (blockPerc && /perc\.json$/.test(f)) return r.fulfill({ status: 404, body: 'no' });
    const ct = /\.html$/.test(f) ? 'text/html' : /\.m?js$/.test(f) ? 'text/javascript' : /\.json$/.test(f) ? 'application/json' : /\.mp3$/.test(f) ? 'audio/mpeg' : 'application/octet-stream';
    if (fs.existsSync(f) && fs.statSync(f).isFile()) r.fulfill({ path: f, contentType: ct }); else r.fulfill({ status: 404, body: 'no' });
  });
  await p.addInitScript(() => localStorage.setItem('hapju-start-guide', '1')); await p.goto('http://sw.test/index.html'); await p.waitForFunction(() => window.__appReady === 'ok', null, { timeout: 30000 });
  const tag = blockPerc ? '[perc 막음] ' : '';
  if (!blockPerc) {
    ok('가벼운 판 크기 3MB 아래', fs.statSync(REPO + '/index.html').size < 3e6, (fs.statSync(REPO + '/index.html').size / 1e6).toFixed(2) + 'MB');
    ok('녹음이 페이지 안에 없음', !(await p.evaluate(() => !!document.querySelector('script[id^="bank-"]'))));
    await p.waitForFunction(() => document.documentElement.dataset.bankperc === 'ok', null, { timeout: 20000 }).catch(() => {});
    ok('장구·타악 녹음(banks/perc.json)을 처음에 받음', await p.evaluate(() => document.documentElement.dataset.bankperc === 'ok'));
  }
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(800); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  await p.evaluate(() => { for (const i of document.querySelectorAll('#tempoRows input[type=number]')) if (!+i.value) { i.value = 120; i.dispatchEvent(new Event('change', { bubbles: true })); } });
  await p.evaluate(() => { const b = document.getElementById('allOn'); if (b) b.click(); }); await p.waitForTimeout(1500);
  await p.click('#playBtn');
  let playing = false; for (let i = 0; i < 60 && !playing; i++) { await p.waitForTimeout(500); playing = await p.evaluate(() => document.getElementById('playBtn').getAttribute('aria-label') !== '재생' || /재생 중|▶/.test(document.getElementById('nowText') ? document.getElementById('nowText').textContent : '')); }
  await p.waitForTimeout(500);
  const msg = await p.evaluate(() => { const m = document.getElementById('msg'); return m && !m.hidden ? m.textContent : ''; });
  ok(tag + '재생 시작', playing);
  const mp3 = got.filter(x => /banks\/.*\.mp3$/.test(x));
  if (!blockPerc) {
    ok('  고른 악기 녹음만 받음(banks/*.mp3)', mp3.length > 0 && mp3.length < fs.readdirSync(REPO + '/banks').filter(f => f.endsWith('.mp3')).length, mp3.map(x => x.split('/').pop()).join(' '));
    ok('  장구·타악 소리에 녹음이 들어감(꽹과리길게·징)', await p.evaluate(() => { const s0 = window.__st.sounds0; return !!(s0 && s0['꽹과리길게'] && s0['징'] && s0['따약']); }));
    ok('  녹음 못 받음 알림 없음', !/받지 못해/.test(msg), msg.slice(0, 80));
  } else ok(tag + '장구·타악 녹음을 못 받으면 합성음 + 알림', /장구·타악/.test(msg) && /합성음/.test(msg), msg.slice(0, 90));
  ok(tag + '페이지 오류 없음', !errs.length, errs.slice(0, 3).join(' | '));
  await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  await run(b, false); await run(b, true);
  console.log(fail ? `FAIL ${fail}` : 'ALL OK'); await b.close(); process.exit(fail ? 1 : 0);
})();
