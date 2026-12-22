const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// MusicXML 겹쳐 보기 + 음 고치기 시험(185번): 고친 뒤 동그라미를 다시 그리는지. NODE_PATH=/opt/npm-tools/node_modules node test/pwovedit.cjs  (UP=♯ DN=♭이면 반음은 동그라미에 안 나타나 FAIL이 정상)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const pre = process.env.PRE || '985e95bb', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
(async () => { const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); p.on('console', m => { if (m.type() === 'warning' || m.type() === 'error') console.log('console:', m.text().slice(0, 200)); });
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.goto('file://' + path.resolve(__dirname, '../dist/index.html')); await p.waitForFunction(() => window.__appReady === 'ok');
  await p.setInputFiles('#pdfInput', t); await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 });
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  await p.click('#viewScore'); await p.waitForTimeout(2000);
  await p.evaluate(() => { const c = document.getElementById('svOver'); c.checked = true; c.dispatchEvent(new Event('change')); }); await p.waitForTimeout(2000);
  // 337번: 쪽 그림은 보이는 곳부터 그려져 동그라미도 쪽마다 늘어남 — 고친 음이 있는 쪽(PG)의 동그라미만 견줌(예전에는 늦게 그려진 다른 쪽 동그라미 404개를 '생김'으로 셌음)
  let PG = null; const pgOf = e => { const d = e.closest('[data-page],[data-panel]'); return d ? (d.dataset.panel != null ? 'p' + d.dataset.panel : d.dataset.page) : ''; };
  const dots = () => p.evaluate(([PG, f]) => { const pgOf = eval(f); return [...document.querySelectorAll('.sv-ovn')].filter(e => PG == null || pgOf(e) === PG).map(e => e.className + '@' + e.style.left + ',' + e.style.top); }, [PG, pgOf.toString()]);
  { const a = await dots(); ok(a.length > 0, '겹쳐 보기 동그라미 ' + a.length + ' (빨강 ' + a.filter(x => /bad|miss/.test(x)).length + ')'); }
  const K = +(process.env.K || 6), UP = process.env.UP || '↑8', DN = process.env.DN || '↓8';
  await p.locator('.sv-ovn').nth(K).scrollIntoViewIfNeeded(); await p.waitForTimeout(2500);   // 그 둘레 쪽 그림·동그라미가 다 그려지게
  PG = await p.locator('.sv-ovn').nth(K).evaluate((e, f) => eval(f)(e), pgOf.toString());
  const d0 = await dots(); ok(d0.length > 0, '그 쪽(' + PG + ') 동그라미 ' + d0.length);
  const box2 = await p.locator('.sv-ovn').nth(K).boundingBox();
  // 337번: [편집]을 켜면 인식 악보 보기로 바뀌므로(220·327번) 원본 악보로 돌아온 뒤 그 동그라미 자리를 다시 재서 누름
  await p.click('#svEdit'); await p.waitForTimeout(800); await p.evaluate(() => document.getElementById('viewScore').click()); await p.waitForTimeout(1500);
  { const l = p.locator('.sv-ovn').nth(K); await l.scrollIntoViewIfNeeded(); await p.waitForTimeout(800); const bx = await l.boundingBox(); await p.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2); } await p.waitForTimeout(800);
  ok(!!(await p.evaluate(() => window.__ed.sel())), '편집: 동그라미 자리 음을 누르면 그 음을 고름');
  const nBtn = await p.evaluate(u => [...document.querySelectorAll('button')].filter(x => x.textContent === u && x.offsetParent).length, UP); ok(nBtn > 0, '고치기 창 ' + UP + ' 단추 ' + nBtn);
  await p.evaluate(u => [...document.querySelectorAll('button')].find(x => x.textContent === u && x.offsetParent).click(), UP); await p.waitForTimeout(2000);
  const d1 = await dots(); const gone = d0.filter(x => !d1.includes(x)), added = d1.filter(x => !d0.includes(x));
  ok(gone.length + added.length > 0, UP + ' 뒤 동그라미 바뀜: 빠짐 ' + gone.length + ' 생김 ' + added.length + ' | ' + gone.slice(0, 2).join(' ') + ' → ' + added.slice(0, 2).join(' '));
  await p.evaluate(u => [...document.querySelectorAll('button')].find(x => x.textContent === u && x.offsetParent).click(), DN); await p.waitForTimeout(2000);
  const d2 = await dots(); ok(JSON.stringify(d2.slice().sort()) === JSON.stringify(d0.slice().sort()), DN + '으로 되돌리면 처음 동그라미로');
  await p.screenshot({ path: '/tmp/pwovedit.png' });
  ok(!errs.length, '페이지 오류 없음 ' + errs.join(' | '));
  console.log(fail ? 'FAIL ' + fail : 'ALL OK'); await b.close(); process.exit(fail ? 1 : 0); })();
