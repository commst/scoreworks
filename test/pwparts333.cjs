const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 333번: 오선이 여럿인 파트보(큰보표·합본·여러 줄 타악)를 파트보 칸에 올리면 줄을 모두 읽는지 — 총보 칸으로 연 것과 줄 수·마디·음이 같은지 견줌
//   node test/pwparts333.cjs [접두어…]   (기본: 월광 가야금·프론티어 양금·피아노·소나기 피리태평소·얼씨구야 타악·홀로아리랑 건반)
//   EDIT=1: 첫 악보는 편집 화면(인식 악보)에서 큰보표(오선 둘)로 그려지는지도 봄
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const pres = process.argv.slice(2).length ? process.argv.slice(2) : ['2ab6053d', '33e41278', 'b2ad8152', '6e27980d', 'bc77b1ce', 'f4dc0020'];
const SM = __SWR + '/samples/', VRV = process.env.VRV || __SWR + '/work/vrv/node_modules/verovio/dist/', HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch();
  const open = async () => {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } }), p = await ctx.newPage(); p.on('pageerror', e => { fail++; console.log('PAGEERR', e.message); }); p.on('dialog', d => d.accept());
    await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
    await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
    await p.route('**/settings/**', r => r.fulfill({ status: 404, body: '' }));
    await p.goto(HTML); await p.waitForTimeout(600); return { ctx, p };
  };
  const sig = p => p.evaluate(() => { const S = window.__pa.state; return S.lineList.map(l => { const k = window.__pa.cfgKey(l.id), r = S.lineRes[k], c = S.lineCfg[k] || {};
    return { label: l.label, role: c.role, n: r ? r.bars.length : -1, ev: r ? r.bars.map(b => b.number + ':' + b.events.map(e => `${e.t}+${e.dur}[${(e.midis || []).join('.')}]`).join(' ')).join('|') : '' }; }); });
  for (const [i, pre] of pres.entries()) {
    const f = fs.readdirSync(SM).find(x => x.startsWith(pre) && x.endsWith('.pdf')); if (!f) { console.log('샘플 없음', pre); continue; }
    const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + f, t);
    let { ctx, p } = await open();
    await p.setInputFiles('#pdfInput', t);
    await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 180000 }); await p.waitForTimeout(800);
    const A = await sig(p); await ctx.close();
    ({ ctx, p } = await open());
    await p.setInputFiles('#partsInput', t);
    await p.waitForFunction(() => /파트보 등록됨/.test(document.getElementById('partsFileName').textContent), null, { timeout: 180000 }); await p.waitForTimeout(800);
    const B = await sig(p);
    ok(`${f}: 파트보 칸 줄 수 ${B.length} = 총보 칸 ${A.length}`, A.length === B.length && B.length > 1, B.map(x => x.label).join(' / '));
    ok(`${f}: 줄마다 마디·음이 같음`, A.length === B.length && A.every((a, k) => a.n === B[k].n && a.ev === B[k].ev), A.map((a, k) => B[k] ? `${a.n}/${B[k].n}${a.ev === B[k].ev ? '' : '≠'}` : '-').join(' '));
    ok(`${f}: 모든 줄 켜짐`, B.every(x => x.role && x.role !== 'off'), B.map(x => x.role).join(','));
    const gs = B.filter(x => /\((윗줄|아랫줄)\)$/.test(x.label)).length; if (gs) ok(`${f}: 큰보표 윗줄·아랫줄 이름`, gs % 2 === 0 && B.some(x => / \(윗줄\)$/.test(x.label)));
    if (i === 0 && process.env.EDIT) {
      await p.click('#svEdit'); await p.waitForFunction(() => { const s = window.__recState(); return s.chunks.length && s.chunks[s.chunks.length - 1][1] >= s.nbars; }, null, { timeout: 120000 }); await p.waitForTimeout(800);
      const st = await p.evaluate(() => { const g = document.querySelector('#recWrap g.measure'); return g ? g.querySelectorAll('g.staff').length : 0; });
      ok('편집 화면 인식 악보 첫 마디 오선 수 = 2(대보표)', st === 2, String(st));
      await p.screenshot({ path: '/tmp/pwparts333.png' });
    }
    await ctx.close();
  }
  await b.close(); console.log(fail ? `FAIL ${fail}` : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
