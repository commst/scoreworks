const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리 — 맥 등은 SW_ROOT로 바꿈
// 455번 시험(보기·인쇄·내보내기·첫 화면 깊은 점검): NODE_PATH=$NPM_TOOLS/node_modules HTML=dist/index.html node test/pw455.cjs [번호…]   (번호 없으면 모두, 약 2분)
//  1 달빛항해: 글꼴을 넣지 않은 글('2nd time only')이 원본 그림에 보임 · 대금 PDF에 그 글이 남고 장구 PDF에는 섞이지 않음 · 해금 PDF에 악센트+점이 위아래 모두
//  2 미락흘 해금 PDF: 맨 위 악기 꾸밈음 빗금이 옮겨 오지 않음, 음 그대로   3 연변목가(돌려 놓은 쪽): 악기 PDF·메모와 펜 필기가 제자리
//  4 MusicXML: 한 파트에서 같은 번호 이음줄이 겹치지 않음, 꺾쇠 시작·끝 짝   5 휴대폰(360px): [악보 파일] 창·보기 단추 줄·빠르기 표가 넘치거나 겹치지 않음
//  6 암호(수정 금지) PDF·옛 한글 글꼴(KSCms-UHC-H) PDF — python3 pikepdf와 @cantoo/pdf-lib 파일(CANTOO=…)이 있을 때만
const { chromium } = require('playwright'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const { pdfErrs, lineSig, sigCmp } = require('./_pdfcheck.cjs');
const SM = __SWR + '/samples/', HTML = 'file://' + path.resolve(process.env.HTML || path.join(__dirname, '../dist/index.html')), T = fs.mkdtempSync(path.join(os.tmpdir(), 'pw455-'));
const CANTOO = process.env.CANTOO || __SWR + '/work/cantoo/node_modules/@cantoo/pdf-lib/dist/pdf-lib.min.js';
const only = process.argv.slice(2), on = n => !only.length || only.includes(String(n));
let bad = 0, N = 0; const ok = (n, c, x) => { console.log((c ? 'ok   ' : 'FAIL ') + n + (x === undefined ? '' : ' — ' + x)); if (!c) bad++; };
const file = pre => path.join(SM, fs.readdirSync(SM).find(f => f.startsWith(pre)));
let B;
async function page(o = {}) {
  const ctx = await B.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, ...o }), p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(() => { try { localStorage.setItem('hapju-tips-edit', '1'); } catch (e) {} });
  const js = (r, f) => r.fulfill({ path: f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => js(r, __SWR + '/web/node_modules/pdfjs-dist/' + r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs')));
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => js(r, __SWR + '/work/vrv/node_modules/verovio/dist/' + r.request().url().split('/dist/')[1]));
  await p.route('https://cdn.jsdelivr.net/npm/pdf-lib@*/**', r => js(r, process.env.PDFLIB || __SWR + '/work/pdflib/node_modules/pdf-lib/dist/pdf-lib.min.js'));
  await p.route('https://cdn.jsdelivr.net/npm/@cantoo/**', r => fs.existsSync(CANTOO) ? js(r, CANTOO) : r.abort());
  await p.route(/pretendard|fonts\.g/, r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await p.goto(HTML); await p.waitForTimeout(600); return p;
}
async function open(p, f) {
  const t = path.join(T, 's' + (++N) + path.extname(f)); fs.copyFileSync(f, t); await p.evaluate(() => { document.getElementById('fileInfo').textContent = ''; }); await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다|못했습니다|없습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 180000 }); await p.waitForTimeout(900);
}
async function partPdf(p, re) {   // 고른 악기 원본 모양 PDF
  await p.evaluate(() => { document.getElementById('viewScore').click(); if (document.getElementById('svPartPop').hidden) document.getElementById('svPartBtn').click(); });
  const n = await p.evaluate(s => { const R = new RegExp(s), ns = [...document.querySelectorAll('#svPartPop label')].map(l => l.textContent.trim()), w = ns.find(x => R.test(x)); for (const x of ns) { const l = [...document.querySelectorAll('#svPartPop label')].find(q => q.textContent.trim() === x), i = l && l.querySelector('input'); if (i && i.checked !== (x === w)) i.click(); } const b = document.getElementById('svPartPop'); if (!b.hidden) document.getElementById('svPartBtn').click(); return w; }, re);
  await p.waitForTimeout(700); await p.waitForFunction(() => window.__prn.lay() && !window.__prn.lay().rec && !document.querySelector('#svWrap .sv-empty'), null, { timeout: 60000 }); await p.waitForTimeout(300);
  const r = await p.evaluate(() => window.__prn.make()), f = path.join(T, 'p' + (++N) + '.pdf'); fs.writeFileSync(f, Buffer.from(r.bytes)); return { f, n };
}
const glyphs = (p, pg = 0) => p.evaluate(k => window.__st.score.pages[k].glyphs.map(g => [g.code, String.fromCodePoint(g.raw || 32), g.font]), pg);
const ppm = (f, r, pg = 1) => { const o = path.join(T, 'r' + (++N)); cp.spawnSync('pdftoppm', ['-r', String(r), '-f', String(pg), '-l', String(pg), '-singlefile', f, o]); const b = fs.readFileSync(o + '.ppm'), h = b.toString('latin1', 0, 40).match(/^P6\s+(\d+)\s+(\d+)\s+255\s/); return { w: +h[1], h: +h[2], at: (x, y) => { const i = h[0].length + (Math.round(y) * +h[1] + Math.round(x)) * 3; return [b[i], b[i + 1], b[i + 2]]; } }; };

