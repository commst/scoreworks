const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js) — 맥 등은 SW_ROOT로 바꿈
// 445번: 파트보 연주모드 — 다른 소리에 먼저 출발한 뒤 진짜 시작 다시 잡기 · 혼자 긴 쉼 건너뛰면 바로 옮김 · 장구 파트보는 치는 자리로 · 달빛항해 거문고 파트보 152마디(꾸밈음 뒤 되풀이 음의 이음줄, 음표 머리에 붙은 마디선)
// node test/pwperform23.cjs — 샘플: 달빛항해 해금 d74e426b·총보 6a8c363c·거문고 0e4db8dc, 미락흘 장구 22dd0425, 프론티어 장구 eeacfd93·총보 9203ad49
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const SM = __SWR + '/samples/', html = process.env.HTML || 'dist/index.html';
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
    const t = `/tmp/pick-${pre}-23-${process.pid}.pdf`; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); await p.setInputFiles('#pdfInput', t);
    await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(800); fs.unlinkSync(t);
    await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.mst === 'tap' && window.__pf.PF.trk && !window.__pf.PF.refBusy, null, { timeout: 120000 });
    await p.evaluate(() => { const P = window.__pf.PF; P.mic.sp.onaudioprocess = null; P.mic.t = 1e15; }); return p;   // 가짜 마이크 삐 소리는 듣지 않음
  };
  const [p, s, g, j, fj, fs1] = await Promise.all(['d74e426b', '6a8c363c', '0e4db8dc', '22dd0425', 'eeacfd93', '9203ad49'].map(x => open(x)));
  const F = await import(require('url').pathToFileURL(path.resolve('src/perform-follow.js')).href);
  const wav = b64 => { const u = Buffer.from(b64, 'base64'), dv = new DataView(u.buffer, u.byteOffset, u.length), ch = dv.getUint16(22, true), sr = dv.getUint32(24, true), n = (u.length - 44) / 2 / ch | 0, y = new Float32Array(n); for (let i = 0; i < n; i++) { let v = 0; for (let c = 0; c < ch; c++) v += dv.getInt16(44 + 2 * (i * ch + c), true); y[i] = v / 32768 / ch; } return { y, sr }; };
  const build = async q => { const r = await q.evaluate(() => window.__pf.build({ speed: 95 })), W = wav(r.b64); return { ...W, bt: r.barTimes, total: r.total }; };
  const [S, M, J, FS] = await Promise.all([s, p, j, fs1].map(build));
  // 소리 조각 [{ src, bar | t, sec, gain }]을 이어 붙여 들려주고, 0.5초마다 상태·마디를 적음
  const at = (src, n0, last) => { const L = src.bt.filter(x => x.number === n0); return (last ? L[L.length - 1] : L[0]).abs; };
  const feed = async (q, n0, segs) => {
    const sr = segs.find(x => x.src).src.sr, y = new Float32Array(segs.reduce((a, x) => a + Math.round(x.sec * sr), 0)); let o = 0;
    for (const x of segs) { const n = Math.round(x.sec * sr), a = x.src ? Math.round((x.t != null ? x.t : at(x.src, x.bar)) * sr) : 0; for (let i = 0; i < n; i++) y[o + i] = (Math.random() - 0.5) * 2e-4 + (x.src ? (x.src.y[a + i] || 0) * (x.gain || 1) : 0); o += n; }
    const x = F.pfResampler(sr).push(y), b64 = Buffer.from(x.buffer, x.byteOffset, x.byteLength).toString('base64');
    return q.evaluate(async ({ b64, n0 }) => {
      const P = window.__pf.PF, st = window.__st, u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), x = new Float32Array(u.buffer), L = P.mic.live, log = []; P.mst = 'tap'; window.__pf.from(st.bars.findIndex(b => b.number === n0)); const l0 = P.lateN || 0;
      let n = 0; for (let i = 0; i < x.length; i += 800) { for (const f of L.push(x.subarray(i, i + 800))) { n++; window.__pf.frame(f, L); if (n % 10 === 0) log.push([n * 0.05, P.mst, st.bars[P.ref.ord[P.pos.i]].number + P.pos.f]); } if (i % 80000 === 0) await new Promise(r => setTimeout(r, 0)); }
      return { log, late: (P.lateN || 0) - l0 }; }, { b64, n0 });
  };
  const T = (src, t) => { let i = src.bt.length - 1; while (i > 0 && src.bt[i].abs > t) i--; const e = (src.bt[i + 1] || { abs: src.total }).abs; return src.bt[i].number + (t - src.bt[i].abs) / (e - src.bt[i].abs); };
  const near = (log, src, t0, w0, a, b) => { const L = log.filter(r => r[0] >= a && r[0] < b), n = L.filter(r => Math.abs(r[2] - T(src, t0 + r[0] - 0.05 - w0)) < 1).length; return { n, of: L.length, ok: L.length > 5 && n >= L.length * 0.9, bad: L.filter(r => Math.abs(r[2] - T(src, t0 + r[0] - 0.05 - w0)) >= 1).slice(0, 3).map(r => r[0] + 's ' + r[2].toFixed(1) + '(정답 ' + T(src, t0 + r[0] - 0.05 - w0).toFixed(1) + ')') }; };

  // 1) 다른 마디의 여린 소리(다른 사람 연습)에 먼저 출발 → 합주가 크게 들어오면 누른 마디에서 다시
  const n0 = await p.evaluate(() => { const b = window.__st.bars; return b.find((x, k) => x.number >= 20 && [0, 1, 2, 3].every(d => b[k + d] && b[k + d].events.length >= 3)).number; });
  const e1 = await feed(p, n0, [{ sec: 2 }, { src: S, bar: 60, sec: 12, gain: 0.06 }, { src: S, bar: n0, sec: 25 }]), c1 = near(e1.log, S, at(S, n0), 14, 18, 39), g0 = e1.log.find(r => r[1] === 'follow');
  console.log('먼저 출발', g0 && g0[0], '초 · 다시', e1.late, '번', JSON.stringify(c1)); ok(g0 && g0[0] < 13, `여린 딴 소리에 먼저 출발하는 경우를 만듦(${g0 && g0[0]}초)`); ok(e1.late === 1 && c1.ok, `합주가 들어오면 ${n0}마디부터 다시 맞춤`);
  // 2) 제때 출발했으면 다시 잡지 않음(합주·혼자)
  const [e2] = [await feed(p, n0, [{ sec: 2 }, { src: S, bar: n0, sec: 34 }])], c2 = near(e2.log, S, at(S, n0), 2, 6, 36); ok(e2.late === 0 && c2.ok, `제때 출발한 합주: 되돌리지 않음(${c2.n}/${c2.of})`);
  // 3) 혼자 연습하며 긴 쉼 건너뛰기: 긴 쉼(3마디 넘게) 앞 12초 → 0.6초 뒤 들어가는 마디
  const gap = await p.evaluate(() => { const o = window.__pf.order(), b = window.__st.bars, L = []; let z = -1; for (let i = 0; i < o.length; i++) { if (b[o[i]].events.length) { if (z >= 0 && i - z >= 3 && z > 8) L.push({ z, e: i }); z = -1; } else if (z < 0) z = i; } return L; });
  let hop = 0, hn = 0; for (const G of gap.slice(0, 3)) { const tz = M.bt[G.z].abs, te = M.bt[G.e].abs, st0 = M.bt[Math.max(0, G.z - 6)], sec = tz - st0.abs; if (sec < 6) continue; hn++;
    const e = await feed(p, st0.number, [{ sec: 1.5 }, { src: M, t: st0.abs, sec }, { sec: 0.6 }, { src: M, t: te, sec: 8 }]), w = 2.1 + sec, c = near(e.log, M, te, w, w + 3, w + 7.9); console.log('긴 쉼', M.bt[G.z].number, '→', M.bt[G.e].number, JSON.stringify(c)); if (c.ok) hop++; }
  ok(hn > 0 && hop === hn, `혼자 긴 쉼을 건너뛰면 3초 안에 들어간 마디로(${hop}/${hn})`);
  // 4) 장구 파트보: 치는 자리로 듣기
  const pc = await j.evaluate(() => { const P = window.__pf.PF; return { part: !!P.ref.R.part, perc: !!(P.ref.R.part && P.ref.R.part.perc), note: document.getElementById('pfHearNote').textContent }; }); ok(pc.part && pc.perc && /치는 자리/.test(pc.note), '장구 파트보: 치는 자리로 듣는 기준 소리 · 안내 글');
  const jb = J.bt.find(x => x.number >= 20).number, e4 = await feed(j, jb, [{ sec: 2 }, { src: J, bar: jb, sec: 30 }]), c4 = near(e4.log, J, at(J, jb), 2, 6, 32); console.log('장구', jb, JSON.stringify(c4)); ok(c4.ok, '장구 소리에 출발해 1마디 안으로 따라감');
  // 4-2) 447번: 장구가 오래 쉬는 동안(프론티어 21~44·83~102·117~127마디) 다른 북소리를 장구로 알고 앞으로 건너뛰지 않음(앱 소리로는 446판도 통과 — 실제 녹음에서만 틀렸음, 값은 test/pffollow/README 447절)
  for (const [n1, sec] of [[37, 34], [96, 34]]) { const e = await feed(fj, n1, [{ sec: 2 }, { src: FS, bar: n1, sec }]), c = near(e.log, FS, at(FS, n1), 2, 6, sec + 1.5); console.log('장구 쉼', n1, JSON.stringify(c)); ok(c.ok, `프론티어 장구: 쉬는 ${n1}마디에서 시작해 다시 들어온 뒤까지 1마디 안`); }
  // 5) 달빛항해 거문고 파트보
  const gb = await g.evaluate(() => { const b = window.__st.bars; return { n: b.length, last: b[b.length - 1].number, ev: [57, 58].map(n => b.find(x => x.number === n).events.length) }; }); ok(gb.n === 152 && gb.ev.every(x => x === 5), `거문고 파트보 ${gb.n}마디 · 57·58마디 음 ${gb.ev.join('·')}개`);
  ok(!errs.length, `화면 오류 ${errs.length}`); await b.close(); console.log(bad ? `== 실패 ${bad}` : '== 모두 통과'); process.exit(bad ? 1 : 0);
})();
