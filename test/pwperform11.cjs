const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 418번: 공연 중 고장에도 악보는 그대로 보이고 손으로 넘겨짐 — 마이크 끊김(트랙 끝남·소리 0만)·화면이 꺼졌다 켜짐·쪽 그림 실패(메모리 부족)
//        · 마이크가 끊기면 칩 '마이크 끊김 · 빠르기대로', 마커는 빠르기대로 계속, [마이크 다시]로 다시 켜면 지금 마디부터 · 기준 소리 열쇠에 rit.·accel.·늘임표
// node test/pwperform11.cjs [총보 접두어=9203ad49]   — 태블릿 세로(820×1180, 손가락), 앱이 만든 합주 소리를 가짜 마이크로(되풀이)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [preS = '9203ad49'] = process.argv.slice(2), SM = __SWR + '/samples/';
const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
async function open(b, ctxo, pre, perf, init) {
  const ctx = await b.newContext({ ...ctxo }); const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => { p.errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(o => { window.__pfNoFs = 1; localStorage.setItem('hapju-tips-test', '1'); localStorage.setItem('hapju-perform', JSON.stringify(o)); }, perf);
  if (init) await p.addInitScript(init);
  await p.goto('file://' + path.resolve('dist/index.html')); await p.waitForFunction(() => window.__appReady === 'ok');
  await p.setInputFiles('#pdfInput', pick(pre));
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(800);
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  return p;
}
const enter = async p => { await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.on && window.__pf.PF.V && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 90000 }); await p.waitForTimeout(300); };
const vis = (p, id) => p.evaluate(id => { const e = document.getElementById(id); return !!e && !e.hidden && !!e.offsetParent; }, id);
const snap = p => p.evaluate(() => { const P = window.__pf.PF, k = P.pos ? window.__pf.order()[P.pos.i] : null; return { st: P.mst, bar: k != null ? window.__st.bars[k].number : 0, i: P.pos ? P.pos.i + P.pos.f : 0, page: P.view ? P.view.slots[0].page : -1, chip: document.getElementById('pfMicTxt').textContent, tap: !document.getElementById('pfTap').hidden, mx: !!P.mx, canv: document.querySelectorAll('#pfStage .pf-pg canvas').length, fail: document.querySelectorAll('#pfStage .pf-fail-t').length }; });
const barXY = (p, n, fy = 0.12) => p.evaluate(([n, fy]) => { const P = window.__pf.PF, k = window.__st.bars.findIndex(b => b.number === n), r = P.V.rects[k]; if (!r) return null;
  const host = [...document.querySelectorAll('#pfStage .pf-pg')].find(d => +d.dataset.page === r.page), vp = P.vps.get(r.page); if (!host || !vp) return null; const b = host.getBoundingClientRect();
  return { x: b.left + (r.x0 + r.x1) / 2 / vp.w * b.width, y: b.top + (r.y0 + (r.y1 - r.y0) * fy) / vp.h * b.height }; }, [n, fy]);
const visBars = p => p.evaluate(() => { const P = window.__pf.PF, pg = new Set(P.view.slots.map(s => s.page)); return window.__st.bars.map((b, k) => ({ n: b.number, r: P.V.rects[k] })).filter(x => x.r && pg.has(x.r.page)).map(x => x.n); });
const W = 820, H = 1180;
const sideTap = async (p, right) => { await p.keyboard.press(right ? 'PageDown' : 'PageUp'); await p.waitForTimeout(250); };   // 넘김 페달(PageDown·PageUp)
const swipe = async (p, x0, x1, y = H * 0.5) => { const c = p.__cdp || (p.__cdp = await p.context().newCDPSession(p)); await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] });
  for (let i = 1; i <= 8; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / 8, y }] }); await p.waitForTimeout(16); } await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(250); };
