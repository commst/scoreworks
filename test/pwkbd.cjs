const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 265번 시험: 자판으로 음 넣기(뮤즈스코어 방식) — N 넣기 모드 커서, C~B 음·커서 넘김, Shift+글자 화음, 0 쉼표, 마디 넘김 붙임줄(되돌리기 한 번), T 붙임줄, ← → 커서
// NODE_PATH=$NPM_TOOLS/node_modules node test/pwkbd.cjs [접두어]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const pre = process.argv[2] || '9203ad49', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/', HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.goto(HTML); await p.waitForTimeout(800);
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(800); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  const drawn = () => p.waitForFunction(() => { const s = window.__recState(); return s.chunks.length && s.chunks[s.chunks.length - 1][1] >= s.nbars && s.chunks.every(c => c[2] === c[1] - c[0]); }, null, { timeout: 180000 });
  await p.click('#svEdit'); await p.waitForTimeout(500); await drawn(); await p.waitForTimeout(600);
  const K = 114, ID = 'n0_0_114_R0';
  const evs = k => p.evaluate(k => window.__ed.evs('0', k), k);
  const e0 = await evs(K), t0 = e0.filter(e => e[2] === 'R').sort((a, c) => eval(a[0]) - eval(c[0]))[0][0];
  await p.evaluate(id => window.__ed.select(id), ID); await p.waitForTimeout(500);
  await p.keyboard.press('n'); await p.keyboard.press('4'); await p.waitForTimeout(400);
  ok('N: 넣기 모드 + 커서', await p.evaluate(() => { const c = document.querySelector('.kb-cur'); return window.__ed.pal().mode === 'note' && !!c && !c.hidden && /115마디/.test(c.dataset.label); }), await p.evaluate(() => (document.querySelector('.kb-cur') || {}).dataset?.label));
  for (const k of ['KeyC', 'KeyD', 'KeyE']) { await p.keyboard.press(k); await p.waitForTimeout(700); }
  const fr = s => eval(s), at = (es, tt) => es.find(e => e[2] === 'R' && Math.abs(fr(e[0]) - tt) < 1e-9 && !e[6]);
  let e1 = await evs(K); const T0 = fr(t0), c1 = at(e1, T0), d1 = at(e1, T0 + 1 / 8), x1 = at(e1, T0 + 1 / 4);
  ok('C D E: 8분음표 셋이 차례로', c1 && d1 && x1 && [c1, d1, x1].every(e => e[1] === '1/8' && e[3] && e[3].length === 1), JSON.stringify([c1, d1, x1]));
  ok('  높이: 앞 음에 가까운 옥타브(위로 2도씩)', c1 && d1 && x1 && d1[3][0] - c1[3][0] >= 1 && d1[3][0] - c1[3][0] <= 2 && x1[3][0] - d1[3][0] >= 1 && x1[3][0] - d1[3][0] <= 2, JSON.stringify([c1 && c1[3], d1 && d1[3], x1 && x1[3]]));
  ok('  음 이름 C·D·E(조표 반영 ±1)', c1 && [0, 1, 11].includes(c1[3][0] % 12));
  ok('  마지막 넣은 음을 고름', (await p.evaluate(() => window.__ed.ctx()))?.now?.[0] === (x1 && x1[3][0]));
  await p.keyboard.press('Shift+KeyG'); await p.waitForTimeout(700);
  e1 = await evs(K); const x2 = at(e1, T0 + 1 / 4);
  ok('Shift+G: 방금 넣은 음 위에 화음', x2 && x2[3].length === 2 && x2[3][1] > x2[3][0] && x2[3][1] - x2[3][0] <= 5, JSON.stringify(x2 && x2[3]));
  await p.keyboard.press('Alt+Digit3'); await p.waitForTimeout(700);
  e1 = await evs(K); const x3 = at(e1, T0 + 1 / 4);
  ok('Alt+3: 맨 위 음에서 3도 위 화음', x3 && x3[3].length === 3 && x3[3][2] - x3[3][1] >= 3 && x3[3][2] - x3[3][1] <= 4, JSON.stringify(x3 && x3[3]));
  const curT = () => p.evaluate(() => (document.querySelector('.kb-cur') || {}).dataset?.label);
  const lab0 = await curT();
  await p.keyboard.press('0'); await p.waitForTimeout(700);
  e1 = await evs(K);
  ok('0: 쉼표(그 자리 음 없음) + 커서 넘김', !at(e1, T0 + 3 / 8) && (await curT()) !== lab0, `${lab0} → ${await curT()}`);
  await p.keyboard.press('Control+z'); await p.waitForTimeout(800);
  ok('  Ctrl+Z로 쉼표 되돌림', JSON.stringify(await evs(K)) !== JSON.stringify(e1));
  // 마디 넘김: 커서를 마디 끝 4분음표 앞에 두고 2분음표 → 다음 마디 처음에 붙임줄 음
  await p.evaluate(id => window.__ed.select(id), ID); await p.waitForTimeout(400);
  const n114 = (await evs(K)).filter(e => e[2] === 'R' && !e[6]).sort((a, c) => fr(a[0]) - fr(c[0]));
  const last = n114[n114.length - 1];
  await p.evaluate(([K, ord]) => window.__ed.select('n0_0_' + K + '_R' + ord), [K, n114.length - 1]); await p.waitForTimeout(400);
  await p.keyboard.press('Escape'); await p.keyboard.press('n'); await p.waitForTimeout(200);
  await p.keyboard.press('1'); await p.waitForTimeout(200);
  const e115a = await evs(K + 1);
  await p.keyboard.press('KeyA'); await p.waitForTimeout(1000);
  const e115b = await evs(K + 1), tie = e115b.find(e => e[2] === 'R' && fr(e[0]) === 0 && e[6]);
  ok('마디를 넘는 길이: 다음 마디 처음에 붙임줄로 이어 넣음', !!tie, JSON.stringify(e115b.slice(0, 3)));
  ok('  커서가 다음 마디로', /116마디/.test(await curT()), await curT());
  await p.keyboard.press('Control+z'); await p.waitForTimeout(900);
  ok('  Ctrl+Z 한 번에 두 마디 모두', JSON.stringify(await evs(K + 1)) === JSON.stringify(e115a) && (await evs(K)).some(e => e[0] === last[0] && JSON.stringify(e[3]) === JSON.stringify(last[3])));
  // T: 붙임줄 음
  await p.evaluate(id => window.__ed.select(id), ID); await p.waitForTimeout(400);
  await p.keyboard.press('Escape'); await p.keyboard.press('n'); await p.keyboard.press('4'); await p.waitForTimeout(200);
  await p.keyboard.press('KeyF'); await p.waitForTimeout(700); await p.keyboard.press('KeyT'); await p.waitForTimeout(800);
  e1 = await evs(K); const f1 = at(e1, T0), f2 = e1.find(e => e[2] === 'R' && Math.abs(fr(e[0]) - T0 - 1 / 8) < 1e-9 && e[6]);
  ok('T: 같은 높이를 붙임줄로', f1 && f2 && JSON.stringify(f1[3]) === JSON.stringify(f2[3]), JSON.stringify([f1, f2]));
  // ← →
  if (process.env.SHOT) { const r = await p.evaluate(() => { const c = document.querySelector('.kb-cur').getBoundingClientRect(); return [c.left, c.top]; }); await p.screenshot({ path: process.env.SHOT, clip: { x: Math.max(0, r[0] - 300), y: Math.max(0, r[1] - 120), width: 700, height: 300 } }); }
  const l1 = await curT(); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300);
  ok('→: 고른 음에서 다음 음으로(커서도)', (await curT()) !== l1, `${l1} → ${await curT()}`);
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  ok('Esc: 넣기 모드 끝 + 커서 숨김', await p.evaluate(() => window.__ed.pal().mode === 'sel' && (!document.querySelector('.kb-cur') || document.querySelector('.kb-cur').hidden)));
  ok('MusicXML 만들기', (await p.evaluate(() => window.__ed.xml())) > 1000);
  ok('오류 없음', !errs.length, errs.join(' | '));
  await b.close(); console.log(fail ? `FAIL ${fail}` : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
