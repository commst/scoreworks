// 260번 — node test/_zcmp.mjs <prev parser> <접두어> <줄|null> <마디...> → 바뀐 마디의 옛/새 사건 + 잘라 본 그림
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs'; import { execSync } from 'child_process';
const A = await import(process.argv[2]), B = await import('../src/score-parser.js');
const [pre, line, ...nums] = process.argv.slice(3), S=(process.env.SW_ROOT || '/home/claude') + '/samples';
const f = S + '/' + fs.readdirSync(S).find(x => x.startsWith(pre)); const d = fs.readFileSync(f);
const a = await A.loadScore(pdfjs, new Uint8Array(d)), b = await B.loadScore(pdfjs, new Uint8Array(d));
const id = line === 'null' ? null : +line;
const ra = A.analyzeLine(a, id), rb = B.analyzeLine(b, id);
const ev = e => String(e.t) + '+' + String(e.sus||e.dur) + e.voice + (e.midis ? '[' + e.midis + ']' : 'p' + e.pos) + (e.tie ? 'T' : '') + (e.grace ? 'g' + e.grace : '') + (e.accent ? '>' : '');
const outs = [];
for (const n of nums.map(Number)) {
  const k = rb.bars.findIndex(x => x.number === n), x = ra.bars.find(x => x.number === n), y = rb.bars[k];
  const ea = x.events.map(ev), eb = y.events.map(ev);
  console.log('== bar', n, '\n old:', ea.filter(s => !eb.includes(s)).join(' '), x.warnings.join(';'), '\n new:', eb.filter(s => !ea.includes(s)).join(' '), y.warnings.join(';'));
  const g = rb.geo[k], st = b.layouts[g.page].staves[g.staff], R = 3;
  const x0 = Math.max(0, g.x0 - 30), x1 = g.x1 + 30, y0 = Math.max(0, st.top - 35), y1 = st.bottom + 35, o = `/tmp/zc-${pre}-${n}`;
  execSync(`pdftoppm -f ${g.page + 1} -l ${g.page + 1} -r ${72 * R} -x ${Math.round(x0 * R)} -y ${Math.round(y0 * R)} -W ${Math.round((x1 - x0) * R)} -H ${Math.round((y1 - y0) * R)} -png -singlefile "${f}" ${o} 2>/dev/null`);
  outs.push(o + '.png');
}
if (outs.length) { execSync(`montage ${outs.join(' ')} -tile 2x -geometry +4+4 -label '' /tmp/zc-${pre}.png`); console.log('/tmp/zc-' + pre + '.png'); }
