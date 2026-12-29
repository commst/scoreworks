// 436번 연주모드 손짓으로 쪽 넘기기(사용자 12-29 '연주모드에서 스와이프 제스처 정도만 적용해줘'): 앞 카메라 앞에서 손바닥을 펴고 옆으로 크게 저으면 앞·다음 쪽
//   손 찾기 = MediaPipe Hand Landmarker(Google, Apache-2.0) — 처음 켤 때만 받음(약 22MB, 서비스 워커가 기억). 영상은 기기 밖으로 나가지 않음
//   따로 도는 일꾼(module Worker)에서 돌림 — 화면·소리 따라가기(마이크 칸은 본 줄기에서 옴)를 붙잡지 않게
export const PF_GEST_LIB = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/';
export const PF_GEST_MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
export const PF_GEST_WORKER = `let L = null;
self.onmessage = async e => { const m = e.data;
  if (m.init) { try { const V = await import(m.lib + 'vision_bundle.mjs'); const F = await V.FilesetResolver.forVisionTasks(m.lib + 'wasm', true);
      L = await V.HandLandmarker.createFromOptions(F, { baseOptions: { modelAssetPath: m.model, delegate: 'CPU' }, runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.4 });
      self.postMessage({ ready: 1 }); } catch (err) { self.postMessage({ err: String(err && err.message || err) }); } return; }
  if (m.img) { let h = [], t0 = performance.now(); try { const r = L.detectForVideo(m.img, m.t); h = r.landmarks.map(a => a.map(p => [p.x, p.y])); } catch (err) {} m.img.close(); self.postMessage({ t: m.t, h, ms: performance.now() - t0 }); } };`;

// 손 하나의 21점(화면 비율 0~1) → { x, y: 손바닥 가운데, s: 손바닥 길이(화면 긴 쪽 대비), open: 편 손가락 수(검지~새끼) }
export function pfHandOf(p, W, H) {
  const M = Math.max(W, H), d = (a, b) => Math.hypot((p[a][0] - p[b][0]) * W, (p[a][1] - p[b][1]) * H);
  let open = 0; for (const [t, k] of [[8, 6], [12, 10], [16, 14], [20, 18]]) if (d(t, 0) > d(k, 0) * 1.12) open++;
  return { x: (p[0][0] + p[5][0] + p[17][0]) / 3, y: (p[0][1] + p[5][1] + p[17][1]) / 3, s: Math.max(d(0, 9), d(5, 17) * 1.2) / M, open };
}

// 손짓 알아보기: push(t 밀리초, 손 목록) → 0(없음) · 1(다음 쪽 — 내가 볼 때 왼쪽으로) · -1(앞 쪽 — 오른쪽으로). 손가락으로 미는 방향과 같음
//   앞 카메라 그림은 좌우가 거울이 아님: 내 왼쪽 = 그림의 오른쪽
//   연주 동작을 잘못 알아보지 않게 — 모두 맞아야 함
//     ① 손바닥이 가까이(size — 악기 위 손·옆 사람 손은 작게 보임) ② 손가락 셋 넘게 폄 ③ 0.12~0.8초 안에 화면 폭의 dist만큼 옆으로, 위아래는 그 절반 아래, 거의 한 방향으로만
//     ④ 바로 앞 5초에 왔다 갔다 한 적이 없음(활 긋기·장구처럼 되풀이하는 움직임) · 손이 나타나거나 잠깐 멈춘 뒤 1.8초 안에 저음(계속 움직이는 손은 연주 중인 손) ⑤ 한 번 알아본 뒤 1.2초는 쉼 + 손이 내려가거나 0.25초 멈춰야 다음(되돌아오는 손에 앞 쪽으로 넘어가지 않게)
//   손마다 따로 봄(가만히 있는 다른 손·옆 사람 손이 보여도) — 앞 그림의 손이 가던 쪽으로 가까운 것끼리 이음
export function pfSwipe(opt = {}) {
  const SIZE = opt.size ?? 0.13, DIST = opt.dist ?? 0.32, T0 = opt.t0 ?? 120, T1 = opt.t1 ?? 800, REST = opt.rest ?? 1200, GAP = opt.gap ?? 300, SWING = opt.swing ?? 0.18, FRESH = opt.fresh ?? 1800;
  let tracks = [], until = 0, seen = false;
  function feed(k, h, t) {   // 손 하나의 길 k에 한 점 → 저은 방향(그림에서 오른쪽 = 1) 또는 0
    const tr = k.tr, pv = tr[tr.length - 1]; if (!pv) k.ep = t; tr.push({ t, x: h.x, y: h.y }); while (t - tr[0].t > 5000) tr.shift();
    if (pv && Math.abs(h.x - pv.x) / Math.max(1, t - pv.t) < 0.0002) { if (!k.st) k.st = pv.t; if (t - k.st > 250) { k.need = false; k.ep = t; } } else k.st = 0;
    if (t < until || k.need || t - k.ep > FRESH) return 0;
    for (let q = tr.length - 2; q >= 0; q--) {   // 지금 끝나는 가장 짧은 움직임
      const a = tr[q], dt = t - a.t; if (dt > T1) break; if (dt < T0) continue;
      const dx = h.x - a.x, dy = h.y - a.y; if (Math.abs(dx) < DIST || Math.abs(dy) > Math.abs(dx) * 0.5) continue;
      let path = 0; for (let i = q + 1; i < tr.length; i++) path += Math.abs(tr[i].x - tr[i - 1].x); if (path > Math.abs(dx) * 1.25) continue;
      // ④ 앞서 같은 쪽으로 갔다가 되돌아온 적이 있으면(두 번 꺾임) 되풀이하는 동작. 한 번 꺾임은 손을 반대로 빼는 준비 동작이라 괜찮음
      const g = dx > 0 ? 1 : -1; let far = a.x * g, low = Infinity;
      for (let i = q - 1; i >= 0; i--) { const v = tr[i].x * g; if (v > far) { far = v; low = Infinity; } else if (far - a.x * g > SWING) low = Math.min(low, v); if (far - a.x * g > SWING && far - low > SWING) return 0; }
      return g;
    }
    return 0;
  }
  return {
    get seen() { return seen; },   // 지금 알아볼 만한 손이 보이는가(설정 창 안내)
    reset() { tracks = []; until = 0; seen = false; },
    push(t, hands) {
      const hs = hands.filter(h => h.s >= SIZE && h.open >= 3); seen = !!hs.length;
      tracks = tracks.filter(k => t - k.tr[k.tr.length - 1].t <= GAP);
      const pairs = []; tracks.forEach((k, i) => hs.forEach((h, j) => { const n = k.tr.length, l = k.tr[n - 1], b = k.tr[n - 2], u = b ? Math.min(2, (t - l.t) / Math.max(1, l.t - b.t)) * 0.8 : 0; pairs.push([Math.hypot(h.x - l.x - (b ? (l.x - b.x) * u : 0), h.y - l.y - (b ? (l.y - b.y) * u : 0)), i, j]); })); pairs.sort((a, b) => a[0] - b[0]);
      const ti = new Set(), hj = new Map(); for (const [d, i, j] of pairs) if (!ti.has(i) && !hj.has(j)) { ti.add(i); hj.set(j, tracks[i]); }
      let r = 0; hs.forEach((h, j) => { let k = hj.get(j); if (!k) { k = { tr: [], st: 0, need: false, ep: t }; tracks.push(k); } const x = feed(k, h, t); r = r || x; });
      if (r) { until = t + REST; for (const k of tracks) { k.need = true; k.st = 0; } }
      return r;
    },
  };
}
