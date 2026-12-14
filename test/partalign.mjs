// 314번: 파트보 마디 맞추기(src/part-align.js) 시험 — node test/partalign.mjs
// ① 샘플 파트보 묶음(연변목가·남도아리랑·홀로아리랑)은 어긋남이 없으므로 번호가 하나도 바뀌지 않아야 함(예전과 같게 합침)
// ② 한 파트의 여러 마디 쉼표를 한 마디 적게/많게 읽은 것처럼 바꾸면(뒤 번호가 밀림) 원래 번호로 돌아와야 함
// ③ 마지막 번호가 다른 파트와 같으면(중간 표시만 어긋남) 번호를 바꾸지 않고 '확인할 곳'만
// ④ 317번: 도돌이표가 있는 파트를 반복을 펼쳐 적은 것처럼 바꾸면 접혀야 하고(두 번째 마디는 null), 반복 때 음이 다르면 그대로·확인할 곳
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs';
const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플) — 맥 등은 SW_ROOT로 바꿈
const P = await import('../src/score-parser.js'); const { alignParts } = await import('../src/part-align.js');
const SM = __SWR + '/samples/';
const GROUPS = {
  연변목가: ['1a5f3f72', '7bc63359', 'e0037946', '176c9d6e', 'ba2d3c8f', 'b36addce', '70437fac'],
  남도아리랑: ['fada7cda', 'a3ac916d', '5b1d4e9f', '2f12f429', '4007fef7', '886d61ae'],
};
const pick = pre => fs.readdirSync(SM).find(f => f.startsWith(pre) && f.endsWith('.pdf'));
let fail = 0; const bad = m => { fail++; console.log('  ✗ ' + m); };
for (const [g, pres] of Object.entries(GROUPS)) {
  const parts = [];
  for (const pre of pres) {
    const f = pick(pre); if (!f) { console.log('  (샘플 없음: ' + pre + ')'); continue; }
    const sc = await P.loadScore(pdfjs, new Uint8Array(fs.readFileSync(SM + f)));
    const r = P.analyzeLine(sc, null);
    parts.push({ key: pre, name: sc.partName || f, bars: r.bars, rehearsal: r.rehearsal });
  }
  if (parts.length < 3) { bad(g + ': 샘플 파트보가 모자람'); continue; }
  // ①
  const a = alignParts(parts);
  const same = parts.every(p => a.nums[p.key].every((n, i) => n === p.bars[i].number));
  if (!same || a.changed) bad(`${g}: 어긋남이 없는데 번호가 바뀜`); else console.log(`  ✓ ${g} ${parts.length}개: 번호 그대로 (기준점 ${a.skeleton.length}곳)`);
  // ② 한 파트에서 쉬는 마디 묶음 하나를 d마디 덜/더 센 것처럼
  for (const d of [-1, 1, 2]) {
    let done = false;
    for (const p of parts) {
      const isR = b => !b.events.length && (b.kind === 'rest' || b.kind === 'normal');
      // 기준점이 뒤에 있는 긴 쉬는 묶음
      let s = -1, run = null;
      const anc = new Set((p.rehearsal || []).map(h => h.idx)); p.bars.forEach((b, i) => { if (b.timesigChange || b.segno || b.ds || b.fine || b.codaStart) anc.add(i); });   // 기준점이 든 마디에서 묶음을 끊음(실제 여러 마디 쉼표는 표시에서 끊김)
      for (let i = 0; i < p.bars.length; i++) { if (isR(p.bars[i]) && !(anc.has(i) && s >= 0)) { if (s < 0) s = i; } else { if (s >= 0 && i - s >= 3 && !run && i < p.bars.length - 20) run = [s, i - 1]; s = -1; } }
      if (!run) continue;
      const fake = p.bars.map((b, i) => ({ ...b, number: b.number + (i > run[1] ? d : 0) }));
      const q = parts.map(x => (x === p ? { ...x, bars: fake } : x));
      const r = alignParts(q), nn = r.nums[p.key], rep = r.report.find(x => x.key === p.key);
      // 늘인 것(d>0)을 되돌리면 묶음 끝 d마디가 null, 줄인 것(d<0)은 묶음 뒤 번호가 다시 밀림 — 음 있는 마디는 모두 원래 번호여야
      const okN = p.bars.every((b, i) => (b.events.length ? nn[i] === b.number : (nn[i] == null || nn[i] === b.number || (i <= run[1] && i > run[1] - d))));
      const lastOk = nn.filter(x => x != null).pop() === p.bars[p.bars.length - 1].number;
      if (!okN || !lastOk || rep.status !== 'fixed') bad(`${g} ${p.name} 쉼 ${run[0]}~${run[1]} ${d > 0 ? '+' : ''}${d}: 되돌리지 못함 (${rep.status} ${rep.notes.join(' / ')})`);
      else console.log(`  ✓ ${g} ${p.name} 쉼 ${d > 0 ? '+' : ''}${d}마디 → 되돌림: ${rep.notes[0]}`);
      done = true; break;
    }
    if (!done) bad(`${g}: 시험할 쉬는 묶음이 없음`);
  }
  // ③ 끝은 같고 연습 번호 하나만 다른 마디에 적힌 것처럼
  {
    const p = parts.find(x => (x.rehearsal || []).length >= 2);
    if (p) {
      const reh = p.rehearsal.map((h, k) => (k === 1 ? { ...h, idx: h.idx + 2 } : h));
      const r = alignParts(parts.map(x => (x === p ? { ...x, rehearsal: reh } : x)));
      const same3 = r.nums[p.key].every((n, i) => n === p.bars[i].number);
      if (!same3) bad(`${g} ${p.name}: 끝이 같은데 번호를 바꿈`); else console.log(`  ✓ ${g} ${p.name}: 표시 하나만 다르면 번호 그대로 (${r.report.find(x => x.key === p.key).status})`);
    }
  }
  // ④ 317번: 반복을 펼쳐 적은 파트보 — 도돌이표가 있는 파트 하나를 펼쳐 적은 것처럼 만들면 접혀서 원래 번호(두 번째는 null)
  {
    const ref = a.lastN != null && parts.find(x => x.bars[x.bars.length - 1].number === a.lastN && x.bars.some(b => b.repeatEnd));
    const p = ref && parts.find(x => x !== ref && x.bars.length === ref.bars.length && x.bars.some(b => b.repeatEnd) && x.bars[x.bars.length - 1].number === a.lastN);
    if (!p) console.log(`  (${g}: 도돌이표 있는 파트가 둘 이상 없어 ④ 건너뜀)`);
    else {
      const ord = P.playbackOrder(p.bars, { repeats: true });
      if (ord.length <= p.bars.length) console.log(`  (${g}: 펼칠 반복 없음)`);
      else {
        const strip = b => { const c = { ...b }; delete c.repeatStart; delete c.repeatEnd; delete c.volta; delete c.sectionStart; return c; };
        const unf = ord.map((k, i) => ({ ...strip(p.bars[k]), number: (p.bars[0].number) + i }));
        const q = parts.map(x => (x === p ? { ...x, bars: unf, rehearsal: [] } : x));
        const r = alignParts(q), nn = r.nums[p.key], rep = r.report.find(x => x.key === p.key);
        const want = []; const seen = new Set(); for (const k of ord) { const n = p.bars[k].number; want.push(seen.has(n) ? null : n); seen.add(n); }
        if (rep.status !== 'fixed' || nn.join() !== want.join()) bad(`${g} ${p.name}: 펼친 반복을 접지 못함 (${rep.status} ${rep.notes.join(' / ')})`);
        else console.log(`  ✓ ${g} ${p.name}: 펼친 ${unf.length}마디 → 접음: ${rep.notes[0]}`);
        // 반복 때 음 하나를 바꾸면 그대로 두고 확인할 곳
        const j = want.findIndex((n, i) => n == null && unf[i].events.length);
        if (j >= 0) {
          const unf2 = unf.map((b, i) => (i === j ? { ...b, events: b.events.slice(1) } : b));
          const r2 = alignParts(parts.map(x => (x === p ? { ...x, bars: unf2, rehearsal: [] } : x))), rep2 = r2.report.find(x => x.key === p.key);
          if (rep2.status !== 'doubt' || r2.nums[p.key].some((n, i) => n !== unf2[i].number)) bad(`${g} ${p.name}: 반복 때 음이 다른데 접음 (${rep2.status})`);
          else console.log(`  ✓ ${g} ${p.name}: 반복 때 음이 다르면 그대로·확인할 곳 (${rep2.notes[0]})`);
        }
      }
    }
  }
}
console.log(fail ? `실패 ${fail}` : '모두 통과');
process.exit(fail ? 1 : 0);
