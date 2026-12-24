const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 267번 시험: 꾸밈표 — 스타카토·악센트·테누토(자판·단추·범위), 이음줄 넣기·지우기, 셈여림 넣기·지우기, 꺾쇠, MusicXML·화면·재생 크기, 되돌리기
// NODE_PATH=$NPM_TOOLS/node_modules node test/pworn.cjs [접두어]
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
  const A = 114, xml = () => p.evaluate(() => window.__ed.xmlFile());
  const measXml = (x, n) => { const i = x.indexOf(`<measure number="${n}"`), j = x.indexOf('</measure>', i); return x.slice(i, j); };
  const part1 = x => x.slice(x.indexOf('<part id='), x.indexOf('</part>'));
  const nb = await p.evaluate(k => document.querySelector(`#recWrap g.note[data-id^="n0_0_${k}_R0_"]`) ? 1 : 0, A);
  ok('시작', nb === 1);
  const num = A + 1, x0 = part1(await xml()), m0 = measXml(x0, num);
  // ① 스타카토 Shift+S
  await click(`n0_0_${A}_R0`);
  await p.keyboard.press('Shift+KeyS'); await p.waitForTimeout(1200);
  let m1 = measXml(part1(await xml()), num);
  const sc0 = (m0.match(/<staccato\/>/g) || []).length, sc1 = (m1.match(/<staccato\/>/g) || []).length;
  ok('Shift+S: 고른 음 스타카토 붙이기·떼기(MusicXML)', Math.abs(sc1 - sc0) === 1, `${sc0} → ${sc1}`);
  ok('  단추 눌림 표시', await p.evaluate(on => document.querySelector('#edPal .pal-stc-b').getAttribute('aria-pressed') === String(on), sc1 > sc0));
  ok('  인식 악보에 그려짐', await p.evaluate(k => !!document.querySelector(`#recWrap g.note[data-id^="n0_0_${k}_R0_"]`)?.closest('g.chord, g.note')?.parentNode?.querySelector('g.artic, .artic') || !!document.querySelector('#recWrap g.artic'), A));
  await p.keyboard.press('Shift+KeyS'); await p.waitForTimeout(1200);
  ok('  다시 누르면 뗌', measXml(part1(await xml()), num) === m0);
  // ② 범위 + 악센트 단추
  await click(`n0_0_${A}_R0`); await click(`n0_0_${A}_R2`, true);
  await p.click('#edPal .pal-acc-b'); await p.waitForTimeout(1200);
  m1 = measXml(part1(await xml()), num);
  ok('범위 + [악센트]: 세 음 모두', (m1.match(/<accent\/>/g) || []).length >= (m0.match(/<accent\/>/g) || []).length + 3, String((m1.match(/<accent\/>/g) || []).length));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(1200);
  ok('  Ctrl+Z 한 번에 모두', measXml(part1(await xml()), num) === m0);
  // ③ 이음줄: 범위 + S → 넣기, 끝 음 고르고 S → 지우기
  await click(`n0_0_${A}_R0`); await click(`n0_0_${A}_R2`, true);
  await p.keyboard.press('KeyS'); await p.waitForTimeout(1200);
  m1 = measXml(part1(await xml()), num);
  ok('범위 + S: 이음줄 시작·끝', /<slur type="start"/.test(m1) && /<slur type="stop"/.test(m1) && (m1.match(/<slur /g) || []).length >= (m0.match(/<slur /g) || []).length + 2);
  ok('  인식 악보에 이음줄', await p.evaluate(() => document.querySelectorAll('#recWrap g.slur').length > 0));
  await click(`n0_0_${A}_R2`); await p.keyboard.press('KeyS'); await p.waitForTimeout(1200);
  ok('  끝 음 고르고 S: 지움(짝까지)', measXml(part1(await xml()), num) === m0);
  // ④ 셈여림: 고른 음에 ff
  const lvl = () => p.evaluate(k => { const r = window.__ed.evs('0', k); return r; }, A);
  await click(`n0_0_${A}_R1`); const lv0 = await p.evaluate(k => window.__ed.lvl(k), A + 1);
  await p.selectOption('#edPal select.pal-dyn', 'pp'); await p.waitForTimeout(1200);
  const x2 = part1(await xml()); m1 = measXml(x2, num);
  ok('셈여림 pp 넣기(MusicXML)', /<dynamics><pp\/><\/dynamics>/.test(m1));
  { const lv1 = await p.evaluate(k => window.__ed.lvl(k), A + 1); ok('  재생 크기도 바뀜(다음 마디 음 크기 pp 0.32)', lv1 && lv1.length && lv1[0] === 0.32 && JSON.stringify(lv1) !== JSON.stringify(lv0), `${lv0} → ${lv1}`); }
  ok('  인식 악보에 그려짐', await p.evaluate(k => { const m = document.querySelector(`#recWrap g.note[data-id^="n0_0_${k}_"]`).closest('g.measure'); return !!m.querySelector('g.dynam'); }, A), await p.evaluate(k => { const m = document.querySelector(`#recWrap g.note[data-id^="n0_0_${k}_"]`).closest('g.measure'); return [...new Set([...m.querySelectorAll('g[class]')].map(g => g.getAttribute('class')))].join(','); }, A));
  await p.click('#edPal .pal-dyndel-b'); await p.waitForTimeout(1200);
  ok('  [셈여림 지우기]', !/<dynamics><pp\/><\/dynamics>/.test(measXml(part1(await xml()), num)));
  // ⑤ 꺾쇠: 범위 + <
  await click(`n0_0_${A}_R0`); await click(`n0_0_${A}_R2`, true);
  await p.keyboard.press('Shift+Comma'); await p.waitForTimeout(1200);
  m1 = measXml(part1(await xml()), num);
  ok('범위 + <: 크레셴도 꺾쇠', /<wedge type="crescendo"/.test(m1) && /<wedge type="stop"/.test(m1), (m1.match(/<wedge[^>]*>/g) || []).join(' '));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(1200);
  ok('  Ctrl+Z', measXml(part1(await xml()), num) === m0);
  // ⑥ 다시 쓴 마디(음 넣기) 뒤에도 꾸밈표 남음
  await click(`n0_0_${A}_R1`); await p.keyboard.press('Shift+KeyV'); await p.waitForTimeout(1000);
  await p.evaluate(() => {}); await click(`n0_0_${A}_R0`); await p.keyboard.press('n'); await p.keyboard.press('KeyC'); await p.waitForTimeout(1200); await p.keyboard.press('Escape');
  m1 = measXml(part1(await xml()), num);
  ok('음 넣기(마디 다시 쓰기) 뒤에도 악센트 남음', (m1.match(/<accent\/>/g) || []).length === (m0.match(/<accent\/>/g) || []).length + 1, String((m1.match(/<accent\/>/g) || []).length));
  // ⑦ 새로 열어도 남음
  await p.reload(); await p.waitForTimeout(800);
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 }); await p.waitForTimeout(1500);
  ok('다시 열어도 꾸밈표 남음', measXml(part1(await xml()), num) === m1);
  ok('오류 없음', !errs.length, errs.join(' | '));
  await b.close(); console.log(fail ? `FAIL ${fail}` : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
