const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 252번 시험(287번: 되돌릴 것이 없을 때 알림): 음표판 [↶ 되돌리기](편집을 하나씩)·[마디 모두 되돌리기](고른 음 줄의 그 마디 수정 모두) — 단추 켜기·흐리기, ↶로 다시 살리기
// NODE_PATH=/opt/npm-tools/node_modules node test/pwundo.cjs [접두어] [phone]
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path');
const pre = process.argv[2] || '9203ad49', phone = process.argv[3] === 'phone', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/', HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
// 289번: 알림은 [↶ 되돌리기] 위 말풍선(#nearTip)으로 — 단추가 안 보이면 맨 위 #msg
const note = p => p.evaluate(() => { const t = document.getElementById('nearTip'); return t && t.classList.contains('show') ? t.textContent : document.getElementById('msg').textContent; });
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + (phone ? 'phone ' : 'pc ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext(phone ? { ...devices['iPhone 13'] } : { viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.goto(HTML); await p.waitForTimeout(800);
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(800); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  if (phone) await p.click('#viewRec');
  await p.click('#svEdit'); await p.waitForTimeout(500);
  await p.waitForFunction(() => { const s = window.__recState(); return s.chunks.length && s.chunks[s.chunks.length - 1][1] >= s.nbars; }, null, { timeout: 180000 });
  await p.waitForTimeout(600);
  const K = 114, ID = 'n0_0_114_R0';
  const evs = () => p.evaluate(K => JSON.stringify(window.__ed.evs('0', K)), K);
  const btnState = () => p.evaluate(() => { const u = document.querySelector('#edPal .pal-undo-b'), a = document.querySelector('#edPal .pal-undoall-b'); return { undo: u ? u.getAttribute('aria-disabled') !== 'true' : null, all: a ? !a.disabled : null }; });
  const e0 = await evs();
  let st = await btnState();
  ok('처음: [↶ 되돌리기]·[마디 모두] 흐림', st.undo === false && st.all === false, JSON.stringify(st));
  await p.click('#edPal .pal-undo-b', { force: true }); await p.waitForTimeout(300);
  ok('287 흐린 [↶ 되돌리기]를 누르면 \'더 되돌릴 편집이 없습니다\'', /더 되돌릴 편집이 없습니다/.test(await note(p)));
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  // 편집 ① 지우기
  await p.evaluate(id => window.__ed.select(id), ID); await p.waitForTimeout(500);
  await p.click('#edPal .pal-del-b'); await p.waitForTimeout(800);
  const e1 = await evs();
  ok('① 음 지우기', e1 !== e0);
  // 편집 ② 지운 뒤 골라진 음을 반음 올림(음표판 ♯)
  await p.click('#edPal button[title^="반음 올림"]'); await p.waitForTimeout(800);
  const e2 = await evs();
  ok('② 반음 올림', e2 !== e1);
  st = await btnState();
  ok('편집 뒤: 두 단추 켜짐', st.undo === true && st.all === true, JSON.stringify(st));
  // 하나씩 되돌리기
  await p.click('#edPal .pal-undo-b'); await p.waitForTimeout(800);
  ok('↶ 한 번 → ① 뒤 상태', (await evs()) === e1);
  await p.click('#edPal .pal-undo-b'); const n2 = await note(p); await p.waitForTimeout(800);   // 말풍선은 1.8초 뒤 사라짐 — 바쁜 기계에선 되돌리기에 1초 넘게 걸려 누른 바로 뒤에 읽음
  ok('↶ 두 번 → 처음 상태', (await evs()) === e0);
  ok('287 마지막 하나를 되돌리면 그것도 알림', /되돌렸습니다 · 더 되돌릴 편집이 없습니다/.test(n2), n2);
  await p.keyboard.press('Control+z'); await p.waitForTimeout(300);
  ok('287 Ctrl+Z도 더 없으면 알림', /^더 되돌릴 편집이 없습니다/.test(await note(p)), await note(p));
  st = await btnState();
  ok('다 되돌리면 [↶ 되돌리기] 흐림', st.undo === false, JSON.stringify(st));
  // 다시 두 편집 → 마디 모두 되돌리기
  await p.evaluate(id => window.__ed.select(id), ID); await p.waitForTimeout(500);
  await p.click('#edPal .pal-del-b'); await p.waitForTimeout(800);
  await p.click('#edPal button[title^="반음 올림"]'); await p.waitForTimeout(800);
  ok('다시 두 편집', (await evs()) === e2);
  await p.click('#edPal .pal-undoall-b'); await p.waitForTimeout(900);
  ok('[마디 모두 되돌리기] → 처음 상태', (await evs()) === e0);
  ok('  알림 글', /마디 .* 수정을 모두 되돌렸습니다/.test(await p.evaluate(() => document.getElementById('msg').textContent)));
  st = await btnState();
  ok('  그 마디는 고친 것이 없어 [마디 모두] 흐림', st.all === false, JSON.stringify(st));
  await p.click('#edPal .pal-undo-b'); await p.waitForTimeout(900);
  ok('↶ → 모두 되돌리기 전(두 편집)으로 다시 살림', (await evs()) === e2);
  ok('페이지 오류 0', !errs.length, errs.slice(0, 2).join(' | '));
  await b.close();
  console.log(fail ? `FAILED ${fail}` : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
