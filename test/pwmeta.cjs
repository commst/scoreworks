const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 268번 시험: 박자·조표 고치기(모든 줄, 다음 바뀜 전까지, 소리 높이 그대로)·악보대로·Ctrl+Z·다시 열어도 남음, [빠르기] → 빠르기 표 줄
// NODE_PATH=$NPM_TOOLS/node_modules node test/pwmeta.cjs [접두어]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const pre = process.argv[2] || '9203ad49', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/', HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('hapju-palmore', '1'); } catch (e) {} });   // 352번: 꾸밈·마디·복사 묶음은 음표판 [더 ▾] 안
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.goto(HTML); await p.waitForTimeout(800);
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(800); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  const drawn = () => p.waitForFunction(() => { const s = window.__recState(); return s.chunks.length && s.chunks[s.chunks.length - 1][1] >= s.nbars && s.chunks.every(c => c[2] === c[1] - c[0]); }, null, { timeout: 180000 });
  await p.click('#svEdit'); await p.waitForTimeout(500); await drawn(); await p.waitForTimeout(600);
  const click = async (id, shift) => { await p.evaluate(id => { const el = document.querySelector(`#recWrap g.note[data-id^="${id}_"]`); el.scrollIntoView({ block: 'center' }); }, id); await p.waitForTimeout(300); const r = await p.evaluate(id => { const el = document.querySelector(`#recWrap g.note[data-id^="${id}_"]`), h = el.querySelector('.notehead') || el, b = h.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, id); if (shift) await p.keyboard.down('Shift'); await p.mouse.click(r[0], r[1]); if (shift) await p.keyboard.up('Shift'); await p.waitForTimeout(500); };
  const evs = k => p.evaluate(k => window.__ed.evs('0', k), k);
  const A = 114, num = A + 1, xml = () => p.evaluate(() => window.__ed.xmlFile());
  const measXml = (x, n) => { const i = x.indexOf(`<measure number="${n}"`), j = x.indexOf('</measure>', i); return x.slice(i, j); };
  const bl = (key, k) => p.evaluate(([key, k]) => window.__ed.barLen(key, k), [key, k]);
  const L0 = await bl('0', A), L1 = await bl('0', A + 1), Lp = await bl('5', A), e0 = await evs(A);
  let nxt = -1; for (let k = A + 1; k < A + 12; k++) if ((await bl('0', k)) !== L0) { nxt = k; break; }
  ok('처음 박자', L0 === '5/4', `${L0} ${L1} 다음 바뀜 ${nxt}`);
  await click(`n0_0_${A}_R0`);
  await p.selectOption('#edPal select.pal-ts', '4/4'); await p.waitForTimeout(1500);
  ok('박자 4/4: 그 마디', (await bl('0', A)) === '1');
  ok('  다음 바뀜 전 마디도', L1 !== L0 || (await bl('0', A + 1)) === '1');
  ok('  다른 줄(장구)도', (await bl('5', A)) === '1', `${Lp} → ${await bl('5', A)}`);
  const mx = measXml(await xml(), num);
  ok('  MusicXML 박자표 4/4', /<time><beats>4<\/beats><beat-type>4<\/beat-type><\/time>/.test(mx), (mx.match(/<time>.*?<\/time>/) || [''])[0]);
  ok('  음은 그대로', JSON.stringify(await evs(A)) === JSON.stringify(e0));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(1500);
  ok('  Ctrl+Z → 5/4', (await bl('0', A)) === '5/4' && (await bl('5', A)) === Lp);
  // 조표: ♮(0)
  const fifths = async () => { const m = measXml(await xml(), num); const x = /<fifths>(-?\d+)<\/fifths>/.exec(m); return x ? +x[1] : null; };
  const f0 = await fifths();
  await click(`n0_0_${A}_R0`);
  await p.selectOption('#edPal select.pal-ks', '2'); await p.waitForTimeout(1500);
  const f1 = await fifths();
  ok('조표 ♯2 → MusicXML fifths 2', f1 === 2, `${f0} → ${f1}`);
  ok('  소리 높이 그대로', JSON.stringify((await evs(A)).map(e => e[3])) === JSON.stringify(e0.map(e => e[3])));
  ok('  조표 칸에 지금 값', await p.evaluate(() => /♯2/.test(document.querySelector('#edPal select.pal-ks').options[0].text)));
  // 다시 열어도 남음
  await p.reload(); await p.waitForTimeout(800);
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 }); await p.waitForTimeout(1500);
  ok('다시 열어도 조표 남음', (await fifths()) === 2);
  await p.click('#svEdit'); await p.waitForTimeout(500); await drawn(); await p.waitForTimeout(600);
  await click(`n0_0_${A}_R0`);
  await p.selectOption('#edPal select.pal-ks', '-'); await p.waitForTimeout(1500);
  ok('[악보대로] → 원래 조표', (await fifths()) === f0);
  // 빠르기
  await click(`n0_0_${A}_R0`); await p.click('#edPal .pal-tempo-b'); await p.waitForTimeout(800);
  ok('[빠르기] → 빠르기 표에 그 마디 줄', await p.evaluate(n => [...document.querySelectorAll('#tempoBody input[aria-label="시작 마디"]')].some(i => +i.value === n), num));
  ok('오류 없음', !errs.length, errs.join(' | '));
  await b.close(); console.log(fail ? `FAIL ${fail}` : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
