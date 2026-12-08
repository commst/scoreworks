const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 300번: 곡 재생 점검 — 총보를 열고 모든 줄을 켠 뒤 줄마다 재생될 소리를 요약: NODE_PATH=/opt/npm-tools/node_modules node test/pwplaycheck.cjs <접두어> [out.json]
// 선율 줄: 음 수·가장 낮은/높은 음·크게 뛰는 곳(19반음 넘게 — 옥타브 잘못 읽음 후보), 타악 줄: 마디 구간별 소리(악보 글자로 바뀐 것 포함 — e.snd),
// 마디 길이를 넘는 음(잘림), 경고 종류별 수, 소리 없는 켠 줄
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const [pre, outF] = process.argv.slice(2), SM = __SWR + '/samples/'; const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
(async () => { const b = await chromium.launch(); const p = await (await b.newContext()).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.goto('file://' + path.resolve(__dirname, '../dist/index.html')); await p.waitForFunction(() => window.__appReady === 'ok');
  await p.setInputFiles('#pdfInput', t); await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(1500);
  await p.evaluate(() => document.getElementById('allOn').click()); await p.waitForFunction(() => !document.querySelector('.busy, #busy:not([hidden])'), null, { timeout: 300000 }).catch(() => {}); await p.waitForTimeout(6000);
  const out = await p.evaluate(() => { const st = window.__st, bars = st.bars || [];
    const lines = window.__lines(), res = { title: st.title, n: bars.length, lines: [] }, warn = {};
    for (const b of bars) for (const w of b.warnings || []) { const k = String(w.kind || w.type || w.text || w).slice(0, 40); warn[k] = (warn[k] || 0) + 1; }
    res.warn = warn;
    for (const ln of lines) {
      const c = ln.c, o = { key: ln.key, name: ln.name, role: c.role, inst: c.inst, oct: c.oct || 0, R: c.R, L: c.L, notes: 0, lo: null, hi: null, jumps: [], spill: [], segs: [], empty: 0 };
      let prev = null, seg = null;
      for (const b of bars) {
        const evs = b.events.filter(e => e.line === ln.key).sort((x, y) => x.t.v - y.t.v);
        if (!evs.length) o.empty++;
        for (const e of evs) { if (e.t.v + e.dur.v > b.barLen.v + 1e-6) { o.spill.push(b.number); break; } }
        if (c.role === 'melody') for (const e of evs) { if (!e.midis || !e.midis.length || e.tie) continue; o.notes++;
          const ms = e.midis.map(m => m + 12 * (c.oct || 0)), lo = Math.min(...ms), hi = Math.max(...ms);
          o.lo = o.lo == null ? lo : Math.min(o.lo, lo); o.hi = o.hi == null ? hi : Math.max(o.hi, hi);
          if (e.voice !== 'L' && prev != null && Math.abs(hi - prev) > 19 && !e.grace) o.jumps.push(b.number + ':' + prev + '→' + hi); if (e.voice !== 'L' && !e.grace) prev = hi; }
        else if (c.role === 'perc') { const ks = new Set(); for (const e of evs) { if (e.tie) continue; o.notes++; ks.add((e.voice === 'L' ? 'L:' : 'R:') + (e.snd || c[e.voice === 'L' ? 'L' : 'R'])); }
          if (ks.size) { const sig = [...ks].sort().join(' '); if (seg && seg.sig === sig) seg.to = b.number; else { seg = { sig, from: b.number, to: b.number }; o.segs.push(seg); } } }
      }
      o.segs = o.segs.map(s => s.from + '-' + s.to + ' ' + s.sig);
      res.lines.push(o);
    }
    return res; });
  out.errs = errs;
  console.log(`== ${pre} ${out.title} 마디 ${out.n} 켠 줄 ${out.lines.length} 오류 ${errs.length}`);
  console.log('  경고', JSON.stringify(out.warn));
  for (const o of out.lines) {
    console.log(`  [${o.key}] ${o.name} ${o.role}${o.role === 'melody' ? ' ' + o.inst + (o.oct ? ' oct' + o.oct : '') + ` 음 ${o.notes} ${o.lo}~${o.hi}` : ` ${o.R}/${o.L} 친 수 ${o.notes}`}${o.spill.length ? ' 잘림 ' + o.spill.join(',') : ''}${o.notes ? '' : ' ★소리 없음'}`);
    if (o.jumps.length) console.log('     크게 뜀', o.jumps.slice(0, 12).join(' '), o.jumps.length > 12 ? `외 ${o.jumps.length - 12}` : '');
    if (o.role === 'perc' && o.segs.length > 1) console.log('     ' + o.segs.join(' | '));
  }
  if (outF) fs.writeFileSync(outF, JSON.stringify(out)); await b.close(); })();