(async () => {
  const b1 = await chromium.launch();
  let p = await open(b1, { viewport: { width: 1280, height: 800 } }, preS, { v: 2, src: 'hand' });
  const B = await p.evaluate(() => window.__pf.build()); await b1.close();
  const buf = Buffer.from(B.b64, 'base64'); let o = 12, fmt = null, data = null;
  while (o < buf.length - 8) { const id = buf.toString('ascii', o, o + 4), n = buf.readUInt32LE(o + 4); if (id === 'fmt ') fmt = { ch: buf.readUInt16LE(o + 10), sr: buf.readUInt32LE(o + 12) }; if (id === 'data') { data = buf.subarray(o + 8, o + 8 + n); break; } o += 8 + n + (n & 1); }
  const fb = fmt.ch * 2, body = data.subarray(0, 60 * fmt.sr * fb);
  const hd = Buffer.alloc(44); hd.write('RIFF', 0); hd.writeUInt32LE(36 + body.length, 4); hd.write('WAVEfmt ', 8); hd.writeUInt32LE(16, 16); hd.writeUInt16LE(1, 20); hd.writeUInt16LE(fmt.ch, 22); hd.writeUInt32LE(fmt.sr, 24); hd.writeUInt32LE(fmt.sr * fb, 28); hd.writeUInt16LE(fb, 32); hd.writeUInt16LE(16, 34); hd.write('data', 36); hd.writeUInt32LE(body.length, 40);
  const wav = '/tmp/pf-fail.wav'; fs.writeFileSync(wav, Buffer.concat([hd, body]));
  const b2 = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + wav] });
  const tab = { viewport: { width: W, height: H }, hasTouch: true, isMobile: false, permissions: ['microphone'] };
  // 메모리 부족 흉내: 다음 n번의 큰 그림판(폭 400 넘음)은 getContext가 null(아이폰은 그림판 메모리가 모자라면 null)
  p = await open(b2, tab, preS, { v: 2, src: 'mic' }, () => { window.__lowMem = 0; const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { if (window.__lowMem > 0 && this.width > 400) { window.__lowMem--; return null; } return g.call(this, t, o); }; });
  // ── 쪽 그림 실패 → 다른 그림을 비우고 다시 그림
  await p.evaluate(() => { window.__lowMem = 1; });
  await enter(p); await p.waitForTimeout(1500);
  let s = await snap(p); ok(s.canv >= 1 && s.fail === 0, `그림판 메모리가 모자라 한 번 실패해도 다시 그려 악보가 보임(그림 ${s.canv}장, 실패 글 ${s.fail})`);
  const pg0 = s.page; await p.evaluate(() => { window.__lowMem = 1e6; });
  for (let k = 0; k < 3; k++) await sideTap(p, true);   // 미리 그려 둔 두 쪽을 지나 처음 그리는 쪽으로
  await p.waitForTimeout(2000); s = await snap(p);
  ok(s.fail >= 1, `계속 안 되면 '그리지 못했어요 — 누르면 다시'(${s.fail})`);
  await p.evaluate(() => { window.__lowMem = 0; }); await p.click('#pfStage .pf-fail-t'); await p.waitForTimeout(1500); s = await snap(p);
  ok(s.fail === 0 && s.canv >= 1, `[누르면 다시] → 그려짐(그림 ${s.canv}장)`);
  for (let k = 0; k < 3; k++) await sideTap(p, false); await p.waitForTimeout(800); s = await snap(p); ok(s.canv >= 1 && s.page === pg0, `앞 쪽으로 돌아가도 그려짐(${s.page + 1}쪽)`);
  // ── 마이크: 시작할 마디 → 따라가기
  await p.waitForFunction(() => window.__pf.PF.mst === 'tap', null, { timeout: 90000 }).catch(() => {});
  s = await snap(p); ok(s.st === 'tap', `연주 시작 → 시작할 마디 안내(${s.st})`);
  const pgT = s.page; await swipe(p, 600, 200); s = await snap(p); ok(s.page === pgT + 1 && s.st === 'tap', `안내 중에도 옆으로 밀어 넘김(${pgT + 1} → ${s.page + 1}쪽, ${s.st})`);
  await sideTap(p, false); s = await snap(p); ok(s.page === pgT && s.st === 'tap', `안내 중에 페달로도 넘김(${s.page + 1}쪽, ${s.st})`);
  let vb = await visBars(p), xy = await barXY(p, vb[0]); await p.touchscreen.tap(xy.x, xy.y); await p.waitForTimeout(500);
  s = await snap(p); ok(s.st === 'wait' && s.bar === vb[0], `${vb[0]}마디를 누르면 그 마디에서 악기 소리를 기다림(${s.st}, ${s.bar}마디) — 424번`);
  await p.touchscreen.tap(xy.x, xy.y); await p.waitForTimeout(1200);   // 가짜 마이크는 처음부터 이어 울려 들어오는 순간이 없음 → 같은 마디를 한 번 더 = 바로 출발
  s = await snap(p); ok(['follow', 'unsure', 'lost', 'far'].includes(s.st), `같은 마디를 한 번 더 누르면 바로 출발(${s.st}, ${s.bar}마디)`);
  // ── 마이크 트랙이 끝남(빼기·권한 거둠·다른 앱)
  await p.evaluate(() => window.__pf.PF.mic.st.getTracks().forEach(t => t.stop()));
  await p.waitForTimeout(800); s = await snap(p);
  ok(s.st === 'micx' && s.mx && /마이크 끊김/.test(s.chip), `마이크가 끊기면 칩 '${s.chip}'(${s.st})`);
  ok(await vis(p, 'pfMiniMic') || await p.evaluate(() => !document.getElementById('pfMiniMic').hidden), '[마이크 다시] 단추가 나옴');
  const b0 = s.i; await p.waitForTimeout(3000); s = await snap(p);
  ok(s.i > b0 + 1, `끊긴 동안 마커는 빠르기대로 계속(${b0.toFixed(1)} → ${s.i.toFixed(1)}칸)`);
  const pgM = s.page; await sideTap(p, true); s = await snap(p); ok(s.page === pgM + 1 && s.canv >= 1, `끊긴 동안에도 손으로 넘기고 악보가 보임(${pgM + 1} → ${s.page + 1}쪽)`); await sideTap(p, false);
  await p.evaluate(() => document.getElementById('pfMiniMic').click()); await p.waitForTimeout(2500); s = await snap(p);
  ok(!s.mx && ['follow', 'unsure', 'lost', 'far'].includes(s.st), `[마이크 다시] → 지금 마디부터 다시 따라감(${s.st}, ${s.bar}마디)`);
  // ── 소리 길(AudioContext)이 멈춤 = 화면이 꺼짐 흉내: 숨김 → 3초 → 돌아옴
  await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => window.__vs || 'visible' }); window.__vs = 'hidden'; document.dispatchEvent(new Event('visibilitychange')); return window.__pf.PF.mic.ac.suspend(); });
  await p.waitForTimeout(3000);
  await p.evaluate(() => { window.__vs = 'visible'; document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(400); s = await snap(p);
  ok(s.st === 'tap' && s.tap, `화면이 꺼진 동안 못 들었으면 돌아와서 '시작할 마디를 누르세요'(${s.st})`);
  ok(s.canv >= 1, '그때도 악보가 보임');
  vb = await visBars(p); xy = await barXY(p, vb[1] || vb[0]); await p.touchscreen.tap(xy.x, xy.y); await p.waitForTimeout(400); await p.touchscreen.tap(xy.x, xy.y); await p.waitForTimeout(1100); s = await snap(p);   // 424번: 기다림 → 한 번 더 = 바로 출발
  ok(['follow', 'unsure', 'lost', 'micx'].includes(s.st) && s.bar >= (vb[1] || vb[0]), `마디를 누르면 다시 따라감(누른 손길로 소리 길도 다시 열림 — ${s.st}, ${s.bar}마디)`);
  // ── 숨었다 돌아와도 그동안 소리를 들었으면 그대로
  await p.evaluate(() => { window.__vs = 'hidden'; document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(2500);
  await p.evaluate(() => { window.__vs = 'visible'; document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(300); s = await snap(p);
  ok(s.st !== 'tap', `숨은 동안에도 소리를 들었으면 안내 없이 그대로 따라감(${s.st})`);
  // ── 소리가 0만 들어옴(8초 넘게) → 마이크 끊김
  await p.evaluate(() => { const m = window.__pf.PF.mic; m.node.disconnect(); const g = m.ac.createGain(); g.gain.value = 0; const os = m.ac.createConstantSource(); os.offset.value = 0; os.connect(m.sp); os.start(); m._z = os; });
  await p.waitForTimeout(9500); s = await snap(p); ok(s.mx, `0만 8초 넘게 들어오면 마이크 끊김으로 봄(${s.st}, ${s.chip})`);
  // ── 기준 소리 열쇠: rit.를 고치면 다시 만듦
  const k1 = await p.evaluate(() => { const st = window.__st; const b = st.bars[Math.min(10, st.bars.length - 1)].number; st.tempoChanges.push({ kind: 'rit', bar: b, off: 0, len: 2, pct: 70, auto: false }); return window.__pf.PF.refKey; });
  const k2 = await p.evaluate(() => window.__pf.ensureRef().then(() => window.__pf.PF.refKey));
  ok(k1 && k2 && k1 !== k2, '곡 설정 rit.를 고치면 기준 소리를 다시 만듦(열쇠가 바뀜)');
  ok(p.errs.length === 0, `화면 오류 ${p.errs.length}`);
  await b2.close(); console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
})();
