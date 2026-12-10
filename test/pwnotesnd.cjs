const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 310번 시험: 편집 중 음 하나 듣기 — ① 음 누르기(인식 악보) ② 높이 바꾸기(↑·Ctrl+↑·음표판 ♭) ③ 자판 C~B로 넣기 ④ ← → 앞·뒤 음,
// 끄는 동안 바뀐 높이, 타악 음, 🔊 끄기(이 기기에 기억), 재생 중에는 내지 않음
// NODE_PATH=$NPM_TOOLS/node_modules node test/pwnotesnd.cjs [접두어]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const pre = process.argv[2] || '9203ad49', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/', HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(() => { try { localStorage.setItem('hapju-tips-edit', '1'); } catch (e) {} });
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.goto(HTML); await p.waitForTimeout(800);
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(800); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  const drawn = () => p.waitForFunction(() => { const s = window.__recState(); return s.chunks.length && s.chunks[s.chunks.length - 1][1] >= s.nbars && s.chunks.every(c => c[2] === c[1] - c[0]); }, null, { timeout: 180000 });
  await p.click('#svEdit'); await p.waitForTimeout(500); await drawn(); await p.waitForTimeout(600);
  const last = () => p.evaluate(() => window.__nsLast || { n: 0 });
  const heard = async (n0, ms = 4000) => { try { await p.waitForFunction(n => (window.__nsLast || { n: 0 }).n > n, n0, { timeout: ms }); } catch (e) {} return last(); };
  const now = () => p.evaluate(() => { const c = window.__ed.ctx(); return c && c.now; });
  // 음 찾기: 선율(높이 있는 음)과 타악 각각 하나
  const pick = perc => p.evaluate(perc => { for (const id of window.__ed.ids().filter(i => /_[RL]\d+$/.test(i) && +i.split('_')[2] >= 10)) { window.__ed.select(id); const c = window.__ed.ctx(); window.__ed.select(null); if (!c) continue; if (!perc ? !(c.now && c.now.length) : (c.now && c.now.length)) continue; if (perc && c.orig && c.orig.length) continue; return id; } return null; }, perc);
  const center = id => p.evaluate(id => { const g = document.querySelector(`#recWrap g.note[data-id^="${id}_"]`); if (!g) return null; g.scrollIntoView({ block: 'center' }); const h = g.querySelector('.notehead') || g, r = h.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, id);
  const mel = await pick(false);
  ok('선율 음 찾음', !!mel, mel);
  let pt = await center(mel); await p.waitForTimeout(600); pt = await center(mel); await p.waitForTimeout(300);
  ok('처음: 🔊 켜짐', (await p.evaluate(() => window.__nsState())).on);
  // ① 누르기
  let n0 = (await last()).n;
  await p.mouse.click(pt.x, pt.y); let L = await heard(n0);
  const c1 = await now();
  ok('① 음을 누르면 그 음 소리', L.n > n0 && L.notes === 1 && JSON.stringify(L.midis) === JSON.stringify(c1) && L.peak > 0.1, JSON.stringify(L));
  await p.waitForTimeout(150);
  ok('  소리 요소가 재생 중', (await p.evaluate(() => window.__nsState())).playing);
  ok('  누를 때·뗄 때 두 번 내지 않음', (await last()).n === L.n);
  // ② 높이
  n0 = L.n; await p.keyboard.press('ArrowUp'); L = await heard(n0);
  ok('② ↑ 반음: 바뀐 음 소리', L.n > n0 && L.midis && L.midis[0] === c1[0] + 1, JSON.stringify(L.midis));
  n0 = L.n; await p.keyboard.press('Control+ArrowUp'); L = await heard(n0);
  ok('  Ctrl+↑ 옥타브: 바뀐 음 소리', L.n > n0 && L.midis && L.midis[0] === c1[0] + 13, JSON.stringify(L.midis));
  n0 = L.n; await p.click('#edPal button[aria-label="♭"], #edPal button:text-is("♭")'); L = await heard(n0);
  ok('  음표판 ♭: 바뀐 음 소리', L.n > n0 && L.midis && L.midis[0] === c1[0] + 12, JSON.stringify(L.midis));
  await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z'); await p.waitForTimeout(800);
  // ④ 앞·뒤 음
  await p.evaluate(id => window.__ed.select(id), mel); await p.waitForTimeout(300);
  n0 = (await last()).n; await p.keyboard.press('ArrowRight'); L = await heard(n0);
  const c4 = await now();
  ok('④ → 뒤 음: 그 음 소리', L.n > n0 && (c4 ? JSON.stringify(L.midis) === JSON.stringify(c4) : true), JSON.stringify([L.midis, c4]));
  n0 = L.n; await p.keyboard.press('ArrowLeft'); L = await heard(n0);
  ok('  ← 앞 음: 그 음 소리', L.n > n0 && JSON.stringify(L.midis) === JSON.stringify(c1), JSON.stringify(L.midis));
  // ③ 자판으로 넣기
  n0 = L.n; await p.keyboard.press('n'); await p.keyboard.press('4'); await p.waitForTimeout(300);
  await p.keyboard.press('KeyG'); L = await heard(n0);
  const c3 = await now();
  ok('③ 자판 G로 넣은 음 소리', L.n > n0 && c3 && L.midis && JSON.stringify(L.midis) === JSON.stringify(c3) && [7, 6, 8].includes(c3[0] % 12), JSON.stringify([L.midis, c3]));
  n0 = L.n; await p.keyboard.press('Shift+KeyC'); L = await heard(n0);
  ok('  Shift+C 화음: 두 음 함께', L.n > n0 && L.midis && L.midis.length === 2, JSON.stringify(L.midis));
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z'); await p.waitForTimeout(800);
  // 끌기: 위로 두 칸
  await p.evaluate(() => window.__ed.select(null)); pt = await center(mel); await p.waitForTimeout(400); pt = await center(mel);
  n0 = (await last()).n; await p.mouse.move(pt.x, pt.y); await p.mouse.down(); L = await heard(n0, 2500);
  const nDown = L.n; await p.mouse.move(pt.x, pt.y - 6); await p.waitForTimeout(80); await p.mouse.move(pt.x, pt.y - 12); await p.waitForTimeout(80); await p.mouse.move(pt.x, pt.y - 14);
  L = await heard(nDown);
  ok('끄는 동안 바뀐 높이 소리', L.n > nDown && L.midis && L.midis[0] > c1[0], JSON.stringify([c1, L.midis]));
  await p.mouse.up(); await p.waitForTimeout(800); await p.keyboard.press('Control+z'); await p.waitForTimeout(800);
  // 타악
  const pc = await pick(true);
  if (pc) {
    let q = await center(pc); await p.waitForTimeout(500); q = await center(pc);
    n0 = (await last()).n; await p.mouse.click(q.x, q.y); L = await heard(n0);
    ok('타악 음: 타악 소리', L.n > n0 && L.hits >= 1 && L.notes === 0 && L.peak > 0.1, JSON.stringify(L));
  } else console.log('(타악 음 없음 — 건너뜀)');
  // 🔊 끄기
  await p.click('#edPal .pal-snd-b'); await p.waitForTimeout(300);
  ok('🔊 끄기: 이 기기에 기억', await p.evaluate(() => !window.__nsState().on && localStorage.getItem('hapju-notesnd') === '0'));
  pt = await center(mel); n0 = (await last()).n; await p.mouse.click(pt.x, pt.y); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(1200);
  ok('  끄면 소리 없음', (await last()).n === n0);
  await p.click('#edPal .pal-snd-b'); await p.waitForTimeout(300);
  ok('  다시 켬', await p.evaluate(() => window.__nsState().on && localStorage.getItem('hapju-notesnd') === '1'));
  // 재생 중에는 내지 않음
  await p.evaluate(id => window.__ed.select(id), mel); await p.waitForTimeout(300);
  await p.keyboard.press('Space');
  await p.waitForFunction(() => window.__st && window.__st.playing, null, { timeout: 60000 }).catch(() => {});
  n0 = (await last()).n; await p.keyboard.press('ArrowRight'); await p.waitForTimeout(1200);
  ok('재생 중에는 음 소리 내지 않음', (await last()).n === n0);
  ok('페이지 오류 없음', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fail ? `실패 ${fail}` : '모두 통과'); process.exit(fail ? 1 : 0);
})();
