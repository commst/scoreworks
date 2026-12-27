const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 389번: 연주모드 '보는 악보' — 총보에서 뽑은 내 파트(인쇄 모양 배치), 함께 올린 내 파트보, 소리는 총보(합주) 기준
// node test/pwperform3.cjs [총보 접두어=9203ad49] [파트보 접두어=52f7f3f4] [그림 접두어]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [preS = '9203ad49', preP = '52f7f3f4', shot = ''] = process.argv.slice(2), SM = __SWR + '/samples/';
const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
async function open(b, ctxo, pre) {
  const ctx = await b.newContext(ctxo); const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => { p.errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(() => { window.__pfNoFs = 1; localStorage.setItem('hapju-tips-test', '1'); if (!localStorage.getItem('hapju-perform')) localStorage.setItem('hapju-perform', JSON.stringify({ v: 2, src: 'beat' })); });
  await p.goto('file://' + path.resolve('dist/index.html')); await p.waitForFunction(() => window.__appReady === 'ok');
  await p.setInputFiles('#pdfInput', pick(pre));
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(800);
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  return p;
}
const enter = async p => { await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.on && window.__pf.PF.V && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 90000 }); await p.waitForTimeout(300); };
const iOf = (p, n) => p.evaluate(n => window.__pf.order().findIndex(k => window.__st.bars[k].number === n), n);
const waitV = (p, kind) => p.waitForFunction(k => { const V = window.__pf.PF.V; return V && V.kind === k && document.querySelector('#pfStage .pf-pg canvas'); }, kind, { timeout: 90000 });
(async () => {
  const b = await chromium.launch();
  // ── 총보만: 총보에서 뽑은 내 파트
  let p = await open(b, { viewport: { width: 1280, height: 800 } }, preS);
  await enter(p);
  ok(await p.evaluate(() => window.__pf.PF.V.kind === 'score'), '처음에는 총보 그대로');
  const L = await p.evaluate(() => window.__pf.looks().map(x => x.kind + ':' + x.name));
  ok(L.length > 5 && L.every(x => x.startsWith('prn:')) && L.includes('prn:대금'), `총보에서 뽑을 수 있는 악기 ${L.length}개(파트보 없음)`);
  await p.evaluate(() => window.__pf.setOpen(true)); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !document.getElementById('pfLookS').hidden && document.querySelector('#pfLook .pf-rad.on input').value === 'score' && document.getElementById('pfLookSel').options.length > 5), '설정 창: 보는 악보 칸(총보 켬, 악기 고르기)');
  ok(await p.evaluate(() => /소리는 총보/.test(document.getElementById('pfLookNote').textContent) && /악보 추가/.test(document.getElementById('pfLookNote').textContent)), '안내: 소리는 총보로 · 파트보는 [악보 추가]로');
  const t0 = Date.now(); await p.selectOption('#pfLookSel', '대금'); await waitV(p, 'prn'); const tb = (Date.now() - t0) / 1000;
  const V = await p.evaluate(() => { const P = window.__pf.PF, V = P.V; return { name: V.name, n: P.pages.length, w: P.vps.get(0).w, h: P.vps.get(0).h, rects: V.rects.filter(Boolean).length, bars: window.__st.bars.length, title: document.getElementById('pfTitle').textContent, on: document.querySelector('#pfLook .pf-rad.on input').value }; });
  ok(V.name === '대금' && V.n >= 1 && V.n <= 24 && V.on === 'prn', `대금만 뽑음: ${V.n}쪽(가로 화면 한 쪽 모양 ${V.w | 0}×${V.h | 0}), 만드는 데 ${tb.toFixed(1)}초(첫 쪽 그림까지)`);
  ok(V.rects >= V.bars * 0.9, `마디 자리 ${V.rects}/${V.bars}`);
  ok(/· 대금$/.test(V.title), `위 막대 제목: ${V.title}`);
  if (shot) await p.screenshot({ path: shot + '_look.png' });
  await p.evaluate(() => window.__pf.setOpen(false)); await p.waitForTimeout(200);
  // 13마디(대금이 들어오는 마디): 회색은 그 오선 높이만, 쉬는 마디 세기
  const i13 = await iOf(p, 13);
  await p.evaluate(i => window.__pf.setPos(i, 0.2), i13); await p.waitForTimeout(800);
  const H = await p.evaluate(() => { const hl = document.getElementById('pfHl'), pg = hl.parentNode, a = hl.getBoundingClientRect(), b = pg.getBoundingClientRect(); return { hid: hl.hidden, page: pg.dataset && pg.dataset.page, hr: a.height / b.height, wr: a.width / b.width, px: a.height, two: window.__pf.PF.view.slots.length }; });
  ok(!H.hid && H.hr > 0.02 && H.hr < 0.25 && H.wr > 0.05 && H.wr < 0.6, `13마디 회색 = 대금 오선 높이만(쪽 높이의 ${(H.hr * 100).toFixed(1)}%)`);
  ok(H.two === 1 && H.px >= 40, `'자동'은 한 쪽 — 오선이 크게(회색 높이 ${H.px | 0}px)`);
  await p.evaluate(() => { document.getElementById('pf').classList.add('pf-bars'); }); await p.click('#pfViewBtn'); await p.click('#pfViewBtn'); await p.waitForTimeout(600);
  const T2 = await p.evaluate(() => ({ two: window.__pf.PF.two, n: window.__pf.PF.pages.length, sl: window.__pf.PF.view.slots.length, h: window.__pf.PF.vps.get(0).h }));
  ok(T2.two === true && T2.sl === 2 && T2.n < V.n && T2.h > V.h, `두 쪽으로 바꾸면 쪽 모양 다시 배치(${V.n}쪽 → ${T2.n}쪽)`);
  await p.click('#pfViewBtn'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => { const r = window.__pf.restAt(0); return window.__pf.myKeys().length === 1 && r && r.n === 12; }), '1마디에서 내 악기(대금) 쉼 12마디 → 13마디부터');
  // 뒤쪽으로 가면 쪽 넘김
  const iL = await iOf(p, 150); await p.evaluate(i => window.__pf.setPos(i, 0.5), iL); await p.waitForTimeout(800);
  const v2 = await p.evaluate(() => window.__pf.PF.vkey); ok(v2 && !/^0(,|$)/.test(v2), `150마디는 뒤쪽(${v2})`);
  if (shot) await p.screenshot({ path: shot + '_part.png' });
  // 한 쪽 보기 + 반쪽 넘기기도 뽑은 쪽에서
  await p.evaluate(() => { window.__pf.PF.two = false; window.__pf.PF.half = true; window.__pf.PF.vkey = ''; });
  const halfSeen = await p.evaluate(() => { const o = window.__pf.order(), P = window.__pf.PF; for (let i = 0; i < o.length; i++) { window.__pf.setPos(i, 0.5); if (P.view && P.view.slots[0].half) return window.__st.bars[o[i]].number; } return 0; });
  ok(halfSeen > 0, `한 쪽 보기: ${halfSeen}마디부터 위 반에 다음 쪽(반쪽 넘기기)`);
  ok(await p.evaluate(() => { const o = JSON.parse(localStorage.getItem('hapju-perform')); return o.lookDef === 'part' && Object.values(o.lookBy).includes('prn:대금'); }), '보는 악보 저장(이 악보 = 대금)');
  // 397번: 들어갈 때는 '보기'에서 고른 악기로 — 보기가 총보 전체면 다시 들어가도 총보(설정 창에서 고른 '악기 하나만'은 이번 연주모드 동안만)
  await p.evaluate(() => window.__pf.exit()); await enter(p);
  ok(await p.evaluate(() => window.__pf.PF.V.kind === 'score'), "다시 들어가면 '보기'(총보 전체)대로 총보");
  await p.evaluate(() => window.__pf.look('prn:대금')); await waitV(p, 'prn');
  await p.evaluate(() => window.__pf.look('score')); await waitV(p, 'score');
  ok(await p.evaluate(() => window.__pf.PF.pages.length > 20 && !/·/.test(document.getElementById('pfTitle').textContent)), '총보로 되돌리기');
  ok(p.errs.length === 0, `화면 오류 ${p.errs.length}`);
  await p.close();
  // ── 총보 + 함께 올린 대금 파트보
  p = await open(b, { viewport: { width: 1280, height: 800 } }, preS);
  await p.setInputFiles('#extraInput', [pick(preP)]); await p.waitForFunction(() => (window.__st.extras || []).length === 1 && /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(1500);
  const xs = await p.evaluate(() => { const st = window.__st, x = st.lineList.filter(l => l.sourceScore); return x.map(l => ({ key: window.__pa.cfgKey(l.id), on: st.lineIds.includes(l.id), role: st.lineCfg[window.__pa.cfgKey(l.id)].role })); });
  console.log('함께 올린 줄', JSON.stringify(xs));
  if (xs.length && !xs[0].on) { console.log('  (꺼져 있어 켬)'); await p.evaluate(k => { window.__st.lineCfg[k].role = 'melody'; window.__pa.sync(); window.__pa.apply(); }, xs[0].key); await p.waitForTimeout(2500); }
  await enter(p);
  const L2 = await p.evaluate(() => window.__pf.looks().map(x => x.kind + ':' + x.name));
  ok(L2.some(x => x.startsWith('pdf:')), `함께 올린 파트보를 고를 수 있음(${L2.filter(x => x.startsWith('pdf:')).join(', ')})`);
  const pv = L2.find(x => x.startsWith('pdf:'));
  if (pv) {
    await p.evaluate(v => window.__pf.look(v), pv); await waitV(p, 'pdf');
    const X = await p.evaluate(() => { const P = window.__pf.PF; return { n: P.pages.length, other: P.V.sc !== window.__st.scoreGeo.sc, title: document.getElementById('pfTitle').textContent }; });
    ok(X.other && X.n >= 1 && X.n <= 4, `내 파트보 쪽 그대로: ${X.n}쪽 · ${X.title}`);
    const j13 = await iOf(p, 13); await p.evaluate(i => window.__pf.setPos(i, 0.2), j13); await p.waitForTimeout(800);
    const H2 = await p.evaluate(() => { const hl = document.getElementById('pfHl'), pg = hl.parentNode, a = hl.getBoundingClientRect(), b = pg.getBoundingClientRect(); return { hid: hl.hidden, hr: a.height / b.height, top: (a.top - b.top) / b.height }; });
    ok(!H2.hid && H2.hr < 0.12 && H2.top < 0.35, `파트보 13마디 회색(쪽 위쪽 ${(H2.top * 100).toFixed(0)}%, 높이 ${(H2.hr * 100).toFixed(1)}%)`);
    ok(await p.evaluate(() => window.__pf.PF.hear === 'all'), '소리는 그대로 합주(총보) 기준');
    await p.evaluate(() => window.__pf.setOpen(true)); await p.waitForTimeout(200);
    ok(await p.evaluate(() => document.querySelector('#pfLook .pf-rad.on input').value.startsWith('pdf:') && !/악보 추가/.test(document.getElementById('pfLookNote').textContent)), '설정 창: 내 파트보 켬');
    if (shot) await p.screenshot({ path: shot + '_pdfset.png' });
    await p.evaluate(() => window.__pf.setOpen(false)); if (shot) await p.screenshot({ path: shot + '_pdf.png' });
  }
  ok(p.errs.length === 0, `화면 오류 ${p.errs.length}`);
  await b.close();
  console.log(bad ? 'FAIL ' + bad : 'ALL OK'); process.exit(bad ? 1 : 0);
})();
