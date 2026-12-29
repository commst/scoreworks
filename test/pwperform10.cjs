const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 417번: 연주모드 소리 듣고 — 시작할 마디를 짚어 시작(안내 카드) · 짚은 순간부터 빠르기대로 + 소리로 보정(소리로는 마커가 뒤로 가지 않음)
//        · [멈춤]→[이어서]·설정 닫기·처음부터도 늘 시작할 마디 안내 · 옆으로 밀어 쪽 넘김(메모·옆으로 굴리는 확대 중엔 아님) · 막대가 숨어도 [멈춤]·[설정]·[끝내기]
// node test/pwperform10.cjs [총보 접두어=9203ad49] [그림 접두어]   — 앱이 만든 합주 소리(40초)를 가짜 마이크로 들려줌, 휴대폰(iPhone 13) 손가락
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path');
const [preS = '9203ad49', shot = ''] = process.argv.slice(2), SM = __SWR + '/samples/';
const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
async function open(b, ctxo, pre, perf) {
  const ctx = await b.newContext({ ...ctxo }); const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => { p.errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(o => { window.__pfNoFs = 1; localStorage.setItem('hapju-tips-test', '1'); localStorage.setItem('hapju-perform', JSON.stringify(o)); }, perf);
  await p.goto('file://' + path.resolve('dist/index.html')); await p.waitForFunction(() => window.__appReady === 'ok');
  await p.setInputFiles('#pdfInput', pick(pre));
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(800);
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  return p;
}
const enter = async p => { await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.on && window.__pf.PF.V && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 90000 }); await p.waitForTimeout(300); };
const vis = (p, id) => p.evaluate(id => { const e = document.getElementById(id); return !!e && !e.hidden && !!e.offsetParent; }, id);
const snap = p => p.evaluate(() => { const P = window.__pf.PF, k = P.pos ? window.__pf.order()[P.pos.i] : null; return { st: P.mst, bar: k != null ? window.__st.bars[k].number : 0, i: P.pos ? P.pos.i + P.pos.f : 0, page: P.view ? P.view.slots[0].page : -1, chip: document.getElementById('pfMicTxt').textContent, tap: !document.getElementById('pfTap').hidden, pause: !document.getElementById('pfPause').hidden, hp: P.hp }; });
// 마디(번호 n)의 화면 자리(가운데)
const barXY = (p, n, fy = 0.12) => p.evaluate(([n, fy]) => { const P = window.__pf.PF, k = window.__st.bars.findIndex(b => b.number === n), r = P.V.rects[k]; if (!r) return null;
  const host = [...document.querySelectorAll('#pfStage .pf-pg')].find(d => +d.dataset.page === r.page), vp = P.vps.get(r.page); if (!host || !vp) return null; const b = host.getBoundingClientRect();
  return { x: b.left + (r.x0 + r.x1) / 2 / vp.w * b.width, y: b.top + (r.y0 + (r.y1 - r.y0) * fy) / vp.h * b.height }; }, [n, fy]);
