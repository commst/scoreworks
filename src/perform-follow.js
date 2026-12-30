// 연주모드(388번 시안): 소리 듣고 악보 따라가기.
// 마이크로 들어오는 실제 연주와, 앱이 악보로 만든 소리(기준 소리)를 짧은 칸(0.05초)마다 '특징'으로 바꿔 견준다.
//   특징 = 크로마(12 음이름별 세기 — 악기 소리 빛깔이 달라도 음높이가 같으면 비슷) + 어택(음이 새로 날 때 그 음이름의 세기 오름 — 장구·타악·같은 음 되풀이)
// 견주기는 온라인 DTW(시간 늘이기 맞춤): 기준 소리의 각 칸까지 오는 가장 싼 길을 연주 한 칸마다 이어 감. 연주 한 칸에 기준이 0~2칸 나아감(빠르기 0.5~2배)
// 브라우저(앱)와 Node(시험 test/pffollow.mjs) 모두에서 같은 코드를 씀 — 전역 상태 없음
export const PF_FS = 16000, PF_N = 2048, PF_HOP = 800;   // 특징용 표본율 16kHz, 창 128ms, 0.05초마다 한 칸
export const PF_DT = PF_HOP / PF_FS;
const PF_PMIN = 33, PF_PMAX = 108;   // 음 높이 A1(55Hz) ~ C8(4186Hz)

// 표본율 바꾸기(마이크 44.1·48kHz, 앱 32kHz → 16kHz). 걸러 낸 뒤 사이 값은 직선으로. push(덩어리) → 바꾼 표본
export function pfResampler(srIn) {
  const r = srIn / PF_FS, taps = 33, half = (taps - 1) / 2, fc = 0.47 / Math.max(1, r), h = new Float32Array(taps);
  let s = 0;
  for (let i = 0; i < taps; i++) { const m = i - half; h[i] = (m === 0 ? 2 * fc : Math.sin(2 * Math.PI * fc * m) / (Math.PI * m)) * (0.54 - 0.46 * Math.cos(2 * Math.PI * i / (taps - 1))); s += h[i]; }
  for (let i = 0; i < taps; i++) h[i] /= s;
  let buf = new Float32Array(0), base = 0, t = half;   // buf[0] = 입력 표본 번호 base, t = 다음 출력 자리(입력 표본 번호)
  const at = i => { let v = 0; const o = i - base - half; for (let k = 0; k < taps; k++) v += h[k] * buf[o + k]; return v; };
  return {
    push(x) {
      const nb = new Float32Array(buf.length + x.length); nb.set(buf); nb.set(x, buf.length); buf = nb;
      const end = base + buf.length, out = new Float32Array(Math.max(0, Math.ceil((end - t) / r) + 1)); let n = 0;
      while (t + half + 2 < end) { const i = Math.floor(t), f = t - i; out[n++] = at(i) * (1 - f) + at(i + 1) * f; t += r; }
      const keep = Math.floor(t) - half - 1 - base; if (keep > 0) { buf = buf.slice(keep); base += keep; }
      return out.subarray(0, n);
    },
  };
}

// 실수 FFT(크기 N, 2의 거듭제곱) → 힘(크기²) 스펙트럼 N/2+1칸
function pfFFT(N) {
  const lv = Math.round(Math.log2(N)), rev = new Uint32Array(N), cs = new Float64Array(N / 2), sn = new Float64Array(N / 2);
  for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < lv; b++) r |= ((i >> b) & 1) << (lv - 1 - b); rev[i] = r; }
  for (let i = 0; i < N / 2; i++) { cs[i] = Math.cos(2 * Math.PI * i / N); sn[i] = -Math.sin(2 * Math.PI * i / N); }
  const re = new Float64Array(N), im = new Float64Array(N);
  return (x, out) => {
    for (let i = 0; i < N; i++) { re[rev[i]] = x[i]; im[rev[i]] = 0; }
    for (let size = 2; size <= N; size <<= 1) {
      const hs = size >> 1, st = N / size;
      for (let i = 0; i < N; i += size) for (let j = 0, k = 0; j < hs; j++, k += st) {
        const a = i + j, b = a + hs, tr = re[b] * cs[k] - im[b] * sn[k], ti = re[b] * sn[k] + im[b] * cs[k];
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
      }
    }
    for (let i = 0; i <= N / 2; i++) out[i] = re[i] * re[i] + im[i] * im[i];
    return out;
  };
}

// 444번 pv: 음 높이(반음) 76칸의 세기(log10) — 파트보만 열었을 때 '내 악기 음이 둘레보다 솟았나'를 봄(pfPartEar)
// 창 하나(N 표본) → 칸 하나 { c: 크로마 12(길이 1), o: 어택 12(길이 1), e: 세기 dB, f: 어택 크기 }. 앞 칸을 기억(어택 = 오른 만큼)
// 439번 tunes(센트 목록, 첫 것은 0): 주면 q.tv = 조율이 그만큼 높다고 보고 음이름을 나눈 칸들 { c, o, f } — FFT는 한 번만(pfTuner가 고름)
function pfFrameFn(tunes) {
  const N = PF_N, fft = pfFFT(N), win = new Float64Array(N), P = new Float64Array(N / 2 + 1), x = new Float64Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
  const np = PF_PMAX - PF_PMIN + 1, S = new Float64Array(np);
  const binning = cents => {
    const binP = new Int16Array(N / 2 + 1).fill(-1), A0 = new Float64Array(np); let peak = 1e-12, first = true;
    for (let i = 1; i <= N / 2; i++) { const f = i * PF_FS / N, p = Math.round(69 + 12 * Math.log2(f / 440) - cents / 100); if (p >= PF_PMIN && p <= PF_PMAX) binP[i] = p - PF_PMIN; }
    return () => {
      S.fill(0); for (let i = 1; i <= N / 2; i++) if (binP[i] >= 0) S[binP[i]] += P[i];
      let mx = 0; for (let p = 0; p < np; p++) if (S[p] > mx) mx = S[p];
      peak = Math.max(mx, peak * 0.995);   // 최근 약 10초에서 가장 센 칸 — 어택을 셀 때 그보다 아주 작은 소리(잡음)는 무시
      const c = new Float32Array(12), o = new Float32Array(12); let f = 0;
      for (let p = 0; p < np; p++) {
        const pc = (p + PF_PMIN) % 12;
        c[pc] += Math.log(1 + 100 * S[p] / (mx + 1e-12));
        const a = Math.log(S[p] + 1e-4 * peak);
        if (!first) { const d = a - A0[p]; if (d > 0) { o[pc] += d; f += d; } }
        A0[p] = a;
      }
      first = false;
      // 크로마는 평균을 빼고 길이 1로: 고르게 퍼진 칸(심벌·잡음)은 0 벡터 = 어느 칸과도 '모름'(거리 1) — 예전처럼 아무 칸과 그럭저럭 맞아 그 자리에 붙어 버리지 않게
      let mc = 0, nc0 = 0; for (let k = 0; k < 12; k++) { mc += c[k] / 12; nc0 += c[k] * c[k]; }
      let nc = 0, no = 0; for (let k = 0; k < 12; k++) { c[k] -= mc; nc += c[k] * c[k]; no += o[k] * o[k]; }
      nc = Math.sqrt(nc); const flat = !(nc > 0.12 * Math.sqrt(nc0)); no = Math.sqrt(no) || 1;
      for (let k = 0; k < 12; k++) { c[k] = flat ? 0 : c[k] / nc; o[k] /= no; }
      if (!tunes) return { c, o, f };
      const pv = new Float32Array(np); for (let p = 0; p < np; p++) pv[p] = Math.log10(S[p] + 1e-12);
      return { c, o, f, pv };
    };
  };
  const bs = (tunes || [0]).map(binning);
  return (seg, off = 0) => {
    for (let i = 0; i < N; i++) x[i] = seg[off + i] * win[i];
    fft(x, P); let tot = 0; for (let i = 1; i <= N / 2; i++) tot += P[i];
    const v = bs.map(b => b()), q = { c: v[0].c, o: v[0].o, e: 10 * Math.log10(tot / N + 1e-12), f: v[0].f }; if (tunes) { q.tv = v; q.pv = v[0].pv; }
    return q;
  };
}

// 기준 소리(16kHz 전체) → 기준 특징 묶음 { n, c, o, fn(어택 0~1), sil(조용한 칸) }
export function pfRefFeatures(y16) {
  const fr = pfFrameFn(), list = [];
  for (let s = 0; s + PF_N <= y16.length; s += PF_HOP) list.push(fr(y16, s));
  return pfPack(list);
}
function pfPack(list) {
  const n = list.length, c = new Float32Array(n * 12), o = new Float32Array(n * 12), fn = new Float32Array(n), sil = new Uint8Array(n), e = new Float32Array(n);
  let emax = -200, fs = 0, nf = 0;
  for (const q of list) emax = Math.max(emax, q.e);
  list.forEach((q, j) => { c.set(q.c, j * 12); o.set(q.o, j * 12); e[j] = q.e; sil[j] = q.e < emax - 45 ? 1 : 0; if (!sil[j]) { fs += q.f; nf++; } });
  const fm = nf ? fs / nf : 1;
  list.forEach((q, j) => { fn[j] = Math.min(1, q.f / (fm * 2.5)); });
  const nx = new Int32Array(n); let nxt = n - 1; for (let j = n - 1; j >= 0; j--) { if (!sil[j]) nxt = j; nx[j] = nxt; }   // 조용한 칸 → 다음에 소리가 나는 칸(쉼 건너뛰기)
  return { n, c, o, fn, sil, e, emax, nx };
}

