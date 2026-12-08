const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 283번 시험: 편집 모드에서 마디 위에 마우스를 올리면 뜨는 '✎ n마디 고치기' 글자가 조각(.rec-chunk) 맨 윗단에서 잘리지 않음
// NODE_PATH=$NPM_TOOLS/node_modules node test/pwehl.cjs [접두어]
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path');
const pre = process.argv[2] || '9203ad49', phone = process.argv[3] === 'phone', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/', HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext(phone ? { ...devices['iPhone 13'] } : { viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.goto(HTML); await p.waitForTimeout(800);
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(800); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  const drawn = () => p.waitForFunction(() => { const s = window.__recState(); return s.chunks.length && s.chunks[s.chunks.length - 1][1] >= s.nbars && s.chunks.every(c => c[2] === c[1] - c[0]); }, null, { timeout: 180000 });
  await p.click('#viewRec'); await p.click('#svEdit'); await p.waitForTimeout(500); await drawn(); await p.waitForTimeout(600);
  // 조각마다 맨 윗단 첫 마디와 둘째 단 마디 위에 마우스
  const spots = await p.evaluate(() => { const out = []; for (const ch of [...document.querySelectorAll('#recWrap .rec-chunk')].slice(0, 3)) { const ms = [...ch.querySelectorAll('g.measure')]; if (!ms.length) continue; const t0 = Math.min(...ms.map(m => m.getBoundingClientRect().top)); const top = ms.filter(m => Math.abs(m.getBoundingClientRect().top - t0) < 2); const low = ms.filter(m => m.getBoundingClientRect().top > t0 + 40); for (const m of [top[1] || top[0], low[0]].filter(Boolean)) out.push({ ci: [...document.querySelectorAll('#recWrap .rec-chunk')].indexOf(ch), top: m === (top[1] || top[0]), id: [...document.querySelectorAll('#recWrap g.measure')].indexOf(m) }); } return out; });
  ok('시험할 마디 찾음', spots.length >= 2, JSON.stringify(spots));
  for (const sp of spots) {
    const pt = await p.evaluate(sp => { const m = document.querySelectorAll('#recWrap g.measure')[sp.id]; m.scrollIntoView({ block: 'center' }); const st = m.querySelector(':scope > g.staff'), r = (st || m).getBoundingClientRect(); return { x: r.left + r.width * 0.5, y: r.top + Math.min(r.height / 2, 12) }; }, sp);
    await p.waitForTimeout(300); await p.mouse.move(pt.x - 3, pt.y); await p.mouse.move(pt.x, pt.y); await p.waitForTimeout(250);
    const r = await p.evaluate(ci => { const e = document.querySelector('#recWrap .sv-ehl'); if (!e || e.hidden) return null; const b = e.querySelector('b').getBoundingClientRect(), c = e.closest('.rec-chunk').getBoundingClientRect(), box = e.getBoundingClientRect(); return { text: e.textContent, bl: b.left, bt: b.top, bb: b.bottom, ct: c.top, boxT: box.top, inn: e.classList.contains('in') }; }, sp.ci);
    ok(`  ${sp.top ? '맨 윗단' : '아랫단'} 마디(조각 ${sp.ci}) 글자 안 잘림`, r && r.bt >= r.ct - 0.5 && /마디 고치기/.test(r.text), JSON.stringify(r));
    if (sp.top && process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '-' + sp.ci + '.png', clip: { x: Math.max(0, r.bl - 40), y: Math.max(0, r.ct - 30), width: 420, height: 150 } });
  }
  // 286번(288번: ↕ → 손 모양, 올린 음 파랑): 음 머리 위면 손 모양(조각에 ed-on-note), 빈 곳이면 없음. SVG 안 도형은 누르기를 받지 않음(마우스가 가리키는 것은 SVG 뿌리)
  { const h = await p.evaluate(() => { const n = document.querySelector('#recWrap g.note[data-id^="n0_"] .notehead'); n.scrollIntoView({ block: 'center' }); const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await p.waitForTimeout(300); await p.mouse.move(h.x + 1, h.y); await p.waitForTimeout(100); await p.mouse.move(h.x, h.y); await p.waitForTimeout(150);
    const on = await p.evaluate(h => { const c = document.querySelector('#recWrap .rec-chunk.ed-on-note'), el = document.elementFromPoint(h.x, h.y), hv = document.querySelectorAll('#recWrap g.note.ed-hov'), hd = hv[0] && hv[0].querySelector('.notehead'); return { on: !!c, cur: c ? getComputedStyle(c).cursor : '', hit: el && el.tagName, hov: hv.length, fill: hd ? getComputedStyle(hd).fill : '' }; }, h);
    ok('음 머리 위: 손 모양', on.on && on.cur === 'grab' && on.hit === 'svg', JSON.stringify(on));
    ok('288 올린 음이 파랑', on.hov >= 1 && /74, 140, 247/.test(on.fill), JSON.stringify(on));
    await p.mouse.move(h.x, h.y - 400); await p.waitForTimeout(150); await p.mouse.move(h.x + 2, h.y - 400); await p.waitForTimeout(150);
    ok('288 음에서 벗어나면 파랑 없어짐', await p.evaluate(() => !document.querySelector('#recWrap g.note.ed-hov')));
    await p.mouse.move(h.x + 1, h.y); await p.waitForTimeout(100); await p.mouse.move(h.x, h.y); await p.waitForTimeout(150); await p.mouse.down(); await p.mouse.move(h.x, h.y - 3); await p.waitForTimeout(100);
    const g = await p.evaluate(() => { const c = document.querySelector('#recWrap .rec-chunk.ed-grabbing'); return c ? getComputedStyle(c).cursor : JSON.stringify(window.__ed.ctx()); });
    ok('288 끄는 동안 쥔 손', g === 'grabbing', g);
    await p.mouse.move(h.x, h.y); await p.mouse.up(); await p.waitForTimeout(300);
    ok('288 놓으면 쥔 손 풀림', await p.evaluate(() => !document.querySelector('#recWrap .rec-chunk.ed-grabbing')));
  }
  ok('페이지 오류 없음', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fail ? 'FAIL ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
