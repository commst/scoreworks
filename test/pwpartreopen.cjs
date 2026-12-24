const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리 — 맥 등은 SW_ROOT로 바꿈
// 322번 시험: 총보에서 만든 고른 악기 PDF를 ScoreWorks로 다시 열기
//  ① 원본 악보로 만든 PDF(원본 쪽을 넣고 띠만 보이게 자름): 가려진 다른 악기를 읽지 않음 — 줄 수·이름·마디 수가 총보의 그 줄과 같고 음도 같음,
//     만들 때 바꾼 악기 설정(소리 크기·타악 소리)이 그대로 들어옴
//  ② 인식 악보로 만든 PDF(그림): 함께 넣은 MusicXML로 읽음(줄 수·마디 수)
//  ③ 341번: 만든 PDF를 pdftotext로 읽어 오류 없음(338번 회귀 — 지운 개체를 가리키는 글꼴)
// NODE_PATH=$NPM_TOOLS/node_modules node test/pwpartreopen.cjs [접두어(기본 9203ad49 프론티어 총보)]   PICK=정규식,정규식
//  줄 하나: PICK='^대금' node test/pwpartreopen.cjs e8f58449 (남도아리랑 — 338번 회귀는 이 악보에서만 드러났음)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const pre = process.argv[2] || '9203ad49', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const PDFLIB = (process.env.PDFLIB || __SWR + '/work/pdflib/node_modules/pdf-lib/dist/pdf-lib.min.js');
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/', HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
const PICK = (process.env.PICK || '^꽹,^Brass').split(',').map(x => new RegExp(x));
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
async function page(b) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }), p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => p.errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(() => { try { localStorage.setItem('hapju-tips-edit', '1'); localStorage.removeItem('hapju-print'); } catch (e) {} });
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.route('https://cdn.jsdelivr.net/npm/pdf-lib@*/**', r => r.fulfill({ path: PDFLIB, contentType: 'text/javascript' }));
  await p.goto(HTML); await p.waitForTimeout(800); return p;
}
async function open(p, f) {
  await p.setInputFiles('#pdfInput', f);
  await p.waitForFunction(() => /읽었습니다|못/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(1200); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
}
const lines = p => p.evaluate(() => ({ info: document.getElementById('fileInfo').textContent, bars: window.__st.bars.length, xml: !!(window.__st.score && window.__st.score.xml), set: document.getElementById('setState').textContent,
  // 341번: 줄 하나뿐인 PDF는 줄 번호가 없음(설정 열쇠 'p', 음은 state.bars) — 예전에는 이 경우를 못 봄
  lines: window.__st.lineList.map(l => { const k = l.id == null ? 'p' : String(l.id), c = window.__st.lineCfg[k] || {}; return { name: c.rename || l.label, role: c.role, vol: c.vol, R: c.R, L: c.L }; }),
  sig: window.__st.lineList.map(l => { const r = window.__st.lineRes[l.id == null ? 'p' : String(l.id)]; return (r ? r.bars : window.__st.lineList.length === 1 ? window.__st.bars : []).map(b => b.events.length).join(','); }) }));
async function pick(p) {
  await p.evaluate(() => document.getElementById('svPartBtn').click()); await p.waitForTimeout(200);
  const names = await p.evaluate(() => [...document.querySelectorAll('#svPartPop label')].map(l => l.textContent.trim()));
  const want = PICK_N(names);
  await p.evaluate(want => { for (const n of [...document.querySelectorAll('#svPartPop label')].map(l => l.textContent.trim())) { const l = [...document.querySelectorAll('#svPartPop label')].find(x => x.textContent.trim() === n), i = l.querySelector('input'); if (i.checked !== want.includes(n)) i.click(); } }, want);
  await p.waitForTimeout(400); return want;
}
const PICK_N = names => PICK.map(re => names.find(n => re.test(n))).filter(Boolean);
async function make(p, out) { const r = await p.evaluate(() => window.__prn.make()); fs.writeFileSync(out, Buffer.from(r.bytes)); return r; }
(async () => {
  const b = await chromium.launch();
  // 총보: 고른 줄의 소리 크기·타악 소리를 바꿔 둠(원래 줄 순번·음 수)
  const p = await page(b); await open(p, t);
  const A = await lines(p);
  const idx = A.lines.map((l, i) => [l, i]).filter(([l]) => PICK.some(re => re.test(l.name))).map(([, i]) => i);
  ok('총보에서 고를 줄', idx.length === PICK.length, JSON.stringify(idx.map(i => A.lines[i].name)));
  await p.evaluate(idx => { const L = window.__st.lineList; idx.forEach((i, k) => { const c = window.__st.lineCfg[String(L[i].id)]; c.vol = 0.55 + k * 0.1; if (c.role === 'perc') { c.R = '징'; c.L = '징'; } }); }, idx);
  await p.click('#viewScore'); await p.waitForTimeout(500);
  const want = await pick(p);
  await p.waitForFunction(() => document.querySelectorAll('#svWrap .sv-prn-page').length > 0 && window.__prn.lay(), null, { timeout: 30000 });
  await p.waitForTimeout(1500);
  const r1 = await make(p, '/tmp/pick-reopen-pdf.pdf');
  ok('① 원본 악보로 PDF 만듦', r1.pages > 0, r1.name + ' ' + r1.pages + '쪽');
  { const pe = require('child_process').spawnSync('pdftotext', ['/tmp/pick-reopen-pdf.pdf', '/dev/null'], { maxBuffer: 64 << 20 }).stderr.toString(); ok('① PDF 읽기 오류 없음(338번 회귀)', !/Syntax Error/.test(pe), pe.split('\n')[0]); }
  // 인식 악보로도
  await p.evaluate(() => document.getElementById('viewRec').click());
  await p.waitForFunction(() => document.querySelectorAll('#recWrap .rec-chunk svg, #recWrap .rec-prn-page svg').length > 0, null, { timeout: 90000 });
  await p.evaluate(() => document.getElementById('svPartBtn').click()); await p.waitForTimeout(200);
  await p.evaluate(() => { const b = document.getElementById('svPrnBtn'); if (b && !b.disabled && !/끄기/.test(b.textContent)) b.click(); });
  await p.waitForFunction(() => document.querySelectorAll('#recWrap .rec-prn-page svg').length > 0 && window.__prn.lay(), null, { timeout: 90000 });
  await p.waitForTimeout(800);
  const r2 = await make(p, '/tmp/pick-reopen-rec.pdf');
  ok('② 인식 악보로 PDF 만듦', r2.pages > 0, r2.name + ' ' + r2.pages + '쪽');
  ok('만드는 쪽 페이지 오류 없음', !p.errs.length, p.errs.join(' | '));
  // ① 다시 열기(새 기기처럼 저장한 설정 없음)
  const q = await page(b); await open(q, '/tmp/pick-reopen-pdf.pdf');
  const B = await lines(q);
  ok('① 줄 수 = 고른 줄 수(가려진 악기는 안 읽음)', B.lines.length === idx.length, B.info + ' / ' + B.lines.map(l => l.name).join(', '));
  ok('① 마디 수 = 총보', B.bars === A.bars, B.bars + ' vs ' + A.bars);
  ok('① 줄 이름 = 총보 줄 이름', B.lines.every((l, k) => A.lines[idx[k]] && l.name.replace(/\s/g, '') === A.lines[idx[k]].name.replace(/\s/g, '')), JSON.stringify(B.lines.map(l => l.name)));
  ok('① 음 수(마디마다) = 총보', B.sig.every((s, k) => s === A.sig[idx[k]]), B.sig.map((s, k) => { const a = (A.sig[idx[k]] || '').split(','), b = s.split(','), d = []; a.forEach((x, i) => { if (x !== b[i]) d.push(`${i + 1}마디 ${x}→${b[i]}`); }); return d.slice(0, 6).join(' '); }).filter(Boolean).join(' | '));
  ok('① 만들 때의 악기 설정이 들어옴(소리 크기·타악 소리)', B.lines.every((l, k) => Math.abs(l.vol - (0.55 + k * 0.1)) < 1e-6 && (l.role !== 'perc' || l.R === '징')), JSON.stringify(B.lines) + ' / ' + B.set);
  ok('① 페이지 오류 없음', !q.errs.length, q.errs.join(' | '));
  // ② 다시 열기: 그림 PDF → 안에 넣은 MusicXML
  const w = await page(b); await open(w, '/tmp/pick-reopen-rec.pdf');
  const C = await lines(w);
  ok('② 그림 PDF는 안에 넣은 MusicXML로 읽음', C.xml && C.lines.length === idx.length && C.bars === A.bars, C.info + ' / ' + C.lines.map(l => l.name).join(', '));
  ok('② 악기 설정도 들어옴', C.lines.every((l, k) => Math.abs(l.vol - (0.55 + k * 0.1)) < 1e-6), JSON.stringify(C.lines));
  ok('② 페이지 오류 없음', !w.errs.length, w.errs.join(' | '));
  console.log(fail ? `FAIL ${fail}` : 'ALL OK'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