// 마이크 쪽: push(16kHz 덩어리) → 새 칸들(조용함 sil·어택 fn까지 붙임). 바닥 잡음은 가장 조용했던 세기에서 천천히 오름
export function pfLive(tunes) {
  const fr = pfFrameFn(tunes), N = PF_N; let ring = new Float32Array(N * 2), fill = 0, since = 0, floor = 0, fm = 0, nf = 0, top = -200, cnt = 0;
  return {
    get floor() { return floor; }, get top() { return top; },
    push(y) {
      const out = [];
      for (let i = 0; i < y.length; i++) {
        if (fill === ring.length) { ring.copyWithin(0, fill - N); fill = N; }
        ring[fill++] = y[i];
        if (fill >= N && ++since >= PF_HOP) {
          since = 0; const q = fr(ring, fill - N);
          if (!cnt++) floor = q.e; floor = Math.min(q.e, floor + 0.003); top = Math.max(q.e, top - 0.01);
          q.sil = q.e < -95 || (q.e < floor + 6 && top - q.e > 20);   // 조용함 = 바닥 잡음 + 6dB 아래이고 최근 센 소리보다 20dB 넘게 작음(여린 연주를 쉼으로 보지 않게)
          q.qz = q.sil ? 1 : Math.max(0, Math.min(1, (top - q.e - 12) / 18));   // 얼마나 잦아들었나(0 = 센 소리 ~ 1 = 30dB 넘게 작음) — 기준이 쉬는 곳과 견줄 때
          if (!q.sil) { fm = nf < 200 ? (fm * nf + q.f) / (nf + 1) : fm * 0.995 + q.f * 0.005; nf++; }
          q.fn = Math.min(1, q.f / ((fm || q.f || 1) * 2.5));
          if (q.tv) for (const v of q.tv) { v.e = q.e; v.sil = q.sil; v.qz = q.qz; v.fn = v === q.tv[0] ? q.fn : Math.min(1, v.f / ((fm || v.f || 1) * 2.5)); }
          out.push(q);
        }
      }
      return out;
    },
  };
}

// 칸 사이 거리: 0(같음) ~ 약 1.5
export const PF_BETA = 0.5;
// 439번 R.alt: '내 악기가 크게 들리는 기준 소리'의 특징(보면대 태블릿에는 제 악기가 합주보다 크게 들림) — 있으면 두 기준 가운데 가까운 쪽
// 444번 R.df: 파트보만 열고 합주를 들을 때의 거리(pfPartRef) — 총보에는 없음
export function pfDist(R, j, q) { if (R.df) return R.df(j, q); const a = pfDist1(R, j, q), T = R.alt; if (!T || j >= T.n) return a; const b = pfDist1(T, j, q); return b < a ? b : a; }
function pfDist1(R, j, q) {
  const rs = R.sil[j], ls = q.sil;
  if (rs && ls) return 0;
  if (rs) return 1.1 * (1 - (q.qz || 0));   // 기준은 쉼: 연주 쪽 소리가 잦아들수록(잔향·방 소리) 가깝게
  if (ls) return 1.1;
  let dc = 0, dz = 0; const b = j * 12;
  for (let k = 0; k < 12; k++) { dc += R.c[b + k] * q.c[k]; dz += R.o[b + k] * q.o[k]; }
  const w = Math.max(R.fn[j], q.fn);
  return (1 - dc) + PF_BETA * w * (1 - dz);
}

// 짧은 연주 조각(칸 목록 W)을 기준 전체와 견줘(부분 DTW, 아무 데서나 시작) 가장 잘 맞는 끝 칸과 칸당 값
//   434번 jmin: 이 칸보다 앞에서 끝나는 것은 고르지 않음(마커보다 멀리 뒤)
//   423번 near·HP·HS: 같은 소리가 여러 곳(도돌이 앞·뒤 차례)이면 near(마커 자리) 가까운 곳을 고름 — near에서 HS칸(20초) 멀어질수록 칸당 값에 HP(0.03)까지 더해 견줌(돌려주는 c는 더하지 않은 값)
//   439번 jmax: 이 칸보다 앞(마커보다 60초 넘게 앞)도 고르지 않음. 볼 칸만 셈(길 하나는 뒤로 창 길이의 2배까지) — 곡 전체를 세던 때보다 5배쯤 빠름
export function pfSearch(R, W, L0 = 0.12, L2 = 0.12, near = -1, HP = 0, HS = 400, jmin = 0, jmax = Infinity) {
  const m = W.length, a0 = Math.max(0, Math.min(R.n - 3, (jmin | 0) - 2 * m - 2)), n = Math.min(R.n, Math.max(a0 + 3, Math.floor(Math.min(R.n, jmax + 1)))) - a0; let A = new Float32Array(n), B = new Float32Array(n);
  for (let j = 0; j < n; j++) A[j] = pfDist(R, a0 + j, W[0]);
  for (let i = 1; i < m; i++) {
    const q = W[i];
    B[0] = A[0] + L0 + pfDist(R, a0, q); B[1] = Math.min(A[1] + L0, A[0]) + pfDist(R, a0 + 1, q);
    for (let j = 2; j < n; j++) { let v = A[j - 1]; const a = A[j] + L0, c = A[j - 2] + L2; if (a < v) v = a; if (c < v) v = c; B[j] = v + pfDist(R, a0 + j, q); }
    const T = A; A = B; B = T;
  }
  const hp = near >= 0 ? HP : 0; let bj = -1, bv = Infinity, bs = Infinity;
  for (let j = Math.max(0, (jmin | 0) - a0); j < n; j++) {
    if (R.sil[a0 + j]) continue;   // 439번: 소리가 나는데 악보가 쉬는 곳(곡 끝의 조용함)은 고르지 않음 — 큰 북소리 뒤 여린 합주를 곡 끝으로 잘못 알던 것
    const sc = A[j] / m + (hp > 0 ? hp * Math.min(1, Math.abs(a0 + j - near) / HS) : 0); if (sc < bs) { bs = sc; bv = A[j]; bj = j; }
  }
  return bj < 0 ? null : { j: a0 + bj, c: bv / m };
}

// 439번 조율 맞추기: 국악기 조율은 연주마다 A440에서 조금씩(대개 높게) 다름. A=449쯤(35센트)을 넘으면 음이 옆 음이름으로 새어 자리를 못 잡음
//   pick(q) → 지금 고른 조율로 본 칸, learn(q, j) → 따라가기가 있는 자리 j에서 조율마다 악보와의 거리를 천천히(ea) 견줘, hy만큼 더 잘 맞는 조율이 있으면 1초마다 바꿈
export const PF_TUNES = [0, -40, -20, 20, 40, 60];
export function pfTuner(R, opt = {}) {
  const EA = opt.ea ?? 0.001, N0 = opt.n0 ?? 100, HY = opt.hy ?? 0.02, H0 = opt.h0 ?? 0.15; let ts = 0, nn = 0, em = [];
  return {
    get i() { return ts; }, get cents() { return PF_TUNES[ts]; }, get em() { return em; },
    pick(q) { return q.tv && ts ? q.tv[ts] : q; },
    learn(q, j) {
      if (!q.tv || q.sil || R.sil[j] || R.weak && R.weak[j]) return; if (!nn) em = q.tv.map(() => 0); nn++; const a = Math.max(EA, 1 / nn);
      for (let k = 0; k < em.length; k++) em[k] += (pfDist(R, j, q.tv[k]) - em[k]) * a;
      if (nn < N0 || nn % 20) return; let b = ts; for (let k = 0; k < em.length; k++) if (em[k] < em[b] - (b === ts ? ts ? HY : H0 : 0)) b = k; ts = b;
    },
  };
}

