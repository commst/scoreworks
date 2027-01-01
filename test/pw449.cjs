const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js) — 맥 등은 SW_ROOT로 바꿈
// 449번 시험: 전체 점검에서 찾은 것 — ⏹이 '미리 만들던 소리'를 기다리는 때도 먹는지 · 소리를 만드는 중에 연주모드를 나가면 소리가 나지 않는지 · [▶ 이 마디] 뒤 재생이 멈추지 않는지
// · 설정을 받은 뒤 되돌리기해도 받은 수정이 남는지 · 장구 '덩'이 갈라지지 않는지 · 선율 줄이 많은 MIDI의 채널 · 서버 오류 때 기억한 판 · 쓰던 메모와 막 바꾼 설정이 화면을 닫아도 남는지
// node test/pw449.cjs [html=dist/index.html]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http'), url = require('url');
const HTML = process.argv[2] || 'dist/index.html', SM = __SWR + '/samples/';
let bad = 0; const T0 = Date.now(), ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m + (process.env.TIME ? ' [' + (Date.now() - T0) + 'ms]' : '')); if (!c) bad++; };
(async () => {
  // ① 소리 엔진: '사람처럼 연주'를 켜도 두 손이 같이 치는 자리는 같은 때(덩)
  const { renderPlan } = await import(url.pathToFileURL(path.resolve('src/audio-engine.js'))), fr = (n, d) => ({ n, d, v: n / d });
  const bars = Array.from({ length: 60 }, (_, i) => ({ number: i + 1, barLen: fr(3, 4), timesig: [6, 8], events: [0, 1, 2, 3, 4, 5].flatMap(k => ['R', 'L'].map(v => ({ t: fr(k, 8), dur: fr(1, 8), voice: v, line: '0', pos: v === 'R' ? 4 : 0, accent: false, grace: 0, roll: false }))) }));
  const H = renderPlan(bars, bars.map((_, i) => i), { tempoRows: [{ start: 1, unit: 'dq', bpm: 80 }], speed: 1, sounds: { '0:R': '따', '0:L': '궁' }, melodic: {}, lineGain: {}, human: true }).hits;
  const ta = H.filter(h => h[1] === '따').map(h => h[0]).sort((a, b) => a - b), gu = H.filter(h => h[1] === '궁').map(h => h[0]).sort((a, b) => a - b), gap = Math.max(...ta.map((t, i) => Math.abs(t - gu[i]))), moved = new Set(ta.map((t, i) => (t - Math.round(t / 0.25) * 0.25).toFixed(4))).size;
  ok(ta.length === 360 && gap < 1e-6 && moved > 50, `장구 두 손이 같은 때(가장 큰 차이 ${(gap * 1000).toFixed(2)}ms), 때 흔들림은 그대로(${moved}가지)`);

  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, permissions: ['microphone'], acceptDownloads: true }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/**', r => { const f = __SWR + '/work/vrv/node_modules/verovio/' + r.request().url().split(/verovio@[^/]+\//)[1]; fs.existsSync(f) ? r.fulfill({ path: f, contentType: 'text/javascript' }) : r.abort(); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(() => { window.__pfNoFs = 1; localStorage.setItem('hapju-tips-test', '1'); localStorage.setItem('hapju-tips-edit', '1'); });
  await p.goto('file://' + path.resolve(HTML)); await p.waitForFunction(() => window.__appReady === 'ok');
  const t = `/tmp/pick-449-${process.pid}.pdf`; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith('9203ad49')), t); await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  const st = () => p.evaluate(() => ({ playing: window.__pa.state.playing, now: document.getElementById('nowText').textContent, dis: document.getElementById('playBtn').disabled, fresh: !!window.__pa.state.rendered && !window.__pa.state.dirty }));
  const idle = async () => { await p.mouse.move(5, 5); await p.waitForFunction(() => document.getElementById('playBtn').disabled === false, null, { timeout: 60000 }); };
  // ② 미리 만들던 소리를 기다리는 때 ⏹ — 손을 쉬어 미리 만들기가 시작되면(소리 만드는 함수가 녹음을 받는 사이) ▶ ⏹
  const waitPre = () => p.evaluate(async () => { const S = window.__pa.state; for (let i = 0; i < 1500; i++) { if (!S.dirty && !(S.rendered && S.rendered.bars === S.bars)) return true; await new Promise(r => setTimeout(r, 10)); } return false; });
  await p.evaluate(() => { const S = window.__pa.state; S.rendered = null; S.dirty = true; document.getElementById('optMetro').click(); });
  const pre = await waitPre(); await p.evaluate(() => document.getElementById('playBtn').click()); let s = await st();
  ok(pre && s.dis && !s.playing, `미리 만드는 중에 ▶ → 기다림 (${s.now})`);
  await p.evaluate(() => document.getElementById('barsStopBtn').click()); await idle(); await p.waitForTimeout(400); s = await st();
  ok(!s.playing && /정지/.test(s.now), `기다리는 중 ⏹ → 재생하지 않음 (${s.now})`);
  // ③ 처음부터 만드는 중 ⏹ → 정지, ⏹ 뒤 다시 ▶ → 재생
  const dirty = () => p.evaluate(() => { const S = window.__pa.state; S.rendered = null; S.dirty = true; });
  await dirty(); await p.evaluate(() => { document.getElementById('playBtn').click(); setTimeout(() => document.getElementById('barsStopBtn').click(), 60); }); await p.waitForTimeout(200); await idle(); await p.waitForTimeout(300); s = await st();
  ok(!s.playing && /정지/.test(s.now), '만드는 중 ⏹ → 정지');
  await dirty(); await p.evaluate(async () => { document.getElementById('playBtn').click(); await new Promise(r => setTimeout(r, 40)); document.getElementById('barsStopBtn').click(); document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true })); }); await p.waitForTimeout(200); await idle(); await p.waitForTimeout(300); s = await st();
  ok(s.playing, `⏹ 뒤에 다시 재생을 누르면 마지막에 누른 대로 재생 (${s.now})`); await p.evaluate(() => document.getElementById('barsStopBtn').click());
  // ④ 연주모드 '빠르기대로'에서 소리를 만드는 중에 나가면 밖에서 소리가 나지 않음
  await p.evaluate(() => localStorage.setItem('hapju-perform', JSON.stringify({ v: 2, src: 'beat' }))); await dirty();
  await p.evaluate(() => window.__pf.enter()); await p.waitForTimeout(500); await dirty();
  await p.evaluate(() => { document.getElementById('pfPlay').click(); setTimeout(() => window.__pf.exit(true), 50); }); await p.waitForTimeout(300); await idle(); await p.waitForTimeout(400); s = await st();
  ok(!s.playing && !(await p.evaluate(() => window.__pf.PF.on)), `연주모드: 소리를 만드는 중에 나가면 재생되지 않음 (${s.now})`);
  // ⑤ [▶ 이 마디]를 듣다 ⏹ → 그 앞 마디부터 재생하면 멈추지 않고 지나감
  const r5 = await p.evaluate(async () => {
    const S = window.__pa.state;
    const key = String(S.lineIds.map(id => window.__pa.cfgKey(id)).find(k => S.lineCfg[k].role === 'melody' && S.bars[6].events.some(e => String(e.line) === k && e.midis)));
    return { key }; }).catch(e => ({ err: e.message }));
  await p.click('#svEdit'); await p.waitForTimeout(2500);
  if (r5.key) {
    const id = await p.evaluate(k => window.__ed.ids().filter(x => /_6_R\d+$/.test(x)).find(x => { window.__ed.select(x); return (window.__ed.ctx() || {}).key === k; }), r5.key); await p.evaluate(id => window.__ed.select(id), id);
    await p.evaluate(() => window.__chk.playBar()); await p.waitForFunction(() => window.__pa.state.playing, null, { timeout: 60000 }); await p.waitForTimeout(500); await p.evaluate(() => document.getElementById('barsStopBtn').click());
    const left = await p.evaluate(() => !!window.__chk.one()); ok(!left, "[▶ 이 마디]를 듣다 ⏹ → 다음 재생이 그 마디에서 멈추지 않음");
  } else ok(false, '[▶ 이 마디] 시험 준비 ' + JSON.stringify(r5));
  await p.evaluate(() => document.getElementById('svPractice').click()); await p.waitForTimeout(300);
  // ⑥ 설정 파일을 받은 뒤 되돌리기 — 받은 수정은 남고, 받기 전에 내가 고친 것만 되돌아감
  const r6 = await p.evaluate(async () => {
    const S = window.__pa.state, k = String(S.lineIds.map(id => window.__pa.cfgKey(id)).find(k => S.lineCfg[k].role === 'melody')), T = window.__chk;
    const pick = (bi0) => { for (let bi = bi0; bi < S.bars.length; bi++) { const L = T.raw(k, bi); if (L.length && L[0].midis) return { bi, e: L[0] }; } };
    const A = pick(2), B = pick(A.bi + 1); T.setEdit(k, A.bi, 'R', 0, A.e, { m: [A.e.midis[0] + 1] }); window.__eds.save('받기 시험'); T.undo(); const n0 = T.count();   // 456번: 같은 편집본을 받을 때(다른 편집본은 섞이지 않음 — pw456)
    // 받을 설정: B 마디를 고친 것만 담은 묶음
    T.setEdit(k, B.bi, 'R', 0, B.e, { m: [B.e.midis[0] + 2] }); const got = T.bundle(); T.undo();
    T.setEdit(k, A.bi, 'R', 0, A.e, { m: [A.e.midis[0] + 1] }); const n1 = T.count(); T.apply(got); const n2 = T.count(); T.undo(); const n3 = T.count(); T.undo();
    return { n0, n1, n2, n3 }; });
  ok(r6 && r6.n0 === 0 && r6.n1 === 1 && r6.n2 === 2 && r6.n3 === 1, `설정을 받은 뒤 되돌리기: 받은 수정은 남음 ${JSON.stringify(r6)}`);
  // ⑦ MIDI: 선율 줄 26개(악기 여럿) — 타악 채널로 나가는 선율이 없고, 채널마다 악기가 하나
  const m = await p.evaluate(() => window.__chk.midi(26));
  if (m) { const d = Buffer.from(m), ch = new Map(); let pos = 14, drumProg = false; while (pos < d.length) { const L = d.readUInt32BE(pos + 4), e = pos + 8 + L; for (let i = pos + 8; i < Math.min(e, pos + 90); i++) if ((d[i] & 0xf0) === 0xc0 && d[i - 1] === 0 && (d[i + 3] & 0xf0) === 0xb0) { const c = d[i] & 15; if (c === 9) drumProg = true; (ch.get(c) || ch.set(c, new Set()).get(c)).add(d[i + 1]); break; } pos = e; }
    ok(ch.size > 5 && !drumProg && [...ch.values()].every(x => x.size === 1), `MIDI 선율 26줄: 채널 ${ch.size}개, 채널마다 악기 하나, 타악 채널에 선율 없음`); } else ok(false, 'MIDI 시험 준비');
  // ⑧ 쓰던 메모·막 바꾼 설정: [완료]를 누르거나 0.7초가 지나기 전에 화면이 가려져도(탭 닫기·다른 앱) 저장됨, 메모 쓰기는 이어짐
  await p.evaluate(() => document.getElementById('viewScore').click()); await p.waitForTimeout(800);
  await p.evaluate(() => { document.getElementById('svMemo').click(); document.getElementById('memoModeBtn').click(); }); await p.waitForTimeout(200);
  const pg = await p.locator('#svWrap .sv-page').first().boundingBox(); await p.mouse.click(pg.x + pg.width * 0.4, Math.max(pg.y, 200) + 160); await p.waitForTimeout(200); await p.keyboard.type('hold here'); await p.waitForTimeout(900);
  const hide = () => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); delete document.visibilityState; };
  const got = await p.evaluate(h => { const S = window.__pa.state, all = pre => Object.keys(localStorage).filter(k => k.startsWith(pre)).map(k => localStorage.getItem(k)).join(''); const m0 = /hold here/.test(all('hapju-memo:')), sp = document.getElementById('speed'); sp.value = '85'; sp.dispatchEvent(new Event('input', { bubbles: true })); sp.dispatchEvent(new Event('change', { bubbles: true }));
    const s0 = all('hapju-settings:'); (0, eval)('(' + h + ')')(); return { m0, m1: /hold here/.test(all('hapju-memo:')), set: all('hapju-settings:') !== s0, ed: !!document.querySelector('.sv-memo.editing') }; }, hide.toString());
  await p.keyboard.type(' ok'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  const fin = await p.evaluate(() => { const v = Object.values(window.__pa.state.memos || {}).map(m => m.t); document.querySelector('#memoModeBar .btn').click(); return v; });
  ok(!got.m0 && got.m1 && got.ed && fin.length === 1 && fin[0] === 'hold here ok', `쓰던 메모: 화면이 가려지면 저장, 쓰기는 이어짐 ${JSON.stringify([got, fin])}`); ok(got.set, '막 바꾼 설정: 화면이 가려지면 바로 저장');
  ok(!errs.length, `화면 오류 ${errs.length} ${errs.slice(0, 3).join(' | ')}`);
  await b.close(); fs.unlinkSync(t);

  // ⑨ 서비스 워커: 서버가 503·404를 주면 기억한 판을 보임
  let mode = 'ok'; const sw = fs.readFileSync('sw.js', 'utf8'), srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; if (u === '/sw.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); r.end(sw); return; } if (u === '/') { if (mode !== 'ok') { r.writeHead(503, { 'content-type': 'text/html; charset=utf-8' }); r.end('<title>오류</title>'); return; } r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end('<title>앱</title><script>navigator.serviceWorker.register("sw.js")</script>'); return; } r.writeHead(404); r.end(); });
  await new Promise(r => srv.listen(0, r)); const U = `http://localhost:${srv.address().port}/`, b2 = await chromium.launch(), p2 = await (await b2.newContext()).newPage(); await p2.route(/^https:/, r => r.abort());
  await p2.goto(U); await p2.evaluate(() => navigator.serviceWorker.ready); await p2.waitForTimeout(500); await p2.reload(); await p2.waitForTimeout(500); mode = 'bad'; await p2.reload(); const ti = await p2.title();
  ok(ti === '앱', `서버가 오류를 줄 때 기억한 판으로 열림 (${ti})`); await b2.close(); srv.close();
  console.log(bad ? `== 실패 ${bad}` : '== 모두 통과'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('시험 오류', e.stack.split('\n').slice(0, 3).join('\n')); process.exit(2); });
