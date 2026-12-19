const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 319번 시험: 마디 메모 — 정보 줄 [📝 메모] → 쓰기 창(글·색) → 원본·인식 악보 위 쪽지, 목록, 이 기기 저장(다시 열어도), 설정 묶음(memos),
// MusicXML(고를 때만 words), 인쇄 모양(원본: 쪽지 + PDF 그림 / 인식: Verovio 글), 지우기
// NODE_PATH=$NPM_TOOLS/node_modules node test/pwmemo.cjs [접두어]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), cp = require('child_process');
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
  await load();
  // 정보 줄에서 쓰기: 5마디 위에 마우스
  const r5 = await p.evaluate(() => { const k = window.__memoK = 4; const q = window.__svBarRect(k, 'pdf'); return { x: (q.left + q.right) / 2, y: (q.top + q.bottom) / 2 }; });
  await p.evaluate(() => { const r = window.__svBarRect(4, 'pdf'), w = document.getElementById('svWrap'); w.scrollTop += r.top - w.getBoundingClientRect().top - 120; });
  await p.waitForTimeout(400);
  const q5 = await p.evaluate(() => { const q = window.__svBarRect(4, 'pdf'); return { x: (q.left + q.right) / 2, y: (q.top + q.bottom) / 2 }; });
  await p.mouse.move(q5.x, q5.y); await p.waitForTimeout(500);
  const num5 = await p.evaluate(() => { const b = document.querySelector('#svInfo .si-num'); return b && b.textContent; });
  ok('정보 줄에 [📝 메모]', await p.evaluate(() => !!document.querySelector('#svInfo .si-memo')), num5);
  await p.click('#svInfo .si-memo'); await p.waitForTimeout(300);
  ok('메모 창 열림', await p.evaluate(() => !!document.querySelector('.memo-dlg .memo-ta')));
  await p.fill('.memo-dlg .memo-ta', '조금 빠르게');
  await p.click('.memo-dlg .memo-c[title="빨강"]');
  await p.click('.memo-dlg .btn.primary'); await p.waitForTimeout(400);
  const n5 = parseInt(num5);
  let L = await p.evaluate(() => window.__memo.list());
  ok('메모 저장(글·빨강)', L.length === 1 && L[0].n === n5 && L[0].t === '조금 빠르게' && L[0].c === '#d32f2f', JSON.stringify(L));
  ok('원본 악보 위 쪽지', await p.evaluate(n => window.__memo.tags().includes('pdf:' + n), n5), JSON.stringify(await p.evaluate(() => window.__memo.tags())));
  ok('정보 줄 단추에 글', await p.evaluate(() => /조금 빠르게/.test(document.querySelector('#svInfo .si-memo').textContent)));
  ok('도구줄 [📝 메모 1]', await p.evaluate(() => document.getElementById('svMemo').textContent === '📝 메모 1'));
  // 목록에서 새 메모(12마디, 여러 줄, 색 기억 = 빨강)
  await p.click('#svMemo'); await p.waitForTimeout(300);
  ok('목록에 5마디', await p.evaluate(n => !!document.querySelector(`.memo-row[data-n="${n}"]`), n5));
  await p.fill('.memo-add input', '12'); await p.click('.memo-add .btn'); await p.waitForTimeout(300);
  await p.fill('.memo-dlg .memo-ta', '홍길동\n이 마디는 무시'); await p.keyboard.press('Control+Enter'); await p.waitForTimeout(400);
  L = await p.evaluate(() => window.__memo.list());
  ok('목록에서 12마디 메모(Ctrl+Enter, 마지막 색)', L.length === 2 && L[1].n === 12 && L[1].c === '#d32f2f' && /\n/.test(L[1].t), JSON.stringify(L));
  ok('쪽지 글은 한 줄로', await p.evaluate(() => /홍길동 · 이 마디/.test((document.querySelector('#svWrap .sv-memo[data-bar="12"]') || {}).textContent || '')));
  if (process.env.SHOT) { await p.evaluate(() => { const e = document.querySelector('#svWrap .sv-memo'); e.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(800); await p.screenshot({ path: process.env.SHOT }); }
  // 쪽지 누르면 고치기 창(재생은 안 함)
  await p.evaluate(() => document.querySelector('#svWrap .sv-memo[data-bar="12"]').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300);
  await p.click('#svWrap .sv-memo[data-bar="12"]'); await p.waitForTimeout(300);
  ok('쪽지를 누르면 고치기 창', await p.evaluate(() => /12마디 메모/.test((document.querySelector('.memo-dlg h2') || {}).textContent || '')));
  if (process.env.SHOT3) await p.screenshot({ path: process.env.SHOT3 });
  await p.click('.memo-dlg .memo-c[title="파랑"]'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok('Esc도 저장(파랑)', await p.evaluate(() => window.__memo.list()[1].c === '#1565c0'));
  // 320번 글자 크기
  await p.evaluate(() => window.__memo.edit(1)); await p.waitForTimeout(200);
  await p.click('.memo-dlg .memo-s[data-s="3"]'); await p.click('.memo-dlg .btn.primary'); await p.waitForTimeout(400);
  ok('글자 크기 크게(3)', await p.evaluate(() => window.__memo.list()[0].s === 3));
  ok('쪽지 글자 14px', await p.evaluate(() => getComputedStyle(document.querySelector('#svWrap .sv-memo[data-bar="1"]')).fontSize === '14px'));
  // 320번 끌어 옮기기
  await p.evaluate(() => document.querySelector('#svWrap .sv-memo[data-bar="1"]').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300);
  const t0 = await p.evaluate(() => { const r = document.querySelector('#svWrap .sv-memo[data-bar="1"]').getBoundingClientRect(); return { x: r.left + 10, y: r.top + r.height / 2, l: r.left, t: r.top }; });
  await p.mouse.move(t0.x, t0.y); await p.mouse.down(); await p.mouse.move(t0.x + 60, t0.y + 20, { steps: 4 }); await p.mouse.move(t0.x + 150, t0.y + 40, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500);
  const M1 = await p.evaluate(() => ({ ...window.__memo.list()[0], dlg: !!document.querySelector('.memo-dlg') }));
  ok('끌면 자리 저장(x·y)', M1.x != null && M1.y != null && !M1.dlg, JSON.stringify(M1));
  const t1 = await p.evaluate(() => { const r = document.querySelector('#svWrap .sv-memo[data-bar="1"]').getBoundingClientRect(); return { l: r.left, t: r.top }; });
  ok('놓은 자리에 쪽지(±3px)', Math.abs(t1.l - (t0.l + 150)) < 3 && Math.abs(t1.t - (t0.t + 40)) < 3, JSON.stringify([t0, t1]));
  // 확대해도 마디 기준 같은 비율 자리
  const rel = () => p.evaluate(() => { const r = document.querySelector('#svWrap .sv-memo[data-bar="1"]').getBoundingClientRect(), b = window.__svBarRect(0, 'pdf'); return (r.left - b.left) / b.width; });
  const rA = await rel(); await p.click('#svZoomIn'); await p.waitForTimeout(1500); const rB = await rel();
  ok('확대해도 마디 기준 같은 자리', Math.abs(rA - rB) < 0.03, rA.toFixed(3) + ' / ' + rB.toFixed(3));
  await p.click('#svZoomOut'); await p.waitForTimeout(1200);
  ok('끌기는 재생 안 함', await p.evaluate(() => { const a = document.querySelector('audio'); return !(a && !a.paused); }));
  ok('재생 시작 안 함', await p.evaluate(() => { const a = document.querySelector('audio'); return !(a && !a.paused); }));
  // 설정 묶음·MusicXML
  ok('설정 묶음에 memos', await p.evaluate(n => { const S = window.__memo.settings(); return S.memos && S.memos[n] && S.memos[12] && !!S.memosAt; }, n5).catch(() => false));
  ok('MusicXML(기본): 메모 없음', await p.evaluate(() => !/조금 빠르게/.test(window.__memo.xml())).catch(e => String(e)));
  await p.evaluate(() => { const c = document.getElementById('xmlMemo'); c.checked = true; c.dispatchEvent(new Event('change')); });
  const xml = await p.evaluate(() => window.__memo.xml());
  ok('MusicXML(고르면): 마디 위 words·색', /<words color="#d32f2f" font-size="13">조금 빠르게<\/words>/.test(xml) && /홍길동 · 이 마디는 무시/.test(xml));
  ok('화면용 XML에는 없음', await p.evaluate(() => !/조금 빠르게/.test(window.__swScreenXml())));
  // 인식 악보 쪽지
  await p.evaluate(() => document.getElementById('viewRec').click()); await p.waitForFunction(() => document.querySelectorAll('#recWrap .rec-chunk svg').length > 0, null, { timeout: 60000 }).catch(() => {});
  await p.waitForTimeout(1500);
  ok('인식 악보 위 쪽지', await p.evaluate(n => window.__memo.tags().includes('rec:' + n), n5), JSON.stringify(await p.evaluate(() => window.__memo.tags())));
  ok('인식 악보도 옮긴 자리', await p.evaluate(() => { const e = document.querySelector('#recWrap .sv-memo[data-bar="1"]'); return !!e && e.classList.contains('moved'); }));
  await p.evaluate(() => document.getElementById('viewPdf') ? document.getElementById('viewPdf').click() : 0); await p.waitForTimeout(800);
  // 다시 열기: 이 기기에 남음
  await load();
  L = await p.evaluate(() => window.__memo.list());
  ok('다시 열어도 메모 남음', L.length === 2 && L[0].t === '조금 빠르게', JSON.stringify(L));
  // 인쇄 모양(원본): 대금만 고르고 PDF
  await p.click('#svPartBtn'); await p.waitForTimeout(200);
  await p.evaluate(() => { const l = [...document.querySelectorAll('#svPartPop label')].find(x => /^대금/.test(x.textContent.trim())); l.querySelector('input').click(); }); await p.waitForTimeout(300);
  await p.click('#svPrnBtn'); await p.waitForFunction(() => document.querySelectorAll('#svWrap .sv-prn-page').length > 0 && window.__prn.lay(), null, { timeout: 30000 }); await p.waitForTimeout(1200);
  ok('인쇄 모양에 메모 넣기(기본 켬)', await p.evaluate(() => document.getElementById('prnMemo').checked));
  ok('인쇄 모양 화면에 쪽지', await p.evaluate(n => window.__memo.tags().includes('pdf:' + n), n5));
  await p.evaluate(() => { const a = document.querySelector('audio'); if (a) a.pause(); });
  const r = await p.evaluate(() => window.__prn.make().then(r => { window.__pdfB = r.bytes; return r.pages; }));
  fs.writeFileSync(OUT, Buffer.from(await p.evaluate(() => window.__pdfB)));
  const imgs = cp.execSync(`pdfimages -list "${OUT}" | tail -n +3 | awk '$3=="image"' | wc -l`).toString().trim(); fs.copyFileSync(OUT, "/tmp/pwmemo-on.pdf");
  ok("PDF에 메모 그림 2개", +imgs === 2, imgs + '개 / ' + r + '쪽');
  if (process.env.PNG) cp.execSync(`pdftoppm -r 80 -png -f 1 -l 1 "${OUT}" ${process.env.PNG}`);
  await p.evaluate(() => { const c = document.getElementById('prnMemo'); c.checked = false; c.dispatchEvent(new Event('change')); }); await p.waitForTimeout(1500);
  ok('메모 넣기 끄면 쪽지 없음', await p.evaluate(() => !document.querySelector('#svWrap .sv-memo')));
  await p.evaluate(() => window.__prn.make().then(r => { window.__pdfB = r.bytes; }));
  fs.writeFileSync(OUT, Buffer.from(await p.evaluate(() => window.__pdfB)));
  ok('끄면 PDF에 그림 없음', +cp.execSync(`pdfimages -list "${OUT}" | tail -n +3 | wc -l`).toString().trim() === 0);
  await p.evaluate(() => { const c = document.getElementById('prnMemo'); c.checked = true; c.dispatchEvent(new Event('change')); }); await p.waitForTimeout(800);
  // 인식 악보 인쇄 모양: Verovio 글로
  await p.evaluate(() => document.getElementById('viewRec').click());
  await p.waitForFunction(() => document.querySelector('#recWrap .rec-prn-page svg'), null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(800);
  ok('인식 악보 인쇄 모양에 메모 글', await p.evaluate(() => /조금 빠르게/.test(document.getElementById('recWrap').textContent)));
  if (process.env.SHOT2) { await p.evaluate(() => { document.getElementById('recWrap').scrollTop = 0; }); await p.waitForTimeout(300); await p.screenshot({ path: process.env.SHOT2 }); }
  await p.evaluate(() => document.getElementById('viewScore').click()); await p.waitForTimeout(1200);
  // 지우기
  await p.evaluate(() => window.__memo.edit(12)); await p.waitForTimeout(200);
  await p.click('.memo-dlg .btn:has-text("메모 지우기")'); await p.waitForTimeout(300);
  ok('메모 지우기', await p.evaluate(() => window.__memo.list().length === 1));
  ok('지운 것도 설정에(memos에 12 없음)', await p.evaluate(() => { const S = window.__memo.settings(); return !S.memos[12]; }));
  await p.evaluate(() => window.__memo.edit(1)); await p.waitForTimeout(200);
  await p.click('.memo-dlg .memo-reset'); await p.waitForTimeout(400);
  ok('자리 되돌리기', await p.evaluate(() => { const m = window.__memo.list()[0]; return m.x == null && m.s === 3 && !document.querySelector('#svWrap .sv-memo.moved'); }));
  ok('페이지 오류 없음', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fail ? `FAIL ${fail}` : 'ALL OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
