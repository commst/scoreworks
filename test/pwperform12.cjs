const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 419번: 공연 중 오동작 점검(사용자 12-29 '버그를 찾아서 고쳐줘' — '실제 공연 때 오동작이나 오류가 생기면 안 된다')
//   ① 화면 그리기가 2초 멈춰도 멀쩡한 마이크를 '끊김'으로 보지 않음 ② 마이크가 저절로 돌아오면 가던 자리 그대로(마디 처음으로 되돌리지 않음)
//   ③ 끊긴 채 설정 창을 열면 마커도 멈춤 ④ [마이크 다시]가 실패해도 빠르기대로·[마이크 다시] 그대로 ⑤ [마이크 다시]를 두 번 눌러도 마이크는 하나, 가던 자리부터
//   ⑥ 듣는 기준을 빠르게 두 번 바꾸면 마지막 것의 소리로 · 바꾼 뒤엔 '시작할 마디를 누르세요' ⑦ 소리 듣고 ↔ 다른 길을 빠르게 오가도 마이크는 하나
//   ⑧ 펼치는 동안 보는 악보를 바꿔도 들어가기가 끝나고 마이크가 켜짐 ⑨ 마디를 누른 채 천천히 밀면 '거기부터'로 옮기지 않음
//   ⑩ 처음 켤 때 마이크를 쓰지 못해도(err) [마이크 다시]로 바로 다시
// node test/pwperform12.cjs [총보 접두어=9203ad49]   — 태블릿 세로(820×1180, 손가락), 앱이 만든 합주 소리를 가짜 마이크로(되풀이)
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
const RUN = ['follow', 'unsure', 'lost', 'far'];
const snap = p => p.evaluate(() => { const P = window.__pf.PF, k = P.pos ? window.__pf.order()[P.pos.i] : null; return { st: P.mst, bar: k != null ? window.__st.bars[k].number : 0, d: P.sd ? P.sd.pos : -1, mx: !!P.mx, mic: !!P.mic, btn: !document.getElementById('pfMiniMic').hidden, chip: document.getElementById('pfMicTxt').textContent, i0: P.posI0, live: (window.__streams || []).flatMap(s => s.getTracks()).filter(t => t.readyState === 'live').length }; });
const barXY = (p, n, fy = 0.12) => p.evaluate(([n, fy]) => { const P = window.__pf.PF, k = window.__st.bars.findIndex(b => b.number === n), r = P.V.rects[k]; if (!r) return null;
  const host = [...document.querySelectorAll('#pfStage .pf-pg')].find(d => +d.dataset.page === r.page), vp = P.vps.get(r.page); if (!host || !vp) return null; const b = host.getBoundingClientRect();
  return { x: b.left + (r.x0 + r.x1) / 2 / vp.w * b.width, y: b.top + (r.y0 + (r.y1 - r.y0) * fy) / vp.h * b.height }; }, [n, fy]);
