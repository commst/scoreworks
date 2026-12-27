const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 394번: 연주모드 마지막 점검에서 고친 것 — 직접 넘기기로 바꾸면 회색·'쉼' 글자 지움, 지금 마디 없을 때 쪽 보기 바꾸기, 메모 쓰는 중 창 크기 바뀜(화면 자판)
// node test/pwperform7.cjs [총보 접두어=9203ad49]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [preS = '9203ad49'] = process.argv.slice(2), SM = __SWR + '/samples/';
const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
async function open(b, ctxo, pre, perf) {
  const ctx = await b.newContext({ ...ctxo }); const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => { p.errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(o => { window.__pfNoFs = 1; localStorage.setItem('hapju-tips-test', '1'); if (o && !sessionStorage.getItem('e')) { sessionStorage.setItem('e', '1'); localStorage.setItem('hapju-perform', JSON.stringify(o)); } }, perf);
  await p.goto('file://' + path.resolve(__dirname, '../dist/index.html')); await p.waitForFunction(() => window.__appReady === 'ok');
  await p.setInputFiles('#pdfInput', pick(pre)); await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(800);
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  return p;
}
const enter = async p => { await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.on && window.__pf.PF.V && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 90000 }); await p.waitForTimeout(400); };
const at = (p, n) => p.evaluate(n => { const o = window.__pf.order(), i = o.findIndex(k => window.__st.bars[k].number === n); window.__pf.setPos(i, 0.2); return i; }, n);
(async () => {
  const b = await chromium.launch();
  let p = await open(b, { viewport: { width: 1180, height: 820 }, hasTouch: false }, preS, { v: 2, src: 'beat' });
  await enter(p); await at(p, 40); await p.waitForTimeout(600);
  // A) 직접 넘기기로 바꾸면 회색·쉼 글자 없음, 다시 빠르기대로로 바꾸면 지금 쪽부터
  await p.evaluate(() => document.querySelector('#pfSrc button[data-src="hand"]').click()); await p.waitForTimeout(300);
  let s = await p.evaluate(() => ({ hl: document.getElementById('pfHl').hidden, rest: document.getElementById('pfRest') ? document.getElementById('pfRest').hidden : 'none', pos: window.__pf.PF.pos }));
  ok(s.hl && s.pos == null, `직접으로 바꾸면 회색 지금 마디 없음(${JSON.stringify(s)})`);
  const tag = await p.evaluate(() => [...document.querySelectorAll('#pf *')].filter(e => e.offsetParent && /쉼 ·/.test(e.textContent) && e.children.length === 0).map(e => e.textContent));
  ok(!tag.length, `'쉼 · n마디부터' 글자 없음(${tag.join('|')})`);
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300);
  const pg = await p.evaluate(() => window.__pf.PF.view.slots[0].page);
  const slots = async two => { await p.evaluate(t => document.querySelector(`#pfView button[data-two="${t}"]`).click(), two); await p.waitForTimeout(400); return p.evaluate(() => [document.querySelectorAll('#pfStage .pf-slot').length, window.__pf.PF.view.slots[0].page]); };
  const s1 = await slots('false'), s2 = await slots('true'); await slots('null');
  ok(s1[0] === 1 && s2[0] === 2 && s1[1] === pg && s2[1] === pg, `직접 넘기기에서 쪽 보기 한 쪽 ${s1} → 두 쪽 ${s2}(보던 ${pg + 1}쪽 그대로)`);
  await p.evaluate(() => document.querySelector('#pfSrc button[data-src="mic"]').click()); await p.waitForTimeout(400);
  s = await p.evaluate(() => ({ st: window.__pf.PF.mst, pos: window.__pf.PF.pos }));
  console.log('   소리 듣고로 바꿈:', JSON.stringify(s), '보던 쪽', pg);
  await p.evaluate(() => document.querySelector('#pfSrc button[data-src="beat"]').click()); await p.waitForTimeout(300);
  // B) 메모 쓰는 중 창 크기 바뀜(안드로이드 화면 자판)
  await at(p, 60); await p.waitForTimeout(600);
  await p.evaluate(() => { document.getElementById('pf').classList.add('pf-bars'); }); await p.evaluate(() => window.__pf.memo(true)); await p.waitForTimeout(300);
  const box = await p.evaluate(() => { const r = document.getElementById('pfHl').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await p.mouse.click(box.x, box.y); await p.waitForTimeout(400);
  const ed0 = await p.evaluate(() => !!(window.MEMO && MEMO.ed) || !!document.querySelector('.sv-memo.editing'));
  ok(ed0, '메모 쓰기 시작');
  await p.keyboard.type('여기 크게'); const pg0 = await p.evaluate(() => { const d = document.querySelector('#pfStage .pf-pg'); d.__mark = 1; return d.dataset.page; });
  await p.setViewportSize({ width: 1180, height: 480 }); await p.waitForTimeout(700);
  s = await p.evaluate(() => ({ ed: !!document.querySelector('.sv-memo.editing'), same: !!(document.querySelector('#pfStage .pf-pg') || {}).__mark, txt: (document.querySelector('.sv-memo.editing') || {}).textContent }));
  ok(s.ed && s.same, `창이 줄어도(화면 자판) 쓰던 메모 그대로(${JSON.stringify(s)})`);
  await p.keyboard.type(' 불기'); await p.setViewportSize({ width: 1180, height: 820 }); await p.waitForTimeout(500);
  await p.click('#pfMemoSave'); await p.waitForTimeout(900);
  s = await p.evaluate(() => ({ memo: window.__pf.PF.memo, list: window.__memo.list().map(m => m.t || m.text || JSON.stringify(m)).join('|'), w: document.querySelector('#pfStage .pf-pg').getBoundingClientRect().height, H: document.getElementById('pfStage').clientHeight, fresh: !(document.querySelector('#pfStage .pf-pg') || {}).__mark }));
  ok(!s.memo && /여기 크게 불기/.test(s.list), `[저장] 뒤 메모 남음(${s.list.slice(0, 80)})`);
  ok(s.fresh && s.w > s.H * 0.9, `미뤘던 화면 맞추기 함(쪽 높이 ${Math.round(s.w)} / 화면 ${s.H})`);
  ok(p.errs.length === 0, `화면 오류 ${p.errs.length}`);
  await b.close(); console.log(bad ? 'FAIL ' + bad : 'ALL OK');
})();
