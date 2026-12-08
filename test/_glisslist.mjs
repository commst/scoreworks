// 299번 — 글리산도 음 목록: node test/_glisslist.mjs <악보들> → 파일 줄 마디 음 steps endW → 다음 음(같은 성부)
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs';
const B = await import('../src/score-parser.js');
for (const f of process.argv.slice(2)) {
  let b; try { b = await B.loadScore(pdfjs, new Uint8Array(fs.readFileSync(f))); } catch (e) { continue; }
  const ids = b.lines.length ? b.lines.map((l, i) => i) : [null];
  for (const id of ids) {
    const r = B.analyzeLine(b, id);
    r.bars.forEach((bar, bi) => bar.events.forEach(e => {
      if (!e.gliss) return;
      const after = [...bar.events.filter(x => x.voice === e.voice && x.t.v > e.t.v && !x.tie), ...(r.bars[bi + 1]?.events || []).filter(x => x.voice === e.voice && !x.tie).map(x => ({ ...x, nb: 1 }))].sort((p, q) => (p.nb || 0) - (q.nb || 0) || p.t.v - q.t.v)[0];
      console.log(f.split('/').pop().slice(0, 8), id, bar.number, 'm', e.midis, 't', e.t.v.toFixed(3), 'steps', e.gliss.steps, 'endW', e.gliss.endW.toFixed(3), '→', after ? (after.nb ? '+1bar ' : '') + after.t.v.toFixed(3) + ' ' + after.midis : '-', e.xh ? 'X' : '');
    }));
  }
}
