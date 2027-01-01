const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리 — 맥 등은 SW_ROOT로 바꿈
// 330번 시험: 메모 넣은 PDF 저장 — 연 PDF 전체에 메모(도장 주석, 'ScoreWorks 메모' 층)와 메모 자료(PDF 정보)를 넣고,
// 그 PDF를 새 기기(빈 저장소)에서 다시 열면 메모가 그대로 나오고 고치고 지울 수 있으며, 다시 저장하면 지운 메모 그림이 남지 않음
// 359번(점검 12번): 저장한 PDF를 끝까지 읽어 오류 0, 다시 열면 줄·마디마다 음 수가 원래 PDF와 같음(메모 그림이 음으로 읽히거나 PDF가 깨지지 않음)
// NODE_PATH=$NPM_TOOLS/node_modules node test/pwmemopdf.cjs [접두어]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const { pdfErrs, lineSig, sigCmp } = require('./_pdfcheck.cjs');
const pre = process.argv[2] || 'e8f58449', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf', OUT = '/tmp/pick-memopdf.pdf', OUT2 = '/tmp/pick-memopdf2.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const PDFLIB = (process.env.PDFLIB || __SWR + '/work/pdflib/node_modules/pdf-lib/dist/pdf-lib.min.js');
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/', HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
const Lb = require(__SWR + '/work/pdflib/node_modules/pdf-lib');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
const annots = async f => {   // 335번: 메모는 쪽 그림(SWMemo 흐름 안 Do 수), 주석(말풍선)은 없어야
  const zlib = require('zlib'), d = await Lb.PDFDocument.load(fs.readFileSync(f)); let n = 0, oc = 0, an = 0, cs = 0;
  for (const pg of d.getPages()) {
    const A = pg.node.Annots(); if (A) for (let i = 0; i < A.size(); i++) { const a = A.lookup(i); if (a.get(Lb.PDFName.of('SWMemo'))) an++; }
    const C = pg.node.lookup(Lb.PDFName.of('Contents')); cs += C instanceof Lb.PDFArray ? C.size() : 1;
    const mk = pg.node.lookup(Lb.PDFName.of('SWMemo')); if (!(mk instanceof Lb.PDFArray)) continue;
    const st = mk.lookup(2); let by = Buffer.from(st.getContents()); if (st.dict.get(Lb.PDFName.of('Filter'))) by = zlib.inflateSync(by);
    const t = by.toString('latin1'); n += (t.match(/ Do\b/g) || []).length; if (/\/OC \/SWMemoOC BDC/.test(t)) oc += (t.match(/ Do\b/g) || []).length;
  }
  const info = d.getInfoDict().lookup(Lb.PDFName.of('ScoreWorksMemos')); return { n, oc, an, cs, pages: d.getPageCount(), info: info ? JSON.parse(info.decodeText()) : null };
};
(async () => {
  const b = await chromium.launch();
  const page = async c0 => {
    const ctx = c0 || await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }), p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.addInitScript(() => { try { localStorage.setItem('hapju-tips-edit', '1'); } catch (e) {} });
    await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
    await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
    await p.route('https://cdn.jsdelivr.net/npm/pdf-lib@*/**', r => r.fulfill({ path: PDFLIB, contentType: 'text/javascript' }));
    return p;
  };
  const load = async (p, f) => {
    await p.goto(HTML); await p.waitForTimeout(800);
    await p.setInputFiles('#pdfInput', f);
    await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
    await p.waitForTimeout(800); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
    await p.click('#viewScore'); await p.waitForTimeout(1500);
  };
  // 1) 메모 셋(한 마디에 둘, 하나는 옮긴 자리) → 저장
  const p = await page(); await load(p, t);
  await p.evaluate(() => { const n0 = window.__memo.list().length; window.__memo.set(1, '조금 빠르게', '#d32f2f'); window.__memo.set(1, '홍길동', '#1565c0', { add: true }); window.__memo.set(9, '이 마디는 무시'); return n0; });
  await p.click('#svMemo'); await p.waitForTimeout(200);
  ok('[📝 메모 ▾]에 [💾 메모 넣은 PDF 저장]', await p.evaluate(() => { const b = document.getElementById('memoPdfBtn'); return !!b && !b.hidden && b.offsetParent !== null; }));
  await p.keyboard.press('Escape');
  const r = await p.evaluate(() => window.__memo.pdf());
  fs.writeFileSync(OUT, Buffer.from(r.bytes));
  let A = await annots(OUT);
  ok('메모 셋 모두 PDF 쪽 그림으로(층 OC 안), 주석(말풍선) 없음', r.count === 3 && A.n === 3 && A.oc === 3 && A.an === 0, JSON.stringify({ count: r.count, A }));
  const cs1 = A.cs;
  ok('쪽 수 그대로(연 PDF 전체)', A.pages === (await Lb.PDFDocument.load(fs.readFileSync(t))).getPageCount(), String(A.pages));
  ok('PDF 정보에 메모 자료', A.info && A.info.format === 'scoreworks-memos' && Object.values(A.info.memos).length === 3);
  ok('파일 이름 _메모.pdf', /_메모\.pdf$/.test(r.name), r.name);
  { const e = pdfErrs(OUT); ok('359 메모 넣은 PDF 읽기 오류 없음', e.n === 0, e.n + '줄 ' + e.first); }
  const A0 = await lineSig(p);
  // 2) 새 기기(빈 저장소)에서 그 PDF 열기
  const q = await page(); await load(q, OUT); await q.waitForFunction(() => window.__memo.list().length > 0, null, { timeout: 8000 }).catch(() => {});
  const L = await q.evaluate(() => window.__memo.list().map(m => m.n + ':' + m.t).sort());
  ok('다른 기기에서 열어도 메모 셋', JSON.stringify(L) === JSON.stringify(['1:조금 빠르게', '1:홍길동', '9:이 마디는 무시']), JSON.stringify(L));
  { const B = await lineSig(q), c = sigCmp(A0, B); ok('359 다시 열어 줄 수·마디마다 음 수 = 원래 PDF', B.lines.length === A0.lines.length && c.ok, B.lines.length + '/' + A0.lines.length + '줄 ' + c.msg); }
  // 그림 비교: 메모가 있는 쪽을 앱 방식(층 감춤)과 보통 방식으로 그려 다르면 = 다른 보기에서는 보이고 앱에서는 감춤
  const dif = await q.evaluate(() => window.__memo.ocDiff(1));
  ok('앱 안에서는 그려 넣은 메모 그림을 감추고 쪽지로 보임', dif > 200 && await q.evaluate(() => document.querySelectorAll('#svWrap .sv-memo').length >= 1), String(dif));
  ok('쪽지로 고치고 지울 수 있음', await q.evaluate(() => { const id = window.__memo.list().find(m => m.n === 9).id; window.__memo.set(9, '', null, { id }); window.__memo.set(1, '아주 빠르게', null, { id: window.__memo.list().find(m => m.t === '조금 빠르게').id }); return window.__memo.list().map(m => m.t).sort().join('|') === '아주 빠르게|홍길동'; }));
  const r2 = await q.evaluate(() => window.__memo.pdf()); fs.writeFileSync(OUT2, Buffer.from(r2.bytes));
  A = await annots(OUT2);
  { const e = pdfErrs(OUT2); ok('359 다시 저장한 PDF 읽기 오류 없음', e.n === 0, e.n + '줄 ' + e.first); }
  ok('다시 저장하면 지운 메모 그림이 남지 않음(흐름도 쌓이지 않음)', A.n === 2 && r2.count === 2 && Object.values(A.info.memos).length === 2 && A.cs <= cs1, JSON.stringify({ n: A.n, cs: A.cs, cs1 }));
  ok('다시 저장해도 이름이 _메모_메모가 아님', !/_메모_메모/.test(r2.name), r2.name);
  // 3) 다시 연 기기에서 새로 고침 → 이 기기 메모(고친 것)가 남음
  // 같은 탭에서 그 PDF를 다시 고르기(file:// 시험에서는 탭을 새로 읽으면 가끔 저장소가 늦게 보여서 — 시험만의 일)
  const q2 = q; await q2.evaluate(() => { document.getElementById('fileInfo').textContent = ''; window.__memo.wipe(); }); await q2.setInputFiles('#pdfInput', OUT);
  await q2.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 }); await q2.waitForTimeout(1500);
  const L3 = await q2.evaluate(() => window.__memo.list().map(m => m.t).sort().join('|'));
  ok('같은 기기에서 다시 열면 고친 메모(이 기기 것이 더 새것)', L3 === '아주 빠르게|홍길동', L3);
  // 456번(사용자 1-1 '원본 악보는 항상 보존'): [💾 메모 넣은 PDF 저장] — 늘 새 파일(저장 창에 이름_메모.pdf), 다음 저장은 묻지 않고 그 새 파일에, 원본 이름은 받지 않음(비워졌으면 도로 채움), 저장 창이 없으면 내려받기
  {
    const w = await page(); await load(w, t); const nm = 'pick-' + pre + '.pdf', size0 = fs.statSync(t).size;
    await w.evaluate(() => {
      window.__fake = (name, bad) => ({ name, kind: 'file', getFile: async () => ({ size: 0 }), queryPermission: async () => 'granted', requestPermission: async () => 'granted',
        createWritable: async () => ({ write: async b => { if (window.__bad) throw new Error('디스크 가득'); window.__wr = { name, n: b.length || b.byteLength }; }, close: async () => { window.__closed = name; }, abort: async () => { window.__aborted = name; } }) });
      window.showSaveFilePicker = async o => { window.__sugN = (window.__sugN || 0) + 1; window.__sug = o.suggestedName; return window.__fake(window.__pick || o.suggestedName); };
      window.__memo.set(window.__st.bars[0].number, '새 파일로');
    });
    const save = async () => { await w.evaluate(() => { window.__closed = window.__aborted = null; const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); }); if (await w.isHidden('#memoPdfBtn')) { await w.click('#svMemo'); await w.waitForTimeout(200); } await w.click('#memoPdfBtn'); await w.waitForFunction(() => window.__closed || window.__aborted, null, { timeout: 30000 }).catch(() => {}); await w.waitForTimeout(200); };
    await w.click('#svMemo'); await w.waitForTimeout(200);
    ok('[💾 메모 넣은 PDF 저장] 단추 하나', await w.evaluate(() => document.getElementById('memoPdfBtn').textContent === '💾 메모 넣은 PDF 저장' && !document.getElementById('memoPdfAsBtn')));
    await w.evaluate(n => { window.__pick = n; }, nm); await save();
    ok('저장 창에서 원본을 고르면 저장하지 않고, 비워진 원본은 도로 채움', await w.evaluate(([n, s]) => window.__closed === n && window.__wr.n === s && !window.__memoPdfLast && /다른 이름으로/.test(document.getElementById('msg').textContent), [nm, size0]), await w.evaluate(() => JSON.stringify([window.__closed, window.__wr, window.__memoPdfLast, document.getElementById('msg').textContent])));
    await w.evaluate(() => { window.__pick = ''; window.__sugN = 0; }); await save();
    ok('저장 창에 이름_메모.pdf', await w.evaluate(() => /_메모\.pdf$/.test(window.__sug || '') && window.__closed === window.__sug && window.__wr.n > 1000 && window.__memoPdfLast.how === 'as'), await w.evaluate(() => JSON.stringify([window.__sug, window.__closed, window.__memoPdfLast])));
    // 362번(사용자 12-25): 저장했다는 표시 — 단추 글이 3초 '✓ 저장했습니다', 겹쳐 뜨는 알림
    ok('362: 저장 뒤 단추 \'✓ 저장했습니다\'·알림이 겹쳐 뜸', await w.evaluate(() => { const b = document.getElementById('memoPdfBtn'), m = document.getElementById('msg'); return b.textContent === '✓ 저장했습니다' && b.classList.contains('done') && !m.hidden && /원본 PDF는 그대로/.test(m.textContent) && getComputedStyle(m).position === 'fixed'; }), await w.evaluate(() => document.getElementById('memoPdfBtn').textContent + ' | ' + document.getElementById('msg').textContent));
    await w.waitForTimeout(3200);
    ok('362: 3초 뒤 단추 글 되돌림', await w.evaluate(() => document.getElementById('memoPdfBtn').textContent === '💾 메모 넣은 PDF 저장'));
    await save(); ok('다시 저장은 묻지 않고 그 새 파일에', await w.evaluate(() => window.__sugN === 1 && /_메모\.pdf$/.test(window.__closed)), await w.evaluate(() => JSON.stringify([window.__sugN, window.__closed])));
    await w.evaluate(() => { window.__bad = 1; }); await save();
    ok('쓰다가 실패하면 바꿔 끼우지 않음·안내', await w.evaluate(() => /_메모\.pdf$/.test(window.__aborted) && !window.__closed && /원래 파일은 그대로/.test(document.getElementById('msg').textContent)), await w.evaluate(() => document.getElementById('msg').textContent));
    await w.close(); p.errs.push(...w.errs);
  }
  {   // 저장 창이 없는 브라우저(사파리·파이어폭스·휴대폰) → 새 파일로 내려받기
    const v = await page(); await load(v, t); await v.evaluate(() => { window.showSaveFilePicker = undefined; window.__memo.set(window.__st.bars[0].number, '내려받기'); });
    const dl = v.waitForEvent('download', { timeout: 30000 }).catch(() => null); await v.click('#svMemo'); await v.waitForTimeout(200); await v.click('#memoPdfBtn'); const d = await dl;
    ok('지원 안 하는 브라우저는 새 파일로 내려받음', !!d && await v.evaluate(() => window.__memoPdfLast.how === 'download' && /_메모\.pdf$/.test(window.__memoPdfLast.name)), await v.evaluate(() => JSON.stringify(window.__memoPdfLast)));
    await v.close(); p.errs.push(...v.errs);
  }
  // 331번(사용자 12-22): '파트보 열기'로 연 파트보 하나에서도 저장(합친 악보로 보고 막았음), 다시 파트보 열기로 열면 메모
  const PART = '/tmp/pick-memopart.pdf', PART2 = '/tmp/pick-memopart2.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(process.env.PART || '047aeebe')), PART);
  const loadPart = async (x, f) => {
    await x.goto(HTML); await x.waitForTimeout(800); await x.setInputFiles('#partsInput', f);
    await x.waitForFunction(() => window.__st && (window.__st.parts || []).length === 1 && document.getElementById('viewScore'), null, { timeout: 120000 }); await x.waitForTimeout(2500);
    await x.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); }); await x.click('#viewScore'); await x.waitForTimeout(1500);
  };
  const r3p = await page(); await loadPart(r3p, PART);
  const nP = await r3p.evaluate(() => { const n = window.__st.bars[1].number; window.__memo.set(n, '징 크게', '#d32f2f'); return n; });
  const r3 = await r3p.evaluate(() => window.__memo.pdf().then(r => r, e => ({ err: String(e && e.message || e) })));
  ok('파트보 열기로 연 파트보 하나도 메모 넣은 PDF 저장', !r3.err && r3.count === 1, r3.err || String(r3.count));
  if (!r3.err) {
    fs.writeFileSync(PART2, Buffer.from(r3.bytes)); A = await annots(PART2);
    ok('파트보: 메모 그림·자료', A.n === 1 && A.info && Object.values(A.info.memos).length === 1);
    { const e = pdfErrs(PART2); ok('359 파트보 메모 PDF 읽기 오류 없음', e.n === 0, e.n + '줄 ' + e.first); }
    const r4p = await page(); await loadPart(r4p, PART2); await r4p.waitForFunction(() => window.__memo.list().length > 0, null, { timeout: 8000 }).catch(() => {});
    ok('파트보 열기로 다시 열면(다른 기기) 메모', await r4p.evaluate(() => window.__memo.list().map(m => m.n + ':' + m.t).join('|')) === nP + ':징 크게', await r4p.evaluate(() => JSON.stringify(window.__memo.list())));
    ok('파트보: 앱에서는 그림 감춤', await r4p.evaluate(() => { const d = window.__st.parts[0].sc.doc; return !!d._swOc; }));
    p.errs.push(...r4p.errs);
  }
  p.errs.push(...r3p.errs);
  ok('페이지 오류 없음', !p.errs.length && !q.errs.length, [...p.errs, ...q.errs].slice(0, 3).join(' | '));
  await b.close(); console.log(fail ? `FAIL ${fail}` : 'ALL OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
