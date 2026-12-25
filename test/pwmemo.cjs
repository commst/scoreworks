const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 319~321번 시험: 마디 메모 — 도구줄 [📝 메모 ▾] 메뉴(메모 설정 기본 색·크기), 정보 줄 [📝 메모] → 그 자리에서 쓰기, 마우스 옆 📝 아이콘 → 그 자리에 쓰기,
// 글 일부 고르고 서식 줄로 색·크기, 📝 손잡이 끌어 옮기기(확대해도 마디 기준), 메모 쓰기 모드, 원본·인식 악보 쪽지, 목록, 이 기기 저장, 설정 묶음,
// MusicXML(고를 때만, 글 일부마다 words), 인쇄 모양(원본 PDF 그림 / 인식 악보 글), 자리 되돌리기, 지우기
// NODE_PATH=$NPM_TOOLS/node_modules node test/pwmemo.cjs [접두어]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), cp = require('child_process');
const { pdfErrs } = require('./_pdfcheck.cjs');
const pre = process.argv[2] || 'e8f58449', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf', OUT = '/tmp/pwmemo-out.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const PDFLIB = (process.env.PDFLIB || __SWR + '/work/pdflib/node_modules/pdf-lib/dist/pdf-lib.min.js');
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/', HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(() => { try { localStorage.setItem('hapju-tips-edit', '1'); } catch (e) {} });
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.route('https://cdn.jsdelivr.net/npm/pdf-lib@*/**', r => r.fulfill({ path: PDFLIB, contentType: 'text/javascript' }));
  const load = async () => {
    await p.goto(HTML); await p.waitForTimeout(800);
    await p.setInputFiles('#pdfInput', t);
    await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
    await p.waitForTimeout(800); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
    await p.click('#viewScore'); await p.waitForTimeout(800);
  };
  const L = () => p.evaluate(() => window.__memo.list());
  await load();
  // 메모 설정: 기본 색 빨강
  await p.click('#svMemo'); await p.waitForTimeout(200);
  ok('[📝 메모 ▾] 메뉴 열림', await p.evaluate(() => !document.getElementById('memoPop').hidden));
  await p.click('#memoPop .memo-c[title="빨강"]'); await p.click('#memoPop .memo-s[data-s="2"]');
  if (process.env.SHOT4) await p.screenshot({ path: process.env.SHOT4 });
  ok('기본 색 기억', await p.evaluate(() => localStorage.getItem('hapju-memocolor') === '#d32f2f'));
  await p.mouse.click(5, 300); await p.waitForTimeout(200);
  ok('바깥 누르면 메뉴 닫힘', await p.evaluate(() => document.getElementById('memoPop').hidden));
  // 정보 줄 [상세 ▸] → [📝 메모 쓰기] → 그 자리에서 쓰기(346번에 정보 줄 [📝 메모]를 뺌)
  await p.evaluate(() => { const r = window.__svBarRect(0, 'pdf'), w = document.getElementById('svWrap'); w.scrollTop += r.top - w.getBoundingClientRect().top - 150; });
  await p.waitForTimeout(400);
  const q0 = await p.evaluate(() => { const q = window.__svBarRect(0, 'pdf'); return { x: (q.left + q.right) / 2, y: (q.top + q.bottom) / 2 }; });
  await p.mouse.move(q0.x, q0.y); await p.waitForTimeout(500);
  const n1 = parseInt(await p.evaluate(() => document.querySelector('#svInfo .si-num').textContent));
  await p.click('#svInfo .si-more'); await p.waitForTimeout(300); await p.click('.bt-memo-b'); await p.waitForTimeout(400);
  ok('정보 줄 [📝 메모] → 그 자리에서 쓰기', await p.evaluate(n => window.__memo.editing() === n && !!document.querySelector('#svWrap .sv-memo.editing') && !!document.querySelector('.memo-fmt'), n1), String(n1));
  await p.keyboard.type('조금 빠르게'); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  let M = await L();
  ok('Enter로 저장(기본 색 빨강)', M.length === 1 && M[0].n === n1 && M[0].t === '조금 빠르게' && M[0].c === '#d32f2f', JSON.stringify(M));
  ok('원본 악보 위 쪽지', await p.evaluate(n => window.__memo.tags().includes('pdf:' + n), n1));
  ok('도구줄 [📝 메모 1 ▾]', await p.evaluate(() => document.getElementById('svMemo').textContent.trim() === '메모 1 ▾' && !!document.querySelector('#svMemo svg.ic')));
  // 마우스 옆 📝 아이콘 → 12마디 근처에 새 메모(여러 줄)
  const p12 = await p.evaluate(() => { const k = 11; const w = document.getElementById('svWrap'), r0 = window.__svBarRect(k, 'pdf'); w.scrollTop += r0.top - w.getBoundingClientRect().top - 250; const r = window.__svBarRect(k, 'pdf'); return { x: r.left + r.width * 0.4, y: r.top + 70 }; });
  await p.waitForTimeout(400);
  await p.mouse.move(p12.x - 30, p12.y); await p.mouse.move(p12.x, p12.y, { steps: 3 }); await p.waitForTimeout(700);
  const hv = await p.evaluate(() => { const e = document.querySelector('.memo-hover'); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  ok('마우스를 멈추면 📝 아이콘', !!hv);
  if (hv) { await p.mouse.move(hv.x, hv.y, { steps: 4 }); await p.waitForTimeout(200); await p.mouse.click(hv.x, hv.y); }
  await p.waitForTimeout(400);
  const n12 = await p.evaluate(() => window.__memo.editing());
  ok('아이콘을 누르면 그 자리에 쓰기(재생 안 함)', n12 > 0 && await p.evaluate(() => { const a = document.querySelector('audio'); return !(a && !a.paused); }), String(n12));
  await p.keyboard.type('홍길동'); await p.keyboard.press('Shift+Enter'); await p.keyboard.type('이 마디는 무시'); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  M = await L(); let m12 = M.find(m => m.n === n12);
  ok('여러 줄 메모 저장 + 그 자리(x·y)', m12 && m12.t === '홍길동\n이 마디는 무시' && m12.x != null, JSON.stringify(m12));
  const tagAt = await p.evaluate(n => { const r = document.querySelector(`#svWrap .sv-memo[data-bar="${n}"]`).getBoundingClientRect(); return { x: r.left, y: r.top }; }, n12);
  ok('쪽지가 누른 자리에(±4px)', Math.abs(tagAt.x - p12.x) < 4 && Math.abs(tagAt.y - p12.y) < 4, JSON.stringify([p12, tagAt]));
  // 글 일부 고르고 서식: '홍길동'만 파랑·아주 크게
  await p.click(`#svWrap .sv-memo[data-bar="${n12}"] .memo-b`); await p.waitForTimeout(300);
  ok('쪽지 글을 누르면 그 자리에서 고치기', await p.evaluate(n => window.__memo.editing() === n, n12));
  await p.evaluate(() => window.__memo.sel(0, 3)); await p.click('.memo-fmt .memo-c[title^="파랑"]'); await p.evaluate(() => window.__memo.sel(0, 3)); await p.click('.memo-fmt .memo-fs[data-s="4"]');
  if (process.env.SHOT3) await p.screenshot({ path: process.env.SHOT3 });
  await p.click('.memo-fmt .memo-fb.pri'); await p.waitForTimeout(400);
  m12 = (await L()).find(m => m.n === n12);
  ok('고른 부분만 색·크기', m12.r && m12.r[0].t === '홍길동' && m12.r[0].c === '#1565c0' && m12.r[0].s === 4 && m12.r[1].c === '#d32f2f' && m12.r[1].s === 2, JSON.stringify(m12.r));
  ok('쪽지에 글 일부 모양', await p.evaluate(n => { const sp = document.querySelector(`#svWrap .sv-memo[data-bar="${n}"] .memo-b span`); return sp && sp.textContent === '홍길동' && getComputedStyle(sp).fontSize === '18px'; }, n12));
  // 안 고르고 서식 = 메모 전체
  await p.evaluate(n => window.__memo.edit(n, window.__memo.ids(n)[0]), n1); await p.waitForTimeout(500);
  await p.click('.memo-fmt .memo-fs[data-s="3"]'); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  let m1 = (await L()).find(m => m.n === n1);
  ok('안 고르면 메모 전체 크기(크게)', m1.s === 3 && !m1.r, JSON.stringify(m1));
  // 📝 손잡이 끌어 옮기기
  await p.evaluate(n => document.querySelector(`#svWrap .sv-memo[data-bar="${n}"]`).scrollIntoView({ block: 'center' }), n1); await p.waitForTimeout(300);
  const t0 = await p.evaluate(n => { const e = document.querySelector(`#svWrap .sv-memo[data-bar="${n}"]`), h = e.querySelector('.memo-h').getBoundingClientRect(), r = e.getBoundingClientRect(); return { x: h.left + h.width / 2, y: h.top + h.height / 2, l: r.left, t: r.top }; }, n1);
  await p.mouse.move(t0.x, t0.y); await p.mouse.down(); await p.mouse.move(t0.x + 60, t0.y + 20, { steps: 4 }); await p.mouse.move(t0.x + 150, t0.y + 40, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500);
  m1 = (await L()).find(m => m.n === n1);
  ok('손잡이를 끌면 자리 저장', m1.x != null && !(await p.evaluate(() => window.__memo.editing())), JSON.stringify(m1));
  const t1 = await p.evaluate(n => { const r = document.querySelector(`#svWrap .sv-memo[data-bar="${n}"]`).getBoundingClientRect(); return { l: r.left, t: r.top }; }, n1);
  ok('놓은 자리에 쪽지(±3px)', Math.abs(t1.l - (t0.l + 150)) < 3 && Math.abs(t1.t - (t0.t + 40)) < 3, JSON.stringify([t0, t1]));
  const rel = () => p.evaluate(n => { const r = document.querySelector(`#svWrap .sv-memo[data-bar="${n}"]`).getBoundingClientRect(), b = window.__svBarRect(0, 'pdf'); return (r.left - b.left) / b.width; }, n1);
  const rA = await rel(); await p.click('#svZoomIn'); await p.waitForTimeout(1500); const rB = await rel();
  ok('확대해도 마디 기준 같은 자리', Math.abs(rA - rB) < 0.03, rA.toFixed(3) + ' / ' + rB.toFixed(3));
  await p.click('#svZoomOut'); await p.waitForTimeout(1200);
  ok('끌기·쓰기는 재생 안 함', await p.evaluate(() => { const a = document.querySelector('audio'); return !(a && !a.paused); }));
  // 메모 쓰기 모드: 20번째 마디 누르기
  await p.click('#svMemo'); await p.click('#memoModeBtn'); await p.waitForTimeout(200);
  ok('메모 쓰기 모드 줄', await p.evaluate(() => !document.getElementById('memoModeBar').hidden));
  const p20 = await p.evaluate(() => { const k = 19, w = document.getElementById('svWrap'), r0 = window.__svBarRect(k, 'pdf'); w.scrollTop += r0.top - w.getBoundingClientRect().top - 300; const r = window.__svBarRect(k, 'pdf'); return { x: r.left + r.width * 0.5, y: r.top + 120 }; });
  await p.waitForTimeout(400); await p.mouse.click(p20.x, p20.y); await p.waitForTimeout(400);
  const n20 = await p.evaluate(() => window.__memo.editing());
  ok('모드에서 누르면 그 자리에 쓰기(재생 안 함)', n20 > 0 && await p.evaluate(() => { const a = document.querySelector('audio'); return !(a && !a.paused); }), String(n20));
  await p.keyboard.type('여기 숨'); await p.mouse.click(p20.x + 200, p20.y - 60);   // 383번: 머리가 얇아져 +150은 떠 있는 연주 막대(진행 막대)에 닿음 — 악보 위 빈 곳 await p.waitForTimeout(400);
  ok('바깥을 누르면 저장(모드에서 새 메모는 안 생김)', await p.evaluate(n => { const l = window.__memo.list(); return l.some(m => m.n === n && m.t === '여기 숨') && l.length === 3 && !window.__memo.editing(); }, n20), JSON.stringify(await L()));
  await p.click('#memoModeBar .btn'); await p.waitForTimeout(200);
  ok('모드 끝내기', await p.evaluate(() => document.getElementById('memoModeBar').hidden));
  // 설정 묶음·MusicXML
  ok('설정 묶음에 memos(글 일부 r 포함)', await p.evaluate(n => { const S = window.__memo.settings(); const v = S.memos && Object.values(S.memos).find(m => m.n === n); return v && v.r && v.r.length === 2 && !!S.memosAt; }, n12));
  ok('MusicXML(기본): 메모 없음', await p.evaluate(() => !/조금 빠르게/.test(window.__memo.xml())));
  await p.evaluate(() => { const c = document.getElementById('xmlMemo'); c.checked = true; c.dispatchEvent(new Event('change')); });
  const xml = await p.evaluate(() => window.__memo.xml());
  ok('MusicXML(고르면): 글 일부마다 words', /<words color="#d32f2f" font-size="13">조금 빠르게<\/words>/.test(xml) && /<words color="#1565c0" font-size="16">홍길동<\/words><words color="#d32f2f" font-size="10"> · 이 마디는 무시<\/words>/.test(xml), (xml.match(/<words color[^>]*>[^<]*<\/words>/g) || []).slice(0, 4).join(' '));
  ok('화면용 XML에는 없음', await p.evaluate(() => !/조금 빠르게/.test(window.__swScreenXml())));
  // 인식 악보 쪽지
  await p.evaluate(() => document.getElementById('viewRec').click()); await p.waitForFunction(() => document.querySelectorAll('#recWrap .rec-chunk svg').length > 0, null, { timeout: 60000 }).catch(() => {});
  await p.waitForTimeout(1500);
  ok('인식 악보 위 쪽지(옮긴 자리)', await p.evaluate(n => { const e = document.querySelector(`#recWrap .sv-memo[data-bar="${n}"]`); return !!e && e.classList.contains('moved'); }, n1));
  await p.evaluate(() => document.getElementById('viewScore').click()); await p.waitForTimeout(800);
  // 다시 열기
  await p.waitForTimeout(6000);   // 저장소에 다 쓰기 전에(크롬은 몇 초 모아 씀) 곧바로 다시 열면 앞 내용이 읽힘(시험만의 일)
  await load(); await p.waitForFunction(() => window.__memo.list().length > 0, null, { timeout: 8000 }).catch(() => {});
  M = await L();
  ok('다시 열어도 메모 남음', M.length === 3 && M.find(m => m.n === n12).r.length === 2, JSON.stringify(M.map(m => m.n)));
  // 인쇄 모양(원본): 대금만
  await p.click('#svPartBtn'); await p.waitForTimeout(200);
  await p.evaluate(() => { const l = [...document.querySelectorAll('#svPartPop label')].find(x => /^대금/.test(x.textContent.trim())); l.querySelector('input').click(); }); await p.waitForTimeout(300);
  if (!(await p.evaluate(() => /끄기/.test(document.getElementById('svPrnBtn').textContent)))) await p.click('#svPrnBtn'); else await p.keyboard.press('Escape');   // 325번: 원본 악보는 고르면 바로 인쇄 모양
  await p.waitForFunction(() => document.querySelectorAll('#svWrap .sv-prn-page').length > 0 && window.__prn.lay(), null, { timeout: 30000 }); await p.waitForTimeout(1200);
  ok('인쇄 모양 화면에 쪽지', await p.evaluate(n => window.__memo.tags().includes('pdf:' + n), n1));
  await p.evaluate(() => { const a = document.querySelector('audio'); if (a) a.pause(); });
  await p.evaluate(() => window.__prn.make().then(r => { window.__pdfB = r.bytes; }));
  fs.writeFileSync(OUT, Buffer.from(await p.evaluate(() => window.__pdfB)));
  { const e = pdfErrs(OUT); ok('359 PDF 읽기 오류 없음', e.n === 0, e.n + '줄 ' + e.first); }
  const imgs = cp.execSync(`pdfimages -list "${OUT}" 2>/dev/null | tail -n +3 | awk '$3=="image"' | wc -l`).toString().trim();   // 359번: 오류 글이 많아도 멈추지 않게
  ok('PDF에 메모 그림 3개', +imgs === 3, imgs + '개');
  if (process.env.PNG) cp.execSync(`pdftoppm -r 80 -png -f 1 -l 1 "${OUT}" ${process.env.PNG}`);
  await p.evaluate(() => { const c = document.getElementById('prnMemo'); c.checked = false; c.dispatchEvent(new Event('change')); }); await p.waitForTimeout(1500);
  ok('메모 넣기 끄면 쪽지 없음', await p.evaluate(() => !document.querySelector('#svWrap .sv-memo')));
  await p.evaluate(() => { const c = document.getElementById('prnMemo'); c.checked = true; c.dispatchEvent(new Event('change')); }); await p.waitForTimeout(800);
  await p.evaluate(() => document.getElementById('viewRec').click()); await p.waitForTimeout(800);
  await p.evaluate(() => window.__prn.set(true));   // 325번: 인식 악보 인쇄 모양은 따로 켬
  await p.waitForFunction(() => document.querySelector('#recWrap .rec-prn-page svg'), null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(800);
  ok('인식 악보 인쇄 모양에 메모 글', await p.evaluate(() => /조금 빠르게/.test(document.getElementById('recWrap').textContent) && /홍길동/.test(document.getElementById('recWrap').textContent)));
  if (process.env.SHOT2) { await p.evaluate(() => { document.getElementById('recWrap').scrollTop = 0; }); await p.waitForTimeout(300); await p.screenshot({ path: process.env.SHOT2 }); }
  await p.evaluate(() => document.getElementById('viewScore').click()); await p.waitForTimeout(1200);
  // 자리 되돌리기·지우기
  await p.evaluate(n => window.__memo.edit(n, window.__memo.ids(n)[0]), n1); await p.waitForTimeout(600);
  await p.click('.memo-fmt .memo-fb:has-text("자리")'); await p.waitForTimeout(400);
  ok('자리 되돌리기', await p.evaluate(n => { const m = window.__memo.list().find(x => x.n === n); return m.x == null && m.s === 3; }, n1));
  await p.evaluate(n => window.__memo.edit(n, window.__memo.ids(n)[0]), n20); await p.waitForTimeout(600);
  await p.click('.memo-fmt .memo-fb[aria-label="메모 지우기"]'); await p.waitForTimeout(400);
  ok('메모 지우기', await p.evaluate(n => !window.__memo.list().some(m => m.n === n) && window.__memo.list().length === 2, n20));
  ok("지운 것도 설정에", await p.evaluate(n => !Object.values(window.__memo.settings().memos || {}).some(m => m.n === n), n20));
  // 326번: 줄 오른쪽 끝(쪽 가장자리)에 새 메모 — 쓰는 칸이 쪽 안에 보여야 함
  await p.click('#svPartBtn'); await p.waitForTimeout(200);
  await p.evaluate(() => { for (const l of document.querySelectorAll('#svPartPop label')) { const i = l.querySelector('input'); if (i && i.checked) i.click(); } }); await p.waitForTimeout(300);
  await p.evaluate(() => { const b = document.getElementById('prnOff'); if (b && b.offsetParent) b.click(); document.body.click(); }); await p.waitForTimeout(1200);
  for (const where of ['pdf', 'rec']) {
    if (where === 'rec') { await p.evaluate(() => document.getElementById('viewRec').click()); await p.waitForFunction(() => document.querySelectorAll('#recWrap .rec-chunk svg').length > 0, null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(1500); }
    const pt = await p.evaluate(w => { const host = document.querySelector(w === 'rec' ? '#recWrap .rec-chunk' : '#svWrap .sv-page:not(.sv-prn-head)'), wrap = document.getElementById(w === 'rec' ? 'recWrap' : 'svWrap'); host.scrollIntoView({ block: 'start' }); const r = host.getBoundingClientRect(), wr = wrap.getBoundingClientRect(); return { x: Math.min(r.right, wr.right) - 8, y: Math.max(r.top, wr.top) + 90 }; }, where);
    await p.waitForTimeout(300);
    await p.evaluate(([w, x, y]) => window.__memo.at(w, x, y), [where, pt.x, pt.y]); await p.waitForTimeout(400);
    const vis = await p.evaluate(w => { const t = document.querySelector('.sv-memo.editing'); if (!t) return 'no tag'; const r = t.getBoundingClientRect(), h = t.parentNode.getBoundingClientRect(), wr = document.getElementById(w === 'rec' ? 'recWrap' : 'svWrap').getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { inHost: r.right <= h.right + 1 && r.left >= h.left - 1, inWrap: r.right <= wr.right + 1, hit: !!(e && t.contains(e)) }; }, where);
    ok(`[${where}] 쪽 오른쪽 끝에서도 쓰는 칸이 보임`, vis.inHost && vis.inWrap && vis.hit, JSON.stringify(vis));
    await p.keyboard.type('끝'); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
    const saved = await p.evaluate(() => { const l = window.__memo.list(); return l.filter(m => m.t === '끝').map(m => m.n); }), sid = await p.evaluate(() => window.__memo.list().filter(m => m.t === '끝').map(m => m.id)[0]);
    ok(`[${where}] 저장되고 쪽 안에 보임`, saved.length === 1 && await p.evaluate(([w, n]) => { const t = document.querySelector(`#${w === 'rec' ? 'recWrap' : 'svWrap'} .sv-memo[data-bar="${n}"]`); if (!t) return false; const r = t.getBoundingClientRect(), h = t.parentNode.getBoundingClientRect(); return r.right <= h.right + 1; }, [where, saved[0]]), JSON.stringify(saved));
    await p.evaluate(([n, id]) => window.__memo.set(n, '', null, { id }), [saved[0], sid]); await p.waitForTimeout(300);
  }
  await p.evaluate(() => document.getElementById('viewScore').click()); await p.waitForTimeout(800);
  // 328번(사용자 12-21): 📝를 누를 때마다 새 메모(한 마디에 여러 개), 끌어 놓으면 그 마디로
  await p.evaluate(() => { for (const m of window.__memo.list()) window.__memo.set(m.n, '', null, { id: m.id }); }); await p.waitForTimeout(300);
  const bp = k => p.evaluate(k => { const w = document.getElementById('svWrap'), r0 = window.__svBarRect(k, 'pdf'); w.scrollTop += r0.top - w.getBoundingClientRect().top - 200; const r = window.__svBarRect(k, 'pdf'); return { x: r.left + r.width * 0.3, y: r.top + 70, l: r.left, t: r.top, w: r.width }; }, k);
  const writeAt = async (pt, txt) => { await p.evaluate(([x, y]) => window.__memo.at('pdf', x, y), [pt.x, pt.y]); await p.waitForTimeout(300); const e = await p.evaluate(() => [window.__memo.editing(), window.__memo.editId()]); await p.keyboard.type(txt); await p.keyboard.press('Enter'); await p.waitForTimeout(400); return e; };
  let q = await bp(0); const eA = await writeAt(q, 'A');
  const eB = await writeAt({ x: q.x + 70, y: q.y }, 'B');
  ok('같은 마디에서 📝를 또 누르면 새 메모', eA[0] === eB[0] && eA[1] !== eB[1] && await p.evaluate(n => window.__memo.ids(n).length === 2 && document.querySelectorAll(`#svWrap .sv-memo[data-bar="${n}"]`).length === 2, eA[0]), JSON.stringify([eA, eB]));
  // 사용자 제보 그대로: 1마디에 메모가 있을 때 다른 마디에서 마우스 옆 📝 → 1마디 메모가 열리지 않고 새 메모
  q = await bp(5); await p.waitForTimeout(300);
  await p.mouse.move(q.x - 30, q.y); await p.mouse.move(q.x, q.y, { steps: 3 }); await p.waitForTimeout(700);
  const hv2 = await p.evaluate(() => { const e = document.querySelector('.memo-hover'); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  if (hv2) { await p.mouse.move(hv2.x, hv2.y, { steps: 3 }); await p.mouse.click(hv2.x, hv2.y); await p.waitForTimeout(400); }
  const eC = await p.evaluate(() => [window.__memo.editing(), window.__memo.editId()]);
  ok('다른 마디에서 📝 → 1마디 메모가 아니라 새 메모', !!hv2 && eC[0] !== eA[0] && eC[1] && eC[1] !== eA[1] && eC[1] !== eB[1], JSON.stringify([eA, eC]));
  await p.keyboard.type('C'); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  ok('메모 셋 저장, 앞 메모 글 그대로', await p.evaluate(() => window.__memo.list().map(m => m.t).sort().join('') === 'ABC'), JSON.stringify(await L()));
  // 정보 줄 [📝 …] — 메모가 있는 마디도 누르면 새 메모(있던 것 아래)
  q = await bp(0); await p.mouse.move(q.l + q.w * 0.5, q.t + 140); await p.waitForTimeout(500);
  await p.click('#svInfo .si-more'); await p.waitForTimeout(300); await p.click('.bt-memo-b'); await p.waitForTimeout(500);
  const eD = await p.evaluate(() => [window.__memo.editing(), window.__memo.editId()]);
  ok('정보 줄 [📝] → 메모가 있어도 새 메모', eD[0] === eA[0] && eD[1] !== eA[1] && eD[1] !== eB[1], JSON.stringify(eD));
  await p.keyboard.type('D'); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  ok('한 마디에 메모 셋', await p.evaluate(n => window.__memo.ids(n).length === 3, eA[0]));
  // 📝 손잡이로 끌어 다른 마디(같은 줄 3번째 마디)로
  const tg = await p.evaluate(id => { const e = document.querySelector(`#svWrap .sv-memo[data-id="${id}"]`); e.scrollIntoView({ block: 'center' }); const h = e.querySelector('.memo-h').getBoundingClientRect(), r = e.getBoundingClientRect(); return { x: h.left + h.width / 2, y: h.top + h.height / 2, l: r.left, t: r.top }; }, eD[1]);
  const dst = await p.evaluate(() => { const r = window.__svBarRect(2, 'pdf'); return { x: r.left + r.width * 0.3, y: r.top + 60, n: window.__memo.list().length }; });
  const bar2 = await p.evaluate(() => { const r = window.__svBarRect(2, 'pdf'); const host = document.elementFromPoint(r.left + r.width * 0.3, r.top + 60); return host ? 1 : 0; });
  await p.mouse.move(tg.x, tg.y); await p.mouse.down(); await p.mouse.move(tg.x + 20, tg.y + 5, { steps: 3 }); await p.mouse.move(tg.x + (dst.x - tg.l), tg.y + (dst.y - tg.t), { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(500);
  const mv = await p.evaluate(id => window.__memo.list().find(m => m.id === id), eD[1]);
  const n3 = await p.evaluate(() => { const L = window.__memo.list(); return null; });
  ok('끌어 놓으면 놓은 마디로 옮겨 감', bar2 && mv && mv.n !== eA[0] && mv.t === 'D' && await p.evaluate(n => window.__memo.ids(n).length === 2, eA[0]), JSON.stringify(mv));
  ok('옛 자료(열쇠 = 마디 번호)도 읽음', await p.evaluate(() => { const o = window.__memo.clean({ 5: { t: '옛', c: '#d32f2f' } }); return o['5'] && o['5'].n === 5 && o['5'].t === '옛'; }));
  const xml2 = await p.evaluate(() => window.__memo.xml());
  ok('MusicXML: 한 마디 메모 여럿 모두', /<words[^>]*>A<\/words>/.test(xml2) && /<words[^>]*>B<\/words>/.test(xml2) && /<words[^>]*>D<\/words>/.test(xml2));
  ok('페이지 오류 없음', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fail ? `FAIL ${fail}` : 'ALL OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
