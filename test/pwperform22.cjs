const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js) — 맥 등은 SW_ROOT로 바꿈
// 444번: 파트보만 열고 연주모드 — 끝낸 반쪽은 나머지 반쪽 가운데서 넘김 · 마커는 음표 있는 마디에만(끄는 설정) · 총보 합주 소리를 들려주면 내 악기 음을 찾아 따라감 · 혼자 연습 알아채기 · 총보는 예전 그대로
// node test/pwperform22.cjs [파트보 접두어=d74e426b(달빛항해 해금)] [총보 접두어=6a8c363c] [그림 접두어]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [preP = 'd74e426b', preS = '6a8c363c', shot = ''] = process.argv.slice(2), SM = __SWR + '/samples/', html = process.env.HTML || 'dist/index.html';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }), errs = [];
  const open = async (pre, vp = { width: 820, height: 1180 }) => {
    const ctx = await b.newContext({ viewport: vp, hasTouch: true, permissions: ['microphone'] }), p = await ctx.newPage();
    p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
    await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
    await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
    await p.addInitScript(() => { window.__pfNoFs = 1; localStorage.setItem('hapju-tips-test', '1'); localStorage.setItem('hapju-perform', JSON.stringify({ v: 2, src: 'mic' })); });
    await p.goto('file://' + path.resolve(html)); await p.waitForFunction(() => window.__appReady === 'ok');
    const t = `/tmp/pick-${pre}-22-${process.pid}.pdf`; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); await p.setInputFiles('#pdfInput', t);
    await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(800); fs.unlinkSync(t);
    await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.mst === 'tap' && window.__pf.PF.trk && !window.__pf.PF.refBusy, null, { timeout: 120000 });
    await p.evaluate(() => { const P = window.__pf.PF; P.mic.sp.onaudioprocess = null; P.mic.t = 1e15; }); return p;   // 가짜 마이크 삐 소리는 듣지 않음
  };
  const [p, s] = await Promise.all([open(preP), open(preS)]);

  // ── 1) 반쪽 넘기기: 처음부터 끝까지 마디를 차례로 지나가며, 연주 중인 음표 마디가 늘 화면에 있나(마커가 1마디 앞서거나 늦어도)
  const walk = lag => p.evaluate(lag => {
    const P = window.__pf.PF, o = window.__pf.order(), R = P.V.rects, st = window.__st, seen = k => { const r = R[k], v = P.view.slots[0]; if (!r) return true; return v.half ? (r.page === v.page && r.y0 >= v.half.split) || (r.page === v.half.next && r.y1 <= v.half.split + 6) : r.page === v.page; };
    P.mst = 'follow'; P.anc = null; P.pos = null; let miss = [], n = 0, keys = [];
    for (let x = 0; x < o.length - 0.01; x += 0.25) { const m = Math.max(0, Math.min(o.length - 0.01, x + lag)), i = Math.floor(m); window.__pf.setPos(i, m - i); const k = Math.floor(x); if (keys[keys.length - 1] !== P.vkey) keys.push(P.vkey); if (st.bars[o[k]].events.length) { n++; if (!seen(o[k])) miss.push(st.bars[o[k]].number); } }
    return { n, miss: [...new Set(miss)], keys };
  }, lag);
  const w0 = await walk(0), w1 = await walk(1), w2 = await walk(-1);
  console.log('보기 차례', w0.keys.join(' → '));
  ok(w0.miss.length === 0 && w0.n > 100, `파트보: 연주 중인 음표 마디가 늘 보임(${w0.n}곳, 안 보임 ${w0.miss.join(',') || '없음'})`);
  ok(w1.miss.length === 0, `마커가 1마디 앞서도 보임(안 보임 ${w1.miss.join(',') || '없음'})`); ok(w2.miss.length === 0, `마커가 1마디 늦어도 보임(안 보임 ${w2.miss.join(',') || '없음'})`);
  ok(w0.keys.some(k => k.includes('^')), '반쪽 화면을 지남');
  // 반쪽 화면에서 위 반(다음 쪽)에 들어선 때: 마커가 위 반에, 가운데 글은 '지난 쪽'
  const up = await p.evaluate(async () => {
    const P = window.__pf.PF, o = window.__pf.order(), st = window.__st, R = P.V.rects; P.anc = null; P.pos = null;
    for (let x = 0; x < o.length; x += 0.5) { const i = Math.floor(x); window.__pf.setPos(i, x - i); const v = P.view.slots[0], r = R[o[i]]; if (v.half && r && r.page === v.half.next && st.bars[o[i]].events.length) { await new Promise(q => setTimeout(q, 600)); const h = document.getElementById('pfHl'); return { bar: st.bars[o[i]].number, hid: h.hidden, up: h.parentNode.classList.contains('pf-up'), lbl: document.querySelector('.pf-split span').textContent, i }; } }
    return null; });
  ok(!!up && !up.hid && up.up && /^▼ 지난 \d+쪽$/.test(up.lbl), `다음 쪽 위 반을 연주할 때: 마커가 거기에, '${up && up.lbl}'(${up && up.bar}마디)`);
  if (shot) await p.screenshot({ path: shot + '_half.png' });
  // 그 마디를 누르면 그 쪽을 통째로
  const tap = await p.evaluate(i => { const P = window.__pf.PF, k = window.__pf.order()[i]; P.mst = 'tap'; window.__pf.from(k); return { key: P.vkey, page: P.V.rects[k].page, st: P.mst }; }, up ? up.i : 0);
  ok(tap.key === String(tap.page) && tap.st === 'wait', `마디를 누르면 그 쪽을 통째로 보이고 소리를 기다림(${tap.key})`);

  // ── 2) 마커: 음표 없는 마디에서는 숨김, [위치 마커] 끄기
  const mk = await p.evaluate(() => {
    const P = window.__pf.PF, o = window.__pf.order(), st = window.__st, h = document.getElementById('pfHl'), at = ev => o.findIndex((k, i) => i > 2 && !!st.bars[k].events.length === ev && (!ev || !window.__pf.restAt(i)) && P.V.rects[k]), r = {};
    P.anc = null; const a = at(true), z = at(false); P.mst = 'follow'; window.__pf.setPos(a, 0.3); r.note = !h.hidden; P.anc = null; window.__pf.setPos(z, 0.3); r.rest = !h.hidden; P.mst = 'tap'; window.__pf.setPos(z, 0.3); r.restTap = !h.hidden;
    P.mst = 'follow'; window.__pf.setPos(a, 0.3); const c = document.getElementById('pfMarkOn'); c.checked = false; c.dispatchEvent(new Event('change')); r.off = !h.hidden; r.saved = JSON.parse(localStorage.getItem('hapju-perform')).mark; c.checked = true; c.dispatchEvent(new Event('change')); r.on = !h.hidden; r.z = z; r.only = o.findIndex((k, i) => st.bars[k].events.length && window.__pf.restAt(i)); P.anc = null; if (r.only >= 0) { window.__pf.setPos(r.only, 0.3); r.onlyHid = h.hidden; } return r; });   // 443번: only = '2nd time only' 악기가 쉬는 첫 번째(달빛항해 해금 1~4마디)
  ok(mk.note && mk.on, '음표 있는 마디: 마커 보임'); if (mk.only >= 0) ok(mk.onlyHid, `'2nd time only'로 쉬는 차례(순서 ${mk.only}): 마커 숨김`); ok(mk.z < 0 || (!mk.rest && mk.restTap), '쉬는 마디: 따라가는 동안 숨김, 시작할 마디를 고를 때는 보임'); ok(!mk.off && mk.saved === false, '[위치 마커] 끄면 숨기고 기억함');

  // ── 3) 총보 합주 소리를 들려줌: 내 음이 이어지는 마디에서 누르고 → 합주가 들어오면 출발 → 40초 동안 따라감
  const F = await import(require('url').pathToFileURL(path.resolve('src/perform-follow.js')).href);
  const wav = b64 => { const u = Buffer.from(b64, 'base64'), dv = new DataView(u.buffer, u.byteOffset, u.length), ch = dv.getUint16(22, true), sr = dv.getUint32(24, true), n = (u.length - 44) / 2 / ch | 0, y = new Float32Array(n); for (let i = 0; i < n; i++) { let v = 0; for (let c = 0; c < ch; c++) v += dv.getInt16(44 + 2 * (i * ch + c), true); y[i] = v / 32768 / ch; } return { y, sr }; };
  const sc = await s.evaluate(() => window.__pf.build({ speed: 95 })), me = await p.evaluate(() => window.__pf.build({ speed: 95 }));
  const feed = async (src, n0, sec, label) => {
    const W = wav(src.b64), at = src.barTimes.findIndex(x => x.number === n0), t0 = src.barTimes[at].abs, a = Math.round(t0 * W.sr), q = Math.round(3 * W.sr), y = new Float32Array(q + Math.round(sec * W.sr));
    for (let i = 0; i < y.length; i++) y[i] = (Math.random() - 0.5) * 2e-4 + (i >= q ? W.y[a + i - q] || 0 : 0);
    const x = F.pfResampler(W.sr).push(y), b64 = Buffer.from(x.buffer, x.byteOffset, x.byteLength).toString('base64');
    const log = await p.evaluate(async ({ b64, n0 }) => {
      const P = window.__pf.PF, st = window.__st, u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), x = new Float32Array(u.buffer), L = P.mic.live, out = []; P.mst = 'tap'; const k = st.bars.findIndex(b => b.number === n0); window.__pf.from(k);
      let n = 0; for (let i = 0; i < x.length; i += 800) { for (const q of L.push(x.subarray(i, i + 800))) { n++; window.__pf.frame(q, L); if (n % 10 === 0) out.push([n * 0.05, P.mst, st.bars[P.ref.ord[P.pos.i]].number + P.pos.f, P.vkey, P.ref.R.part ? P.ref.R.part.solo : null]); } if (i % 80000 === 0) await new Promise(r => setTimeout(r, 0)); }
      return out; }, { b64, n0 });
    const go = log.find(r => r[1] !== 'wait' && r[1] !== 'tap'), T = t => { const w = t - 3 + t0; let i = src.barTimes.length - 1; while (i > 0 && src.barTimes[i].abs > w) i--; const e = (src.barTimes[i + 1] || { abs: src.total }).abs; return src.barTimes[i].number + (w - src.barTimes[i].abs) / (e - src.barTimes[i].abs); };
    const L = go ? log.filter(r => r[0] >= go[0] + 1) : [], g = L.filter(r => Math.abs(r[2] - T(r[0] - 0.05)) < 1).length;
    console.log(label, n0 + '마디', '출발', go && go[0], '초(소리는 3초에) · 1마디 안', g, '/', L.length, '· 끝', log[log.length - 1].slice(1, 3).join(' '), '정답', T(log[log.length - 1][0]).toFixed(1), '· 혼자로 봄', log.filter(r => r[4]).length); return { go, g, n: L.length, solo: log.filter(r => r[4]).length };
  };
  const bar = await p.evaluate(() => { const b = window.__st.bars; return b.find((x, k) => x.number >= 20 && [0, 1, 2, 3].every(d => b[k + d] && b[k + d].events.length >= 3)).number; });   // 내 음이 이어지는 곳
  const part = await p.evaluate(() => ({ part: !!window.__pf.PF.ref.R.part, note: document.getElementById('pfHearNote').textContent, rad: document.querySelector('#pfHear .pf-rad').textContent }));
  ok(part.part && /파트보만 열었어요/.test(part.note) && /내 악기 소리/.test(part.rad) && !/총보/.test(part.note), '파트보: 내 악기 음만 믿는 기준 소리 · 안내 글');
  const e1 = await feed(sc, bar, 40, '합주(총보 소리, 95%)'); ok(e1.go && e1.go[0] < 7 && e1.g > e1.n * 0.9, '합주 소리: 들어오면 출발하고 1마디 안으로 따라감');
  const e2 = await feed(me, bar, 40, '혼자(파트보 소리, 95%)'); ok(e2.go && e2.go[0] < 7 && e2.g > e2.n * 0.9, '혼자 연습: 출발하고 1마디 안으로 따라감');

  if (shot) { await p.evaluate(() => window.__pf.setOpen(true)); await p.waitForTimeout(400); await p.screenshot({ path: shot + '_set.png' }); await p.setViewportSize({ width: 390, height: 780 }); await p.waitForTimeout(400); await p.evaluate(() => document.getElementById('pfMarkL').scrollIntoView({ block: 'center' })); await p.screenshot({ path: shot + '_setm.png' }); }

  // ── 4) 총보는 그대로: 파트 기준이 아니고, 아래 반에 들어서면 바로 위 반이 다음 쪽(단이 둘 넘는 쪽일 때), 마커는 쉬는 마디에도
  const f = await s.evaluate(() => { const P = window.__pf.PF, st = window.__st; P.mst = 'follow'; window.__pf.setPos(5, 0.5); return { part: !!P.ref.R.part, df: !!P.ref.R.df, hl: !document.getElementById('pfHl').hidden, note: document.getElementById('pfHearNote').textContent, hpl: P.hpl }; });
  ok(!f.part && !f.df && f.hl && !f.hpl && /합주/.test(f.note), '총보: 듣는 방법·넘기는 때 예전 그대로');
  ok(!errs.length, `화면 오류 ${errs.length}`); await b.close(); console.log(bad ? `== 실패 ${bad}` : '== 모두 통과'); process.exit(bad ? 1 : 0);
})();
