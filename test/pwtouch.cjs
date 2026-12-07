const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 269번 시험(6단계 태블릿): 손가락으로 음 길게 눌러 끌기 — 위로 끌면 높이, 옆으로 끌면 옮기기, 그냥 밀면 스크롤(음은 그대로), 길게 누르기만 하면 고르기
// NODE_PATH=$NPM_TOOLS/node_modules node test/pwtouch.cjs [접두어]
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path');
const pre = process.argv[2] || '9203ad49', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/', HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ ...devices['iPad Pro 11 landscape'] });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.addInitScript(() => { try { localStorage.setItem('hapju-layout', JSON.stringify({ mode: 'push', side: false })); } catch (e) {} });
  await p.goto(HTML); await p.waitForTimeout(800);
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(800); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  const drawn = () => p.waitForFunction(() => { const s = window.__recState(); return s.chunks.length && s.chunks[s.chunks.length - 1][1] >= s.nbars && s.chunks.every(c => c[2] === c[1] - c[0]); }, null, { timeout: 180000 });
  await p.click('#viewRec'); await p.waitForTimeout(300);
  await p.click('#svEdit'); await p.waitForTimeout(500); await drawn(); await p.waitForTimeout(800);
  ok('태블릿에서 편집 켜짐', await p.evaluate(() => document.body.classList.contains('ed-mode')));
  const cdp = await ctx.newCDPSession(p);
  const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1, radiusX: 4, radiusY: 4, force: 1 }] });
  const evs = k => p.evaluate(k => window.__ed.evs('0', k), k);
  const K = 114, ID = 'n0_0_114_R0';
  const head = async id => { await p.evaluate(id => document.querySelector(`#recWrap g.note[data-id^="${id}_"]`).scrollIntoView({ block: 'center' }), id); await p.waitForTimeout(500); return p.evaluate(id => { const el = document.querySelector(`#recWrap g.note[data-id^="${id}_"]`), h = el.querySelector('.notehead') || el, r = h.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.height]; }, id); };
  const e0 = await evs(K), m0 = e0.find(e => e[2] === 'R' && !e[6])[3][0];
  // ① 빠르게 밀기 → 스크롤, 음 그대로
  let [x, y] = await head(ID);
  const sc0 = await p.evaluate(() => { let s = document.getElementById('recWrap'); while (s && s.scrollHeight <= s.clientHeight + 2) s = s.parentElement; return s ? (s === document.body || s === document.documentElement ? scrollY : s.scrollTop) : scrollY; });
  await touch('touchStart', x, y); for (let i = 1; i <= 8; i++) { await touch('touchMove', x, y - i * 15); await p.waitForTimeout(16); } await touch('touchEnd'); await p.waitForTimeout(800);
  const sc1 = await p.evaluate(() => { let s = document.getElementById('recWrap'); while (s && s.scrollHeight <= s.clientHeight + 2) s = s.parentElement; return s ? (s === document.body || s === document.documentElement ? scrollY : s.scrollTop) : scrollY; });
  ok('① 그냥 밀면 스크롤', Math.abs(sc1 - sc0) > 30, `${sc0} → ${sc1}`);
  ok('  음은 그대로', JSON.stringify(await evs(K)) === JSON.stringify(e0));
  // ② 길게 누르기만 → 고르기
  [x, y] = await head(ID);
  await touch('touchStart', x, y); await p.waitForTimeout(500); await touch('touchEnd'); await p.waitForTimeout(700);
  ok('② 길게 누르면 고름', (await p.evaluate(() => window.__ed.sel()))?.id === ID);
  ok('  음은 그대로', JSON.stringify(await evs(K)) === JSON.stringify(e0));
  // ③ 길게 누른 뒤 위로 끌기 → 높이
  let h; [x, y, h] = await head(ID);
  await touch('touchStart', x, y); await p.waitForTimeout(500);
  ok('  든 음 표시·안내', await p.evaluate(() => !!document.querySelector('#recWrap g.note.ed-lift') && !!document.querySelector('.ed-dragtip')));
  const step = Math.max(5, h / 2);
  for (let i = 1; i <= 6; i++) { await touch('touchMove', x, y - i * step * 2 / 6 * 1.0); await p.waitForTimeout(30); }
  const scA = await p.evaluate(() => scrollY);
  await touch('touchEnd'); await p.waitForTimeout(1200);
  const m1 = (await evs(K)).find(e => e[2] === 'R' && !e[6] && e[0] === e0.find(x => x[2] === 'R' && !x[6])[0])[3][0];
  ok('③ 길게 눌러 위로 끌면 높이 올라감', m1 > m0 && m1 - m0 <= 4, `${m0} → ${m1}`);
  ok('  끄는 동안 화면이 구르지 않음', Math.abs((await p.evaluate(() => scrollY)) - scA) < 2);
  await p.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }))); await p.waitForTimeout(1000);
  ok('  되돌리기', JSON.stringify(await evs(K)) === JSON.stringify(e0));
  // ④ 길게 누른 뒤 옆으로 끌기 → 옮기기
  [x, y] = await head(ID);
  await touch('touchStart', x, y); await p.waitForTimeout(500);
  for (let i = 1; i <= 8; i++) { await touch('touchMove', x + i * 12, y); await p.waitForTimeout(30); }
  await touch('touchEnd'); await p.waitForTimeout(1200);
  const e4 = await evs(K);
  ok('④ 길게 눌러 옆으로 끌면 옮김', JSON.stringify(e4) !== JSON.stringify(e0) && e4.some(e => e[5] && e[2] === 'R'), JSON.stringify(e4.filter(e => e[2] === 'R').map(e => [e[0], e[3]])));
  ok('오류 없음', !errs.length, errs.join(' | '));
  await b.close(); console.log(fail ? `FAIL ${fail}` : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