// ---------- 444번: 파트보만 열었을 때(사용자 12-30 '파트원에게는 보통 파트보만 배부', '해금을 골랐으면 해금 소리를 듣고 넘기면 될 것 같아', '혼자 할 수도, 여럿이 할 수도, 끊으면서 할 수도') ----------
// 기준 소리에 내 악기만 있어 합주 소리와 그대로 견주면 내가 쉬는 곳마다 어긋남(다른 악기 소리가 나는데 악보는 조용) →
//   · 내 음이 없는 칸은 '모름'(거리 D0 — 맞지도 틀리지도 않음): 그동안은 잰 빠르기대로 지나감
//   · 내 음이 있는 칸은 함께 봄: ① 크로마·어택 ② 악보의 그 음 높이가 합주 속에서 둘레보다 솟았나(s) · 방금 새로 났나(u) — 내 음들(RG) 평균보다 얼마나 더한지
//   · 소리를 덜 믿고(lam 0.5) 빠르기를 더 뻣뻣하게(kp 6)
//   혼자 연습은 스스로 알아챔: 조용한 0.4초(숨·쉼)가 있으면 — 합주에는 거의 없음 — 30초 동안 예전 듣기(악보의 쉼 = 조용함)로. 조용함이 또 있으면 이어 감
//   여린 합주에서 악보의 쉼을 '조용함'으로 보면 쉼을 건너뛰어 크게 틀리므로, 합주로 들을 때는 R.sil을 모두 0으로 둠(진짜 값은 R.sil0)
// notes = [시작 초, 길이 초, [MIDI…]] (기준 소리 시각), hits = [시작 초](함께 적힌 타악) → R에 붙임. 음도 타점도 없으면 false(예전대로)
// 445번(사용자 카드 12-30 '다섯 가지 모두 넣기'): 거리를 손으로 정한 값 대신 실제 녹음 12개로 맞춘 값(W)으로 — 칸마다 '그 자리가 맞는 정도' f를 더해 D0 − g·f.
//   W는 네 곡 가운데 한 곡씩 빼고 맞춘 네 값의 평균(곡마다 거의 같음). 뺀 곡에서 잰 결과: 끝까지 이어서 월광 진주 14 → 47%, 미락흘 강원 78 → 90, 달빛항해 국악고 68 → 74, 끊어서 하는 짧은 조각은 그대로(test/pffollow/README 445절)
//   s = 악보의 그 음과 배음(HS 반음 위: 옥타브·12도·두 옥타브·17도)이 솟은 만큼, max = 내 음이 지금 가장 솟은 내 악기 음과 얼마나 가까운지, u = 방금 새로 난 만큼
//   타악 파트(음 높이 없음)는 치는 자리만(PC): 악보의 타점 모양과 들리는 어택이 함께 오르내리는지 — 녹음 10개 82 → 90%
export const PF_PART = { d0: 0.6, g: 0.35, gp: 0.6, lam: 0.5, kp: 6, quiet: 8, solo: 600 };
const PF_PW = { busy: -0.4, dc: 1.375, on: -0.76, s: [0.26, 0.79, 0.57, 0.515, 0.38], max: 0.6, u: 0.7, sil: -2.19 }, PF_HS = [0, 12, 19, 24, 28];
export function pfPartRef(R, notes, hits, opt = {}) {
  const O = { ...PF_PART, ...opt }, n = R.n, NP = PF_PMAX - PF_PMIN + 1, H = PF_N / 2 / PF_FS, D0 = O.d0;
  const act = Array.from({ length: n }, () => null), on = Array.from({ length: n }, () => null), busy = new Uint8Array(n), rg = new Set();
  for (const [t, d, ms] of notes) {
    const a = Math.round((t - H) / PF_DT), b = Math.max(a + 2, Math.round((t + Math.min(d, 9) - H) / PF_DT) - 1), P = ms.map(m => m - PF_PMIN).filter(p => p >= 0 && p < NP - 12); for (const p of P) rg.add(p);
    for (let j = Math.max(0, a); j <= Math.min(n - 1, b); j++) { busy[j] = 1; if (!P.length) continue; (act[j] = act[j] || []).push(...P); if (j <= a + 2) (on[j] = on[j] || []).push(...P); }
  }
  for (const t of hits || []) { const a = Math.round((t - H) / PF_DT); for (let j = Math.max(0, a - 1); j <= Math.min(n - 1, a + 6); j++) busy[j] = 1; }
  const RG = [...rg], S0 = R.sil, Z = new Uint8Array(n); let df;
  if (RG.length) {
    const W = PF_PW, at = (a, p) => p < NP ? a[p] : 0, mx = (q, p) => 0.6 * q.s[p] + 0.4 * q.s[p + 12];
    df = (j, q) => {
      if (!busy[j]) return D0;
      if (q.sil) return S0[j] ? D0 : Math.min(1.2, D0 - O.g * W.sil);
      let f = W.busy; if (!S0[j]) { let dc = 0, dz = 0; const b = j * 12; for (let k = 0; k < 12; k++) { dc += R.c[b + k] * q.c[k]; dz += R.o[b + k] * q.o[k]; } f += W.dc * dc + W.on * Math.max(R.fn[j], q.fn) * (1 - dz); }
      const A = act[j]; if (A && q.s) {
        if (!q._bg) { const m = PF_HS.map(h => { let s = 0; for (const p of RG) s += at(q.s, p + h); return s / RG.length; }); let M = -9, U = 0; for (const p of RG) { M = Math.max(M, mx(q, p)); U += q.u[p]; } q._bg = { m, M, U: U / RG.length }; }
        const B = q._bg; for (let i = 0; i < 5; i++) { let s = 0; for (const p of A) s += at(q.s, p + PF_HS[i]); f += W.s[i] * (s / A.length - B.m[i]); }
        let x = -9; for (const p of A) x = Math.max(x, mx(q, p)); f += W.max * (x - B.M);
        const N = on[j]; if (N) { let u = 0; for (const p of N) u += q.u[p]; f += W.u * (u / N.length - B.U); }
      }
      return Math.max(-0.6, Math.min(1.2, D0 - O.g * f));
    };
  } else {
    if (!hits || !hits.length) return false;
    const h = new Float32Array(n), m = new Float32Array(n); busy.fill(0);
    for (const t of hits) { const a = Math.round((t - H) / PF_DT); for (let j = Math.max(0, a - 10); j <= Math.min(n - 1, a + 10); j++) busy[j] = 1; for (const [d, v] of [[-1, 0.4], [0, 1], [1, 0.7]]) if (a + d >= 0 && a + d < n) h[a + d] = Math.max(h[a + d], v); }
    for (let j = 0; j < n; j++) { let s = 0, c = 0; for (let k = Math.max(0, j - 20); k <= Math.min(n - 1, j + 20); k++) { s += h[k]; c++; } m[j] = s / c; }
    df = (j, q) => !busy[j] ? D0 : q.sil ? (h[j] > 0.5 ? 1 : D0) : Math.max(-0.4, Math.min(1.2, D0 - O.gp * 4 * (h[j] - m[j]) * (q.fn - (q._m ?? 0.2))));
  }
  R.part = { df, Z, busy, O, perc: !RG.length }; R.sil0 = S0; pfPartMode(R, false); return true;
}
function pfPartMode(R, solo) { const P = R.part; P.solo = solo; R.sil = solo ? R.sil0 : P.Z; R.df = solo ? null : P.df; R.lam = solo ? 0 : P.O.lam; R.kp = solo ? 0 : P.O.kp; }
// 마이크 칸마다 push(q)(조율을 고르기 전 칸): 음 높이마다 둘레(±5반음)보다 솟은 만큼 s·앞 두 칸보다 오른 만큼 u를 붙이고, 혼자인지 합주인지 바꿈. start() = 출발할 때(그 앞의 조용함은 세지 않음)
export function pfPartEar(R) {
  const NP = PF_PMAX - PF_PMIN + 1, O = R.part.O, cs = new Float64Array(NP + 1), h1 = [], h2 = []; let quiet = 0, left = 0, fm = 0.2;
  const feel = (t, k) => {
    const v = t.pv, s = new Float32Array(NP), u = new Float32Array(NP), A = h1[k], B = h2[k]; for (let p = 0; p < NP; p++) cs[p + 1] = cs[p] + v[p];
    for (let p = 0; p < NP; p++) {
      const a = p > 5 ? p - 5 : 0, b = p + 6 < NP ? p + 6 : NP; s[p] = Math.max(-0.3, Math.min(1, (v[p] - (cs[b] - cs[a]) / (b - a)) / 1.2));
      if (B) u[p] = Math.max(0, Math.min(1, (v[p] - Math.max(A[p], B[p])) / 0.6));
    }
    t.s = s; t.u = u; h2[k] = A; h1[k] = v;
  };
  return {
    get solo() { return left > 0; },
    start() { quiet = 0; left = 0; pfPartMode(R, false); },
    push(q) {
      fm += 0.02 * (q.fn - fm); q._m = fm; if (q.tv) for (const t of q.tv) t._m = fm;   // 445번: 어택의 평소 크기(약 2.5초) — 타악 파트가 '지금 쳤나'를 봄
      if (R.part.perc) { /* 음 높이는 안 봄 */ } else if (q.tv) { q.tv.forEach(feel); q.s = q.tv[0].s; q.u = q.tv[0].u; } else if (q.pv) feel(q, 0);
      quiet = q.sil ? quiet + 1 : 0; const was = left > 0; if (quiet >= O.quiet) left = O.solo; else if (left > 0) left--;
      if (was !== left > 0) pfPartMode(R, left > 0);
    },
  };
}

