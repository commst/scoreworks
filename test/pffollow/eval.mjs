// node eval.mjs <live.wav|rec48.f32> <live.json|-> [noise dB] [pause "t:d,t:d"] [startBar]
import fs from 'fs';
const F = await import(new URL('../../src/perform-follow.js', import.meta.url).href);
const [livePath, liveJson, noiseDb = 'none', pauses = '', startBar = '1'] = process.argv.slice(2);
function readWav(p) { const b = fs.readFileSync(p), dv = new DataView(b.buffer, b.byteOffset, b.byteLength), ch = dv.getUint16(22, true), sr = dv.getUint32(24, true), n = (b.length - 44) / 2 / ch | 0, y = new Float32Array(n);
  for (let i = 0, o = 44; i < n; i++) { let v = 0; for (let c = 0; c < ch; c++, o += 2) v += dv.getInt16(o, true); y[i] = v / 32768 / ch; } return { y, sr }; }
const T0 = Date.now();
const REFP = process.env.REF || (process.env.PFEVAL || '/tmp/pfeval') + '/ref'; const ref = readWav(REFP + '.wav'), refJ = JSON.parse(fs.readFileSync(REFP + '.json'));
const R = F.pfRefFeatures(F.pfResampler(ref.sr).push(ref.y));
// 411번: 타악만 나오는 칸(R.weak) — 앱은 악보에서 만들고(pfWeakFrames), 여기서는 render.cjs INFO=1이 만든 <기준>.info.json으로
const INFO = process.env.REFINFO || (fs.existsSync(REFP + '.info.json') ? REFP + '.info.json' : '');
if (INFO) { const inf = JSON.parse(fs.readFileSync(INFO)), w = new Uint8Array(R.n);
  for (let j = 0; j < R.n; j++) { const { i } = F.pfBarAt(refJ.barTimes, refJ.total, j * F.PF_DT + F.PF_N / 2 / F.PF_FS), b = inf.bars[refJ.barTimes[i].idx]; w[j] = b && b.lines.every(l => inf.roles[l] === 'perc') ? 1 : 0; }
  R.weak = w;
  if (inf.bars.some(b => b.f)) { const fr = new Uint8Array(R.n); for (let j = 0; j < R.n; j++) { const { i } = F.pfBarAt(refJ.barTimes, refJ.total, j * F.PF_DT + F.PF_N / 2 / F.PF_FS), p = i > 0 && inf.bars[refJ.barTimes[i - 1].idx]; fr[j] = p && p.f ? 1 : 0; } R.free = fr; } }   // 434번: 늘임표 다음 마디(앱 pfFreeFrames)
