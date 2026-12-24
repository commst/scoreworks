const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리 — 맥 등은 SW_ROOT로 바꿈
// 313번 시험: 인식 악보에서도 고른 악기만 PDF로 — 인식 악보 보기에서 '보기'로 대금·장구 고르기 → [📄 고른 악기 PDF로 만들기] → A4 흰 쪽 카드(Verovio SVG),
// 인쇄 모양 줄(오선 크기 보임·묶음 사이 숨김), 오선 크기 바꾸면 쪽 수 바뀜, PDF로 저장(쪽 수·A4·그림), 끄기 → 보통 인식 악보
// 359번(점검 12번): 저장한 PDF를 끝까지 읽어 오류 0 + ScoreWorks로 다시 열면(안에 넣은 MusicXML) 고른 줄만, 마디마다 음 수 = 총보
// NODE_PATH=$NPM_TOOLS/node_modules node test/pwprintrec.cjs [접두어] [PDF 저장 경로]   (PHONE=1 휴대폰)
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path');
const { pdfErrs, lineSig, sigCmp } = require('./_pdfcheck.cjs');
const pre = process.argv[2] || 'e8f58449', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf', OUT = process.argv[3] || '/tmp/pwprintrec-out.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const PDFLIB = (process.env.PDFLIB || __SWR + '/work/pdflib/node_modules/pdf-lib/dist/pdf-lib.min.js');
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/', HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
const route = async p => {
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.route('https://cdn.jsdelivr.net/npm/pdf-lib@*/**', r => r.fulfill({ path: PDFLIB, contentType: 'text/javascript' }));
};
(async () => {
  const PH = !!process.env.PHONE;
  const b = await chromium.launch(), ctx = await b.newContext(PH ? { ...devices['iPhone 13'], acceptDownloads: true } : { viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(() => { try { localStorage.setItem('hapju-tips-edit', '1'); localStorage.removeItem('hapju-print'); } catch (e) {} });
  await route(p);
  await p.goto(HTML); await p.waitForTimeout(800);
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(800); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  await p.evaluate(() => document.getElementById('viewRec').click());
  await p.waitForFunction(() => document.querySelectorAll('#recWrap .rec-chunk svg').length > 0, null, { timeout: 90000 });
  // 고르기 전(휴대폰은 처음에 한 줄이 골라져 있음)
  await p.evaluate(() => document.getElementById('svPartBtn').click()); await p.waitForTimeout(200);
  if (!PH) { await p.evaluate(() => [...document.querySelectorAll('#svPartPop .pp-all')].forEach(b => b.click())); await p.evaluate(() => document.getElementById('svPartBtn').click()); await p.waitForTimeout(200);
    ok('인식 악보: 보기 창에 PDF 단추(고르기 전 흐림)', await p.evaluate(() => { const b = document.getElementById('svPrnBtn'); return !!b && b.disabled; })); }
  const names = await p.evaluate(() => [...document.querySelectorAll('#svPartPop label')].map(l => l.textContent.trim()));
  const want = (process.env.PICK ? process.env.PICK.split(',').map(x => new RegExp(x)) : [/^대금/, /^장구/]).map(re => names.find(n => re.test(n)));
  ok('고를 줄 있음', want.every(Boolean), JSON.stringify(want) + ' / ' + names.join(','));
  const steps = await p.evaluate(want => { const out = []; for (const n of [...document.querySelectorAll('#svPartPop label')].map(l => l.textContent.trim())) { const l = [...document.querySelectorAll('#svPartPop label')].find(x => x.textContent.trim() === n), i = l.querySelector('input'); if (i.checked !== want.includes(n)) { i.click(); out.push(n + '→' + document.getElementById('svPartBtn').textContent); } } return out; }, want);
  if (process.env.DBG) console.log(steps);
  await p.waitForTimeout(300);
  const auto = await p.evaluate(() => /끄기/.test(document.getElementById('svPrnBtn').textContent));
  ok('327 고르자마자 인쇄 모양(PC) / 휴대폰은 끔', PH ? !auto : auto);
  ok('인식 악보: PDF 단추 켜짐', await p.evaluate(() => { const b = document.getElementById('svPrnBtn'); return !!b && !b.disabled; }), await p.evaluate(() => { const b = document.getElementById('svPrnBtn'); return JSON.stringify({ b: !!b, d: b && b.disabled, t: b && b.title, pop: document.getElementById('svPartPop').hidden, sel: document.getElementById('svPartBtn').textContent }); }));
  if (!auto) await p.evaluate(() => document.getElementById('svPrnBtn').click()); else await p.evaluate(() => document.getElementById('svPartBtn').click());
  await p.waitForFunction(() => document.querySelectorAll('#recWrap .rec-prn-page svg').length > 0 && window.__prn.lay(), null, { timeout: 60000 });
  await p.waitForTimeout(500);
  if (process.env.SHOT0) await p.screenshot({ path: process.env.SHOT0 });
  let L = await p.evaluate(() => window.__prn.lay());
  ok('인쇄 모양(인식 악보)', L && L.rec && L.pages >= 1, JSON.stringify(L));
  ok('인쇄 모양 줄: 오선 크기 보임·묶음 사이 숨김', await p.evaluate(() => !document.getElementById('svPrnBar').hidden && !document.getElementById('prnSizeL').hidden && document.getElementById('prnGrpL').hidden));
  ok('카드 수 = 쪽 수, A4 비율', await p.evaluate(n => { const cs = document.querySelectorAll('#recWrap .rec-prn-page'); if (cs.length !== n) return false; const r = cs[0].getBoundingClientRect(); return Math.abs(r.height / r.width - 297 / 210) < 0.01; }, L.pages));
  const st = await p.evaluate(() => { const c = document.querySelector('#recWrap .rec-prn-page'), s = c.querySelector('svg'), sr = s.getBoundingClientRect(), cr = c.getBoundingClientRect(); return { staves: document.querySelector('#recWrap .rec-prn-page g.measure').querySelectorAll('g.staff').length, txt: [...c.querySelectorAll('text')].map(x => x.textContent).join(' ').slice(0, 300), fit: sr.height <= cr.height + 1 }; });
  ok('첫 단 오선 = 고른 2줄', st.staves === 2, st.staves);
  ok('쪽 안에 들어감', st.fit);
  ok('악기 이름 글자', /대\s*금/.test(st.txt) && /장\s*구/.test(st.txt), st.txt.slice(0, 120));
  // 322번: 맨 위 파트(소금 등)를 고르지 않아도 빠르기·rit.·연습 번호가 고른 악기 맨 위로 옮겨 그려짐(맨 위 파트에 있던 것 수 = 옮긴 것 수)
  const top = await p.evaluate(() => { const s = window.__prn.src() || '', t0 = window.__prn.top()[0][1]; return { want: t0.length, got: (s.match(/<direction[^>]*>(?:(?!<\/direction>).)*?(<metronome|<rehearsal|<segno|<coda|>rit\.<|>accel\.<|>a tempo<|>D\.S\.<|>D\.C\.<|>Fine<)/g) || []).length, svgT: document.querySelectorAll('#recWrap .rec-prn-page g.tempo, #recWrap .rec-prn-page g.reh').length, list: t0.join(' ') }; });
  ok('322 빠르기·연습 번호가 고른 악기로 옮겨짐', top.want > 0 && top.got >= top.want && top.svgT > 0, JSON.stringify(top));
  // 322번 마디 번호: 줄 첫 마디(기본) → 모든 마디 → 안 함 (첫 쪽 Verovio 마디 번호 수)
  const mnum = async v => { if (v) { const sig0 = await p.evaluate(() => window.__prn.src()); await p.selectOption('#prnNum', v); await p.waitForFunction(s0 => window.__prn.src() && window.__prn.src() !== s0 && document.querySelector('#recWrap .rec-prn-page'), sig0, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(500); }
    return p.evaluate(() => { const c = document.querySelector('#recWrap .rec-prn-page'); return c ? c.querySelectorAll('g.mNum').length : -1; }); };
  const mS = await mnum(null), mA = await mnum('all'), mN = await mnum('none'); await mnum('sys');
  ok('322 마디 번호(인식 악보): 줄 첫 마디 < 모든 마디, 안 함 = 0', mS > 0 && mA > mS && mN === 0, `${mS} / ${mA} / ${mN}`);
  // 오선 크기 바꾸기
  const n0 = L.pages;
  await p.evaluate(() => { const r = document.getElementById('prnSize'); r.value = 150; r.dispatchEvent(new Event('input')); });
  await p.waitForFunction(n0 => { const L = window.__prn.lay(); return L && L.rec && L.pages > n0; }, n0, { timeout: 30000 }).catch(() => {});
  L = await p.evaluate(() => window.__prn.lay());
  ok('오선 크기 150%면 쪽이 늘어남', L && L.pages > n0, n0 + ' → ' + (L && L.pages));
  ok('설정 기억(hapju-print size)', await p.evaluate(() => JSON.parse(localStorage.getItem('hapju-print')).size === 150));
  await p.evaluate(() => { const r = document.getElementById('prnSize'); r.value = 90; r.dispatchEvent(new Event('input')); });
  await p.waitForFunction(n0 => { const L = window.__prn.lay(); return L && L.rec && L.pages === n0; }, n0, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(300);
  // PDF 저장
  const t0 = Date.now();
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), p.evaluate(() => document.getElementById('prnSave').click())]);
  await dl.saveAs(OUT);
  const nm2 = await p.evaluate(() => window.__prnLast && window.__prnLast.name);
  ok('PDF 파일 이름(곡_악기.pdf)', /\.pdf$/.test(nm2) && /_대금·장구/.test(nm2), nm2 + ' ' + ((Date.now() - t0) / 1000).toFixed(1) + '초');
  const PL = require(PDFLIB.replace('pdf-lib.min.js', 'pdf-lib.js')), doc = await PL.PDFDocument.load(fs.readFileSync(OUT)), pg = doc.getPage(0).getSize();
  ok('PDF 쪽 수 = 카드 수, A4', doc.getPageCount() === n0 && Math.abs(pg.width - 595.28) < 0.1 && Math.abs(pg.height - 841.89) < 0.1, doc.getPageCount() + '쪽 ' + (fs.statSync(OUT).size / 1024 | 0) + 'KB');
  { const e = pdfErrs(OUT); ok('359 PDF 읽기 오류 없음', e.n === 0, e.n + '줄 ' + e.first); }
  { // 359번: 새 기기처럼 그 PDF를 열면 안에 넣은 MusicXML(324번)로 고른 줄만, 마디·음 수가 총보의 그 줄과 같음
    const A = await lineSig(p), q = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(); q.on('pageerror', e => errs.push('다시 열기: ' + e.message)); q.on('dialog', d => d.accept());
    await route(q); await q.goto(HTML); await q.waitForTimeout(800); await q.setInputFiles('#pdfInput', OUT);
    await q.waitForFunction(() => /읽었습니다|못/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 }); await q.waitForTimeout(1200);
    const B = await lineSig(q), c = sigCmp(A, B);
    ok('359 다시 열면 고른 줄만(MusicXML)', B.lines.length === want.length && await q.evaluate(() => !!(window.__st.score && window.__st.score.xml)), B.info + ' / ' + B.lines.join(', '));
    ok('359 다시 열어 마디마다 음 수 = 총보', c.ok, c.msg);
    await q.context().close();
  }
  // 327번: 쪽 카드 = 따라가기 조각(마디 범위가 모든 마디를 덮음)
  const ch = await p.evaluate(() => { const s = window.__recState(); return { n: s.chunks.length, cards: document.querySelectorAll('#recWrap .rec-prn-page').length, bars: s.nbars, cover: s.chunks.reduce((a, c) => a + (c[1] - c[0]), 0), cont: s.chunks.every((c, i) => !i || c[0] === s.chunks[i - 1][1]) }; });
  ok('327 쪽 카드마다 마디 범위(모든 마디)', ch.n === ch.cards && ch.cover === ch.bars && ch.cont, JSON.stringify(ch));
  // 마디를 누르면 그 마디부터 재생 → 노란 칸·빨간 선이 쪽 카드 안
  await p.evaluate(() => { for (const r of window.__st.tempoRows) if (!(r.bpm > 0)) r.bpm = 80; const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  const pt = await p.evaluate(() => { const c = document.querySelectorAll('#recWrap .rec-prn-page')[0], m = c.querySelectorAll('g.measure')[5]; m.scrollIntoView({ block: 'center' }); const r = m.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await p.waitForTimeout(400);
  const pt2 = await p.evaluate(() => { const m = document.querySelectorAll('#recWrap .rec-prn-page')[0].querySelectorAll('g.measure')[5], r = m.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await p.mouse.click(pt2.x, pt2.y);
  await p.waitForFunction(() => window.__st.playing && !/카운트/.test(document.getElementById('nowText').textContent), null, { timeout: 120000 }).catch(() => {});
  await p.waitForTimeout(1500);
  const fol = await p.evaluate(() => { const hl = document.querySelector('#recWrap .sv-hl:not([hidden])'), cu = document.querySelector('#recWrap .sv-cur:not([hidden])'); return { playing: window.__st.playing, hl: !!(hl && hl.closest('.rec-prn-page')), cur: !!(cu && cu.closest('.rec-prn-page')), lab: hl && hl.textContent, notes: document.querySelectorAll('#recWrap .rec-prn-page .rec-on').length, now: document.getElementById('nowText').textContent }; });
  ok('327 누르면 그 마디부터 재생, 노란 칸·빨간 선이 쪽 카드 안', fol.playing && fol.hl && fol.cur && /^(6|7|8)마디/.test(fol.lab || ''), JSON.stringify(fol));
  if (process.env.SHOT1) await p.screenshot({ path: process.env.SHOT1 });
  ok('327 소리 나는 음표 색', fol.notes > 0, fol.notes);
  await p.evaluate(() => { if (window.__st.playing) document.getElementById('playBtn').click(); });
  await p.waitForTimeout(500);
  // 편집을 켜면 보통 인식 악보, 끄면 다시 인쇄 모양
  if (!PH) {
    await p.evaluate(() => document.getElementById('svEdit').click());
    await p.waitForFunction(() => document.querySelectorAll('#recWrap .rec-chunk svg').length > 0, null, { timeout: 60000 }).catch(() => {});
    ok('327 편집 중에는 보통 인식 악보', await p.evaluate(() => !document.querySelector('#recWrap .rec-prn-page') && document.querySelectorAll('#recWrap .rec-chunk svg').length > 0));
    await p.evaluate(() => document.getElementById('svPractice').click());
    await p.waitForFunction(() => document.querySelectorAll('#recWrap .rec-prn-page svg').length > 0, null, { timeout: 60000 }).catch(() => {});
    ok('327 편집을 끄면 다시 인쇄 모양', await p.evaluate(() => document.querySelectorAll('#recWrap .rec-prn-page svg').length > 0));
  }
  // 끄기
  await p.evaluate(() => document.getElementById('prnOff').click());
  await p.waitForFunction(() => document.querySelectorAll('#recWrap .rec-chunk svg').length > 0, null, { timeout: 60000 }).catch(() => {});
  ok('끄면 보통 인식 악보로', await p.evaluate(() => !document.querySelector('#recWrap .rec-prn-page') && document.getElementById('svPrnBar').hidden && document.querySelectorAll('#recWrap .rec-chunk svg').length > 0));
  ok('327 끄기 기억(hapju-print.pdf = false)', await p.evaluate(() => JSON.parse(localStorage.getItem('hapju-print')).pdf === false));
  ok('페이지 오류 없음', !errs.length, errs.join(' | '));
  console.log(fail ? `FAIL ${fail}` : 'ALL OK'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
