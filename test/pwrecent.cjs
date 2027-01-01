const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 354번 시험(기능 ②): 최근 연 악보 — 두 악보를 차례로 열면 목록에 둘, 새 탭 첫 화면은 [지난번 악보 다시 열기] + 목록(그 밖의 것),
// 목록을 눌러 다시 열기, [악보 파일] 창에는 지금 연 것 빼고, ✕로 목록에서 빼기. 배포본(index.html)을 commst.github.io 주소로 띄움
// NODE_PATH=/opt/npm-tools/node_modules node test/pwrecent.cjs
const { chromium } = require('playwright'); const fs = require('fs');
const SM = process.env.SAMPLES || __SWR + '/samples/'; const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
const A = pick('9203ad49'), B = pick('1aeefe07');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => { const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } });
  const errs = [];
  const newPage = async () => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
    await p.route(/^https:\/\/(?!cdn\.jsdelivr|commst\.github\.io).*/, r => r.abort());
    await p.route('https://commst.github.io/scoreworks/**', r => { const f = r.request().url().split('/scoreworks/')[1].split('?')[0] || 'index.html'; const fp = __SWR + '/scoreplay/' + f; return fs.existsSync(fp) ? r.fulfill({ path: fp }) : r.fulfill({ status: 404, body: '' }); });
    await p.addInitScript(() => localStorage.setItem('hapju-start-guide', '1')); await p.goto('https://commst.github.io/scoreworks/'); await p.waitForFunction(() => window.__appReady === 'ok'); return p; };
  const loaded = (p, n) => p.waitForFunction(n => document.querySelectorAll('#lineList .lcard').length >= 2 && /읽었습니다/.test(document.getElementById('fileInfo').textContent) && !document.body.classList.contains('welcome') && !/읽는 중/.test(document.getElementById('tbSongName').textContent + document.getElementById('fileInfo').textContent) && (!n || document.getElementById('fileName').textContent.includes(n)), n, { timeout: 150000 });
  const song = p => p.evaluate(() => document.getElementById('tbSongName').textContent.trim());
  const rows = p => p.evaluate(() => { const box = document.getElementById('lvRecent'); return { vis: !box.hidden && box.checkVisibility(), t: [...document.querySelectorAll('#recentList .rc-t')].map(e => e.textContent) }; });
  let p = await newPage();
  ok(!(await rows(p)).vis, '처음: 최근 연 악보 없음');
  await p.setInputFiles('#pdfInput', A); await loaded(p, 'pick-9203ad49'); await p.waitForTimeout(1500); const tA = await song(p);
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  await p.click('#filesBtn'); await p.waitForTimeout(300);
  await p.setInputFiles('#pdfInput', B); await loaded(p, 'pick-1aeefe07'); await p.waitForTimeout(1500); const tB = await song(p);
  const L = await p.evaluate(() => window.__recent());
  ok(L.length === 2 && L[0] === tB && L[1] === tA, '두 악보를 열면 목록에 둘(새 것이 앞) ' + JSON.stringify(L));
  // 새 탭: 첫 화면
  const q = await newPage(); await q.waitForTimeout(1000);
  const r1 = await rows(q), rb = await q.evaluate(() => ({ vis: !document.getElementById('resumeBtn').hidden, t: document.getElementById('resumeBtn').textContent }));
  ok(rb.vis && rb.t.includes(tB) && r1.vis && r1.t.length === 1 && r1.t[0] === tA, '새 탭 첫 화면: [지난번 악보 다시 열기] B + 목록 A ' + JSON.stringify([rb, r1]));
  await q.click('#recentList .rc-open'); await loaded(q, 'pick-9203ad49'); await q.waitForTimeout(1200);
  ok((await song(q)) === tA, '목록을 누르면 그 악보가 열림 ' + (await song(q)));
  await q.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  await q.click('#filesBtn'); await q.waitForTimeout(600);
  const r2 = await rows(q);
  ok(r2.vis && r2.t.length === 1 && r2.t[0] === tB, '[악보 파일] 창: 지금 연 것 빼고 ' + JSON.stringify(r2));
  ok((await q.evaluate(() => window.__recent()))[0] === tA, '다시 연 것이 목록 맨 앞');
  await q.click('#recentList .rc-x'); await q.waitForTimeout(600);
  const r3 = await rows(q), L3 = await q.evaluate(() => window.__recent());
  ok(!r3.vis && L3.length === 1 && L3[0] === tA, '✕ → 목록에서 빠짐 ' + JSON.stringify(L3));
  ok(!errs.length, '페이지 오류 0 ' + errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fails ? 'FAILS ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