(async () => {
  B = await chromium.launch();
  if (on(1)) {
    const p = await page(); await open(p, file('6a8c363c')); await p.waitForFunction(() => document.querySelector('#svWrap canvas'), null, { timeout: 30000 }); await p.waitForTimeout(1500);
    const ink = await p.evaluate(() => { const c = document.querySelector('#svWrap canvas'), s = c.width / window.__st.score.pages[0].width, d = c.getContext('2d').getImageData(152 * s, 142.5 * s, 40 * s, 6 * s).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 128) n++; return n; });
    ok("1 글꼴을 넣지 않은 글('2nd time only' — 대금 위)이 원본 악보 그림에 보임", ink > 40, ink + '점');
    const A = await lineSig(p), txt = g => g.map(x => x[1]).join('').replace(/\s/g, '');
    for (const [re, want, name] of [['^대금', 1, '대금'], ['장구', 0, '장구'], ['^해금', 1, '해금']]) {
      const { f } = await partPdf(p, re), q = await page(); await open(q, f); const g = await glyphs(q), n = (txt(g).match(/2ndtimeonly/g) || []).length, e = pdfErrs(f);
      ok(`1 ${name} PDF 1쪽 '2nd time only'`, want ? n >= 1 : n === 0, n + '번' + (e.n ? ' 오류 ' + e.first : ''));
      if (name === '해금') { const c = k => g.filter(x => x[0] === k).length, r = sigCmp(A, await lineSig(q)); ok('1 해금 PDF: 악센트+점이 음 위(249)·아래(223) 모두', c(249) >= 8 && c(223) >= 8, c(249) + '·' + c(223)); ok('1 해금 PDF 음 그대로', r.ok, r.msg.slice(0, 160)); ok("1 해금 PDF 'simile'", /simile/.test(txt(g))); }
      await q.context().close();
    }
    ok('1 오류 없음', !p.errs.length, p.errs[0]); await p.context().close();
  }
  if (on(2)) {
    const p = await page(); await open(p, file('5b2e1f54')); const A = await lineSig(p), { f } = await partPdf(p, '^해금'), q = await page(); await open(q, f); const r = sigCmp(A, await lineSig(q)); let n = 0;
    for (let k = 0; k < await q.evaluate(() => window.__st.score.pages.length); k++) { const g = await q.evaluate(k => { const S = window.__st.score, T = S.layouts[k].staves; return S.pages[k].glyphs.filter(g => g.code === 222 && /special/i.test(g.font) && !T.some(t => g.oy > t.top - 12 && g.oy < t.bottom + 12)).length; }, k); n += g; }
    ok('2 미락흘 해금 PDF: 떨어진 꾸밈음 빗금 없음', n === 0, n + '개'); ok('2 음 그대로', r.ok, r.msg.slice(0, 160)); await p.context().close(); await q.context().close();
  }
  if (on(3)) {
    const p = await page(); await open(p, file('52271c34')); const A = await lineSig(p), { f } = await partPdf(p, '^소금'), q = await page(); await open(q, f); const r = sigCmp(A, await lineSig(q)); ok('3 돌려 놓은 쪽(연변목가) 소금 PDF: 음 그대로', r.ok, r.msg.slice(0, 160)); await q.context().close();
    await p.evaluate(() => { window.__memo.set(3, '여기부터 메모'); window.__st.inks = { a: { s: 'S', p: 0, t: 'pen', c: '#d02020', w: 3, d: [100, 30, 200, 30] } }; }); const m = await p.evaluate(() => window.__memo.pdf()), g = path.join(T, 'memo.pdf'); fs.writeFileSync(g, Buffer.from(m.bytes));
    const im = ppm(g, 72), c = im.at(150, 30); ok('3 메모 넣은 PDF: 펜 필기가 보이는 자리에(가로 쪽)', im.w > im.h && c[0] > 150 && c[1] < 110, im.w + '×' + im.h + ' ' + c); ok('3 메모·필기 수', m.count === 1 && m.inks === 1, m.count + '·' + m.inks); await p.context().close();
  }
  if (on(4)) for (const pre of ['2bc31eef', 'e8f58449']) {
    const p = await page(); await open(p, file(pre)); const [d] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), p.evaluate(() => document.getElementById('exportXmlBtn').click())]), x = path.join(T, pre + '.xml'); await d.saveAs(x);
    const s = fs.readFileSync(x, 'utf8'); let over = 0, wbad = 0, first = '';
    for (const P of s.split('<part id=').slice(1)) {
      const op = new Set(); let w = {}; const id = (P.match(/^"([^"]+)/) || [])[1];
      for (const M of P.split('<measure ').slice(1)) { const n = (M.match(/number="([^"]+)/) || [])[1]; for (const t of M.match(/<(slur|wedge) [^>]*>/g) || []) { const ty = (t.match(/type="(\w+)"/) || [])[1], k = (t.match(/number="(\d+)"/) || [0, '1'])[1]; if (t.startsWith('<slur')) { if (ty === 'start') { if (op.has(k)) { over++; first = first || `${id} ${n}마디 이음줄 ${k}`; } op.add(k); } else if (ty === 'stop') op.delete(k); } else if (ty === 'stop') { if (!w[k]) { wbad++; first = first || `${id} ${n}마디 꺾쇠`; } w[k] = 0; } else if (/crescendo|diminuendo/.test(ty)) { if (w[k]) { wbad++; first = first || `${id} ${n}마디 꺾쇠 겹침`; } w[k] = 1; } } }
    }
    ok(`4 ${pre} MusicXML: 이음줄 번호·꺾쇠 짝`, over <= 1 && wbad === 0, `겹친 이음줄 ${over} · 꺾쇠 ${wbad} ${first}`); await p.context().close();
  }
  if (on(5)) {
    const p = await page({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); await open(p, file('1a5f3f72')); await open(p, file('9203ad49'));
    const vs = await p.evaluate(() => { const a = document.getElementById('vsPerform').getBoundingClientRect(), b = document.querySelector('.bars-panel').getBoundingClientRect(); return [Math.round(a.right), Math.round(b.right)]; }); ok('5 보기 단추 줄이 칸 안에', vs[0] <= vs[1] - 10, vs.join('/'));
    await p.evaluate(() => document.getElementById('filesBtn').click()); await p.waitForTimeout(600); const fw = await p.evaluate(() => { const i = document.querySelector('.lv-inner'), c = document.getElementById('filesClose').getBoundingClientRect(); return { sw: i.scrollWidth, cw: i.clientWidth, x: Math.round(c.right), r: Math.round(i.getBoundingClientRect().right) }; }); ok('5 [악보 파일] 창이 옆으로 넘치지 않음', fw.sw <= fw.cw && fw.x < fw.r, JSON.stringify(fw));
    await p.evaluate(() => document.getElementById('filesClose').click()); await p.waitForTimeout(400); await p.click('.dock-tabs [data-tab=tempo]'); await p.waitForTimeout(800);
    const ov = await p.evaluate(() => { const o = []; for (const tr of document.querySelectorAll('#tempoBody tr')) { const E = [...tr.querySelectorAll('input,select,button,.src')].filter(e => e.offsetWidth).map(e => { const r = document.createRange(); r.selectNodeContents(e); return [e.className || e.tagName, /INPUT|SELECT|BUTTON/.test(e.tagName) ? e.getBoundingClientRect() : r.getBoundingClientRect()]; }); for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) { const a = E[i][1], b = E[j][1]; if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) o.push(E[i][0] + '×' + E[j][0]); } } return o; }); ok('5 빠르기 표 칸이 겹치지 않음', !ov.length, ov.slice(0, 4).join(', '));
    ok('5 오류 없음', !p.errs.length, p.errs[0]); await p.context().close();
  }
  if (on(6)) {
    const py = path.join(T, 'mk.py'), enc = path.join(T, 'enc.pdf'), ko = path.join(T, 'ko.pdf'); fs.writeFileSync(py, `import sys,pikepdf
from pikepdf import Name,Dictionary as D,Array as A
p=pikepdf.open(sys.argv[1]); p.save(sys.argv[2],encryption=pikepdf.Encryption(owner='abc',user='',R=6))
p=pikepdf.open(sys.argv[3]); g=p.pages[0]; M=p.make_indirect
fd=M(D(Type=Name.FontDescriptor,FontName=Name('/HYSMyeongJo-Medium'),Flags=6,FontBBox=A([0,-148,1001,880]),ItalicAngle=0,Ascent=752,Descent=-271,CapHeight=737,StemV=58))
df=M(D(Type=Name.Font,Subtype=Name.CIDFontType0,BaseFont=Name('/HYSMyeongJo-Medium'),CIDSystemInfo=D(Registry=pikepdf.String('Adobe'),Ordering=pikepdf.String('Korea1'),Supplement=1),FontDescriptor=fd,DW=1000))
g.Resources.Font['/KO1']=M(D(Type=Name.Font,Subtype=Name.Type0,BaseFont=Name('/HYSMyeongJo-Medium'),Encoding=Name('/KSCms-UHC-H'),DescendantFonts=A([df])))
g.contents_add(p.make_stream(b'q Q'),prepend=True); g.contents_add(p.make_stream(('q BT /KO1 14 Tf 1 0 0 1 60 %g Tm <%s> Tj ET Q'%(float(g.mediabox[3])-40,'가락을 살려서'.encode('cp949').hex())).encode())); p.save(sys.argv[4])
`);
    const r = cp.spawnSync('python3', [py, file('40c156c7'), enc, file('1a5f3f72'), ko]);
    if (r.status !== 0) console.log('건너뜀 6 (python3 pikepdf 없음)');
    else {
      const p = await page(); await open(p, ko); await p.waitForTimeout(1500);
      ok('6 옛 한글 글꼴(KSCms-UHC-H) 글을 읽음', (await glyphs(p)).map(x => x[1]).join('').replace(/\s/g, '').includes('가락을살려서'));
      ok('6 그 글이 그림에도 보임', await p.evaluate(() => { const c = document.querySelector('#svWrap canvas'), s = c.width / window.__st.score.pages[0].width, d = c.getContext('2d').getImageData(60 * s, 27 * s, 90 * s, 15 * s).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 128) n++; return n > 100; }));
      if (!fs.existsSync(CANTOO)) console.log('건너뜀 6 암호 PDF (@cantoo/pdf-lib 파일 없음)');
      else { await open(p, enc); const A = await lineSig(p), { f } = await partPdf(p, '거문고'), q = await page(); await open(q, f); const c = sigCmp(A, await lineSig(q)); ok('6 수정·인쇄 금지 암호 PDF로 거문고 PDF', c.ok, c.msg.slice(0, 160)); await q.context().close(); }
      await p.context().close();
    }
  }
  await B.close(); fs.rmSync(T, { recursive: true, force: true }); console.log(bad ? 'FAILS ' + bad : 'ALL OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ERR', e.message); process.exit(1); });
