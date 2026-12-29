const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js) — 맥 등은 SW_ROOT로 바꿈
// 439번: '내 악기'가 있으면 내 악기가 큰 기준 소리도 만들어 함께 견줌 · 조율 맞추기 — 앱에 이어진 것이 맞는지(정확도는 test/pffollow)
// node test/pwperform20.cjs [총보 접두어=9203ad49] [html=dist/index.html]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [preS = '9203ad49', html = 'dist/index.html'] = process.argv.slice(2), SM = __SWR + '/samples/';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await b.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true, permissions: ['microphone'] }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); }); p.on('console', m => { if (/내 악기가 큰/.test(m.text())) errs.push(m.text()); }); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(() => { window.__pfNoFs = 1; localStorage.setItem('hapju-tips-test', '1'); localStorage.setItem('hapju-perform', JSON.stringify({ v: 2, src: 'mic' })); });
  await p.goto('file://' + path.resolve(html)); await p.waitForFunction(() => window.__appReady === 'ok');
  const t = '/tmp/pick-' + preS + '-20-' + process.pid + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(preS)), t); await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(800);
  const ready = () => p.waitForFunction(() => window.__pf.PF.mst === 'tap' && window.__pf.PF.trk && !window.__pf.PF.refBusy, null, { timeout: 120000 }), T0 = Date.now();
  await p.evaluate(() => window.__pf.enter()); await ready(); const t1 = Date.now() - T0;
  const info = () => p.evaluate(() => { const P = window.__pf.PF, R = P.ref.R, A = R.alt; let same = 0, n = 0; if (A) for (let j = 0; j < Math.min(R.n, A.n); j++) { let d = 0, a = 0; for (let k = 0; k < 12; k++) { d += R.c[j * 12 + k] * A.c[j * 12 + k]; a += R.c[j * 12 + k] ** 2; } if (a > 0.5) { n++; same += d; } } return { own: P.ref.own, alt: !!A, n: R.n, an: A ? A.n : 0, sim: n ? same / n : 0, st: P.mst }; });
  let s = await info(); ok(!s.own && !s.alt, `내 악기를 안 고르면 예전처럼 기준 소리 하나(준비 ${t1}ms)`);
  // 설정에서 내 악기를 고름 → 새 기준 소리, 다시 '시작할 마디를 누르세요'
  const pick = async v => { await p.evaluate(v => { window.__pf.setOpen(true); const e = document.getElementById('pfMy'); e.value = v; e.dispatchEvent(new Event('change')); window.__pf.setOpen(false); }, v); await p.waitForTimeout(100); await ready(); };
  const keys = await p.evaluate(() => [...document.getElementById('pfMy').options].map(o => o.value).filter(Boolean)), role = await p.evaluate(ks => ks.map(k => window.__st.lineCfg[k].role), keys), mel = keys[role.indexOf('melody')], perc = keys[role.indexOf('perc')];
  let T = Date.now(); await pick(mel); s = await info(); ok(s.own === mel && s.alt && Math.abs(s.an - s.n) <= 2 && s.sim > 0.3 && s.sim < 0.995, `내 악기(선율)를 고르면 내 악기가 큰 기준 소리도(칸 ${s.n}/${s.an}, 닮음 ${s.sim.toFixed(2)}, ${Date.now() - T}ms)`);
  // 연주를 흉내 냄: 내 악기가 큰 소리 + 35센트 높은 조율 칸 → 마커가 따라가고 조율도 맞춤
  const run = cents => p.evaluate(async c => {
    const P = window.__pf.PF, R = P.ref.R, A = R.alt, L = P.mic.live, i0 = 2; P.mic.sp.onaudioprocess = null; P.mic.t = 1e15; window.__pf.from(window.__pf.order()[i0]); window.__pf.goNow(); P.tn = null;
    const bt = P.ref.plan.barTimes, j0 = Math.round((bt[i0].abs - 0.064) / 0.05), z = { c: new Float32Array(12), o: new Float32Array(12), fn: 0.2, f: 1, e: -30, sil: false, qz: 0 }; let err = 0, n = 0;
    for (let j = j0; j < Math.min(R.n, j0 + 1600); j++) { const fr = { c: A.c.subarray(j * 12, j * 12 + 12), o: A.o.subarray(j * 12, j * 12 + 12), fn: A.fn[j], f: 1, e: -20, sil: !!A.sil[j], qz: 0 }, k = c === 0 ? 0 : 4, tv = [0, 1, 2, 3, 4, 5].map(x => x === k ? fr : { ...z, sil: fr.sil }); window.__pf.frame({ ...tv[0], tv }, L); const w = bt.filter(b => b.abs <= j * 0.05 + 0.064).length - 1; n++; if (Math.abs(P.pos.i + P.pos.f - w - 0.5) > 1.5) err++; }
    return { err: err / n, cents: P.tn.cents, st: P.mst }; }, cents);
  s = await run(0); ok(s.err < 0.02 && s.cents === 0, `내 악기가 크게 들리는 연주를 따라감(1마디 넘게 틀린 칸 ${(s.err * 100).toFixed(1)}%, 조율 ${s.cents})`);
  await pick(perc); s = await info(); ok(s.own === perc && s.alt, `내 악기를 타악으로 바꾸면 다시 만듦(닮음 ${s.sim.toFixed(2)})`);
  s = await run(40); ok(s.cents === 40 && s.err < 0.15, `40센트 높은 연주: 조율을 ${s.cents}센트로 맞추고 따라감(틀린 칸 ${(s.err * 100).toFixed(1)}%)`);
  // 연주 중 마이크를 다시 켜도 자리를 지킴 · 내 악기를 '고르지 않음'으로 되돌리면 하나로
  await pick(''); s = await info(); ok(!s.own && !s.alt, `'고르지 않음'으로 되돌리면 기준 소리 하나`);
  await p.evaluate(k => { window.__pf.setOpen(true); window.__pf.hear(k); window.__pf.setOpen(false); }, mel); await p.waitForTimeout(100); await ready(); s = await info(); ok(!s.alt, `혼자 연습(그 악기만)이면 하나`);
  ok(!errs.length, `화면 오류 ${errs.length}`); await b.close(); fs.unlinkSync(t); console.log(bad ? `== 실패 ${bad}` : '== 모두 통과'); process.exit(bad ? 1 : 0);
})();