const tRef = Date.now() - T0;
let live = livePath.endsWith('.f32') ? { y: new Float32Array(fs.readFileSync(livePath).buffer.slice(0)), sr: 48000 } : readWav(livePath);
const liveBT = liveJson !== '-' ? JSON.parse(fs.readFileSync(liveJson)) : null;
const SEG = process.env.SEG ? process.env.SEG.split(',').map(x => x.split('-').map(Number)) : null;   // 원래 소리의 조각들을 이어 붙임(앞으로 되돌아가 다시 연주)
let segMap = null;
if (SEG) { const sr = live.sr, parts = [], m = []; let o = 0; for (const [a, b] of SEG) { const A = Math.round(a * sr), Bn = Math.min(live.y.length, Math.round(b * sr)); parts.push(live.y.subarray(A, Bn)); m.push([o / sr, a, (Bn - A) / sr]); o += Bn - A; } const y = new Float32Array(o); let k = 0; for (const p of parts) { y.set(p, k); k += p.length; } live = { y, sr }; segMap = m; }
const segT = t => { if (!segMap) return t; for (const [o, a, d] of segMap) if (t >= o && t < o + d) return a + (t - o); return t; };
// 멈춤 넣기(악보에 없는 쉼): 그 시각 뒤 정답 시각을 밀어 줌
const P = pauses ? pauses.split(',').map(s => s.split(':').map(Number)) : [];
if (P.length) { let parts = [], last = 0, sr = live.sr; for (const [t, d] of P) { parts.push(live.y.subarray(last, Math.round(t * sr))); parts.push(new Float32Array(Math.round(d * sr))); last = Math.round(t * sr); } parts.push(live.y.subarray(last)); const n = parts.reduce((a, p) => a + p.length, 0), y = new Float32Array(n); let o = 0; for (const p of parts) { y.set(p, o); o += p.length; } live = { y, sr }; }
const unpause = t => { let s = 0; for (const [pt, d] of P) { if (t >= pt + s + d) s += d; else if (t >= pt + s) return { t: pt, paused: true }; } return { t: t - s, paused: false }; };
// 424번 PRE=초: 앞에 방 소리(음악보다 45dB 작은 잡음)를 붙임 — 첫 음부터 녹음된 소리로 '소리가 들어오면 출발'을 잴 때. 결과 줄은 붙인 만큼 빼서 원래 녹음 시각으로
const PRE = +(process.env.PRE || 0);
if (PRE > 0) { let r = 0; for (let i = 0; i < live.y.length; i += 7) r += live.y[i] * live.y[i]; r = Math.sqrt(r / (live.y.length / 7)); const a = r * 10 ** (-45 / 20) * 4, n = Math.round(PRE * live.sr), y = new Float32Array(n + live.y.length); let s = 99, lp = 0; for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; lp = lp * 0.9 + ((s / 0x7fffffff) * 2 - 1) * 0.1; y[i] = lp * a; } y.set(live.y, n); live = { y, sr: live.sr }; }
if (noiseDb !== 'none') { let rms = 0; for (let i = 0; i < live.y.length; i += 7) rms += live.y[i] * live.y[i]; rms = Math.sqrt(rms / (live.y.length / 7)); const a = rms * Math.pow(10, +noiseDb / 20) * 1.7; let s = 12345; for (let i = 0; i < live.y.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; live.y[i] += a * ((s / 0x7fffffff) * 2 - 1); } }
// 흘려 넣기(마이크처럼 2048 표본씩)
const rs = F.pfResampler(live.sr), L = F.pfLive(), tr = F.pfTracker(R, JSON.parse(process.env.TOPT || '{}'));
const refI = n => { const i = refJ.barTimes.findIndex(b => b.number === n); return Math.max(0, i); };
const j0 = Math.max(0, Math.round((refJ.barTimes[refI(+startBar)].abs - F.PF_N / 2 / F.PF_FS) / F.PF_DT));
// 빠르기 지도 시험: MAPFROM=<다른 녹음의 정답 truth.json>(bars[i].dur = 그 녹음에서 i번째 마디 길이) → 기준 칸마다 기대 빠르기(이 기준 소리의 마디 길이 ÷ 그 녹음 마디 길이, 앞뒤 마디와 가운데 값)
const SO = JSON.parse(process.env.SOPT || '{}');
if (process.env.MAPFROM) { const tb = JSON.parse(fs.readFileSync(process.env.MAPFROM)).bars, bt = refJ.barTimes, sp = bt.map((b, i) => { const x = tb.find(z => z.i === i); const rd = (i + 1 < bt.length ? bt[i + 1].abs : refJ.total) - b.abs; return x && x.dur > 0.05 ? Math.max(0.4, Math.min(2, rd / x.dur)) : null; });
  const med = sp.map((v, i) => { const a = [sp[i - 1], v, sp[i + 1]].filter(z => z != null).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 1; });
  const M = new Float32Array(R.n); for (let j = 0; j < R.n; j++) M[j] = med[F.pfBarAt(bt, refJ.total, j * F.PF_DT + F.PF_N / 2 / F.PF_FS).i] || 1; SO.map = M; }
