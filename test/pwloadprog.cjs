const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리 — 맥 등은 SW_ROOT로 바꿈
// 305번: 악보 불러오기 진행 막대 — 총보·파트보를 읽는 동안 화면 위에 막대가 뜨고(0→100%로 앞으로만), 다 읽으면 사라짐
// NODE_PATH=/opt/npm-tools/node_modules node test/pwloadprog.cjs [index.html]
const { chromium } = require('playwright'); const fs = require('fs');
const html = require('path').resolve(process.argv[2] || 'dist/index.html'), SM = process.env.SAMPLES || __SWR + '/samples/';
const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
const FULL = pick('61c75dd1'), P1 = pick('031413dc'), P2 = pick('b181d587');   // 소나기 총보, 소나기 대금·소금
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => { const b = await chromium.launch();
 for (const [name, vp] of [['desktop', { width: 1280, height: 860 }], ['phone', { width: 390, height: 844 }]]) {
  const ctx = await b.newContext({ viewport: vp, hasTouch: name === 'phone' }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.goto('file://' + html); await p.waitForFunction(() => window.__appReady === 'ok');
  const watch = () => p.evaluate(() => { window.__lp = []; const el = document.getElementById('loadProg');
    new MutationObserver(() => window.__lp.push({ v: !el.hidden, n: +el.getAttribute('aria-valuenow'), t: document.getElementById('loadProgText').textContent })).observe(el, { attributes: true, subtree: true, childList: true, characterData: true }); });
  const check = async what => {
    const lp = await p.evaluate(() => window.__lp), vis = lp.filter(x => x.v);
    let mono = true; for (let i = 1; i < vis.length; i++) if (vis[i].n < vis[i - 1].n && vis[i - 1].v) mono = false;
    const texts = [...new Set(vis.map(x => x.t.replace(/\d+/g, '#')))];
    ok(vis.length > 3 && mono && vis.some(x => x.n >= 90), `${name} ${what}: 막대가 보이고 앞으로만 감 (${vis.length}번, 최대 ${Math.max(...vis.map(x => x.n))}%) ${texts.join(' / ').slice(0, 160)}`);
    ok(await p.evaluate(() => document.getElementById('loadProg').hidden), `${name} ${what}: 다 읽으면 막대 숨김`);
  };
  await watch();
  await p.setInputFiles('#pdfInput', FULL);
  await p.waitForFunction(() => !document.getElementById('loadProg').hidden && +document.getElementById('loadProg').getAttribute('aria-valuenow') > 5, null, { timeout: 60000 });
  if (name === 'desktop') await p.screenshot({ path: '/tmp/loadprog-' + name + '.png' });
  await p.waitForFunction(fn => window.__st.fileName === fn && /읽었습니다/.test(document.getElementById('fileInfo').textContent), 'pick-61c75dd1.pdf', { timeout: 180000 });
  await p.waitForTimeout(300); await check('총보');
  await watch();
  await p.setInputFiles('#partsInput', [P1, P2]);
  await p.waitForFunction(() => (window.__st.parts || []).length === 2, null, { timeout: 120000 }); await p.waitForTimeout(300);
  await check('파트보 둘');
  ok(errs.length === 0, name + ' 페이지 오류 0 ' + errs.slice(0, 2).join(' | '));
  await ctx.close(); }
 await b.close(); console.log(fails ? `FAILED ${fails}` : 'ALL OK'); })();
