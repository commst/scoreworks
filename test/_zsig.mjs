// 두 해석기의 한 줄 마디 서명 비교(_zregb와 같은 서명): node test/_zsig.mjs <옛 score-parser.js> <접두어> <줄|null> <마디…>
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs';
const __SWR = process.env.SW_ROOT || '/home/claude';
const [oldP, pre, lineS, ...bs] = process.argv.slice(2);
const A = await import(oldP), B = await import('../src/score-parser.js');
const f = __SWR + '/samples/' + fs.readdirSync(__SWR + '/samples').find(x => x.startsWith(pre));
const d = fs.readFileSync(f), id = lineS === 'null' ? null : +lineS;
const a = await A.loadScore(pdfjs, new Uint8Array(d)), b = await B.loadScore(pdfjs, new Uint8Array(d));
const ra = A.analyzeLine(a, id), rb = B.analyzeLine(b, id);
const sig = e => e.t + '/' + e.dur + '/' + e.voice + (e.midis || '') + (e.roll ? ' r' + e.roll : '') + (e.grace ? ' g' + e.grace : '') + (e.accent ? ' a' : '') + (e.tie ? ' T' : '') + (e.stacc ? ' s' : '') + (e.xh ? ' xh' : '') + (e.rep ? ' rep' : '');
for (const n of bs.map(Number)) { const x = ra.bars.find(q => q.number === n), y = rb.bars.find(q => q.number === n);
  console.log('BAR', n, x && x.barLen + '', '→', y && y.barLen + '', x && x.kind, y && y.kind);
  const ea = x ? x.events.map(sig) : [], eb = y ? y.events.map(sig) : [];
  for (let i = 0; i < Math.max(ea.length, eb.length); i++) if (ea[i] !== eb[i]) console.log('   ', ea[i], ' → ', eb[i]); }
