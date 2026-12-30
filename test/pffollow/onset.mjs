// 424번 '악기 소리가 들어오면 출발'(pfOnset) 시험: 들어옴을 제때 찾는지 · 말소리·박수·조율·말로 세기·딸깍 소리에 출발하지 않는지
// node test/pffollow/onset.mjs   (ONSET=<폴더>, 기본 /tmp/on — 아래 파일이 있어야 함. 녹음·공연 소리는 저장소에 넣지 않음)
//   <폴더>/fr  프론티어 총보(9203ad49): ref.wav·ref.json·ref.info.json(render.cjs NOALL=1 INFO=1, 잔향 0·모노) · rec48.f32(늘봄 녹음 12-19) · album48.f32(음반) · s95.wav·s95.json(render.cjs '{"speed":95}' '{}' — 잔향)
//   <폴더>/mr  미락흘 총보(5b2e1f54): ref.* · rec48.f32(늘봄 녹음) · s105.*('{"speed":105}')
//   <폴더>/dh  달빛항해(6a8c363c): ref.* · rec48.f32(유튜브 목멱 2024 공연 소리 전체 — 0~56초 박수·사회자 말, 56.5초 첫 음, 10:23~ 박수) · s100.*
// 결과: 들어옴(제때 = 첫 음 ±0.35초) · 늦음 · 일찍 · 못 찾음 · 잘못 출발 — 앱은 못 찾으면 ▶를 한 번 더(지금 출발)
import fs from 'fs';
const F = await import(new URL('../../src/perform-follow.js', import.meta.url).href);
const D = process.env.ONSET || '/tmp/on', SR = 48000;
function readWav(p) { const b = fs.readFileSync(p), dv = new DataView(b.buffer, b.byteOffset, b.byteLength), ch = dv.getUint16(22, true), sr = dv.getUint32(24, true), n = (b.length - 44) / 2 / ch | 0, y = new Float32Array(n);
  for (let i = 0, o = 44; i < n; i++) { let v = 0; for (let c = 0; c < ch; c++, o += 2) v += dv.getInt16(o, true); y[i] = v / 32768 / ch; } return { y, sr }; }
const f32 = p => new Float32Array(fs.readFileSync(p).buffer.slice(0));
const refs = {};
function ref(d) {
  if (refs[d]) return refs[d];
  const w = readWav(`${D}/${d}/ref.wav`), J = JSON.parse(fs.readFileSync(`${D}/${d}/ref.json`)), R = F.pfRefFeatures(F.pfResampler(w.sr).push(w.y));
  const inf = JSON.parse(fs.readFileSync(`${D}/${d}/ref.info.json`)), wk = new Uint8Array(R.n);   // 타악만 나오는 칸(앱은 pfWeakFrames)
  for (let j = 0; j < R.n; j++) { const { i } = F.pfBarAt(J.barTimes, J.total, j * F.PF_DT + F.PF_N / 2 / F.PF_FS), b = inf.bars[J.barTimes[i].idx]; wk[j] = b && b.lines.every(l => inf.roles[l] === 'perc') ? 1 : 0; }
  R.weak = wk; return (refs[d] = { R, J });
}
const jOf = (J, n) => { const i = Math.max(0, J.barTimes.findIndex(b => b.number === n)); return Math.max(0, Math.round((J.barTimes[i].abs - F.PF_N / 2 / F.PF_FS) / F.PF_DT)); };
const rms = y => { let s = 0, n = 0; for (let i = 0; i < y.length; i += 5) { s += y[i] * y[i]; n++; } return Math.sqrt(s / n); };
let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff * 2 - 1; };
const noise = (sec, amp, sr = SR) => { const y = new Float32Array(Math.round(sec * sr)); let lp = 0; for (let i = 0; i < y.length; i++) { lp = lp * 0.9 + rnd() * 0.1; y[i] = lp * amp * 4; } return y; };   // 방 소리(낮은 쪽 잡음)
const cat = (...xs) => { const n = xs.reduce((a, x) => a + x.length, 0), y = new Float32Array(n); let o = 0; for (const x of xs) { y.set(x, o); o += x.length; } return y; };
const seg = (y, a, b) => y.subarray(Math.round(a * SR), Math.round(b * SR));
const gain = (y, db) => { const g = 10 ** (db / 20); return y.map(v => v * g); };
const mix = (a, b) => { const y = new Float32Array(Math.max(a.length, b.length)); for (let i = 0; i < y.length; i++) y[i] = (a[i] || 0) + (b[i] || 0); return y; };
const tone = (sec, f0, amp) => { const y = new Float32Array(Math.round(sec * SR)); for (let i = 0; i < y.length; i++) { const t = i / SR; let v = 0; for (let h = 1; h <= 6; h++) v += Math.sin(2 * Math.PI * f0 * h * t * (1 + 0.002 * Math.sin(2 * Math.PI * 5 * t))) / h; y[i] = v * amp * Math.min(1, t / 0.15, (sec - t) / 0.2); } return y; };   // 조율(A 440 · D 294)
const clicks = (sec, n, amp) => { const y = new Float32Array(Math.round(sec * SR)); for (let k = 0; k < n; k++) { const s = Math.floor(Math.abs(rnd()) * (y.length - 4000)); for (let i = 0; i < 3000; i++) y[s + i] += rnd() * amp * Math.exp(-i / 400); } return y; };   // 딸깍·기침·악보 넘기기
const syll = (sec, f0, amp) => { const y = new Float32Array(Math.round(sec * SR)); let ph = 0; for (let i = 0; i < y.length; i++) { const t = i / SR, f = f0 * (1.15 - 0.3 * t / sec); ph += 2 * Math.PI * f / SR; let v = 0; for (let h = 1; h <= 20; h++) { const fh = f * h, w = Math.exp(-(((fh - 700) / 300) ** 2)) + 0.6 * Math.exp(-(((fh - 1200) / 400) ** 2)) + 0.3 / h; v += Math.sin(ph * h) * w; } y[i] = v * amp * Math.min(1, t / 0.02, (sec - t) / 0.05); } return y; };

