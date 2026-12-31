// 454번 재발 막기: 악보 읽기 깊은 점검에서 악보와 견주어 고친 마디들(길이·붙임줄·악센트·트레몰로·8va·잇단음표·타악 성부·이름)
// node test/read454.mjs            — 비공개 샘플 PDF 필요($SW_ROOT/samples), 약 20초
// node test/read454.mjs show pre:줄:마디 …  — 지금 읽은 길이를 적어 보여 줌(새 마디를 넣을 때)
import fs from 'fs'; import * as pdfjs from '../node_modules/pdfjs-dist/legacy/build/pdf.mjs'; import { loadScoreCached } from './cmp/opcache.mjs';
const __SWR = process.env.SW_ROOT || '/home/claude', S = __SWR + '/samples'; console.warn = () => {};
const P = await import(process.env.PARSER || '../src/score-parser.js');
const SC = new Map(), AN = new Map();
const score = async pre => { if (!SC.has(pre)) { const f = fs.readdirSync(S).find(n => n.startsWith(pre)); SC.set(pre, f ? await loadScoreCached(P, pdfjs, S + '/' + f) : null); } return SC.get(pre); };
const line = async (pre, i) => { const k = pre + i; if (!AN.has(k)) { const sc = await score(pre); AN.set(k, sc && P.analyzeLine(sc, sc.lines.length ? i : null)); } return AN.get(k); };
// 음높이는 적지 않음(샘플 악보 내용을 공개 저장소에 옮기지 않게): 성부 + 자리/길이 + 표시(> 악센트, ~ 굴림, 8 8분 나눠 치기, ^ 8va, ( 붙임줄 뒷음, g 꾸밈음)
const txt = b => ['R', 'L'].map(v => { const e = b.events.filter(x => x.voice === v); return e.length ? v + ' ' + e.map(x => `${x.t}/${x.dur}${x.accent ? '>' : ''}${x.roll ? '~' : ''}${x.rep8 ? '8' : ''}${x.ott ? '^' : ''}${x.tie ? '(' : ''}${x.grace ? 'g' : ''}`).join(' ') : ''; }).filter(Boolean).join(' | ');
if (process.argv[2] === 'show') { for (const a of process.argv.slice(3)) { const [p, l, n] = a.split(':'), r = await line(p, +l), b = r && r.bars.find(x => x.number === +n); if (b) console.log(`  ['${p}', ${l}, ${n}, '', '${txt(b)}', '${b.barLen}'],`); } process.exit(0); }
let bad = 0, skip = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const BARS = [
['65547a57', 0, 107, '넓게 벌어진 셋잇단 둘', 'R 0/1/8 1/8/1/8 1/4/1/12 1/3/1/12 5/12/1/12 1/2/1/16 9/16/1/16 5/8/1/16 11/16/1/16 3/4/1/12 5/6/1/12 11/12/1/12 | L 0/1/8 1/8/1/8 1/4/1/8 3/8/1/8 1/2/1/8 5/8/1/8 3/4/1/8 7/8/1/8', '1'],
  ['5a5e4c8e', 1, 50, '옆 오선 덧줄·이음줄', 'L 0/1/8 1/8/1/8 1/4/1/8 3/8/1/4 5/8/1/4 7/8/1/4 9/8/1/8', '5/4'],
  ['5a5e4c8e', 1, 113, '옆 오선 빔이 2분음표에', 'R 0/1/2( 5/8/1/8 3/4/1/8 7/8/1/8 | L 0/1/8 1/8/1/8 1/4/1/8 3/8/1/8 1/2/1/2', '1'],
  ['5a5e4c8e', 1, 130, '비스듬한 셋잇단 괄호', 'R 0/1/6( 1/6/1/6 1/3/1/6 5/8/1/24 2/3/1/24 17/24/1/24 3/4/1/16 13/16/3/16 | L 0/1/6 1/6/1/6 1/3/1/6 1/2/1/8 5/8/1/24 2/3/1/24 17/24/1/24 3/4/1/16 13/16/3/16', '1'],
  ['5a5e4c8e', 8, 44, '화음 하나로 마디를 줄이지 않음', 'L 0/3/8', '5/4'],
  ['5a5e4c8e', 1, 16, '길게 휜 붙임줄', 'R 0/1/4 1/4/1/4 1/2/1/4 3/4/1/4 1/1/4 | L 0/1(', '5/4'],
  ['2bc31eef', 0, 16, '박자표 없는 12/8', 'L 1/4/1/8 3/8/3/8g', '3/2'],
  ['2bc31eef', 19, 200, '기둥을 한쪽으로 적은 두 성부', 'R 0/1/4 1/4/1/4 1/2/1/4 3/4/1/4', '1'],
  ['2bc31eef', 5, 199, '빽빽한 16분 화음', 'L 1/8/1/16 3/16/1/16 1/4/3/4~', '1'],
  ['2bc31eef', 5, 55, '높이가 다른 음의 이음줄', 'L 0/1/4 1/4/1/8 3/8/3/16 9/16/1/16 5/8/1/8 15/16/1/16 1/1/8 9/8/1/8 5/4/1/8 11/8/1/8', '3/2'],
  ['61c75dd1', 2, 153, 'Encore 붙임줄 옆 점', 'L 0/1/4 1/4/1/8', '3/2'],
  ['61c75dd1', 4, 109, '두 음 16분 빔', 'R 0/1/16 1/16/1/16 1/8/1/4', '3/2'],
  ['9203ad49', 14, 15, '바짝 붙은 두 셋잇단 괄호', 'R 3/4/1/2 | L 0/3/8> 3/8/1/4> 5/8/1/8 3/4/1/6 11/12/1/12 1/1/4', '5/4'],
  ['9203ad49', 14, 119, '아홉잇단 32분', 'L 0/1/8 1/8/1/8 1/4/1/8 3/8/1/8 1/2/1/8 5/8/1/8 3/4/1/36 7/9/1/36 29/36/1/36 5/6/1/36 31/36/1/36 8/9/1/36 11/12/1/36 17/18/1/36 35/36/1/36', '1'],
  ['20983efb', 11, 36, '붙임줄 채움이 빔으로', 'R 0/3/8 3/8/3/8 3/4/1/4', '1'],
  ['20983efb', 13, 193, '겹친 머리 셋', 'L 0/1/8 1/8/1/16 3/16/1/16 1/4/1/8 3/8/1/16 7/16/1/16 9/16/1/8 11/16/1/16 3/4/1/8 7/8/1/16 15/16/1/16', '1'],
  ['20983efb', 14, 201, '빔 짝 끝 음에 겹친 쉼표', 'R 0/1/16 1/16/1/16 1/8/1/16 3/16/1/16 1/4/1/16 5/16/1/16 3/8/1/16 7/16/1/16 1/2/1/16 9/16/1/16 5/8/1/16 11/16/1/16 3/4/1/16 13/16/1/16 7/8/1/16 15/16/1/16', '1'],
  ['52271c34', 11, 107, '기둥이 바뀌는 북 한 줄', 'L 0/3/8 3/8/3/8 3/4/1/8 7/8/1/8 1/1/8 9/8/3/8', '3/2'],
  ['d2105d28', 9, 152, '가운데 지나 찍힌 반 마디 음', 'L 3/4/3/4~', '3/2'],
  ['d2105d28', 10, 219, '도돌이 점 옆 점2분음표', 'R 0/3/4 3/4/3/4', '3/2'],
  ['d2105d28', 7, 145, '꾸밈음 기둥', 'R 0/1/4 1/4/1/8 3/8/1/4 5/8/1/8g 1/1/8g 5/4/1/8 11/8/1/8g | L 0/1/4 1/4/1/8 3/8/3/8 3/4/1/8g 7/8/1/4 9/8/3/8g', '3/2'],
  ['e8f58449', 10, 91, '2분 트레몰로 + 기울기 큰 셋잇단', 'L 0/1/2~ 1/2/1/6 2/3/1/6 5/6/1/6 1/1/6 7/6/1/6 4/3/1/6', '3/2'],
  ['e8f58449', 15, 30, '장구 한 줄', 'R 0/1/4 1/4/1/8 3/8/1/4 5/8/1/8 3/4/1/8 7/8/1/8 1/1/8', '9/8'],
  ['5b2e1f54', 9, 155, '두 마디 되풀이표', 'R 0/1/8 1/8/1/4 3/8/1/8 1/2/1/4', '3/4'],
  ['5b2e1f54', 2, 199, '16분음표 옆 점4분음표', 'R 0/1/8 1/8/1/8 1/4/1/16 5/16/1/8 7/16/1/16 1/2/1/8', '5/8'],
  ['40c156c7', 17, 7, '글꼴에 두 글자뿐인 심벌', 'L 0/3/4', '3/2'],
  ['9e478e41', 1, 3, '짧은 두 겹 빔', 'R 0/1/16 1/16/1/16 1/8/1/4', '3/4'],
  ['1aeefe07', 2, 118, '악센트 + 꼬리', 'R 0/1/4> 1/4/1/8> 3/8/1/8> | L 0/1/4 1/4/1/8 3/8/1/8', '3/4'],
  ['e8f58449', 0, 112, '8va 점선 아래', 'L 0/1/8>^ 1/8/1/8^ 1/4/1/8^ 3/8/1/8>^ 1/2/1/8^ 5/8/1/8^ 3/4/1/8>^ 7/8/1/8^ 1/1/8>^ 9/8/1/8^ 5/4/1/8>^ 11/8/1/8^', '3/2'],
];
for (const [p, l, n, why, want, len] of BARS) {
  const r = await line(p, l); if (!r) { skip++; continue; }
  const b = r.bars.find(x => x.number === n), got = b ? txt(b) : '없음';
  ok(got === want && String(b.barLen) === len, `${why} (${(SC.get(p).lines[l] || {}).label || SC.get(p).partName} ${n}마디)` + (got === want ? '' : `\n       읽음 ${got}\n       악보 ${want}`));
}
const count = async (p, l, f) => { const r = await line(p, l); return r ? r.bars.reduce((s, b) => s + b.events.filter(f).length, 0) : null; };
const atLeast = async (p, l, f, n, why) => { const c = await count(p, l, f); if (c == null) skip++; else ok(c >= n, `${why} ${c}개(${n}개 이상)`); };
await atLeast('d2105d28', 1, e => e.accent, 150, '얼씨구야 대금1 악센트'); await atLeast('9203ad49', 1, e => e.accent, 60, '프론티어 대금 악센트'); await atLeast('e8f58449', 4, e => e.roll, 20, '남도아리랑 해금 트레몰로(빗금 둘)');
await atLeast('52271c34', 0, e => e.ott, 60, '연변목가 소금 8va 음'); await atLeast('52271c34', 13, e => e.pv === 'L', 200, '연변목가 장고 아랫자리(궁)'); await atLeast('e8f58449', 15, e => e.pv === 'L', 50, '남도아리랑 장구 아랫자리(궁)');
{ const sc = await score('5a5e4c8e'); if (sc) ok(sc.title === '달빛항해' && !/소소/.test(sc.lines.map(l => l.label).join()), `글자표가 깨진 한글 글꼴: 제목 '${sc.title}'`); else skip++; }
for (const [p, w] of [['1a5f86c1', 'Contrabass'], ['899fdfe3', 'Cymbal'], ['39d7a39f', '25현 가야금'], ['b5941a50', '']]) { const sc = await score(p); if (sc) ok((sc.partName || '') === w, `파트 이름 '${w}'(읽음 '${sc.partName || ''}')`); else skip++; }
// 단을 넘는 붙임줄: 이 단 끝에서 나가는 붙임줄이 이 단 첫 음을 '이은 음'으로 만들지 않음 — 단 첫 음이 울리는지(앞 마디 끝까지 울리는 같은 음이 없는데 이은 음이면 틀림)
for (const p of ['20983efb', '2bc31eef', '9203ad49', '61c75dd1']) { const sc = await score(p); if (!sc) { skip++; continue; } let n = 0;
  for (let i = 0; i < sc.lines.length; i++) { const r = await line(p, i); r.bars.forEach((b, k) => { const q = r.bars[k - 1]; if (q && b.kind === 'normal' && q.kind === 'normal') for (const e of b.events) if (e.tie && +e.t.v === 0 && !q.events.some(o => o.t.v + (o.sus || o.dur).v > q.barLen.v - 0.01)) n++; }); }
  ok(n === 0, `${sc.title || p}: 앞이 쉼인데 이어진 음으로 읽힌 마디 첫 음 ${n}개`); }
console.log(bad ? `FAIL ${bad}` : '모두 통과', skip ? `(샘플 없어 건너뜀 ${skip})` : ''); process.exit(bad ? 1 : 0);