// 445번: 기다리는 동안의 소리(조율·옆 사람·객석)에 먼저 출발했을 때 진짜 시작을 다시 잡기 — 파트보는 합주가 시작됐는지 음 높이로 확인할 수 없어 고른 소리면 출발하므로(pfOnset), 먼저 출발하면 뒤가 거의 맞지 않았음(달빛항해 국악고 처음 100초 2%)
//   출발한 뒤 span초 안에, 방금 0.8초의 가운데 세기가 그 앞(출발 ~ 0.85초 전)의 큰 쪽 90%보다 db 넘게 크면 그때가 진짜 시작 → push가 다시 넣을 칸들(커진 때부터)을 돌려줌(한 번만)
//   먼저 출발하게 한 소리는 진짜 합주보다 대개 14~36dB 작음. 녹음 8개 중 7개 바로잡힘, 바른 출발을 되돌린 것 846번 중 3번
//   그동안 내 음이 악보와 잘 맞고 있었으면(fit — 내 음이 있는 칸의 D0 − 거리 평균) 바르게 출발한 것이라 되돌리지 않음(여리게 시작해 커지는 곡·혼자 연습)
export function pfLateStart(R, opt = {}) {
  const DB = opt.db ?? 10, SPAN = opt.span ?? 600, FIT = opt.fit ?? 0.06, FN = opt.fitN ?? 8, W = 16, D0 = R.part.O.d0, es = [], last = []; let on = false, f = 0, fn = 0;
  const add = q => { es.push(q.e); last.push(q); if (last.length > W - 3) last.shift(); };
  return {
    get on() { return on; }, get fit() { return fn >= FN ? f / fn : null; },
    start(frames) { on = true; f = fn = 0; es.length = last.length = 0; for (const q of frames || []) add(q); },
    stop() { on = false; },
    // q = 마이크 칸(조율을 고른 것), j = 따라가기 자리
    push(q, j) {
      if (!on) return null; add(q); const n = es.length; if (n > SPAN) { on = false; return null; }
      if (j >= 0 && j < R.n && R.part.busy[j] && !q.sil) { f += D0 - R.part.df(j, q); fn++; }
      if (n <= 30) return null; const a = es.slice(-W).sort((x, y) => x - y)[W >> 1], b = es.slice(0, -W - 1).sort((x, y) => x - y), hi = b[Math.floor(b.length * 0.9)];
      if (!(a > hi + DB)) return null; on = false; if (fn >= FN && f / fn > FIT) return null; return last.slice();
    },
  };
}
// 445번: 혼자 연습하며 긴 쉼을 건너뛰면 — 따라가기는 들어온 마디를 바로 찾는데(쉼 구간 끝으로 건너뜀) 마커(pfSteady)는 소리로 건너뛰지 않아 25초쯤 걸려 따라가고 쪽도 늦게 넘어갔음
//   혼자 연습 중이고, 마커와 소리 자리 사이가 거의 쉬는 칸뿐이며(쉬는 마디엔 마커가 없으니 튀어 보이지 않음), 소리와 잘 맞은 채 0.5초 이어지면 true → 마커도 그 자리로. 쪽을 넘겨야 했던 112번 중 놓침 9 → 0
export function pfRestHop(R) {
  let n = 0;
  return (d, j, cost, sil) => {
    if (!R.part || !R.part.solo || sil || j - d <= 30) { n = 0; return false; }
    let u = 0; for (let x = Math.ceil(d) + 10; x < j - 20; x++) if (R.part.busy[x]) u++;
    n = u <= 10 + (j - d) * 0.02 && cost < 0.5 ? n + 1 : 0; if (n < 10) return false; n = 0; return true;
  };
}

