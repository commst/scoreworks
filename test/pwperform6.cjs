const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 392번: 연주모드 확대한 채로 따라가기 — 쪽 맞춤·폭 맞춤·크게(단 이어 붙임)·직접(− +·Ctrl+휠·두 손가락), 굴려 따라감, 손으로 옮기면 5초 쉼 + [지금 n마디로 돌아가기], 악보마다 기억
// node test/pwperform6.cjs [총보 접두어=9203ad49] [파트보 접두어=52f7f3f4] [그림 접두어]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [preS = '9203ad49', preP = '52f7f3f4', shot = ''] = process.argv.slice(2), SM = __SWR + '/samples/';
const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
async function open(b, ctxo, pre, perf) {
  const ctx = await b.newContext({ ...ctxo }); const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => { p.errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(o => { window.__pfNoFs = 1; localStorage.setItem('hapju-tips-test', '1'); if (!sessionStorage.getItem('pf6')) { sessionStorage.setItem('pf6', '1'); localStorage.setItem('hapju-perform', JSON.stringify(o)); } }, perf);
  await p.goto('file://' + path.resolve('dist/index.html')); await p.waitForFunction(() => window.__appReady === 'ok');
  await p.setInputFiles('#pdfInput', pick(pre));
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(800);
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  return p;
}
const enter = async p => { await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.on && window.__pf.PF.V && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 90000 }); await p.waitForTimeout(400); };
const bars = p => p.evaluate(() => { document.getElementById('pf').classList.add('pf-bars'); clearTimeout(window.__pf.PF.hideT); });
// 지금 마디 회색이 화면 안 어디에(0~1, 화면 높이 비율)
const hl = p => p.evaluate(() => { const h = document.getElementById('pfHl'), st = document.getElementById('pfStage'), a = h.getBoundingClientRect(), b = st.getBoundingClientRect(); return { on: !h.hidden && a.width > 2, top: (a.top - b.top) / b.height, bot: (a.bottom - b.top) / b.height, l: (a.left - b.left) / b.width, r: (a.right - b.left) / b.width, w: a.width, h: a.height }; });
const Z = p => p.evaluate(() => { const P = window.__pf.PF, st = document.getElementById('pfStage'); return { m: P.zm, s: P.zs, z: !!P.Z, n: P.Z ? P.Z.items.length : 0, st: st.scrollTop, sl: st.scrollLeft, sh: st.scrollHeight, sw: st.scrollWidth, ch: st.clientHeight, cw: st.clientWidth, back: !document.getElementById('pfZBack').hidden, backT: document.getElementById('pfZBackT').textContent, panned: P.zPanned, cv: st.querySelectorAll('canvas').length, w0: P.Z && P.Z.items[0] ? P.Z.items[0].w : 0 }; });
const setPos = (p, n) => p.evaluate(n => { const o = window.__pf.order(), i = o.findIndex(k => window.__st.bars[k].number === n); window.__pf.setPos(i, 0.1); return i; }, n);
const settle = p => p.waitForTimeout(900);
(async () => {
  const b = await chromium.launch();
  // ── 총보(28쪽) — 아이패드 가로
  let p = await open(b, { viewport: { width: 1180, height: 820 } }, preS, { v: 2, src: 'hand' });
  await enter(p); await p.evaluate(() => { window.__pf.PF.src = 'beat'; });   // 따라가는 자리(앱 재생 없이 setPos로)
  await setPos(p, 3); await settle(p);
  ok((await Z(p)).m === 'page' && !(await Z(p)).z, '처음은 쪽 맞춤(쪽 넘김)');
  await bars(p); await p.click('#pfZoomBtn'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !document.getElementById('pfZoom').hidden && document.getElementById('pfZoomBtn').getAttribute('aria-expanded') === 'true'), '[확대] → 확대 고르기 창');
  if (shot) await p.screenshot({ path: shot + '_zpop.png' });
  await p.click('#pfZm button[data-z="width"]'); await settle(p);
  let z = await Z(p), h = await hl(p);
  const np = await p.evaluate(() => window.__pf.PF.pages.length);
  ok(z.m === 'width' && z.z && z.n === np && z.sh > z.ch * 20 && Math.abs(z.w0 - (z.cw - 20)) < 2, `폭 맞춤 → ${np}쪽을 세로로 이어 붙임(쪽 폭 ${Math.round(z.w0)} = 화면 ${z.cw} − 20, 높이 ${z.sh})`);
  ok(await p.evaluate(() => document.getElementById('pfViewBtn').hidden && /폭 맞춤/.test(document.getElementById('pfZoomTxt').textContent) && document.getElementById('pfZoom').hidden), '위 막대: [확대 폭 맞춤], 쪽 보기 단추 숨김, 고르기 창 닫힘');
  ok(h.on && h.top >= -0.05 && h.top < 0.3, `지금 마디(3마디 — 총보 단은 화면보다 높음) 회색이 화면 맨 위부터(${h.top.toFixed(2)}~${h.bot.toFixed(2)})`);
  if (shot) { await bars(p); await p.screenshot({ path: shot + '_width.png' }); }
  await setPos(p, 40); await settle(p); z = await Z(p); h = await hl(p);
  ok(h.on && h.top >= -0.05 && h.top < 0.3 && z.st > 1000 && !z.panned, `40마디(다른 쪽) → 굴려 따라감(위치 ${Math.round(z.st)}, 회색 ${h.top.toFixed(2)}~${h.bot.toFixed(2)})`);
  ok(z.cv <= 8, `그림은 보이는 쪽 근처만(${z.cv}장)`);
  ok(await p.evaluate(() => /^[6-9](?!\d)/.test(document.getElementById('pfPg').textContent)), `쪽 표시: ${await p.evaluate(() => document.getElementById('pfPg').textContent)}`);
  // 손으로 옮기면 쉼
  const st0 = z.st; await p.mouse.move(600, 400); await p.mouse.wheel(0, 900); await p.waitForTimeout(500);
  z = await Z(p); ok(z.back && /지금 40마디로 돌아가기/.test(z.backT) && z.panned, `손으로 옮기면 [${z.backT}]`);
  if (shot) await p.screenshot({ path: shot + '_pan.png' });
  const st1 = z.st; await setPos(p, 41); await settle(p); z = await Z(p);
  ok(Math.abs(z.st - st1) < 4, `쉬는 동안은 따라가도 화면 그대로(${Math.round(st1)} → ${Math.round(z.st)})`);
  await p.click('#pfZBackBtn'); await settle(p); z = await Z(p); h = await hl(p);
  ok(!z.back && h.on && h.top >= -0.05 && h.top < 0.3, `[지금 41마디로 돌아가기] → 다시 그 자리(${h.top.toFixed(2)})`);
  await p.mouse.wheel(0, -1500); await p.waitForTimeout(300); ok((await Z(p)).back, '다시 옮김 → 돌아가기 단추');
  await p.waitForTimeout(5600); z = await Z(p); h = await hl(p);
  ok(!z.back && h.on && h.top >= -0.05 && h.top < 0.3, `손을 떼고 5초 뒤 저절로 돌아감(회색 ${h.top.toFixed(2)})`);
  // → 키(페달) = 한 화면씩(435번: 마커가 있을 때 양옆 누르기는 그 마디로 옮기기)
  const sA = (await Z(p)).st; await p.keyboard.press('ArrowRight'); await settle(p); const sB = (await Z(p)).st;
  ok(sB - sA > 600 && (await Z(p)).back, `→ 키(페달) → 한 화면 아래로(${Math.round(sA)} → ${Math.round(sB)}) + 돌아가기 단추`);
  await p.keyboard.press('ArrowLeft'); await settle(p); ok((await Z(p)).st < sB - 500, '← 키(페달) → 한 화면 위로');
  await p.click('#pfZBackBtn'); await settle(p);
  // − + / 직접
  await p.keyboard.press('+'); await settle(p); z = await Z(p); h = await hl(p);
  ok(z.m === 'free' && z.sw > z.cw + 50 && h.on && h.l >= -0.01 && h.r <= 1.01, `+ 키 → 직접 ${Math.round(z.s * 100)}%(옆으로 넘침 ${z.sw} > ${z.cw}), 지금 마디는 화면 안(${h.l.toFixed(2)}~${h.r.toFixed(2)})`);
  const sw0 = z.sw; await p.keyboard.down('Control'); for (let j = 0; j < 4; j++) await p.mouse.wheel(0, -60); await p.keyboard.up('Control'); await p.waitForTimeout(700);
  z = await Z(p); ok(z.m === 'free' && z.sw > sw0 * 1.3, `Ctrl+휠(터치패드 벌리기) → 더 크게(${Math.round(z.s * 100)}%)`);
  await p.click('#pfZBackBtn').catch(() => {}); await settle(p);
  await setPos(p, 44); await settle(p); h = await hl(p);
  ok(h.on && h.l >= -0.01 && h.r <= 1.01 && h.top >= -0.05 && h.top < 0.5, `크게 확대해도 지금 마디를 옆·아래로 따라감(${h.l.toFixed(2)}~${h.r.toFixed(2)}, ${h.top.toFixed(2)})`);
  if (shot) { await bars(p); await p.screenshot({ path: shot + '_free.png' }); }
  await p.keyboard.press('0'); await settle(p); z = await Z(p);
  ok(z.m === 'page' && !z.z && await p.evaluate(() => !!document.querySelector('#pfStage .pf-slot .pf-pg canvas')), '0 키 → 쪽 맞춤(쪽 넘김 보기로)');
  // 악보마다 기억
  await bars(p); await p.click('#pfZoomBtn'); await p.click('#pfZm button[data-z="width"]'); await settle(p);
  await p.evaluate(() => window.__pf.exit(true)); await p.waitForTimeout(300); await enter(p); await settle(p);
  ok((await Z(p)).m === 'width' && (await Z(p)).z, '끝냈다 다시 들어가도 이 악보는 폭 맞춤');
  ok(JSON.parse(await p.evaluate(() => localStorage.getItem('hapju-perform'))).zoomBy && true, '확대는 설정(hapju-perform zoomBy)에 저장');
  // 메모: 확대한 채로 누른 곳에 메모
  await p.evaluate(() => { for (const m of window.__memo.list()) window.__memo.set(m.n, '', null, { id: m.id }); });
  await p.evaluate(() => { window.__pf.PF.src = 'beat'; }); await setPos(p, 21); await settle(p);
  await bars(p); await p.click('#pfMemoBtn'); await p.waitForTimeout(200); h = await hl(p);
  const cx = await p.evaluate(() => { const r = document.getElementById('pfHl').getBoundingClientRect(); return { x: r.left + r.width / 2, y: (Math.max(r.top, 140) + Math.min(r.bottom, 700)) / 2 }; });
  await p.mouse.click(cx.x, cx.y); await p.waitForTimeout(250); await p.keyboard.type('확대 메모'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  let L = await p.evaluate(() => window.__memo.list().map(m => ({ n: m.n, t: m.t })));
  ok(L.length === 1 && L[0].t === '확대 메모' && L[0].n === 21, `확대한 채로 누른 마디에 메모(${L.map(m => m.n + '마디 ' + m.t).join(', ')})`);
  ok(await p.evaluate(() => document.querySelectorAll('#pfStage .sv-memo').length >= 1), '쪽지가 확대 화면에 보임');
  await p.click('#pfMemoSave'); await p.waitForTimeout(200);
  // 마디 길게 누르기 → 거기부터
  // 437번: 악보만 보기(hand)에는 마커가 없어 길게 누르기도 없음 → 빠르기대로(beat)로
  const lp = await p.evaluate(() => { const r = document.getElementById('pfHl').getBoundingClientRect(); return { x: r.right + 40, y: (Math.max(r.top, 140) + Math.min(r.bottom, 700)) / 2 }; });
  await p.mouse.move(lp.x, lp.y); await p.mouse.down(); await p.waitForTimeout(800); await p.mouse.up(); await p.waitForFunction(() => window.__st.playing, null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(500);
  const lb = await p.evaluate(() => { const P = window.__pf.PF; return P.pos ? window.__st.bars[window.__pf.order()[P.pos.i]].number : 0; });
  ok(lb >= 22 && lb <= 24, `확대한 채로 마디 길게 누르기 → 거기부터(${lb}마디)`);
  await p.evaluate(() => { if (window.__st.playing) document.getElementById('pfPlay').click(); }); await p.waitForTimeout(200);
  // 화면 돌리기(세로)
  await p.evaluate(() => { window.__pf.PF.src = 'beat'; }); await p.setViewportSize({ width: 820, height: 1180 }); await p.waitForTimeout(1200); z = await Z(p); h = await hl(p);
  ok(z.z && Math.abs(z.w0 - 800) < 2 && h.on && h.top >= -0.05 && h.top < 0.3, `세로로 돌리면 다시 배치(쪽 폭 ${Math.round(z.w0)}), 지금 마디 화면 안(${h.top.toFixed(2)})`);
  ok(p.errs.length === 0, `화면 오류 ${p.errs.length}`);
  await p.context().close();
  // ── 파트보(대금) — 크게(단 이어 붙임)
  p = await open(b, { viewport: { width: 1180, height: 820 } }, preP, { v: 2, src: 'hand' });
  await enter(p); await p.evaluate(() => { window.__pf.PF.src = 'beat'; }); await setPos(p, 5); await settle(p);
  const pages = await p.evaluate(() => window.__pf.PF.pages.length);
  await p.evaluate(() => window.__pf.zoom('sys')); await settle(p); z = await Z(p); h = await hl(p);
  const sysN = await p.evaluate(() => { const s = new Set(); for (const r of window.__pf.PF.V.rects) if (r) s.add(r.page + ':' + r.sys); return s.size; });
  ok(z.m === 'sys' && z.n === sysN && z.n > pages * 3, `크게 → 단 ${z.n}개를 이어 붙임(쪽 ${pages})`);
  ok(h.on && h.top >= 0 && h.bot <= 0.6 && h.h > 60, `지금 마디 단이 화면 위쪽, 크게(높이 ${Math.round(h.h)}px, ${h.top.toFixed(2)}~${h.bot.toFixed(2)})`);
  if (shot) { await bars(p); await p.screenshot({ path: shot + '_sys.png' }); }
  const pg0 = await p.evaluate(() => { const P = window.__pf.PF; const it = P.Z.items.find(q => q.page === P.pages[0]); return it.w / (P.vps.get(P.pages[0]).w * Math.min(document.getElementById('pfStage').clientWidth / P.vps.get(P.pages[0]).w, document.getElementById('pfStage').clientHeight / P.vps.get(P.pages[0]).h)); });
  ok(pg0 > 1.6, `쪽 맞춤보다 ${pg0.toFixed(1)}배 크게`);
  let prev = (await Z(p)).st, moved = 0;
  const firsts = await p.evaluate(() => { const P = window.__pf.PF, o = window.__pf.order(), seen = new Set(), f = []; for (const k of o) { const r = P.V.rects[k]; if (!r) continue; const id = r.page + ':' + r.sys; if (!seen.has(id)) { seen.add(id); f.push(window.__st.bars[k].number); } } return f.slice(1, 6); });
  for (const n of firsts) { await setPos(p, n); await settle(p); const zz = await Z(p), hh = await hl(p); if (zz.st > prev + 20 && hh.on && hh.top >= -0.02 && hh.bot <= 1.02) moved++; prev = zz.st; }
  ok(moved >= 4, `단이 바뀔 때마다 굴려 따라감(${moved}/5)`);
  ok(await p.evaluate(() => /크게/.test(document.getElementById('pfZoomTxt').textContent)), '위 막대 [확대 크게]');
  // 설정 창에서도 고름
  await bars(p); await p.click('#pfSetBtn'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.querySelector('#pfZmS button[data-z="sys"]').getAttribute('aria-pressed') === 'true'), '설정 창 확대: 크게 눌림');
  await p.click('#pfZmS button[data-z="page"]'); await p.waitForTimeout(400); await p.click('#pfSetX'); await settle(p);
  ok((await Z(p)).m === 'page' && !(await Z(p)).z, '설정 창 [쪽 맞춤] → 쪽 넘김 보기');
  ok(p.errs.length === 0, `화면 오류 ${p.errs.length}`);
  await p.context().close();
  // ── 두 손가락 벌리기(손가락 기기)
  p = await open(b, { viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: false }, preP, { v: 2, src: 'hand' });
  await enter(p); const cdp = await p.context().newCDPSession(p);
  const T = async (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, id) => ({ x: q[0], y: q[1], id })) });
  await T('touchStart', [[540, 400], [640, 400]]); for (let j = 1; j <= 6; j++) { await T('touchMove', [[540 - j * 25, 400], [640 + j * 25, 400]]); await p.waitForTimeout(30); }
  await T('touchEnd', []); await p.waitForTimeout(900); z = await Z(p);
  ok(z.m === 'free' && z.s > 1.8 && z.z, `두 손가락 벌리기 → 직접 ${Math.round(z.s * 100)}%`);
  ok(await p.evaluate(() => (window.visualViewport ? window.visualViewport.scale : 1) === 1), '브라우저 화면 확대는 일어나지 않음');
  await T('touchStart', [[400, 400], [800, 400]]); for (let j = 1; j <= 6; j++) { await T('touchMove', [[400 + j * 30, 400], [800 - j * 30, 400]]); await p.waitForTimeout(30); }
  await T('touchEnd', []); await p.waitForTimeout(900); z = await Z(p);
  ok(z.m === 'page' || z.s <= 1.25, `오므리기 → 작게(${z.m} ${Math.round(z.s * 100)}%)`);
  ok(p.errs.length === 0, `화면 오류 ${p.errs.length}`);
  await b.close();
  console.log(bad ? 'FAIL ' + bad : 'ALL OK'); process.exit(bad ? 1 : 0);
})();
