const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 266·270번 시험: 범위 고르기(Shift+누르기·음표판 [범위])·복사·붙여넣기(여러 마디, 되돌리기 한 번)·잘라내기·범위 지우기
// NODE_PATH=$NPM_TOOLS/node_modules node test/pwclip.cjs [접두어]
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
  const evs = k => p.evaluate(k => window.__ed.evs('0', k), k);
  const sig = (es, from, L = 99) => JSON.stringify((es || []).filter(e => eval(e[0]) >= from - 1e-9 && eval(e[0]) + eval(e[1]) <= L + 1e-9).map(e => [String(eval(e[0]) - from), e[1], e[2], e[3], e[6]]));
  const nR = async k => (await evs(k)).filter(e => e[2] === 'R' && !e[6]).length;
  const click = async (id, shift) => { await p.evaluate(id => { const el = document.querySelector(`#recWrap g.note[data-id^="${id}_"]`); el.scrollIntoView({ block: 'center' }); }, id); await p.waitForTimeout(300); const r = await p.evaluate(id => { const el = document.querySelector(`#recWrap g.note[data-id^="${id}_"]`), h = el.querySelector('.notehead') || el, b = h.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, id); if (shift) await p.keyboard.down('Shift'); await p.mouse.click(r[0], r[1]); if (shift) await p.keyboard.up('Shift'); await p.waitForTimeout(500); };
  // 원본: 114·115(순번) 두 마디, 붙일 곳: 그 뒤 처음 음이 0박에서 시작하는 마디
  const A = 114, A2 = A + 1, lastId = await p.evaluate(k => { const ids = [...document.querySelectorAll(`#recWrap g.note[data-id^="n0_0_${k}_"]`)].map(e => e.getAttribute('data-id').split('_').slice(0, 4).join('_')); return ids.pop(); }, A2);
  const first = (await evs(A)).filter(e => e[2] === 'R' && !e[6]).sort((x, y) => eval(x[0]) - eval(y[0]))[0];
  let T = -1; for (let k = A + 4; k < A + 20; k++) { const e = (await evs(k)).filter(x => x[2] === 'R' && !x[6]).sort((x, y) => eval(x[0]) - eval(y[0]))[0]; if (e && e[0] === first[0]) { T = k; break; } }
  ok('붙일 마디 찾음', T > 0, String(T));
  const s114 = await evs(A), s115 = await evs(A2), tA = await evs(T), tB = await evs(T + 1);
   await click(`n0_0_${A}_R0`); await click(lastId, true);
  const nr = await p.evaluate(() => document.querySelectorAll('#recWrap g.note.ed-rng').length);
  ok('Shift+누르기: 두 마디 범위(청록)', nr >= 4, String(nr));
  await p.keyboard.press('Control+c'); await p.waitForTimeout(300);
  ok('  Ctrl+C 복사 알림', /복사했습니다/.test(await p.evaluate(() => document.getElementById('msg').textContent)), await p.evaluate(() => document.getElementById('msg').textContent));
  await click(`n0_0_${T}_R0`);
  ok('  다른 음을 누르면 범위 풀림', (await p.evaluate(() => document.querySelectorAll('#recWrap g.note.ed-rng').length)) === 0);
  await p.keyboard.press('Control+v'); await p.waitForTimeout(1500);
  const f0 = eval(first[0]), LT = eval(await p.evaluate(k => window.__ed.barLen('0', k), T)), LT2 = eval(await p.evaluate(k => window.__ed.barLen('0', k), T + 1));
  ok('Ctrl+V: 첫 마디 같은 음', sig(await evs(T), f0, LT) === sig(s114, f0, LT), sig(await evs(T), f0, LT) + ' vs ' + sig(s114, f0, LT));
  ok('  둘째 마디도', sig(await evs(T + 1), 0, LT2) === sig(s115, 0, LT2), sig(await evs(T + 1), 0, LT2) + ' vs ' + sig(s115, 0, LT2));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(1200);
  ok('  Ctrl+Z 한 번에 두 마디 되돌림', JSON.stringify(await evs(T)) === JSON.stringify(tA) && JSON.stringify(await evs(T + 1)) === JSON.stringify(tB));
  // 범위 지우기
  await click(`n0_0_${A}_R0`); await click(`n0_0_${A}_R1`, true);
  await p.keyboard.press('Delete'); await p.waitForTimeout(1200);
  const d114 = await evs(A);
  ok('Delete: 범위 비우기(두 음 없어짐)', d114.filter(e => e[2] === 'R' && !e[6]).length <= s114.filter(e => e[2] === 'R' && !e[6]).length - 2, `${s114.length} → ${d114.length}`);
  await p.keyboard.press('Control+z'); await p.waitForTimeout(1200);
  ok('  Ctrl+Z', JSON.stringify(await evs(A)) === JSON.stringify(s114));
  // 음표판 [범위](태블릿 길) + [복사]·[붙여넣기] 단추
  await click(`n0_0_${A}_R0`);
  await p.click('#edPal .pal-rng-b'); await click(`n0_0_${A}_R1`);
  ok('[범위] 켜고 누르기 → 범위', (await p.evaluate(() => document.querySelectorAll('#recWrap g.note.ed-rng').length)) >= 2);
  await p.click('#edPal .pal-copy-b'); await p.click('#edPal .pal-rng-b');
  await click(`n0_0_${T}_R0`); await p.click('#edPal .pal-paste-b'); await p.waitForTimeout(1500);
  const pT = await evs(T), r0 = s114.filter(e => e[2] === 'R' && !e[6]).sort((x, y) => eval(x[0]) - eval(y[0]));
  ok('  [복사]·[붙여넣기] 단추', JSON.stringify(pT.filter(e => e[2] === 'R' && !e[6]).sort((x, y) => eval(x[0]) - eval(y[0])).slice(0, 2).map(e => e[3])) === JSON.stringify(r0.slice(0, 2).map(e => e[3])));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(1200);
  // 잘라내기
  await click(`n0_0_${A}_R0`); await p.keyboard.press('Control+x'); await p.waitForTimeout(1200);
  ok('Ctrl+X: 고른 음 잘라 냄', (await evs(A)).filter(e => e[2] === 'R' && !e[6]).length === s114.filter(e => e[2] === 'R' && !e[6]).length - 1);
  await p.keyboard.press('Control+z'); await p.waitForTimeout(1200);
  ok('  Ctrl+Z', JSON.stringify(await evs(A)) === JSON.stringify(s114));
  // 270번: 음이 하나도 없는 빈 마디 — 오선을 누르면 첫 박이 붙일 자리, Ctrl+V
  const sil = await p.evaluate(() => window.__ed.silent('0')), E = sil.find(k => k > 3);
  ok('빈 마디 찾음', E != null, String(E));
  if (E != null) {
    await click(`n0_0_${A}_R0`);
    const ids = await p.evaluate(k => [...document.querySelectorAll(`#recWrap g.note[data-id^="n0_0_${k}_"]`)].map(e => e.getAttribute('data-id').split('_').slice(0, 4).join('_')), A);
    await click(ids[ids.length - 1], true); await p.keyboard.press('Control+c'); await p.waitForTimeout(300);
    // 마디가 화면에 보이게 굴린 뒤 다시 자리
    await p.evaluate(k => { const r = window.__ed.stPt('0', k); const w = document.getElementById('recWrap'); let sc = w; while (sc && sc.scrollHeight <= sc.clientHeight + 2) sc = sc.parentElement; if (r && sc) sc.scrollTop += r[1] - innerHeight / 2; }, E);
    await p.waitForTimeout(500); const pt = await p.evaluate(k => window.__ed.stPt('0', k), E);
    await p.mouse.move(pt[0], pt[1]); await p.waitForTimeout(200);
    const hov = await p.evaluate(() => { const e = document.querySelector('#recWrap .sv-ehl:not(.mirror)');   // 284번: 나란히면 원본 PDF 쪽에도 같은 마디 칸(.mirror)이 먼저 있음
     return e && !e.hidden ? e.textContent : ''; });
    ok('  빈 마디 위: 붙일 자리 안내', /붙일 자리/.test(hov), hov);
    await p.mouse.click(pt[0], pt[1]); await p.waitForTimeout(400);
    const tg = await p.evaluate(() => window.__ed.ptgt());
    ok('  빈 마디 누르기 → 붙일 자리(편집 창 안 열림)', tg && tg.k === E && !(await p.evaluate(() => !!document.querySelector('.edit-back'))), JSON.stringify(tg));
    ok('  자리 표시', await p.evaluate(() => [...document.querySelectorAll('.kb-cur')].some(e => !e.hidden && /붙이기/.test(e.dataset.label))));
    ok('  음표판 [붙여넣기] 켜짐', await p.evaluate(() => { const b = document.querySelector('#edPal .pal-paste-b'); return !!b && !b.disabled; }));
    await p.keyboard.press('Control+v'); await p.waitForTimeout(1500);
    const LE = eval(await p.evaluate(k => window.__ed.barLen('0', k), E));
    ok('  Ctrl+V: 빈 마디에 같은 음', sig(await evs(E), 0, LE) === sig(s114, 0, LE), sig(await evs(E), 0, LE) + ' vs ' + sig(s114, 0, LE));
    await p.keyboard.press('Control+z'); await p.waitForTimeout(1200);
    ok('  Ctrl+Z → 다시 빈 마디', (await p.evaluate(() => window.__ed.silent('0'))).includes(E));
    await p.keyboard.press('Escape');
  }
  ok('MusicXML 만들기', (await p.evaluate(() => window.__ed.xml())) > 1000);
  ok('오류 없음', !errs.length, errs.join(' | '));
  await b.close(); console.log(fail ? `FAIL ${fail}` : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