// 따라가기(438번에서 새로 만듦 — 그 전은 온라인 DTW, git 이력 df79475). start(j0) → step(마이크 칸 q, 마커 자리 h) → 지금 기준 칸 번호
//   '기준 칸 자리 × 빠르기' 칸마다 확률을 들고 다님(앞 칸의 확률을 그 빠르기만큼 밀고, 지금 소리와의 거리 pfDist로 다시 매김).
//   예전 DTW는 자리만 알아서, 비슷한 소리가 이어지는 곳(장단 되풀이·같은 화음)에서 한 자리에 머물거나 앞뒤 차례에 잘못 붙었음 —
//   사람은 갑자기 멈추거나 두 배로 빨라지지 않으므로 빠르기까지 이어 보면 그런 곳을 지나갈 수 있음(공연 녹음 12개 × 8조건 평균 95.5 → 98%)
//   빠르기 칸 MUL = 바탕 빠르기의 0.4~1.8배 + 멈춤 칸. 빠르기는 옆 칸으로만 조금씩(tc) 바뀌고, 최근에 잰 빠르기(ctr — 믿을 만할 때만 천천히 배움, 바탕의 ±clim 안) 쪽으로 돌아오려 함(kp)
//   멈춤 칸은 늘임표 다음 마디(R.free)에서만(pzf) 들어감 — 아무 데서나 멈출 수 있게 하면 잘 맞는 칸에 눌러앉음. 머무는 동안 칸마다 pp만큼 손해
//   inj: 마커 자리 둘레에 늘 조금씩 확률을 넣음 — 길을 잃어도 '빠르기대로 간 자리'를 버리지 않게
//   연주가 쉬는 동안: 기준이 소리 나는 곳이면 멈춰 기다림. 쉬다가 다시 소리가 나면 기준의 쉼 구간 끝(들어가는 마디)으로 건너뛸 수 있음
//   cost: 지금 자리의 거리 평균(약 1초) — 마커(pfSteady)와 화면의 '자신 있음' 판단. rate: 지금 빠르기, tempo: 천천히 배운 빠르기(다른 마디를 짚어 옮길 때 이어 쓰려고)
//   다시 찾기(1초마다 — 되돌아가 다시 연주·건너뜀·놓침): 방금 3초를 기준 전체와 견줘(pfSearch) 지금보다 훨씬 잘 맞는 곳이 이어 나오면 그리로
//     · 끊김 없이 이어 연주하는 동안 20초(far) 넘게 떨어진 곳, 마커보다 fwdFar칸(2초) 넘게 앞은 까다롭게(0.15 더 잘 맞고 네 번 이어서, 건너뛴 뒤 3초는 '자신 없음')
//     · 지금 자리가 타악만·쉼(R.weak·R.sil)이면 멀리 건너뛰지 않음 · 마커보다 backMax칸(20초) 넘게 뒤로는 가지 않음(되돌아가 다시 할 때는 마디를 짚음)
//     · 2.5초 넘게 조용했던 뒤 10초는 두 번이면 건너뜀(지휘자가 멈췄다가 다른 마디부터) · 지금 잘 맞고 있으면(lost 0.5 아래) 건너뛰지 않음
export function pfTracker(R, opt = {}) {
  const n = R.n, BASE = opt.rate || 1, LAM = opt.lam ?? 0.8, TC = opt.tc ?? 0.025, KP = opt.kp ?? 3, CL = opt.cl ?? 0.02, CLIM = opt.clim ?? 0.35, SG = opt.sg ?? 0.12, INJ = opt.inj ?? 0.005;
  const PZF = opt.pzf ?? 0.01, PZO = opt.pzo ?? 0.05, PG = Math.exp(-LAM * (opt.pp ?? 0.3)), WB = opt.back ?? 60, WF = opt.fwd ?? 600, LS = opt.restJump ?? 0.3;
  const MUL = opt.mul || [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.22, 1.37, 1.55, 1.8], V = MUL.length, NV = V + 1, sp = MUL.map(m => m * BASE), lg = MUL.map(m => Math.log(m));
  const FAR = opt.far ?? 400, FREE = opt.free ?? 200, NEED = opt.need ?? 4, MARGIN = opt.margin ?? 0.15, HOLD = opt.hold ?? 60, HP = opt.hintP ?? 0.06, HS = opt.hintS ?? 400, FWF = opt.fwdFar ?? 40, BMX = opt.backMax ?? 400, FMX = opt.fwdMax ?? 1200, FCM = opt.fcMax ?? 0.57, FCB = opt.fcBack ?? 0.65, LOST = opt.lost ?? 0.5, AG = opt.agree ?? 80, MA = opt.marginA ?? 0.3, NA = opt.needA ?? 5, AD = opt.agreeD ?? 200, CALM = opt.calm ?? 300, CJ = opt.calmJ ?? 60, FBK = opt.fbk ?? 0.5, MBK = opt.mbk ?? 0.2, NBK = opt.nbk ?? 4, L0 = opt.stay ?? 0.3, L2 = opt.skip ?? 0.2, RW = 60, WK = R.weak || null;
  const grid = () => Array.from({ length: NV }, () => new Float64Array(n + 4)), clampR = r => Math.max(-CLIM, Math.min(CLIM, Math.log(r / BASE)));
  let A = grid(), B = grid(), lo = 0, hi = -1, best = 0, cost = 0.5, steps = 0, rate = opt.tempo || BASE, ctr = rate, sprd = 0;
  let calm = 9999, silN = 0, qzN = 0, wake = 0, quiet = 0, free = 0, hold = 0, rel = 0, relCand = -1, relN = 0, jumpN = 0;
  const ring = [], own = [], ownJ = [], M = new Float64Array(n + 4), up = new Float64Array(V), dn = new Float64Array(V), pv = new Float64Array(V);
  const around = c => { let s = 0; for (let v = 0; v < V; v++) s += pv[v] = Math.exp(-0.5 * ((lg[v] - c) / SG) ** 2); for (let v = 0; v < V; v++) pv[v] /= s; return pv; };   // 빠르기 c(로그) 둘레의 확률
  const near = j => { const e = Math.min(n - 1, j + 8); for (let x = j; x <= e; x++) if (R.sil[x]) return true; return false; };   // 0.4초 안에 기준이 쉬는가(소리 끝 울림만 지나가게 — 길게 보면 다음 숨 쉬는 쉼표까지 앞질러 감)
  const self = {
    get pos() { return best; }, get cost() { return cost; }, get steps() { return steps; }, get rate() { return rate; }, get tempo() { return BASE * Math.exp(clampR(ctr)); }, get jumps() { return jumpN; }, get spread() { return sprd; },
    // j0 둘레(앞으로 spread칸, 뒤로 bk칸)에서 시작할 수 있게(첫 음을 조금 일찍·늦게 내도)
    start(j0, spread = 30, bk = 4) {
      for (const G of [A, B]) for (const x of G) x.fill(0);
      j0 = Math.max(0, Math.min(n - 1, j0 | 0)); lo = Math.max(0, j0 - bk); hi = Math.min(n - 1, j0 + spread); const w = around(clampR(rate));
      for (let j = lo; j <= hi; j++) { const p = Math.exp(-Math.abs(j - j0) * 0.05); for (let v = 0; v < V; v++) A[v][j] = p * w[v]; }
      best = j0; cost = 0.5; steps = 0; silN = 99; qzN = 0; wake = 0; ring.length = own.length = ownJ.length = 0; rel = 0; relCand = -1; relN = 0; quiet = 0; sprd = 0;
    },
    step(q, h) {
      const hint = h == null || opt.hint === false ? -1 : h; if (hi < lo) self.start(0);
      if (q.sil) { if (++quiet >= 50) free = FREE; } else { quiet = 0; if (free > 0) free--; }   // 2.5초 넘게 조용했으면 그 뒤 10초는 멀리도 쉽게 다시 찾음
      if (q.sil) { silN++; if (!R.sil[best] && !near(best)) return best; }   // 악보에 없는 멈춤: 기다림
      else { if (silN >= 8 || qzN >= 8 && (q.qz || 0) < 0.3) wake = 12; silN = 0; }
      qzN = (q.qz || 0) > 0.5 ? qzN + 1 : (q.qz || 0) < 0.3 ? 0 : qzN;
      const nlo = Math.max(0, best - WB); let nhi = Math.min(n - 1, best + WF, hi + 4);
      if (wake > 0) {   // 쉬다 다시 소리가 나면 기준의 쉼 구간 끝으로 건너뛸 수 있게
        wake--; const g = Math.exp(-LS * (R.lam || LAM)) * 0.3, h0 = hi;
        for (let x = lo; x <= h0; x++) if (R.sil[x]) { const J = R.nx[x]; if (J === x) continue; if (J > hi) { for (let v = 0; v < NV; v++) A[v].fill(0, hi + 1, J + 1); hi = J; }   // 439번: 넓힌 칸에 남은 예전 값을 지움
          for (let v = 0; v < V; v++) { const p = A[v][x]; if (p > 0) { A[v][J] += p * g; A[v][x] = p * (1 - g); } } if (J + 4 > nhi) nhi = Math.min(n - 1, J + 4); }
      }
      const f0 = Math.max(0, Math.min(lo, nlo) - 2), f1 = Math.min(n, Math.max(hi, nhi) + 5); for (let v = 0; v < NV; v++) B[v].fill(0, f0, f1);
      const cr = clampR(ctr), X = B[V], Y = A[V];
      for (let v = 0; v < V; v++) { const k = Math.max(-0.95, Math.min(0.95, (lg[v] - cr) * (R.kp || KP))); up[v] = v < V - 1 ? TC * 0.5 * (1 - k) : 0; dn[v] = v > 0 ? TC * 0.5 * (1 + k) : 0; }
      const w0 = around(cr);
      for (let j = lo; j <= hi; j++) if (Y[j] > 0) X[j] += Y[j] * (1 - PZO);
      for (let v = 0; v < V; v++) {
        const a = Math.floor(sp[v]), f = sp[v] - a, T = B[v], S0 = A[v], Sm = v > 0 ? A[v - 1] : null, Sp = v < V - 1 ? A[v + 1] : null;
        for (let j = lo; j <= hi; j++) {
          const pz = R.free && R.free[j] ? PZF : 0; if (pz > 0 && S0[j] > 0) X[j] += S0[j] * pz;
          const p = S0[j] * (1 - pz - up[v] - dn[v]) + (Sm ? Sm[j] * up[v - 1] : 0) + (Sp ? Sp[j] * dn[v + 1] : 0) + Y[j] * PZO * w0[v];
          if (p <= 0) continue; const t = j + a; if (t < n) T[t] += p * (1 - f); if (t + 1 < n) T[t + 1] += p * f;
        }
      }
      if (INJ > 0 && hint > lo + 12 && hint < hi - 12 && !q.sil) { const hc = Math.round(hint); for (let d = -10; d <= 10; d++) for (let v = 0; v < V; v++) B[v][hc + d] += INJ / 21 * w0[v]; }
      const lam = R.lam || LAM;   // 444번: 파트보만 열고 합주를 들을 때는 소리를 덜 믿음
      let tot = 0; M.fill(0, Math.max(0, nlo - 6), Math.min(n, nhi + 8));
      for (let j = nlo; j <= nhi; j++) { const g = Math.exp(-lam * Math.min(1.2, pfDist(R, j, q))); let m = 0; for (let v = 0; v < NV; v++) m += B[v][j] *= v === V ? g * PG : g; M[j] = m; tot += m; }
      for (let v = 0; v < NV; v++) { B[v].fill(0, f0, nlo); B[v].fill(0, nhi + 1, Math.max(nhi + 1, f1)); }
      if (!(tot > 1e-280)) { self.start(best, 30); return best; }
      // 지금 자리 = 0.6초 폭에 확률이 가장 많이 모인 곳의 평균. sprd = 그 밖에 있는 확률(0 = 한 곳에 모임)
      let bs = 0, bj = best, w = 0; for (let j = nlo; j <= Math.min(nhi, nlo + 6); j++) w += M[j];
      for (let j = nlo; j <= nhi; j++) { if (w > bs) { bs = w; bj = j; } w += (j + 7 <= nhi ? M[j + 7] : 0) - (j - 6 >= nlo ? M[j - 6] : 0); }
      let c = 0, cm = 0, rv = 0; for (let j = Math.max(nlo, bj - 6); j <= Math.min(nhi, bj + 6); j++) { c += j * M[j]; cm += M[j]; for (let v = 0; v < V; v++) rv += sp[v] * B[v][j]; }
      if (cm > 0) { bj = Math.round(c / cm); rate = rate * 0.95 + 0.05 * (rv / cm); } sprd = 1 - cm / tot;
      const k = 1 / tot; for (let v = 0; v < NV; v++) { const T = B[v]; for (let j = nlo; j <= nhi; j++) { T[j] *= k; if (T[j] < 1e-14) T[j] = 0; } }
      const T = A; A = B; B = T; lo = nlo; hi = nhi;
      const dd = Math.min(pfDist(R, bj, q), bj > 0 ? pfDist(R, bj - 1, q) : 9, bj < n - 1 ? pfDist(R, bj + 1, q) : 9); cost = cost * 0.95 + dd * 0.05; if (Math.abs(bj - best) > CJ) calm = 0; else calm++; best = bj; steps++;
      if (cost < 0.55 && sprd < 0.5) ctr += CL * (rate - ctr);
      if (hold > 0) { hold--; if (cost < 0.51) cost = 0.51; }   // 멀리 건너뛴 직후 3초: '자신 없음'으로 보여 쪽을 바로 넘기지 않음
      // 다시 찾기
      if (!q.sil) { ring.push(q); own.push(dd); ownJ.push(bj); if (ring.length > RW) { ring.shift(); own.shift(); ownJ.shift(); } }
      if (opt.reloc === false || ++rel < 20 || ring.length < RW) return best;
      rel = 0; const ownC = own.reduce((a, x) => a + x, 0) / RW; if (ownC <= LOST) { relCand = -1; relN = 0; return best; }
      const f = pfSearch(R, ring, L0, L2, hint, HP, HS, hint >= 0 && BMX > 0 ? hint - BMX : 0, hint >= 0 && FMX > 0 && free <= 0 ? hint + FMX : Infinity); if (!f) return best;
      const far = Math.abs(f.j - bj) > FAR && free <= 0 && !(hint >= 0 && Math.abs(f.j - hint) <= FAR), off = hint >= 0 && Math.abs(f.j - hint) > FAR;
      let weak = 0; if (far) { for (const x of ownJ) if (R.sil[x] || WK && WK[x]) weak++; weak /= ownJ.length; }
      const strict = far && (ownC <= 0.62 || off) || FWF > 0 && hint >= 0 && f.j > hint + FWF && f.j > bj;
      // 440번: 15초 넘게 끊김 없이 가던 중(마커와도 맞음) 10초 안쪽 앞마디로 되돌아가는 것은 까다롭게 — 비슷한 2~4마디가 되풀이되는 곳(달빛항해 13마디~)에서 흐린 연습실 녹음이 앞마디로 되돌아가 2마디씩 늦던 것
      //   그 사이에 늘임표 다음 마디(R.free)가 있으면 그대로 — 늘임표를 길게 늘여 앞서간 것이면 되돌아가야 함
      let bk = f.j < bj && free <= 0 && calm >= CALM && hint >= 0 && Math.abs(bj - hint) <= AG && bj - f.j <= AD; if (bk && R.free) for (let x = Math.max(0, f.j - 40); x <= bj; x++) if (R.free[x]) { bk = false; break; }
      const same = AG > 0 && hint >= 0 && Math.abs(bj - hint) <= AG && Math.abs(f.j - bj) > AD;
      // 447번(사용자 12-30 '장구는 왜 떨어졌을까'): 파트보로 합주를 들을 때 방금 3초가 거의 내 쉼이면 다시 찾지 않음 — 쉬는 동안 다른 악기(모둠북 등)의 비슷한 장단을 내 것으로 알고, 들어가기 직전에 3~7마디 앞으로 건너뛰던 것
      let rest = 0; if (R.part && !R.part.solo) { for (const x of ownJ) if (!R.part.busy[x]) rest++; rest /= ownJ.length; }
      if (rest <= 0.5 && !(far && weak > 0.5) && f.c < (f.j > bj ? FCM : bk ? FBK : FCB) && f.c < ownC - (same ? MA : bk ? MBK : strict ? MARGIN : 0.1) && Math.abs(f.j - bj) > 40) {
        relN = relCand >= 0 && Math.abs(f.j - relCand) < 30 ? relN + 1 : 1; relCand = f.j;
        if (relN >= (same ? NA : bk ? NBK : strict ? NEED : 2)) { self.start(f.j, 6); calm = 0; jumpN++; if (strict) { hold = HOLD; cost = 0.51; } }
      } else { relCand = -1; relN = 0; }
      return best;
    },
  };
  return self;
}

