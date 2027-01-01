const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 459번: 연습 녹음 — 소리 듣고 따라가면서(마이크 하나를 함께). 파일·자르기·탈 난 때는 pwperform26
//   ① 따라가며 녹음: 마이크는 하나, 따라가기 그대로 ② 멈춤 → 멈춤 카드 줄·녹음은 계속·'연주한 곳' ③ 따라가는 중 끝내면 창 없이 짧은 글 ④ [마이크 다시] → 같은 녹음에 이어서·마이크 하나
//   ⑤ 녹음 중 '악보만 보기'로 바꿔도 계속, 다시 소리 듣기로 바꿔도 마이크 하나 ⑥ '▶ 시작하면 녹음도 함께' ⑦ 목록을 열면 듣기 멈춤
// node test/pwperform27.cjs [총보 접두어=9203ad49] [그림 폴더]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [preS = '9203ad49', shot] = process.argv.slice(2), SM = __SWR + '/samples/';
const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
async function open(b, ctxo, pre, perf, init) {
  const ctx = await b.newContext({ ...ctxo }); const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => { p.errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(o => { window.__pfNoFs = 1; window.__recMs = 500; localStorage.setItem('hapju-tips-test', '1'); localStorage.setItem('hapju-perform', JSON.stringify(o)); }, perf);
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
  const wav = '/tmp/pf-459b.wav'; fs.writeFileSync(wav, Buffer.concat([hd, body]));
  const b2 = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + wav] });
  const tab = { viewport: { width: W, height: H }, hasTouch: true, isMobile: false, permissions: ['microphone'] };
  // 마이크 받기를 감쌈: 받은 것 모두 기록(살아 있는 트랙 수) · __gumFail이면 실패 · __gumDelay만큼 늦게
  p = await open(b2, tab, preS, { v: 2, src: 'mic' }, () => { window.__streams = []; const md = navigator.mediaDevices, g = md.getUserMedia.bind(md);
    md.getUserMedia = c => window.__gumFail ? Promise.reject(Object.assign(new Error('NotFound'), { name: 'NotFoundError' })) : new Promise(r => setTimeout(r, window.__gumDelay || 0)).then(() => g(c)).then(s => { window.__streams.push(s); return s; }); });
  const T = () => p.evaluate(() => window.__rec.t()), live = () => p.evaluate(() => window.__streams.filter(s => s.getAudioTracks().some(t => t.readyState === 'live')).length), all = () => p.evaluate(() => window.__rec.all());
  const txt = s => p.evaluate(s => { const e = document.querySelector(s); return e && e.getClientRects().length ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, s), snapS = async n => { if (shot) { fs.mkdirSync(shot, { recursive: true }); await p.screenshot({ path: `${shot}/m${n}.png` }); } };
  const wait = async (f, a, t = 8000) => { const e = Date.now() + t; for (;;) { if (await p.evaluate(f, a).catch(() => false)) return true; if (Date.now() > e) return false; await p.waitForTimeout(50); } };
  await enter(p); await startFollow(p); await p.click('#pfRec'); ok(await wait(() => window.__rec.t() > 1), '따라가는 중 [녹음] 시작'); await p.waitForTimeout(6000); let s = await snap(p);
  ok(RUN.includes(s.st) && !s.mx && await live() === 1, `녹음하며 그대로 따라감(${s.st}, ${s.bar}마디) · 마이크 하나`); ok((await p.evaluate(() => { const k = window.__rec.REC.r.pk; return k.filter(v => v > 20).length / k.length; })) > 0.6, '소리 크기가 모임'); await snapS(1);
  await p.click('#pfPlay'); await p.waitForTimeout(700); const t0 = await T(); await p.waitForTimeout(700); ok(/녹음 중 0:\d\d/.test(await txt('#pfRecRow')) && /멈춘 동안에도/.test(await txt('#pfRecRow')) && await T() > t0 + 0.5, `멈춤 카드: ${await txt('#pfRecRow')}`); await snapS(2);
  await p.click('#pfRecEnd'); ok(await wait(() => !document.getElementById('pfRecDone').hidden), '[녹음 끝내기] → 끝 안내'); let L = await all(); ok(L[0].takes.length === 1 && /^(처음|\d+|[A-Z]) → \S+$/.test(L[0].takes[0].l) && L[0].takes[0].b - L[0].takes[0].a > 5, `연주한 곳: ${JSON.stringify(L[0].takes)}`); ok(!await txt('#pfPause'), '끝 안내가 떠 있으면 멈춤 카드는 숨음'); ok(await live() === 1 && (await snap(p)).mic, '녹음을 끝내도 따라가기 마이크는 그대로'); await snapS(3);
  await p.click('#pfRecDoneX'); ok(/녹음 목록 1/.test(await txt('#pfRecRow')), `멈춤 카드(녹음 안 할 때): ${await txt('#pfRecRow')}`); await snapS(4);
  await p.click('#pfRecRow .pf-recl'); await wait(() => document.querySelectorAll('.rc-row').length === 1); await p.click('.rc-pl'); ok(await wait(() => window.__rec.REC.au && window.__rec.REC.au.currentTime > 0.4) && (await snap(p)).st === 'pause', '목록에서 들어도 따라가기는 멈춘 채'); await p.keyboard.press('Escape');
  // ③ 따라가는 중에 끝내기
  const vb = await visBars(p); await goBar(p, vb[0]); await p.waitForTimeout(600); await p.click('#pfRec'); await wait(() => window.__rec.t() > 4); await p.click('#pfRec'); await p.click('#pfRec'); ok(await wait(() => /녹음을 저장했어요/.test(document.getElementById('pfToast').textContent)), `따라가는 중 끝내면 짧은 글만: ${await txt('#pfToast')}`); s = await snap(p); ok(!await txt('#pfRecDone') && RUN.includes(s.st), `창은 안 뜨고 계속 따라감(${s.st})`);
  // ④
  await p.click('#pfRec'); await wait(() => window.__rec.t() > 2); await p.evaluate(() => window.__pf.PF.mic.st.getTracks().forEach(t => t.stop())); ok(await wait(() => window.__pf.PF.mst === 'micx' && /끊김/.test(document.getElementById('pfRec').textContent)), '마이크 빠짐 → 빠르기대로 + 녹음 끊김'); const t1 = await T(); await p.click('#pfMiniMic'); ok(await wait(t => window.__rec.t() > t + 1, t1) && await live() === 1, '[마이크 다시] → 같은 녹음에 이어서, 마이크 하나'); await p.waitForTimeout(600); s = await snap(p); ok(RUN.includes(s.st) && !s.mx, `따라가기도 이어짐(${s.st})`);
  // ⑤
  const src = v => p.evaluate(v => document.querySelector(`#pfSrc [data-src="${v}"]`).click(), v), id = await p.evaluate(() => window.__rec.REC.r.id); await src('hand'); await p.waitForTimeout(700); let t2 = await T(); await p.waitForTimeout(800); ok(await T() > t2 + 0.6 && await live() === 1 && !(await snap(p)).mic, "녹음 중 '악보만 보기'로 바꿔도 계속 녹음"); await src('mic'); ok(await wait(() => window.__pf.PF.trk, null, 60000) && await live() === 1 && await p.evaluate(() => window.__rec.REC.r.id) === id, '다시 소리 듣기 — 같은 녹음, 마이크 하나'); t2 = await T(); await src('hand'); await p.evaluate(() => window.__rec.stop('user')); await wait(() => !window.__rec.REC.r); await p.waitForTimeout(700); ok(await live() === 0, '악보만 보기에서 끝내면 마이크 꺼짐'); L = await all(); ok(Math.abs(L[0].dur - t2) < 1.5 && L[0].segs === 2, `이어진 길이 ${L[0].dur.toFixed(1)}초(${t2.toFixed(1)})`);
  // ⑥
  await p.evaluate(() => { const c = document.getElementById('pfRecDoneX'); if (c.offsetParent) c.click(); document.getElementById('pfRecAuto').click(); }); await src('mic'); await wait(() => window.__pf.PF.mst === 'tap', null, 60000); ok(await T() < 0, '▶ 전에는 녹음하지 않음'); await p.click('#pfPlay'); ok(await wait(() => window.__rec.t() > 0.5), "'▶ 시작하면 녹음도 함께'"); await p.evaluate(() => window.__pf.exit(true)); await p.waitForTimeout(900); ok(await live() === 0 && !(await all())[0].live, '나가면 저장하고 마이크 꺼짐');
  ok(!p.errs.length, '오류 없음'); await b2.close(); console.log(bad ? `FAIL ${bad}` : '모두 통과'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL 멈춤', e.message.slice(0, 400)); process.exit(1); });
