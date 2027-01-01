const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 390번: 연주모드 합주 중 멈춤 · 바로 가기 · 메모 쓰기([저장]·자주 쓰는 말·PDF에도 저장)·끝낼 때 메모 저장 묻기
// node test/pwperform4.cjs [총보 접두어=9203ad49] [그림 접두어]   — 멈춤은 앱이 만든 합주 소리에 5초 쉼을 넣어 가짜 마이크로 들려줌
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [preS = '9203ad49', shot = ''] = process.argv.slice(2), SM = __SWR + '/samples/', PDFLIB = (process.env.PDFLIB || __SWR + '/work/pdflib/node_modules/pdf-lib/dist/pdf-lib.min.js');   // pdf-lib: npm i --prefix $SW_ROOT/work/pdflib pdf-lib@1.17.1
const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
async function open(b, ctxo, pre, perf) {
  const ctx = await b.newContext({ acceptDownloads: true, ...ctxo }); const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => { p.errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/pdf-lib@*/**', r => r.fulfill({ path: PDFLIB, contentType: 'text/javascript' }));
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(o => { window.__pfNoFs = 1; window.showSaveFilePicker = undefined; localStorage.setItem('hapju-tips-test', '1'); if (!sessionStorage.getItem('pf4')) { sessionStorage.setItem('pf4', '1'); localStorage.setItem('hapju-perform', JSON.stringify(o)); } }, perf);
  await p.goto('file://' + path.resolve('dist/index.html')); await p.waitForFunction(() => window.__appReady === 'ok');
  await p.setInputFiles('#pdfInput', pick(pre));
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(800);
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  return p;
}
const enter = async p => { await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.on && window.__pf.PF.V && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 90000 }); await p.waitForTimeout(300); };
const bars = p => p.evaluate(() => { document.getElementById('pf').classList.add('pf-bars'); clearTimeout(window.__pf.PF.hideT); });
const pgPt = (p, fx, fy, nth = 0) => p.evaluate(([fx, fy, nth]) => { const d = document.querySelectorAll('#pfStage .pf-pg:not(.pf-up)')[nth], b = d.getBoundingClientRect(); return { x: b.left + b.width * fx, y: b.top + b.height * fy }; }, [fx, fy, nth]);
(async () => {
  const b = await chromium.launch();
  let p = await open(b, { viewport: { width: 1280, height: 800 } }, preS, { v: 2, src: 'hand' });
  await p.evaluate(() => { for (const m of window.__memo.list()) window.__memo.set(m.n, '', null, { id: m.id }); });
  await enter(p);
  // ── 메모 쓰기
  await bars(p); await p.click('#pfMemoBtn'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => window.__pf.PF.memo && !document.getElementById('pfMemoBar').hidden && document.getElementById('pf').classList.contains('pf-memo') && /메모 쓰는 중/.test(document.getElementById('pfMicTxt').textContent)), '[메모] → 메모 쓰기 줄, 칩 "메모 쓰는 중"');
  let pt = await pgPt(p, 0.45, 0.32); await p.mouse.click(pt.x, pt.y); await p.waitForTimeout(250);
  ok(await p.evaluate(() => !!document.querySelector('#pfStage .sv-memo.editing') && !!document.querySelector('#pf .memo-fmt')), '악보를 누르면 그 자리에 쓰는 칸 + 서식 줄(연주모드 안)');
  await p.keyboard.type('여기 여리게'); await p.keyboard.press('Enter'); await p.waitForTimeout(250);
  let L = await p.evaluate(() => window.__memo.list().map(m => ({ n: m.n, t: m.t, x: m.x })));
  ok(L.length === 1 && L[0].t === '여기 여리게' && L[0].x != null, `메모 저장: ${L.map(m => m.n + '마디 ' + m.t).join(', ')}`);
  ok(await p.evaluate(() => document.querySelectorAll('#pfStage .sv-memo').length === 1 && window.__pf.PF.memoNew.size === 1), '쪽 위에 쪽지 1개');
  await p.click('#pfMemoChips button:nth-child(1)'); await p.waitForTimeout(250);
  L = await p.evaluate(() => window.__memo.list().map(m => m.t)); ok(L.length === 2 && L.includes('숨'), `자주 쓰는 말 '숨' → 지금 마디에 새 메모(${L.length}개)`);
  pt = await pgPt(p, 0.6, 0.62); await p.mouse.click(pt.x, pt.y); await p.waitForTimeout(250);
  await p.keyboard.type('여기'); await p.click('#pfMemoChips button:nth-child(5)'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => /여기 지휘 보기/.test((document.querySelector('#pfStage .sv-memo.editing .memo-b') || {}).textContent || '')), '쓰는 중에 자주 쓰는 말 → 글 칸에 이어 넣음');
  await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  if (shot) { await bars(p); await p.screenshot({ path: shot + '_memo.png' }); }
  // 메모 쓰는 동안은 듣지 않음(가짜 소리 칸을 넣어도 자리 그대로)
  ok(await p.evaluate(() => { const P = window.__pf.PF; return P.mst === 'memo'; }), '메모 쓰는 중 상태');
  await p.click('#pfMemoSave'); await p.waitForTimeout(250);
  ok(await p.evaluate(() => !window.__pf.PF.memo && document.getElementById('pfMemoBar').hidden && /저장/.test(document.getElementById('pfToast').textContent)), '[저장] → 메모 쓰기 끝, "이 기기에 저장" 알림');
  ok(await p.evaluate(() => [...document.querySelectorAll('#pfStage .sv-memo')].every(m => getComputedStyle(m).pointerEvents === 'none')), '연주 중에는 쪽지를 눌러도 쪽 넘기기(쪽지는 누르기 받지 않음)');
  // ── 끝낼 때 묻기
  await bars(p); await p.click('#pfExit'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => window.__pf.PF.on && !document.getElementById('pfEnd').hidden && document.getElementById('pfEndT').textContent === '새 메모 3개가 있어요' && document.querySelectorAll('#pfEndL li').length === 3), '끝낼 때: "새 메모 3개가 있어요" + 목록');
  if (shot) await p.screenshot({ path: shot + '_end.png' });
  await p.click('#pfEndLater'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !window.__pf.PF.on && window.__memo.list().length === 3), '[나중에] → 끝냄, 메모 3개는 이 기기에 남음');
  await enter(p);
  ok(await p.evaluate(() => window.__pf.PF.memoNew.size === 0 && document.querySelectorAll('#pfStage .sv-memo').length >= 1), '다시 들어가면 쪽지가 보이고, 새 메모 없음');
  await p.evaluate(() => window.__pf.exit()); await p.waitForTimeout(150);
  ok(await p.evaluate(() => !window.__pf.PF.on), '새 메모가 없으면 묻지 않고 끝냄');
  // ── 뽑은 내 파트에서도 쪽지
  await enter(p); await p.evaluate(() => window.__pf.look('prn:대금')); await p.waitForFunction(() => window.__pf.PF.V && window.__pf.PF.V.kind === 'prn' && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 90000 });
  const n1 = await p.evaluate(() => window.__memo.list()[0].n);
  await p.evaluate(n => { const o = window.__pf.order(); window.__pf.setPos(o.findIndex(k => window.__st.bars[k].number === n), 0.1); }, n1); await p.waitForTimeout(500);
  ok(await p.evaluate(n => [...document.querySelectorAll('#pfStage .sv-memo')].some(m => +m.dataset.bar === n), n1), `뽑은 대금 파트 쪽에도 ${n1}마디 쪽지`);
  if (shot) { await bars(p); await p.screenshot({ path: shot + '_prnmemo.png' }); }
  await p.evaluate(() => window.__pf.look('score')); await p.waitForFunction(() => window.__pf.PF.V && window.__pf.PF.V.kind === 'score', null, { timeout: 60000 });
  // ── 멈춤 카드·바로 가기
  await p.evaluate(() => { window.__pf.PF.src = 'mic'; window.__pf.status('pause'); }); await p.waitForTimeout(150);
  const J = await p.evaluate(() => [...document.querySelectorAll('#pfJumps button')].map(b => b.querySelector('b').textContent + b.dataset.n));
  ok(await p.evaluate(() => !document.getElementById('pfPause').hidden && /마디에서 멈췄어요/.test(document.getElementById('pfPauseT').textContent)), '멈춤 카드: "n마디에서 멈췄어요"');
  ok(J[0] === '처음1' && J.length >= 4, `바로 가기: ${J.join(' ')}`);
  if (shot) await p.screenshot({ path: shot + '_pause.png' });
  const jb = await p.evaluate(() => { const b = document.querySelectorAll('#pfJumps button')[2]; b.click(); return +b.dataset.n; }); await p.waitForTimeout(200);
  ok(await p.evaluate(n => { const P = window.__pf.PF, k = window.__pf.order()[P.pos.i]; return window.__st.bars[k].number === n; }, jb), `바로 가기 누르면 ${jb}마디로`);
  await p.fill('#pfBarNo', '50'); await p.click('#pfBarGo'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const P = window.__pf.PF, k = window.__pf.order()[P.pos.i]; return window.__st.bars[k].number === 50; }), '마디 번호 50 → 50마디로');
  await p.click('#pfMemoGo'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => window.__pf.PF.memo && document.getElementById('pfPause').hidden && /50마디/.test(document.getElementById('pfMemoT').textContent)), '멈춤 카드 [메모 쓰기] → 50마디에서 메모 쓰기');
  await p.click('#pfMemoChips button:nth-child(6)'); await p.waitForTimeout(150);
  await p.evaluate(() => { window.__pf.PF.src = 'hand'; }); await p.click('#pfMemoSave'); await p.waitForTimeout(150);
  // ── 끝낼 때 [PDF에 저장](456번: 늘 새 파일 — 저장 창이 없는 브라우저는 내려받기)
  await bars(p); const dl = p.waitForEvent('download', { timeout: 60000 }).catch(() => null);
  await p.click('#pfExit'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !document.getElementById('pfEnd').hidden && document.getElementById('pfEndT').textContent === '새 메모 1개가 있어요'), '끝낼 때: 새 메모 1개(50마디 반복 주의)');
  await p.click('#pfEndPdf'); const d = await dl; await p.waitForFunction(() => !window.__pf.PF.on, null, { timeout: 60000 }).catch(() => {});
  const R = await p.evaluate(() => ({ last: window.__memoPdfLast, on: window.__pf.PF.on, toast: document.getElementById('pfToast').textContent }));
  ok(!!d && !R.on && R.last && R.last.count === 4 && /\.pdf$/.test(R.last.name) && /새 PDF에 저장/.test(R.toast), `[PDF에 저장] → 메모 4개 넣은 PDF(${R.last ? R.last.name : '없음'}, 새 파일 내려받기) 뒤 끝냄`);
  // 멈춤 시험용 소리: 앱이 만든 합주 소리 14초 + 쉼 5초 + 이어서 18초
  const W = await p.evaluate(() => window.__pf.build());
  ok(p.errs.length === 0, `화면 오류 ${p.errs.length}`);
  await b.close();
  const buf = Buffer.from(W.b64, 'base64'); let o = 12, fmt = null, data = null;
  while (o < buf.length - 8) { const id = buf.toString('ascii', o, o + 4), n = buf.readUInt32LE(o + 4); if (id === 'fmt ') fmt = { ch: buf.readUInt16LE(o + 10), sr: buf.readUInt32LE(o + 12) }; if (id === 'data') { data = buf.subarray(o + 8, o + 8 + n); break; } o += 8 + n + (n & 1); }
  const fb = fmt.ch * 2, A = data.subarray(0, 14 * fmt.sr * fb), B = data.subarray(14 * fmt.sr * fb, 32 * fmt.sr * fb), Z = Buffer.alloc(5 * fmt.sr * fb), body = Buffer.concat([A, Z, B]);
  const hd = Buffer.alloc(44); hd.write('RIFF', 0); hd.writeUInt32LE(36 + body.length, 4); hd.write('WAVEfmt ', 8); hd.writeUInt32LE(16, 16); hd.writeUInt16LE(1, 20); hd.writeUInt16LE(fmt.ch, 22); hd.writeUInt32LE(fmt.sr, 24); hd.writeUInt32LE(fmt.sr * fb, 28); hd.writeUInt16LE(fb, 32); hd.writeUInt16LE(16, 34); hd.write('data', 36); hd.writeUInt32LE(body.length, 40);
  const wav = '/tmp/pf-pause.wav'; fs.writeFileSync(wav, Buffer.concat([hd, body]));
  // ── 가짜 마이크: 따라가다 멈추면 '멈춤' 카드, 다시 소리가 나면 이어서 따라감
  const b2 = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + wav + '%noloop'] });
  p = await open(b2, { viewport: { width: 1280, height: 800 }, permissions: ['microphone'] }, preS, { v: 2, src: 'hand' });
  await enter(p); await p.evaluate(() => window.__pf.ensureRef());
  await p.evaluate(() => document.querySelector('#pfSrc button[data-src="mic"]').click());
  await p.waitForFunction(() => window.__pf.PF.mst === 'tap', null, { timeout: 60000 }).catch(() => {});   // 417번: 시작할 마디 안내 → [소리가 나면 시작]
  await p.evaluate(() => document.getElementById('pfTapSnd').click());
  const log = [], s0 = Date.now();
  while (Date.now() - s0 < 30000) { await p.waitForTimeout(500); log.push(await p.evaluate(t => { const P = window.__pf.PF, k = P.pos ? window.__pf.order()[P.pos.i] : null; return { t, st: P.mst, bar: k != null ? window.__st.bars[k].number : 0, card: !document.getElementById('pfPause').hidden }; }, Math.round((Date.now() - s0) / 100) / 10)); }
  console.log(log.filter((x, i) => i % 2 === 0).map(x => `${x.t}s ${x.st} ${x.bar}${x.card ? ' [멈춤 카드]' : ''}`).join(' | '));
  const ps = log.filter(x => x.st === 'pause'), before = log.filter(x => x.t < 14 && x.st === 'follow').pop(), after = log.filter(x => x.t > 21).pop();
  ok(ps.length >= 2 && ps.every(x => x.card) && ps[0].t >= 14 && ps[0].t <= 20, `5초 쉼 → 멈춤(${ps.length ? ps[0].t + '~' + ps[ps.length - 1].t + '초' : '없음'}) + 카드`);
  ok(!log.some(x => x.t < 13 && x.st === 'pause'), '연주 중에는 멈춤으로 보지 않음');
  ok(after && after.st !== 'pause' && before && after.bar > before.bar, `다시 소리가 나면 이어서 따라감(${before ? before.bar : '?'} → ${after ? after.bar : '?'}마디)`);
  ok(p.errs.length === 0, `화면 오류 ${p.errs.length}`);
  await b2.close();
  console.log(bad ? 'FAIL ' + bad : 'ALL OK'); process.exit(bad ? 1 : 0);
})();
