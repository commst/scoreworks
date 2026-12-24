const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 312번 시험: 고른 악기만 원본 악보 그대로 PDF로 — '보기'에서 대금·장구·대고(북) 고르기 → 인쇄 모양(흰 쪽 카드) → 묶음 사이 공백(관악 | 타악),
// 단 사이 공백, 첫 쪽 맨 위 제목 부분, 공백 바꾸기, PDF로 저장(쪽 수·제목·악기 이름 글자), 띠 누르기(재생 위치), 끄기
// 325번: 원본 악보에서 악기를 고르면 단추 없이 바로 인쇄 모양 · 재생하면 노란 칸·빨간 선이 인쇄 모양 띠 안에서 따라감 · 끄면 기억(다음에 골라도 띠) · 다시 켬
// 359번(점검 12번): 만든 PDF를 끝까지 읽어 오류 0 + ScoreWorks로 다시 열어 고른 줄만, 마디마다 음 수 = 총보(338번 회귀를 잡도록)
// NODE_PATH=$NPM_TOOLS/node_modules node test/pwprint.cjs [접두어] [PDF 저장 경로]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), cp = require('child_process');
const { pdfErrs, lineSig, sigCmp } = require('./_pdfcheck.cjs');
const pre = process.argv[2] || 'e8f58449', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf', OUT = process.argv[3] || '/tmp/pwprint-out.pdf';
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
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(() => { try { localStorage.setItem('hapju-tips-edit', '1'); localStorage.removeItem('hapju-print'); } catch (e) {} });
  await route(p);
  await p.goto(HTML); await p.waitForTimeout(800);
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(800); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  await p.click('#viewScore'); await p.waitForTimeout(500);
  // 보기 창: 아무것도 안 고르면 PDF 단추는 흐림
  await p.click('#svPartBtn'); await p.waitForTimeout(200);
  ok('보기 창에 PDF 단추(고르기 전 흐림)', await p.evaluate(() => { const b = document.getElementById('svPrnBtn'); return !!b && b.disabled; }));
  const names = await p.evaluate(() => [...document.querySelectorAll('#svPartPop label')].map(l => l.textContent.trim()));
  const want = (process.env.PICK ? process.env.PICK.split(',').map(x => new RegExp(x)) : [/^대금/, /^장구/, /^대고/]).map(re => names.find(n => re.test(n)));
  ok('대금·장구·대고 줄 있음', want.every(Boolean), JSON.stringify(want) + ' / ' + names.join(','));
  for (const n of want) { await p.evaluate(n => { const l = [...document.querySelectorAll('#svPartPop label')].find(x => x.textContent.trim() === n); l.querySelector('input').click(); }, n); await p.waitForTimeout(300); }
  // 325번: 고르기만 해도 인쇄 모양(단추는 '끄기')
  await p.waitForFunction(() => document.querySelectorAll('#svWrap .sv-prn-page').length > 0 && window.__prn.lay(), null, { timeout: 30000 });
  await p.waitForTimeout(1500);
  if (process.env.SHOT0) await p.screenshot({ path: process.env.SHOT0 });
  ok('고르자마자 인쇄 모양(단추 = 끄기)', await p.evaluate(() => { const b = document.getElementById('svPrnBtn'); return !!b && /끄기/.test(b.textContent) && b.classList.contains('primary'); }));
  ok('인쇄 모양 줄 보임', await p.evaluate(() => !document.getElementById('svPrnBar').hidden));
  let L = await p.evaluate(() => window.__prn.lay());
  const it0 = L.pages[0][0];
  ok('첫 쪽 맨 위 = 원본 제목 부분', it0.head && it0.T === 0 && it0.hh > 40, JSON.stringify(it0));
  const strips = L.pages.flat().filter(x => !x.head && !x.mark);   // mark(322번): 단 맨 위 표시 띠
  const fams = [...new Set(strips.map(x => x.fam))];
  ok('띠는 관악·타악', fams.includes('wind') && fams.includes('perc'), fams.join(','));
  const mm = v => v * 72 / 25.4;
  // 같은 단 안: 관악(대금) 다음 타악(장구) 앞에 묶음 공백, 장구 → 북은 공백 없음
  const toPerc = strips.filter((x, i) => i && x.fam === 'perc' && strips[i - 1].fam === 'wind');
  ok('관악 → 타악 사이 묶음 공백(기본 6mm)', toPerc.length && toPerc.every(x => Math.abs(x.gap - mm(6)) < 0.2 || x.gap === 0) && toPerc.some(x => Math.abs(x.gap - mm(6)) < 0.2), JSON.stringify(toPerc.slice(0, 3).map(x => x.gap)));
  const pp = strips.filter((x, i) => i && x.fam === 'perc' && strips[i - 1].fam === 'perc');
  ok('같은 묶음(장구→북)은 공백 없음', pp.length && pp.every(x => x.gap === 0), pp.length);
  // 단 사이: 한 쪽 안에서 타악 다음 관악(새 단)은 앞 띠 끝 + 10mm
  const sysGap = []; L.pages.forEach(pg => pg.forEach((x, i) => { if (!i || x.head || x.fam !== 'wind') return; const st = pg[i - 1].mark ? pg[i - 1] : x, pv = pg[pg.indexOf(st) - 1]; if (pv && pv.fam === 'perc') sysGap.push(+(st.T - pv.T - pv.hh).toFixed(1)); }));
  ok('단 사이 공백(기본 10mm)', sysGap.length && sysGap.every(g => Math.abs(g - mm(10)) < 0.2), JSON.stringify(sysGap.slice(0, 4)));
  ok('쪽 아래 여백 안에 들어감', L.pages.every(pg => pg.every(x => x.T + x.hh <= L.H - 36 + 0.01 || pg.length === 1)), L.pages.length + '쪽');
  // 화면: 카드 수 = 쪽 수, 띠가 그려짐
  ok('화면 카드 = PDF 쪽 수', await p.evaluate(n => document.querySelectorAll('#svWrap .sv-prn-page').length === n, L.pages.length));
  ok('맨 위 띠 그림 그려짐', await p.evaluate(() => !!document.querySelector('#svWrap .sv-prn-page .sv-prn-head canvas') && document.querySelectorAll('#svWrap .sv-prn-page .sv-strip canvas').length >= 3));
  // 화면 카드 안 자리 = 배치 자리(쪽 폭 대비)
  const pos = await p.evaluate(() => { const c = document.querySelector('#svWrap .sv-prn-page'), r = c.getBoundingClientRect(), d = c.querySelectorAll('.sv-strip')[2].getBoundingClientRect(); return (d.top - r.top) / r.width; });
  ok('화면 자리 = 배치(세 번째 띠)', Math.abs(pos - L.pages[0][2].T / L.W) < 0.004, pos.toFixed(4) + ' vs ' + (L.pages[0][2].T / L.W).toFixed(4));
  // 공백 바꾸기
  await p.evaluate(() => { const r = document.getElementById('prnGrp'); r.value = 15; r.dispatchEvent(new Event('input')); });
  await p.waitForFunction(() => { const L = window.__prn.lay(); return L && L.pages.flat().some(x => Math.abs(x.gap - 15 * 72 / 25.4) < 0.2); }, null, { timeout: 15000 }).catch(() => {});
  L = await p.evaluate(() => window.__prn.lay());
  ok('묶음 사이 15mm로 바꾸면 다시 배치', L && L.pages.flat().some(x => Math.abs(x.gap - mm(15)) < 0.2));
  ok('설정 기억(hapju-print)', await p.evaluate(() => JSON.parse(localStorage.getItem('hapju-print')).grp === 15));
  await p.waitForTimeout(1200);
  // 띠 누르기 → 그 마디(재생 위치)
  const hit = await p.evaluate(() => { const d = document.querySelectorAll('#svWrap .sv-prn-page .sv-strip:not(.sv-prn-head)')[3]; d.scrollIntoView({ block: 'center' }); const r = d.getBoundingClientRect(); return { x: r.left + r.width * 0.6, y: r.top + r.height / 2 }; });
  await p.waitForTimeout(500);
  const hit2 = await p.evaluate(() => { const d = document.querySelectorAll('#svWrap .sv-prn-page .sv-strip:not(.sv-prn-head)')[3]; const r = d.getBoundingClientRect(); return { x: r.left + r.width * 0.6, y: r.top + r.height / 2 }; });
  // 마디 칸 자리(노란 칸·재생 선이 쓰는 자리)가 인쇄 모양 띠 안에 있는지 — 20번째 마디
  const br = await p.evaluate(() => { const r = window.__svBarRect(20, 'pdf'); const w = document.getElementById('svWrap'); w.scrollTop += r.top - w.getBoundingClientRect().top - 100; const q = window.__svBarRect(20, 'pdf'); const e = document.elementFromPoint((q.left + q.right) / 2, (q.top + q.bottom) / 2); return { w: q.width, inPrn: !!(e && e.closest('.sv-prn-page .sv-strip:not(.sv-prn-head)')), x: (q.left + q.right) / 2, y: (q.top + q.bottom) / 2 }; });
  ok('마디 칸 자리가 인쇄 모양 띠 안', br.w > 10 && br.inPrn, JSON.stringify(br));
  await p.mouse.click(br.x, br.y); await p.waitForTimeout(800); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  ok('띠를 누르면 그 마디부터 재생(이 악보는 빠르기 묻기)', await p.evaluate(() => { const a = document.querySelector('audio'); return (a && !a.paused) || /템포|빠르기/.test(document.getElementById('dock').textContent); }));
  // 325번: 재생하면 노란 칸·빨간 선이 인쇄 모양 띠 안에서 따라감(빠르기 묻기 창이 떠 있으면 닫고 재생)
  await p.evaluate(() => { const sb = document.getElementById('sheetBack'); if (sb && getComputedStyle(sb).display !== 'none') sb.click(); if (window.__layOpen) window.__layOpen(false); });
  await p.waitForTimeout(300);
  await p.evaluate(() => { for (const r of window.__st.tempoRows) if (!(r.bpm > 0)) r.bpm = 80; window.__st.dirty = true; const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });   // 이 악보는 빠르기를 못 읽음 → 80으로
  if (!(await p.evaluate(() => window.__st.playing))) await p.click('#playBtn');
  await p.waitForFunction(() => window.__st.playing && window.__st.rendered && !/카운트/.test(document.getElementById('nowText').textContent), null, { timeout: 120000 }).catch(() => {});   // 카운트인 뒤
  await p.waitForTimeout(1500);
  const fol = await p.evaluate(() => { const hl = document.querySelector('#svWrap .sv-hl:not([hidden])'), cu = document.querySelector('#svWrap .sv-cur:not([hidden])'); return { hl: !!(hl && hl.closest('.sv-prn-page .sv-strip:not(.sv-prn-head)')), cur: !!(cu && cu.closest('.sv-prn-page .sv-strip:not(.sv-prn-head)')), playing: window.__st.playing, hls: [...document.querySelectorAll('.sv-hl')].map(e => (e.hidden ? 'H:' : 'V:') + (e.parentNode && e.parentNode.className)), curs: [...document.querySelectorAll('.sv-cur')].map(e => (e.hidden ? 'H:' : 'V:') + (e.parentNode && e.parentNode.className)), t: document.getElementById('nowText').textContent }; });
  ok('재생 중 노란 칸·빨간 선이 인쇄 모양 띠 안', fol.hl && fol.cur, JSON.stringify(fol));
  await p.evaluate(() => { const a = document.querySelector('audio'); if (a) a.pause(); const sb = document.getElementById('sheetBack'); if (sb && getComputedStyle(sb).display !== 'none') sb.click(); if (window.__layOpen) window.__layOpen(false); });
  await p.waitForTimeout(500);
  // PDF 저장
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click('#prnSave')]);
  await dl.saveAs(OUT);
  const nm = dl.suggestedFilename(), nm2 = await p.evaluate(() => window.__prnLast && window.__prnLast.name);
    ok('PDF 파일 이름(곡_악기.pdf)', /\.pdf$/.test(nm2) && /_대금·/.test(nm2) && /장구/.test(nm2) && !/ /.test(nm2), nm2);
  const info = cp.execSync(`pdfinfo "${OUT}"`).toString(), np = +(/Pages:\s+(\d+)/.exec(info) || [])[1];
  ok('PDF 쪽 수 = 화면 카드 수', np === L.pages.length, np);
  const tx = cp.execSync(`pdftotext -f 1 -l 1 -layout "${OUT}" -`).toString();
  const src1 = cp.execSync(`pdftotext -f 1 -l 1 -layout "${t}" -`).toString();
  const title = (src1.split('\n').map(s => s.trim()).filter(Boolean)[0] || '').split(/\s{2,}/)[0];
  ok('PDF 첫 쪽에 원본 제목 글자', title && tx.includes(title), title);
  ok('PDF에 원본 악기 이름(대금·장구·대고)', /대\s*금/.test(tx) && /장\s*구/.test(tx) && /대\s*고/.test(tx));
  ok('고르지 않은 악기 이름은 없음(가야금)', !/가\s*야\s*금/.test(tx) || !/가\s*야\s*금/.test(src1));
  ok('334 마디 번호를 글꼴로 적지 않음(Helvetica 없음 — ScoreWorks로 다시 열어도 보이게)', !/Helvetica/.test(cp.execSync(`pdffonts "${OUT}"`).toString()));
  { const e = pdfErrs(OUT); ok('340 PDF 읽기 오류 없음(지운 개체를 가리키는 글꼴 없음 — 338번 합치기 순서)', e.n === 0, e.n + '줄 ' + e.first); }
  { // 359번: 새 기기처럼(저장한 설정 없음) 그 PDF를 열면 고른 줄만, 마디·음 수가 총보의 그 줄과 같음
    const A = await lineSig(p), q = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(); q.on('pageerror', e => errs.push('다시 열기: ' + e.message)); q.on('dialog', d => d.accept());
    await route(q); await q.goto(HTML); await q.waitForTimeout(800); await q.setInputFiles('#pdfInput', OUT);
    await q.waitForFunction(() => /읽었습니다|못/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 }); await q.waitForTimeout(1200);
    const B = await lineSig(q), c = sigCmp(A, B);
    ok('359 다시 열면 고른 줄만', B.lines.length === want.length, B.info + ' / ' + B.lines.join(', '));
    ok('359 다시 열어 마디마다 음 수 = 총보', c.ok, c.msg);
    await q.context().close();
  }
  // 322번 마디 번호: 줄 첫 마디(기본) → 모든 마디 → 안 함. 단 첫 띠의 표시 띠(빠르기 등)
  const nums = async v => { if (v) { await p.selectOption('#prnNum', v); await p.waitForTimeout(400); await p.waitForFunction(() => document.querySelectorAll('#svWrap .sv-prn-page').length > 0 && window.__prn.lay(), null, { timeout: 30000 }); await p.waitForTimeout(800); }
    const L = await p.evaluate(() => window.__prn.lay()); return L.pages.flat().reduce((a, x) => a + (x.nums || 0), 0); };
  const nSys = await nums(null), nAll = await nums('all'), nNone = await nums('none');
  ok('322 마디 번호: 줄 첫 마디 < 모든 마디, 안 함 = 0', nSys > 0 && nAll > nSys && nNone === 0, `${nSys} / ${nAll} / ${nNone}`);
  ok('322 설정 기억(hapju-print num)', await p.evaluate(() => JSON.parse(localStorage.getItem('hapju-print')).num === 'none'));
  if (process.env.MARKS) { const L = await p.evaluate(() => window.__prn.lay()); const mk = L.pages.flat().filter(x => x.mark).length; ok('322 단 맨 위 표시 띠', mk >= +process.env.MARKS, mk + ' 가린 원본 번호 ' + L.pages.flat().reduce((a, x) => a + (x.wouts || 0), 0)); }
  await nums('sys');
  // 끄기
  await p.click('#prnOff'); await p.waitForTimeout(800);
  ok('끄기 기억(hapju-print.pdf = false)', await p.evaluate(() => JSON.parse(localStorage.getItem('hapju-print')).pdf === false));
  ok('끄면 예전 띠 보기로', await p.evaluate(() => !document.querySelector('#svWrap .sv-prn-page') && document.getElementById('svPrnBar').hidden && document.querySelectorAll('#svWrap .sv-strip').length > 0));
  // 끈 채로 악기를 바꿔 골라도 띠 · 단추로 다시 켜면 인쇄 모양
  await p.click('#svPartBtn'); await p.waitForTimeout(200);
  await p.evaluate(n => { const l = [...document.querySelectorAll('#svPartPop label')].find(x => x.textContent.trim() === n); l.querySelector('input').click(); }, want[2]); await p.waitForTimeout(1200);
  ok('끈 뒤 다시 골라도 띠', await p.evaluate(() => !document.querySelector('#svWrap .sv-prn-page') && document.querySelectorAll('#svWrap .sv-strip').length > 0));
  await p.click('#svPrnBtn');
  await p.waitForFunction(() => document.querySelectorAll('#svWrap .sv-prn-page').length > 0, null, { timeout: 30000 }).catch(() => {});
  ok('단추로 다시 켜면 인쇄 모양·기억', await p.evaluate(() => document.querySelectorAll('#svWrap .sv-prn-page').length > 0 && JSON.parse(localStorage.getItem('hapju-print')).pdf === true));
  ok('페이지 오류 없음', !errs.length, errs.join(' | '));
  console.log(fail ? `FAIL ${fail}` : 'ALL OK'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
