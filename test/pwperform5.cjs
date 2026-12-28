const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 391번: 연주모드 [멈춤]·[이어서](소리 듣고에서도 듣기를 쉼) · 화면 꺼짐 막기(설정과 상관없이, 풀리면 다시, 아이폰 홈 화면 앱 예비 동영상)
// node test/pwperform5.cjs [총보 접두어=9203ad49] [그림 접두어]   — [멈춤]은 앱이 만든 합주 소리(쉼 없이 32초)를 가짜 마이크로 들려줌
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [preS = '9203ad49', shot = ''] = process.argv.slice(2), SM = __SWR + '/samples/';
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
const bars = p => p.evaluate(() => { document.getElementById('pf').classList.add('pf-bars'); clearTimeout(window.__pf.PF.hideT); });
const wk = p => p.evaluate(() => window.__pf.wake());
(async () => {
  const b = await chromium.launch();
  // ── 화면 꺼짐 막기: '화면 켜 두기 = 끔'이어도 연주모드는 켜 둠, 시스템이 풀면 다시, 끝내면 원래대로
  let p = await open(b, { viewport: { width: 1280, height: 800 } }, preS, { v: 2, src: 'hand' });
  await p.evaluate(() => { const s = document.getElementById('wakeMode'); s.value = 'off'; s.dispatchEvent(new Event('change')); });
  await p.waitForTimeout(300); ok(!(await wk(p)).s, "'화면 켜 두기 = 끔' → 악보 화면에서는 켜 두지 않음");
  await enter(p); await p.waitForTimeout(400);
  let W = await wk(p); const api = await p.evaluate(() => 'wakeLock' in navigator);
  ok(W.s || W.nsOn || (W.fail && W.ns), `연주모드 → 화면 켜 둠(Wake Lock ${W.s ? '잡음' : W.fail ? '거절 → 예비 동영상' : '없음'}${api ? '' : ', API 없음'})`);
  ok(!W.ns || W.need, `예비 동영상은 필요할 때만(${W.ns ? '씀' : '안 씀'})`);
  await p.evaluate(() => window.__pf.exit(true)); await p.waitForTimeout(400);
  W = await wk(p); ok(!W.s && !W.nsOn, '끝내면 화면 켜 두기는 원래 설정(끔)대로');
  ok(p.errs.length === 0, `화면 오류 ${p.errs.length}`);
  // 멈춤 시험용 소리: 앱이 만든 합주 소리 32초(쉼 없음)
  const B = await p.evaluate(() => window.__pf.build());
  await b.close();
  // ── 아이패드 홈 화면 앱(iOS 17.2) → 예비 동영상, iOS 18.4 → Wake Lock만, Wake Lock이 거절되면 → 예비 동영상
  const b1 = await chromium.launch();
  const UA = v => `Mozilla/5.0 (iPad; CPU OS ${v} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${v.replace('_', '.')} Mobile/15E148 Safari/604.1`;
  const fakeWake = () => () => { const reqs = []; window.__wakeReqs = reqs; const mk = () => { const t = new EventTarget(); t.released = false; t.type = 'screen'; t.release = async () => { if (!t.released) { t.released = true; t.dispatchEvent(new Event('release')); } }; return t; };
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { if (window.__wakeDeny) throw new DOMException('denied', 'NotAllowedError'); const s = mk(); reqs.push(s); return s; } } }); };
  for (const [v, sa, deny, want, msg] of [['17_2', true, false, true, '아이패드 홈 화면 앱 iOS 17.2 → 예비 동영상도 틈'], ['18_4', true, false, false, 'iOS 18.4 홈 화면 앱 → Wake Lock만'], ['17_2', false, false, false, 'iOS 17.2 사파리 탭 → Wake Lock만'], ['', false, true, true, 'Wake Lock 거절(배터리 절약 등) → 예비 동영상']]) {
    const ctxo = { viewport: { width: 1180, height: 820 } }; if (v) Object.assign(ctxo, { userAgent: UA(v), hasTouch: true });
    const init = `window.__wakeDeny = ${deny}; (${fakeWake().toString()})();` + (sa ? "Object.defineProperty(navigator, 'standalone', { configurable: true, value: true });" : '');
    p = await open(b1, ctxo, preS, { v: 2, src: 'hand' }, init);
    await enter(p); await p.waitForTimeout(500); W = await wk(p);
    ok(W.ns === want && (deny || W.s), `${msg}(Wake Lock ${W.s ? '잡음' : '없음'}, 동영상 ${W.ns ? '씀' : '안 씀'})`);
    if (v === '17_2' && sa) {   // 시스템이 풀면(화면이 보이는 채로) 다시 잡음
      const n0 = await p.evaluate(() => window.__wakeReqs.length); await p.evaluate(() => window.__wakeReqs[window.__wakeReqs.length - 1].release()); await p.waitForTimeout(1500);
      const n1 = await p.evaluate(() => window.__wakeReqs.length); W = await wk(p);
      ok(n1 === n0 + 1 && W.s, `시스템이 Wake Lock을 풀면 다시 잡음(요청 ${n0} → ${n1})`);
      await p.evaluate(() => window.__pf.memo(true)); await p.waitForTimeout(200); W = await wk(p); ok(W.s, '메모 쓰는 동안에도 켜 둠');
      await p.evaluate(() => window.__pf.memo(false)); await p.evaluate(() => window.__pf.exit(true)); await p.waitForTimeout(400); W = await wk(p);
      ok(!W.nsOn, '끝내면 예비 동영상 멈춤');
    }
    ok(p.errs.length === 0, `화면 오류 ${p.errs.length}`); await p.context().close();
  }
  await b1.close();
  // 가짜 마이크 소리(32초)
  const buf = Buffer.from(B.b64, 'base64'); let o = 12, fmt = null, data = null;
  while (o < buf.length - 8) { const id = buf.toString('ascii', o, o + 4), n = buf.readUInt32LE(o + 4); if (id === 'fmt ') fmt = { ch: buf.readUInt16LE(o + 10), sr: buf.readUInt32LE(o + 12) }; if (id === 'data') { data = buf.subarray(o + 8, o + 8 + n); break; } o += 8 + n + (n & 1); }
  const fb = fmt.ch * 2, body = data.subarray(0, 32 * fmt.sr * fb);
  const hd = Buffer.alloc(44); hd.write('RIFF', 0); hd.writeUInt32LE(36 + body.length, 4); hd.write('WAVEfmt ', 8); hd.writeUInt32LE(16, 16); hd.writeUInt16LE(1, 20); hd.writeUInt16LE(fmt.ch, 22); hd.writeUInt32LE(fmt.sr, 24); hd.writeUInt32LE(fmt.sr * fb, 28); hd.writeUInt16LE(fb, 32); hd.writeUInt16LE(16, 34); hd.write('data', 36); hd.writeUInt32LE(body.length, 40);
  const wav = '/tmp/pf-hold.wav'; fs.writeFileSync(wav, Buffer.concat([hd, body]));
  // ── [멈춤] → 듣기 쉼(소리가 계속 나도 자리 그대로) + 카드 [이어서] → 다시 따라감
  const b2 = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + wav + '%noloop'] });
  p = await open(b2, { viewport: { width: 1280, height: 800 }, permissions: ['microphone'] }, preS, { v: 2, src: 'hand' });
  await enter(p); await p.evaluate(() => window.__pf.ensureRef());
  ok(await p.evaluate(() => document.getElementById('pfPlay').hidden), "'직접'에서는 [멈춤] 단추 없음");
  await p.evaluate(() => document.querySelector('#pfSrc button[data-src="mic"]').click());
  await p.waitForFunction(() => window.__pf.PF.mst === 'tap', null, { timeout: 60000 }).catch(() => {});   // 417번: 시작할 마디 안내 → [소리가 나면 시작]
  await p.evaluate(() => document.getElementById('pfTapSnd').click());
  const snap = t => p.evaluate(t => { const P = window.__pf.PF, k = P.pos ? window.__pf.order()[P.pos.i] : null; return { t, st: P.mst, bar: k != null ? window.__st.bars[k].number : 0, card: !document.getElementById('pfPause').hidden, res: !document.getElementById('pfResume').hidden, btn: document.getElementById('pfPlay').hidden ? '' : document.getElementById('pfPlay').textContent.trim() }; }, t);
  const s0 = Date.now(), T = () => Math.round((Date.now() - s0) / 100) / 10, log = [];
  while (T() < 9) { await p.waitForTimeout(500); log.push(await snap(T())); }
  const b9 = log[log.length - 1]; ok(b9.st === 'follow' && b9.btn === '멈춤', `소리 듣고 따라가는 중: 위 막대 [멈춤](${b9.bar}마디, ${b9.st})`);
  await bars(p); await p.click('#pfPlay'); await p.waitForTimeout(300);
  let h = await snap(T()); ok(h.st === 'pause' && h.card && h.res && h.btn === '이어서' && /듣기 쉬는 중/.test(await p.evaluate(() => document.getElementById('pfMicTxt').textContent)), `[멈춤] → 멈춤 카드 + [이어서], 칩 '멈춤 · 듣기 쉬는 중'(${h.bar}마디)`);
  if (shot) await p.screenshot({ path: shot + '_hold.png' });
  const hb = h.bar; while (T() < 15) { await p.waitForTimeout(500); log.push(await snap(T())); }
  h = await snap(T()); ok(h.st === 'pause' && h.bar === hb, `멈춘 동안 소리가 계속 나도 자리 그대로(${hb} → ${h.bar}마디, ${h.st})`);
  await p.click('#pfResume'); await p.waitForTimeout(200); h = await snap(T());
  ok(!h.card && h.st === 'tap' && !(await p.evaluate(() => document.getElementById('pfTap').hidden)) && h.btn === '', `[이어서] → 시작할 마디 안내(417번 — ${h.st})`);
  await p.evaluate(() => document.getElementById('pfTapSnd').click()); await p.waitForTimeout(200); h = await snap(T());
  ok((h.st === 'wait' || h.st === 'follow') && h.btn === '멈춤', `[소리가 나면 시작] → 다시 들음(${h.st})`);
  while (T() < 24) { await p.waitForTimeout(500); log.push(await snap(T())); }
  h = await snap(T()); ok(h.st !== 'pause' && h.bar > hb + 2, `다시 소리를 찾아 따라감(${hb} → ${h.bar}마디, ${h.st})`);
  await p.keyboard.press('Space'); await p.waitForTimeout(250); h = await snap(T()); ok(h.st === 'pause' && h.res, '스페이스 → 멈춤');
  await p.keyboard.press('Space'); await p.waitForTimeout(250); h = await snap(T()); ok(h.st === 'tap', '스페이스 → 이어서(시작할 마디 안내)');
  await p.keyboard.press('Space'); await p.waitForTimeout(250); h = await snap(T()); ok(h.st !== 'tap' && h.st !== 'pause' && h.btn === '멈춤', `안내 중 스페이스 → 보이는 마디부터(${h.st})`);
  await p.keyboard.press('Space'); await p.waitForTimeout(250);
  await p.evaluate(() => document.querySelector('#pfJumps button').click()); await p.waitForTimeout(250); h = await snap(T());
  ok(h.st !== 'pause' && !h.card && h.bar <= 2 && h.btn === '멈춤', `멈춘 뒤 바로 가기 '처음' → 1마디부터 다시 들음(${h.bar}마디, ${h.st})`);
  console.log(log.filter((x, i) => i % 2 === 0).map(x => `${x.t}s ${x.st} ${x.bar}${x.card ? ' [카드]' : ''}`).join(' | '));
  ok(p.errs.length === 0, `화면 오류 ${p.errs.length}`);
  await b2.close();
  console.log(bad ? 'FAIL ' + bad : 'ALL OK'); process.exit(bad ? 1 : 0);
})();