// 417번 템포대로 + 소리로 보정(사용자 12-28 실제 써 본 뒤: '마디가 진행되면 뒷마디로 갈 일이 없는데 오인식으로 앞뒤로 왔다갔다',
//   '기본은 템포대로 진행하고 소리를 듣고 보정', '연주자가 임의로 짚는 경우를 빼고는 소리를 듣고 진행 마커가 앞뒤로 왔다갔다하면 안 돼')
//   보여 줄 칸 d는 소리로 절대 뒤로 가지 않고 건너뛰지도 않음 — 소리로 하는 일은 빠르기 맞추기와 기다리기뿐. 다른 자리로 옮기는 것은 연주자가 마디를 짚을 때(start)만
//   ① d는 빠르기(rate — 따라가기가 잰 실제 빠르기, 처음은 악보 빠르기 × 연습 빠르기)대로 나아감
//   ② 따라가기(pfTracker j)가 자신 있고(cost < 0.5) 가까우면(lim칸 = 3초 안) 그 차이를 pull칸(2초)에 걸쳐 줄임:
//      늦으면 조금 빨리(최대 빠르기의 2배), 앞서면 늦추거나 멈춤(뒤로는 안 감)
//   ③ 따라가기가 3초 넘게 앞서 있고(far칸 = 15초 안) 0.5초 넘게 웬만큼 자신 있으면(cost < 0.62) 빠르기의 fast배까지 빨리 따라잡음(건너뛰지 않고 미끄러지듯)
//   ④ 따라가기가 3초 넘게 뒤에 있고 자신 있으면 기다림(wait칸 = 10초까지) — 그 뒤엔 다시 빠르기대로
//   ⑤ 연주가 조용한데 악보는 소리 나는 곳이면 기다림(멈춤·늘임표), 악보도 쉬는 곳이면 빠르기대로 셈
//   ⑥ 422번(달빛항해 유튜브 공연 — 처음 1분에 자리를 잘못 잡아 15초 넘게 늦은 뒤 끝까지 못 따라잡음): 따라가기가 15초(far) 넘게 앞서 있어도
//      지난 sw칸(10초) 동안 끊김 없이 고르게 나아가고(1초마다 -10~+50칸, 평균 0.6~1.6배) 평균 cost < sc(0.5)이면 fast배로 미끄러지듯 따라잡음
//      — 멀리 건너뛴 직후(다시 찾기)의 자리는 10초가 지나야 믿음. 뒤로는 그대로 안 감
//   423번 빠르기: 따라가기가 마커와 맞을 때(자신 있고 lim칸 안)만 따라가기가 잰 빠르기를 쓰고, 아닐 때는 마지막으로 맞을 때의 빠르기(처음은 opt.rate, 없으면 곡 설정 빠르기 base)
//      — 엉뚱한 곳(85마디쯤)에서 잰 빠르기로 마커가 0.8배로 느려지지 않게. opt.keep === false면 예전처럼 늘 따라가기 빠르기
//   425번(공연 음원 9개 — 되풀이가 많은 곳에서 마커가 10~20마디씩 길게 늦던 것):
//      · 늦을 때(따라가기가 lim칸 넘게 앞섬, far2칸 = 60초 안) 빠르기는 마지막으로 맞을 때 값과 곡 설정 빠르기 중 큰 것(opt.up) — 느린 데서 잰 빠르기로 더 늦지 않게
//      · ⑥ 미끄러지듯 따라잡기는 60초(far2) 안이면 평균 cost < sc2(0.6)로 조금 너그럽게(그 너머는 예전처럼 sc 0.5)
//      · ④ 기다리기는 따라가기가 wmax칸(7초) 안쪽 뒤일 때만 — 그보다 멀리 뒤면 따라가기가 앞 차례에 잘못 붙은 것이라 기다리지 않고 빠르기대로
//   434번 ⑦: 따라가기가 3초 넘게 뒤(bw칸 = 20초 안)에서 10초 동안 고르게 나아가면 마커가 앞서 달아난 것 — 빠르기의 bv배(0.3)로 천천히 가며 기다림
//      (④는 10초까지만 기다리고 그 뒤 빠르기대로 가서, 연주가 곡 설정 빠르기보다 많이 느리면 점점 더 앞서 나갔음)
//   438번 ⑧: 소리가 잘 안 맞고(cost 0.65 넘음) 따라가기가 0.5초 넘게 뒤에 있으면 빠르기의 uv배(0.4)로 — 늘임표 뒤 악보에 없는 긴 멈춤(달빛항해 끝부분)에서 앞서 달아나지 않게
export function pfSteady(R, opt = {}) {
  const PULL = opt.pull ?? 40, LIM = opt.lim ?? 60, BOOST = opt.boost ?? 1, FAR = opt.far ?? 300, FAST = opt.fast ?? 3, FN = opt.farN ?? 10, WAIT = opt.wait ?? 200, C1 = opt.c1 ?? 0.5, C2 = opt.c2 ?? 0.62, FD = opt.fd ?? 1, BAND = opt.band ?? 0, BASE = opt.base ?? 1;
  const SW = opt.sw ?? 200, SC = opt.sc ?? 0.5, SC2 = opt.sc2 ?? 0.6, F2 = opt.far2 ?? 1200, UP = opt.up ?? 1, WMAX = opt.wmax ?? 140, hj = [], hc = [], KEEP = opt.keep !== false;
  const SM = opt.smooth ?? 0, DEC = opt.dec ?? 0, EF = opt.ef ?? 0, VMAX = opt.vmax ?? 0, VMIN = opt.vmin ?? 0, FA = opt.fa ?? 1;
  // 시험(빠르기 지도): MAP[j] = 기준 칸 j에서 기대하는 빠르기(기준 소리 대비 — 우리 악단 연습 녹음 등에서). 없으면 1(곡 설정 빠르기대로 = 지금 앱)
  const BW = opt.bw ?? 400, BV = opt.bv ?? 0.3, UV = opt.uv ?? 0.4;
  const MAP = opt.map || null, mAt = x => { if (!MAP || x == null) return 1; const v = MAP[Math.max(0, Math.min(MAP.length - 1, Math.round(x)))]; return v > 0 ? v : 1; };
  const band = (r, m = 1) => BAND > 0 ? Math.max(BASE * m * (1 - BAND), Math.min(BASE * m * (1 + BAND), r)) : r;
  let d = null, fn = 0, wn = 0, quiet = 0, rk = null, ru = BASE, vp = null, es = null;
  // ⑥ 소리 자리가 sw칸 동안 끊김 없이 고르게 나아갔는가
  const steadyNow = e => {
    if (hj.length < SW) return false;
    for (let k = 20; k < SW; k += 20) { const dj = hj[k] - hj[k - 20]; if (dj < -10 || dj > 50) return false; }
    const sp = (hj[SW - 1] - hj[0]) / SW; let mc = 0; for (const c of hc) mc += c; mc /= SW;
    return sp > 0.6 && sp < 1.6 && mc < (F2 > 0 && e <= F2 ? SC2 : SC);
  };
  const self = {
    get pos() { return d == null ? 0 : Math.round(d); },
    get rate() { return ru; },   // 423번: 마커가 지금 쓰는 바탕 빠르기(아래 막대 빠르기 표시)
    start(j) { d = Math.max(0, Math.min(R.n - 1, j)); fn = 0; wn = 0; quiet = 0; hj.length = 0; hc.length = 0; const m = mAt(d); rk = opt.rate > 0 ? band(opt.rate, m) / m : null; ru = (rk ?? BASE) * m; vp = null; es = null; },
    step(j, cost, sil, rate) {
      if (d == null) d = j;
      const e0 = j - d, conf = cost < C1; rate = rate || 1;
      es = EF > 0 && es != null && Math.abs(e0 - es) < 200 ? es + EF * (e0 - es) : e0; const e = es;
      const m = mAt(d); rate = band(rate, m);   // 418번: 바탕 빠르기는 곡 설정 빠르기(× 연습 빠르기 BASE)의 ±BAND 안 — 앱은 0.2(늘봄 녹음 셋에서 ±10~30% 모두 결과 같음, 엉뚱하게 빨라지거나 느려지지 않게)
      if (KEEP) { if (conf && Math.abs(e) <= LIM && !sil) rk = rate / m; else rate = (UP && e > LIM && e <= F2 ? Math.max(rk ?? BASE, BASE) : rk ?? BASE) * m; }   // 423번 · 빠르기 지도: rk는 지도 대비 비율
      ru = rate; quiet = sil ? quiet + 1 : 0;
      if (SW > 0 && !sil) { hj.push(j); hc.push(cost); if (hj.length > SW) { hj.shift(); hc.shift(); } }
      fn = e > LIM && e <= FAR ? (cost < C2 ? fn + 1 : Math.max(0, fn - FD)) : 0;
      wn = conf && e < -LIM ? wn + 1 : (e < -LIM ? wn : 0);
      let v = rate, fast = false; const hold = sil && quiet > 6 && !R.sil[Math.min(R.n - 1, Math.round(d))];
      if (hold) v = 0;   // ⑤
      else if (conf && Math.abs(e) <= LIM) v = rate + Math.max(-rate, Math.min(rate * BOOST, e / PULL));   // ②
      else if (fn >= FN) { v = Math.min(rate * FAST, rate + e / PULL); fast = true; }   // ③
      else if (e > FAR && SW > 0 && steadyNow(e)) { v = Math.max(rate, e > F2 ? BASE * (1 + BAND) : BASE) * FAST; fast = true; }   // ⑥ 422번 · 434번: 60초 넘게 늦으면 엉뚱한 곳에서 잰 느린 빠르기로 따라잡지 않게
      else if (e < -LIM && (!WMAX || e >= -WMAX) && wn > 0 && wn <= WAIT) v = 0;   // ④
      else if (BW > 0 && e < -LIM && e >= -BW && steadyNow(e)) v = rate * BV;   // ⑦ 434번
      else if (!conf && e < -rate * 20 && e >= -LIM) v = rate * 0.5;   // 자신 없고 1초 넘게 앞섬: 천천히
      if (UV > 0 && cost > 0.65 && e < -10) v = Math.min(v, rate * UV);   // ⑧ 438번
      if (SM > 0) {   // 시험: 고르게 — 빠르기는 한 칸에 rate×SM까지만 바뀜(멈춤 ⑤는 4배 빨리 줄임), VMIN~VMAX배 안
        if (VMAX > 0) v = Math.min(v, rate * VMAX);
        if (VMIN > 0 && !hold) v = Math.max(v, rate * VMIN);
        if (vp != null) { const A = rate * SM * (fast ? FA : 1), Dc = rate * (DEC || SM); v = vp + Math.max(-Dc * (hold ? 4 : 1), Math.min(A, v - vp)); }
        vp = v = Math.max(0, v);
      }
      d = Math.min(R.n - 1, d + Math.max(0, v));
      return SM > 0 ? d : Math.round(d);
    },
  };
  return self;
}

