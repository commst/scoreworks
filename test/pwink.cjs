const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 413번 펜 필기(연주모드 메모 쓰기 줄): 펜·형광펜·기호·지우개·되돌리기, 저장(이 기기·설정 묶음), 뽑은 내 파트에서 그린 것이 총보 같은 자리에, 펜슬을 쓰면 손가락은 안 그림
// node test/pwink.cjs [총보 접두어=9203ad49]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [preS = '9203ad49', shot = ''] = process.argv.slice(2), SM = __SWR + '/samples/', PDFLIB = (process.env.PDFLIB || __SWR + '/work/pdflib/node_modules/pdf-lib/dist/pdf-lib.min.js');   // pdf-lib: npm i --prefix $SW_ROOT/work/pdflib pdf-lib@1.17.1
const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
async function open(b, ctxo, pre, perf) {
  const ctx = await b.newContext({ acceptDownloads: true, ...ctxo }); const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => { p.errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/pdf-lib@*/**', r => r.fulfill({ path: PDFLIB, contentType: 'text/javascript' }));
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(o => { window.__pfNoFs = 1; window.showSaveFilePicker = undefined; localStorage.setItem('hapju-tips-test', '1'); if (!sessionStorage.getItem('pf4')) { sessionStorage.setItem('pf4', '1'); localStorage.setItem('hapju-perform', JSON.stringify(o)); } }, perf);
  await p.goto('file://' + path.resolve('dist/index.html')); await p.waitForFunction(() => window.__appReady === 'ok');
  await p.setInputFiles('#pdfInput', pick(pre));
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(800);
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  return p;
}
const enter = async p => { await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.on && window.__pf.PF.V && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 90000 }); await p.waitForTimeout(300); };
const bars = p => p.evaluate(() => { document.getElementById('pf').classList.add('pf-bars'); clearTimeout(window.__pf.PF.hideT); });
const pgPt = (p, fx, fy, nth = 0) => p.evaluate(([fx, fy, nth]) => { const d = document.querySelectorAll('#pfStage .pf-pg:not(.pf-up)')[nth], b = d.getBoundingClientRect(); return { x: b.left + b.width * fx, y: b.top + b.height * fy }; }, [fx, fy, nth]);
const N = p => p.evaluate(() => Object.keys(window.__ink.all()).length);
const drag = async (p, a, c, steps = 12) => { await p.mouse.move(a.x, a.y); await p.mouse.down(); for (let i = 1; i <= steps; i++) await p.mouse.move(a.x + (c.x - a.x) * i / steps, a.y + (c.y - a.y) * i / steps + Math.sin(i) * 3); await p.mouse.up(); await p.waitForTimeout(120); };
(async () => {
  const b = await chromium.launch();
  let p = await open(b, { viewport: { width: 1280, height: 800 } }, preS, { v: 2, src: 'hand' });
  await p.evaluate(() => { for (const m of window.__memo.list()) window.__memo.set(m.n, '', null, { id: m.id }); });
  await enter(p); await bars(p); await p.click('#pfMemoBtn'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !document.getElementById('pfInkBar').hidden && document.querySelectorAll('#pfInkTool button').length === 5), '메모 쓰기 줄에 도구 다섯(글·펜·형광펜·기호·지우개)');
  ok(await p.evaluate(() => window.__ink.INK.tool === 'text' && !document.getElementById('pfMemoChips').hidden && document.getElementById('pfInkCols').hidden), '처음은 글 — 자주 쓰는 말 보이고 색 칸 숨김');
  // 펜
  await p.click('#pfInkTool button[data-t="pen"]'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => document.getElementById('pf').classList.contains('pf-ink') && !document.getElementById('pfInkCols').hidden && !document.getElementById('pfInkWs').hidden && document.getElementById('pfMemoChips').hidden), '펜: 색·굵기 보이고 자주 쓰는 말 숨김');
  await p.click('#pfInkCols button[data-c="#d63a3a"]');
  const memo0 = await p.evaluate(() => window.__memo.list().length);
  await drag(p, await pgPt(p, 0.3, 0.3), await pgPt(p, 0.45, 0.33));
  let inks = await p.evaluate(() => Object.values(window.__ink.all()));
  ok(inks.length === 1 && inks[0].t === 'pen' && inks[0].c === '#d63a3a' && inks[0].d.length >= 4 && inks[0].s === 'S', `펜 획 하나 저장(점 ${inks[0] && inks[0].d.length / 2}개, ${inks[0] && inks[0].c})`);
  ok(await p.evaluate(() => window.__memo.list().length) === memo0, '펜으로 그릴 때 글 메모는 안 생김');
  ok(await p.evaluate(() => { const e = document.querySelector('#pfStage .pf-pg svg.ink-svg path[data-ink]'); return !!e && e.getAttribute('stroke') === '#d63a3a'; }), '쪽 위에 획이 그려짐');
  const st = await p.evaluate(() => { const k = Object.keys(localStorage).find(k => k.startsWith('hapju-memo:')); const o = k && JSON.parse(localStorage.getItem(k)); return o && o.inks ? Object.keys(o.inks).length : -1; });
  ok(st === 1, `이 기기에 저장(${st})`);
  // 되돌리기
  ok(await p.evaluate(() => !document.getElementById('pfInkUndo').disabled), '[되돌리기] 켜짐');
  await p.click('#pfInkUndo'); ok(await N(p) === 0 && !(await p.evaluate(() => document.querySelector('#pfStage svg.ink-svg path[data-ink]'))), '되돌리기 → 획 지워짐');
  await drag(p, await pgPt(p, 0.3, 0.3), await pgPt(p, 0.45, 0.33));
  // 형광펜
  await p.click('#pfInkTool button[data-t="hl"]'); await p.click('#pfInkWs button[data-w="2"]');
  await drag(p, await pgPt(p, 0.3, 0.5), await pgPt(p, 0.5, 0.5));
  inks = await p.evaluate(() => Object.values(window.__ink.all()).filter(v => v.t === 'hl'));
  ok(inks.length === 1 && inks[0].c === '#ffd23f' && inks[0].w === 10, `형광펜(노랑, 굵게 ${inks[0] && inks[0].w}pt)`);
  ok(await p.evaluate(() => [...document.querySelectorAll('#pfStage svg.ink-svg path.ink-hl')].some(e => e.getAttribute('stroke-opacity') === '0.4')), '형광펜은 반투명');
  // 기호
  await p.click('#pfInkTool button[data-t="sym"]');
  ok(await p.evaluate(() => document.querySelectorAll('#pfInkSyms button').length >= 16 && !document.getElementById('pfInkSyms').hidden), '기호 판(16가지 넘게)');
  await p.click('#pfInkSyms button[data-g="mf"]'); const sp = await pgPt(p, 0.6, 0.4); await p.mouse.click(sp.x, sp.y); await p.waitForTimeout(150);
  await p.click('#pfInkSyms button[data-g="br"]'); const sp2 = await pgPt(p, 0.7, 0.4); await p.mouse.click(sp2.x, sp2.y); await p.waitForTimeout(150);
  inks = await p.evaluate(() => Object.values(window.__ink.all()).filter(v => v.t === 'sym'));
  ok(inks.length === 2 && inks.some(v => v.g === 'mf') && inks.every(v => v.z >= 6 && v.z <= 30), `기호 둘(mf·숨표, 크기 ${inks.map(v => v.z).join('·')}pt)`);
  ok(await p.evaluate(() => [...document.querySelectorAll('#pfStage svg.ink-svg text')].some(t => t.textContent === 'mf')), 'mf 글자가 그려짐');
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '_sym.png' });
  // 지우개: 숨표 위를 문지름 → 지워짐, 되돌리기 → 다시
  await p.click('#pfInkTool button[data-t="er"]'); const n0 = await N(p);
  await drag(p, { x: sp2.x - 6, y: sp2.y }, { x: sp2.x + 6, y: sp2.y }, 4);
  ok(await N(p) === n0 - 1 && !(await p.evaluate(() => Object.values(window.__ink.all()).some(v => v.g === 'br'))), '지우개로 숨표 지움');
  await p.click('#pfInkUndo'); ok(await N(p) === n0, '되돌리기 → 숨표 다시');
  // 펜슬을 쓰면 손가락은 안 그림(가짜 포인터)
  await p.click('#pfInkTool button[data-t="pen"]');
  const pen = await p.evaluate(async ([a, c]) => {
    const host = document.querySelector('#pfStage .pf-pg:not(.pf-up)'), fire = (type, x, y, pt, id) => host.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerType: pt, pointerId: id, isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1 }));
    const n = () => Object.keys(window.__ink.all()).length, n0 = n();
    fire('pointerdown', a.x, a.y, 'pen', 7); for (let i = 1; i <= 6; i++) fire('pointermove', a.x + i * 8, a.y + i * 2, 'pen', 7); fire('pointerup', a.x + 48, a.y + 12, 'pen', 7);
    const n1 = n();
    fire('pointerdown', c.x, c.y, 'touch', 8); for (let i = 1; i <= 6; i++) fire('pointermove', c.x + i * 8, c.y, 'touch', 8); fire('pointerup', c.x + 48, c.y, 'touch', 8);
    return { n0, n1, n2: n(), seen: window.__ink.INK.penSeen };
  }, [await pgPt(p, 0.3, 0.62), await pgPt(p, 0.3, 0.7)]);
  ok(pen.n1 === pen.n0 + 1 && pen.n2 === pen.n1 && pen.seen, `펜슬로 그리면 그 뒤 손가락은 안 그림(${pen.n0}→${pen.n1}→${pen.n2})`);
  await p.evaluate(() => { window.__ink.INK.penSeen = false; });
  // 글 도구로 돌아가면 누른 곳에 글 메모(예전 그대로)
  await p.click('#pfInkTool button[data-t="text"]'); const tp = await pgPt(p, 0.55, 0.22); await p.mouse.click(tp.x, tp.y); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !!document.querySelector('#pfStage .sv-memo.editing')), '글: 누른 곳에 메모 쓰기(예전 그대로)');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // [저장] → 메모 줄 닫힘, 필기는 그대로 보임
  await p.click('#pfMemoSave'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => !document.getElementById('pf').classList.contains('pf-ink') && document.querySelectorAll('#pfStage svg.ink-svg [data-ink]').length >= 4), '[저장] 뒤에도 필기가 보이고 그리기는 꺼짐');
  // 설정 묶음(보관함·공유)에 들어감
  ok(await p.evaluate(() => { const o = window.__ink.settings(); return !!o.inks && Object.keys(o.inks).length >= 4; }), '설정 묶음에 필기(inks)');
  // 뽑은 내 파트(대금)에서 그린 것 → 총보 같은 자리
  await p.evaluate(() => window.__pf.look('prn:대금')); await p.waitForFunction(() => window.__pf.PF.V && window.__pf.PF.V.kind === 'prn' && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 120000 }); await p.waitForTimeout(600);
  await p.evaluate(() => window.__pf.setPos(window.__pf.order().findIndex(i => window.__st.bars[i].number === 30), 0.2)); await p.waitForTimeout(600);
  await bars(p); await p.click('#pfMemoBtn'); await p.click('#pfInkTool button[data-t="pen"]'); await p.click('#pfInkCols button[data-c="#2f5bd3"]');
  const tgt = await p.evaluate(() => { const P = window.__pf.PF, o = window.__pf.order(), k = o.findIndex(i => window.__st.bars[i].number === 30), r = P.V.rects[o[k]], host = [...document.querySelectorAll('#pfStage .pf-pg')].find(d => +d.dataset.page === r.page), b = host.getBoundingClientRect(), vp = P.vps.get(r.page);
    const X = v => b.left + v / vp.w * b.width, Y = v => b.top + v / vp.h * b.height; return { a: { x: X(r.x0 + (r.x1 - r.x0) * 0.25), y: Y((r.y0 + r.y1) / 2) }, c: { x: X(r.x0 + (r.x1 - r.x0) * 0.75), y: Y((r.y0 + r.y1) / 2) }, k: o[k] }; });
  if (!(await p.evaluate(() => document.getElementById('pf').classList.contains('pf-bars')))) await bars(p);
  await drag(p, tgt.a, tgt.c);
  const blue = await p.evaluate(k => { const v = Object.values(window.__ink.all()).find(v => v.c === '#2f5bd3'); if (!v) return null; const g = window.__st.lineRes[[...window.__st.lineIds].find(id => /대금/.test((window.__st.lineList.find(l => l.id === id) || {}).name || ''))]; return { v, g: g && g.geo[k] }; }, tgt.k);
  const sc = blue && blue.g ? await p.evaluate(([v, g]) => { const L = window.__st.scoreGeo.sc.layouts[g.page].staves[g.staff], xs = v.d.filter((_, i) => i % 2 === 0), ys = v.d.filter((_, i) => i % 2); const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2; return { page: v.p === g.page, inX: cx > g.x0 && cx < g.x1, inY: cy > L.top - 12 && cy < L.bottom + 12, cx, cy, g, L: [L.top, L.bottom] }; }, [blue.v, blue.g]) : null;
  ok(sc && sc.page && sc.inX && sc.inY, `뽑은 파트에 그린 것이 총보의 대금 30마디 자리로(${JSON.stringify(sc && { cx: Math.round(sc.cx), cy: Math.round(sc.cy), x: [Math.round(sc.g.x0), Math.round(sc.g.x1)], y: sc.L.map(Math.round) })})`);
  await p.click('#pfMemoSave'); await p.waitForTimeout(200);
  await p.evaluate(() => window.__pf.look('score')); await p.waitForFunction(() => window.__pf.PF.V && window.__pf.PF.V.kind === 'score' && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 120000 }); await p.waitForTimeout(600);
  await p.evaluate(() => window.__pf.setPos(window.__pf.order().findIndex(i => window.__st.bars[i].number === 30), 0.2)); await p.waitForTimeout(500);
  ok(await p.evaluate(() => [...document.querySelectorAll('#pfStage svg.ink-svg path[data-ink]')].some(e => e.getAttribute('stroke') === '#2f5bd3')), '총보로 돌아가도 파란 획이 보임');
  // 415번: 끝낼 때 — 글 메모 없이 펜 필기만 했어도 PDF에도 넣을지 물음
  await bars(p); await p.click('#pfExit'); await p.waitForTimeout(200);
  { const e = await p.evaluate(() => ({ on: window.__pf.PF.on, shown: !document.getElementById('pfEnd').hidden, t: document.getElementById('pfEndT').textContent })); ok(e.on && e.shown && /펜 필기 \d+개/.test(e.t), '끝낼 때: 펜 필기도 PDF 저장 물음 — ' + e.t); }
  await p.click('#pfEndLater'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !window.__pf.PF.on && !window.__pf.PF.inkNew.size), '[나중에] → 끝, 이번 필기 목록 비움');
  // 깨끗하게: 이상한 값은 버림
  ok(await p.evaluate(() => { const o = window.__ink.clean({ a: { s: 'S', p: 0, t: 'pen', c: 'red', w: 1, d: [1, 2, 3] }, b: { s: 'S', p: 1, t: 'sym', g: 'zz', x: 1, y: 1, z: 5 }, c: { s: 'S', p: 2, t: 'hl', c: '#FFD23F', w: 99, d: [1, 2, 3, 4] } }); return Object.keys(o).join() === 'c' && o.c.c === '#ffd23f' && o.c.w === 30; }), '잘못된 필기 값은 버리고 고침');
  ok(!p.errs.length, `화면 오류 ${p.errs.length}`);
  await b.close(); console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
})();
