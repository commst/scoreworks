// ---------- 연습 녹음 파일 다루기(459번) ----------
// 브라우저 녹음기(MediaRecorder)가 만든 파일을 다시 압축하지 않고 소리 칸(AAC 1024표본·Opus 10~60ms) 단위로 골라 새 파일로 적는다.
//   읽는 것: 조각 MP4(사파리·크롬 AAC — 길이가 0으로 적힘) · 보통 MP4(여기서 만든 것 — 자른 녹음을 또 자를 때) · WebM(AAC가 없는 크롬·파이어폭스 — 길이·찾아가기 표가 없음)
//   적는 것: 길이와 찾아가기 표가 있는 보통 .m4a / .webm. 여러 도막(마이크가 끊겼다 이어진 녹음)은 이어 붙임. 뒤가 잘린 파일(앱이 갑자기 닫힘)은 온전한 칸까지만
// 소리를 통째로 풀지 않아(60분 ≈ 700MB) 긴 녹음도 휴대폰에서 됨. 시험 test/recbox.mjs
const RB_WIN = 1 << 20;
// 파일을 창(1MB)씩 읽기
function rbReader(blob) {
  let at = -1, buf = null;
  const get = async (o, n) => {
    if (o < 0 || o + n > blob.size) return null;
    if (!buf || o < at || o + n > at + buf.length) { at = o; buf = new Uint8Array(await blob.slice(o, Math.min(blob.size, o + Math.max(n, RB_WIN))).arrayBuffer()); }
    return buf.subarray(o - at, o - at + n);
  };
  return { size: blob.size, get };
}
const rbU32 = (b, o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const rbU64 = (b, o) => rbU32(b, o) * 4294967296 + rbU32(b, o + 4);
const rbTag = (b, o) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
// 메모리에 있는 MP4 상자 안의 상자들
function rbBoxes(b, s, e) {
  const out = []; let o = s;
  while (o + 8 <= e) { let n = rbU32(b, o), h = 8; if (n === 1) { if (o + 16 > e) break; n = rbU64(b, o + 8); h = 16; } else if (n === 0) n = e - o; if (n < h || o + n > e) break; out.push({ t: rbTag(b, o + 4), o, s: o + h, e: o + n }); o += n; }
  return out;
}
const rbKid = (b, x, ...p) => { let c = x; for (const t of p) { c = c && rbBoxes(b, c.s, c.e).find(k => k.t === t); } return c || null; };
const rbSame = (a, b) => !!a && !!b && a.length === b.length && a.every((v, i) => v === b[i]);
// 녹음 한 도막 읽기 → { kind: 'mp4' | 'webm', cfg, rate(1초 = rate), off[], size[], dur[] }. 못 읽으면 null
async function rbParse(blob) {
  const r = rbReader(blob), h = await r.get(0, 12); if (!h) return null;
  if (rbU32(h, 0) === 0x1A45DFA3) return rbWebm(r);
  return rbTag(h, 4) === 'ftyp' || rbTag(h, 4) === 'moov' ? rbMp4(r) : null;
}
async function rbMp4(r) {
  const S = { kind: 'mp4', cfg: null, rate: 0, off: [], size: [], dur: [] }; let o = 0, id = 1, dd = 0, ds = 0;
  while (o + 8 <= r.size) {
    const h = await r.get(o, Math.min(16, r.size - o)); let n = rbU32(h, 0), hl = 8; const t = rbTag(h, 4); if (n === 1) { if (h.length < 16) break; n = rbU64(h, 8); hl = 16; } else if (n === 0) n = r.size - o; if (n < hl) break;
    if ((t === 'moov' || t === 'moof') && n < 1 << 28) {
      const b0 = await r.get(o, n); if (!b0) break; const b = b0, top = { s: hl, e: n };
      if (t === 'moov') {
        const tr = rbBoxes(b, top.s, top.e).filter(x => x.t === 'trak').find(x => { const q = rbKid(b, x, 'mdia', 'hdlr'); return q && rbTag(b, q.s + 8) === 'soun'; }); if (!tr) return null;
        const tk = rbKid(b, tr, 'tkhd'), md = rbKid(b, tr, 'mdia', 'mdhd'), st = rbKid(b, tr, 'mdia', 'minf', 'stbl'), sd = st && rbKid(b, st, 'stsd'); if (!tk || !md || !sd) return null;
        id = rbU32(b, tk.s + (b[tk.s] === 1 ? 20 : 12)); S.rate = rbU32(b, md.s + (b[md.s] === 1 ? 20 : 12)); S.cfg = b.slice(sd.o, sd.e);
        const ex = rbBoxes(b, top.s, top.e).find(x => x.t === 'mvex'), tx = ex && rbBoxes(b, ex.s, ex.e).find(x => x.t === 'trex' && rbU32(b, x.s + 4) === id); if (tx) { dd = rbU32(b, tx.s + 12); ds = rbU32(b, tx.s + 16); }
        rbStbl(b, st, S);
      } else for (const tf of rbBoxes(b, top.s, top.e).filter(x => x.t === 'traf')) {
        const hd = rbKid(b, tf, 'tfhd'); if (!hd || rbU32(b, hd.s + 4) !== id) continue; const f = rbU32(b, hd.s) & 0xffffff; let p = hd.s + 8, base = o, fd = dd, fs = ds;   // 기준 자리 = 이 moof(default-base-is-moof 또는 기본)
        if (f & 1) { base = rbU64(b, p); p += 8; } if (f & 2) p += 4; if (f & 8) { fd = rbU32(b, p); p += 4; } if (f & 16) { fs = rbU32(b, p); p += 4; }
        let at = -1;
        for (const q of rbBoxes(b, tf.s, tf.e).filter(x => x.t === 'trun')) {
          const g = rbU32(b, q.s) & 0xffffff, cnt = rbU32(b, q.s + 4); let z = q.s + 8; if (g & 1) { at = base + (rbU32(b, z) | 0); z += 4; } else if (at < 0) at = base + n + 8; if (g & 4) z += 4;
          for (let i = 0; i < cnt; i++) {
            let d = fd, s = fs; if (g & 0x100) { d = rbU32(b, z); z += 4; } if (g & 0x200) { s = rbU32(b, z); z += 4; } if (g & 0x400) z += 4; if (g & 0x800) z += 4;
            if (s > 0 && at + s <= r.size) { S.off.push(at); S.size.push(s); S.dur.push(d); } at += s;
          }
        }
      }
    }
    o += n;
  }
  if (!S.cfg || !(S.rate > 0) || !S.off.length) return null;
  const dl = S.dur.slice().sort((a, b) => a - b)[S.dur.length >> 1]; if (dl > 0) S.dur.fill(dl);   // 압축한 소리 칸은 길이가 늘 같음(AAC 1024표본) — 시각이 조금씩 흔들려 적히거나, 마지막 칸이 0이거나, 쉬었다 이어진 사이를 한 칸에 적은 것을 바로잡음
  return S;
}
// 보통 MP4의 칸 목록
function rbStbl(b, st, S) {
  const g = t => rbKid(b, st, t), sz = g('stsz'), ts = g('stts'), sc = g('stsc'), co = g('stco') || g('co64'); if (!sz || !ts || !sc || !co) return;
  const n = rbU32(b, sz.s + 8), one = rbU32(b, sz.s + 4), nc = rbU32(b, co.s + 4), w = co.t === 'co64' ? 8 : 4, ns = rbU32(b, sc.s + 4), D = [];
  for (let i = 0, k = rbU32(b, ts.s + 4); i < k; i++) { const c = rbU32(b, ts.s + 8 + i * 8), d = rbU32(b, ts.s + 12 + i * 8); for (let j = 0; j < c && D.length < n; j++) D.push(d); }
  let x = 0, e = 0;
  for (let c = 1; c <= nc && x < n; c++) {
    while (e + 1 < ns && rbU32(b, sc.s + 8 + (e + 1) * 12) <= c) e++;
    let at = w === 8 ? rbU64(b, co.s + 8 + (c - 1) * 8) : rbU32(b, co.s + 8 + (c - 1) * 4);
    for (let j = rbU32(b, sc.s + 12 + e * 12); j > 0 && x < n; j--, x++) { const s = one || rbU32(b, sz.s + 12 + x * 4); S.off.push(at); S.size.push(s); S.dur.push(D[x] || 0); at += s; }
  }
}
// ---- WebM(EBML)
function rbVint(b, o, keep) {   // { v, n } — 길이를 모르는 것(모두 1)은 v = -1
  const f = b[o]; let n = 1, m = 0x80; while (n <= 8 && !(f & m)) { n++; m >>= 1; } if (n > 8 || o + n > b.length) return null;
  let v = keep ? f : f & (m - 1), all = (f & (m - 1)) === m - 1; for (let i = 1; i < n; i++) { v = v * 256 + b[o + i]; if (b[o + i] !== 255) all = false; } return { v: !keep && all ? -1 : v, n };
}
function rbOpusMs(c0, c1) { const c = c0 >> 3, q = c0 & 3, f = c < 12 ? [10, 20, 40, 60][c & 3] : c < 16 ? [10, 20][c & 1] : [2.5, 5, 10, 20][c & 3]; return f * (q === 0 ? 1 : q < 3 ? 2 : Math.max(1, c1 & 63)); }
async function rbWebm(r) {
  const S = { kind: 'webm', cfg: null, rate: 1000, off: [], size: [], dur: [] }; let o = 0;
  const block = async (s, n) => { const h = await r.get(s, Math.min(8, n)); if (!h) return false; const t = rbVint(h, 0); if (!t || n < t.n + 4) return true; const p = t.n + 3; if (s + n > r.size) return false; S.off.push(s + p); S.size.push(n - p); S.dur.push(rbOpusMs(h[p], h[p + 1])); return true; };
  while (o + 2 <= r.size) {
    const h = await r.get(o, Math.min(12, r.size - o)), i = rbVint(h, 0, true); if (!i) break; const z = rbVint(h, i.n); if (!z) break; const s = o + i.n + z.n;
    if (i.v === 0x18538067 || i.v === 0x1F43B675 || i.v === 0xA0) { o = s; continue; }   // Segment · Cluster · BlockGroup: 안으로
    if (z.v < 0) break;
    if (i.v === 0x1654AE6B) { const t = await r.get(o, s - o + z.v); if (!t) break; S.cfg = t.slice(); }
    else if (i.v === 0xA3 || i.v === 0xA1) { if (!await block(s, z.v)) break; }
    o = s + z.v;
  }
  return S.cfg && S.off.length ? S : null;
}
// ---- 적기
const rbCat = L => { const n = L.reduce((a, x) => a + x.length, 0), u = new Uint8Array(n); let o = 0; for (const x of L) { u.set(x, o); o += x.length; } return u; };
const rb32 = (...v) => { const u = new Uint8Array(v.length * 4); v.forEach((x, i) => { u[i * 4] = x >>> 24; u[i * 4 + 1] = x >>> 16; u[i * 4 + 2] = x >>> 8; u[i * 4 + 3] = x; }); return u; };
const rb16 = (...v) => { const u = new Uint8Array(v.length * 2); v.forEach((x, i) => { u[i * 2] = x >> 8; u[i * 2 + 1] = x; }); return u; };
const rbStr = s => Uint8Array.from(s, c => c.charCodeAt(0));
const rbBox = (t, ...L) => { const b = rbCat(L); return rbCat([rb32(b.length + 8), rbStr(t), b]); };
const RB_MX = rb32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);
// 고른 칸(F = [{ b: 조각 파일 번호, o, n, d }])을 보통 MP4로. skip = 앞에서 들려주지 않을 길이(소리를 바로 풀 수 있게 칸 둘을 먼저 둠 → 편집 표로 건너뜀), play = 들려줄 길이
function rbToMp4(blobs, cfg, rate, F, skip, play) {
  const N = F.length, tot = F.reduce((a, f) => a + f.d, 0), PC = 50, nc = Math.ceil(N / PC), bytes = F.reduce((a, f) => a + f.n, 0), now = Math.floor(Date.now() / 1000) + 2082844800, len = Math.max(1, Math.min(play, tot - skip));
  const ts = []; for (const f of F) { const l = ts[ts.length - 1]; if (l && l[1] === f.d) l[0]++; else ts.push([1, f.d]); }
  const last = N - (nc - 1) * PC, sc = last === PC || nc === 1 ? [[1, nc === 1 ? N : PC]] : [[1, PC], [nc, last]], ms = Math.round(len / rate * 1000);
  const moov = base => {
    const co = []; let at = base; F.forEach((f, i) => { if (i % PC === 0) co.push(at); at += f.n; });
    const stbl = rbBox('stbl', cfg, rbBox('stts', rb32(0, ts.length, ...[].concat(...ts))), rbBox('stsc', rb32(0, sc.length, ...[].concat(...sc.map(([c, n]) => [c, n, 1])))), rbBox('stsz', rb32(0, 0, N), rbCat(rbGroups(F, 4096).map(g => rb32(...g.map(f => f.n))))), rbBox('stco', rb32(0, nc), rbCat(rbGroups(co, 4096).map(g => rb32(...g)))));
    return rbBox('moov', rbBox('mvhd', rb32(0, now, now, 1000, ms, 0x10000), rb16(0x0100, 0), rb32(0, 0), RB_MX, new Uint8Array(24), rb32(2)),
      rbBox('trak', rbBox('tkhd', rb32(7, now, now, 1, 0, ms, 0, 0), rb16(0, 0, 0x0100, 0), RB_MX, rb32(0, 0)), rbBox('edts', rbBox('elst', rb32(0, 1, ms, skip, 0x10000))),
        rbBox('mdia', rbBox('mdhd', rb32(0, now, now, rate, tot), rb16(0x55C4, 0)), rbBox('hdlr', rb32(0, 0), rbStr('soun'), new Uint8Array(12), rbStr('SoundHandler\0')), rbBox('minf', rbBox('smhd', rb32(0, 0)), rbBox('dinf', rbBox('dref', rb32(0, 1), rbBox('url ', rb32(1)))), stbl))));
  };
  const ft = rbBox('ftyp', rbStr('M4A '), rb32(0), rbStr('M4A mp42isom')), m0 = moov(0), mv = moov(ft.length + m0.length + 8), parts = [ft, mv, rb32(bytes + 8), rbStr('mdat')];
  let c = null; const put = () => { if (c) parts.push(blobs[c.b].slice(c.o, c.e)); };
  for (const f of F) { if (c && c.b === f.b && c.e === f.o) c.e += f.n; else { put(); c = { b: f.b, o: f.o, e: f.o + f.n }; } } put();
  return new Blob(parts, { type: 'audio/mp4' });
}
const rbGroups = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };
const rbLen = n => { let w = 1; while (w < 8 && n >= Math.pow(2, 7 * w) - 1) w++; const u = new Uint8Array(w); for (let i = w - 1, v = n; i >= 0; i--) { u[i] = v % 256; v = Math.floor(v / 256); } u[0] |= 0x80 >> (w - 1); return u; };
const rbEl = (id, ...L) => { const b = rbCat(L), h = []; for (let v = id; v > 0; v = Math.floor(v / 256)) h.unshift(v % 256); return rbCat([Uint8Array.from(h), rbLen(b.length), b]); };
const rbUn = (v, w) => { const u = new Uint8Array(w); for (let i = w - 1; i >= 0; i--) { u[i] = v % 256; v = Math.floor(v / 256); } return u; };
async function rbToWebm(blobs, cfg, F) {
  const R = blobs.map(rbReader), cl = []; let t = 0, cur = null, L = [];
  const end = () => { if (cur != null) { const e = rbEl(0x1F43B675, rbEl(0xE7, rbUn(cur, 4)), ...L); cl.push({ t: cur, b: new Blob([e]), n: e.length }); } L = []; };
  for (const f of F) {
    const ms = Math.round(t); if (cur == null || ms - cur >= 5000) { end(); cur = ms; }
    const d = await R[f.b].get(f.o, f.n); if (!d) break;
    L.push(rbEl(0xA3, Uint8Array.from([0x81, (ms - cur) >> 8, ms - cur, 0x80]), d)); t += f.d;
  } end();
  const fd = new Uint8Array(8); new DataView(fd.buffer).setFloat64(0, t);
  const info = rbEl(0x1549A966, rbEl(0x2AD7B1, rbUn(1000000, 3)), rbEl(0x4489, fd), rbEl(0x4D80, rbStr('ScoreWorks')), rbEl(0x5741, rbStr('ScoreWorks')));
  const cues = at => { const C = []; for (const c of cl) { C.push(rbEl(0xBB, rbEl(0xB3, rbUn(c.t, 4)), rbEl(0xB7, rbEl(0xF7, rbUn(1, 1)), rbEl(0xF1, rbUn(at, 6))))); at += c.n; } return rbEl(0x1C53BB6B, ...C); };
  const q0 = cues(0), q = cues(info.length + cfg.length + q0.length), sn = info.length + cfg.length + q.length + cl.reduce((a, c) => a + c.n, 0);
  const hd = rbEl(0x1A45DFA3, rbEl(0x4286, rbUn(1, 1)), rbEl(0x42F7, rbUn(1, 1)), rbEl(0x42F2, rbUn(4, 1)), rbEl(0x42F3, rbUn(8, 1)), rbEl(0x4282, rbStr('webm')), rbEl(0x4287, rbUn(4, 1)), rbEl(0x4285, rbUn(2, 1)));
  return new Blob([hd, Uint8Array.from([0x18, 0x53, 0x80, 0x67]), rbLen(sn), info, cfg, q].concat(cl.map(c => c.b)), { type: 'audio/webm' });
}
// WebM 트랙 정보에서 번호를 1로, 크롬이 적는 늘 다른 값(TrackUID)은 견줄 때 빼야 함 → 코덱 칸(CodecPrivate)만 견줌
// MP4(AAC)는 소리 틀(통로 수·표본 수·AudioSpecificConfig)만 — 평균 비트 수처럼 도막마다 다를 수 있는 값 때문에 나뉘지 않게(463번)
function rbAac(c) {
  const e = rbBoxes(c, 16, c.length)[0]; if (!e || e.t !== 'mp4a') return null; let i = e.s; while (i + 4 <= e.e && rbTag(c, i) !== 'esds') i++; if (i + 4 > e.e) return null;
  const len = o => { let v = 0, n = 0, x; do { x = c[o + n++]; v = (v << 7) | (x & 127); } while (x & 128 && n < 4); return { v, n }; };
  let p = i + 8; if (c[p] !== 3) return null; p += 1 + len(p + 1).n; const fl = c[p + 2]; p += 3 + (fl & 128 ? 2 : 0) + (fl & 64 ? 1 + c[p + 3 + (fl & 128 ? 2 : 0)] : 0) + (fl & 32 ? 2 : 0);
  if (c[p] !== 4) return null; p += 1 + len(p + 1).n + 13; if (c[p] !== 5) return null; const l = len(p + 1); p += 1 + l.n; return rbCat([c.slice(e.s + 16, e.s + 18), c.slice(e.s + 24, e.s + 28), c.slice(p, p + l.v)]);
}
function rbCodec(S) { if (S.kind !== 'webm') return rbAac(S.cfg) || S.cfg; const b = S.cfg; for (let i = 0; i + 2 < b.length; i++) if (b[i] === 0x63 && b[i + 1] === 0xA2) return b.slice(i); return b; }
const rbTime = S => S.dur.reduce((a, d) => a + d, 0) / S.rate;
// 도막들(blobs) → 길이가 적힌 파일 하나. t0·t1(초)를 주면 그 사이만. 결과 { blob, ext, dur, used(붙인 도막 수) } — 못 읽으면 null
//   도막마다 소리 틀(표본 수·통로)이 다르면 한 파일에 담을 수 없어 같은 것까지만(used) — 나머지는 부르는 쪽이 따로
async function rbMake(blobs, t0, t1) {
  const P = []; let used = 0;
  for (const b of blobs) { let s = null; try { s = await rbParse(b); } catch (e) { s = null; } if (s && P.length && (s.kind !== P[0].s.kind || s.rate !== P[0].s.rate || !rbSame(Array.from(rbCodec(s)), Array.from(rbCodec(P[0].s))))) break; if (s) P.push({ s, b: used }); used++; }
  if (!P.length) return null;
  const S0 = P[0].s, A = []; for (const { s, b } of P) for (let i = 0; i < s.off.length; i++) A.push({ b, o: s.off[i], n: s.size[i], d: s.dur[i] });
  const all = A.reduce((a, f) => a + f.d, 0), a = Math.max(0, Math.round((t0 || 0) * S0.rate)), e = Math.min(all, t1 == null ? all : Math.round(t1 * S0.rate)); if (e <= a) return null;
  let t = 0, i0 = 0, i1 = A.length, s0 = 0, got = false; for (let i = 0; i < A.length; i++) { const n = t + A[i].d; if (!got && n > a) { got = true; i0 = i; s0 = t; } if (n >= e) { i1 = i + 1; break; } t = n; }
  if (S0.kind === 'webm') { const F = A.slice(i0, i1), blob = await rbToWebm(blobs, S0.cfg, F); return { blob, ext: 'webm', dur: F.reduce((x, f) => x + f.d, 0) / 1000, used }; }
  for (let k = 0; k < 2 && i0 > 0; k++) { i0--; s0 -= A[i0].d; }   // AAC는 앞 칸이 있어야 첫 소리가 깨끗함
  return { blob: rbToMp4(blobs, S0.cfg, S0.rate, A.slice(i0, i1), a - s0, e - a), ext: 'm4a', dur: (e - a) / S0.rate, used };
}
export { rbParse, rbMake, rbTime };
