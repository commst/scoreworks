const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리 — 맥 등은 SW_ROOT로 바꿈
// 256번 시험(사용자 긴급 제보: 악보를 불러와 재생을 누르면 소리를 새로 만들지 않다가, 설정을 하나 바꿔야 만듦):
// ① 불러온 뒤 재생 → 소리를 만들어 재생(불러온 악보의 마디 수로) ② 미리 만든 소리가 있을 때 저장한 설정을 불러오면 '새로 만들어야 함'이 켜지고
// 재생하면 바뀐 설정으로 새로 만듦 ③ 미리 만드는 중에 스크롤로 그만두게 하면 '새로 만들어야 함'이 남음
// NODE_PATH=/opt/npm-tools/node_modules node test/pwprefresh.cjs [접두어]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const pre = process.argv[2] || '52271c34', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }), p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr)/, r => r.abort());
  const st = () => p.evaluate(() => ({ dirty: window.__st.dirty, rendered: !!window.__st.rendered, playing: window.__st.playing, nbars: window.__st.bars.length, planBars: window.__st.rendered ? window.__st.rendered.plan.barTimes.length : 0, now: document.getElementById('nowText').textContent.slice(0, 30) }));
  await p.goto(HTML); await p.waitForTimeout(800);
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  // ① 불러오자마자 재생
  await p.click('#playBtn');
  await p.waitForFunction(() => window.__st.playing, null, { timeout: 120000 }).catch(() => {});
  let s = await st();
  ok('① 불러온 뒤 재생 → 소리를 만들어 재생', s.playing && s.rendered && s.planBars > 8, JSON.stringify(s));
  await p.click('#playBtn'); await p.waitForTimeout(500);   // 정지
  // ② 설정 저장 → 연습 속도 바꿔 미리 만듦 → 저장한 설정 불러오기 → 새로 만들어야 함
  await p.evaluate(() => document.getElementById('setSaveNow').click()); await p.waitForTimeout(400);
  await p.evaluate(() => { const r = document.getElementById('rangeAll'); if (r) r.click(); const f = document.getElementById('to'); f.value = 20; f.dispatchEvent(new Event('change')); });
  await p.waitForFunction(() => window.__st.rendered && !window.__st.dirty, null, { timeout: 60000 }).catch(() => {});
  await p.waitForTimeout(500);
  const before = await st();
  await p.evaluate(() => document.getElementById('setLoadNow').click()); await p.waitForTimeout(300);
  s = await st();
  ok('② 저장한 설정을 불러오면 "새로 만들어야 함"', s.dirty === true, JSON.stringify({ before, after: s }));
  await p.click('#playBtn');
  await p.waitForFunction(() => window.__st.playing, null, { timeout: 120000 }).catch(() => {});
  s = await st();
  ok('  재생하면 새로 만들어 재생', s.playing && !s.dirty, JSON.stringify(s));
  await p.click('#playBtn'); await p.waitForTimeout(500);
  // ③ 미리 만드는 중 스크롤로 그만둠 → dirty 남음
  await p.evaluate(() => { const f = document.getElementById('to'); f.value = 30; f.dispatchEvent(new Event('change')); });
  await p.waitForFunction(() => !window.__st.dirty && !window.__st.playing, null, { timeout: 30000 }).catch(() => {});   // 미리 만들기가 시작되면 dirty가 꺼짐
  await p.mouse.move(640, 400); for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, 120); await p.waitForTimeout(60); }
  await p.waitForTimeout(800);
  s = await st();
  ok('③ 미리 만들다 스크롤로 그만두면 최신 소리가 아님이 남음(또는 이미 다 만듦)', s.dirty === true || (s.rendered && s.planBars > 0), JSON.stringify(s));
  ok('페이지 오류 0', !errs.length, errs.slice(0, 2).join(' | '));
  await b.close();
  console.log(fail ? `FAILED ${fail}` : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
