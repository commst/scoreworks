const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js) — 맥 등은 SW_ROOT로 바꿈
// 453번: 연주모드 깊은 점검 — 두 오선 악기(가야금)를 한 악기로(파트보만 연 경우·내 악기·혼자 연습·보는 악보) · 듣는 기준이 다음 곡에 남지 않음 · 메모 쓰는 동안 앱 연주 멈춤 · 반쪽 화면에서 앞쪽 ·
//   악보만 보기 [처음부터]·보는 악보 바꾸기 · 넘겨 보던 쪽을 화면 돌려도 그대로 · Esc 두 번 · 손 잠금 중 기다림 · 소리 만드는 중 표시와 그만두기
// node test/pwperform25.cjs [조각 이름…] — 샘플: 프론티어 총보 9203ad49·가야금 4cd2237f·해금 348383a3, 달빛항해 총보 6a8c363c·해금 d74e426b. 조각은 서로 따로라 함께 돌림
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const SM = __SWR + '/samples/', html = process.env.HTML || 'dist/index.html';
let bad = 0; const errs = [], ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
let B, N = 0;
const pick = pre => { const t = `/tmp/pick-${pre}-25-${process.pid}-${++N}.pdf`; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
const load = async (p, pre) => { await p.evaluate(() => { document.getElementById('fileInfo').textContent = ''; }); const t = pick(pre); await p.setInputFiles('#pdfInput', t); await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(700); fs.unlinkSync(t); };
const open = async (pre, perf, vp = { width: 820, height: 1180 }) => {
  const ctx = await B.newContext({ viewport: vp, hasTouch: true, permissions: ['microphone'] }), p = await ctx.newPage();
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(o => { window.__pfNoFs = 1; localStorage.setItem('hapju-tips-test', '1'); localStorage.setItem('hapju-perform', JSON.stringify({ v: 2, ...o })); }, perf);
  await p.goto('file://' + path.resolve(html)); await p.waitForFunction(() => window.__appReady === 'ok'); await load(p, pre); return p; };
const enter = async p => { await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.on && window.__pf.PF.V && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 90000 }); await p.waitForTimeout(300); };
const ready = p => p.waitForFunction(() => window.__pf.PF.mst === 'tap' && window.__pf.PF.trk && !window.__pf.PF.refBusy, null, { timeout: 180000 });
const mute = p => p.evaluate(() => { const P = window.__pf.PF; P.mic.sp.onaudioprocess = null; P.mic.t = 1e15; });   // 가짜 마이크 삐 소리는 듣지 않음
const S = p => p.evaluate(() => { const P = window.__pf.PF, o = window.__pf.order(), k = P.pos ? o[P.pos.i] : null, s = P.view && P.view.slots[0], pg = document.querySelector('#pfStage .pf-pg'), st = document.getElementById('pfStage'), r = pg && pg.getBoundingClientRect(), t = st.getBoundingClientRect();
  return { on: P.on, st: P.mst, i: P.pos ? P.pos.i : -1, bar: k != null ? window.__st.bars[k].number : 0, page: s ? s.page : -1, half: s && s.half ? s.half.next : null, mk: [...document.querySelectorAll('#pfStage .pf-mk')].filter(e => e.getClientRects().length).length, chip: document.getElementById('pfMicTxt').textContent, btn: document.getElementById('pfPlay').hidden ? '' : document.getElementById('pfPlay').textContent, toast: document.getElementById('pfToast').hidden ? '' : document.getElementById('pfToast').textContent, playing: window.__st.playing, over: r ? Math.round(Math.max(r.bottom - t.bottom, t.top - r.top)) : 999, fill: r ? +(Math.max(r.height / t.height, r.width / t.width)).toFixed(2) : 0 }; });