const visBars = p => p.evaluate(() => { const P = window.__pf.PF, pg = new Set(P.view.slots.map(s => s.page)); return window.__st.bars.map((b, k) => ({ n: b.number, r: P.V.rects[k] })).filter(x => x.r && pg.has(x.r.page)).map(x => x.n); });
const W = 820, H = 1180;
// 424번: 마디를 누르면 그 마디에서 악기 소리를 기다림 — 가짜 마이크는 처음부터 이어 울리므로(들어오는 순간이 없음) 같은 마디를 한 번 더 눌러 바로 출발
const goBar = async (p, n) => { const xy = await barXY(p, n); await p.touchscreen.tap(xy.x, xy.y); await p.waitForTimeout(400); const st = await p.evaluate(() => window.__pf.PF.mst); if (st === 'wait') { await p.touchscreen.tap(xy.x, xy.y); } await p.waitForTimeout(800); return st; };
const startFollow = async p => { await p.waitForFunction(() => window.__pf.PF.mst === 'tap', null, { timeout: 90000 }); const vb = await visBars(p); const st = await goBar(p, vb[0]); ok(st === 'wait', `시작할 마디를 누르면 소리 기다리는 중(${st}) → 한 번 더 누르면 바로 출발`); return vb; };
const sever = p => p.evaluate(() => { const m = window.__pf.PF.mic; m.sp.disconnect(); });   // 소리 칸이 더 오지 않음(마이크가 멈춤)
const mend = p => p.evaluate(() => { const m = window.__pf.PF.mic; m.sp.connect(m.mute); });
(async () => {
  const b1 = await chromium.launch();
  let p = await open(b1, { viewport: { width: 1280, height: 800 } }, preS, { v: 2, src: 'hand' });
  const B = await p.evaluate(() => window.__pf.build()); await b1.close();
  const buf = Buffer.from(B.b64, 'base64'); let o = 12, fmt = null, data = null;
  while (o < buf.length - 8) { const id = buf.toString('ascii', o, o + 4), n = buf.readUInt32LE(o + 4); if (id === 'fmt ') fmt = { ch: buf.readUInt16LE(o + 10), sr: buf.readUInt32LE(o + 12) }; if (id === 'data') { data = buf.subarray(o + 8, o + 8 + n); break; } o += 8 + n + (n & 1); }
  const fb = fmt.ch * 2, body = data.subarray(0, 90 * fmt.sr * fb);
  const hd = Buffer.alloc(44); hd.write('RIFF', 0); hd.writeUInt32LE(36 + body.length, 4); hd.write('WAVEfmt ', 8); hd.writeUInt32LE(16, 16); hd.writeUInt16LE(1, 20); hd.writeUInt16LE(fmt.ch, 22); hd.writeUInt32LE(fmt.sr, 24); hd.writeUInt32LE(fmt.sr * fb, 28); hd.writeUInt16LE(fb, 32); hd.writeUInt16LE(16, 34); hd.write('data', 36); hd.writeUInt32LE(body.length, 40);
  const wav = '/tmp/pf-419.wav'; fs.writeFileSync(wav, Buffer.concat([hd, body]));
  const b2 = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + wav] });
  const tab = { viewport: { width: W, height: H }, hasTouch: true, isMobile: false, permissions: ['microphone'] };
  // 마이크 받기를 감쌈: 받은 것 모두 기록(살아 있는 트랙 수) · __gumFail이면 실패 · __gumDelay만큼 늦게
  p = await open(b2, tab, preS, { v: 2, src: 'mic' }, () => { window.__streams = []; const md = navigator.mediaDevices, g = md.getUserMedia.bind(md);
    md.getUserMedia = c => window.__gumFail ? Promise.reject(Object.assign(new Error('NotFound'), { name: 'NotFoundError' })) : new Promise(r => setTimeout(r, window.__gumDelay || 0)).then(() => g(c)).then(s => { window.__streams.push(s); return s; }); });
  await enter(p); await startFollow(p);
  let s = await snap(p); ok(RUN.includes(s.st), `시작할 마디를 누르면 따라감(${s.st}, ${s.bar}마디)`);
  // ① 화면 그리기가 2초 멈춤(긴 작업) → 마이크는 멀쩡 → '끊김' 아님
  await p.evaluate(() => { const t = performance.now(); while (performance.now() - t < 2000) {} });
  await p.waitForTimeout(400); s = await snap(p);
  ok(!s.mx && s.st !== 'micx', `화면이 2초 멈췄다 풀려도 '마이크 끊김'으로 보지 않음(${s.st}, ${s.chip})`);
  // ② 소리 칸이 끊김 → 빠르기대로 → 다시 들어옴: 가던 자리 그대로
  await sever(p); await p.waitForFunction(() => window.__pf.PF.mst === 'micx', null, { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(1300);
  s = await snap(p); ok(s.st === 'micx' && s.mx, `소리 칸이 끊기면 '마이크 끊김 · 빠르기대로'(${s.st})`);
  const d0 = s.d; await mend(p);
  const back = await p.evaluate(() => new Promise(res => { const t0 = performance.now(); (function w() { const P = window.__pf.PF; if (!P.mx) return res({ d: P.sd.pos, st: P.mst }); if (performance.now() - t0 > 3000) return res(null); requestAnimationFrame(w); })(); }));
  ok(back && RUN.includes(back.st), `마이크가 돌아오면 다시 따라감(${back && back.st})`);
  ok(back && back.d >= d0 - 2, `돌아올 때 마디 처음으로 되돌리지 않고 가던 자리 그대로(${d0} → ${back && back.d}칸)`);
  // ③ 끊긴 채 설정 창 → 마커 멈춤, 닫으면 시작할 마디 안내
  await sever(p); await p.waitForFunction(() => window.__pf.PF.mst === 'micx', null, { timeout: 5000 }).catch(() => {});
  await p.evaluate(() => window.__pf.setOpen(true)); await p.waitForTimeout(200); const ds = (await snap(p)).d; await p.waitForTimeout(1500); s = await snap(p);
  ok(Math.abs(s.d - ds) <= 1, `끊긴 채 설정 창을 열면 마커도 멈춤(${ds} → ${s.d}칸)`);
  await p.evaluate(() => window.__pf.setOpen(false)); await p.waitForTimeout(300); s = await snap(p); ok(s.st === 'tap', `설정을 닫으면 시작할 마디 안내(${s.st})`);
  await mend(p); await p.waitForTimeout(800);
  let vb = await visBars(p); await goBar(p, vb[0]); await p.waitForTimeout(400);
  s = await snap(p); ok(RUN.includes(s.st) && !s.mx, `마디를 누르면(기다림 → 한 번 더) 다시 따라감(${s.st})`);
  // ④ 마이크가 빠짐(트랙 끝남) + 다시 켜기 실패 → 빠르기대로·[마이크 다시] 그대로
  await p.evaluate(() => window.__pf.PF.mic.st.getTracks().forEach(t => t.stop())); await p.waitForTimeout(600);
  s = await snap(p); ok(s.st === 'micx' && s.btn, `마이크가 빠지면 '마이크 끊김' + [마이크 다시](${s.st})`);
  await p.evaluate(() => { window.__gumFail = 1; document.getElementById('pfMiniMic').click(); }); await p.waitForTimeout(500);
  const df = (await snap(p)).d; await p.waitForTimeout(1500); s = await snap(p);
  ok(s.st === 'micx' && s.mx && s.btn, `[마이크 다시]가 실패해도 '마이크 끊김 · 빠르기대로'·[마이크 다시] 그대로(${s.st}, 단추 ${s.btn})`);
  ok(s.d > df + 10, `실패한 뒤에도 마커는 빠르기대로 계속(${df} → ${s.d}칸)`);
  // ⑤ 다시 켜기 두 번 빠르게(늦게 받아짐) → 마이크 하나, 가던 자리부터
  const d1 = await p.evaluate(() => { window.__gumFail = 0; window.__gumDelay = 300; const b = document.getElementById('pfMiniMic'); const d = window.__pf.PF.sd.pos; b.click(); b.click(); return d; });
  const d2 = await p.evaluate(() => new Promise(res => { const t0 = performance.now(); (function w() { const P = window.__pf.PF; if (P.mic && P.mic.sp && P.mst === 'follow') return res(P.sd.pos); if (performance.now() - t0 > 8000) return res(-1); requestAnimationFrame(w); })(); }));
  await p.waitForTimeout(2000); s = await snap(p);
  ok(RUN.includes(s.st) && !s.mx && s.mic, `[마이크 다시] → 다시 따라감(${s.st})`);
  ok(s.live === 1, `[마이크 다시]를 두 번 눌러도 켜진 마이크는 하나(${s.live}개)`);
  ok(d2 >= d1, `다시 켠 바로 그때 가던 자리부터(누를 때 ${d1}칸 → 다시 켤 때 ${d2}칸)`);
  // ⑥ 듣는 기준을 빠르게 두 번 바꿈 → 마지막 것의 소리 · 시작할 마디 안내
  await p.evaluate(() => window.__pf.setOpen(true)); await p.waitForTimeout(200);
  const hv = await p.evaluate(() => [...document.querySelectorAll('#pfHear input')].map(i => i.value === 'other' ? document.getElementById('pfHearOther').value : i.value));
  const solo = hv.find(v => v !== 'all');
  await p.evaluate(k => { window.__pf.hear(k); window.__pf.hear('all'); }, solo);
  await p.waitForFunction(() => !window.__pf.PF.refBusy && window.__pf.PF.trk, null, { timeout: 120000 }).catch(() => {}); await p.waitForTimeout(300);
  const hk = await p.evaluate(() => ({ same: window.__pf.PF.refKey === window.__pf.refKey(), hear: window.__pf.PF.hear, st: window.__pf.PF.mst }));
  ok(hk.same && hk.hear === 'all', `듣는 기준을 '${solo}' → '합주'로 빠르게 바꾸면 합주 소리로 따라감(${hk.hear}, 열쇠 ${hk.same ? '같음' : '다름'})`);
  ok(hk.st === 'tap', `듣는 기준을 바꾼 뒤에는 '시작할 마디를 누르세요'(${hk.st})`);
  await p.evaluate(() => window.__pf.setOpen(false)); await p.waitForTimeout(300);
  // ⑦ 소리 듣고 ↔ 빠르기대로를 빠르게 오감(마이크 받기가 늦음) → 마이크 하나
  await p.evaluate(() => { window.__gumDelay = 400; window.__pf.setOpen(true); const c = v => document.querySelector(`#pfSrc button[data-src="${v}"]`).click(); c('beat'); c('mic'); c('beat'); c('mic'); });
  await p.waitForTimeout(3000); await p.evaluate(() => window.__pf.setOpen(false)); await p.waitForTimeout(500); s = await snap(p);
  ok(s.live === 1 && s.mic, `소리 듣고 ↔ 빠르기대로를 빠르게 오가도 켜진 마이크는 하나(${s.live}개, ${s.st})`);
  // ⑧ 끝냈다 다시 들어오며 펼치는 동안 보는 악보를 바꿈 → 들어가기가 끝나고 마이크가 켜짐
  await p.evaluate(() => window.__pf.exit(true)); await p.waitForTimeout(800);
  s = await snap(p); ok(s.live === 0, `끝내면 마이크가 모두 꺼짐(${s.live}개)`);
  const lk = await p.evaluate(() => { const L = window.__pf.looks(), x = L.find(x => x.kind === 'prn'); return x ? 'prn:' + x.name : null; });
  await p.evaluate(lk => { window.__gumDelay = 0; window.__pf.enter(); if (lk) window.__pf.look(lk); }, lk);
  const en = await p.waitForFunction(() => window.__pf.PF.on && window.__pf.PF.V && window.__pf.PF.mic && window.__pf.PF.mst === 'tap', null, { timeout: 60000 }).then(() => true).catch(() => false);
  s = await snap(p); ok(en, `펼치는 동안 보는 악보를 바꿔도 들어가기가 끝나고 마이크가 켜짐(${s.st}, 마이크 ${s.mic})`);
  // ⑨ 마디를 누른 채 천천히 밀기(0.9초) → '거기부터'로 옮기지 않음
  if (en) {
    await p.waitForTimeout(500); vb = await visBars(p); await goBar(p, vb[0]); await p.waitForTimeout(400);   // 424번: 기다림 → 한 번 더 = 바로 출발(따라가는 중이어야 천천히 밀기를 '거기부터'로 볼 수 있음)
    vb = await visBars(p); const far = vb[vb.length - 1], fx = await barXY(p, far, 0.5); const i0 = (await snap(p)).i0;
    const c = await p.context().newCDPSession(p);
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: fx.x, y: fx.y }] });
    for (let k = 1; k <= 10; k++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: fx.x - k * 3, y: fx.y + k * 2 }] }); await p.waitForTimeout(90); }
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(400);
    s = await snap(p); ok(s.i0 === i0, `${far}마디를 누른 채 천천히 밀면 거기로 옮기지 않음(시작 마디 차례 ${i0} → ${s.i0})`);
  }
  // ⑩ 처음 켤 때 마이크를 쓰지 못함(err) → [마이크 다시]로 바로 다시
  await p.evaluate(() => window.__pf.exit(true)); await p.waitForTimeout(500);
  await p.evaluate(() => { window.__gumFail = 1; window.__pf.enter(); });
  const er = await p.waitForFunction(() => window.__pf.PF.on && window.__pf.PF.mst === 'err', null, { timeout: 60000 }).then(() => true).catch(() => false);
  s = await snap(p); ok(er && s.btn, `처음 켤 때 마이크를 쓰지 못해도 [마이크 다시]가 나옴(${s.st}, 단추 ${s.btn})`);
  await p.evaluate(() => { window.__gumFail = 0; document.getElementById('pfMiniMic').click(); });
  const rt = await p.waitForFunction(() => window.__pf.PF.mic && window.__pf.PF.mst === 'tap', null, { timeout: 30000 }).then(() => true).catch(() => false);
  s = await snap(p); ok(rt && s.live === 1 && !s.btn, `[마이크 다시] → 마이크가 켜지고 시작할 마디 안내(${s.st}, 마이크 ${s.live}개)`);
  ok(p.errs.length === 0, `화면 오류 ${p.errs.length}`);
  await b2.close(); console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
})();
