// ---------- 연주모드 연습 녹음(459번 — 시안 https://claude.ai/artifact/WoJmHKRhsLvLGGx9SCJAJV) ----------
// 아래 막대 [● 녹음](시작 한 번·끝 두 번) → 이 기기(IndexedDB 'hapju-rec')에 5초마다 적어 둠 → 들어보기·앞뒤 자르기·파일로 저장·보내기.
//   마이크: 따라가기가 쓰는 것(PF.mic.st)을 함께 씀 — 마이크를 또 켜면 아이폰·아이패드에서 앞의 것이 꺼질 수 있음. 악보만 보기·앱 연주·빠르기대로는 녹음할 때만 켬
//   녹음 쪽 탈은 여기서만 끝냄(try) — 따라가기·쪽 넘기기는 그대로(사용자 12-29: 공연 중 오동작이 없어야 함)
//   녹음 하나 = 도막(마이크가 끊겼다 이어지면 새 도막)마다 조각들. 파일은 들을 때·저장할 때 src/rec-box.js가 길이를 적어 하나로 만듦(다시 압축하지 않음)
//   r(녹음): { id, name, at, mime, ext, live(녹음 중), upd, T(초), dur, size, n(조각 수), segs, takes[{ a, b, l }], saved } · c(조각): 'id|000001' → { b, s(도막), p(소리 크기 1초 20칸) }
const PREC = { r: null, n: 0, busy: false, iv: 0, pan: null, pl: null, au: null, file: null, ask: 0, note: null, done: null, last: Promise.resolve(), ren: Promise.resolve(), pend: null, lent: null };
const REC_PK = 20, REC_MAX = 7200, REC_BPS = 128000;
function recDb() { return new Promise((res, rej) => { if (!window.indexedDB) { rej(new Error('IndexedDB 없음')); return; } const q = indexedDB.open('hapju-rec', 1); q.onupgradeneeded = () => { q.result.createObjectStore('r', { keyPath: 'id' }); q.result.createObjectStore('c'); }; q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); q.onblocked = () => rej(new Error('blocked')); }); }
async function recTx(mode, fn) {
  const db = await recDb();
  try { return await new Promise((res, rej) => { const t = db.transaction(['r', 'c'], mode); let out; const r = fn(t.objectStore('r'), t.objectStore('c')); if (r) r.onsuccess = () => { out = r.result; }; t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('abort')); }); }
  finally { db.close(); }
}
const recRange = id => IDBKeyRange.bound(id + '|', id + '|\uffff');
const recGet = async id => { await PREC.ren; return recTx('readonly', r => r.get(id)); };   // 463번: 이름을 적는 중이면 끝난 뒤에(아이패드에서 이름을 고치고 바로 [앞뒤 자르기]를 누르면 앞 이름이 나왔음)
const recPutMeta = m => recTx('readwrite', r => r.put(m));
const recAll = async () => (await PREC.ren, ((await recTx('readonly', r => r.getAll())) || []).sort((a, b) => b.at - a.at));
const recDel = async id => { if (PREC.file && PREC.file.id === id) recFileDrop(); await recTx('readwrite', (r, c) => { r.delete(id); c.delete(recRange(id)); }); recCount(); };
async function recCount() { try { PREC.n = (await recAll()).filter(m => !m.live).length; } catch (e) { PREC.n = 0; } recUI(); }
const rec2 = v => String(v).padStart(2, '0');
const recMS = t => { t = Math.max(0, Math.floor(t + 1e-6)); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60; return h ? `${h}:${rec2(m)}:${rec2(t % 60)}` : `${m}:${rec2(t % 60)}`; };
const recM1 = t => { const r = Math.round(t * 10); return recMS(r / 10) + '.' + r % 10; };
const recKo = t => { t = Math.round(t); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60; return [h ? h + '시간' : '', m ? m + '분' : '', s || t < 1 ? s + '초' : ''].filter(Boolean).join(' '); };
const recMB = n => { const v = n / 1048576; return (v < 9.95 ? v.toFixed(1) : Math.round(v)) + 'MB'; };
const recWhen = at => { const d = new Date(at), n = new Date(), t = `${d.getHours()}:${rec2(d.getMinutes())}`; return d.toDateString() === n.toDateString() ? `오늘 ${t}` : `${d.getFullYear() === n.getFullYear() ? '' : d.getFullYear() + '년 '}${d.getMonth() + 1}월 ${d.getDate()}일 ${t}`; };
const recClean = s => String(s || '').replace(/[\\/:*?"<>|\n\r\t]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 100);
function recName(at) {
  const d = new Date(at), song = fileBase(true); let inst = ''; try { inst = pfMyName(pfMyKeys()) || ''; } catch (e) {}
  return recClean([song, inst && !song.includes(inst) ? inst : '', rec2(d.getMonth() + 1) + rec2(d.getDate()), rec2(d.getHours()) + rec2(d.getMinutes())].filter(Boolean).join('_'));
}
async function recUniq(name) { const L = (await recAll()).map(m => m.name); if (!L.includes(name)) return name; for (let i = 2; ; i++) if (!L.includes(`${name} ${i}`)) return `${name} ${i}`; }
// 만들 형식: 카톡·아이폰·컴퓨터에서 두루 열리는 AAC(m4a) 먼저, AAC를 못 만드는 크롬은 WebM(크롬의 audio/mp4는 안에 Opus가 들어 열리지 않는 곳이 많음)
function recMime() {
  if (window.__recMime) return window.__recMime;   // 화면 시험용
  for (const m of ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/mp4', 'audio/webm']) try { if (MediaRecorder.isTypeSupported(m)) return m; } catch (e) {} return '';
}
const recLive = st => { const t = st && st.getAudioTracks()[0]; return !!t && t.readyState === 'live'; };
// 따라가기가 마이크를 끄려 할 때: 녹음 중이면 그대로 둠(녹음이 끝나면 여기서 끔) · 따라가기가 마이크를 켜려 할 때: 녹음이 쓰는 것을 함께
function recKeep(st) { return !!(st && ((PREC.r && PREC.r.st === st) || PREC.pend === st) && recLive(st)); }   // pend(463번): 녹음을 막 시작하는 중(저장 자리를 여는 사이)에 쓰는 마이크
function recStream() { const s = PREC.r && PREC.r.st; return s && recLive(s) && !s.getAudioTracks()[0].muted ? (PREC.lent = s) : null; }
const recT = R => R.T0 + (R.seg ? Math.max(0, (performance.now() - R.seg.t0) / 1000 - R.seg.gap) : 0);
// ---- 시작·도막·조각
async function recStart(auto) {
  if (PREC.r || PREC.busy || !PF.on) return;
  if (!window.MediaRecorder || !window.indexedDB) { if (!auto) pfToast('이 브라우저는 녹음을 할 수 없어요 — 크롬이나 사파리 새 판에서 열어 주세요', 3500); return; }
  PREC.busy = true; let st = null;
  try {
    recPlayStop();
    try { const e = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; if (e && e.quota && e.quota - e.usage < 15e6) { pfToast('기기에 자리가 모자라 녹음할 수 없어요 — [녹음 목록]에서 파일로 저장한 것을 지워 주세요', 4500); return; } } catch (e) {}
    try { if (navigator.storage && navigator.storage.persist && !/Firefox/.test(navigator.userAgent)) navigator.storage.persist().catch(() => {}); } catch (e) {}   // 자리가 모자랄 때 브라우저가 저절로 지우지 않게
    if (PF.mic && recLive(PF.mic.st)) st = PF.mic.st;
    else if (PF.src === 'mic' && PF.mst !== 'err' && !PF.mic) { if (!auto) pfToast('마이크를 켜는 중이에요 — 켜진 뒤 다시 눌러 주세요', 2500); return; }
    else {
      // 허락 창은 전체 화면에 가려짐(428번) — 아직 묻지 않았으면 전체 화면을 먼저 풀고, 다음에 화면을 누를 때 다시
      let g = 'granted'; try { g = (await navigator.permissions.query({ name: 'microphone' })).state; } catch (e) {}
      const fe = document.fullscreenElement || document.webkitFullscreenElement; if (fe && g !== 'granted') { try { await (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) {} }
      try { st = await pfGetMic(); } catch (e) { pfToast('마이크를 쓰지 못했어요 — 주소창의 마이크 허락을 확인해 주세요', 3500); return; } finally { if (fe && g !== 'granted' && PF.on) PF.fsLater = true; }
      if (!PF.on || (PF.mic && recLive(PF.mic.st))) { st.getTracks().forEach(t => t.stop()); st = null; if (!PF.on) return; st = PF.mic.st; }
    }
    PREC.pend = st; recDoneHide(); recFileDrop(); if (!await recNew(st, null)) { const q = st; PREC.pend = null; if (!(PF.on && PF.mic && PF.mic.st === q)) q.getTracks().forEach(t => t.stop()); return; }   // 463번: 시작하는 사이에 연주모드를 나갔으면 그만둠(예전엔 나간 뒤에 녹음이 시작돼 마이크가 켜진 채 남았음)
    pfToast(PF.src === 'play' ? '녹음을 시작했어요 — 이어폰을 쓰면 앱 소리 없이 내 연주만 담겨요' : '녹음을 시작했어요', PF.src === 'play' ? 3500 : 1800);
  } catch (e) { console.warn('연습 녹음', e); PREC.r = null; if (st && !(PF.mic && PF.mic.st === st)) st.getTracks().forEach(t => t.stop()); pfToast('녹음을 시작하지 못했어요 — 이 브라우저의 저장 공간을 쓸 수 없어요', 3500); }
  finally { PREC.busy = false; PREC.pend = null; recUI(); }
}
// prev = 지금 녹음(2시간이 되어 이어 갈 때). 준비하는 사이 나가거나 끝냈으면 null
async function recNew(st, prev) {
  const at = Date.now(), id = 'R' + at.toString(36) + Math.random().toString(36).slice(2, 6), mime = recMime();
  const m = { id, name: await recUniq(recName(at)), at, mime, ext: /webm/.test(mime) ? 'webm' : 'm4a', live: true, upd: at, T: 0, dur: 0, size: 0, n: 0, segs: 0, takes: [], saved: false }; await recPutMeta(m);
  if (!PF.on || PREC.r !== prev) { await recDel(id).catch(() => {}); return null; }
  const R = { id, m, st, T0: 0, seg: null, q: Promise.resolve(), pk: [], sent: 0, tap: null, tapN: 0, cut: null, bad: 0, tk: null, mu: 0 };
  recSeg(R); PREC.r = R; recTap(R); clearInterval(PREC.iv); PREC.iv = setInterval(recTick, 250); recPanClose(true); return R;
}
function recSeg(R) {
  const o = { audioBitsPerSecond: REC_BPS }; if (R.m.mime) o.mimeType = R.m.mime;
  const mr = new MediaRecorder(R.st, o), g = { mr, i: R.m.segs, t0: performance.now(), gap: 0, done: null }; if (!R.m.mime) { R.m.mime = mr.mimeType || ''; R.m.ext = /webm/.test(R.m.mime) ? 'webm' : 'm4a'; }
  g.done = new Promise(z => { mr.onstop = () => z(); });
  mr.onstart = () => { g.t0 = performance.now(); };
  mr.ondataavailable = ev => { if (ev.data && ev.data.size) recChunk(R, g, ev.data); };
  mr.onerror = () => { try { if (mr.state !== 'inactive') mr.stop(); } catch (e) {} };
  mr.start(window.__recMs || 5000); R.seg = g; R.m.segs++; R.cut = null; R.mu = 0;
}
function recSegEnd(R) { const g = R.seg; if (!g) return Promise.resolve(); R.T0 = recT(R); R.seg = null; try { if (g.mr.state !== 'inactive') g.mr.stop(); } catch (e) {} return R.ends = Promise.race([g.done, new Promise(z => setTimeout(z, 4000))]); }
function recChunk(R, g, data) {
  const T = recT(R), to = Math.min(R.pk.length, Math.ceil(T * REC_PK)), p = Uint8Array.from(R.pk.slice(R.sent, to)); R.sent = Math.max(R.sent, to);
  R.q = R.q.then(async () => {
    if (R.full) return; const b = await data.arrayBuffer(), m = R.m; m.n++; m.size += b.byteLength; m.T = T; m.upd = Date.now(); const k = R.id + '|' + String(m.n).padStart(6, '0');
    try { if (window.__recFull) throw new DOMException('시험', 'QuotaExceededError'); await recTx('readwrite', (r, c) => { c.put({ b, s: g.i, p }, k); r.put(m); }); }
    catch (e) { console.warn('연습 녹음 조각', e); m.n--; m.size -= b.byteLength; R.full = true; setTimeout(() => { if (PREC.r === R) recStop('full'); }, 0); }
  });
}
// 소리 크기(1초 20칸) — 자르기 그림. 녹음하며 미리 모음
function recTap(R) {
  recTapOff(R);
  try {
    const mine = !(PF.mic && PF.mic.st === R.st && PF.mic.ac && PF.mic.ac.state !== 'closed'), ac = mine ? new (window.AudioContext || window.webkitAudioContext)() : PF.mic.ac; if (mine) pfAcWake(ac);
    const node = ac.createMediaStreamSource(R.st), sp = ac.createScriptProcessor(2048, 1, 1), mute = ac.createGain(), w = Math.round(ac.sampleRate / REC_PK); mute.gain.value = 0; let n = 0, mx = 0;
    sp.onaudioprocess = ev => {
      const x = ev.inputBuffer.getChannelData(0); R.tapN += x.length / ac.sampleRate; if (!R.seg) return;
      const want = Math.floor(recT(R) * REC_PK); if (!R.hold && R.pk.length < want - 10) while (R.pk.length < want) R.pk.push(0);
      for (let i = 0; i < x.length; i++) { const v = x[i] < 0 ? -x[i] : x[i]; if (v > mx) mx = v; if (++n >= w) { if (R.pk.length <= want + 10) R.pk.push(Math.min(255, Math.round(Math.sqrt(mx) * 255))); n = 0; mx = 0; } }
    };
    node.connect(sp); sp.connect(mute); mute.connect(ac.destination); R.tap = { ac, node, sp, mine, st: R.st };
  } catch (e) { console.warn('연습 녹음 소리 크기', e); R.tap = { ac: { state: 'none' }, st: R.st }; }
}
function recTapOff(R) { const t = R.tap; R.tap = null; if (!t || !t.sp) return; try { t.sp.onaudioprocess = null; t.node.disconnect(); t.sp.disconnect(); if (t.mine) { const r = t.ac.close(); if (r && r.catch) r.catch(() => {}); } } catch (e) {} }
// 0.25초마다: 마이크가 바뀌거나 끊겼는지 · 연주한 곳 · 2시간
function recTick() {
  const R = PREC.r; if (!R) { clearInterval(PREC.iv); return; }
  try {
    const now = performance.now(), old = R.st;
    if (PF.mic && PF.mic.st !== old && recLive(PF.mic.st)) { recSegEnd(R); R.st = PF.mic.st; old.getTracks().forEach(t => t.stop()); }   // [마이크 다시]로 새 마이크를 받음 → 같은 녹음에 이어서
    const tr = R.st.getAudioTracks()[0]; R.mu = tr && tr.muted ? R.mu || now : 0;
    const ok = recLive(R.st) && !(R.mu && now - R.mu > 1000) && !(PF.mx && PF.mic && PF.mic.st === R.st && PF.mic.z > 190);
    if (R.seg && (!ok || R.seg.mr.state === 'inactive')) {
      const g = R.seg; R.bad = now - g.t0 < 1500 ? R.bad + 1 : 0; recSegEnd(R);
      if (!ok) { R.cut = R.T0; if (PF.src !== 'mic' || !PF.mic) { $('pfMiniMic').hidden = false; pfToast('마이크가 끊겼어요 — 여기까지 녹음해 두었어요. [마이크 다시]를 누르면 이어서 녹음해요', 4000); } }
      else if (R.bad > 3) { recStop('err'); return; }
    }
    if (!R.seg && ok) { const was = R.cut != null; recSeg(R); if (was) { if (PF.src !== 'mic') $('pfMiniMic').hidden = true; pfToast('이어서 녹음해요', 1800); } }
    if (!R.tap || R.tap.st !== R.st || R.tap.ac.state === 'closed') recTap(R); else if (R.tap.mine) pfAcWake(R.tap.ac);
    recTake(R);
    if (recT(R) >= (window.__recMax || REC_MAX) && R.seg && !R.roll) {   // 2시간: 새 녹음으로 저절로 이어짐
      R.roll = true; const st = R.st; PREC.busy = true; recNew(st, R).then(N => { PREC.busy = false; if (!N) return; recEnd(R, 'roll'); pfToast('2시간이 되어 저장하고, 새 녹음으로 이어서 녹음해요', 3500); recUI(); }, e => { console.warn('연습 녹음', e); PREC.busy = false; recStop('err'); });
    }
  } catch (e) { console.warn('연습 녹음', e); if ((R.errs = (R.errs || 0) + 1) > 8) { R.errs = 0; recStop('err'); return; } }
  recUI();
}
// 연주한 곳: 따라가기(또는 앱 연주)가 간 동안의 시각과 처음·끝 마디
function recTake(R, end) {
  const on = !end && pfRunning() && PF.mst !== 'wait' && !!PF.pos, T = recT(R), ord = pfOrder(), k = PF.pos ? ord[PF.pos.i] : null;
  if (on) {
    if (!R.tk) { R.tk = { a: Math.max(0, T - (Date.now() - (PF.goAt || 0) < 1500 && PF.recLag ? PF.recLag : 0)), ka: k, kb: k }; PF.recLag = 0; }
    R.tk.kb = k; R.tk.b = T; return;
  }
  const t = R.tk; if (!t) return; R.tk = null; if (!(t.b - t.a >= 3)) return;
  const bar = x => state.bars[x], rh = x => { const n = bar(x) && bar(x).number, h = (state.rehearsal || []).find(q => q.number === n && q.text); return h ? h.text : n != null ? String(n) : '?'; };
  R.m.takes.push({ a: +t.a.toFixed(2), b: +t.b.toFixed(2), l: `${t.ka === ord[0] ? '처음' : rh(t.ka)} → ${t.kb === ord[ord.length - 1] ? '끝' : rh(t.kb)}` });
}
// 다른 앱·화면 꺼짐: 그동안 들어온 소리(조각 크기·소리 칸)가 모자라면 빠진 만큼 알림
function recVis() {
  const R = PREC.r; if (!R) return; const ask = () => { try { if (R.seg && R.seg.mr.state === 'recording') R.seg.mr.requestData(); } catch (e) {} };
  if (document.visibilityState === 'hidden') { ask(); R.hid = null; R.hold = true; const T = recT(R); setTimeout(() => { if (PREC.r === R && document.visibilityState === 'hidden' && !R.hid) recHid(R, T); }, 0); R.hid0 = { t: performance.now(), T }; return; }
  const h = R.hid || (R.hid0 && { ...R.hid0, size: null, tap: R.tapN }); R.hid = R.hid0 = null; if (!h) { R.hold = false; return; } const gone = (performance.now() - h.t) / 1000; if (gone < 2) { R.hold = false; return; }
  ask(); setTimeout(() => R.q.then(() => {
    if (document.visibilityState !== 'hidden') R.hold = false; if (PREC.r !== R) return; const bps = h.T > 5 && h.size ? h.size / h.T : REC_BPS / 8, got = Math.min(gone, Math.max(R.tapN - h.tap, h.size == null ? 0 : (R.m.size - h.size) / bps)); if (got >= gone * 0.7) return;
    const gap = Math.max(0, recT(R) - h.T - got); if (R.seg && R.seg.t0 < h.t) R.seg.gap += gap; else R.T0 = Math.max(0, R.T0 - gap);
    recNote('gap', 'triangle-alert', `${recMS(h.T + got)}부터 ${recKo(gone - got)}는 녹음되지 않았어요. 지금부터 이어서 녹음해요.`, [['알겠어요', recNoteOff]], 20000);
  }), 700);
}
function recHid(R, T) { R.hid = { t: R.hid0 ? R.hid0.t : performance.now(), T, size: R.m.size, tap: R.tapN }; }
// ---- 끝내기
// why: 'user' 눌러서 · 'exit' 연주모드 나가기 · 'full' 자리 모자람 · 'err' 녹음기 탈
function recStop(why) {
  const R = PREC.r; if (!R) return Promise.resolve(null); PREC.r = null; clearInterval(PREC.iv); recAskOff(); return recEnd(R, why);
}
function recEnd(R, why) {
  try { recTake(R, true); } catch (e) {}
  const T = recT(R); recSegEnd(R); recTapOff(R); const off = () => { if (!(PF.mic && PF.mic.st === R.st) && !(PREC.r && PREC.r.st === R.st) && PREC.pend !== R.st) R.st.getTracks().forEach(t => t.stop()); }; setTimeout(off, why !== 'exit' && PF.src === 'mic' && !PF.mic && PREC.lent === R.st ? 5000 : 0);   // 463번: 따라가기가 이 마이크를 막 받아 여는 중이면 끄지 않음(끄면 '마이크 끊김')
  if (PF.src !== 'mic') $('pfMiniMic').hidden = true; recNoteOff('gap'); recUI();
  const run = why !== 'exit' && pfRunning();
  return PREC.last = (async () => {
    await R.ends; await R.q; const m = await recSettle(R.m, T).catch(e => { console.warn('연습 녹음 끝내기', e); return R.m; }); await recCount();
    if (why === 'roll') return m;
    if (!m) { if (PF.on) pfToast('녹음된 소리가 없어요', 2200); return null; }
    if (why === 'full') recNote('full', 'triangle-alert', `기기에 자리가 모자라 녹음을 끝냈어요. ${recMS(m.dur)}까지 저장했어요.`, [['녹음 목록', () => { recNoteOff(); recPanOpen('list'); }, 'audio-lines']], 30000);
    else if (why === 'exit' || !PF.on) showMsg(`녹음을 저장했어요(${recKo(m.dur)}) — 연주모드 [설정] → [녹음 목록]에서 듣고 자르고 파일로 저장할 수 있어요.`);
    else if (why === 'err') pfToast('녹음이 멈췄어요 — 여기까지는 [녹음 목록]에 저장했어요', 4000);
    else if (PREC.r || PREC.busy || run || pfRunning()) pfToast(PF.src === 'mic' ? '녹음을 저장했어요. 멈춤을 누르면 [녹음 목록]에서 볼 수 있어요' : '녹음을 저장했어요. [설정]의 [녹음 목록]에서 볼 수 있어요', 3500);
    else recDoneShow(m);
    return m;
  })();
}
// 녹음 중이던 것 → 목록의 녹음으로: 실제 길이를 재고, 소리 틀이 다른 도막은 따로 나눔. 담긴 소리가 없으면 지우고 null
async function recSettle(m, T) {
  const D = await recLoad(m.id); if (!D.blobs.length) { await recDel(m.id); return null; }
  const f = await rbMake(D.blobs).catch(() => null); m.live = false; m.dur = f ? f.dur : T || m.T; m.T = m.dur; m.size = D.size;
  if (f && f.dur < 0.5) {
    if (f.used >= D.blobs.length) { await recDel(m.id); return null; }
    await recTx('readwrite', (r, c) => { for (const x of D.raw) if (x.v.s < D.segs[f.used]) c.delete(x.k); }); return recSettle(m, T);   // 463번: 첫 도막만 아주 짧고 뒤 도막은 소리 틀이 다르면(시작하자마자 이어폰을 바꿈) 통째로 지워지던 것
  }
  if (f && f.used < D.blobs.length) {
    const lim = f.used, at = m.at + Math.round(m.dur * 1000), m2 = { ...m, id: m.id + 'b', name: await recUniq(m.name + '_이어서'), at, takes: [], live: true, n: 0, size: 0, segs: 0 }; let k = 0;
    await recTx('readwrite', (r, c) => { for (const x of D.raw) if (x.v.s >= D.segs[lim]) { c.delete(x.k); c.put({ ...x.v, s: x.v.s - D.segs[lim] }, m2.id + '|' + String(++k).padStart(6, '0')); m.size -= x.v.b.byteLength; } m2.n = k; r.put(m2); });
    m.segs = lim; await recPutMeta(m); if (await recSettle(m2, 0)) m.cont = true;
  }
  m.takes = m.takes.filter(t => t.a < m.dur - 1).map(t => ({ ...t, b: Math.min(t.b, m.dur) })); await recPutMeta(m); return m;
}
async function recLoad(id) {
  const db = await recDb(), raw = [];
  try { await new Promise((res, rej) => { const t = db.transaction('c', 'readonly'), q = t.objectStore('c').openCursor(recRange(id)); q.onsuccess = () => { const c = q.result; if (c) { raw.push({ k: c.key, v: c.value }); c.continue(); } }; t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('abort')); }); } finally { db.close(); }
  const segs = [...new Set(raw.map(x => x.v.s))].sort((a, b) => a - b), pk = new Uint8Array(raw.reduce((a, x) => a + (x.v.p ? x.v.p.length : 0), 0)); let o = 0; for (const x of raw) if (x.v.p) { pk.set(x.v.p, o); o += x.v.p.length; }
  return { raw, segs, pk, size: raw.reduce((a, x) => a + x.v.b.byteLength, 0), blobs: segs.map(s => new Blob(raw.filter(x => x.v.s === s).map(x => x.v.b))) };
}
// 들어보기·저장에 쓸 파일(가장 최근 것 하나를 기억)
function recFileDrop() { const f = PREC.file; PREC.file = null; if (f && f.url) URL.revokeObjectURL(f.url); }
async function recFile(id) {
  if (PREC.file && PREC.file.id === id) return PREC.file;
  const m = await recGet(id), D = await recLoad(id), f = await rbMake(D.blobs).catch(() => null), blob = f ? f.blob : new Blob([D.blobs[0]], { type: (m.mime || 'audio/mp4').split(';')[0] });
  recFileDrop(); return PREC.file = { id, m, blob, blobs: D.blobs, pk: D.pk, ext: f ? f.ext : m.ext, dur: f ? f.dur : m.dur, url: URL.createObjectURL(blob) };
}
// 자른 것 = '이름_자름' 새 녹음(원본은 그대로)
async function recTrim(id, a, b) {
  const F = await recFile(id), r = await rbMake(F.blobs, a, b); if (!r) throw new Error('자를 소리가 없음');
  const base = F.m.name.replace(/_자름( \d+)?$/, ''), m = { ...F.m, id: 'R' + Date.now().toString(36) + 't', name: await recUniq(base + '_자름'), at: Date.now(), dur: r.dur, T: r.dur, size: r.blob.size, n: 0, segs: 1, live: false, saved: false, takes: (F.m.takes || []).filter(t => t.a < b && t.b > a && Math.min(t.b, b) - Math.max(t.a, a) >= 3).map(t => ({ a: Math.max(0, t.a - a), b: Math.min(b, t.b) - a, l: t.l })) };
  const P = F.pk.slice(Math.round(a * REC_PK), Math.round(b * REC_PK)), L = []; for (let o = 0; o < r.blob.size; o += 1 << 20) L.push({ b: await r.blob.slice(o, o + (1 << 20)).arrayBuffer(), s: 0, p: o ? new Uint8Array(0) : P }); m.n = L.length;
  await recTx('readwrite', (q, c) => { L.forEach((x, i) => c.put(x, m.id + '|' + String(i + 1).padStart(6, '0'))); q.put(m); }); recCount(); return m;
}
// ---- 들어보기(멈춤에서만 — 목록·자르기·끝 안내)
async function recPlay(id, tag, a, b) {
  if (PREC.r) { pfToast('녹음을 끝낸 뒤 들어 보세요', 2000); return; }
  if (PREC.pl && PREC.pl.tag === tag) { if (PREC.pl.wait) return; if (tag.startsWith('list') || tag === 'done') { if (PREC.au.paused) PREC.au.play().catch(() => {}); else PREC.au.pause(); recPlUI(); } else recPlayStop(); return; }
  recPlayStop(); if (state.playing || building) playHalt(); recHush();
  const au = PREC.au || (PREC.au = new Audio()), P = PREC.pl = { id, tag, a: a || 0, b: b == null ? null : b, wait: true }; recPlUI();
  const had = PREC.file && PREC.file.id === id; if (!had) { try { au.src = REC_SIL; const q = au.play(); if (q && q.catch) q.catch(() => {}); } catch (e) {} }   // 아이폰: 누른 바로 그때 소리를 한 번 틀어 두어야 파일을 만든 뒤에도 소리가 남
  try {
    const F = await recFile(id); if (PREC.pl !== P) return; au.src = F.url;
    au.onended = () => { if (PREC.pl === P) recPlayStop(); }; au.ontimeupdate = recPlUI; au.onpause = au.onplay = () => recPlUI();
    if (P.a > 0) { await new Promise((z, x) => { if (au.readyState > 0) z(); else { au.onloadedmetadata = z; au.onerror = () => x(new Error('소리 파일을 열지 못함')); } }); if (PREC.pl !== P) return; au.currentTime = P.a; }
    await au.play(); P.wait = false; cancelAnimationFrame(PREC.raf); const fr = () => { if (PREC.pl !== P) return; if (P.b != null && au.currentTime >= P.b) { recPlayStop(); return; } recPlHead(); PREC.raf = requestAnimationFrame(fr); }; fr(); recPlUI();
  } catch (e) { if (PREC.pl === P) { console.warn('들어보기', e); recPlayStop(); pfToast('들을 수 없어요 — [파일로 저장]한 뒤 다른 앱으로 들어 보세요', 3500); } }
}
const REC_SIL = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQQAAAAAAAAA';
function recPlayStop() { const p = PREC.pl; PREC.pl = null; cancelAnimationFrame(PREC.raf); if (PREC.au) { PREC.au.onended = PREC.au.ontimeupdate = PREC.au.onpause = PREC.au.onplay = null; try { PREC.au.pause(); } catch (e) {} } if (p) recPlUI(); }
// 듣는 동안 따라가기가 그 소리에 움직이지 않게 [멈춤]으로(설정 창과 같음)
function recHush() { if (PF.src === 'mic' && PF.trk && PF.mst !== 'tap' && !PF.hp && $('pfSet').hidden) { PF.hp = true; pfStatus('pause'); } }
function recPlHead() { const h = $('pfRecIn').querySelector('.rc-now'), P = PREC.pl; if (!h) return; const on = !!P && P.tag.startsWith('trim') && PREC.file; h.hidden = !on; if (on) h.style.left = Math.min(100, PREC.au.currentTime / PREC.file.dur * 100) + '%'; }
function recPlUI() {
  const P = PREC.pl, on = P && (P.wait || (PREC.au && !PREC.au.paused));
  for (const b of document.querySelectorAll('[data-rpl]')) { const me = !!P && P.tag === b.dataset.rpl && !!on, k = me ? '1' : ''; if (b.dataset.on !== k) { b.dataset.on = k; b.innerHTML = IC(me ? 'pause' : 'play') + (b.dataset.t ? `<span>${me ? '멈추기' : b.dataset.t}</span>` : ''); b.setAttribute('aria-label', me ? '멈추기' : b.dataset.t || '들어보기'); } }
  for (const s of document.querySelectorAll('.rc-seek')) { const me = !!P && P.tag === 'list ' + s.dataset.id; s.hidden = !me; if (me && PREC.file && !P.wait) { const r = s.firstChild; r.max = PREC.file.dur; if (!s.dataset.drag) r.value = PREC.au.currentTime; pfT(s.lastChild, `${recMS(+r.value)} / ${recMS(PREC.file.dur)}`); } }
  if (!P) recPlHead();
}
// ---- 아래 막대 단추·멈춤 카드 줄·설정 칸
function recAskOff() { clearTimeout(PREC.askT); PREC.ask = 0; }
function recTap1() {
  if (!PREC.r) { recStart(); return; }
  if (PREC.ask) { recAskOff(); recStop('user'); return; }
  PREC.ask = 1; PREC.askT = setTimeout(() => { PREC.ask = 0; recUI(); }, 3000); recUI();
}
function recUI() {
  const b = $('pfRec'), R = PREC.r, k = !R ? 'idle' : PREC.ask ? 'ask' : R.cut != null && !R.seg ? 'cut' : 'on', t = R ? recMS(recT(R)) : '', sm = innerWidth <= 640;
  b.hidden = !R && !PF.recBtn; b.dataset.k = k; $('pfBar').classList.toggle('has-rec', !!R);
  pfT(b.children[1], k === 'idle' ? '녹음' : k === 'ask' ? (sm ? '한 번 더' : '한 번 더 누르면 녹음 끝') : sm ? '' : k === 'cut' ? '녹음 끊김' : '녹음 중'); pfT(b.children[2], k === 'on' || k === 'cut' ? t : '');
  const al = k === 'idle' ? '녹음 시작' : k === 'ask' ? '한 번 더 누르면 녹음 끝' : `${k === 'cut' ? '녹음 끊김' : '녹음 중'}, 누르면 끝내기`; if (b.getAttribute('aria-label') !== al) { b.setAttribute('aria-label', al); b.title = k === 'idle' ? '연습 녹음 시작 — 멈추거나 마디를 옮겨도 이어서 녹음해요' : '녹음 끝내기 — 두 번 눌러요'; }
  const row = $('pfRecRow'); row.hidden = !R && !PF.recBtn; row.dataset.k = R ? 'on' : 'idle'; if (R) { pfT('pfRecRowT', `${k === 'cut' ? '녹음 끊김' : '녹음 중'} ${t}`); pfT('pfRecRowS', k === 'cut' ? '끊긴 곳까지 저장했어요. [마이크 다시]를 누르면 이어서 녹음해요' : '멈춘 동안에도 계속 녹음해요'); } else { pfT('pfRecRowT', '연습 녹음'); pfT('pfRecRowS', ''); }
  for (const e of document.querySelectorAll('.pf-recn')) pfT(e, `녹음 목록${PREC.n ? ' ' + PREC.n : ''}`);
}
// '▶ 시작하면 녹음도 함께'(설정)
function recAuto() { if (PF.recAuto && PF.on && !PREC.r && !PREC.busy) recStart(true); if (PREC.done) recDoneHide(); recNoteOff('left'); recPlayStop(); }
// ---- 안내 줄(빠진 곳·자리 모자람·남은 녹음)
function recNote(kind, icon, text, btns, ms) {
  const n = $('pfRecNote'); clearTimeout(PREC.noteT); PREC.note = kind; n.textContent = ''; const s = document.createElement('span'); s.className = 'rc-ic'; s.innerHTML = IC(icon); n.append(s, tipNode('b', '', text));
  for (const [t, f, ic] of btns) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.innerHTML = ic ? IC(ic) : ''; b.append(tipNode('span', '', t)); b.addEventListener('click', () => f(b)); n.append(b); } n.hidden = false;
  if (ms) PREC.noteT = setTimeout(() => recNoteOff(kind), ms);
}
function recNoteOff(kind) { if (typeof kind === 'string' && PREC.note !== kind) return; clearTimeout(PREC.noteT); PREC.note = null; $('pfRecNote').hidden = true; }
// 연주모드에 들어올 때: 지난번에 앱이 갑자기 닫혀 끝내지 못한 녹음
async function recEnter() {
  recCount(); try {
    const L = (await recAll()).filter(m => m.live && !(PREC.r && PREC.r.id === m.id)); let wait = false;
    for (const m of L) {
      if (Date.now() - m.upd < 12000) { wait = true; continue; }   // 다른 창에서 녹음 중이거나 막 닫힌 것 — 잠시 뒤 다시
      if (!m.n) { await recDel(m.id); continue; } if (!PF.on || PREC.r) return;
      recNote('left', 'audio-lines', `지난번 녹음이 남아 있어요 · ${m.name} · ${recMS(m.T)}`, [['지우기', async b => { if (!recSure(b)) return; recNoteOff(); await recDel(m.id).catch(() => {}); recEnter(); }], ['목록에 저장', async () => { recNoteOff(); const r = await recSettle(m, m.T).catch(() => null); await recCount(); pfToast(r ? '목록에 저장했어요' : '담긴 소리가 없어 지웠어요', 2200); recEnter(); }]]); $('pfRecNote').lastChild.classList.add('pf-pri'); return;   // 다시 연주하면 접음(pfStatus) — 다음에 들어올 때 또 나옴
    }
    if (wait) setTimeout(() => { if (PF.on && !PREC.note) recEnter(); }, 13000);
  } catch (e) { console.warn('연습 녹음 목록', e); }
}
// 지우기: 두 번 눌러야
function recSure(b) { if (b.dataset.sure) return true; b.dataset.sure = '1'; const s = b.querySelector('span') || b, t = s.textContent; s.textContent = '한 번 더 누르면 지워요'; b.classList.add('rc-red'); setTimeout(() => { if (!b.isConnected) return; delete b.dataset.sure; s.textContent = t; b.classList.remove('rc-red'); }, 3000); return false; }
// ---- 끝 안내(멈춤일 때)
function recDoneShow(m) { PREC.done = m; pfT('pfRecDoneS', `${recKo(m.dur)} · ${recMB(m.size)}${m.cont ? ' · 마이크가 바뀐 뒤는 [녹음 목록]의 ‘이어서’에' : ''}`); $('pfRecNm').value = m.name; $('pfRecDone').hidden = false; $('pf').classList.add('pf-rdone'); recHush(); recPlUI(); }
function recDoneHide() { if (!PREC.done) return; recDoneName(); PREC.done = null; $('pfRecDone').hidden = true; $('pf').classList.remove('pf-rdone'); if (PREC.pl && PREC.pl.tag === 'done') recPlayStop(); }
function recDoneName() { const m = PREC.done; if (m) $('pfRecNm').value = recRename(m, $('pfRecNm').value); }
function recRename(m, v) { v = recClean(v); if (!v || v === m.name) return m.name; m.name = v; if (PREC.file && PREC.file.id === m.id) PREC.file.m.name = v; PREC.ren = PREC.ren.then(() => recTx('readwrite', r => { const q = r.get(m.id); q.addEventListener('success', () => { const x = q.result; if (x) { x.name = v; r.put(x); } }); })).catch(e => console.warn('이름', e)); return v; }
// ---- 밝은 창: 목록·자르기·파일로 저장
// back: 닫으면 돌아갈 창
function recPanOpen(kind, id, back) {
  recPlayStop(); recHush(); if (PREC.done) recDoneName(); const P = PREC.pan = { kind, id, back: back || null }, p = $('pfRecP'); p.hidden = false; p.dataset.kind = kind; const el = $('pfRecIn'); el.textContent = ''; el.scrollTop = 0;
  (kind === 'list' ? recList : kind === 'trim' ? recTrimUI : recSaveUI)(el, id, P).catch(e => { console.warn('연습 녹음 창', e); if (PREC.pan !== P) return; el.textContent = ''; el.append(recHead('열지 못했어요', '이 녹음을 읽을 수 없어요.')); });
  setTimeout(() => { const x = el.querySelector('.rc-x'); if (x && !p.hidden) x.focus({ preventScroll: true }); }, 30);
}
function recPanClose(all) { const P = PREC.pan; if (!P) return; recPlayStop(); PREC.pan = null; $('pfRecP').hidden = true; $('pfRecIn').textContent = ''; if (all !== true && P.back) recPanOpen(P.back.kind, P.back.id, P.back.back); else if (PREC.done) recGet(PREC.done.id).then(m => { if (!m) { PREC.done && ($('pfRecNm').value = PREC.done.name); recDoneHide(); } else if (PREC.done) { PREC.done = m; $('pfRecNm').value = m.name; } }).catch(() => {}); }
function recBtn(t, icon, cls, f, al) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + (cls || ''); b.innerHTML = icon ? IC(icon) : ''; if (t) b.append(tipNode('span', '', t)); if (al) b.setAttribute('aria-label', al); if (f) b.addEventListener('click', () => f(b)); return b; }
function recPlB(tag, id, t, cls, rng) { const b = recBtn(t, 'play', cls, () => { const r = rng ? rng() : []; recPlay(id, tag, r[0], r[1]); }, t || '들어보기'); b.dataset.rpl = tag; b.dataset.t = t || ''; return b; }
const recDiv = (cls, ...k) => { const d = document.createElement('div'); d.className = cls; d.append(...k); return d; };
function recHead(t, s) { const h = recDiv('pf-set-h', recDiv('', tipNode('h2', '', t), tipNode('p', '', s)), recBtn('', 'x', 'rc-x', recPanClose, '닫기')); h.firstChild.lastChild.id = 'pfRecSub'; return h; }
async function recList(el, id, P) {
  const L = (await recAll()).filter(m => !m.live); if (PREC.pan !== P) return;
  el.append(recHead('녹음 목록', '녹음은 이 기기의 브라우저 안에 있어요. 오래 둘 것은 파일로 저장하세요.')); const box = recDiv('rc-list'), here = () => ({ kind: 'list', back: PREC.pan && PREC.pan.back });
  if (!L.length) box.append(tipNode('p', 'rc-none', '아직 녹음이 없어요. 아래 막대 [● 녹음]을 누르면 시작해요.'));
  for (const m of L) {
    const nm = tipNode('b', '', m.name), sub = tipNode('small', '', `${recWhen(m.at)} · ${recMS(m.dur)} · ${recMB(m.size)}`), txt = recDiv('rc-txt', nm, sub), tag = tipNode('em', m.saved ? 'ok' : '', m.saved ? '파일로 저장함' : '이 기기에만');
    const sk = recDiv('rc-seek'), rg = document.createElement('input'); rg.type = 'range'; rg.min = 0; rg.max = Math.max(1, m.dur); rg.step = 0.1; rg.value = 0; rg.setAttribute('aria-label', '들을 자리'); sk.dataset.id = m.id; sk.hidden = true; sk.append(rg, tipNode('small', '', ''));
    rg.addEventListener('input', () => { sk.dataset.drag = '1'; pfT(sk.lastChild, `${recMS(+rg.value)} / ${recMS(m.dur)}`); }); rg.addEventListener('change', () => { delete sk.dataset.drag; if (PREC.pl && PREC.pl.id === m.id && PREC.au) PREC.au.currentTime = +rg.value; });
    const more = recDiv('rc-more', recBtn('이름 바꾸기', 'pencil', '', () => {
      const i = document.createElement('input'); i.type = 'text'; i.value = m.name; i.maxLength = 100; i.setAttribute('aria-label', '녹음 이름'); i.className = 'rc-in'; more.hidden = true; nm.replaceWith(i); i.focus(); i.select(); let fin = false;
      const end = ok => { if (fin) return; fin = true; if (ok) { nm.textContent = recRename(m, i.value); } i.replaceWith(nm); }; i.addEventListener('blur', () => end(true)); i.addEventListener('keydown', e => { if (e.key === 'Enter') end(true); else if (e.key === 'Escape') { e.stopPropagation(); end(false); } });
    }), recBtn('지우기', 'trash-2', '', async b => { if (!recSure(b)) return; recPlayStop(); try { await recDel(m.id); } catch (e) { pfToast('지우지 못했어요', 2200); return; } if (PREC.done && PREC.done.id === m.id) { PREC.done = null; $('pfRecDone').hidden = true; $('pf').classList.remove('pf-rdone'); } row.remove(); const i = L.indexOf(m); if (i >= 0) L.splice(i, 1); foot(); })); more.hidden = true;
    const row = recDiv('rc-row', recPlB('list ' + m.id, m.id, '', 'pf-pri rc-pl'), txt, tag, recDiv('rc-acts', recBtn('자르기', 'scissors', '', () => recPanOpen('trim', m.id, here())), recBtn('파일로 저장', 'download', '', () => recPanOpen('save', m.id, here())), recBtn('', 'ellipsis', 'rc-dots', b => { more.hidden = !more.hidden; b.setAttribute('aria-expanded', String(!more.hidden)); }, '이름 바꾸기·지우기')), sk, more); row.dataset.id = m.id; box.append(row);
  }
  const ft = tipNode('p', 'rc-foot', ''), foot = () => { ft.textContent = L.length ? `녹음 ${L.length}개 · ${recMB(L.reduce((a, m) => a + m.size, 0))}` : ''; }; foot(); el.append(box, ft); recPlUI();
}
// 소리 크기 그림: 칸(1초 20개) → 세로줄 n개
function recPath(pk, t0, t1, n, w) { let d = ''; const s = (t1 - t0) * REC_PK / n; for (let i = 0; i < n; i++) { const a = Math.floor(t0 * REC_PK + i * s), b = Math.max(a + 1, Math.ceil(t0 * REC_PK + (i + 1) * s)); let m = 0; for (let k = Math.max(0, a); k < b && k < pk.length; k++) if (pk[k] > m) m = pk[k]; const v = m / 255, h = Math.max(a >= 0 && a < pk.length ? 1 : 0, v * v * 0.6 * 46 + v * 0.4 * 46); if (h) d += `M${((i + 0.5) * w / n).toFixed(1)} ${(50 - h).toFixed(1)}V${(50 + h).toFixed(1)}`; } return d; }
const recSvg = (w, sw, al) => { const d = document.createElement('div'); d.innerHTML = `<svg role="img" aria-label="${al}" width="100%" height="100%" viewBox="0 0 ${w} 100" preserveAspectRatio="none"><path stroke="#5D6FC8" stroke-width="${sw}" fill="none"/></svg>`; return d.firstChild; };
async function recTrimUI(el, id, P) {
  el.append(recHead('앞뒤 자르기', '녹음을 여는 중이에요')); const F = await recFile(id); if (PREC.pan !== P) return;
  const D = F.dur, S = { a: 0, b: D, cur: -1 }, min = Math.min(1, D / 2); pfT('pfRecSub', `${F.m.name} · ${recMS(D)}`);
  const T = (F.m.takes || []).filter(t => t.b - t.a >= 3), chips = [], body = recDiv('rc-tb'); el.append(body);
  if (T.length) {
    const r = recDiv('rc-chips'); T.forEach((t, i) => { const b = document.createElement('button'); b.type = 'button'; b.append(tipNode('b', '', t.l), tipNode('small', '', `${recMS(t.a)}부터 · ${recMS(t.b - t.a)}`)); b.addEventListener('click', () => { S.a = Math.max(0, t.a - 2); S.b = Math.min(D, t.b + 3); S.cur = i; draw(); recPlayStop(); }); chips.push(b); r.append(b); });
    const h = tipNode('p', 'rc-h', '연주한 곳 '); h.append(tipNode('small', '', '누르면 그 부분만 골라져요 (숫자·글자는 마디와 연습 기호)')); body.append(recDiv('rc-tk', h, r));
  }
  const wv = recSvg(1020, 2, '녹음 전체의 소리 크기'), sh = [recDiv('rc-off l'), recDiv('rc-off r')], now = recDiv('rc-now'), wave = recDiv('rc-wave', wv, ...sh, now); now.hidden = true; wv.firstChild.setAttribute('d', recPath(F.pk, 0, D, 255, 1020));
  const set = (k, v) => { S[k] = k === 'a' ? Math.min(Math.max(0, v), S.b - min) : Math.max(Math.min(D, v), S.a + min); S.cur = -1; draw(); };
  const hd = {}; for (const k of ['a', 'b']) {
    const h = hd[k] = document.createElement('button'); h.type = 'button'; h.className = 'rc-hd'; h.setAttribute('role', 'slider'); h.setAttribute('aria-label', k === 'a' ? '시작 자리' : '끝 자리'); h.setAttribute('aria-valuemin', '0'); h.setAttribute('aria-valuemax', String(Math.round(D))); h.append(document.createElement('i')); let g = null;
    h.addEventListener('pointerdown', e => { const r = wave.getBoundingClientRect(); g = e.clientX - (r.left + S[k] / D * r.width); try { h.setPointerCapture(e.pointerId); } catch (x) {} recPlayStop(); });
    h.addEventListener('pointermove', e => { if (g == null) return; const r = wave.getBoundingClientRect(); set(k, (e.clientX - g - r.left) / r.width * D); }); for (const n of ['pointerup', 'pointercancel']) h.addEventListener(n, () => { g = null; });
    h.addEventListener('keydown', e => { const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (d) { e.preventDefault(); set(k, S[k] + d * (e.shiftKey ? 0.1 : 1)); } }); wave.append(h);
  }
  const ax = recDiv('rc-ax', ...[0, 0.25, 0.5, 0.75, 1].map(x => tipNode('small', '', recMS(D * x)))); body.append(recDiv('rc-w', wave, ax));
  const Z = {}, zs = recDiv('rc-zs'); for (const k of ['a', 'b']) {
    const t = tipNode('b', 'rc-t', ''), v = recSvg(500, 3, `${k === 'a' ? '시작' : '끝'} 앞뒤 5초의 소리 크기`), z = recDiv('rc-z ' + k, v, recDiv('rc-off'), document.createElement('i')), nb = ['−1초', '−0.1', '+0.1', '+1초'].map((l, i) => recBtn(l, '', '', () => { set(k, Math.round((S[k] + [-1, -0.1, 0.1, 1][i]) * 10) / 10); recPlayStop(); }, `${k === 'a' ? '시작' : '끝'} ${l}`));
    Z[k] = { t, p: v.firstChild }; zs.append(recDiv('rc-zc', recDiv('rc-zh', tipNode('b', '', k === 'a' ? '시작' : '끝'), t, tipNode('small', '', '앞뒤 5초 크게')), z, recDiv('rc-nb', ...nb), recPlB('trim ' + k, id, k === 'a' ? '시작부터 들어보기' : '끝나기 3초 전부터 들어보기', 'rc-lis', () => k === 'a' ? [S.a, S.b] : [Math.max(S.a, S.b - 3), S.b])));
  } body.append(zs);
  const len = tipNode('b', '', ''), go = recBtn('자른 것 저장', 'scissors', 'pf-pri', async b => {
    if (b.disabled) return; b.disabled = true; recPlayStop(); const back = PREC.pan && PREC.pan.back;
    try { const m = await recTrim(id, S.a, S.b); if (PREC.pan === P) recPanOpen('save', m.id, back && back.kind === 'list' ? back : { kind: 'list' }); pfToast('자른 것을 목록에 저장했어요 — 원본은 그대로예요', 2500); }
    catch (e) { console.warn('자르기', e); b.disabled = false; pfToast(/Quota/.test(e && e.name) ? '기기에 자리가 모자라 저장하지 못했어요' : '자르지 못했어요 — 원본은 그대로예요', 3500); }
  }); el.append(recDiv('rc-f', recDiv('rc-ft', len, tipNode('small', '', `원본 ${recMS(D)} 녹음은 그대로 두고, 자른 것을 새로 저장해요`)), recBtn('처음대로', 'rotate-ccw', '', () => { S.a = 0; S.b = D; S.cur = -1; draw(); recPlayStop(); }), go));
  function draw() {
    const A = S.a / D * 100, B = S.b / D * 100; hd.a.style.left = A + '%'; hd.b.style.left = B + '%'; sh[0].style.width = A + '%'; sh[1].style.width = (100 - B) + '%';
    for (const k of ['a', 'b']) { pfT(Z[k].t, recM1(S[k])); Z[k].p.setAttribute('d', recPath(F.pk, S[k] - 5, S[k] + 5, 100, 500)); hd[k].setAttribute('aria-valuenow', String(Math.round(S[k]))); hd[k].setAttribute('aria-valuetext', recM1(S[k])); }
    pfT(len, `남는 길이 ${recMS(S.b - S.a)} · ${recMB(F.m.size * (S.b - S.a) / D)}`); chips.forEach((c, i) => c.setAttribute('aria-pressed', String(i === S.cur)));
  } draw(); window.__recTrim = { S, set };   // 시험용
}
async function recSaveUI(el, id, P) {
  const m = await recGet(id); if (PREC.pan !== P) return; if (!m) throw new Error('없는 녹음'); const cut = /_자름/.test(m.name);
  const i = document.createElement('input'); i.type = 'text'; i.id = 'pfRecFn'; i.className = 'rc-in big'; i.value = m.name; i.maxLength = 100; const lb = tipNode('label', 'rc-h', '파일 이름'); lb.setAttribute('for', 'pfRecFn'); const ext = tipNode('b', 'rc-ext', '.' + m.ext);
  const dl = recBtn('이 기기에 파일로 저장', 'download', 'pf-pri rc-big', () => act(false)), sh = recBtn('카톡·메일로 보내기', 'share', 'rc-big', () => act(true)); dl.disabled = sh.disabled = true; sh.hidden = true;
  el.append(recHead('파일로 저장', `${cut ? '자른 녹음' : '원본 녹음'} · ${recMS(m.dur)} · ${recMB(m.size)}`), recDiv('rc-sv', lb, recDiv('rc-fn', i, ext), tipNode('p', '', '곡_악기_날짜_시각으로 미리 넣어 둬요. 고쳐도 돼요.')), recDiv('rc-2', dl, sh));
  const F = await recFile(id); if (PREC.pan !== P) return; ext.textContent = '.' + F.ext; const file = () => new File([F.blob], (recClean(i.value) || m.name) + '.' + F.ext, { type: F.blob.type });
  dl.disabled = sh.disabled = false; try { sh.hidden = !(navigator.share && navigator.canShare && navigator.canShare({ files: [file()] })); } catch (e) {}
  const done = t => { const nm = recRename(m, i.value); recGet(id).then(x => { if (x) { x.saved = true; x.name = nm; return recPutMeta(x); } }).catch(() => {}).then(() => { if (PREC.pan === P) recPanClose(); }); pfToast(t, 2200); };
  function act(send) {
    const f = file();
    if (!send) { const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 120000); done('파일로 저장했어요'); return; }
    navigator.share({ files: [f], title: f.name }).then(() => done('보냈어요'), e => { if (e && e.name !== 'AbortError') pfToast('보내지 못했어요 — 파일로 저장한 뒤 보내 주세요', 3000); });
  }
}
// 연주모드 나가기: 녹음 중이면 저장하고 나감
function recLeave() { recPlayStop(); recPanClose(true); recDoneHide(); recNoteOff(); if (PREC.r) recStop('exit'); recFileDrop(); }
// 자판: 창이 열려 있으면 쪽을 넘기지 않음(Esc = 닫기)
function recKey(ev) {
  if (!$('pfRecP').hidden) { if (ev.key === 'Escape') { ev.preventDefault(); recPanClose(); } return true; }
  if (PREC.done && ev.key === 'Escape') { ev.preventDefault(); recDoneHide(); return true; } return false;
}
// 악보만 보기·앱 연주에서 녹음 중 마이크가 빠졌을 때 [마이크 다시]
async function recMicAgain() {
  const R = PREC.r; if (!R || PREC.busy) return; PREC.busy = true;
  try { const st = await pfGetMic(true); if (PREC.r !== R) { st.getTracks().forEach(t => t.stop()); return; } const o = R.st; recSegEnd(R); R.st = st; o.getTracks().forEach(t => t.stop()); recTick(); } catch (e) { pfToast('마이크를 쓰지 못했어요 — 연결·허락을 확인하고 다시 눌러 주세요', 3500); } finally { PREC.busy = false; }
}
$('pfRec').addEventListener('click', recTap1);
$('pfRecGo').addEventListener('click', () => recStart());
$('pfRecEnd').addEventListener('click', () => recStop('user'));
for (const b of document.querySelectorAll('.pf-recl')) b.addEventListener('click', () => recPanOpen('list'));
$('pfRecDoneX').addEventListener('click', recDoneHide);
$('pfRecNm').addEventListener('change', recDoneName);
$('pfRecNm').addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); ev.target.blur(); } });
$('pfRecPl').addEventListener('click', () => { if (PREC.done) recPlay(PREC.done.id, 'done'); });
$('pfRecCut').addEventListener('click', () => { if (PREC.done) recPanOpen('trim', PREC.done.id); });
$('pfRecSave').addEventListener('click', () => { if (PREC.done) recPanOpen('save', PREC.done.id); });
$('pfRecP').addEventListener('pointerdown', ev => { if (ev.target === $('pfRecP')) recPanClose(); });
$('pfRecOn').addEventListener('change', () => { PF.recBtn = $('pfRecOn').checked; pfSave(); recUI(); });
$('pfRecAuto').addEventListener('change', () => { PF.recAuto = $('pfRecAuto').checked; pfSave(); });
document.addEventListener('visibilitychange', recVis);
window.addEventListener('pagehide', () => { try { if (PREC.r && PREC.r.seg) PREC.r.seg.mr.requestData(); } catch (e) {} });
window.__rec = { REC: PREC, start: recStart, stop: recStop, all: recAll, load: recLoad, file: recFile, trim: recTrim, open: recPanOpen, t: () => PREC.r ? recT(PREC.r) : -1, tick: recTick };   // 시험용
