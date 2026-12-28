const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 379번 메모 글꼴 시험: NODE_PATH=/opt/npm-tools/node_modules node test/pwmemofont.cjs [접두어]
//  글꼴 고른 메모 = 쪽지 글꼴·자료 f·다시 읽어도 f, [메모 ▾] 글꼴 칸(기본값 기억), 쓰는 중 글꼴 바꾸기, MusicXML font-family, PDF 그림(memoPng)이 그 글꼴로
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const pre = process.argv[2] || '52271c34', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/', HTML = path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
// dist/index.html은 fonts/를 옆에서 찾음 — 저장소 fonts/를 이어 둠
{ const d = path.join(path.dirname(HTML), 'fonts'); if (!fs.existsSync(d)) try { fs.symlinkSync(path.resolve(__dirname, '../fonts'), d); } catch (e) {} }
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('hapju-tips-edit', '1'); localStorage.setItem('hapju-onboard', '1'); } catch (e) {} });
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.goto('file://' + HTML); await p.waitForTimeout(800);
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(800); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  await p.click('#viewScore'); await p.waitForTimeout(1200);
  // 글꼴 고른 메모
  const id = await p.evaluate(() => window.__memo.set(2, '여기서 숨', '#1565c0', { add: true, f: 'pen' }));
  await p.waitForTimeout(800);
  let r = await p.evaluate(id => { const M = window.__memo.list().find(m => m.id === id), el = document.querySelector(`#svWrap .sv-memo[data-id="${id}"]`); return { f: M && M.f, tagF: el && el.dataset.f, fam: el && getComputedStyle(el).fontFamily, css: !!document.querySelector('link[href*="memo-fonts.css"]') }; }, id);
  ok('메모 자료에 글꼴 f', r.f === 'pen', JSON.stringify(r)); ok('쪽지 글꼴 = 손글씨', r.tagF === 'pen' && /Nanum Pen Script/.test(r.fam)); ok('글꼴 CSS는 쓸 때 붙임', r.css);
  ok('다시 읽어도(memoClean) f', await p.evaluate(() => window.__memo.clean({ a: { n: 3, t: 'x', f: 'batang' }, b: { n: 4, t: 'y', f: 'nope' } }).a.f === 'batang' && !window.__memo.clean({ b: { n: 4, t: 'y', f: 'nope' } }).b.f));
  { const x = await p.evaluate(id => window.__memo.xmlWords(id), id); ok('MusicXML words font-family', /font-family="Nanum Pen Script"/.test(x), x); }
  // PDF 그림: 글꼴을 받은 뒤 기본 글꼴과 폭이 다름
  const w = await p.evaluate(id => window.__memo.fontPng(id), id);
  ok('PDF 메모 그림이 그 글꼴로', w.loaded && Math.abs(w.f - w.base) > 2, JSON.stringify(w));
  // [메모 ▾] 글꼴 칸 → 새 메모 기본값
  await p.click('#svMemo'); await p.waitForTimeout(300);
  ok('설정에 글꼴 8가지(415번 손글씨 셋 더)', await p.evaluate(() => document.querySelectorAll('#memoPop .memo-f').length === 8));
  await p.click('#memoPop .memo-f[data-f="batang"]'); await p.waitForTimeout(200);
  ok('기본 글꼴 기억', await p.evaluate(() => localStorage.getItem('hapju-memofont') === 'batang' && document.querySelector('#memoPop .memo-f[data-f="batang"]').getAttribute('aria-pressed') === 'true'));
  await p.keyboard.press('Escape');
  const id2 = await p.evaluate(() => window.__memo.set(5, '새 메모', '#222222', { add: true }));
  await p.waitForTimeout(500);
  ok('새 메모는 기본 글꼴', await p.evaluate(id => window.__memo.get(id).f === 'batang', id2));
  // 쓰는 중 글꼴 바꾸기
  await p.evaluate(id => document.querySelector(`#svWrap .sv-memo[data-id="${id}"] .memo-b`).click(), id); await p.waitForTimeout(500);
  ok('쓰는 중 도구 줄 글꼴 고르기', await p.evaluate(() => { const s = document.querySelector('.memo-fmt .memo-ff'); return !!s && s.value === 'pen'; }));
  await p.selectOption('.memo-fmt .memo-ff', 'dohyeon'); await p.waitForTimeout(200);
  await p.evaluate(() => document.querySelector('.memo-fmt .memo-fb.pri').click()); await p.waitForTimeout(500);
  r = await p.evaluate(id => { const M = window.__memo.get(id); return { f: M.f, t: M.t, c: M.c }; }, id);
  ok('글꼴 바꿔 저장(글·색 그대로)', r.f === 'dohyeon' && r.t === '여기서 숨' && r.c === '#1565c0', JSON.stringify(r));
  await p.evaluate(id => document.querySelector(`#svWrap .sv-memo[data-id="${id}"] .memo-b`).click(), id); await p.waitForTimeout(400);
  await p.selectOption('.memo-fmt .memo-ff', ''); await p.evaluate(() => document.querySelector('.memo-fmt .memo-fb.pri').click()); await p.waitForTimeout(400);
  ok('기본으로 되돌리면 f 없음', await p.evaluate(id => !window.__memo.get(id).f && !document.querySelector(`#svWrap .sv-memo[data-id="${id}"]`).dataset.f, id));
  ok('페이지 오류 없음', !errs.length, errs.join(' | '));
  await b.close(); console.log(fail ? `${fail}개 실패` : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
