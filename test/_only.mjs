// 441번 — 'N time (only)' 글자와 그 줄·마디·도돌이: node test/_only.mjs <악보들>
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs';
const B = await import('../src/score-parser.js');
for (const f of process.argv.slice(2)) {
  let s; try { s = await B.loadScore(pdfjs, new Uint8Array(fs.readFileSync(f))); } catch (e) { console.log(f, 'ERR', e.message); continue; }
  console.log('==', f.split('/').pop());
  const ids = s.lines.length ? s.lines.map((l, i) => i) : [null];
  let first = 1;
  for (const id of ids) {
    const r = B.analyzeLine(s, id), n = k => r.bars[k]?.number;
    if (first) { first = 0; console.log('  순서', (r.order || (B.playbackOrder ? B.playbackOrder(r.bars, { repeats: true }) : [])).map(n).reduce((a, k) => { const l = a[a.length - 1]; if (l && l[1] + 1 === k) l[1] = k; else a.push([k, k]); return a; }, []).map(x => x.join('-')).join(' ')); }
    for (const w of r.marks?.words || []) if (/time|번째|반복|\b[12]x\b|처음|나중|회째|두번|한번|tacet|ossia/i.test(w.text)) {
      const k = Math.floor(w.p0), bs = []; for (let i = Math.max(0, k - 1); i < k + 7 && r.bars[i]; i++) bs.push(n(i) + (r.bars[i].events.length ? '♪' : '·') + r.bars[i].events.length);
      console.log('  ', id == null ? '-' : id + ' ' + (s.lines[id].name || s.lines[id].label || ''), '|', n(k), (w.p0 - k).toFixed(2), JSON.stringify(w.text), w.ln ? w.ln.map(x => n(Math.floor(x)) + "+" + (x % 1).toFixed(2)).join("~") : "선없음", B.timeWord(w.text), '|', bs.join(' '));
    }
  }
}
