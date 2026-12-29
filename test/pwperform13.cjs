const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 420번: 연주모드에서 못 빠져나옴(사용자 12-29, 아이패드 세로) — 구석 점(상태 색 + 마디)을 누르면 위 막대(손이 지나가 다음 쪽이 되지 않음)
//        · 손 잠금이면 예전처럼 지나감 · 막대가 숨으면 점과 왼쪽 아래 [설정]·[끝내기]가 함께 · 새 판 알림을 연주모드 안에서도(듣고 따라가는 중은 빼고)
// node test/pwperform13.cjs [총보 접두어=6a8c363c] [그림 접두어]   — iPad Pro 11 세로, 손가락 누르기(가짜 마이크)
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
  const vis = id => p.evaluate(id => { const e = document.getElementById(id); if (!e || e.hidden || !e.offsetParent) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1; }, id);
  const st = () => p.evaluate(() => ({ mst: window.__pf.PF.mst, bars: document.getElementById('pf').classList.contains('pf-bars'), page: window.__pf.PF.view ? window.__pf.PF.view.slots[0].page : -1, toast: document.getElementById('pfToast').hidden ? '' : document.getElementById('pfToast').textContent }));
  // 시작할 마디(보이는 첫 마디)를 손가락으로 눌러 따라가기
  const xy = await p.evaluate(() => { const P = window.__pf.PF, pg = P.view.slots[0].page, k = window.__st.bars.findIndex((b, k) => P.V.rects[k] && P.V.rects[k].page === pg), r = P.V.rects[k], host = [...document.querySelectorAll('#pfStage .pf-pg')].find(d => +d.dataset.page === r.page), vp = P.vps.get(r.page), bb = host.getBoundingClientRect(); return { x: bb.left + (r.x0 + r.x1) / 2 / vp.w * bb.width, y: bb.top + (r.y0 + (r.y1 - r.y0) * 0.3) / vp.h * bb.height }; });
  await p.touchscreen.tap(xy.x, xy.y); await p.waitForTimeout(300);
  let s = await st(); ok(s.mst === 'wait', `시작할 마디를 누르면 악기 소리를 기다림(${s.mst}) — 424번`);
  await p.touchscreen.tap(xy.x, xy.y); await p.waitForTimeout(300);   // 가짜 마이크는 처음부터 울려 들어오는 순간이 없음 → 같은 마디 한 번 더 = 바로 출발
  s = await st(); ok(!['tap', 'wait'].includes(s.mst), `한 번 더 누르면 바로 출발(${s.mst})`);
  await p.waitForTimeout(4200); s = await st();
  ok(!s.bars && await vis('pfBar') && await vis('pfMic') && await vis('pfSetBtn') && await vis('pfExit'), `위 막대가 숨어도 아래 막대(상태·[설정]·[나가기])가 화면 안에(${s.mst})`);   // 421번: 구석 점·작은 단추 → 아래 막대
  if (shot) await p.screenshot({ path: shot + '_hidden.png' });
  // 아래 막대의 상태를 손가락으로 → 위 막대(쪽은 그대로)
  const d = await p.evaluate(() => { const r = document.getElementById('pfMic').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const pg0 = s.page; await p.touchscreen.tap(d.x, d.y); await p.waitForTimeout(300); s = await st();
  ok(s.bars && s.page === pg0 && await vis('pfZoomBtn') && await vis('pfMemoBtn'), `상태를 누르면 위 막대(확대·메모) — 쪽은 그대로(${pg0 + 1} → ${s.page + 1}쪽)`);
  if (shot) await p.screenshot({ path: shot + '_bars.png' });
  // 따라가는 중에는 새 판 알림 없음 → 멈춘 뒤 막대가 나오면 한 번(알림 글을 모두 적어 둠)
  await p.evaluate(() => { window.__toasts = []; const t = document.getElementById('pfToast'); new MutationObserver(() => { if (!t.hidden) window.__toasts.push(t.textContent); }).observe(t, { attributes: true, childList: true, characterData: true, subtree: true });
    const u = document.getElementById('updateBar'); u.hidden = false; u.dataset.v = '9999'; window.__pf.PF.verSaid = null; });
  const newT = () => p.evaluate(() => window.__toasts.filter(t => /새 판/.test(t)).length);
  await p.waitForTimeout(4200); s = await st(); ok(!s.bars, '막대 다시 숨음');
  await p.touchscreen.tap(d.x, d.y); await p.waitForTimeout(900); s = await st();
  ok(s.bars && await newT() === 0, `듣고 따라가는 중에는 막대가 나와도 새 판 알림 없음(${s.mst}, ${await newT()}번)`);
  await p.tap('#pfPlay'); await p.waitForTimeout(300); s = await st(); ok(s.mst === 'pause', `[멈춤](${s.mst})`);
  await p.waitForTimeout(4200); await p.touchscreen.tap(d.x, d.y); await p.waitForTimeout(900); s = await st();
  ok(await newT() === 1, `멈춘 뒤 막대가 나오면 새 판 알림 한 번(${s.mst}, ${await newT()}번 — '${s.toast}')`);
  await p.waitForTimeout(4200); await p.touchscreen.tap(d.x, d.y); await p.waitForTimeout(900);
  ok(await newT() === 1, `같은 판 알림은 한 번만(${await newT()}번)`);
  await p.waitForTimeout(4200);
  // 손 잠금: 상태를 눌러도 위 막대 없음, 오른쪽 누르기 = 다음 쪽
  await p.evaluate(() => { const c = document.getElementById('pfLockOn'); c.checked = true; c.dispatchEvent(new Event('change')); });
  s = await st(); const pg1 = s.page; await p.touchscreen.tap(d.x, d.y); await p.waitForTimeout(400); s = await st(); const lb = s.bars;
  const rx = await p.evaluate(() => { const r = document.getElementById('pfStage').getBoundingClientRect(); return { x: r.right - 30, y: r.top + r.height / 2 }; });
  await p.touchscreen.tap(rx.x, rx.y); await p.waitForTimeout(400); s = await st();
  ok(!lb && !s.bars && s.page === pg1 + 1 && await vis('pfLock'), `손 잠금이면 상태를 눌러도 위 막대 없음 · 오른쪽 누르기 = 다음 쪽(${pg1 + 1} → ${s.page + 1}쪽), [손 잠금] 보임`);
  await p.evaluate(() => { const c = document.getElementById('pfLockOn'); c.checked = false; c.dispatchEvent(new Event('change')); });
  // 위 막대 숨은 채 아래 막대 [나가기](멈춘 동안이라 한 번)
  await p.waitForTimeout(500); ok(await vis('pfExit'), '손 잠금을 끄면 [나가기] 다시');
  await p.tap('#pfExit'); await p.waitForTimeout(400);
  ok(!(await p.evaluate(() => window.__pf.PF.on)) && await p.evaluate(() => !document.getElementById('updateBar').hidden), '[나가기] 한 번 → 끝남, 첫 화면에 새 판 알림');
  ok(p.errs.length === 0, `화면 오류 ${p.errs.length}`);
  await b.close();
  console.log(bad ? 'FAIL ' + bad : 'ALL OK'); process.exit(bad ? 1 : 0);
})();
