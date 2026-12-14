const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리 — 맥 등은 SW_ROOT로 바꿈
// 316번: 파트보 여러 개로 만든 총보 내보내기 시험 — node test/pwscoreparts.cjs [접두어,접두어,…] [PDF 저장 경로]
//  ① MusicXML: 파트 순서 = 올린 순서, 곡 제목 = 파트보들의 곡 제목, 한 파트보의 줄·쪽 나눔을 쓰지 않음, 마디 수 = 합친 마디 × 파트 수, 여러 마디 쉼 없음
//  ② 올린 순서를 바꾸면 MusicXML 파트 순서도 바뀜
//  ③ 인식 악보 보기 '총보 전체'에서 [총보 PDF로 만들기] → 첫 단 오선 수 = 파트 수, PDF 저장(A4)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const pres = (process.argv[2] || '1a5f3f72,7bc63359,e0037946,176c9d6e,ba2d3c8f').split(','), SM = __SWR + '/samples/', OUT = process.argv[3] || '/tmp/pwscoreparts-out.pdf';
const picks = pres.map(pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; });
const PDFLIB = (process.env.PDFLIB || __SWR + '/work/pdflib/node_modules/pdf-lib/dist/pdf-lib.min.js');
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/', HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
async function load(ctx, files) {
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.route('https://cdn.jsdelivr.net/npm/pdf-lib@*/**', r => r.fulfill({ path: PDFLIB, contentType: 'text/javascript' }));
  await p.goto(HTML); await p.waitForTimeout(800);
  await p.setInputFiles('#partsInput', files);
  await p.waitForFunction(n => window.__st && window.__st.parts && window.__st.parts.length === n && window.__st.bars.length > 0 && /등록됨/.test(document.getElementById('partsFileName').textContent), files.length, { timeout: 180000 });
  await p.waitForTimeout(500); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  return { p, errs };
}
const xmlInfo = () => { const m = window.__swFileXml(); return { names: (m.match(/<part-name>[^<]*/g) || []).map(s => s.slice(11)), title: (/<work-title>([^<]*)/.exec(m) || [])[1], brk: (m.match(/<print new-(page|system)/g) || []).length, meas: (m.match(/<measure /g) || []).length, mrest: (m.match(/<multiple-rest>/g) || []).length, bars: window.__st.bars.length, labels: window.__st.parts.map(x => x.label), title0: window.__st.title }; };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('hapju-tips-edit', '1'); localStorage.removeItem('hapju-print'); } catch (e) {} });
  const { p, errs } = await load(ctx, picks);
  const X = await p.evaluate(xmlInfo);
  ok('MusicXML 파트 순서 = 올린 순서', X.names.join(',') === X.labels.join(','), X.names.join(','));
  ok('곡 제목 = 파트보의 곡 제목', X.title && X.title !== '파트보 합주' && X.title === X.title0, X.title);
  ok('파트보의 줄·쪽 나눔을 쓰지 않음', X.brk === 0, 'print ' + X.brk);
  ok('마디 수 = 합친 마디 × 파트 수', X.meas === X.bars * X.labels.length, X.meas + ' = ' + X.bars + '×' + X.labels.length);
  ok('여러 마디 쉼 없음', X.mrest === 0);
  // ② 올린 순서 바꾸기
  const rev = picks.slice().reverse(), o = await load(ctx, rev), X2 = await o.p.evaluate(xmlInfo);
  ok('거꾸로 올리면 파트 순서도 거꾸로', X2.names.join(',') === X.names.slice().reverse().join(','), X2.names.join(','));
  await o.p.close();
  // ③ 인식 악보 PDF
  await p.evaluate(() => document.getElementById('viewRec').click());
  await p.waitForFunction(() => document.querySelectorAll('#recWrap .rec-chunk svg').length > 0, null, { timeout: 90000 });
  await p.evaluate(() => document.getElementById('svPartBtn').click()); await p.waitForTimeout(200);
  await p.evaluate(() => document.querySelector('#svPartPop .pp-all').click()); await p.waitForTimeout(400);
  ok("'총보 전체'에서 [총보 PDF로 만들기] 켜짐", await p.evaluate(() => { const b = document.getElementById('svPrnBtn'); return !!b && !b.disabled && /총보 PDF/.test(b.textContent); }));
  await p.evaluate(() => document.getElementById('svPrnBtn').click());
  await p.waitForFunction(() => document.querySelectorAll('#recWrap .rec-prn-page svg').length > 0 && window.__prn.lay(), null, { timeout: 90000 });
  await p.waitForTimeout(500);
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  const L = await p.evaluate(() => window.__prn.lay());
  const st = await p.evaluate(() => { const c = document.querySelector('#recWrap .rec-prn-page'); return { staves: c.querySelector('g.measure').querySelectorAll('g.staff').length, txt: [...c.querySelectorAll('text')].map(t => t.textContent).join('') }; });
  ok('첫 단 오선 = 파트 수', st.staves === X.labels.length, st.staves);
  ok('악기 이름이 올린 순서로', (() => { let at = -1; for (const n of X.labels) { const k = st.txt.replace(/\s/g, '').indexOf(n.replace(/\s/g, ''), at + 1); if (k < 0) return false; at = k; } return true; })(), st.txt.slice(0, 80));
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 180000 }), p.evaluate(() => document.getElementById('prnSave').click())]);
  await dl.saveAs(OUT);
  const nm = await p.evaluate(() => window.__prnLast && window.__prnLast.name);
  const PL = require(PDFLIB.replace('pdf-lib.min.js', 'pdf-lib.js')), doc = await PL.PDFDocument.load(fs.readFileSync(OUT)), pg = doc.getPage(0).getSize();
  ok('PDF 저장(이름 곡_총보.pdf, 쪽 수 = 카드 수, A4)', /_총보\.pdf$/.test(nm) && doc.getPageCount() === L.pages && Math.abs(pg.width - 595.28) < 0.1, nm + ' ' + doc.getPageCount() + '쪽');
  ok('페이지 오류 없음', !errs.length, errs.join(' | '));
  console.log(fail ? `FAIL ${fail}` : 'ALL OK'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