const YT = f32(`${D}/dh/rec48.f32`), FR = f32(`${D}/fr/rec48.f32`), MR = f32(`${D}/mr/rec48.f32`), AL = f32(`${D}/fr/album48.f32`);
const mus = rms(seg(FR, 10, 40)), nA = mus * 10 ** (-45 / 20);
const count = (beat, amp) => { const p = [noise(1.5, nA)]; for (let k = 0; k < 4; k++) { const s = Math.min(0.3, beat * 0.7); p.push(syll(s, 130 + 10 * k, amp), noise(beat - s, nA)); } return cat(...p); };   // 말로 세기 '하나 둘 셋 넷'
const S = [];
S.push({ id: '프론티어 늘봄', d: 'fr', bar: 1, y: seg(FR, 0, 8), on: 0.6 });
S.push({ id: '미락흘 늘봄', d: 'mr', bar: 1, y: cat(noise(3, nA), seg(MR, 0, 8)), on: 3.0 });
S.push({ id: '프론티어 음반', d: 'fr', bar: 1, y: cat(noise(3, nA), seg(AL, 0, 8)), on: 3.0 });
S.push({ id: '달빛항해 공연(박수·사회자·타악 전주 뒤 합주)', d: 'dh', bar: 1, y: seg(YT, 0, 74), on: 67.4 });   // 440번: 56.5초부터 타악만 치는 전주(1~4마디 도돌이 첫 번째 — '2nd time only'), 합주는 67.4초부터
S.push({ id: '달빛항해 타악 전주만', d: 'dh', bar: 1, y: seg(YT, 50, 67), on: null });
S.push({ id: '미락흘 늘봄 + 앞에 큰 말소리', d: 'mr', bar: 1, y: cat(noise(1, nA), gain(seg(YT, 34, 50), 30), noise(1.5, nA), seg(MR, 0, 8)), on: 18.5 });
S.push({ id: '프론티어 늘봄 + 앞에 큰 박수', d: 'fr', bar: 1, y: cat(gain(seg(YT, 8, 30), 25), noise(1.5, nA), seg(FR, 0.3, 8)), on: 23.8 });
for (const [d, beat] of [['fr', 60 / 172], ['mr', 60 / 64], ['dh', 60 / 105], ['fr', 60 / 86], ['dh', 60 / 70]]) for (const db of [0, -10]) {
  const nm = { fr: '프론티어', mr: '미락흘', dh: '달빛항해' }[d], c = count(beat, mus * 10 ** (db / 20)), cm = count(beat, mus * 0.3 * 10 ** (db / 20));
  S.push({ id: `${nm} 말로 세기만(박 ${beat.toFixed(2)}초, ${db}dB)`, d, bar: 1, y: cat(c, c), on: null });
  S.push({ id: `${nm} 말로 센 뒤 연주(박 ${beat.toFixed(2)}초, ${db}dB)`, d, bar: 1, y: cat(cm, d === 'fr' ? seg(FR, 0.5, 8) : d === 'mr' ? seg(MR, 0, 8) : seg(YT, 67.3, 75)), on: 1.5 + 4 * beat + (d === 'mr' ? 0 : 0.1) });
}
for (const d of ['fr', 'mr', 'dh']) {
  const nm = { fr: '프론티어', mr: '미락흘', dh: '달빛항해' }[d];
  S.push({ id: `${nm} · 공연 앞 박수`, d, bar: 1, y: seg(YT, 0, 33.5), on: null });
  S.push({ id: `${nm} · 사회자 말`, d, bar: 1, y: cat(noise(2, nA * 30), seg(YT, 33.5, 56.3)), on: null });
  S.push({ id: `${nm} · 사회자 말(조용한 방에서 크게)`, d, bar: 1, y: cat(noise(2, nA), gain(seg(YT, 33.5, 56.3), 35)), on: null });
  S.push({ id: `${nm} · 공연 뒤 박수`, d, bar: 1, y: seg(YT, 623.5, 645), on: null });
  S.push({ id: `${nm} · 조율(A·D)`, d, bar: 1, y: cat(noise(2, nA), tone(4, 440, mus * 2), noise(1, nA), tone(3, 293.7, mus * 2), noise(1, nA)), on: null });
  S.push({ id: `${nm} · 딸깍·기침`, d, bar: 1, y: cat(noise(1, nA), mix(noise(10, nA), clicks(10, 12, mus * 6))), on: null });
}
for (const [d, nm, bars] of [['fr', 's95', [9, 25, 41, 57, 73, 89, 105, 121, 137, 153]], ['mr', 's105', [13, 37, 61, 85, 109, 133, 157, 181, 205, 229]], ['dh', 's100', [9, 29, 49, 69, 89, 109, 129, 149, 169, 185]]]) {
  if (!fs.existsSync(`${D}/${d}/${nm}.wav`)) continue;
  const w = readWav(`${D}/${d}/${nm}.wav`), J = JSON.parse(fs.readFileSync(`${D}/${d}/${nm}.json`)), r = rms(w.y.subarray(0, w.y.length >> 2));
  for (const n of bars) {
    const b = J.barTimes.find(x => x.number === n); if (!b) continue; const a = Math.round(b.abs * w.sr), body = w.y.subarray(a, a + w.sr * 8);
    let on = null; for (let i = 0; i < body.length; i += 160) { let m = 0; for (let k = i; k < i + 160 && k < body.length; k++) m = Math.max(m, Math.abs(body[k])); if (m > r * 0.1) { on = i / w.sr; break; } }
    if (on == null) continue;
    S.push({ id: `${d} ${n}마디(앱 소리 · 가운데부터)`, d, bar: n, sr: w.sr, y: cat(noise(2, r * 10 ** (-45 / 20), w.sr), body), on: 2 + on });
    S.push({ id: `${d} ${n}마디 · 말소리+박수`, d, bar: n, y: cat(noise(2, nA), gain(seg(YT, 33.5, 56.3), 35), gain(seg(YT, 8, 30), 25)), on: null });
  }
}
const sum = { 제때: 0, 늦음: 0, 일찍: 0, '못 찾음': 0, '잘못 출발': 0, 바르게: 0 }, bad = [];
for (const s of S) {
  const { R, J } = ref(s.d), od = F.pfOnset(R, JSON.parse(process.env.OOPT || '{}')), rs = F.pfResampler(s.sr || SR), L = F.pfLive(), sr = s.sr || SR;
  od.arm(jOf(J, s.bar), 1); let hit = null, fr = 0;
  for (let p = 0; p < s.y.length && !hit; p += 2048) for (const q of L.push(rs.push(s.y.subarray(p, p + 2048)))) { fr++; const h = od.push(q); if (h) { hit = { t: (fr - 1 - h.back) * F.PF_DT + F.PF_N / 2 / F.PF_FS, d: h.back * F.PF_DT }; break; } }
  let r;
  if (s.on == null) r = hit ? '잘못 출발' : '바르게';
  else if (!hit) r = '못 찾음';
  else r = Math.abs(hit.t - s.on) <= 0.35 ? '제때' : hit.t < s.on ? '일찍' : '늦음';
  sum[r]++; const line = `${r.padEnd(5)} ${s.id}${hit ? ` — ${hit.t.toFixed(2)}초에 들어옴(첫 음 ${s.on == null ? '-' : s.on.toFixed(2)}), 알아채기 ${hit.d.toFixed(1)}초 뒤` : ''}`;
  if (process.env.V || !['제때', '바르게'].includes(r)) console.log(line); if (!['제때', '바르게'].includes(r)) bad.push(line);
}
console.log(JSON.stringify(sum)); console.log(bad.length ? 'FAIL' : 'ALL OK');
