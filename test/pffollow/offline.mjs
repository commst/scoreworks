// 실제 음원: 끝까지 다 들은 뒤 맞춘 길(오프라인 DTW)과, 들으면서 바로 맞춘 자리(온라인)를 견줌
import fs from 'fs';
const F = await import(new URL('../../src/perform-follow.js', import.meta.url).href);
function readWav(p) { const b = fs.readFileSync(p), dv = new DataView(b.buffer, b.byteOffset, b.byteLength), ch = dv.getUint16(22, true), sr = dv.getUint32(24, true), n = (b.length - 44) / 2 / ch | 0, y = new Float32Array(n);
  for (let i = 0, o = 44; i < n; i++) { let v = 0; for (let c = 0; c < ch; c++, o += 2) v += dv.getInt16(o, true); y[i] = v / 32768 / ch; } return { y, sr }; }
const ref = readWav((process.env.PFEVAL || '/tmp/pfeval') + '/ref.wav'), refJ = JSON.parse(fs.readFileSync((process.env.PFEVAL || '/tmp/pfeval') + '/ref.json'));
const R = F.pfRefFeatures(F.pfResampler(ref.sr).push(ref.y));
const y = new Float32Array(fs.readFileSync((process.env.PFEVAL || '/tmp/pfeval') + '/rec48.f32').buffer.slice(0));
const rs = F.pfResampler(48000), L = F.pfLive(), Q = [];
for (let s = 0; s < y.length; s += 2048) for (const q of L.push(rs.push(y.subarray(s, s + 2048)))) Q.push(q);
const N = Q.length, M = R.n; console.log('live', N, 'ref', M);
const bp = new Uint8Array(N * M); let prev = new Float32Array(M), cur = new Float32Array(M);
for (let i = 0; i < N; i++) {
  for (let j = 0; j < M; j++) {
    const d = F.pfDist(R, j, Q[i]);
    if (i === 0 && j === 0) { cur[j] = d; bp[0] = 0; continue; }
    let m = Infinity, b = 0;
    if (i > 0 && j > 0 && prev[j - 1] < m) { m = prev[j - 1]; b = 0; }
    if (i > 0 && prev[j] < m) { m = prev[j]; b = 1; }
    if (j > 0 && cur[j - 1] < m) { m = cur[j - 1]; b = 2; }
    cur[j] = m + d; bp[i * M + j] = b;
  }
  const t = prev; prev = cur; cur = t;
}
// 되짚기
const match = new Float64Array(N).fill(-1), cnt = new Float64Array(N); let i = N - 1, j = M - 1;
while (i >= 0 && j >= 0) { match[i] += j + (match[i] === -1 ? 1 : 0); cnt[i]++; const b = bp[i * M + j]; if (i === 0 && j === 0) break; if (b === 0) { i--; j--; } else if (b === 1) i--; else j--; }
for (let k = 0; k < N; k++) match[k] = match[k] / cnt[k];
const pos = t => { const { i, f } = F.pfBarAt(refJ.barTimes, refJ.total, t); return i + f; }, J2T = j => j * F.PF_DT + F.PF_N / 2 / F.PF_FS;
const off = Array.from(match, j => pos(J2T(j)));
fs.writeFileSync((process.env.PFEVAL || '/tmp/pfeval') + '/rec.offline.json', JSON.stringify(off));
// 온라인 결과(last.out.json from eval rec)
const on = JSON.parse(fs.readFileSync((process.env.PFEVAL || '/tmp/pfeval') + '/rec.online.json'));
const errs = []; const by = [];
for (let k = 0; k < Math.min(N, on.length); k++) { if (on[k][1] == null) continue; const e = Math.abs(pos(J2T(on[k][1])) - off[k]); errs.push(e); }
const so = [...errs].sort((a, b) => a - b), qq = p => so[Math.floor(p * (so.length - 1))];
for (let k = 0; k < N; k += 200) by.push(`${Math.round(k * 0.05)}s:off${(off[k] + 1).toFixed(1)}/on${on[k][1] == null ? '-' : (pos(J2T(on[k][1])) + 1).toFixed(1)}`);
console.log(JSON.stringify({ within05: +(errs.filter(e => e < 0.5).length / errs.length * 100).toFixed(1), within1: +(errs.filter(e => e < 1).length / errs.length * 100).toFixed(1), within2: +(errs.filter(e => e < 2).length / errs.length * 100).toFixed(1), median: +qq(0.5).toFixed(2), p90: +qq(0.9).toFixed(2), max: +so[so.length - 1].toFixed(2) }));
console.log(by.join(' '));
