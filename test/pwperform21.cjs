const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js) — 맥 등은 SW_ROOT로 바꿈
// 440번: '2nd time only' 도돌이(달빛항해 1~4·9~12마디) — 소리 듣고 출발은 타악 전주를 지나 합주가 들릴 때, 두 번째 차례에서
// node test/pwperform21.cjs [총보 접두어=6a8c363c] [html=dist/index.html]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [preS = '6a8c363c', html = 'dist/index.html'] = process.argv.slice(2), SM = __SWR + '/samples/';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await b.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true, permissions: ['microphone'] }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(() => { window.__pfNoFs = 1; localStorage.setItem('hapju-tips-test', '1'); localStorage.setItem('hapju-perform', JSON.stringify({ v: 2, src: 'mic' })); });
  await p.goto('file://' + path.resolve(html)); await p.waitForFunction(() => window.__appReady === 'ok');
  const t = '/tmp/pick-' + preS + '-21-' + process.pid + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(preS)), t); await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(800);
  if (process.env.SETTINGS) { await p.setInputFiles('#setImport', process.env.SETTINGS); await p.waitForTimeout(2500); }
  const ready = () => p.waitForFunction(() => window.__pf.PF.mst === 'tap' && window.__pf.PF.trk && !window.__pf.PF.refBusy, null, { timeout: 120000 });
  await p.evaluate(() => window.__pf.enter()); await ready();
  const s = await p.evaluate(() => { const P = window.__pf.PF, st = window.__st, o = P.ref.ord; return { wb: (P.ref.wb || []).slice(0, 24), n: o.slice(0, 24).map(k => st.bars[k].number), skip: P.ref.skip ? o.map((k, i) => { let c = 0; for (let j = 0; j <= i; j++) if (o[j] === k) c++; const L = st.lineIds.filter(id => P.ref.skip(id, k, c)); return L.length ? st.bars[k].number + '(' + c + '번째):' + L.join(',') : ''; }).filter(Boolean) : [] }; });
  console.log('마디', s.n.join(' ')); console.log('타악만', s.wb.join(' ')); console.log('쉬는 줄', s.skip.join(' '));

  if (preS === '6a8c363c') {
    ok(s.wb.slice(0, 4).every(x => x === 1) && s.wb.slice(4, 8).every(x => x === 0), '1~4마디 첫 번째는 타악만, 두 번째는 합주');
    ok(s.skip.some(x => x.startsWith('9(1번째)')) && !s.skip.some(x => /^(1|9)\(2번째\)/.test(x)) && !s.skip.some(x => /^(5|13)\(/.test(x)), '도돌이 밖 마디와 두 번째 차례는 그대로');
    // 1마디에서 소리를 기다림 → 타악 전주(첫 번째 차례의 기준 소리)에는 안 떠나고, 합주(두 번째)가 들리면 두 번째 차례에서 출발
    const run = await p.evaluate(async () => {
      const P = window.__pf.PF, R = P.ref.R, bt = P.ref.plan.barTimes, L = P.mic.live, J = i => Math.round((bt[i].abs - 0.064) / 0.05); P.mic.sp.onaudioprocess = null; P.mic.t = 1e15;
      document.getElementById('pfPlay').click(); await new Promise(r => setTimeout(r, 50)); const o = { i0: P.pos.i, st0: P.mst, toast: document.getElementById('pf').textContent.includes('타악 전주는 지나고') };
      const fr = j => ({ c: R.c.slice(j * 12, j * 12 + 12), o: R.o.slice(j * 12, j * 12 + 12), fn: R.fn[j], f: R.fn[j] * 10, e: -20 + 5 * R.fn[j], sil: false, qz: 0 }), room = () => ({ c: new Float32Array(12), o: new Float32Array(12), fn: 0, f: 0, e: -70, sil: true, qz: 1 });
      for (let k = 0; k < 40; k++) window.__pf.frame(room(), L);
      const pc = new Float32Array(12); [0, 4, 7, 11].forEach(k => { pc[(k + 3) % 12] = 0.6; }); for (let j = J(0); j < J(4); j++) window.__pf.frame({ ...fr(j), c: pc }, L); o.st1 = P.mst; o.i1 = P.pos.i;
      let at = null; for (let j = J(4); j < J(6); j++) { window.__pf.frame(fr(j), L); if (at == null && P.mst !== 'wait') at = (j - J(4)) * 0.05; } o.at = at; o.st2 = P.mst; o.i2 = P.pos.i; for (let j = J(6); j < J(9); j++) window.__pf.frame(fr(j), L); o.i3 = P.pos.i; o.f3 = P.pos.f; return o; });
    console.log(JSON.stringify(run)); ok(run.st0 === 'wait' && run.i0 === 4 && run.toast, '▶를 누르면 1마디(두 번째 차례)에서 합주를 기다린다고 알림');
    ok(run.st1 === 'wait' && run.i1 === 4, '타악 전주 네 마디 동안 출발하지 않음'); ok(run.at != null && run.at < 4 && run.i2 >= 5, `합주가 들리면 출발(${run.at == null ? '-' : run.at.toFixed(1)}초 뒤 알아챔)`); ok(run.i3 >= 8, `네 마디 늦지 않고 5마디로 이어 감(순서 ${run.i3}, ${run.f3.toFixed(2)})`);
  }
  ok(!errs.length, `화면 오류 ${errs.length}`); await b.close(); fs.unlinkSync(t); console.log(bad ? `== 실패 ${bad}` : '== 모두 통과'); process.exit(bad ? 1 : 0);
})();
