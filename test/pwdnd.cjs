const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 228번 시험: 음표 끌어 놓기 — ① 음표판 8분음표 단추를 악보로 끌어다 놓으면 그 자리에 들어감(마우스, 휴대폰은 손가락) ② 인식 악보의 음을 옆으로 끌어 다른 박으로 옮김(마우스) ③ 위아래 끌기는 예전처럼 높이만
// NODE_PATH=/opt/npm-tools/node_modules node test/pwdnd.cjs [접두어] [tablet] — 287번: 휴대폰은 편집을 막아(264번) phone 대신 tablet(손가락)
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path');
const pre = process.argv[2] || '9203ad49', tablet = process.argv[3] === 'tablet', phone = tablet || process.argv[3] === 'phone', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/', HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext(phone ? { ...devices[tablet ? 'iPad Pro 11 landscape' : 'iPhone 13'] } : { viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.goto(HTML); await p.waitForTimeout(800);
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(800); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  const drawn = () => p.waitForFunction(() => { const s = window.__recState(); return s.chunks.length && s.chunks[s.chunks.length - 1][1] >= s.nbars && s.chunks.every(c => c[2] === c[1] - c[0]); }, null, { timeout: 180000 });
  await p.click('#viewRec'); await p.click('#svEdit'); await p.waitForTimeout(500); await drawn(); await p.waitForTimeout(600);
  const K = 114, evs = () => p.evaluate(K => window.__ed.evs('0', K), K);
  const meas = () => p.evaluate(K => { const m = [...document.querySelectorAll('#recWrap g.measure')].find(q => q.querySelector('g.note[data-id^="n0_0_' + K + '_"]')); const st = m.querySelector(':scope > g.staff'), ys = [...st.querySelectorAll(':scope > path')].slice(0, 5).map(p => { const r = p.getBoundingClientRect(); return r.top + r.height / 2; }); const mb = m.getBoundingClientRect(); return { l: mb.left, w: mb.width, mid: (Math.min(...ys) + Math.max(...ys)) / 2, sp: (Math.max(...ys) - Math.min(...ys)) / 4, top: mb.top }; }, K);
  await p.evaluate(K => { const n = document.querySelector('#recWrap g.note[data-id^="n0_0_' + K + '_"]'); n.scrollIntoView({ block: 'center' }); }, K); await p.waitForTimeout(500);
  const e0 = await evs();
  // ① 음표판 8분음표 단추를 끌어다 놓기
  const bt = await p.evaluate(() => { const b = document.querySelector('#edPal button[title^="8분음표"]'); b.scrollIntoView({ inline: 'center' }); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  let m = await meas(); const tx = m.l + m.w * 0.55, ty = m.mid;
  if (phone) {
    const cdp = await ctx.newCDPSession(p);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: bt.x, y: bt.y }] });
    for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: bt.x + (tx - bt.x) * i / 10, y: bt.y + (ty - bt.y) * i / 10 }] }); await p.waitForTimeout(30); }
    ok('  끄는 동안 미리 보기', await p.evaluate(() => { const g = document.querySelector('.pal-ghost'); return !!g && !g.hidden && /마디/.test(g.dataset.label); }));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await p.mouse.move(bt.x, bt.y); await p.mouse.down(); await p.mouse.move(tx, ty, { steps: 12 });
    const gs = await p.evaluate(() => [...document.querySelectorAll('.pal-ghost')].map(g => [g.hidden, g.dataset.label, g.style.display]));
    ok('  끄는 동안 미리 보기', gs.some(x => !x[0] && /마디/.test(x[1])), JSON.stringify(gs));
    await p.mouse.move(tx + 2, ty, { steps: 2 }); await p.waitForTimeout(150);
    ok('  끄는 길이 단추 그림(캔버스)', await p.evaluate(() => !!((window.__ovl || {}).pdrag || [])[0]));   // 283번
    await p.mouse.up();
  }
  await p.waitForTimeout(1200);
  const e1 = await evs(), add = e1.filter(e => e[5] && e[1] === '1/8' && e[2] === 'R');
  ok('① 음표판에서 끌어다 놓으면 8분음표가 들어감', add.length >= 1, JSON.stringify(add));
  ok('  넣은 음을 고름', ((await p.evaluate(() => window.__ed.ctx())) || {}).dur === '1/8');
  ok('  음표판 길이는 그대로(끌기는 고르기가 아님)', (await p.evaluate(() => window.__ed.pal())).dur === '1/4');
  await p.keyboard.press('Control+z'); await p.waitForTimeout(900);
  ok('  Ctrl+Z로 되돌림', JSON.stringify(await evs()) === JSON.stringify(e0));
  if (!phone) {
    // ② 옆으로 끌어 옮기기: 115마디 첫 음(0박)을 오른쪽으로
    await drawn(); await p.waitForTimeout(600);
    await p.evaluate(() => window.__ed.select('n0_0_114_R0')); await p.waitForTimeout(800);
    const h = await p.evaluate(() => { const e = document.querySelector('#recWrap g.note.ed-sel'); const hd = e.querySelector('.notehead') || e, r = hd.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    m = await meas();
    await p.mouse.move(h.x, h.y); await p.mouse.down(); await p.mouse.move(h.x + 30, h.y, { steps: 4 }); await p.mouse.move(m.l + m.w * 0.47, h.y, { steps: 8 });
    const tip = await p.evaluate(() => (document.querySelector('.ed-dragtip') || {}).textContent);
    // 280번: 끄는 동안 놓일 자리에 음표 미리 보기(파란 머리가 오선 줄 높이에, 원래 음은 흐리게)
    await p.waitForTimeout(100);   // 283번: 미리 보기는 캔버스(다음 화면 그리기 때) — 그린 자리는 window.__ovl
    const gh = await p.evaluate(() => { const o = (window.__ovl || {}).ed || [], n = o.find(q => q && q.k === 'note'), lb = o.find(q => q && q.k === 'label'); if (!n) return null; return { x: n.x, y: n.ys[0], src: document.querySelectorAll('#recWrap g.note.ed-src').length, canvas: !!document.querySelector('.ovl-cv:not([hidden])') }; });
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '-move.png', clip: { x: Math.max(0, h.x - 260), y: Math.max(0, h.y - 120), width: 600, height: 240 } });
    const ov = await p.evaluate(() => { const o = (window.__ovl || {}).ed || [], n = o.find(q => q && q.k === 'note'), lb = o.find(q => q && q.k === 'label'); if (!n) return null; return lb && lb.y + lb.h <= n.top + 1 ? 0 : [lb, n.top]; });   // 281번: 글자가 음표(기둥) 위
    ok('  안내 글자가 미리 보기 음표와 겹치지 않음', ov === 0, JSON.stringify(ov));
    ok('  끄는 동안 놓일 자리 음표 보임', gh && gh.canvas && Math.abs(gh.y - h.y) < 3 && gh.x > h.x + 10 && Math.abs(gh.x - (m.l + m.w * 0.47)) < m.w * 0.12 && gh.src >= 1, JSON.stringify({ gh, h, tx: m.l + m.w * 0.47 }));
    const top0 = (await meas()).top;
    await p.evaluate(() => window.addEventListener('pointerup', () => { requestAnimationFrame(() => { window.__heldGhost = !!((window.__ovl || {}).ed || []).find(q => q && q.k === 'note'); }); let sc = document.getElementById('recWrap'); while (sc && sc.scrollHeight <= sc.clientHeight + 2) sc = sc.parentElement; if (sc && sc !== document.body && sc !== document.documentElement) sc.scrollTop -= 120; else window.scrollBy(0, -120); }, { once: true }));
    await p.mouse.up();
    await p.waitForTimeout(1200);
    ok('  놓은 뒤 새 그림 전까지 미리 보기 음표 남음', await p.evaluate(() => window.__heldGhost));
    const top1 = (await meas()).top;
    ok('  다시 그린 뒤 고친 마디가 놓기 전 화면 자리', Math.abs(top1 - top0) < 3, top0 + ' → ' + top1);
    ok('  놓으면 미리 보기 사라짐', await p.evaluate(() => { const c = document.querySelector('.ovl-cv'); return (!c || c.hidden) && !document.querySelector('g.note.ed-src'); }));
    const e2 = await evs(), moved = e2.filter(e => e[5] && e[2] === 'R' && e[3] && e[3][0] === 68 && e[0] !== '0' && e[1] === '1/4');   // 옮긴 음(덮어쓰기로 줄어든 이웃 음은 빼고)
    ok('② 옆으로 끌어 다른 박으로 옮김(높이·길이 그대로)', !e2.some(e => e[0] === '0' && e[2] === 'R') && moved.length >= 1 && moved[0][1] === '1/4', `${tip} → ${JSON.stringify(e2)}`);
    const s2 = await p.evaluate(() => window.__ed.sel());
    ok('  옮긴 음을 고름', s2 && s2.k === 114, JSON.stringify(s2));
    await p.keyboard.press('Control+z'); await p.waitForTimeout(900);
    ok('  Ctrl+Z로 되돌림', JSON.stringify(await evs()) === JSON.stringify(e0));
    // ③ 위아래 끌기는 높이만(옮기지 않음)
    await drawn(); await p.waitForTimeout(600);
    await p.evaluate(() => window.__ed.select('n0_0_114_R0')); await p.waitForTimeout(800);
    const h3 = await p.evaluate(() => { const e = document.querySelector('#recWrap g.note.ed-sel'); const hd = e.querySelector('.notehead') || e, r = hd.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, hh: r.height }; });
    await p.mouse.move(h3.x, h3.y); await p.mouse.down(); await p.mouse.move(h3.x + 3, h3.y - h3.hh, { steps: 6 });
    await p.waitForTimeout(100);
    const g3 = await p.evaluate(() => { const o = (window.__ovl || {}).ed || [], n = o.find(q => q && q.k === 'note'), lb = o.find(q => q && q.k === 'label'); if (!n) return null; return { x: n.x, y: n.ys[0] }; });
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '-up.png', clip: { x: Math.max(0, h3.x - 200), y: Math.max(0, h3.y - 120), width: 400, height: 240 } });
    ok('  위로 끄는 동안 한 칸 위에 음표 보임', g3 && Math.abs(g3.x - h3.x) < 2 && h3.y - g3.y > h3.hh * 0.6 && h3.y - g3.y < h3.hh * 1.4, JSON.stringify({ g3, h3 }));
    await p.mouse.up(); await p.waitForTimeout(900);
    const c3 = await p.evaluate(() => window.__ed.ctx());
    ok('③ 위아래로 끌면 높이만 바뀜', c3 && c3.rec && c3.rec.m && c3.rec.m[0] > 68 && (await evs()).length === e0.length, JSON.stringify(c3 && c3.rec));
    // ④ 298번: 느린 기기(CPU 25배 — 놓는 처리가 0.4초를 넘게)에서 음이 없는 곳까지 끌어 놓아도, 놓을 때 오는 click이 마디 음 목록 창(✎)을 열지 않음
    await p.keyboard.press('Control+z'); await p.waitForTimeout(900); await drawn(); await p.waitForTimeout(600);
    await p.evaluate(() => window.__ed.select('n0_0_114_R0')); await p.waitForTimeout(800);
    const h4 = await p.evaluate(() => { const e = document.querySelector('#recWrap g.note.ed-sel'); const hd = e.querySelector('.notehead') || e, r = hd.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await p.mouse.move(h4.x, h4.y); await p.mouse.down(); for (let i = 1; i <= 10; i++) await p.mouse.move(h4.x, h4.y - i * 3);
    const cdp4 = await ctx.newCDPSession(p); await cdp4.send('Emulation.setCPUThrottlingRate', { rate: 25 });
    await p.mouse.up(); await p.waitForTimeout(4000); await cdp4.send('Emulation.setCPUThrottlingRate', { rate: 1 }); await p.waitForTimeout(800);
    ok('④ 느린 기기에서 끌어 놓아도 음 목록 창이 안 열림', await p.evaluate(() => { const e = document.querySelector('.edit-back'); return !e || e.hidden || getComputedStyle(e).display === 'none'; }));
  }
  ok('페이지 오류 없음', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fail ? 'FAIL ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
