const __SWR = process.env.SW_ROOT || '/home/claude';
// 줄의 마디 범위를 넓게 잘라 보기: node test/_pg.mjs <접두어> <줄> <마디부터> <마디까지> [위여백] [아래여백] → /tmp/pg-<접두어>-<줄>-<부터>.png (같은 단 안)
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs'; import { execSync } from 'child_process';
import { loadScoreCached } from './cmp/opcache.mjs';
const P = await import('../src/score-parser.js');
const [pre, line, a, b, up, dn] = process.argv.slice(2), S = process.env.SAMPLES || __SWR + '/samples';
const f = S + '/' + fs.readdirSync(S).find(x => x.startsWith(pre) && x.endsWith('.pdf'));
const sc = await loadScoreCached(P, pdfjs, f);
const r = P.analyzeLine(sc, sc.lines.length ? +line : null);
const ks = r.bars.map((bb, i) => i).filter(i => r.bars[i].number >= +a && r.bars[i].number <= +b);
const byPage = new Map(); for (const k of ks) { const g = r.geo[k]; if (!g) continue; const key = g.page + ':' + g.staff; (byPage.get(key) || byPage.set(key, []).get(key)).push(g); }
const R = +(process.env.R || 2.5);
for (const [key, gs] of byPage) {
  const g = gs[0], st = sc.layouts[g.page].staves[g.staff];
  const x0 = Math.max(0, Math.min(...gs.map(q => q.x0)) - (process.env.LEFT ? +process.env.LEFT : 20)), x1 = Math.max(...gs.map(q => q.x1)) + 10;
  const y0 = Math.max(0, st.top - +(up || 40)), y1 = st.bottom + +(dn || 30);
  const out = `/tmp/pg-${pre}-${line}-${gs[0].page}-${g.staff}-${a}`;
  execSync(`pdftoppm -f ${g.page + 1} -l ${g.page + 1} -r ${72 * R} -x ${Math.round(x0 * R)} -y ${Math.round(y0 * R)} -W ${Math.round((x1 - x0) * R)} -H ${Math.round((y1 - y0) * R)} -png -singlefile "${f}" ${out} 2>/dev/null`);
  console.log(out + '.png', 'page', g.page + 1, 'bars', r.bars[ks[0]].number);
}
