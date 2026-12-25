const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리 — 맥 등은 SW_ROOT로 바꿈
// 341번 시험: 저장 공간·여러 창
//  ① [저장] 탭 '이 기기에 저장된 악보': 지금 연 악보(지우기 막힘)와 다른 악보가 보이고, 다른 악보를 지우면 그 열쇠가 모두 없어짐
//  ② 저장이 실패하면 까닭을 나눠 알림: 저장 공간이 꽉 참(쓴 양이 많을 때) / 사생활 보호 모드 등
//  ③ 다른 창(탭)이 같은 악보를 고치면(storage 이벤트) 한 번만 알림
//  ④ 화면: 넓은 화면은 보기 단추 위 손잡이 자리(tgl-pad)가 없고, 휴대폰 띠 보기의 'n쪽'은 숨김, 마디 정보 줄은 옆으로 밀림
//  ①-2 383번: [모두 지우기](지금 연 악보는 남김)
//  ⑤ 342번: 휴대폰에서 원본 악보로 악기 하나를 고르면 다시 그린(인식) 악보로 바뀜, [원본]으로 돌아가면 다음부터 안 바뀜
// NODE_PATH=$NPM_TOOLS/node_modules node test/pwstore.cjs [dist/index.html]
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path');
const pre = '52271c34', SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf';
fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/', HTML = 'file://' + path.resolve(process.argv[2] || __dirname + '/../dist/index.html');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
async function page(b, opt) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, ...opt }), p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => p.errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(() => { try { localStorage.setItem('hapju-tips-test', '1'); } catch (e) {} });
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr\.net\/npm\/(pdfjs|verovio))/, r => r.abort());
  await p.goto(HTML); await p.waitForFunction(() => window.__appReady === 'ok', null, { timeout: 30000 });
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 120000 });
  await p.waitForTimeout(800); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  return { p, ctx };
}
const msg = p => p.evaluate(() => { const m = document.getElementById('msg'); return m.hidden ? '' : m.textContent; });
(async () => {
  const b = await chromium.launch();
  const { p, ctx } = await page(b);
  // ① 목록
  await p.evaluate(() => document.getElementById('setSaveNow').click()); await p.waitForTimeout(200);
  const fp = await p.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('hapju-settings:')) return k.slice(15); } return ''; });
  ok('지금 악보 설정이 저장됨', !!fp, fp);
  await p.evaluate(() => {
    localStorage.setItem('hapju-settings:other-1', JSON.stringify({ format: 'hapju-settings', title: '다른 곡', saved: '2026-12-01T03:00:00Z' }));
    localStorage.setItem('hapju-memo:other-1', JSON.stringify({ at: '2026-12-02T03:00:00Z', memos: {} }));
    localStorage.setItem('hapju-partfix-part-9', '[{"i":3,"d":1}]');
    localStorage.setItem('hapju-settings:parts:part-8+part-9', JSON.stringify({ format: 'hapju-settings', title: '합친 파트보', saved: '2026-11-30T03:00:00Z' }));
  });
  await p.evaluate(() => { window.__layOpen && window.__layOpen(true); document.getElementById('tab-save').click(); }); await p.waitForTimeout(300);
  await p.evaluate(() => { const d = document.getElementById('storeBox'); d.scrollIntoView(); d.querySelector('summary').click(); }); await p.waitForTimeout(300);
  const L = await p.evaluate(() => [...document.querySelectorAll('#storeList li')].map(li => ({ cur: li.classList.contains('cur'), t: li.querySelector('.st-t') ? li.querySelector('.st-t').textContent : li.textContent, m: (li.querySelector('.st-m') || {}).textContent || '', dis: !!(li.querySelector('button') || {}).disabled })));
  ok('목록에 지금 악보(지우기 막힘)', L.some(x => x.cur && x.dis && /지금 연 악보/.test(x.t)), JSON.stringify(L));
  ok('다른 곡: 설정·메모', L.some(x => !x.cur && x.t === '다른 곡' && /설정·메모/.test(x.m) && !x.dis));
  ok('마디 맞추기만 남은 파트보는 합친 악보 이름을 빌림', L.some(x => x.t === '합친 파트보' && /마디 맞추기/.test(x.m)) || L.filter(x => x.t === '합친 파트보').length === 2, JSON.stringify(L.filter(x => /파트보|이름 모름/.test(x.t))));
  ok('요약(곡 수·크기)', await p.evaluate(() => /곡 · 모두 /.test(document.getElementById('storeSum').textContent)));
  await p.evaluate(() => { const li = [...document.querySelectorAll('#storeList li')].find(li => /^다른 곡/.test(li.textContent)); li.querySelector('button').click(); }); await p.waitForTimeout(200);
  ok('지우면 그 악보의 열쇠가 모두 없어짐', await p.evaluate(() => !localStorage.getItem('hapju-settings:other-1') && !localStorage.getItem('hapju-memo:other-1') && ![...document.querySelectorAll('#storeList li')].some(li => /^다른 곡/.test(li.textContent))));
  ok('지금 악보 설정은 남음', await p.evaluate(fp => !!localStorage.getItem('hapju-settings:' + fp), fp));
  // 383번: [모두 지우기] — 한 번 묻고(시험은 dialog 수락) 지금 연 악보만 남김
  ok('[모두 지우기] 보임(지울 악보가 남았을 때)', await p.evaluate(() => !document.getElementById('storeAllBox').hidden && /모두 지우기/.test(document.getElementById('storeClearAll').textContent)));
  await p.evaluate(() => document.getElementById('storeClearAll').click()); await p.waitForTimeout(200);
  ok('모두 지우면 다른 악보 열쇠가 다 없어지고 지금 악보는 남음', await p.evaluate(fp => !localStorage.getItem('hapju-settings:parts:part-8+part-9') && !localStorage.getItem('hapju-partfix-part-9') && !!localStorage.getItem('hapju-settings:' + fp) && [...document.querySelectorAll('#storeList li')].every(li => li.classList.contains('cur')), fp));
  ok('다 지우면 [모두 지우기] 숨김', await p.evaluate(() => document.getElementById('storeAllBox').hidden));
  // ② 저장 실패 까닭
  await p.evaluate(() => {
    localStorage.setItem('zz-fill', 'x'.repeat(200000));   // 쓴 양 400KB 넘게
    const o = Storage.prototype.setItem; window.__o = o;
    Storage.prototype.setItem = function (k, v) { if (/^hapju-(settings|edits|memo)/.test(k)) throw new DOMException('full', 'QuotaExceededError'); return o.call(this, k, v); };
    document.getElementById('msg').hidden = true;
  });
  await p.evaluate(() => document.getElementById('setSaveNow').click()); await p.waitForTimeout(200);
  const s1 = await p.evaluate(() => document.getElementById('setState').textContent), m1 = await msg(p);
  ok('공간이 꽉 차면 그렇게 알림', /저장 공간이 꽉 차서/.test(s1) && /이 기기에 저장된 악보/.test(m1), s1);
  await p.evaluate(() => { localStorage.removeItem('zz-fill'); document.getElementById('msg').hidden = true; });
  await p.evaluate(() => document.getElementById('setSaveNow').click()); await p.waitForTimeout(200);
  const s2 = await p.evaluate(() => document.getElementById('setState').textContent);
  ok('쓴 양이 적으면 사생활 보호 모드 등으로 알림', /사생활 보호 모드/.test(s2) && !/꽉/.test(s2), s2);
  await p.evaluate(() => { Storage.prototype.setItem = window.__o; document.getElementById('msg').hidden = true; });
  // ③ 다른 창
  await p.evaluate(fp => window.dispatchEvent(new StorageEvent('storage', { key: 'hapju-edits:' + fp, newValue: '{}' })), fp); await p.waitForTimeout(100);
  const m3 = await msg(p); ok('다른 창에서 같은 악보를 고치면 알림', /다른 창\(탭\)/.test(m3), m3);
  await p.evaluate(() => { document.getElementById('msg').hidden = true; });
  await p.evaluate(fp => window.dispatchEvent(new StorageEvent('storage', { key: 'hapju-settings:' + fp, newValue: '{}' })), fp); await p.waitForTimeout(100);
  ok('두 번째는 다시 알리지 않음', !(await msg(p)));
  await p.evaluate(() => window.dispatchEvent(new StorageEvent('storage', { key: 'hapju-settings:other-2', newValue: '{}' }))); await p.waitForTimeout(100);
  ok('다른 악보는 알리지 않음', !(await msg(p)));
  // ④ 넓은 화면: 손잡이와 보기 단추가 안 겹치면 자리 없음
  await p.evaluate(() => scrollTo(0, 0));
  const w = await p.evaluate(() => ({ pad: document.getElementById('vsBar').classList.contains('tgl-pad'), pt: getComputedStyle(document.getElementById('vsBar')).paddingTop }));
  ok('넓은 화면: 보기 단추 위 빈자리 없음', !w.pad && parseFloat(w.pt) < 20, JSON.stringify(w));
  ok('페이지 오류 없음', !p.errs.length, p.errs.join(' | '));
  await ctx.close();
  // 휴대폰
  const P = await page(b, { ...devices['iPhone 13'], deviceScaleFactor: 1 }), q = P.p;
  const h = await q.evaluate(() => { const t = document.getElementById('topTgl').getBoundingClientRect(); return { pad: document.getElementById('vsBar').classList.contains('tgl-pad'), hit: [...document.getElementById('vsBar').children].some(c => { const r = c.getBoundingClientRect(); return r.width && r.left < t.right && r.right > t.left; }) }; });
  ok('휴대폰: 손잡이는 보기 단추 줄 오른쪽 빈 곳 — 겹치지 않아 빈 띠 없음(364번)', !h.pad && !h.hit, JSON.stringify(h));
  const pickOne = async re => { await q.evaluate(() => { if (document.getElementById('svPartPop').hidden) document.getElementById('svPartBtn').click(); }); await q.waitForTimeout(200);
    await q.evaluate(() => { const a = document.querySelector('#svPartPop .pp-all'); if (a) a.click(); }); await q.waitForTimeout(600);
    await q.evaluate(() => { if (document.getElementById('svPartPop').hidden) document.getElementById('svPartBtn').click(); }); await q.waitForTimeout(200);
    await q.evaluate(re => { const l = [...document.querySelectorAll('#svPartPop label')].find(l => new RegExp(re).test(l.textContent)); l.querySelector('input').click(); }, re);
    await q.waitForTimeout(1500); };
  const src = () => q.evaluate(() => ({ rec: document.getElementById('viewRec').getAttribute('aria-pressed') === 'true', pdf: document.getElementById('viewScore').getAttribute('aria-pressed') === 'true', part: document.getElementById('svPartBtn').textContent.trim(), ls: localStorage.getItem('hapju-phonerec') }));
  await q.evaluate(() => document.getElementById('viewScore').click()); await q.waitForTimeout(800);
  await pickOne('대금');
  const a = await src(), am = await msg(q);
  ok('342 휴대폰 원본에서 악기 하나 → 다시 그린 악보로', a.rec && /대금/.test(a.part) && /인식 악보/.test(am), JSON.stringify(a) + ' ' + am);
  await q.evaluate(() => { document.getElementById('msg').hidden = true; document.getElementById('viewScore').click(); }); await q.waitForTimeout(1500);
  const c = await src();
  ok('342 [원본]으로 돌아가면 원본 + 다음부터 안 바꿈', c.pdf && /대금/.test(c.part) && c.ls === '0', JSON.stringify(c));
  await pickOne('해금|피리|가야금');
  const d = await src();
  ok('342 그 뒤 다른 악기를 골라도 원본 그대로', d.pdf && /만/.test(d.part) && !/대금/.test(d.part), JSON.stringify(d));
  const st = await q.evaluate(() => { const n = document.querySelector('.sv-strip .sv-pno'); const i = document.querySelector('.sv-info'); return { strip: !!document.querySelector('.sv-strip'), pno: n ? getComputedStyle(n).display : 'none', ox: i ? getComputedStyle(i).overflowX : '' }; });
  ok('휴대폰 띠 보기: n쪽 숨김', !st.strip || st.pno === 'none', JSON.stringify(st));
  ok('휴대폰: 마디 정보 줄은 옆으로 밀림', st.ox === 'auto', JSON.stringify(st));
  ok('휴대폰 페이지 오류 없음', !q.errs.length, q.errs.join(' | '));
  await P.ctx.close(); await b.close();
  console.log(fail ? 'FAIL ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
