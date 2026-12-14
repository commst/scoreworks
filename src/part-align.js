// 파트보 여러 개 마디 맞추기(314번 — 파트보로 총보 만들기 1·2단계)
// 파트보는 따로 읽어 마디 번호로 합친다. 한 파트에서 여러 마디 쉼표 숫자를 잘못 읽는 등으로 번호가 밀리면 그 뒤가 통째로 어긋난다.
// 모든 파트에 같은 자리에 적히는 표시(기준점: 연습 번호·박자 바뀜·도돌이표·D.S.·Fine 등)를 다수결로 모아 곡의 뼈대를 만들고,
// 뼈대와 어긋난 파트는 그 구간의 쉬는 마디 묶음을 늘리거나 줄여(번호만 다시 매김) 맞춘다.
// 원칙(사용자 12-14 '편집 기능에 영향 없게'): 파트의 마디를 넣거나 빼지 않는다. 마디 순번(음 수정이 붙는 자리)은 그대로, 번호만 바꾼다.
//  · 늘이기: 쉬는 묶음 뒤 마디부터 번호를 d만큼 건너뜀(그 사이 번호에는 이 파트 음이 없음 = 쉼)
//  · 줄이기: 쉬는 묶음 끝 d마디의 번호를 null로(합칠 때 빠짐 — 음이 없는 마디라 소리는 같음)
// 어긋남이 없으면 모든 번호가 그대로(합친 결과가 예전과 한 글자도 같음).
// 입력 parts: [{ key, name, bars: [{ number, kind, events, timesig, timesigChange, repeatStart, repeatEnd, ... }], rehearsal: [{ idx, text }] }]
// 결과: { nums: { key: [마디 순번 → 새 번호 | null] }, report: [{ key, name, status: 'ok'|'fixed'|'doubt'|'none', notes: [...] }], changed }

import { playbackOrder } from './score-parser.js';

// 도돌이 시작·끝은 쓰지 않음: 단 끝 마디선에 붙는 표시라 파트마다 앞뒤 마디로 한 마디씩 다르게 읽히는 일이 잦음(월광 시험)
const ANCHOR_FLAGS = [['segno', '세뇨'], ['codaStart', '코다'], ['ds', 'D.S.'], ['dc', 'D.C.'], ['fine', 'Fine'], ['toCoda', 'To Coda']];

function anchorsOf(p) {
  const out = [], seen = new Map();
  const add = (type, label, i) => { const k = (seen.get(type) || 0); seen.set(type, k + 1); out.push({ key: type + '#' + k, label, i, n: p.bars[i].number }); };
  const rehAt = new Map(); for (const h of p.rehearsal || []) if (h && h.text != null && h.idx != null && p.bars[h.idx]) rehAt.set(h.idx, String(h.text).trim());
  p.bars.forEach((b, i) => {
    // 여러 마디 쉼표 위에 적힌 연습 번호는 쉼표 묶음 어느 마디 것인지 알 수 없어 쓰지 않음(미락흘 꽹과리 파트 K·L — 음 있는 마디는 모두 제 번호)
    const inRest = isRestBar(b) && (isRestBar(p.bars[i - 1]) || isRestBar(p.bars[i + 1]));
    if (rehAt.has(i) && !inRest) add('R:' + rehAt.get(i), '연습 번호 ' + rehAt.get(i), i);
    if (i > 0 && b.timesigChange && b.timesig) add('T:' + b.timesig.join('/'), '박자 ' + b.timesig.join('/'), i);
    for (const [f, label] of ANCHOR_FLAGS) if (b[f]) add('F:' + f, label, i);
  });
  return out;
}
const isRestBar = b => b && !(b.events && b.events.length) && (b.kind === 'rest' || b.kind === 'normal' || b.kind == null);
const tsOf = b => (b && b.timesig ? b.timesig.join('/') : null);   // 적힌 박자(마디 길이 barLen은 파트마다 읽은 음 길이라 다를 수 있음)
const tv = x => (x == null ? '' : x.v != null ? Math.round(x.v * 1e6) : String(x));
const sigOf = b => (b.events || []).map(e => [e.line, e.voice, tv(e.t), tv(e.dur), e.midis ? e.midis.join('.') : '', e.tie ? 't' : ''].join(',')).sort().join('|');