tr.start(j0); const sd = F.pfSteady(R, SO); sd.start(j0);   // 417번 보여 줄 자리(템포대로 + 소리로 보정, 소리로는 뒤로·건너뛰기 없음)
let frame = 0, waiting = true, silF = 0; const out = []; const TAP = process.env.TAP != null ? +process.env.TAP : null;
// 424번 ONSET=1: 앱처럼 '악기 소리가 들어오면 출발'(pfOnset) — 시작을 누른 때 = 녹음 처음(PRE 포함). 찾은 칸부터 다시 넣어 지금 자리로
const OD = process.env.ONSET ? F.pfOnset(R, JSON.parse(process.env.OOPT || '{}')) : null; if (OD) OD.arm(j0, (JSON.parse(process.env.SOPT || '{}').base) || 1); let onsetAt = null;
const T1 = Date.now();
for (let s = 0; s < live.y.length; s += 2048) {
  for (const q of L.push(rs.push(live.y.subarray(s, s + 2048)))) {
    frame++; const tl = frame * F.PF_DT + (F.PF_N / 2) / F.PF_FS;   // 칸 가운데 시각(마이크 시각)
    // 417번 TAP=초: 사람이 시작 마디를 짚은 순간부터(소리를 기다리지 않음 — 그 순간 기준 시작)
    if (OD) { if (waiting) { const h = OD.push(q); if (!h) { out.push({ tl, j: null }); continue; } waiting = false; onsetAt = +(tl - h.back * F.PF_DT - PRE).toFixed(2); tr.start(h.j, 6); sd.start(h.j); for (const f of h.frames.slice(0, -1)) sd.step(tr.step(f, sd.pos), tr.cost, f.sil, tr.rate); } }
    else if (TAP != null) { if (tl < TAP) { out.push({ tl, j: null }); continue; } if (waiting) { waiting = false; tr.start(j0, 6); sd.start(j0); } }
    else if (waiting && q.sil) { out.push({ tl, j: null }); continue; } waiting = false;
    silF = q.sil ? silF + 1 : 0;   // 앱과 같게: 2.5초 넘게 조용하고 악보는 소리 나는 곳이면 멈춤(따라가기 쉼)
    const paused = silF > 50 && !R.sil[Math.min(R.n - 1, tr.pos)];
    const j = paused ? tr.pos : tr.step(q, sd.pos), dj = paused ? sd.pos : sd.step(j, tr.cost, q.sil, tr.rate); out.push({ tl, j, cost: tr.cost, sil: q.sil, d: dj });
  }
}
const tRun = Date.now() - T1;
// 417번 USE=d: 보여 줄 자리(pfSteady)로 잼
const pos = (bt, total, t) => { const { i, f } = F.pfBarAt(bt, total, t); return i + f; };
const J2T = j => j * F.PF_DT + F.PF_N / 2 / F.PF_FS;
// 정답이 있으면 마디 오차
const res = { frames: out.length, tRef, tRun, liveSec: live.y.length / live.sr };
if (liveBT) {
  const errs = [], rows = [];
  for (const o of out) { if (o.j == null) continue; const u = unpause(o.tl); const tru = pos(liveBT.barTimes, liveBT.total, segT(u.t)); const est = pos(refJ.barTimes, refJ.total, J2T(process.env.USE === 'd' ? o.d : o.j)); const e = est - tru; errs.push(Math.abs(e)); rows.push([o.tl.toFixed(2), tru.toFixed(2), est.toFixed(2), o.cost.toFixed(2), u.paused ? 1 : 0]); }
  const sorted = [...errs].sort((a, b) => a - b), q = p => sorted[Math.floor(p * (sorted.length - 1))];
  Object.assign(res, { within05: +(errs.filter(e => e < 0.5).length / errs.length * 100).toFixed(1), within1: +(errs.filter(e => e < 1).length / errs.length * 100).toFixed(1), within2: +(errs.filter(e => e < 2).length / errs.length * 100).toFixed(1), median: +q(0.5).toFixed(2), p90: +q(0.9).toFixed(2), max: +sorted[sorted.length - 1].toFixed(2) });
  fs.writeFileSync((process.env.PFEVAL || '/tmp/pfeval') + '/last.rows.json', JSON.stringify(rows));
  const info = JSON.parse(fs.readFileSync((process.env.PFEVAL || '/tmp/pfeval') + '/s100.info.json')), perc = new Set(['5', '6', '7', '8']), cat = {};
  const percOnly = new Set(info.bars.filter(b => b.lines.length && b.lines.every(l => perc.has(l))).map(b => b.n)), dgRest = new Set(info.bars.filter(b => !b.lines.includes('1')).map(b => b.n));
  for (const r of rows) { const bn = Math.floor(+r[1]) + 1, e = Math.abs(r[2] - r[1]); for (const [nm, set] of [['perc', percOnly], ['dgRest', dgRest]]) if (set.has(bn)) { (cat[nm] = cat[nm] || []).push(e); } }
  res.cat = Object.fromEntries(Object.entries(cat).map(([k, v]) => [k, { n: v.length, within05: +(v.filter(e => e < 0.5).length / v.length * 100).toFixed(1), within1: +(v.filter(e => e < 1).length / v.length * 100).toFixed(1) }]));
  res.jumps = tr.jumps;
  // 10초마다 요약
  const by = []; for (let k = 0; k < rows.length; k += 200) { const sl = rows.slice(k, k + 200); const m = sl.reduce((a, r) => a + Math.abs(r[2] - r[1]), 0) / sl.length; by.push(`${Math.round(sl[0][0])}s:${(+sl[0][1] + 1).toFixed(0)}→${(+sl[0][2] + 1).toFixed(0)}(${m.toFixed(1)})`); }
  res.by10s = by.join(' ');
} else {
  fs.writeFileSync((process.env.PFEVAL || '/tmp/pfeval') + '/last.out.json', JSON.stringify(out.filter(o => o.tl >= PRE + (F.PF_N / 2) / F.PF_FS).map(o => [+(o.tl - PRE).toFixed(3), o.j, o.cost, o.d, o.sil ? 1 : 0])));
  const by = []; for (let k = 0; k < out.length; k += 200) { const o = out[k]; by.push(`${Math.round(o.tl)}s:${o.j == null ? '-' : (pos(refJ.barTimes, refJ.total, J2T(o.j)) + 1).toFixed(1)}(${o.cost ? o.cost.toFixed(2) : ''})`); }
  res.by10s = by.join(' ');
}
res.jumps = tr.jumps; if (OD) res.onsetAt = onsetAt; console.log(JSON.stringify(res));
