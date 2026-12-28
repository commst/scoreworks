const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리 — 맥 등은 SW_ROOT로 바꿈
// 415번 시험: [PDF에 저장]에 펜 필기 — 획·형광펜·기호(경로·글자)를 'ScoreWorks 메모' 층 안 벡터로 그리고, 자료(ScoreWorksMemos)에 inks.
// 그 PDF를 새 기기에서 열면 필기가 그대로(고치고 지울 수 있음), 앱 안에서는 층을 감춰 겹쳐 보이지 않음, 다시 저장해도 자원이 쌓이지 않음
// NODE_PATH=$NPM_TOOLS/node_modules node test/pwinkpdf.cjs [접두어]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { pdfErrs } = require('./_pdfcheck.cjs');
const pre = process.argv[2] || 'e8f58449', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf', OUT = '/tmp/pick-inkpdf.pdf', OUT2 = '/tmp/pick-inkpdf2.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const PDFLIB = (process.env.PDFLIB || __SWR + '/work/pdflib/node_modules/pdf-lib/dist/pdf-lib.min.js');
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/', HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
const Lb = require(__SWR + '/work/pdflib/node_modules/pdf-lib');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
const look = async f => {   // 쪽마다 SWMemo 흐름의 그리기 명령·자원 수
  const d = await Lb.PDFDocument.load(fs.readFileSync(f)), out = { pages: [], info: null };
  for (const pg of d.getPages()) {
    const o = { S: 0, Tj: 0, Do: 0, gs: 0, oc: false, res: 0 }, mk = pg.node.lookup(Lb.PDFName.of('SWMemo'));
    const R = pg.node.lookup(Lb.PDFName.of('Resources')); if (R instanceof Lb.PDFDict) for (const k of ['XObject', 'ExtGState', 'Font']) { const D = R.lookup(Lb.PDFName.of(k)); if (D instanceof Lb.PDFDict) o.res += D.keys().filter(x => /^\/SW/.test(x.toString())).length; }
    if (mk instanceof Lb.PDFArray) { const st = mk.lookup(2); let by = Buffer.from(st.getContents()); if (st.dict.get(Lb.PDFName.of('Filter'))) by = zlib.inflateSync(by); const s = by.toString('latin1');
      o.oc = /\/OC \/SWMemoOC BDC/.test(s); o.S = (s.match(/\bS\n/g) || []).length; o.Tj = (s.match(/ Tj\b/g) || []).length; o.Do = (s.match(/ Do\b/g) || []).length; o.gs = (s.match(/\/SWInkHl[-\w]* gs/g) || []).length; }
    out.pages.push(o);
  }
  const info = d.getInfoDict().lookup(Lb.PDFName.of('ScoreWorksMemos')); out.info = info ? JSON.parse(info.decodeText()) : null; return out;
};
(async () => {
  const b = await chromium.launch();
  const page = async () => {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }), p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.addInitScript(() => { try { localStorage.setItem('hapju-tips-edit', '1'); localStorage.setItem('hapju-onboard', '1'); } catch (e) {} });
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
  const p = await page(); await load(p, t);
  const np = await p.evaluate(() => window.__memo.list().length);
  // 1쪽(쪽 0): 글 메모 하나 + 펜 획 + 형광펜, 2쪽(쪽 1): 기호 f(글자)·늘임표(경로)·크레셴도 — 2쪽은 필기만
  await p.evaluate(() => {
    window.__memo.set(1, '숨', '#d32f2f');
    const I = window.__ink;
    I.put('k1', { s: 'S', p: 0, t: 'pen', c: '#d63a3a', w: 1.2, d: [100, 300, 140, 310, 180, 305, 220, 320] });
    I.put('k2', { s: 'S', p: 0, t: 'hl', c: '#ffd23f', w: 8, d: [100, 340, 260, 340] });
    I.put('k3', { s: 'S', p: 1, t: 'sym', g: 'f', x: 200, y: 200, z: 14, c: '#1b1f2a' });
    I.put('k4', { s: 'S', p: 1, t: 'sym', g: 'fm', x: 300, y: 200, z: 14, c: '#2f5bd3' });
    I.put('k5', { s: 'S', p: 1, t: 'sym', g: 'cr', x: 420, y: 220, z: 14, c: '#1b1f2a' });
    I.put('kL', { s: 'L:없는파트', p: 0, t: 'pen', c: '#1b1f2a', w: 1, d: [10, 10, 50, 50] });   // 다른 PDF(함께 올린 파트보) 것 — 이 PDF 쪽에는 안 그림
  });
  const r = await p.evaluate(() => window.__memo.pdf());
  fs.writeFileSync(OUT, Buffer.from(r.bytes));
  ok('저장 결과: 메모 1·필기 5(다른 PDF 것 빼고)', r.count === 1 && r.inks === 5, JSON.stringify({ count: r.count, inks: r.inks }));
  let A = await look(OUT);
  const P0 = A.pages[0], P1 = A.pages[1];
  ok('1쪽: 층(OC) 안에 획 2개(선 그리기) + 형광펜 반투명 + 메모 그림', P0.oc && P0.S >= 2 && P0.gs === 1 && P0.Do === 1, JSON.stringify(P0));
  ok('2쪽: 필기만 있는 쪽도 층 안에 — 기호 글자(f) 1개 + 경로', P1.oc && P1.Tj === 1 && P1.S >= 2 && P1.Do === 0, JSON.stringify(P1));
  ok('자료에 inks(다른 PDF 것까지 모두 — 다시 열 때 잃지 않게)', A.info && A.info.inks && Object.keys(A.info.inks).length === 6 && A.info.inks.k3.g === 'f');
  { const e = pdfErrs(OUT); ok('필기 넣은 PDF 읽기 오류 없음', e.n === 0, e.n + '줄 ' + e.first); }
  // 2) 새 기기에서 열기: 필기가 자료에서 돌아오고, 앱 안에서는 층을 감춤(겹치지 않게)
  const q = await page(); await load(q, OUT); await q.waitForTimeout(800);
  const back = await q.evaluate(() => { const o = window.__ink.all(); return { n: Object.keys(o).length, k1: o.k1 && o.k1.d.length, k3: o.k3 && o.k3.g }; });
  ok('다시 열면 필기 6개가 그대로', back.n === 6 && back.k1 === 8 && back.k3 === 'f', JSON.stringify(back));
  ok('2쪽: PDF 층의 필기는 앱 안에서 감춤(층을 켜면 보임)', await q.evaluate(() => window.__memo.ocDiff(2)) > 50);
  await q.evaluate(() => window.__ink.svPaint()); await q.waitForTimeout(300);
  ok('화면에는 앱이 그린 필기(SVG)', await q.evaluate(() => document.querySelectorAll('#svWrap svg.ink-svg path, #svWrap svg.ink-svg text').length >= 4));
  // 3) 하나 지우고 다시 저장: 지운 것은 PDF에서도 빠지고, 메모 그림·필기 자원이 쌓이지 않음
  await q.evaluate(() => window.__ink.put('k4', null));
  const r2 = await q.evaluate(() => window.__memo.pdf()); fs.writeFileSync(OUT2, Buffer.from(r2.bytes));
  const B = await look(OUT2);
  ok('다시 저장: 필기 4개', r2.inks === 4 && Object.keys(B.info.inks).length === 5, String(r2.inks));
  ok('다시 저장해도 쪽 자원이 쌓이지 않음(1쪽 메모 그림·형광펜, 2쪽 글꼴)', B.pages[0].res === A.pages[0].res && B.pages[1].res === A.pages[1].res && B.pages[0].Do === 1 && B.pages[1].Tj === 1, JSON.stringify([A.pages[0].res, B.pages[0].res, A.pages[1].res, B.pages[1].res]));
  { const e = pdfErrs(OUT2); ok('다시 저장한 PDF 읽기 오류 없음', e.n === 0, e.n + '줄 ' + e.first); }
  // 다시 저장한 PDF를 또 열어 그대로 저장 → 파일 크기가 늘지 않음(앞서 넣은 그림·흐름·글꼴 개체를 지움 — pdf-lib은 안 쓰는 개체도 씀)
  { const w = await page(); await load(w, OUT2); await w.waitForTimeout(800); const r4 = await w.evaluate(() => window.__memo.pdf());
    ok('또 열어 다시 저장해도 파일이 커지지 않음', Math.abs(r4.bytes.length - r2.bytes.length) < 400 && r4.inks === 4, JSON.stringify([fs.statSync(OUT).size, r2.bytes.length, r4.bytes.length])); await w.context().close(); }
  // 4) 필기만 있을 때도 저장(메모 0개)
  await q.evaluate(() => { for (const m of window.__memo.list()) window.__memo.set(m.n, '', null, { id: m.id }); });
  const r3 = await q.evaluate(() => window.__memo.pdf());
  ok('메모 없이 필기만도 PDF에', r3.count === 0 && r3.inks === 4, JSON.stringify({ c: r3.count, i: r3.inks }));
  ok('오류 없음', !p.errs.length && !q.errs.length, [...p.errs, ...q.errs].join(' | '));
  await b.close();
  console.log(fail ? `${fail} FAIL` : 'ALL OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