// 317번(5단계): 반복을 펼쳐 적은 파트보. 다른 파트에 도돌이표가 있고 이 파트에는 없으며, 이 파트 마디 수가 도돌이대로 펼친 마디 수와 똑같으면
// 펼친 차례(E)대로 번호를 매기고, 두 번째로 나오는 마디는 처음 마디와 음이 모두 같을 때만 번호를 null로(합칠 때 빠짐 — 반복으로 같은 소리).
// 하나라도 다르면(반복 때 음을 바꿔 적음) 그대로 두고 '확인할 곳'. D.S.·D.C.는 펼치지 않음(도돌이표·1·2번 괄호만)
function foldUnrolled(p, ref, lastN) {
  if (!ref || p === ref || p.bars.some(b => b.repeatEnd || b.repeatStart)) return null;
  const rb = ref.bars.map(b => ({ number: b.number, repeatStart: b.repeatStart, repeatEnd: b.repeatEnd, volta: b.volta, repeatTimes: b.repeatTimes, sectionStart: b.sectionStart }));
  const E = playbackOrder(rb, { repeats: true }).map(k => ref.bars[k]);
  if (E.length <= rb.length || p.bars.length !== E.length) return null;
  const last0 = p.bars[p.bars.length - 1].number;
  if (lastN == null || last0 === lastN || E[E.length - 1].number !== lastN) return null;
  // 적힌 박자가 펼친 차례와 맞아야
  for (let i = 0; i < E.length; i++) { const a = tsOf(p.bars[i]), c = tsOf(E[i]); if (a && c && a !== c) return null; }
  const first = new Map(), nn = [], diff = [];
  E.forEach((b, i) => {
    const n = b.number;
    if (!first.has(n)) { first.set(n, i); nn.push(n); return; }
    nn.push(null);
    if (sigOf(p.bars[i]) !== sigOf(p.bars[first.get(n)])) diff.push(n);
  });
  const reps = []; for (let i = 0; i < E.length; i++) if (nn[i] == null) { const n = E[i].number, r = reps[reps.length - 1]; if (r && r.end === i - 1) { r.end = i; r.b = n; } else reps.push({ end: i, a: n, b: n }); }
  const span = reps.map(r => `${r.a}~${r.b}`).join(', ');
  if (diff.length) return { nn: null, note: `반복을 펼쳐 적은 파트보 같음(${span}마디) — 반복 때 음이 다른 마디(${diff.slice(0, 5).join('·')}${diff.length > 5 ? ' 등' : ''})가 있어 그대로 둠`, marks: diff.slice(0, 1).map(n => ({ from: n, n, kind: 'doubt' })) };
  return { nn, note: `반복을 펼쳐 적은 파트보: 두 번째로 적힌 ${span}마디를 도돌이표 반복으로 접음(음이 같음)`, marks: reps.slice(0, 1).map(r => ({ from: r.a, n: r.a, kind: 'fixed' })) };
}

