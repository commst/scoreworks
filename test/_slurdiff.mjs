// 299번 — 이음줄(slurS·slurE)만 견줌: node test/_slurdiff.mjs <이전 score-parser.js> <악보들> → 파일:줄:마디 +시작/+끝/−…
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs';
const A = await import(process.argv[2]), B = await import('../src/score-parser.js');
const T = { files: 0, addS: 0, addE: 0, lostS: 0, lostE: 0, unbal: 0 };
const sig = b => { let s = 0, e = 0; for (const x of b.events) { s += x.slurS ? 1 : 0; e += x.slurE ? 1 : 0; } return [s, e]; };
for (const f of process.argv.slice(3)) {
  const d = fs.readFileSync(f); let a, b; try { a = await A.loadScore(pdfjs, new Uint8Array(d)); b = await B.loadScore(pdfjs, new Uint8Array(d)); } catch (e) { continue; }
  const ids = a.lines.length ? a.lines.map((l, i) => i) : [null], out = [];
  for (const id of ids) {
    const ra = A.analyzeLine(a, id), rb = B.analyzeLine(b, id);
    const tot = r => r.bars.reduce((t, x) => { const [s, e] = sig(x); return [t[0] + s, t[1] + e]; }, [0, 0]), [as, ae] = tot(ra), [bs, be] = tot(rb);
    if (bs - as !== be - ae) { T.unbal++; out.push('UNBAL line ' + (id ?? 0) + ' S' + (bs - as) + ' E' + (be - ae)); }
    ra.bars.forEach((x, i) => { const y = rb.bars[i]; if (!y) return; const [s0, e0] = sig(x), [s1, e1] = sig(y);
      if (s0 !== s1 || e0 !== e1) { out.push((id ?? 0) + ':' + x.number + (s1 > s0 ? ' +S' : s1 < s0 ? ' -S' : '') + (e1 > e0 ? ' +E' : e1 < e0 ? ' -E' : ''));
        T[s1 > s0 ? 'addS' : 'lostS'] += Math.abs(s1 - s0); T[e1 > e0 ? 'addE' : 'lostE'] += Math.abs(e1 - e0); } });
  }
  T.files++; if (out.length) console.log(f.split('/').pop().slice(0, 8), out.length, out.join(', '));
}
console.log('TOTAL', JSON.stringify(T));
