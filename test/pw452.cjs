const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js) — 맥 등은 SW_ROOT로 바꿈
// 452번 시험(재생·소리): 숫자 칸을 천천히 쳐도 바뀌지 않는지 · 멈춘 뒤 ⏪⏩ 자리 · ⏹은 처음으로 · 두 번째 차례에서 이어 듣기 · 재생 중 바꾸는 사이 속도 · 소리 만드는 중 들어보기
// · 순서에 없는 마디 · 새 곡에 앞 곡 속도·반복이 남지 않는지 · [▶ 이 마디]가 그 마디에서 멈추는지 · MIDI가 재생과 같은지
// node test/pw452.cjs [html=dist/index.html]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const HTML = process.argv[2] || 'dist/index.html', SM = __SWR + '/samples/';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  // 앱 안 함수를 바로 부르려고 시험용 사본에만 창구(__ev)를 하나 냄
  let h = fs.readFileSync(HTML, 'utf8'); const at = h.indexOf('window.SWS = SWS;'), F = `/tmp/pw452-${process.pid}.html`; if (at < 0) throw new Error('window.SWS 자리를 못 찾음'); fs.writeFileSync(F, h.slice(0, at) + 'window.__ev = s => eval(s); ' + h.slice(at));
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/**', r => { const f = __SWR + '/work/vrv/node_modules/verovio/' + r.request().url().split(/verovio@[^/]+\//)[1]; fs.existsSync(f) ? r.fulfill({ path: f, contentType: 'text/javascript' }) : r.abort(); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(() => { window.__noPre = 1; localStorage.setItem('hapju-tips-test', '1'); localStorage.setItem('hapju-tips-edit', '1'); });
  await p.goto('file://' + F); await p.waitForFunction(() => window.__appReady === 'ok');
  const ev = s => p.evaluate(s => window.__ev(s), s), wait = ms => p.waitForTimeout(ms);
  const load = async pre => { const t = `/tmp/pick-452-${process.pid}.pdf`; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); await p.evaluate(() => { document.getElementById('fileInfo').textContent = ''; }); await p.setInputFiles('#pdfInput', t); await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent) && !window.__ev('loadingNew'), null, { timeout: 90000 }); await wait(300); };
  const st = () => ev(`({ pl: state.playing && !audio.paused, n: lastNow, from: +$('from').value, to: +$('to').value, now: $('nowText').textContent, fill: $('trackFill').style.width, msg: $('msg').textContent, wait: LIVE.wait, res: resumeAt && resumeAt.n })`);
  const go = async n => { await p.waitForFunction(() => window.__ev('state.playing && !audio.paused && audio.currentTime > .05 && !building && !swapping && lastNow != null'), null, { timeout: 25000 }); await wait(250); return st(); };
  const setSel = (id, v) => ev(`(() => { const e = $('${id}'); if (e.type === 'checkbox') e.checked = ${JSON.stringify(v)}; else e.value = ${JSON.stringify(v)}; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); })()`);

  await load('5b1d4e9f');   // 남도아리랑 피리(194마디, 도돌이 없음)
  let s; await setSel('optCount', false);
  // ① 마디 칸: 10을 넣고 끝 칸에 '1' … 쉬었다 '5' → 10~15 (전에는 1~10으로 뒤바뀌고 105)
  await setSel('from', '10'); await wait(900); await p.focus('#to'); await p.keyboard.press('Control+A'); await p.keyboard.type('1'); await wait(1100); await p.keyboard.type('5'); await p.keyboard.press('Enter'); await wait(100); s = await st();
  ok(s.from === 10 && s.to === 15, `끝 마디를 천천히 쳐도 10~15 (${s.from}~${s.to})`);
  await p.keyboard.press('Control+A'); await p.keyboard.type('3'); await wait(100); await p.keyboard.press('Enter'); await wait(100); s = await st(); ok(s.from === 3 && s.to === 3, `다 친 뒤에는 예전처럼 맞춤 (${s.from}~${s.to})`);
  await ev(`showTab('save', true); $('saveDiff').open = true`); await p.focus('#sSpeed'); await p.keyboard.press('Control+A'); await p.keyboard.type('7'); await wait(1100); await p.keyboard.type('5'); await p.keyboard.press('Enter'); ok(await ev(`$('sSpeed').value`) === '75', `음원 저장 속도도 (${await ev(`$('sSpeed').value`)})`);
  await ev(`$('rangeAll').click(); $('sSync').click(); $('jumpN').value = 4`);
  // ② 50마디에서 멈추고 조옮김을 바꾼 뒤 ⏩ → 54마디 (전에는 5마디)
  await ev(`void playFromBar(50)`); await go(); await ev('pause()'); await setSel('sTranspose', '2'); await ev(`$('jumpFwd').click()`); s = await go(); ok(s.n === 54, `멈춘 뒤 설정을 바꾸고 ⏩ 4 → ${s.n}마디(54)`);
  await ev(`pause(); $('jumpBack').click()`); s = await go(); ok(s.n === 50, `멈춘 채 ⏪ 4 → ${s.n}마디(50)`);
  // ③ ⏹ → 진행 막대 처음으로, ⏩는 처음에서
  await ev(`$('barsStopBtn').click()`); s = await st(); ok(parseFloat(s.fill) === 0 && await ev('audio.currentTime') === 0, `⏹ → 진행 막대 ${s.fill}`); await ev(`$('jumpFwd').click()`); s = await go(); ok(s.n === 5, `⏹ 뒤 ⏩ 4 → ${s.n}마디(5)`);
  // ④ 구간 20~30의 22마디에서 ⏪ 4: 구간은 그대로, 20마디부터
  await ev(`stop(); $('from').value = 20; $('to').value = 30; changed(); void playFromBar(22)`); await go(); await ev(`pause(); changed(); $('jumpBack').click()`); s = await go(); ok(s.n === 20 && s.from === 20 && s.to === 30, `구간 밖으로는 나가지 않음 (${s.n}마디, 구간 ${s.from}~${s.to})`);
  // ⑤ 소리를 만드는 중 [들어보기] → 곡은 시작하지 않고 시연만
  await ev(`stop(); changed(); void play(0)`); await ev(`(() => { const c = toneCards['inst:piri']; void tonePreview('inst', 'piri', c.play); })()`); await p.waitForFunction(() => window.__ev('!building && !!demoAudio'), null, { timeout: 60000 }); await wait(500); s = await st(); ok(!s.pl && await ev('!demoAudio.paused'), '소리 만드는 중 [들어보기] → 시연만 울림');
  await ev(`void play(0)`); s = await go(); ok(s.pl && await ev('!demoAudio'), '재생하면 시연은 멈춤');
  // ⑥ 속도·반복을 바꾸고 새 곡을 열면 새 곡은 100%·반복 없음·도돌이대로
  await ev(`stop()`); for (const [k, v] of [['speed', '60'], ['optLoop', true], ['optRamp', true], ['optRepeat', false], ['ritF', '50']]) await setSel(k, v); await wait(900);
  await load('d034edf2'); const O = await ev(`[$('speed').value, $('speedVal').textContent, $('optLoop').checked, $('optRamp').checked, $('optRepeat').checked, $('ritF').value, audio.loop, $('dockLoop').getAttribute('aria-pressed')].join()`);
  ok(O === '100,100%,false,false,true,80,false,false', `새 곡은 처음 설정으로 (${O})`);
  // ⑦ 두 번째 차례(1-41, 10-89의 뒤 12마디)에서 멈추고 설정을 바꾼 뒤 이어 들으면 두 번째 차례 그대로
  await setSel('optCount', false); await ev('state.tempoRows.forEach(r => { r.bpm = r.bpm || 90; }); changed(); void play(0)'); await go(); await ev(`(() => { const t = state.rendered.plan.barTimes.filter(b => b.number === 12)[1]; void play(t.abs + .1); })()`); await go(); await ev('pause()'); await setSel('sTranspose', '1'); await ev('void resume()'); s = await go();
  const ps = await ev(`(() => { const t = audio.currentTime, l = state.rendered.plan.barTimes; let c = 0; for (const b of l) if (b.abs <= t + .1 && b.number === 12) c++; return c; })()`); ok(s.n === 12 && ps === 2, `두 번째 차례 12마디에서 이어짐 (${s.n}마디, ${ps}번째)`);
  // ⑧ 재생 중 메트로놈을 켜고(뒤에서 다시 만드는 사이) 속도를 바꿔도 멈추지 않고, 둘 다 반영됨
  await setSel('optMetro', true); await wait(60); const w0 = (await st()).wait; await setSel('speed', '80'); await wait(80); s = await st(); ok(w0 && s.pl, '바꾸는 중에 속도를 움직여도 계속 재생');
  await p.waitForFunction(() => window.__ev('!state.dirty && !bgRunning && !swapping'), null, { timeout: 60000 }); await wait(400); s = await st(); ok(s.pl && await ev(`state.rendered.speed === 80 && state.rendered.plan.hits.some(h => h[1] === '클릭')`), '바꾼 속도·메트로놈이 모두 들어감');
  await setSel('optMetro', false); await wait(60); await setSel('sTranspose', '0'); s = await st(); ok(!s.pl && !s.wait, '멈추는 설정을 바꾸면 기다림 표시도 지움'); await ev('stop()');
  // ⑨ 연주 순서에 없는 마디
  await setSel('orderText', '1-9, 20-30'); await ev(`void playFromBar(15)`); await wait(300); s = await st(); ok(!s.pl && !await ev('building') && /15마디는 지금 연주 순서에 없어/.test(s.msg), `순서에 없는 마디는 알림 (${s.msg.slice(0, 30)}…)`);
  // ⑩ [▶ 이 마디]: 이미 그 마디를 가리키고 있어도 마디 끝에서 멈춤
  await ev(`stop(); $('orderAuto').click(); viewMode === 'score' || $('viewScore').click()`).catch(() => {}); await ev(`void playFromBar(5)`); await go(); await ev(`pause(); ED.playOne = { k: 4, seen: false }; void playFromBar(5, true)`); await go(); await p.waitForFunction(() => window.__ev('!state.playing'), null, { timeout: 8000 }).catch(() => {}); s = await st(); ok(!s.pl && s.res != null && s.res <= 6, `[▶ 이 마디]가 그 마디에서 멈춤 (${s.now})`);
  // ⑪ MIDI: 꽹과리 X 머리는 막음(여리게), 음 수가 재생과 같음
  await load('5a982309'); const M = await ev(`(() => { const e = state.bars.flatMap(b => b.events).filter(e => !e.tie); const v = () => { const d = buildMidi(), o = []; for (let i = 0; i < d.length - 2; i++) if (d[i] === 0x99 && d[i + 1] === GM_DRUM.꽹과리) o.push(d[i + 2]); return o; }; e.forEach(x => { x.xh = false; }); const a = v(); e[0].xh = true; const b = v(); return [a.length, b.length, a.filter(x => x === 60).length, b.filter(x => x === 60).length]; })()`);
  ok(M[0] > 20 && M[0] === M[1] && M[2] === 0 && M[3] >= 1, `MIDI 꽹과리 막음 (${M})`);
  ok(!errs.length, '페이지 오류 없음' + (errs.length ? ': ' + errs[0] : '')); await b.close(); try { fs.unlinkSync(F); } catch (e) {}
  console.log(bad ? `FAILED ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