// 손으로 고친 것을 nn에 차례로(그 자리에서 바꿈) → 적용한 수. 넣기는 그 마디부터 번호 +1, 빼기는 음 없는 마디만
function applyManual(p, nn, ops) {
  let did = 0;
  for (const op of ops || []) {
    const i = op.i | 0; if (i < 0 || i >= nn.length) continue;
    if (op.d > 0) { for (let j = i; j < nn.length; j++) if (nn[j] != null) nn[j] += 1; did++; }
    else if (op.d < 0 && isRestBar(p.bars[i]) && nn[i] != null) { nn[i] = null; for (let j = i + 1; j < nn.length; j++) if (nn[j] != null) nn[j] -= 1; did++; }
  }
  return did;
}
// manual: { key: [{ i: 파트 마디 순번, d: +1(이 마디 앞에 쉬는 마디 넣기) | -1(이 쉬는 마디 빼기) }] } — 확인 창에서 손으로 고친 것(자동 결과 위에)
export function alignParts(parts, manual = null) {
  const nums = {}, report = [];
  const ok = parts.filter(p => p && p.bars && p.bars.length);
  for (const p of parts) if (p && p.bars) nums[p.key] = p.bars.map(b => b.number);
  if (ok.length < 2) return { nums, report: ok.map(p => ({ key: p.key, name: p.name, status: 'ok', notes: [] })), changed: false };
  // 뼈대: 같은 기준점(종류·값·몇 번째)이 놓인 번호의 다수결. 두 파트 이상, 그 기준점을 가진 파트의 절반 넘게 같아야 씀
  const A = new Map(ok.map(p => [p.key, anchorsOf(p)]));
  const votes = new Map();
  for (const p of ok) for (const a of A.get(p.key)) { const m = votes.get(a.key) || new Map(); m.set(a.n, (m.get(a.n) || 0) + 1); votes.set(a.key, m); }
  const skel = new Map();
  for (const [k, m] of votes) {
    const tot = [...m.values()].reduce((s, x) => s + x, 0), best = [...m].sort((x, y) => y[1] - x[1]);
    if (best[0][1] >= 2 && best[0][1] * 2 > tot && !(best[1] && best[1][1] === best[0][1])) skel.set(k, best[0][0]);
  }
  // 곡 끝 번호(마지막 마디 번호)의 다수결 — 어긋남 안내용
  const lastVotes = new Map(); for (const p of ok) { const L = p.bars[p.bars.length - 1].number; lastVotes.set(L, (lastVotes.get(L) || 0) + 1); }
  const lastTop = [...lastVotes].sort((x, y) => y[1] - x[1])[0];
  const lastN = lastTop && lastTop[1] >= 2 && lastTop[1] * 2 > ok.length ? lastTop[0] : null;
  let changed = false;
  // 도돌이표가 있는 기준 파트(올린 순서로 처음, 끝 번호가 다수와 같은 것) — 317번
  const ref = lastN == null ? null : ok.find(p => p.bars[p.bars.length - 1].number === lastN && p.bars.some(b => b.repeatEnd));
  for (const p of ok) {
    const notes = [], marks = [];
    const fu = foldUnrolled(p, ref, lastN);
    if (fu) {
      let nn = fu.nn || p.bars.map(b => b.number); notes.push(fu.note); marks.push(...fu.marks);
      let status = fu.nn ? 'fixed' : 'doubt';
      const did = applyManual(p, nn, manual && manual[p.key]);
      if (did) { status = 'manual'; notes.push(`손으로 고친 것 ${did}곳`); }
      if (nn.some((x, i) => x !== p.bars[i].number)) changed = true;
      nums[p.key] = nn;
      const last = nn.filter(x => x != null).pop();
      if (last != null && last !== lastN) { notes.push(`마지막 마디 번호가 ${last}(다른 파트 ${lastN})`); if (status !== 'manual') status = 'doubt'; marks.push({ from: last, n: last, kind: 'doubt', end: true }); }
      report.push({ key: p.key, name: p.name, status, notes, marks, anchors: 0, folded: !!fu.nn });
      continue;
    }   // marks: 확인 창 칸 색 — { n: 그 기준점 마디 번호(원래), kind: 'fixed'|'doubt' }
    let hits = (A.get(p.key) || []).filter(a => skel.has(a.key)).map(a => ({ ...a, off: skel.get(a.key) - a.n })).sort((x, y) => x.i - y.i);
    // 같은 마디의 기준점끼리 어긋남이 다르면(잘못 읽은 표시) 그 마디는 쓰지 않음
    hits = hits.filter(h => hits.every(o => o.i !== h.i || o.off === h.off));
    // 앞뒤 기준점과 혼자 다른 기준점(한 표시만 잘못 읽은 것)은 무시: 앞뒤가 같은 어긋남이고 이것만 다를 때
    hits = hits.filter((h, j) => { const a = hits[j - 1], c = hits[j + 1]; return !(a && c && a.off === c.off && h.off !== a.off); });
    const shift = new Array(p.bars.length).fill(0), drop = new Set();
    let cur = 0, prevI = -1, status = hits.length ? 'ok' : 'none', doubtFrom = null;
    for (const h of hits) {
      if (h.off === cur) { prevI = h.i; continue; }
      const d = h.off - cur;
      // 이 구간(앞 기준점 마디 뒤 ~ 이 기준점 마디 앞)의 쉬는 마디 묶음: 긴 것부터
      const runs = []; let s = -1;
      for (let i = prevI + 1; i <= h.i; i++) { if (i < h.i && isRestBar(p.bars[i])) { if (s < 0) s = i; } else if (s >= 0) { runs.push([s, i - 1]); s = -1; } }
      runs.sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]) || x[0] - y[0]);
      const run = runs.find(r => d > 0 || r[1] - r[0] + 1 > -d);   // 줄일 때는 한 마디는 남김
      if (!run) {
        status = 'doubt'; if (doubtFrom == null) doubtFrom = h; marks.push({ from: p.bars[prevI + 1] ? p.bars[prevI + 1].number : h.n, n: h.n, kind: 'doubt' });
        notes.push(`${p.bars[prevI + 1] ? p.bars[prevI + 1].number : '?'}~${h.n}마디: ${h.label}이(가) 다른 파트보다 ${d > 0 ? d + '마디 앞' : -d + '마디 뒤'}에 있으나 맞출 쉬는 마디가 없음`);
        prevI = h.i; continue;   // 번호는 그대로 두고, 다음 기준점도 같은 어긋남이면 같은 의심으로 남는다
      }
      const [r0, r1] = run, len = r1 - r0 + 1;
      if (d > 0) for (let i = r1 + 1; i < p.bars.length; i++) shift[i] += d;
      else { for (let i = r1 + d + 1; i <= r1; i++) drop.add(i); for (let i = r1 + 1; i < p.bars.length; i++) shift[i] += d; }
      notes.push(`${p.bars[r0].number}~${p.bars[r1].number}마디 쉼(${len}마디)을 ${len + d}마디로 ${d > 0 ? '늘림' : '줄임'} — ${h.label} 자리에 맞춤`);
      if (status !== 'doubt') status = 'fixed'; marks.push({ from: p.bars[r0].number, n: h.n, kind: 'fixed' });
      cur = h.off; prevI = h.i;
    }
    let nn = p.bars.map((b, i) => (drop.has(i) ? null : b.number + shift[i]));
    // 보수적으로(사용자 12-14): 번호를 바꾸는 것은 이 파트의 마지막 마디 번호가 다른 파트들과 다르고, 고치면 같아질 때만.
    // 끝이 이미 같으면 중간 기준점이 어긋나 보여도(표시를 다른 마디에 읽은 것일 수 있음) 번호는 그대로 두고 '확인할 곳'으로만 알린다
    const last0 = p.bars[p.bars.length - 1].number, last1 = nn.filter(x => x != null).pop();
    const accept = status === 'fixed' && lastN != null && last0 !== lastN && last1 === lastN;
    if (!accept) {
      nn = p.bars.map(b => b.number);
      if (status === 'fixed' || status === 'doubt') { status = 'doubt'; for (const m of marks) m.kind = 'doubt'; for (let k = 0; k < notes.length; k++) notes[k] = notes[k].replace(/쉼\((\d+)마디\)을 (\d+)마디로 (늘림|줄임) — (.*) 자리에 맞춤$/, (m, a, b, c, w) => `${w}이(가) 다른 파트와 ${Math.abs(b - a)}마디 어긋남(쉼 ${a}마디 근처)`); }
    }
    // 손으로 고친 것(확인 창): 자동 결과 위에 차례로. 빼기는 음 없는 마디만
    const did = applyManual(p, nn, manual && manual[p.key]);
    if (did) { status = 'manual'; notes.push(`손으로 고친 것 ${did}곳`); }
    if (nn.some((x, i) => x !== p.bars[i].number)) changed = true;
    nums[p.key] = nn;
    const last = nn.filter(x => x != null).pop();
    if (lastN != null && last != null && last !== lastN) { notes.push(`마지막 마디 번호가 ${last}(다른 파트 ${lastN})`); if (status !== 'manual') status = 'doubt'; marks.push({ from: last, n: last, kind: 'doubt', end: true }); }
    report.push({ key: p.key, name: p.name, status, notes, marks, anchors: hits.length });
  }
  const labelOf = new Map(); for (const p of ok) for (const a of A.get(p.key)) if (!labelOf.has(a.key)) labelOf.set(a.key, a.label);
  return { nums, report, changed, skeleton: [...skel].map(([k, n]) => [k, n]), anchors: [...skel].map(([k, n]) => ({ key: k, n, label: labelOf.get(k) || k })).sort((a, b) => a.n - b.n), lastN };
}