// 기준 칸 번호 ↔ 연주 순서(plan.barTimes)의 몇 번째 마디·마디 안 비율. off = 기준 소리에서 plan 시각 0의 자리(초)
export function pfBarAt(barTimes, total, t) {
  let lo = 0, hi = barTimes.length - 1, k = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (barTimes[m].abs <= t + 1e-6) { k = m; lo = m + 1; } else hi = m - 1; }
  if (k < 0) return { i: 0, f: 0 };
  const end = k + 1 < barTimes.length ? barTimes[k + 1].abs : total;
  return { i: k, f: Math.max(0, Math.min(1, (t - barTimes[k].abs) / Math.max(1e-3, end - barTimes[k].abs))) };
}

// 424번 '악기 소리가 들어오면 출발'(사용자 12-29): 시작할 마디를 고른 뒤 기다리다가 그 마디의 연주가 들어온 칸을 찾음.
// 말소리·박수·기침·조율 소리·말로 세기에는 출발하지 않게 세 가지를 모두 봄(늘봄 녹음 두 곡·달빛항해 공연·음반·앱 소리 곡 가운데 30곳 = 들어옴 44가지, 아닌 것 53가지로 맞춤 — test/pffollow/onset.mjs):
//   ① 세기: 들어온 뒤 2초의 가운데가 그 앞 3초 방 소리(아래 30%)보다 12dB, 아래 20%도 5dB 넘게 크고, 잡음처럼 고른 칸(박수)이 30% 아래
//   ② 고른 소리: 크로마가 칸에서 칸으로 이어짐(평균 0.64 넘게 — 말소리는 음 높이가 늘 미끄러져 0.6 안팎)
//   ③ 악보와 맞음: 어택 모양이 기준 소리의 그 마디 첫머리(빠르기 ±20%)와 0.6 넘게 닮음(타악으로 시작해도 장단으로 맞춤) 또는 음 높이가 0.6 넘게 맞음
//   425번: 그 마디 첫머리가 타악만(음 높이로 못 봄)이고 2초로는 장단이 0.6에 못 미치면 4초(W2칸)를 보고 0.4 넘게 닮으면 출발 — 실제 공연(미락흘 늘봄·달달한콘서트)은
//          사람이 치는 장단이 앱 소리와 조금씩 달라 2초 닮음이 0.41~0.50(박수 0.48까지)이라 못 떠났음. 4초로 보면 연주 0.42~0.64, 박수·말소리·방 소리 0.37 아래
//   440번(사용자 12-30 '타악만 들리는 소리는 무시하다가 합주소리가 들리면 그때부터 시작'): 시작 마디가 선율로 시작하면(첫 2초의 60% 넘게) 장단이 아니라 음 높이가 0.5 넘게 맞아야 출발(mel) —
//          달빛항해 전주(타악 네 마디)는 0.40 아래, 합주가 들어온 곳은 0.58~0.69(연습실·KBS·국악고). 악보가 타악으로 시작하는 마디(미락흘 1마디)는 예전처럼 장단으로
// push(마이크 칸)마다 → null 또는 { j: 들어온 칸에 맞는 기준 칸, frames: 들어온 칸부터 지금까지의 칸들 } — 앱은 그 칸들로 따라가기를 돌려 지금 자리로(알아채는 데 2초 남짓 걸려도 늦지 않게)
export function pfOnset(R, opt = {}) {
  const W = opt.win || 40, W2 = opt.win2 || 80, O = opt.o || 0.6, OL = opt.ol || 0.4, PM = opt.pm || 0.5, PC = opt.pc || 0.54, ST2 = opt.stab2 || 0.7, HD = opt.head || 20, P = opt.p || 0.6, ST = opt.stab || 0.64, STW = opt.stabW || 0.55, KEEP = 60 + W2 + 20;
  const buf = []; let n = 0, armed = false, armN = 0, js = 0, js0 = 0, tut = false, rate = 1, mel = false, pend = [], late = [], pass = [];
  const SL = R.sil0 || R.sil, PJ = opt.pj || 0.65, at = t => buf[t - (n - buf.length)];
  const flat = q => { let s = 0; for (let k = 0; k < 12; k++) s += q.c[k] * q.c[k]; return s < 0.5; };
  const pear = (a, b) => { const m = a.length; if (m < 8) return 0; let ma = 0, mb = 0; for (let i = 0; i < m; i++) { ma += a[i]; mb += b[i]; } ma /= m; mb /= m; let ab = 0, aa = 0, bb = 0; for (let i = 0; i < m; i++) { const x = a[i] - ma, z = b[i] - mb; ab += x * z; aa += x * x; bb += z * z; } return aa > 1e-9 && bb > 1e-9 ? ab / Math.sqrt(aa * bb) : 0; };
  // 440번: 칸들 F(들어온 칸부터)의 음 높이가 시작 마디 첫머리와 맞는 정도(0~1)와 그때 기준 칸 — 조율은 ±20·+40센트까지, 내 악기가 큰 기준 소리(R.alt)도 봄
  const pitchFit = F => {
    const w = F.length, T = F[0].tv ? [0, 2, 3, 4] : [-1]; let best = { p: 0, j: js };
    for (const X of R.alt ? [R, R.alt] : [R]) for (const t of T) for (let r = 0.8; r <= 1.2001; r += 0.05) for (let dl = -3; dl <= 3; dl++) {
      let s = 0, m = 0;
      for (let k = 0; k < w; k++) { const j = js + dl + Math.round(k * r * rate); if (j < 0 || j >= X.n) break; if ((X.sil0 || X.sil)[j] || R.weak && R.weak[j]) continue; const c = t < 0 || !F[k].tv ? F[k].c : F[k].tv[t].c; let d = 0; for (let x = 0; x < 12; x++) d += X.c[j * 12 + x] * c[x]; s += d; m++; }
      if (m >= w / 3 && s / m > best.p) best = { p: s / m, j: js + dl };
    }
    return best;
  };
  // 들어온 칸 후보 c(그때의 방 소리 amb) 뒤 w칸을 봄 → 점수(맞지 않으면 null, 타악만이라 4초를 더 볼 것이면 { late: true })
  const judge = (c, amb, w) => {
    const F = []; for (let t = c; t < c + w; t++) F.push(at(t));
    const es = F.map(q => q.e).sort((a, b) => a - b);
    if (amb != null && (es[w >> 1] - amb < 12 || es[Math.floor(w * 0.2)] - amb < 5)) return null;   // ①
    let fl = 0, st = 0, sn = 0;
    for (let k = 0; k < w; k++) { if (flat(F[k])) { fl++; continue; } if (k && !flat(F[k - 1])) { let d = 0; for (let x = 0; x < 12; x++) d += F[k].c[x] * F[k - 1].c[x]; st += d; sn++; } }
    let wk = 0; if (R.weak) for (let k = 0; k < w; k++) if (R.weak[Math.min(R.n - 1, js + k)]) wk++;   // 434번: 타악만 나오는 첫머리(장단)는 음 높이가 덜 고름 — 조금 너그럽게(③ 장단이 맞아야 하는 것은 그대로). 미락흘 강원 공연에서 시작을 못 알아채던 것
    if (fl > w * 0.3 || sn < 6 || !(st / sn >= (wk > w * 0.6 ? STW : ST))) return null;   // ① 박수 · ② 말소리
    // 444번 파트보만: 합주로 들어오면 내 악기 소리와는 맞지 않으므로(음 있는 마디도 62%만 알아챔) 말소리·박수가 아닌 고른 소리가 들어오면(①·②) 고른 마디에서 출발. 쉬는 마디를 골랐는데 들어올 마디의 음 높이와 아주 잘 맞으면(혼자 연습) 들어올 마디에서
    if (R.part && amb != null && !tut && (!R.part.perc || st / sn >= ST)) {   // 445번: 타악 파트도 합주가 들어오면(고른 소리) 출발 — 너그러운 문턱(STW)은 장단이 맞을 때(③)만
      const rest = js - js0 > 20, h = rest ? pitchFit(F) : null; return { s: 1, j: h && h.p >= PJ ? h.j : js0 }; }
    if (mel) { if (amb == null && (st / sn < ST2 || F.slice(0, 4).some(q => q.e < es[Math.floor(w * 0.8)] - HD) || es[Math.floor(w * 0.2)] < es[Math.floor(w * 0.8)] - HD)) return null; const h = pitchFit(F); return h.p >= (amb == null ? PC : PM) ? { s: h.p / PM, j: h.j } : null; }   // 440번: 솟지 않은 후보(타악이 울리는 가운데)는 처음 0.2초부터 소리가 나고 크로마가 더 고르며(0.7) 0.54 넘게 맞을 때만 — 말소리·박수가 겹치면 0.51까지 나옴
    const lo = F.map(q => Math.log(1 + q.f)), ob = w > W ? OL : O; let best = null, pitch = false;
    for (let r = 0.8; r <= 1.2001; r += 0.05) for (let dl = -3; dl <= 3; dl++) {
      const a = [], b = []; let cs = 0, cn = 0;
      for (let k = 0; k < w; k++) {
        const j = js + dl + Math.round(k * r * rate); if (j < 0 || j >= R.n) break;
        if (k >= 2) { a.push(lo[k]); b.push(R.fn[j]); }
        if (!SL[j] && !(R.weak && R.weak[j])) { let rn = 0, d = 0; for (let x = 0; x < 12; x++) { const v = R.c[j * 12 + x]; rn += v * v; d += v * F[k].c[x]; } if (rn > 0.5) { cn++; cs += d; } }
      }
      if (cn >= w / 3) pitch = true;
      const o = pear(a, b), p = cn >= w / 3 ? cs / cn : 0, s = Math.max(o / ob, p / P);   // ③
      if (s >= 1 && (!best || s > best.s)) best = { s, j: js + dl };
    }
    return best || (w === W && !pitch && W2 > W ? { late: true } : null);
  };
  return {
    get armed() { return armed; },
    // j0 = 시작할 마디의 기준 칸, r = 처음 빠르기(연습 빠르기 비율), strict = 타악만 치는 전주를 지나야 하는 마디(파트보만 열었어도 내 악기 음과 맞아야 출발)
    arm(j0, r, strict) { armed = true; tut = !!strict; armN = n; js0 = Math.max(0, Math.min(R.n - 1, j0)); js = R.nx[js0]; rate = r || 1; pend = []; late = []; pass = [];
      let m = 0; for (let k = 0; k < W; k++) { const j = js + k; if (j < R.n && !SL[j] && !(R.weak && R.weak[j])) m++; } mel = opt.mel !== false && m >= W * 0.6; },
    disarm() { armed = false; pend = []; late = []; pass = []; },
    push(q) {
      buf.push(q); n++; if (buf.length > KEEP) buf.shift();
      if (!armed) return null;
      const t = n - 1;
      // 후보: 3칸 전보다 6dB 넘게 오르고 그 앞 3초 방 소리보다 10dB 넘게 큼(시작을 누르기 0.5초 전부터 — 첫 음과 함께 누른 때)
      if (t >= 3 && t >= armN - 10 && buf.length >= 4) {
        const pre = []; for (let x = Math.max(n - buf.length, t - 60); x < t; x++) pre.push(at(x).e);
        pre.sort((a, b) => a - b); const amb = pre[Math.floor(pre.length * 0.3)], lo3 = Math.min(at(t - 1).e, at(t - 2).e, at(t - 3).e);
        if (q.e - lo3 >= 6 && q.e >= amb + 10) pend.push({ c: t, amb });
      }
      while (pend.length && pend[0].c + W - 1 <= t) { const h = pend.shift(), s = h.c >= n - buf.length ? judge(h.c, h.amb, W) : null; if (s && s.late) late.push(h); else if (s) pass.push({ c: h.c, s: s.s, j: s.j, w: W }); }
      // 440번: 합주(선율)로 시작하는 마디는 타악이 이미 울리는 가운데 들어올 수 있어 솟지 않아도 0.1초마다 봄
      if (mel && t % 2 === 0 && t - W + 1 >= Math.max(armN - 10, n - buf.length) && !at(t - W + 1).sil) { const c = t - W + 1, s = judge(c, null, W); if (s) pass.push({ c, s: s.s, j: s.j, w: W }); }
      while (late.length && late[0].c + W2 - 1 <= t) { const h = late.shift(), s = h.c >= n - buf.length ? judge(h.c, h.amb, W2) : null; if (s && !s.late) pass.push({ c: h.c, s: s.s, j: s.j, w: W2 }); }
      // 처음 맞은 후보 뒤 0.5초 안의 후보까지 보고 가장 잘 맞은 것(첫 음 앞 잡음에 0.4초 일찍 출발하지 않게)
      if (pass.length > 1) pass.sort((a, b) => a.c - b.c);
      if (pass.length && t >= pass[0].c + 10 + pass[0].w - 1) {
        const g = pass.filter(x => x.c <= pass[0].c + 10), b = g.reduce((a, x) => x.s > a.s ? x : a, g[0]);
        armed = false; pend = []; late = []; pass = [];
        const frames = []; for (let x = b.c; x <= t; x++) frames.push(at(x));
        return { j: b.j, frames, back: t - b.c };
      }
      return null;
    },
  };
}