const lists = p => p.evaluate(() => { window.__pf.setOpen(true); const o = id => { const e = document.getElementById(id); return e ? [...e.options].map(x => x.textContent.trim()) : []; }; const r = { my: o('pfMy'), other: o('pfHearOther'), look: o('pfLookSel'), hear: [...document.querySelectorAll('#pfHear b')].map(x => x.textContent), pdf: [...document.querySelectorAll('#pfLook input')].filter(x => x.value.startsWith('pdf:')).map(x => x.value), note: document.getElementById('pfHearNote').textContent }; window.__pf.setOpen(false); return r; });
const tapBar = (p, n) => p.evaluate(n => { const P = window.__pf.PF, k = window.__st.bars.findIndex(b => b.number === n), r = P.V.rects[k], h = [...document.querySelectorAll('#pfStage .pf-pg')].find(d => +d.dataset.page === r.page), b = h.getBoundingClientRect(), v = P.vps.get(r.page); return { x: b.left + (r.x0 + r.x1) / 2 / v.w * b.width, y: b.top + (r.y0 + r.y1) / 2 / v.h * b.height }; }, n).then(q => p.mouse.click(q.x, q.y));
const dup = a => a.filter((x, i) => a.indexOf(x) !== i);
const T = {
  // 가야금 파트보만(오선 둘): 파트보만 연 경우로 — 듣는 방법·반쪽 넘기기·쉼. 합주 소리로 따라감
  async gyPart() {
    const [p, s] = await Promise.all([open('4cd2237f', { src: 'mic', two: false }), open('9203ad49', { src: 'hand' })]); await enter(p); await ready(p); await mute(p);
    const a = await p.evaluate(() => { const R = window.__pf.PF.ref.R; return { n: window.__st.lineIds.length, part: !!R.part, hear: window.__pf.PF.hear, my: (window.__pf.myKeys() || []).length }; }), l = await lists(p);
    ok(a.n === 2 && a.part && a.my === 2 && a.hear !== 'all', `가야금 파트보(오선 ${a.n}): 파트보만 연 경우로 들음(내 악기 줄 ${a.my})`); ok(l.hear.length === 1 && /가야금/.test(l.hear[0]) && /파트보만/.test(l.note), `듣는 기준 하나 — ${l.hear.join(' / ')}`);
    await ready(p); const F = await import(require('url').pathToFileURL(path.resolve('src/perform-follow.js')).href), r = await s.evaluate(() => window.__pf.build({ speed: 95 }));
    const u = Buffer.from(r.b64, 'base64'), dv = new DataView(u.buffer, u.byteOffset, u.length), ch = dv.getUint16(22, true), sr = dv.getUint32(24, true), t0 = r.barTimes.find(x => x.number === 13).abs, y = new Float32Array(Math.round(62 * sr));
    for (let i = 0; i < y.length; i++) { y[i] = (Math.random() - 0.5) * 2e-4; const q = i - 2 * sr + Math.round(t0 * sr); if (i >= 2 * sr && 44 + 2 * ch * (q + 1) <= u.length) { let v = 0; for (let c = 0; c < ch; c++) v += dv.getInt16(44 + 2 * (q * ch + c), true); y[i] += v / 32768 / ch; } }
    const x = F.pfResampler(sr).push(y), log = await p.evaluate(async b64 => { const P = window.__pf.PF, st = window.__st, u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), x = new Float32Array(u.buffer), L = P.mic.live, log = []; window.__pf.from(st.bars.findIndex(b => b.number === 13)); let n = 0;
      for (let i = 0; i < x.length; i += 800) { for (const f of L.push(x.subarray(i, i + 800))) { n++; window.__pf.frame(f, L); if (n % 10 === 0) log.push([n * 0.05, st.bars[P.ref.ord[P.pos.i]].number + P.pos.f, P.mst]); } if (i % 80000 === 0) await new Promise(r => setTimeout(r, 0)); } return log; }, Buffer.from(x.buffer, x.byteOffset, x.byteLength).toString('base64'));
    const bt = r.barTimes, tr = t => { let i = bt.length - 1; while (i > 0 && bt[i].abs > t) i--; return bt[i].number + (t - bt[i].abs) / ((bt[i + 1] || { abs: r.total }).abs - bt[i].abs); }, L = log.filter(q => q[0] > 8), g = L.filter(q => Math.abs(q[1] - tr(t0 + q[0] - 2.05)) < 1).length;
    ok(g >= L.length * 0.95, `합주 소리로 60초: 1마디 안 ${g}/${L.length}(끝 ${L[L.length - 1][1].toFixed(1)}마디)`);
  },
  // 총보: 가야금은 어디서나 하나, 두 오선 모두
  async gyScore() {
    const p = await open('9203ad49', { src: 'hand', two: false }); await enter(p); await p.evaluate(() => { document.querySelector('#pfSrc [data-src="beat"]').click(); });
    const l = await lists(p); console.log('내 악기', l.my.join(' ')); ok(l.my.filter(x => /^가야금/.test(x)).length === 1 && !dup(l.my).length, "'내 악기'에 가야금 하나"); ok(!dup(l.other).length && !dup(l.look).length, "'혼자 연습'·'총보에서 뽑기'에 같은 이름이 두 번 없음");
    const up = await p.evaluate(() => { const L = window.__st.lineList, x = L.find(l => /^가야금.*\(윗줄\)/.test(l.label)); return x ? [String(x.id), String(L[L.indexOf(x) + 1].id)] : null; });
    const low = await p.evaluate(up => { const o = window.__pf.order(), b = window.__st.bars; return o.findIndex(k => b[k].events.some(e => String(e.line) === up[1]) && !b[k].events.some(e => String(e.line) === up[0])); }, up);
    const q = await p.evaluate(({ up, low }) => { const s = document.getElementById('pfMy'); s.value = up[0]; s.dispatchEvent(new Event('change', { bubbles: true })); return { my: window.__pf.myKeys(), v: s.value, rest: low >= 0 ? window.__pf.restAt(low) : null }; }, { up, low });
    ok(q.my.length === 2 && q.v === up[0] && low >= 0 && !q.rest, `내 악기 = 가야금 두 줄, 아랫줄만 치는 마디(순서 ${low})는 쉼이 아님`);
    await p.evaluate(() => window.__pf.look('prn:가야금')); await p.waitForFunction(() => window.__pf.PF.V && window.__pf.PF.V.kind === 'prn' && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 60000 }); await p.waitForTimeout(400);
    const v = await p.evaluate(() => { const V = window.__pf.PF.V; return { keys: V.keys, many: V.many, mk: Math.max(...V.rects.filter(Boolean).map(r => r.mk.length)), radio: (document.querySelector('#pfLook input:checked') || {}).value }; });
    ok(v.keys && v.keys.length === 2 && v.mk === 2 && !v.many && v.radio === 'prn', `총보에서 가야금 뽑기: 두 오선(마커 ${v.mk}개)`);
    // 함께 올린 가야금 파트보도 '내 파트보'로
    await p.evaluate(() => window.__pf.exit(true)); const t = pick('4cd2237f'); await p.setInputFiles('#extraInput', t); await p.waitForFunction(() => (window.__st.extras || []).length === 1 && document.getElementById('loadProg').hidden, null, { timeout: 90000 }); await p.waitForTimeout(800); fs.unlinkSync(t);
    await enter(p); const l2 = await lists(p); ok(l2.pdf.length === 1, `함께 올린 가야금 파트보가 '보는 악보'에(${l2.pdf.join()})`);
    if (l2.pdf.length) { await p.evaluate(v => window.__pf.look(v), l2.pdf[0]); await p.waitForFunction(() => window.__pf.PF.V && window.__pf.PF.V.kind === 'pdf' && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 60000 }); ok(await p.evaluate(() => Math.max(...window.__pf.PF.V.rects.filter(Boolean).map(r => r.mk.length)) === 2), '그 파트보로 보면 마커도 두 오선'); }
  },
  // 듣는 기준·내 악기 목록이 다음 곡에 남지 않음
  async next() {
    const p = await open('9203ad49', { src: 'hand' }); await enter(p); const a = await p.evaluate(() => { window.__pf.hear('2'); window.__pf.setOpen(true); const r = window.__pf.PF.hear; window.__pf.setOpen(false); return r; }); await p.evaluate(() => window.__pf.exit(true));
    await enter(p); ok(a === '2' && await p.evaluate(() => window.__pf.PF.hear) === '2', '같은 곡에 다시 들어가면 고른 듣는 기준 그대로'); await p.evaluate(() => window.__pf.exit(true));
    await load(p, '6a8c363c'); await enter(p); ok(await p.evaluate(() => window.__pf.PF.hear) === 'all', "다른 곡을 열면 '혼자 연습'이 남지 않고 합주로"); await p.evaluate(() => document.querySelector('#pfSrc [data-src="beat"]').click());
    const m = await p.evaluate(() => [...document.getElementById('pfMy').options].slice(1).map(o => [o.textContent, (window.__st.lineList.find(l => String(l.id) === o.value) || {}).label])); ok(m.length > 5 && m.every(([a, b]) => a.replace(/ \d$/, '') === b.replace(/\s*\(.*?\)/g, '')), `'내 악기' 이름이 새 곡 것(${m.slice(0, 4).map(x => x[0]).join(' ')}…)`);
    await p.evaluate(() => { window.__pf.exit(true); window.__st.lineCfg['0'].rename = '새이름'; }); await enter(p); ok(await p.evaluate(() => [...document.getElementById('pfMy').options].some(o => o.textContent === '새이름')), '줄 이름을 고치면 목록도');
  },
  // 앱 연주: 소리 만드는 중 표시·그만두기 · 메모 쓰는 동안 멈춤 · Esc 두 번
  async play() {
    const p = await open('348383a3', { src: 'play', two: false }); await enter(p); const btn = () => p.evaluate(() => document.getElementById('pfPlay').click());
    await btn(); await p.waitForTimeout(250); const a = await S(p); ok(/준비 중 \d+%/.test(a.chip) && a.btn === '그만', `소리를 만드는 동안 '${a.chip}' · 단추 '${a.btn}'`); await btn(); await p.waitForTimeout(200); const b = await S(p); await p.waitForTimeout(6000); const c = await S(p); ok(b.chip === '앱 연주' && b.btn === '재생' && !c.playing, `그만두면 다 만든 뒤에도 시작하지 않음('${b.chip}')`);
    await btn(); await p.waitForFunction(() => window.__st.playing, null, { timeout: 60000 }); await p.waitForTimeout(1500); await p.evaluate(() => window.__pf.memo(true)); await p.waitForTimeout(300); const d = await S(p); await p.waitForTimeout(1500); const e = await S(p); ok(!d.playing && e.i === d.i && e.btn === '', '메모를 쓰는 동안 앱 연주가 멈춤');
    await p.evaluate(() => window.__pf.memo(false)); await p.waitForTimeout(300); const f = await S(p); ok(/이어서/.test(f.toast) && f.btn === '재생', `메모를 마치면 '${f.toast}'`); await btn(); await p.waitForTimeout(700); const g = await S(p); ok(g.playing && Math.abs(g.i - d.i) <= 1, `멈춘 곳(${d.bar}마디)부터 이어서 ${g.bar}마디`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(150); const h = await S(p); ok(h.on && h.playing && /한 번 더/.test(h.toast), 'Esc 한 번: 나가지 않고 한 번 더 안내'); await p.keyboard.press('Escape'); await p.waitForTimeout(400); const z = await S(p); ok(!z.on && !z.playing, 'Esc 두 번: 나감');
  },
  // 쪽: 반쪽 화면에서 앞쪽 · 넘겨 보던 쪽을 화면 돌려도 · [쪽 보기]·[반쪽]
  async pages() {
    const p = await open('d74e426b', { src: 'beat', two: false, half: true }); await enter(p);
    const half = await p.evaluate(() => { const o = window.__pf.order(); for (let i = 0; i < o.length; i++) { window.__pf.setPos(i, 0.5); const s = window.__pf.PF.view.slots[0]; if (s.half && s.page > 0) return i; } return -1; }); const a = await S(p); await p.evaluate(() => window.__pf.turn(-1)); const b = await S(p); ok(half >= 0 && a.half != null && b.page === a.page && b.half == null, `반쪽 화면(${a.half + 1}·${a.page + 1}쪽)에서 앞쪽 → ${b.page + 1}쪽 통째로`);
    await p.evaluate(i => { window.__pf.setPos(0, 0); window.__pf.setPos(i, 0.5); }, half); const a2 = await S(p); await p.evaluate(() => window.__pf.turn(1)); const b2 = await S(p); ok(b2.page === a2.half || a2.half == null, `다음 → ${b2.page + 1}쪽 통째로`);
    await p.evaluate(() => { window.__pf.setPos(0, 0); window.__pf.turn(1); }); await p.waitForTimeout(300); const c = await S(p); await p.setViewportSize({ width: 1180, height: 820 }); await p.waitForTimeout(600); const d = await S(p); ok(c.page === 1 && d.page === 1 && d.over <= 1 && d.fill > 0.98, `넘겨 보던 2쪽: 화면을 돌려도 2쪽, 화면에 맞음(넘침 ${d.over}px)`);
    await p.evaluate(() => document.querySelector('#pfView button[data-two="true"]').click()); await p.waitForTimeout(400); const e = await S(p); await p.evaluate(() => document.querySelector('#pfView button[data-two="false"]').click()); await p.waitForTimeout(300); const f = await S(p); ok(e.page === 1 && f.page === 1, '[쪽 보기]를 바꿔도 보던 쪽'); await p.evaluate(() => document.getElementById('pfHalf').click()); await p.waitForTimeout(300); ok((await S(p)).page === 1, '[반쪽 먼저]를 바꿔도 보던 쪽');
  },
  // 악보만 보기: [처음부터] = 첫 쪽만(마커 없음), 보는 악보를 바꿔도 보던 곳
  async hand() {
    const p = await open('9203ad49', { src: 'hand', two: false }); await enter(p); for (let i = 0; i < 14; i++) await p.evaluate(() => window.__pf.turn(1)); await p.waitForTimeout(200); const a = await S(p), k0 = await p.evaluate(() => window.__pf.PF.V.rects.findIndex(r => r && r.page === window.__pf.PF.view.slots[0].page));
    await p.evaluate(() => window.__pf.look('prn:해금')); await p.waitForFunction(() => window.__pf.PF.V && window.__pf.PF.V.kind === 'prn' && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 60000 }); await p.waitForTimeout(400);
    const q = await p.evaluate(k => ({ at: window.__pf.PF.V.rects[k].page, now: window.__pf.PF.view.slots[0].page, pos: window.__pf.PF.pos }), k0); ok(a.page > 5 && q.at > 0 && q.now === q.at && !q.pos, `보는 악보를 해금으로 바꿔도 보던 마디가 있는 ${q.now + 1}쪽`);
    await p.evaluate(() => document.getElementById('pfRestart').click()); await p.waitForTimeout(400); const c = await S(p); ok(c.page === 0 && c.mk === 0 && c.i === -1 && !/따라/.test(c.toast), `[처음부터]: 1쪽, 마커 ${c.mk}개`);
    await p.evaluate(() => window.__pf.turn(1)); await p.setViewportSize({ width: 1180, height: 820 }); await p.waitForTimeout(600); const d = await S(p); ok(d.page >= 1 && d.mk === 0, '그 뒤 화면을 돌려도 보던 쪽');
  },
  // 손 잠금: 소리를 기다리거나 저절로 멈춘 동안 스친 것은 받지 않음, [손 잠금]을 푼 5초·[멈춤] 뒤·시작할 마디 고를 때는 받음. Esc도 두 번
  async lock() {
    const p = await open('348383a3', { src: 'mic', two: false, lock: true }); await enter(p); await ready(p); await mute(p); const ns = await p.evaluate(() => { const P = window.__pf.PF, w = P.vps.get(0).w; return window.__st.bars.filter((b, k) => { const r = P.V.rects[k]; if (!r || r.page !== 0) return false; const x = (r.x0 + r.x1) / 2 / w; return x > 0.32 && x < 0.68; }).slice(2, 5).map(b => b.number); });
    await tapBar(p, ns[0]); await p.waitForTimeout(150); const a = await S(p); ok(a.bar === ns[0] && a.st === 'wait', `손 잠금이어도 시작할 마디는 고름(${a.bar}마디)`); await p.waitForTimeout(700);
    await tapBar(p, ns[0]); await p.waitForTimeout(150); const b = await S(p); await p.waitForTimeout(700); await tapBar(p, ns[1]); await p.waitForTimeout(150); const c = await S(p); ok(b.st === 'wait' && c.st === 'wait' && c.bar === ns[0] && /손 잠금/.test(c.toast), `기다리는 동안 닿아도 그대로(${c.bar}마디) — '${c.toast}'`);
    await p.evaluate(() => document.getElementById('pfLock').click()); await tapBar(p, ns[1]); await p.waitForTimeout(150); const d = await S(p); ok(d.bar === ns[1], '[손 잠금]을 누른 5초 동안은 바꿀 수 있음'); await p.evaluate(() => document.getElementById('pf').classList.remove('pf-lko'));
    await p.evaluate(() => { window.__pf.PF.hp = false; window.__pf.status('pause'); }); await p.waitForTimeout(700); await tapBar(p, ns[2]); await p.waitForTimeout(150); const e = await S(p); ok(e.bar === ns[1] && e.st === 'pause', '저절로 멈춘 동안 닿아도 그대로'); await p.evaluate(() => window.__pf.hold(true)); await p.waitForTimeout(700); await tapBar(p, ns[2]); await p.waitForTimeout(150); ok((await S(p)).bar === ns[2], '[멈춤]을 누른 뒤에는 받음');
    await p.evaluate(() => window.__pf.goNow()); await p.keyboard.press('Escape'); await p.waitForTimeout(150); const f = await S(p); await p.keyboard.press('Escape'); await p.waitForTimeout(300); ok(f.on && !(await S(p)).on, '따라가는 중 Esc는 두 번');
  },
};
(async () => {
  B = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const w = process.argv.slice(2), L = w.length ? w : Object.keys(T); await Promise.all(L.map(k => T[k]().catch(e => ok(false, `${k}: ${e.message.split('\n')[0]}`))));
  ok(!errs.length, `화면 오류 ${errs.length}`); await B.close(); console.log(bad ? `== 실패 ${bad}` : '== 모두 통과'); process.exit(bad ? 1 : 0);
})();
