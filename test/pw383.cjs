const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 383번 시험(사용자 12-26 화면 다듬기): ① 정간보 보기 단추가 보기 단추 줄에([더 보기 ▾] 없음) ② 머리 부분이 얇아져 악보 칸이 위로
// ③ [재생 ○ 편집] 스위치(글 '재생', 손잡이로 편집 켜고 끄기) ④ 마우스 옆 메모 꼬리표('메모 입력', 동그라미 아님)
// ⑤ 인쇄 모양 띠에 그림자 없음 + 제목 부분 작곡·편곡 글이 첫 띠에 다시 보이지 않게 가림 ⑥ 보기 창 [📄 PDF 만들기]
// ⑦ 나란히 보기에서 악기를 고르면 왼쪽 원본 칸도 인쇄 모양 + 두 칸 함께 넘기기 ⑧ 음표만·율명·구음 같은 폭, 연주 막대 전 구간·구간 반복·구간 고르기 같은 폭
// ⑨ 설정 칸 [연주] 고르기 칸 같은 폭·줄 넘긴 칸은 끝까지, [저장] 칸 MP3 저장 단추 폭, 연주회 곡 목록 단추 두 칸 차지 ⑩ 연주 막대 아래 줄 단추 창 폭에 맞춰 고르게(384)·[전 구간 | 구간 반복 | 구간 고르기] 한 묶음(385) ⑪ [전 구간] 켜짐 표시(386)
// NODE_PATH=$NPM_TOOLS/node_modules node test/pw383.cjs [접두어]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const pre = process.argv[2] || '9203ad49', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/', HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(() => { try { localStorage.setItem('hapju-tips-edit', '1'); localStorage.removeItem('hapju-print'); } catch (e) {} });
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.goto(HTML); await p.waitForTimeout(800);
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(800); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  await p.click('#viewScore'); await p.waitForTimeout(1200);
  // ① 정간보 보기 단추
  ok('① [더 보기] 없음, [정간보 보기]가 보기 단추 줄에', await p.evaluate(() => !document.getElementById('viewMore') && document.getElementById('viewJg').closest('.view-switch') && document.getElementById('viewJg').offsetParent && /정간보 보기/.test(document.getElementById('viewJg').textContent)));
  // ② 머리 부분
  const g = await p.evaluate(() => ({ vs: document.getElementById('vsBar').getBoundingClientRect().height, tools: document.querySelector('#scoreView .sv-tools').getBoundingClientRect().height, top: document.getElementById('svWrap').getBoundingClientRect().top }));
  ok('② 보기 단추 줄·도구 줄이 얇고 악보 칸이 위로(예전 257px)', g.vs <= 46 && g.tools <= 46 && g.top <= 200, JSON.stringify(g));
  // ③ 스위치
  const sw0 = await p.evaluate(() => ({ t: document.getElementById('svPractice').textContent.trim(), c: document.getElementById('svModeSw').getAttribute('aria-checked') }));
  ok('③ 스위치 글 = 재생, 처음엔 꺼짐', sw0.t === '재생' && sw0.c === 'false', JSON.stringify(sw0));
  await p.click('#svModeSw'); await p.waitForTimeout(800);
  ok('  손잡이를 누르면 편집', await p.evaluate(() => document.getElementById('svModeSw').getAttribute('aria-checked') === 'true' && document.getElementById('svEdit').getAttribute('aria-pressed') === 'true' && document.body.classList.contains('ed-mode')));
  await p.screenshot({ path: '/tmp/pw383-edit.png' });
  await p.click('#svModeSw'); await p.waitForTimeout(800);
  ok('  다시 누르면 재생', await p.evaluate(() => document.getElementById('svModeSw').getAttribute('aria-checked') === 'false' && document.getElementById('svPractice').getAttribute('aria-pressed') === 'true' && !document.body.classList.contains('ed-mode')));
  if (await p.evaluate(() => document.getElementById('svPractice').getAttribute('aria-pressed') !== 'true')) await p.click('#svPractice');
  await p.click('#viewScore'); await p.waitForTimeout(800);
  // ④ 메모 꼬리표
  const at = await p.evaluate(() => { const r = document.getElementById('svWrap').getBoundingClientRect(); return { x: r.left + r.width * 0.5, y: r.top + 240 }; });
  await p.mouse.move(at.x, at.y); await p.waitForTimeout(100); await p.mouse.move(at.x + 4, at.y + 2); await p.waitForTimeout(700);
  const mh = await p.evaluate(() => { const e = document.querySelector('.memo-hover'); if (!e || e.hidden) return null; const c = getComputedStyle(e); return { t: e.textContent.trim(), br: c.borderTopLeftRadius, bw: c.borderTopWidth, ic: !!e.querySelector('svg.ic') }; });
  ok('④ 메모 꼬리표 = 선 아이콘 + 메모 입력, 테두리·동그라미 없음', mh && mh.t === '메모 입력' && mh.ic && mh.bw === '0px' && parseFloat(mh.br) < 12, JSON.stringify(mh));
  await p.mouse.move(5, 300); await p.waitForTimeout(200);
  // ⑤ 인쇄 모양: 소금 고르기
  await p.click('#svPartBtn'); await p.waitForTimeout(200);
  await p.evaluate(() => { const l = [...document.querySelectorAll('#svPartPop label')].find(x => /^소금/.test(x.textContent.trim())); l.querySelector('input').click(); });
  await p.waitForFunction(() => document.querySelectorAll('#svWrap .sv-prn-page').length > 0 && window.__prn.lay(), null, { timeout: 30000 });
  await p.waitForTimeout(1200);
  ok('⑥ 보기 창 단추 = 📄 인쇄 모양 끄기(켜짐)', await p.evaluate(() => /인쇄 모양 끄기/.test(document.getElementById('svPrnBtn').textContent)));
  await p.evaluate(() => document.getElementById('svPrnBtn').click()); await p.waitForTimeout(800);
  await p.click('#svPartBtn'); await p.waitForTimeout(200);
  const pb = await p.evaluate(() => { const b = document.getElementById('svPrnBtn'); return { t: b.textContent.trim(), h: b.getBoundingClientRect().height }; });
  ok('⑥ 끄면 [📄 PDF 만들기] 한 줄', pb.t === '📄 PDF 만들기' && pb.h < 48, JSON.stringify(pb));
  await p.evaluate(() => document.getElementById('svPrnBtn').click());
  await p.waitForFunction(() => document.querySelectorAll('#svWrap .sv-prn-page').length > 0 && window.__prn.lay(), null, { timeout: 30000 }); await p.waitForTimeout(1200);
  await p.keyboard.press('Escape'); await p.mouse.click(5, 300); await p.waitForTimeout(300);
  const sh = await p.evaluate(() => [...document.querySelectorAll('#svWrap .sv-prn-page .sv-strip')].map(e => getComputedStyle(e).boxShadow));
  ok('⑤ 인쇄 모양 띠에 그림자 없음(회색 줄)', sh.length > 3 && sh.every(x => x === 'none'), sh.slice(0, 3).join(' | '));
  const raw = await p.evaluate(() => { const L = window.__prn.raw(), pg = L.pages[0], h = pg.find(x => x.head), s1 = pg.find(x => x.idx != null); return { hc: (h && h.clips || []).map(c => [c.x0, c.x1, c.y0, c.y1]), s1: s1 && { y0: s1.y0, y1: s1.y1, w: (s1.wouts || []).map(c => [c.x0, c.x1, c.y0, c.y1]) } }; });
  const inS1 = raw.hc.filter(c => raw.s1 && c[3] > raw.s1.y0 && c[2] < raw.s1.y1 && c[0] > 300);   // 제목 부분 오른쪽 글(작곡·편곡) 중 첫 띠 높이에 걸친 것
  ok('⑤ 제목 부분 작곡·편곡 글이 첫 띠에서는 흰 칸으로 가려짐(두 번 안 보임)', inS1.length > 0 && inS1.every(c => raw.s1.w.some(w => w[0] <= c[0] && w[1] >= c[1] && w[2] <= c[2] && w[3] >= c[3])), JSON.stringify(raw));
  await p.screenshot({ path: '/tmp/pw383-prn.png' });
  // ⑦ 나란히 보기
  await p.click('#viewSide'); await p.waitForTimeout(1500);
  await p.waitForFunction(() => document.querySelectorAll('#svWrap .sv-prn-page').length > 0 && window.__prn.lay() && document.querySelectorAll('#recWrap .rec-chunk').length > 0, null, { timeout: 60000 }).catch(() => {});
  await p.waitForTimeout(1500);
  ok('⑦ 나란히 보기: 왼쪽 원본 칸도 인쇄 모양, 인쇄 모양 줄 보임', await p.evaluate(() => document.querySelectorAll('#svWrap .sv-prn-page').length > 0 && !document.getElementById('svPrnBar').hidden));
  ok('  오른쪽 인식 악보는 원본과 같은 단 나눔(A4 쪽 아님)', await p.evaluate(() => !document.querySelector('#recWrap .rec-prn-page') && document.querySelectorAll('#recWrap .rec-chunk').length > 0));
  const sp = await p.evaluate(() => window.__sideSpan(40));
  ok('  40번째 마디 자리: 두 칸 모두', !!(sp.pdf && sp.rec), JSON.stringify(sp));
  await p.evaluate(() => { const w = document.getElementById('svWrap'), s = window.__sideSpan(60); w.scrollTop = Math.max(0, s.pdf[0] - w.clientHeight / 3 + 4); }); await p.waitForTimeout(1200);
  const sb = await p.evaluate(() => window.__sideBars());
  ok('  왼쪽(인쇄 모양)을 넘기면 오른쪽도 같은 마디로', sb.pdf >= 0 && Math.abs(sb.pdf - sb.rec) <= 2, JSON.stringify(sb));
  await p.screenshot({ path: '/tmp/pw383-side.png' });
  // ⑧ 단추 폭
  const lw = await p.evaluate(() => [...document.querySelectorAll('#svLabLbl .btn')].map(e => Math.round(e.getBoundingClientRect().width)));
  ok('⑧ 음표만·율명·구음 같은 폭', lw.length === 3 && Math.max(...lw) - Math.min(...lw) <= 1, JSON.stringify(lw));
  const dw = await p.evaluate(() => ['rangeAll', 'dockLoop', 'abPick'].map(id => { const r = document.getElementById(id).getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
  ok('  전 구간·구간 반복·구간 고르기 같은 폭·높이', dw.every(x => x[0] === dw[0][0] && x[1] === dw[0][1] && x[0] > 60), JSON.stringify(dw));
  await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(600);
  const dw2 = await p.evaluate(() => ['rangeAll', 'dockLoop', 'abPick'].map(id => Math.round(document.getElementById(id).getBoundingClientRect().width)));
  ok('  1280 폭에서도 같은 폭', dw2.every(x => x === dw2[0] && x > 60), JSON.stringify(dw2));
  // ⑩ 384번: 연주 막대 아래 줄 단추를 창 폭에 맞춰 고르게(묶음 사이 같은 간격, 오른쪽 끝까지), 좁은 PC도 한 줄
  const spread = () => p.evaluate(() => { const row = document.querySelector('.dock .dock-row'), rr = row.getBoundingClientRect(), pl = document.getElementById('playBtn').getBoundingClientRect();
    const g = [...row.children].filter(e => e.offsetParent && !['barsStopBtn', 'dockLoop', 'abPick'].includes(e.id) && !e.classList.contains('transport')).map(e => { const b = e.getBoundingClientRect(); return e.classList.contains('dock-range') ? { left: b.left, top: b.top, right: document.getElementById('abPick').getBoundingClientRect().right } : b; });   // 385번: 구간 반복·구간 고르기는 [전 구간]과 한 묶음
    const gaps = [Math.round(g[0].left - pl.right)].concat(g.slice(1).map((b, i) => Math.round(b.left - g[i].right)));
    const sg = ['rangeAll', 'dockLoop', 'abPick'].map(id => document.getElementById(id).getBoundingClientRect()), seg = [Math.round(sg[1].left - sg[0].right), Math.round(sg[2].left - sg[1].right), Math.round(sg[1].top - sg[0].top), Math.round(sg[2].top - sg[0].top)];
    return { gaps, seg, tops: [...new Set(g.map(b => Math.round(b.top)))], rightGap: Math.round(rr.right - g[g.length - 1].right) }; });
  for (const w of [2000, 1440, 1000, 920]) {
    await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(500);
    const sp = await spread(), inner = sp.gaps.slice(1);
    ok(`⑩ ${w}: 연주 막대 단추 고르게·한 줄·오른쪽 끝까지`, sp.tops.length === 1 && Math.max(...inner) - Math.min(...inner) <= 2 && sp.rightGap < 40 && (w < 1400 || Math.min(...inner) > 40), JSON.stringify(sp));
    ok(`  ${w}: [전 구간 | 구간 반복 | 구간 고르기] 붙은 한 묶음(테두리 1px 겹침)`, sp.seg.every(x => Math.abs(x) <= 1), JSON.stringify(sp.seg));
  }
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(400);
  // ⑪ 386번: [전 구간] 켜짐 표시 — 범위가 곡 전체면 노랗게, 좁히면 꺼지고, 누르면 다시 켜짐
  const raSt = () => p.evaluate(() => { const b = document.getElementById('rangeAll'); return { on: b.getAttribute('aria-pressed'), c: getComputedStyle(b).color, from: document.getElementById('from').value, to: document.getElementById('to').value }; });
  await p.evaluate(() => document.getElementById('rangeAll').click()); await p.waitForTimeout(200);
  const ra1 = await raSt();
  await p.fill('#from', '5'); await p.press('#from', 'Enter'); await p.evaluate(() => document.getElementById('from').dispatchEvent(new Event('change'))); await p.waitForTimeout(200);
  const ra2 = await raSt();
  await p.click('#rangeAll'); await p.waitForTimeout(200);
  const ra3 = await raSt();
  ok('⑪ [전 구간] 켜짐 표시: 곡 전체면 켬(노랑), 범위를 좁히면 끔, 누르면 다시 켬', ra1.on === 'true' && ra2.on === 'false' && ra3.on === 'true' && ra3.from === '1' && ra1.c !== ra2.c, JSON.stringify([ra1, ra2, ra3]));
  // ⑨ 설정 칸
  await p.evaluate(() => { window.__layOpen && window.__layOpen(true); document.getElementById('tab-play').click(); }); await p.waitForTimeout(400);
  const so = await p.evaluate(() => { const w = id => Math.round(document.getElementById(id).getBoundingClientRect().width); const lb = document.getElementById('rehMode').closest('label').getBoundingClientRect(), rm = document.getElementById('rehMode').getBoundingClientRect(); return { div: w('optMetroDiv'), vol: w('optMetroVol'), rest: w('optRest'), reh: Math.round(rm.width), lab: Math.round(lb.width), dl: Math.round(rm.left - lb.left) }; });
  ok('⑨ [연주] 고르기 칸 셋 같은 폭', so.div === so.vol && so.vol === so.rest && so.div > 100, JSON.stringify(so));
  ok('  줄 넘긴 [연습 번호를 누르면] 칸은 글 시작 ~ 끝까지', so.reh > so.div && so.reh >= so.lab - 30 && so.dl < 20, JSON.stringify(so));
  await p.evaluate(() => document.getElementById('tab-save').click()); await p.waitForTimeout(400);
  const sv = await p.evaluate(() => { const row = document.querySelector('.savebox .save-format-row') || document.getElementById('saveBtn').parentNode, lab = row.querySelector('label').getBoundingClientRect(), sel = document.getElementById('saveFormat').getBoundingClientRect(), bt = document.getElementById('saveBtn').getBoundingClientRect(); return { l: Math.round(bt.left - lab.left), r: Math.round(bt.right - sel.right), w: Math.round(bt.width) }; });
  ok('  [MP3 저장] 단추 = 형식 글자 시작 ~ 고르기 칸 끝', Math.abs(sv.l) <= 2 && Math.abs(sv.r) <= 2, JSON.stringify(sv));
  ok('  연주회 곡 목록 단추는 두 칸 차지', await p.evaluate(() => { const c = document.getElementById('ccOpen'); c.hidden = false; const a = document.getElementById('ghLoad').getBoundingClientRect(), z = c.parentNode.getBoundingClientRect(), r = c.getBoundingClientRect(); const o = r.width > a.width * 1.8 && Math.abs(r.left - a.left) <= 1 && Math.abs(r.right - z.right) <= 1; c.hidden = true; return o; }));
  ok('페이지 오류 없음', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fail ? 'FAIL ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