// 보이는 쪽의 마디 번호들(연주 순서 아닌 악보 순서)
const visBars = p => p.evaluate(() => { const P = window.__pf.PF, pg = new Set(P.view.slots.map(s => s.page)); return window.__st.bars.map((b, k) => ({ n: b.number, r: P.V.rects[k] })).filter(x => x.r && pg.has(x.r.page)).map(x => x.n); });
const barsHidden = p => p.evaluate(() => !document.getElementById('pf').classList.contains('pf-bars'));
(async () => {
  // 가짜 마이크 소리: 앱이 만든 합주 소리 40초
  const b1 = await chromium.launch();
  let p = await open(b1, { viewport: { width: 1280, height: 800 } }, preS, { v: 2, src: 'hand' });
  const B = await p.evaluate(() => window.__pf.build()); await b1.close();
  const buf = Buffer.from(B.b64, 'base64'); let o = 12, fmt = null, data = null;
  while (o < buf.length - 8) { const id = buf.toString('ascii', o, o + 4), n = buf.readUInt32LE(o + 4); if (id === 'fmt ') fmt = { ch: buf.readUInt16LE(o + 10), sr: buf.readUInt32LE(o + 12) }; if (id === 'data') { data = buf.subarray(o + 8, o + 8 + n); break; } o += 8 + n + (n & 1); }
  const fb = fmt.ch * 2, body = data.subarray(0, 40 * fmt.sr * fb);
  const hd = Buffer.alloc(44); hd.write('RIFF', 0); hd.writeUInt32LE(36 + body.length, 4); hd.write('WAVEfmt ', 8); hd.writeUInt32LE(16, 16); hd.writeUInt16LE(1, 20); hd.writeUInt16LE(fmt.ch, 22); hd.writeUInt32LE(fmt.sr, 24); hd.writeUInt32LE(fmt.sr * fb, 28); hd.writeUInt16LE(fb, 32); hd.writeUInt16LE(16, 34); hd.write('data', 36); hd.writeUInt32LE(body.length, 40);
  const wav = '/tmp/pf-tap.wav'; fs.writeFileSync(wav, Buffer.concat([hd, body]));
  const b2 = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + wav + '%noloop'] });
  p = await open(b2, { ...devices['iPhone 13'], permissions: ['microphone'] }, preS, { v: 2, src: 'hand' });
  const cdp = await p.context().newCDPSession(p);
  const swipe = async (x0, y0, x1, y1) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] }); for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / 8, y: y0 + (y1 - y0) * i / 8 }] }); await p.waitForTimeout(25); } await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(350); };
  await enter(p); await p.evaluate(() => window.__pf.ensureRef());
  // ── 위 막대가 숨어도 아래 막대(421번 — 직접 넘기기에서도 [설정]·[나가기])
  await p.waitForTimeout(4000);
  ok(await barsHidden(p) && await vis(p, 'pfBar') && await vis(p, 'pfSetBtn') && await vis(p, 'pfExit') && !(await vis(p, 'pfPlay')), '위 막대가 숨어도 아래 막대에 [설정]·[나가기](직접 넘기기는 [멈춤] 없음)');
  if (shot) await p.screenshot({ path: shot + '_mini.png' });
  // ── 옆으로 밀기 = 쪽 넘김
  let s = await snap(p); const pg0 = s.page;
  await swipe(300, 420, 80, 430); let s2 = await snap(p); ok(s2.page === pg0 + 1, `왼쪽으로 밀기 → 다음 쪽(${pg0 + 1} → ${s2.page + 1}쪽)`);
  await swipe(80, 420, 300, 410); s2 = await snap(p); ok(s2.page === pg0, `오른쪽으로 밀기 → 앞 쪽(${s2.page + 1}쪽)`);
  await swipe(200, 300, 230, 600); s2 = await snap(p); ok(s2.page === pg0, `위아래로 끌기는 넘기지 않음(${s2.page + 1}쪽)`);
  await p.evaluate(() => window.__pf.memo(true)); await p.waitForTimeout(200);
  await swipe(300, 420, 80, 430); s2 = await snap(p); ok(s2.page === pg0, `메모·펜 쓰는 중에는 밀어도 넘기지 않음(${s2.page + 1}쪽)`);
  await p.evaluate(() => window.__pf.memo(false)); await p.waitForTimeout(200);
  await p.evaluate(() => window.__pf.zoom('free', 2.5)); await p.waitForTimeout(700);
  const zx = await p.evaluate(() => { const st = document.getElementById('pfStage'); return { sw: st.scrollWidth, cw: st.clientWidth, top: st.scrollTop }; });
  await swipe(300, 420, 80, 430); const zx2 = await p.evaluate(() => document.getElementById('pfStage').scrollTop);
  ok(zx.sw > zx.cw + 4 && Math.abs(zx2 - zx.top) < 5, `옆으로 굴릴 수 있게 확대한 때는 밀어도 넘기지 않음(화면 옮기기 — 폭 ${zx.sw}/${zx.cw})`);
  await p.evaluate(() => window.__pf.zoom('page')); await p.waitForTimeout(500);
  // ── 소리 듣고: 시작할 마디 안내 → 소리가 나도 그대로 → 마디를 누르면 그 순간부터
  await p.evaluate(() => { document.getElementById('pf').classList.add('pf-bars'); document.querySelector('#pfSrc button[data-src="mic"]').click(); });
  await p.waitForFunction(() => window.__pf.PF.mst === 'tap', null, { timeout: 60000 }).catch(() => {});
  s = await snap(p); ok(s.st === 'tap' && s.tap && /시작할 마디를 누르세요/.test(s.chip), `소리 듣고 시작 → '시작할 마디를 누르세요' 안내(${s.st}, 칩 '${s.chip}')`);
  if (shot) await p.screenshot({ path: shot + '_tap.png' });
  ok(await vis(p, 'pfPlay') && await p.evaluate(() => document.getElementById('pfPlay').dataset.k) === 'start', '안내 중에는 아래 막대 동그란 ▶ [시작](424번)');
  await p.waitForTimeout(2500); s2 = await snap(p); ok(s2.st === 'tap' && s2.bar === s.bar, `짚기 전에는 소리가 나도 마커 그대로(${s.bar} → ${s2.bar}마디)`);
  let xy = await barXY(p, 2); await p.touchscreen.tap(xy.x, xy.y); await p.waitForTimeout(150);
  s = await snap(p); ok(s.st === 'wait' && !s.tap && s.bar === 2, `2마디를 누르면 2마디에서 악기 소리를 기다림(${s.st}, ${s.bar}마디) — 424번`);
  ok(await p.evaluate(() => document.getElementById('pfPlay').dataset.k) === 'now' && /바로 출발/.test(await p.evaluate(() => document.getElementById('pfPlay').textContent)), '기다리는 동안 동그란 단추 = [바로 출발]');
  await p.waitForTimeout(1500); s = await snap(p); ok(s.st === 'wait' && s.bar === 2 && s.i === 1, `이미 울리던 소리(들어오는 순간 없음)에는 출발하지 않고 기다림(${s.st}, ${s.i}칸)`);
  await p.tap('#pfPlay'); await p.waitForTimeout(150);
  s = await snap(p); ok(['follow', 'unsure'].includes(s.st) && s.bar === 2, `[바로 출발] → 2마디부터 따라감(${s.st}, ${s.bar}마디)`);
  const log = []; const t0 = Date.now();
  while (Date.now() - t0 < 9000) { await p.waitForTimeout(250); log.push(await snap(p)); }
  const backs = log.filter((x, i) => i && x.i < log[i - 1].i - 1e-6).length, last = log[log.length - 1];
  ok(last.bar >= 4, `빠르기대로·소리로 나아감(9초 뒤 ${last.bar}마디, ${last.st})`);
  ok(backs === 0, `마커가 한 번도 뒤로 가지 않음(${backs}번)`);
  console.log(log.filter((x, i) => i % 4 === 0).map(x => `${x.st} ${x.bar}`).join(' | '));
  // ── 아래 막대 [멈춤] → 멈춤 카드 → [이어서] → 다시 시작할 마디 안내
  await p.evaluate(() => { const el = document.getElementById('pf'); el.classList.remove('pf-bars'); }); await p.evaluate(() => window.__pf.PF && 0);
  await p.waitForTimeout(4000);
  ok(await vis(p, 'pfPlay') && /멈춤/.test(await p.evaluate(() => document.getElementById('pfPlay').textContent)), '위 막대가 숨어도 아래 막대 [멈춤]이 보임');
  await p.tap('#pfPlay'); await p.waitForTimeout(250); s = await snap(p);
  ok(s.st === 'pause' && s.hp && s.pause, `아래 막대 [멈춤] 한 번 → 멈춤(${s.st}, 카드 ${s.pause})`);
  const rb = s.bar; await p.tap('#pfResume'); await p.waitForTimeout(250); s = await snap(p);
  ok(s.st === 'wait' && !s.pause && s.bar === rb, `[이어서] → 멈춘 마디(${rb})에서 악기 소리를 기다림(${s.st}, ${s.bar}마디) — 424번`);
  // 426번(사용자 12-29): [이어서] 바로 옆 칸에 시작 마디 번호 — 처음 값 = 멈춘 마디, 다른 번호면 단추가 'n마디부터' → 그 마디에서 기다림
  const rsb = () => p.evaluate(() => { const a = document.getElementById('pfResume').getBoundingClientRect(), b = document.getElementById('pfBarNo').getBoundingClientRect(); return { t: document.getElementById('pfResume').textContent.trim(), v: document.getElementById('pfBarNo').value, gap: Math.round(b.left - a.right), dy: Math.round(Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2)), go: !document.getElementById('pfBarGo').hidden }; });
  await p.evaluate(() => window.__pf.hold(true)); await p.waitForTimeout(250); s = await snap(p);
  let rs = await rsb(); ok(s.st === 'pause' && +rs.v === s.bar && rs.t === '이어서' && !rs.go, `멈춤 카드: [이어서] 옆 칸 = 멈춘 마디(${rs.v}), 단추 '${rs.t}', [가기] 숨김`);
  ok(rs.gap >= 0 && rs.gap < 24 && rs.dy < 6, `칸이 [이어서] 바로 옆 같은 줄(사이 ${rs.gap}px, 높이 차 ${rs.dy}px)`);
  const nb = s.bar + 6; await p.fill('#pfBarNo', String(nb)); await p.waitForTimeout(100); rs = await rsb();
  ok(rs.t === `${nb}마디부터`, `다른 번호(${nb})를 넣으면 단추 '${rs.t}'`);
  if (shot) await p.screenshot({ path: shot + '_resno.png' });
  await p.tap('#pfResume'); await p.waitForTimeout(250); s = await snap(p);
  ok(s.st === 'wait' && !s.pause && s.bar === nb, `['${nb}마디부터'] → ${nb}마디에서 악기 소리를 기다림(${s.st}, ${s.bar}마디)`);
  await p.evaluate(() => window.__pf.hold(true)); await p.waitForTimeout(250);
  await p.fill('#pfBarNo', '9999'); await p.tap('#pfResume'); await p.waitForTimeout(250); s = await snap(p);
  ok(s.st === 'pause' && s.bar === nb, `없는 마디(9999)면 움직이지 않음(${s.st}, ${s.bar}마디)`);
  await p.fill('#pfBarNo', String(nb + 2)); await p.press('#pfBarNo', 'Enter'); await p.waitForTimeout(250); s = await snap(p);
  ok(s.st === 'wait' && s.bar === nb + 2, `칸에서 Enter = 그 마디부터(${s.st}, ${s.bar}마디)`);
  // 멈춘 동안 마디 누르기(짧게)
  await p.evaluate(() => window.__pf.hold(true)); await p.waitForTimeout(200); if (shot) await p.screenshot({ path: shot + '_pause.png' });
  let vb = await visBars(p), tb = vb.find(n => n !== s.bar) || vb[0];
  xy = await barXY(p, tb); if (xy) { console.log('  누름', tb, Math.round(xy.x), Math.round(xy.y), await p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? (e.id || e.className) + ' < ' + (e.parentElement && (e.parentElement.id || e.parentElement.className)) : '-'; }, [xy.x, xy.y])); await p.touchscreen.tap(xy.x, xy.y); await p.waitForTimeout(150); }
  s = await snap(p); ok(s.st === 'wait' && s.bar === tb, `멈춘 동안 ${tb}마디를 누르면 ${tb}마디에서 소리를 기다림(${s.st}, ${s.bar}마디)`);
  if (xy) { await p.touchscreen.tap(xy.x, xy.y); await p.waitForTimeout(250); } s = await snap(p); ok(['follow', 'unsure'].includes(s.st) && s.bar === tb, `기다리는 마디를 한 번 더 누르면 바로 출발(${s.st}, ${s.bar}마디)`);
  // 435번: 따라가는 중 마디를 짧게 누르면 바로 그 마디로(마디 가운데에서 이어 따라감) · 화면 끝 쪽 마디도 넘기지 않고 옮김
  await p.waitForTimeout(600); const bf = (await snap(p)).bar; vb = await visBars(p); const far = vb.filter(n => Math.abs(n - bf) >= 3).pop(), pgB = (await snap(p)).page;
  xy = far != null ? await barXY(p, far) : null; if (xy) await p.touchscreen.tap(xy.x, xy.y); await p.waitForTimeout(60);
  s = await snap(p); ok(!!xy && s.bar === far && s.i % 1 > 0.35 && s.i % 1 < 0.95 && ['follow', 'unsure'].includes(s.st), `따라가는 중 ${far}마디를 짧게 누르면 바로 그 마디 가운데로(${bf} → ${s.bar}마디 ${(s.i % 1).toFixed(2)}, ${s.st})`);
  const i1 = s.i; await p.touchscreen.tap(xy.x, xy.y); await p.waitForTimeout(60); s = await snap(p); ok(s.i >= i1 && s.i < i1 + 1, `두 번 눌러도(쪽이 넘어간 순간이어도) 엉뚱한 곳·처음으로 가지 않음(${i1.toFixed(2)} → ${s.i.toFixed(2)})`);
  await p.waitForTimeout(700); vb = await visBars(p); xy = await barXY(p, vb[0]); await p.touchscreen.tap(xy.x, xy.y); await p.waitForTimeout(60); s = await snap(p); ok(s.bar === vb[0], `앞 마디를 누르면 뒤로도(${far} → ${s.bar}마디)`);
  { const bb = vb.map(n => n), side = await Promise.all(bb.map(n => barXY(p, n))), W = await p.evaluate(() => document.getElementById('pfStage').clientWidth), ix = side.findIndex((q, i) => i > 0 && i < side.length - 3 && q && q.x > W * 0.76);
    if (ix >= 0) { await p.waitForTimeout(700); await p.touchscreen.tap(side[ix].x, side[ix].y); await p.waitForTimeout(60); s = await snap(p); ok(s.bar === bb[ix], `오른쪽 끝 마디(${bb[ix]})를 눌러도 쪽이 넘어가지 않고 그 마디로(${s.bar}마디)`); } }
  // 마디 없는 곳 = 위 막대, 손 잠금 = 옮기지 않음
  await p.waitForTimeout(4200); const mg = await p.evaluate(() => { const P = window.__pf.PF, st = document.getElementById('pfStage').getBoundingClientRect(); for (let y = st.bottom - 12; y > st.top; y -= 12) for (const x of [st.left + st.width / 2, st.left + 8]) { const e = document.elementFromPoint(x, y); if (!e || e.closest('button')) continue; const h = e.closest('.pf-pg'); if (!h) { if (e.closest('#pfStage')) return { x, y }; continue; } const b = h.getBoundingClientRect(), vp = P.vps.get(+h.dataset.page), py = (y - b.top) / b.height * vp.h; if (!P.V.rects.some(r => r && r.page === +h.dataset.page && py > r.y0 - 40 && py < r.y1 + 40)) return { x, y }; } return null; });
  { const h0 = await barsHidden(p), b0 = (await snap(p)).bar; await p.touchscreen.tap(mg.x, mg.y); await p.waitForTimeout(200); s = await snap(p); ok(h0 && !(await barsHidden(p)) && Math.abs(s.bar - b0) <= 1, `마디 없는 곳을 누르면 위 막대(${b0} → ${s.bar}마디)`); }
  { await p.evaluate(() => { const c = document.getElementById('pfLockOn'); c.checked = true; c.dispatchEvent(new Event('change')); }); vb = await visBars(p); const b0 = (await snap(p)).bar, t = vb.filter(n => Math.abs(n - b0) >= 3).pop(); xy = await barXY(p, t); await p.touchscreen.tap(Math.min(Math.max(xy.x, 150), 240), xy.y); await p.waitForTimeout(200); s = await snap(p);
    ok(Math.abs(s.bar - b0) <= 1, `손 잠금이면 마디(${t})를 눌러도 옮기지 않음(${b0} → ${s.bar}마디)`); await p.evaluate(() => { const c = document.getElementById('pfLockOn'); c.checked = false; c.dispatchEvent(new Event('change')); }); }
  // ── 아래 막대 [설정] → 듣기 멈춤 → [연주 시작] → 시작할 마디 안내
  await p.evaluate(() => window.__pf.setOpen(true)); await p.waitForTimeout(150); await p.evaluate(() => window.__pf.setOpen(false)); await p.waitForTimeout(150);
  s = await snap(p); ok(s.st === 'tap' && s.tap, `설정을 닫으면 다시 '시작할 마디를 누르세요'(${s.st})`);
  vb = await visBars(p); xy = await barXY(p, vb[0]); await p.touchscreen.tap(xy.x, xy.y); await p.waitForTimeout(200); await p.tap('#pfPlay'); await p.waitForTimeout(200);
  s = await snap(p); ok(!['tap', 'wait'].includes(s.st) && s.bar === vb[0], `${vb[0]}마디를 누르고 [바로 출발] → 시작(${s.st}, ${s.bar}마디)`);
  await p.waitForTimeout(4200); ok(await barsHidden(p), '막대 숨음');
  await p.tap('#pfSetBtn').catch(async () => { await p.evaluate(() => document.getElementById('pfSetBtn').click()); }); await p.waitForTimeout(250);
  s = await snap(p); ok(await vis(p, 'pfSet') && s.hp, `아래 막대 [설정] 한 번 → 설정 창, 듣기 멈춤(${s.hp})`);
  const b0 = s.bar; await p.waitForTimeout(1500); s = await snap(p); ok(s.bar === b0, `설정 창이 열린 동안 마커 그대로(${b0} → ${s.bar}마디)`);
  ok(await vis(p, 'pfSetExit'), '설정 창에 [나가기]');
  await p.click('#pfGo'); await p.waitForTimeout(250); s = await snap(p);
  ok(s.st === 'tap' && s.tap, `설정 [연주 시작] → 다시 '시작할 마디를 누르세요'(${s.st})`);
  // 스페이스 = 동그란 단추(424번): 안내 중 → 보이는 마디에서 기다림 → 한 번 더 = 바로 출발
  await p.keyboard.press('Space'); await p.waitForTimeout(200); s = await snap(p); ok(s.st === 'wait', `안내 중 스페이스 → 보이는 마디에서 소리를 기다림(${s.st}, ${s.bar}마디)`);
  await p.keyboard.press('Space'); await p.waitForTimeout(200); s = await snap(p); ok(['follow', 'unsure'].includes(s.st), `스페이스 한 번 더 → 바로 출발(${s.st})`);
  await p.keyboard.press('Space'); await p.waitForTimeout(200); s = await snap(p); ok(s.st === 'pause' && s.hp, `따라가는 중 스페이스 → 멈춤(${s.st})`);
  // 카드의 [n마디에서 시작] = 동그란 ▶
  await p.evaluate(() => { window.__pf.hold(false); }); await p.waitForTimeout(200);
  await p.evaluate(() => document.getElementById('pfTapSnd').click()); await p.waitForTimeout(200); s = await snap(p);
  ok(s.st === 'wait', `[n마디에서 시작] → 소리를 기다림(${s.st})`);
  // ── 설정 창 [연주모드 끝내기] = 한 번에 끝냄
  await p.evaluate(() => window.__pf.setOpen(true)); await p.waitForTimeout(150);
  await p.click('#pfSetExit'); await p.waitForTimeout(400);
  ok(!(await p.evaluate(() => window.__pf.PF.on)), '설정 창 [나가기] → 끝남');
  // 다시 들어오면 시작할 마디 안내
  await enter(p); await p.waitForFunction(() => window.__pf.PF.mst === 'tap', null, { timeout: 60000 }).catch(() => {});
  s = await snap(p); ok(s.st === 'tap' && s.tap, `연주모드에 다시 들어오면 '시작할 마디를 누르세요'(${s.st})`);
  await p.waitForTimeout(4000); ok(await vis(p, 'pfExit'), '위 막대가 숨어도 [나가기]');
  await p.tap('#pfExit'); await p.waitForTimeout(400); ok(!(await p.evaluate(() => window.__pf.PF.on)), '시작할 마디 안내 중 [나가기] 한 번 → 끝남');
  ok(p.errs.length === 0, `화면 오류 ${p.errs.length}`);
  await b2.close();
  console.log(bad ? 'FAIL ' + bad : 'ALL OK'); process.exit(bad ? 1 : 0);
})();
