const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js) — 맥 등은 SW_ROOT로 바꿈
// 314번: 파트보 마디 맞추기 앱 시험 — node test/pwpartalign.cjs [접두어,접두어,…]
//  ① 파트보 묶음을 올려 합친 마디(번호·음 수·길이)를 적어 두고, PREV=<옛 dist/index.html>가 있으면 옛 판과 한 글자도 같은지(어긋남 없는 묶음은 예전과 같아야 함)
//  ② 한 파트의 쉬는 마디 묶음 하나를 한 마디 덜 읽은 것처럼 바꿔(뒤 번호가 밀림) 다시 합치면 → 자동으로 맞춰 ①과 같아지는지, 안내 글
//  ③ 편집 화면이 마디를 찾는 방식(파트 마디 번호 = 합친 마디 번호, kbBarIdx)이 맞춘 뒤에도 같은 마디를 가리키는지
//  ④ 파트 하나만 켜거나 총보면 맞추기를 하지 않음
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const pres = (process.argv[2] || '1a5f3f72,7bc63359,e0037946,176c9d6e,ba2d3c8f').split(','), SM = __SWR + '/samples/';
const picks = pres.map(pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; });
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
const sigJs = () => window.__st.bars.map(b => [b.number, b.events.length, b.barLen && b.barLen.v, b.events.map(e => e.line + '@' + e.t.v + '/' + e.dur.v + (e.midis ? ':' + e.midis.join('.') : '')).sort().join(',')].join('|')).join('\n');
async function load(b, html) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.goto('file://' + path.resolve(html)); await p.waitForTimeout(800);
  await p.setInputFiles('#partsInput', picks);
  await p.waitForFunction(n => window.__st && window.__st.parts && window.__st.parts.length === n && window.__st.bars.length > 0 && /등록됨/.test(document.getElementById('partsFileName').textContent), picks.length, { timeout: 180000 });
  await p.waitForTimeout(500);
  return { p, errs };
}
(async () => {
  const b = await chromium.launch();
  const { p, errs } = await load(b, process.env.HTML || __dirname + '/../dist/index.html');
  const sig0 = await p.evaluate(sigJs), info = await p.evaluate(() => document.getElementById('partsFileInfo').textContent);
  ok('합친 마디 ' + sig0.split('\n').length, sig0.length > 0);
  ok('안내: ' + info.replace(/.*(마디 맞추기)/, '$1'), /마디 맞추기/.test(info));
  ok('어긋남 없음 → 번호 그대로', await p.evaluate(() => { const a = window.__pa.pa(); return a && !a.changed; }));
  if (process.env.PREV) {
    const o = await load(b, process.env.PREV), sigP = await o.p.evaluate(sigJs);
    ok('옛 판과 합친 마디가 같음', sigP === sig0, sigP === sig0 ? '' : `(옛 ${sigP.split('\n').length}마디 / 새 ${sig0.split('\n').length}마디)`); await o.p.close();
  }
  // ② 쉬는 묶음 하나를 한 마디 덜 센 것처럼
  const pert = await p.evaluate(() => { const { state, apply: applySelection, pa, text: partAlignText, kb: kbBarIdx, cfgKey, label: lineLabel, sync: syncLineIds } = window.__pa; 
    for (const x of state.parts) {
      const key = state.lineList.find(l => l.sourceScore === x.sc); if (!key) continue;
      const k = cfgKey(key.id), raw = state.lineRaw[k]; if (!raw) continue;
      const isR = b => !b.events.length && (b.kind === 'rest' || b.kind === 'normal');
      const anc = new Set((raw.rehearsal || []).map(h => h.idx)); raw.bars.forEach((b, i) => { if (b.timesigChange) anc.add(i); });
      let s = -1, run = null;
      for (let i = 0; i < raw.bars.length; i++) { if (isR(raw.bars[i]) && !(anc.has(i) && s >= 0)) { if (s < 0) s = i; } else { if (s >= 0 && i - s >= 3 && !run && i < raw.bars.length - 20) run = [s, i - 1]; s = -1; } }
      if (!run) continue;
      raw.bars.forEach((b, i) => { if (i > run[1]) b._n0 = b._n0 - 1; });   // 해석기가 쉼표 숫자를 하나 적게 읽은 것처럼(원래 번호를 바꿈)
      delete state.lineRes[k]; applySelection();
      return { name: lineLabel(key.id), run };
    }
    return null;
  });
  ok('흉내 낸 어긋남 ' + JSON.stringify(pert), !!pert);
  if (pert) {
    const sig1 = await p.evaluate(sigJs);
    const st = await p.evaluate(() => { const partAlign = window.__pa.pa(); return ({ changed: partAlign && partAlign.changed, rep: partAlign && partAlign.report.filter(r => r.status !== 'ok').map(r => r.name + ':' + r.status + ' ' + r.notes.join('/')), info: window.__pa.text() }); });
    ok('자동으로 맞춤 → 합친 마디가 처음과 같음', sig1 === sig0 && st.changed, JSON.stringify(st));
    // ③ 편집 화면이 찾는 마디: 합친 마디 k의 번호와 파트 해석 결과 마디 번호가 같아야(음이 있는 마디)
    const bad = await p.evaluate(() => { const { state, apply: applySelection, pa, text: partAlignText, kb: kbBarIdx, cfgKey, label: lineLabel, sync: syncLineIds } = window.__pa; let n = 0; for (const id of state.lineIds) { const key = cfgKey(id); state.bars.forEach((nb, k) => { const bi = kbBarIdx(key, k); if (bi >= 0 && state.lineRaw[key].bars[bi].number !== nb.number) n++; if (nb.events.some(e => e.line === key) && bi < 0) n++; }); } return n; });
    ok('편집 화면 마디 찾기 그대로', bad === 0, 'bad=' + bad);
    // 원래대로 되돌리면 다시 처음과 같음(맞춘 번호가 남지 않음)
    await p.evaluate(r => { const { state, apply: applySelection, pa, text: partAlignText, kb: kbBarIdx, cfgKey, label: lineLabel, sync: syncLineIds } = window.__pa; for (const x of state.parts) { const key = state.lineList.find(l => l.sourceScore === x.sc); const k = cfgKey(key.id); if (lineLabel(key.id) !== r.name) continue; state.lineRaw[k].bars.forEach((b, i) => { if (i > r.run[1]) b._n0 += 1; }); delete state.lineRes[k]; } applySelection(); }, pert);
    ok('되돌리면 처음과 같음', (await p.evaluate(sigJs)) === sig0 && await p.evaluate(() => !window.__pa.pa().changed));
  }
  // ⑤ 확인 창(315번): 단추 → 표(파트 × 구간) → 칸 누르기 → 원본 조각 → 쉬는 마디 넣기 → 지우기
  ok('[마디 맞추기 확인] 단추 보임', await p.evaluate(() => !document.getElementById('paOpen').hidden));
  await p.evaluate(() => document.getElementById('paOpen').click()); await p.waitForTimeout(400);
  const g = await p.evaluate(() => { const t = document.querySelector('.pa-grid'); return t && { rows: t.rows.length - 1, cols: t.rows[0].cells.length - 1, ok: t.querySelectorAll('td.ok').length }; });
  ok('표 ' + JSON.stringify(g), g && g.rows === picks.length && g.cols >= 1 && g.ok > 0);
  await p.evaluate(() => { const td = document.querySelectorAll('.pa-grid tr')[1].querySelectorAll('td'); td[Math.min(1, td.length - 1)].click(); }); await p.waitForTimeout(2500);
  const cv = await p.evaluate(() => { const cs = [...document.querySelectorAll('.pa-strip canvas')]; let ink = 0; for (const c of cs) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 16) if (d[i] < 128) { ink++; break; } } return { n: cs.length, ink }; });
  ok('원본 조각 ' + JSON.stringify(cv), cv.n >= picks.length * 4 && cv.ink >= cv.n * 0.8);
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT, fullPage: false });
  // 첫 파트의 셋째 조각을 골라 쉬는 마디 넣기
  const before = await p.evaluate(() => { const { state, cfgKey } = window.__pa; const k = cfgKey(state.lineIds[0]); return state.lineRaw[k].bars.map(b => b.number).join(','); });
  await p.evaluate(() => { const cells = document.querySelectorAll('.pa-strip .pa-cell'); cells[2].click(); }); await p.waitForTimeout(300);
  await p.evaluate(() => [...document.querySelectorAll('.pa-det .pa-acts button')].find(b => /앞에 쉬는 마디 넣기/.test(b.textContent)).click()); await p.waitForTimeout(800);
  const after = await p.evaluate(() => { const { state } = window.__pa; const keys = window.__pa.pa().keys; return keys.map(k => state.lineRaw[k].bars.map(b => b.number).join(',')); });
  const sigM = await p.evaluate(sigJs);
  ok('쉬는 마디 넣기 → 한 파트만 뒤 번호 +1', after.filter(x => x !== before).length >= 1 && sigM !== sig0 && await p.evaluate(() => window.__pa.pa().report.some(r => r.status === 'manual')));
  ok('편집 화면 마디 찾기 그대로(손으로 고친 뒤)', await p.evaluate(() => { const { state, cfgKey, kb } = window.__pa; let n = 0; for (const id of state.lineIds) { const key = cfgKey(id); state.bars.forEach((nb, k) => { const bi = kb(key, k); if (bi >= 0 && state.lineRaw[key].bars[bi].number !== nb.number) n++; }); } return n === 0; }));
  await p.evaluate(() => [...document.querySelectorAll('.pa-det .pa-acts button')].find(b => /손으로 고친 것 지우기/.test(b.textContent)).click()); await p.waitForTimeout(800);
  ok('지우면 처음과 같음', (await p.evaluate(sigJs)) === sig0);
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  ok('Esc로 닫힘', await p.evaluate(() => !document.querySelector('.pa-dlg')));
  // ④ 한 줄만 켜면 맞추기 없음
  await p.evaluate(() => { const { state, apply: applySelection, pa, text: partAlignText, kb: kbBarIdx, cfgKey, label: lineLabel, sync: syncLineIds } = window.__pa; const keep = state.lineIds[0]; for (const id of [...state.lineIds]) if (id !== keep) state.lineCfg[cfgKey(id)].role = 'off'; syncLineIds(); applySelection(); });
  ok('한 줄만 켜면 맞추기 안 함', await p.evaluate(() => { const a = window.__pa.pa(); return !a || a.report.length <= 1; }));
  ok('페이지 오류 없음', !errs.length, errs.slice(0, 2).join(' | '));
  console.log(fail ? fail + ' FAIL' : 'ALL OK'); await b.close(); process.exit(fail ? 1 : 0);
})();
