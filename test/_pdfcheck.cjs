// PDF 시험 공통(전체 점검 기능 12번 · 359번): 앱이 만든 PDF가 다른 보기 프로그램에서도 멀쩡한지, ScoreWorks로 다시 열어도 음이 그대로인지
//  338번 회귀(지운 개체를 가리키는 글꼴 — 크롬에서 기호 깨짐, 다시 열면 남도아리랑 대금 음 569 → 65)를 PDF를 만드는 모든 시험이 잡게 함
//  pdfErrs(파일)        — poppler pdftotext로 끝까지 읽어 오류 줄 수. 오류 글이 수천 줄이어도 시험이 멈추지 않게 spawnSync + 큰 버퍼
//  lineSig(page)        — 연 악보의 마디 수, 줄마다 이름(빈칸 뺌)과 마디마다 치는 음 수 '3,4,0,…'(줄 하나뿐인 PDF는 설정 열쇠 'p', 음은 state.bars)
//  sigCmp(A, B)         — B(다시 연 PDF)의 줄마다 A(원래 악보)에서 이름이 같은 줄을 찾아 마디 수·마디마다 음 수 비교 → { ok, msg }
const cp = require('child_process');
function pdfErrs(f) {
  const r = cp.spawnSync('pdftotext', [f, '/dev/null'], { maxBuffer: 256 << 20 });
  if (r.error) return { n: -1, first: String(r.error.message) };
  const L = String(r.stderr || '').split('\n').filter(l => /Error/.test(l));
  return { n: L.length, first: L[0] || '' };
}
const lineSig = p => p.evaluate(() => {
  const S = window.__st, one = S.lineList.length === 1, key = l => l.id == null ? 'p' : String(l.id);
  return {
    bars: S.bars.length, info: document.getElementById('fileInfo').textContent,
    lines: S.lineList.map(l => ((S.lineCfg[key(l)] || {}).rename || l.label || '').replace(/\s/g, '')),
    // 치는 음만 셈: PDF로 읽으면 붙임줄로 이은 음은 앞 음에 붙고(sus), MusicXML로 읽으면 따로(tie) — 같은 악보라도 개수가 달라 보이지 않게
    sig: S.lineList.map(l => { const r = S.lineRes[key(l)]; return (r ? r.bars : one ? S.bars : []).map(b => b.events.filter(e => !e.tie).length).join(','); }),
  };
});
const sum = s => s.split(',').reduce((a, x) => a + (+x || 0), 0);
function sigCmp(A, B) {
  const bad = [];
  if (B.bars !== A.bars) bad.push(`마디 ${B.bars} vs ${A.bars}`);
  B.lines.forEach((n, k) => {
    const i = A.lines.indexOf(n); if (i < 0) { bad.push(`'${n}' 줄이 원래 악보에 없음`); return; }
    const a = A.sig[i].split(','), b = B.sig[k].split(','); let d = 0, first = '';
    a.forEach((x, j) => { if (x !== b[j]) { d++; if (!first) first = `${j + 1}마디 ${x}→${b[j]}`; } });
    if (d) bad.push(`${n}: 음 ${sum(A.sig[i])}→${sum(B.sig[k])}, 다른 마디 ${d}개(${first})`);
  });
  return { ok: !bad.length && B.lines.length > 0, msg: bad.join(' / ') || B.lines.map((n, k) => n + ' ' + sum(B.sig[k]) + '음').join(', ') };
}
module.exports = { pdfErrs, lineSig, sigCmp };
