const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리 — 맥 등은 SW_ROOT로 바꿈
// 343번 시험: 편집 중 위쪽 접기 — 요약 칩·편집 안내·마디 정보 줄·'설명 보기'가 접히고 [ⓘ 안내]로 펴기(기억), 노트북(1280×800)에서 악보 칸이 넓어짐
// NODE_PATH=$NPM_TOOLS/node_modules node test/pwedfold.cjs [dist/index.html]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const pre = '52271c34', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/', HTML = 'file://' + path.resolve(process.argv[2] || __dirname + '/../dist/index.html');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }), p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(() => { try { localStorage.setItem('hapju-tips-edit', '1'); } catch (e) {} });
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr\.net\/npm\/(pdfjs|verovio))/, r => r.abort());
  await p.goto(HTML); await p.waitForFunction(() => window.__appReady === 'ok', null, { timeout: 30000 });
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(800); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  await p.evaluate(() => document.getElementById('viewRec').click());
  await p.waitForFunction(() => document.querySelectorAll('#recWrap .rec-chunk svg').length > 0, null, { timeout: 90000 });
  const shown = () => p.evaluate(() => { const v = id => { const e = document.getElementById(id) || document.querySelector(id); return !!e && !!e.offsetParent && e.getBoundingClientRect().height > 0; };
    const f = document.getElementById('svEdFold'); return { sum: v('summary'), hint: v('svEditHint'), info: v('svInfo'), help: v('.bars-panel > details.help'), btn: !f.hidden && !!f.offsetParent, txt: f.textContent.trim(), pane: Math.round(document.getElementById('recWrap').getBoundingClientRect().height) }; });
  const a = await shown();
  ok('연습: 마디 정보 보임, [ⓘ 안내] 숨김(요약 칩은 345번부터 늘 감춤)', !a.sum && a.info && !a.btn, JSON.stringify(a));
  await p.evaluate(() => document.getElementById('svEdit').click()); await p.waitForTimeout(800);
  const e = await shown();
  ok('편집: 요약 칩·편집 안내·마디 정보·설명 보기 접힘', !e.sum && !e.hint && !e.info && !e.help && e.btn && e.txt === '안내', JSON.stringify(e));
  ok('편집: 악보 칸 높이 280px 이상(1280×800)', e.pane >= 280, String(e.pane));
  await p.evaluate(() => document.getElementById('svEdFold').click()); await p.waitForTimeout(400);
  const o = await shown();
  ok('[ⓘ 안내] 누르면 폄(편집 안내·마디 정보)', o.hint && o.info && /접기/.test(o.txt) && await p.evaluate(() => localStorage.getItem('hapju-edfold') === '0'), JSON.stringify(o));
  await p.evaluate(() => document.getElementById('svPractice').click()); await p.waitForTimeout(400);
  await p.evaluate(() => document.getElementById('svEdit').click()); await p.waitForTimeout(600);
  const r = await shown();
  ok('편 것은 기억(다시 편집해도 폄)', r.hint && r.info, JSON.stringify(r));
  await p.evaluate(() => document.getElementById('svEdFold').click()); await p.waitForTimeout(400);
  const c = await shown();
  ok('다시 누르면 접힘', !c.hint && !c.info && c.txt === '안내' && await p.evaluate(() => localStorage.getItem('hapju-edfold') === '1'), JSON.stringify(c));
  ok('페이지 오류 없음', !errs.length, errs.join(' | '));
  await b.close(); console.log(fail ? 'FAIL ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
