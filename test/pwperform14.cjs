const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 421번: 연주모드 아래 얇은 막대(사용자 12-29) — 늘 보임(위 막대가 숨어도), 악보를 가리지 않음, 화면 폭마다 넘치지 않음,
//        [멈춤]·상태·지금 마디·쪽·빠르기·마이크 눈금·'쉼 · n마디부터'·[설정]·[나가기], 따라가는 중 [나가기]는 한 번 더, 상태를 누르면 위 막대, 손 잠금이면 [손 잠금] → 5초 동안 단추
// node test/pwperform14.cjs [총보 접두어=6a8c363c] [그림 접두어]   — 손가락 기기(가짜 마이크), 창 크기를 바꿔 가며
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path');
const [preS = '6a8c363c', shot = ''] = process.argv.slice(2), SM = __SWR + '/samples/';
const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ ...devices['iPad Pro 11'], permissions: ['microphone'] }); const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => { p.errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/.*/, r => r.request().url().startsWith('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/') ? r.fallback() : r.abort());
  await p.addInitScript(o => { window.__pfNoFs = 1; localStorage.setItem('hapju-tips-test', '1'); localStorage.setItem('hapju-perform', JSON.stringify(o)); }, { v: 2, src: 'mic' });
  await p.goto('file://' + path.resolve('dist/index.html')); await p.waitForFunction(() => window.__appReady === 'ok');
  await p.setInputFiles('#pdfInput', pick(preS));
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(800);
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  await p.tap('#vsPerform');
  await p.waitForFunction(() => window.__pf.PF.on && window.__pf.PF.V && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 90000 });
  await p.waitForFunction(() => window.__pf.PF.mst === 'tap', null, { timeout: 60000 }).catch(() => {});
  const vis = id => p.evaluate(id => { const e = document.getElementById(id); if (!e || e.hidden || !e.offsetParent) return false; const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden') return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1; }, id);
  const st = () => p.evaluate(() => ({ on: window.__pf.PF.on, mst: window.__pf.PF.mst, bars: document.getElementById('pf').classList.contains('pf-bars'), page: window.__pf.PF.view ? window.__pf.PF.view.slots[0].page : -1 }));
  // 막대 모양: 높이·악보와 겹침·넘침·보이는 것들
  const geo = () => p.evaluate(() => {
    const bar = document.getElementById('pfBar'), br = bar.getBoundingClientRect(), pgs = [...document.querySelectorAll('#pfStage .pf-pg')].map(d => d.getBoundingClientRect());
    const kids = [...bar.children].filter(e => e.offsetParent && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0 && !e.classList.contains('pf-prog') && !e.classList.contains('pf-sp'));
    const out = kids.filter(e => { const r = e.getBoundingClientRect(); return r.left < br.left - 1 || r.right > br.right + 1; }).map(e => e.id || e.className);
    let lap = 0; for (let i = 1; i < kids.length; i++) if (kids[i].getBoundingClientRect().left < kids[i - 1].getBoundingClientRect().right - 1) lap++;
    const txt = id => { const e = document.getElementById(id); return e && e.offsetParent && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0 ? e.textContent.trim() : ''; };
    const b = document.querySelector('#pfMicTxt'), bw = b.getBoundingClientRect().width;
    return { h: Math.round(br.height), top: Math.round(br.top), bottom: Math.round(br.bottom), W: innerWidth, H: innerHeight, pgBottom: Math.round(Math.max(0, ...pgs.map(r => r.bottom))), out, lap,
      shown: kids.map(e => e.id).join(','), st: bw > 4 ? txt('pfMicTxt') : '(점만)', pos: txt('pfPos'), pg: txt('pfPg'), tmp: txt('pfTempo'), rest: txt('pfRest'), exit: txt('pfExit') };
  });
  // 시작할 마디(보이는 첫 마디)를 손가락으로 눌러 따라가기
  const xy = await p.evaluate(() => { const P = window.__pf.PF, pg = P.view.slots[0].page, k = window.__st.bars.findIndex((b, k) => P.V.rects[k] && P.V.rects[k].page === pg), r = P.V.rects[k], host = [...document.querySelectorAll('#pfStage .pf-pg')].find(d => +d.dataset.page === r.page), vp = P.vps.get(r.page), bb = host.getBoundingClientRect(); return { x: bb.left + (r.x0 + r.x1) / 2 / vp.w * bb.width, y: bb.top + (r.y0 + (r.y1 - r.y0) * 0.3) / vp.h * bb.height }; });
  let g = await geo(); ok(await vis('pfBar') && g.h <= 44, `들어오면 아래 막대(높이 ${g.h}px — ${g.shown})`);
  ok(/시작할 마디/.test(g.st) || g.st === '(점만)', `시작 전 상태: '${g.st}'`);
  await p.touchscreen.tap(xy.x, xy.y); await p.waitForTimeout(300);
  let s = await st(); ok(s.mst === 'wait', `시작할 마디를 누르면 악기 소리를 기다림(${s.mst}) — 424번`);
  await p.touchscreen.tap(xy.x, xy.y); await p.waitForTimeout(300);   // 가짜 마이크는 처음부터 울려 들어오는 순간이 없음 → 같은 마디 한 번 더 = 바로 출발
  s = await st(); ok(!['tap', 'wait'].includes(s.mst), `한 번 더 누르면 바로 출발(${s.mst})`);
  await p.waitForTimeout(4200); s = await st(); g = await geo();
  ok(!s.bars && await vis('pfBar') && await vis('pfPlay') && await vis('pfExit') && await vis('pfSetBtn'), `위 막대가 숨어도 아래 막대에 [멈춤]·[설정]·[나가기](${s.mst})`);
  ok(/^\d+\s*\/\s*\d+마디$/.test(g.pos) && /쪽$/.test(g.pg), `지금 마디 '${g.pos}' · 쪽 '${g.pg}'`);
  ok(/=\d+/.test(g.tmp), `빠르기 '${g.tmp}'`);
  ok(await p.evaluate(() => !document.getElementById('pfLvl').hidden && document.getElementById('pfLvl').offsetParent), '마이크 소리 눈금');
  if (shot) await p.screenshot({ path: shot + '_ipad.png' });
  // 따라가는 중 [나가기]: 한 번 → '한 번 더', 3초 뒤 그만
  await p.tap('#pfExit'); await p.waitForTimeout(200); s = await st(); g = await geo();
  ok(s.on && /한 번 더/.test(g.exit), `따라가는 중 [나가기] 한 번 → 안 나가고 '${g.exit}'`);
  if (shot) await p.screenshot({ path: shot + '_sure.png' });
  await p.waitForTimeout(3200); g = await geo(); ok(g.exit === '나가기', `3초 뒤 '${g.exit}'`);
  // 상태를 누르면 위 막대(쪽은 그대로)
  const c = await p.evaluate(() => { const r = document.getElementById('pfMic').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const pg0 = s.page; await p.touchscreen.tap(c.x, c.y); await p.waitForTimeout(300); s = await st();
  ok(s.bars && s.page === pg0 && await vis('pfZoomBtn') && await vis('pfMemoBtn'), `상태를 누르면 위 막대(확대·메모) — 쪽은 그대로(${pg0 + 1} → ${s.page + 1}쪽)`);
  // [멈춤] → 멈춤·[이어서](노란) — 멈춘 동안은 마이크가 자리를 옮기지 않으니 '쉼'·빠르기를 붙잡아 두고 화면 폭마다 봄
  await p.tap('#pfPlay'); await p.waitForTimeout(300); s = await st(); ok(s.mst === 'pause' && /시작/.test(await p.evaluate(() => document.getElementById('pfPlay').textContent)), `[멈춤] → 멈춤·동그란 ▶ [시작](${s.mst})`);
  const fake = () => p.evaluate(() => { const P = window.__pf.PF; P.rest = { i: (P.pos ? P.pos.i : 0) + 6, n: 6 }; P.rate0 = 0.9; window.__pf.status('pause'); });
  // 화면 폭마다: 넘치지 않음·악보가 막대에 가리지 않음·사용자가 요청한 것([멈춤]·상태·마디·[나가기])은 늘
  for (const [W, H, nm] of [[834, 1194, 'iPad 세로'], [1194, 834, 'iPad 가로'], [1280, 800, 'PC'], [1920, 1080, 'PC 큰 화면'], [768, 1024, '태블릿 세로'], [390, 844, '아이폰'], [360, 740, '작은 폰'], [844, 390, '폰 가로']]) {
    await p.setViewportSize({ width: W, height: H }); await p.waitForTimeout(700);
    await fake(); await p.waitForTimeout(100); g = await geo();   // 쉬는 중('쉼 · n마디부터')·처음 빠르기 90%
    ok(g.bottom === H && g.h <= 44 && g.pgBottom <= g.top + 1 && !g.out.length && !g.lap, `${nm} ${W}×${H}: 막대 ${g.h}px, 악보 아래 끝 ${g.pgBottom} ≤ 막대 위 ${g.top}${g.out.length ? ' 넘침 ' + g.out : ''}${g.lap ? ' 겹침 ' + g.lap : ''}`);
    const need = await vis('pfPlay') && await vis('pfExit') && await vis('pfMic') && /\d+/.test(g.pos);
    ok(W <= 640 || (/→ \d+/.test(g.tmp) && /쉼 ·/.test(g.rest)), `${nm}: 빠르기 '${g.tmp}' · 다음 나올 곳 '${g.rest}'`);
    ok(need, `${nm}: [멈춤]·상태·마디·[나가기] 보임 — ${g.shown} | 상태 '${g.st}' 마디 '${g.pos}' 쪽 '${g.pg}' 빠르기 '${g.tmp}' 쉼 '${g.rest}'`);
    if (shot) await p.screenshot({ path: `${shot}_${W}x${H}.png` });
  }
  await p.evaluate(() => { const P = window.__pf.PF; P.rest = null; P.rate0 = 1; window.__pf.status(P.mst); });
  await p.setViewportSize({ width: 834, height: 1194 }); await p.waitForTimeout(600);
  await p.evaluate(() => window.__pf.PF.on && document.getElementById('pf').classList.add('pf-bars')); if (shot) await p.screenshot({ path: shot + '_top.png' });
  await p.tap('#pfPlay'); await p.waitForTimeout(300); s = await st(); ok(s.mst === 'wait', `▶ [시작] → 멈춘 마디에서 악기 소리를 기다림(${s.mst}) — 424번`);
  // 손 잠금: 단추 숨고 [손 잠금]만 → 누르면 5초 동안 단추
  await p.evaluate(() => { const c = document.getElementById('pfLockOn'); c.checked = true; c.dispatchEvent(new Event('change')); }); await p.waitForTimeout(200);
  ok(await vis('pfLock') && !(await vis('pfExit')) && !(await vis('pfSetBtn')) && !(await vis('pfPlay')), '손 잠금이면 막대 단추는 숨고 [손 잠금]만');
  await p.tap('#pfLock'); await p.waitForTimeout(200); ok(await vis('pfExit') && await vis('pfSetBtn') && !(await vis('pfLock')), '[손 잠금]을 누르면 단추가 보임');
  if (shot) await p.screenshot({ path: shot + '_lock.png' });
  await p.waitForTimeout(5300); ok(!(await vis('pfExit')) && await vis('pfLock'), '5초 뒤 다시 잠김');
  await p.evaluate(() => { const c = document.getElementById('pfLockOn'); c.checked = false; c.dispatchEvent(new Event('change')); }); await p.waitForTimeout(200);
  // 424번: 악기 소리를 기다리는 동안(곧 연주가 시작됨)도 [나가기]는 두 번 → 멈추면 한 번
  await p.tap('#pfExit'); await p.waitForTimeout(400); s = await st(); ok(s.on && /한 번 더/.test(await p.evaluate(() => document.getElementById('pfExit').textContent)), `소리를 기다리는 동안 [나가기] 한 번 → '한 번 더'(${s.mst})`);
  await p.waitForTimeout(3300); await p.evaluate(() => window.__pf.hold(true)); await p.waitForTimeout(200);
  await p.tap('#pfExit'); await p.waitForTimeout(400); s = await st(); ok(!s.on, '멈춘 동안 [나가기] 한 번 → 나감');
  ok(p.errs.length === 0, `화면 오류 ${p.errs.length}`);
  await b.close();
  console.log(bad ? 'FAIL ' + bad : 'ALL OK'); process.exit(bad ? 1 : 0);
})();
