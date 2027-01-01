import { looksOutlined, recognizeOutlines } from './outline-glyphs.js';
// Finale(Maestro 글꼴) 벡터 PDF 타악기 악보 리듬 해석기
// pdf.js 문서 객체를 받아 마디 목록과 이벤트를 만든다. 브라우저와 Node 양쪽에서 동작.

// ---------- 분수 ----------
function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { [a, b] = [b, a % b]; } return a || 1; }
export class Fr {
  constructor(n, d = 1) { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); this.n = n / g; this.d = d / g; }
  add(o) { return new Fr(this.n * o.d + o.n * this.d, this.d * o.d); }
  sub(o) { return new Fr(this.n * o.d - o.n * this.d, this.d * o.d); }
  mul(o) { return typeof o === 'number' ? new Fr(this.n * o, this.d) : new Fr(this.n * o.n, this.d * o.d); }
  div(k) { return new Fr(this.n, this.d * k); }
  eq(o) { return this.n * o.d === o.n * this.d; }
  lt(o) { return this.n * o.d < o.n * this.d; }
  gt(o) { return this.n * o.d > o.n * this.d; }
  get v() { return this.n / this.d; }
  toString() { return this.d === 1 ? `${this.n}` : `${this.n}/${this.d}`; }
}
const F = (n, d = 1) => new Fr(n, d);
const ZERO = F(0);
const frMax = (a, b) => (a.lt(b) ? b : a);
const frSum = arr => arr.reduce((s, x) => s.add(x), ZERO);

// ---------- Maestro 글꼴 코드 ----------
const HEAD_FILLED = 207, HEAD_WHOLE = 119, HEAD_HALF = 250;
const REST_Q = 206, REST_8 = 228, REST_16 = 197, REST_32 = 168, REST_HALF = 238, REST_WHOLE = 183;
const DOT = 46, FLAG_UP = 106, FLAG_DN = 74, FLAG16_UP = 114, FLAG16_DN = 82;
const ACCENT = 62, MEAS_REPEAT = 212, TWO_BAR_REPEAT = 199, COMMON_TIME = 99;
const FERMATA = 85, TRILL_EXT = 126, TREMOLO3 = 190;
const isDigit = c => c >= 48 && c <= 57;
// SMuFL·MScore 글꼴의 글자 자리(U+E000~) → Maestro 코드 (tools/gen_outline_templates.py의 MAP과 같은 대응, MuseScore 2.0.3 글꼴에서 뽑음)
const MSCORE_PUA = new Map([[48, 48], [49, 49], [50, 50], [51, 51], [52, 52], [53, 53], [54, 54], [55, 55], [56, 56], [57, 57], [102, 102], [109, 109], [112, 112], [114, 114], [115, 115], [122, 122], [57498, 99], [57499, 67], [57600, 183], [57601, 238], [57606, 183], [57607, 206], [57609, 228], [57610, 197], [57611, 168], [57612, 168], [57614, 35], [57619, 110], [57620, 98], [57626, 186], [57628, 220], [57639, 46], [57642, 119], [57643, 119], [57644, 250], [57645, 207], [57648, 207], [57652, 207], [57656, 207], [57657, 119], [57658, 250], [57659, 207], [57660, 207], [57688, 85], [57689, 85], [57719, 37], [57720, 222], [57744, 106], [57745, 114], [57746, 114], [57748, 74], [57751, 82], [57752, 82], [57754, 66], [57756, 63], [57758, 38], [57760, 214], [57815, 38], [57816, 38], [57819, 63], [58528, 62], [58529, 62], [58530, 46], [58531, 46]]);
const SMUFL_PUA = new Map([[57415, 37], [57416, 222], [57424, 38], [57426, 38], [57427, 38], [57436, 66], [57442, 63], [57444, 63], [57449, 214], [57450, 214], [57472, 48], [57473, 49], [57474, 50], [57475, 51], [57476, 52], [57477, 53], [57478, 54], [57479, 55], [57480, 56], [57481, 57], [57482, 99], [57483, 67], [57504, 119], [57506, 119], [57507, 250], [57508, 207], [57511, 119], [57512, 250], [57513, 207], [57523, 207], [57534, 207], [57563, 207], [57601, 207], [57831, 46], [57890, 190], [57920, 106], [57921, 74], [57922, 114], [57923, 82], [57924, 114], [57925, 82], [57952, 98], [57953, 110], [57954, 35], [57955, 220], [57956, 186], [58528, 62], [58529, 62], [58530, 46], [58531, 46], [58532, 45], [58533, 45], [58560, 85], [58561, 85], [58594, 183], [58595, 183], [58596, 238], [58597, 206], [58598, 228], [58599, 197], [58600, 168], [58601, 168], [58624, 212], [58625, 199], [58656, 112], [58657, 109], [58658, 102], [58659, 114], [58660, 115], [58661, 122]]);
// Adobe Symbol 글꼴의 글자 자리 (유니코드 → 코드)
const SYMBOL_UNI = new Map([...'ΑΒΧΔΕΦΓΗΙϑΚΛΜΝΟΠΘΡΣΤΥςΩΞΨΖ'].map((ch, i) => [ch.codePointAt(0), 0x41 + i])
  .concat([...'αβχδεφγηιϕκλμνοπθρστυϖωξψζ'].map((ch, i) => [ch.codePointAt(0), 0x61 + i]))
  .concat([[0x2212, 0x2D], [0xB5, 0x6D], [0x2022, 0xB7], [0x2260, 0xB9], [0x2261, 0xBA], [0x2217, 0x2A], [0x2245, 0x40], [0x22A5, 0x5E], [0x223C, 0x7E], [0x2032, 0xA2], [0x2264, 0xA3], [0x221E, 0xA5], [0x2265, 0xB3], [0x221D, 0xB5], [0x2202, 0xB6]]));


// 셈여림 (Maestro 글꼴, MacRoman 코드). mf=F, mp=P 는 달빛항해에서 확인, 나머지는 Maestro 배치표 기준 추정
const DYN_COMPOSITE = { 83: 'sf', 70: 'mf', 80: 'mp', 185: 'pp', 184: 'ppp', 196: 'ff', 236: 'fff', 167: 'sfz' };
const DYN_LETTER = { 112: 'p', 102: 'f', 115: 's', 122: 'z', 114: 'r', 109: 'm' };
export const DYN_LEVEL = { ppp: 0.22, pp: 0.32, p: 0.45, mp: 0.6, mf: 0.75, f: 0.9, ff: 1.0, fff: 1.0 };
const DYN_ACCENT = new Set(['sf', 'sfz', 'fz', 'rfz', 'sffz', 'fp', 'sfp', 'fzp']);
const DYN_AFTER = { fp: 'p', sfp: 'p', fzp: 'p' };
const SEGNO = 37;                       // %
const CODA_CODES = new Set([175, 191, 222]); // Ø, ø, 222(축연무에서 확인)

function addLabel(m, s) { (m.labels || (m.labels = [])).push(s); }

// 악보 글꼴이 아닌 글자를 같은 줄끼리 묶는다
function textRuns(glyphs) {
  const gs = glyphs.filter(g => !isMusicFont(g.font)).sort((a, b) => a.oy - b.oy || a.ox - b.ox);
  const rows = [];
  for (const g of gs) {
    const r = rows.find(r => Math.abs(r.y - g.oy) < 2);
    if (r) r.g.push(g); else rows.push({ y: g.oy, g: [g] });
  }
  const runs = [];
  for (const row of rows) {
    row.g.sort((a, b) => a.ox - b.ox);
    let cur = null;
    for (const g of row.g) {
      const ch = String.fromCodePoint(g.code);
      const prev = cur && cur.g[cur.g.length - 1];
      const dash = ch === '-' && prev && String.fromCodePoint(prev.code) === '-';
      if (cur && g.x0 - prev.x1 < (dash ? 14 : 7)) cur.g.push(g);
      else { cur = { g: [g] }; runs.push(cur); }
    }
  }
  return runs.map(r => ({ text: r.g.map(g => String.fromCodePoint(g.code)).join(''), x0: r.g[0].x0, x1: r.g[r.g.length - 1].x1,
    y: r.g[0].oy, size: r.g[0].size, used: false, xs: r.g.map(g => g.x0) }));   // xs: 글자마다 왼쪽 자리(299번 — 덩어리 뒷글자만 쓸 때)
}

// 획(stroke)으로 그린 선분
function strokeSegs(drawings) {
  const out = [];
  for (const d of drawings) {
    if (d.type !== 's') continue;
    for (const it of d.items) {
      if (it.op !== 'l') continue;
      let [p, q] = [it.p, it.q];
      if (q[0] < p[0]) [p, q] = [q, p];
      out.push({ x0: p[0], y0: p[1], x1: q[0], y1: q[1], used: false });
    }
  }
  return out;
}

// ---------- 1. pdf.js 연산자 해석 ----------
// 악보 글꼴(Maestro 등)은 PDF마다 PUA(U+F0xx) 또는 일반 유니코드로 담긴다. 둘 다 Mac 문자표 번호로 맞춘다.
const MAC_HI = 'ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü†°¢£§•¶ß®©™´¨≠ÆØ∞±≤≥¥µ∂∑∏π∫ªºΩæø¿¡¬√ƒ≈∆«»…\u00a0ÀÃÕŒœ–—“”‘’÷◊ÿŸ⁄€‹›ﬁﬂ‡·‚„‰ÂÊÁËÈÍÎÏÌÓÔ\uf8ffÒÚÛÙıˆ˜¯˘˙˚¸˝˛ˇ';
const UNI_TO_MAC = new Map([...MAC_HI].map((c, i) => [c.codePointAt(0), 128 + i]));
const MUSIC_FONT = /Maestro|Opus|Petrucci|Jazz|Engraver Font|Broadway|Sonata|Bravura|MusicFont|MuseScore-|Anastasia/i;
// 글꼴 이름마다 한 번만 정규식(253번 — 글자마다 돌아 불러오기 때 휴대폰에서 0.3초쯤 걸렸음)
const MUSIC_FONT_C = new Map();
const isMusicFont = f => { let v = MUSIC_FONT_C.get(f); if (v === undefined) { v = MUSIC_FONT.test(f); if (MUSIC_FONT_C.size > 5000) MUSIC_FONT_C.clear(); MUSIC_FONT_C.set(f, v); } return v; };
function glyphCode(font, g) {
  const cp = g.unicode ? g.unicode.codePointAt(0) : (g.originalCharCode || 0);
  if (cp === 0xF0A5 && /OpusSpecial/i.test(font)) return 0xF000 + 199;   // 454번: Sibelius 두 마디 되풀이표(Maestro 199번 자리) — 못 읽어 네 마디씩 쉼으로 나오던 것(미락흘 모듬북 155~162·168~171마디)
  if (cp >= 0xF000 && cp < 0xF100) return cp;               // 아래에서 0xF000을 뺀다
  if (MUSIC_FONT.test(font) && UNI_TO_MAC.has(cp)) {
    const mac = UNI_TO_MAC.get(cp);
    if (/OpusSpecial/i.test(font) && mac === 170) return 0xF000 + 46;   // Sibelius 점
    if (/OpusSpecial/i.test(font) && mac === 165) return 0xF000 + 199;
    return 0xF000 + mac;
  }
  if (/MaestroPercussion/i.test(font) && (cp === 120 || cp === 121)) return 0xF000 + 207;   // X 머리 → 보통 머리로
  if (MUSIC_FONT.test(font) && cp < 128) return 0xF000 + cp;
  return cp;
}
function mmul(m1, m2) { // m1 * m2 (m2 먼저 적용 후 m1)  — pdf.js Util.transform 과 동일
  return [m1[0] * m2[0] + m1[2] * m2[1], m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3], m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4], m1[1] * m2[4] + m1[3] * m2[5] + m1[5]];
}
function toHex(a) {
  const c = typeof a[0] === 'string' ? null : (a[0] && a[0].length >= 3 ? a[0] : a);
  if (!c) return a[0];
  return '#' + [0, 1, 2].map(i => Math.round(c[i]).toString(16).padStart(2, '0')).join('');
}
const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

// Encore(Anastasia 글꼴): 오선·마디선·기둥까지 글자로 찍는다 → 선으로 바꾸고, 기호 코드는 Maestro에 맞춘다
function convertEncore(glyphs, drawings) {
  if (!glyphs.some(g => /Anastasia/i.test(g.font))) return;
  const line = (x0, y0, x1, y1, w) => drawings.push({ type: 's', items: [{ op: 'l', p: [x0, y0], q: [x1, y1] }],
    rect: { x0: Math.min(x0, x1), y0: Math.min(y0, y1), x1: Math.max(x0, x1), y1: Math.max(y0, y1), width: Math.abs(x1 - x0), height: Math.abs(y1 - y0) }, width: w, seq: drawings.length });
  const stems = [];
  const out = [];
  // 278번: 글꼴 판정·X 머리 짝 후보를 한 번만(예전에는 X 머리마다 모든 글자를 정규식으로 훑음 — 결과는 같음)
  const isAn = new Map(), anas = f => { let v = isAn.get(f); if (v === undefined) isAn.set(f, v = /Anastasia/i.test(f)); return v; };
  let mates = null;
  for (const g of glyphs) {
    if (!anas(g.font)) { out.push(g); continue; }
    const s = g.size / 1000, X = fx => g.ox + fx * s, Y = fy => g.oy - fy * s;
    switch (g.code) {
      case 61: for (let k = 0; k <= 4; k++) line(X(0), Y(k * 250), X(1011), Y(k * 250), 18 * s); break;      // 오선 한 토막
      case 108: line(X(12), Y(1000), X(12), Y(0), 25 * s); break;                                           // 마디선
      case 210: line(X(75), Y(1000), X(75), Y(0), 150 * s); line(X(240), Y(1000), X(240), Y(0), 37 * s); break; // 굵은+가는 겹세로줄
      case 211: line(X(216), Y(1000), X(216), Y(0), 37 * s); line(X(380), Y(1000), X(380), Y(0), 150 * s); break;
      case 199: stems.push([X(291), Y(259), Y(0)]); break;                                                  // 위로 뻗는 기둥 한 토막
      case 200: stems.push([X(9), Y(0), Y(-259)]); break;                                                   // 아래로 뻗는 기둥 한 토막
      case 95: (drawings.ledgers || (drawings.ledgers = [])).push({ x0: g.x0, x1: Math.max(g.x1, g.x0 + g.size * 0.4), y: g.oy, g: true }); break;   // 덧줄: 오선 사이 음표가 어느 오선 것인지 가릴 때만 씀
      case 76: case 194: case 105: case 96: break;                                                          // 단 괄호 끝, 조표 등은 버림
      case 123: {                                                                                           // 도돌이 점 두 개
        for (const fy of [370, 633]) out.push({ ...g, code: 46, uni: '.', ox: X(0), oy: Y(fy), x0: X(0), x1: X(126), y0: Y(fy + 63), y1: Y(fy - 63) });
        break;
      }
      case 163: out.push({ ...g, font: 'EncoreTuplet,BoldItalic', code: 51, uni: '3' }); break;              // 잇단음표 3
      case 192: {                                                                                           // X 머리: 같은 자리 머리가 2분·온음표면 그 길이
        if (!mates) mates = glyphs.filter(h => anas(h.font) && (h.code === 250 || h.code === 119));
        const mate = mates.find(h => Math.abs(h.ox - g.ox) < 1.5 && Math.abs(h.oy - g.oy) < g.size * 1.2);
        out.push({ ...g, code: mate ? mate.code : 207, xh: true }); break;
      }
      case 107: out.push({ ...g, code: 114 }); break;                                                       // 454번: 위 기둥의 16분 꼬리(방황 가야금 — 4분음표로 읽혀 마디가 넘쳤음)
      case 246: out.push({ ...g, code: 207 }); break;                                                       // 다른 성부 머리 → 보통 머리
      case 231: out.push({ ...g, code: 190 }); break;                                                       // 트레몰로(사선 2개)
      case 83: out.push({ ...g, code: 115 }, { ...g, code: 102, ox: X(400), x0: X(400) }); break;           // sf
      default: out.push(g);
    }
  }
  // 토막 난 기둥을 한 줄로 잇는다
  stems.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged = [];
  // merged는 x가 커지는 차례(stems를 x로 정렬, x는 바뀌지 않음) → x 범위의 처음부터만 찾음(278번 — 예전 find와 같은 첫 짝)
  const lowX = (arr, x) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m][0] <= x) lo = m + 1; else hi = m; } return lo; };
  for (const st of stems) {
    let m = null;
    for (let k = lowX(merged, st[0] - 0.3); k < merged.length && merged[k][0] < st[0] + 0.3; k++) { const o = merged[k]; if (Math.abs(o[0] - st[0]) < 0.3 && st[1] <= o[2] + 0.6 && st[2] >= o[1] - 0.6) { m = o; break; } }
    if (m) { m[1] = Math.min(m[1], st[1]); m[2] = Math.max(m[2], st[2]); } else merged.push([...st]);
  }
  for (const [x, y0, y1] of merged) { line(x, y0, x, y1, 0.5); drawings[drawings.length - 1].stem = true; }
  // 한 기둥에 붙은 음이 겹쳐 옆으로 밀려난 머리(기둥 없음)는 리듬에 필요 없으니 뺀다
  // 같은 자리에 똑같이 두 번 찍힌 머리는 하나만
  // (278번: 앞 글자 중 0.3 안의 같은 글자를 칸(0.3) 표로 찾음 — 예전 out.some(j < i …)과 같음. 지우기는 뒤에서부터라 앞 글자는 그대로)
  {
    const cell = new Map(), dupAt = new Set(), q = v => Math.floor(v / 0.3);
    out.forEach((g, i) => {
      if (![207, 250, 119].includes(g.code)) return;
      const qx = q(g.ox), qy = q(g.oy), base = g.font + '|' + g.code + '|';
      if (anas(g.font)) {
        let hit = false;
        for (let dx = -1; dx <= 1 && !hit; dx++) for (let dy = -1; dy <= 1 && !hit; dy++) { const a = cell.get(base + (qx + dx) + '|' + (qy + dy)); if (a) hit = a.some(h => Math.abs(h.ox - g.ox) < 0.3 && Math.abs(h.oy - g.oy) < 0.3); }
        if (hit) dupAt.add(i);
      }
      const k = base + qx + '|' + qy; let a = cell.get(k); if (!a) cell.set(k, a = []); a.push(g);
    });
    for (let i = out.length - 1; i >= 0; i--) if (dupAt.has(i)) out.splice(i, 1);
  }
  const isHead = g => anas(g.font) && (g.code === 207 || g.code === 250);
  const stemmed = g => { for (let k = lowX(merged, g.ox - 1.2); k < merged.length && merged[k][0] < g.ox + g.size * 0.3 + 1.2; k++) { const [x, y0, y1] = merged[k]; if (x > g.ox - 1.2 && y0 - 3 <= g.oy && g.oy <= y1 + 3) return true; } return false; };
  const heads = out.filter(isHead), withStem = new Set(heads.filter(stemmed));
  // (빈 머리와 채운 머리는 같은 기둥의 밀려난 머리가 아님 — 소나기 신디 𝅗𝅥.의 덧줄 아랫음이 아래 오선 16분음표 머리와 겹쳐 지워지던 것, 196번)
  const drop = new Set(heads.filter(h => !withStem.has(h) && heads.some(m => withStem.has(m) && m.code === h.code && Math.abs(m.oy - h.oy) <= h.size * 0.3 && Math.abs(m.ox - h.ox) > 0.5 && Math.abs(m.ox - h.ox) < h.size * 0.45)));
  if (drop.size) for (let i = out.length - 1; i >= 0; i--) if (drop.has(out[i])) out.splice(i, 1);
  // 글자 상자를 실제 모양에 맞춘다 (기둥 끝·꼬리 위치 비교에 씀)
  for (const g of out) {
    if (!anas(g.font)) continue;
    const b = ANAS_BBOX[g.code] || (g.code >= 48 && g.code <= 57 ? [0, -241, 378, 241] : null);
    if (!b || g.code === 46 && g.y1 - g.y0 < g.size * 0.2) continue;
    const s = g.size / 1000;
    g.x0 = g.ox + b[0] * s; g.x1 = g.ox + b[2] * s; g.y0 = g.oy - b[3] * s; g.y1 = g.oy - b[1] * s;
  }
  glyphs.length = 0; glyphs.push(...out);
}
const ANAS_BBOX = {"46":[0,-46,94,48],"47":[0,0,174,500],"52":[0,-241,378,241],"62":[0,4,417,257],"70":[0,-172,834,413],"74":[0,-874,264,-124],"80":[0,-172,800,266],"85":[0,0,658,352],"102":[0,-172,515,413],"106":[282,124,546,874],"114":[282,124,546,874],"112":[0,-172,445,266],"119":[0,-126,412,126],"183":[0,125,313,250],"185":[0,-172,821,266],"190":[0,0,300,479],"196":[0,-172,801,413],"197":[0,-384,331,322],"206":[0,-355,252,400],"207":[0,-128,300,128],"212":[0,0,610,509],"228":[0,-384,262,78],"236":[0,-172,1087,413],"238":[0,0,313,125],"250":[0,-134,300,134]};

// 322번: ScoreWorks가 만든 '고른 악기 PDF'(312번)는 원본 쪽 전체를 넣고 띠만 보이게 잘라(clip) 둠 → 가려진 다른 악기까지 읽어 엉뚱한 악보가 되었음.
// 그런 PDF(만든 프로그램 ScoreWorks)에서만 네모 clip을 따라 글자·선을 거름(다른 PDF는 예전 그대로)
const clipRects = path => { if (!path || !path.length) return null; const out = [];
  for (const it of path) { if (it.op !== 're') return null; const xs = it.pts.map(p => p[0]), ys = it.pts.map(p => p[1]); out.push([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]); }
  return out; };
const clipAnd = (a, b) => { if (!a) return b; const out = []; for (const r of a) for (const q of b) { const x0 = Math.max(r[0], q[0]), y0 = Math.max(r[1], q[1]), x1 = Math.min(r[2], q[2]), y1 = Math.min(r[3], q[3]); if (x1 > x0 && y1 > y0) out.push([x0, y0, x1, y1]); } return out; };
const CLIP_MID = new Set([207, 250, 119, 192, 246, 46, 62, 45]);
const clipIn = (C, x, y, e = 0.5) => C.some(r => x >= r[0] - e && x <= r[2] + e && y >= r[1] - e && y <= r[3] + e);
function clipSeg(C, p, q) {   // 선분을 clip 칸 하나 안으로 자름(Liang–Barsky). 어느 칸에도 걸치지 않으면 null. 455번: 칸이 여럿이면 가장 길게 남는 칸으로(오선 줄·기둥이 토막 나지 않게)
  let best = null, bl = -1;
  for (const r of C) {
    let t0 = 0, t1 = 1; const dx = q[0] - p[0], dy = q[1] - p[1]; let ok = true;
    for (const [pp, qq] of [[-dx, p[0] - r[0]], [dx, r[2] - p[0]], [-dy, p[1] - r[1]], [dy, r[3] - p[1]]]) {
      if (Math.abs(pp) < 1e-9) { if (qq < -0.5) { ok = false; break; } continue; }
      const t = qq / pp; if (pp < 0) { if (t > t1) { ok = false; break; } if (t > t0) t0 = t; } else { if (t < t0) { ok = false; break; } if (t < t1) t1 = t; }
    }
    if (ok && t1 >= t0 && t1 - t0 > bl) { bl = t1 - t0; best = [[p[0] + dx * t0, p[1] + dy * t0], [p[0] + dx * t1, p[1] + dy * t1], (t0 > 1e-6 ? (dy >= 0 ? 1 : 2) : 0) | (t1 < 1 - 1e-6 ? (dy >= 0 ? 2 : 1) : 0)]; if (!best[2]) break; }
  }
  return best;
}
function clipPath(C, path) {
  const out = [];
  for (const it of path) {
    if (it.op === 'l') { const s = clipSeg(C, it.p, it.q); if (s) out.push(s[2] ? { op: 'l', p: s[0], q: s[1], cut: s[2] } : { op: 'l', p: s[0], q: s[1] }); }   // cut: 띠 끝에서 잘린 선(총보의 긴 마디선) — 455번: 1 위 끝, 2 아래 끝, 3 둘 다
    else if (it.op === 're') { const xs = it.pts.map(p => p[0]), ys = it.pts.map(p => p[1]), b = clipAnd(C, [[Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]])[0]; if (b) out.push({ op: 're', pts: [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]] }); }
    else if (it.pts && it.pts.some(p => p && clipIn(C, p[0], p[1]))) out.push(it);
  }
  return out;
}
export async function extractPages(doc, OPS, onPage) {
  const pages = [], hiddenMusic = new Set();
  let swClip = false; try { const md = await doc.getMetadata(); swClip = /ScoreWorks/.test((md && md.info && md.info.Creator) || ''); } catch (e) {}
  // 다음 쪽 두 개를 미리 요청해 둔다: 브라우저에서는 PDF 해석(작업 스레드)과 이 쪽 처리(화면 스레드)가 겹쳐 돈다
  const fetchOL = pn => doc.getPage(pn).then(p => p.getOperatorList().then(ol => ({ page: p, ol })));
  const ahead = new Map();
  const want = pn => { if (pn <= doc.numPages && !ahead.has(pn)) { const pr = fetchOL(pn); pr.catch(() => {}); ahead.set(pn, pr); } };
  for (let pn = 1; pn <= doc.numPages; pn++) {
    if (onPage) onPage(pn, doc.numPages);
    want(pn); want(pn + 1); want(pn + 2);
    const { page, ol } = await ahead.get(pn); ahead.delete(pn);
    // 쪽 회전(/Rotate)까지 반영해 위에서 아래로 내려가는 화면 좌표로 바꾼다
    const vp = page.getViewport({ scale: 1 });
    const H = vp.height, VT = vp.transform;
    const flip = (x, y) => [VT[0] * x + VT[2] * y + VT[4], VT[1] * x + VT[3] * y + VT[5]];
    const glyphs = [], drawings = [], whites = [];
    let st = { ctm: [1, 0, 0, 1, 0, 0], font: '', size: 0, cs: 0, ws: 0, hs: 1, rise: 0, lw: 1, sc: '#000000', fc: '#000000', clip: null };
    const stack = [];
    let tm = [1, 0, 0, 1, 0, 0], lm = [1, 0, 0, 1, 0, 0], leading = 0;
    let path = null, pcur = null, pstart = null;
    const fontName = id => { try { const f = page.commonObjs.get(id); return f.name || f.loadedName || id; } catch (e) { return id; } };
    for (let i = 0; i < ol.fnArray.length; i++) {
      const fn = ol.fnArray[i], a = ol.argsArray[i];
      switch (fn) {
        case OPS.save: stack.push({ ...st, ctm: st.ctm.slice() }); break;
        case OPS.restore: if (stack.length) st = stack.pop(); break;
        case OPS.transform: st.ctm = mmul(st.ctm, a); break;
        // 455번: 폼(그림 틀) 안의 제 좌표(/Matrix) — 돌려 놓은 쪽·자른 쪽(CropBox)에서 만든 고른 악기 PDF는 원본 쪽이 이 좌표로 들어 있어, 쓰지 않으면 다시 열 때 모두 엉뚱한 자리로 읽힘
        case OPS.paintFormXObjectBegin: stack.push({ ...st, ctm: st.ctm.slice() }); if (a && a[0]) st.ctm = mmul(st.ctm, a[0]); break;
        case OPS.paintFormXObjectEnd: if (stack.length) st = stack.pop(); break;
        case OPS.setLineWidth: st.lw = a[0]; break;
        case OPS.clip: case OPS.eoClip: if (swClip) { const c = clipRects(path); if (c) st.clip = clipAnd(st.clip, c); } break;
        case OPS.setStrokeRGBColor: st.sc = toHex(a); break;
        case OPS.setFillRGBColor: st.fc = toHex(a); break;
        case OPS.setStrokeGray: st.sc = a[0] >= 0.95 ? '#ffffff' : '#000000'; break;
        case OPS.setFillGray: st.fc = a[0] >= 0.95 ? '#ffffff' : '#000000'; break;
        case OPS.beginText: tm = [1, 0, 0, 1, 0, 0]; lm = [1, 0, 0, 1, 0, 0]; break;
        case OPS.setFont: st.font = fontName(a[0]); st.size = a[1]; break;
        case OPS.setTextMatrix: tm = a.slice(); lm = a.slice(); break;
        case OPS.moveText: lm = mmul(lm, [1, 0, 0, 1, a[0], a[1]]); tm = lm.slice(); break;
        case OPS.setLeadingMoveText: leading = -a[1]; lm = mmul(lm, [1, 0, 0, 1, a[0], a[1]]); tm = lm.slice(); break;
        case OPS.nextLine: lm = mmul(lm, [1, 0, 0, 1, 0, -leading]); tm = lm.slice(); break;
        case OPS.setLeading: leading = a[0]; break;
        case OPS.setCharSpacing: st.cs = a[0]; break;
        case OPS.setWordSpacing: st.ws = a[0]; break;
        case OPS.setHScale: st.hs = a[0] / 100; break;
        case OPS.setTextRise: st.rise = a[0]; break;
        case OPS.showText:
        case OPS.showSpacedText: {
          for (const g of a[0]) {
            if (typeof g === 'number') { tm = mmul(tm, [1, 0, 0, 1, -g * st.size / 1000 * st.hs, 0]); continue; }
            if (!g) continue;
            const m = mmul(st.ctm, tm);
            const [px, py] = apply(m, 0, st.rise);
            const [x, y] = flip(px, py);
            const vs = Math.hypot(m[2], m[3]) * st.size;
            const adv = (g.width || 0) * st.size / 1000;
            const cp = glyphCode(st.font, g);
            const advPage = adv * st.hs * Math.hypot(m[0], m[1]);
            // 455번: Encore가 글자로 찍은 오선 토막(=)·마디선(l)은 기준점이 맨 아랫줄이라, 띠 끝에 아랫줄만 조금 걸친 이웃 오선을 통째로 읽었음(소나기) → 오선 가운데가 보일 때만
            if (swClip && st.clip) {
              const ec = cp >= 0xF000 && cp < 0xF100 ? cp - 0xF000 : /Anastasia/i.test(st.font) ? cp : 0, my = ec === 61 || ec === 108 || ec === 210 || ec === 211 ? 0.5 : ec === 199 ? 0.13 : ec === 200 ? -0.13 : 0;   // 199·200: 기둥 토막
              if (my && !clipIn(st.clip, x + (my === 0.5 ? advPage / 2 : (ec === 199 ? 0.291 : 0.009) * vs), y - vs * my)) { tm = mmul(tm, [1, 0, 0, 1, (adv + st.cs + (g.isSpace ? st.ws : 0)) * st.hs, 0]); continue; }
            }
            if (st.clip && ((cp >= 0xF000 && cp < 0xF100 ? CLIP_MID.has(cp - 0xF000) : CLIP_MID.has(cp) && isMusicFont(st.font)) || g.unicode === '\u0153' || g.unicode === '\u02d9' ? !clipIn(st.clip, x + advPage / 2, y, 0.1) : !clipIn(st.clip, x + advPage / 2, y) && !clipIn(st.clip, x, y - vs * 0.3) && !clipIn(st.clip, x + advPage / 2, y - vs * 0.6))) { tm = mmul(tm, [1, 0, 0, 1, (adv + st.cs + (g.isSpace ? st.ws : 0)) * st.hs, 0]); continue; }   // 322번: 가려진 글자 — 341번: 띠 끝에 걸친 글자(오선 아래 잇단음표 '3')는 한 점만 보고 빠졌음 → 가운데·위·글자 바닥 중 하나라도 보이면 읽음. 455번: 음표 머리·악센트·점은 기준점이 가운데라 그 점만(바로 아래 가려진 머리까지 읽어 달빛항해 1마디에 없는 음이 생겼음)
            glyphs.push({
              code: cp >= 0xF000 && cp < 0xF100 ? cp - 0xF000 : cp, uni: g.unicode || '', font: st.font, raw: g.unicode ? g.unicode.codePointAt(0) : 0,
              size: vs, ox: x, oy: y, x0: x, x1: x + advPage, y0: y - 0.8 * vs, y1: y + 0.2 * vs,
            });
            if (cp >= 0xAC00 && cp <= 0xD7A3 && g.originalCharCode != null) glyphs[glyphs.length - 1].cc = g.originalCharCode;
            if (/MaestroPercussion/i.test(st.font) && [120, 121].includes(g.unicode ? g.unicode.codePointAt(0) : (g.originalCharCode || 0))) glyphs[glyphs.length - 1].xh = true;   // X 머리 표시 (꽹과리 막음 등)
            let tx = adv + st.cs + (g.isSpace ? st.ws : 0);
            tm = mmul(tm, [1, 0, 0, 1, tx * st.hs, 0]);
          }
          break;
        }
        case OPS.constructPath: {
          const [ops, coords] = a;
          if (!path) { path = []; pcur = null; pstart = null; }
          let k = 0, cur = pcur, start = pstart;
          const P = (x, y) => flip(...apply(st.ctm, x, y));
          for (const op of ops) {
            if (op === OPS.moveTo) { cur = P(coords[k], coords[k + 1]); start = cur; k += 2; }
            else if (op === OPS.lineTo) { const q = P(coords[k], coords[k + 1]); if (cur) path.push({ op: 'l', p: cur, q }); else start = q; cur = q; k += 2; }
            else if (op === OPS.curveTo) { const a1 = P(coords[k], coords[k + 1]); const pts = [cur || a1, a1, P(coords[k + 2], coords[k + 3]), P(coords[k + 4], coords[k + 5])]; path.push({ op: 'c', pts }); cur = pts[3]; k += 6; }
            else if (op === OPS.curveTo2 || op === OPS.curveTo3) { const a1 = P(coords[k], coords[k + 1]); const pts = [cur || a1, a1, P(coords[k + 2], coords[k + 3])]; path.push({ op: 'c', pts }); cur = pts[2]; k += 4; }
            else if (op === OPS.rectangle) {
              const [x, y, w, h] = coords.slice(k, k + 4); k += 4;
              const c = [P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h)];
              path.push({ op: 're', pts: c });
            } else if (op === OPS.closePath) {
              if (cur && start && (Math.abs(cur[0] - start[0]) > 0.01 || Math.abs(cur[1] - start[1]) > 0.01)) path.push({ op: 'l', p: cur, q: start });
              cur = start;
            }
          }
          pcur = cur; pstart = start;
          break;
        }
        case OPS.stroke: case OPS.closeStroke: case OPS.fill: case OPS.eoFill:
        case OPS.fillStroke: case OPS.eoFillStroke: case OPS.closeFillStroke: case OPS.closeEOFillStroke: case OPS.endPath: {
          const isWhite = c => /^#(f[0-9a-f]){3}$/i.test(c || '');
          const paintWhite = (fn === OPS.stroke || fn === OPS.closeStroke) ? isWhite(st.sc) : isWhite(st.fc);
          if (st.clip && path && path.length && fn !== OPS.endPath) path = clipPath(st.clip, path);   // 322번: 가려진 선은 빼고, 걸친 선은 보이는 만큼
          if (path && path.length && fn !== OPS.endPath && paintWhite && fn !== OPS.stroke) {
            const pts = path.flatMap(it => it.op === 'l' ? [it.p, it.q] : it.pts).filter(Boolean);
            const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
            whites.push({ x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), seq: drawings.length });
          }
          if (path && path.length && fn !== OPS.endPath && !paintWhite) {
            const type = (fn === OPS.stroke || fn === OPS.closeStroke) ? 's' : (fn === OPS.fill || fn === OPS.eoFill) ? 'f' : 'fs';
            const pts = path.flatMap(it => it.op === 'l' ? [it.p, it.q] : it.pts);
            const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
            const sc = Math.sqrt(Math.abs(st.ctm[0] * st.ctm[3] - st.ctm[1] * st.ctm[2]));
            drawings.push({
              type, items: path,
              rect: { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) },
              width: st.lw * sc, seq: drawings.length,
            });
          }
          path = null;
          break;
        }
        default: break;
      }
    }
    for (const d of drawings) { d.rect.width = d.rect.x1 - d.rect.x0; d.rect.height = d.rect.y1 - d.rect.y0; }
    // 이름이 감춰진 악보 글꼴(예: TTE18A08A0t00)은 글자 구성으로 알아낸다: 음표 머리 œ, 쉼표 Œ ‰, 타악기 음자리표 ÷ 등
    const MUSIC_MARK = new Set([0x153, 0x152, 0x2030, 0xF7, 0x2211, 0x2d9]);
    const cnt = {};
    // 윈도 기호 글꼴 자리(U+F020~F0FF, 예: Microsoft Print to PDF로 만든 Finale 악보의 'CIDFont+F1')도 같은 방법으로
    const PUA_MARK = new Set([207, 206, 183, 228, 250, 214]);
    for (const g of glyphs) if (!isMusicFont(g.font) && (MUSIC_MARK.has(g.raw) || (g.raw >= 0xF020 && g.raw <= 0xF0FF && PUA_MARK.has(g.raw - 0xF000)))) cnt[g.font] = (cnt[g.font] || 0) + 1;
    // 454번: 한 쪽에 몇 자밖에 없는 글꼴(Fly to the sky 9·10쪽 Cym.: 2분음표·4분음표 두 개뿐)은 '5개 이상'에 못 미쳐 음이 통째로 빠졌다
    //  → 다른 쪽에서 이미 악보 글꼴로 알아본 글꼴이거나, 글자가 모두 음표·쉼표 자리이고 그 쪽에 알아본 악보 글꼴이 또 있으면 같이 읽음
    const anyBig = Object.values(cnt).some(c => c >= 5);
    const allMark = f => glyphs.every(g => g.font !== f || g.raw === 32 || MUSIC_MARK.has(g.raw));
    for (const [f, c] of Object.entries(cnt)) if (c >= 5 || hiddenMusic.has(f) || (anyBig && allMark(f))) {
      hiddenMusic.add(f);
      for (const g of glyphs) if (g.font === f) {
        const mac = UNI_TO_MAC.get(g.raw);
        g.code = g.raw >= 0xF020 && g.raw <= 0xF0FF ? g.raw - 0xF000 : mac != null ? mac : (g.raw < 128 ? g.raw : g.code);
        g.font = f + ' (MusicFont)';
      }
      // 308번: 이름을 감춘 Maestro(Ghostscript 'TT2F7t00' 등 — 홀로아리랑 Drum Set)의 'x'(120)·'X'(88, 동그라미 X = 2분음표 머리)는 MaestroPercussion처럼 X 음표 머리 — 하이햇이 통째로 빠져 '쉼표 일부 숨김'이 났음
      // 454번: 'y'(121, 기둥이 붙는 자리만 다른 X 머리 — Fly to the sky 드럼 5·7·12~14쪽)도, 동그라미 X는 circ 표시(기둥이 없으면 온음표)
      for (const g of glyphs) if (g.font === f + ' (MusicFont)' && [120, 121, 88, 89].includes(g.raw)) { const o = g.raw < 100; g.code = o ? 250 : 207; g.xh = true; if (o) g.circ = true; }
    }
    // 이름이 감춰진 Encore 글꼴(Anastasia를 Microsoft Print to PDF로 'CIDFont+F1'처럼 넣은 것: 소나기 2026-11 판):
    // 오선 토막(=)·기둥 토막(199·200)·마디선(l)을 글자로 찍는 것으로 알아본다 → 아래 convertEncore가 선으로 바꾼다
    {
      const enc = {};
      for (const g of glyphs) if (!/Anastasia/i.test(g.font) && (!isMusicFont(g.font) || /\(MusicFont\)/.test(g.font))) {
        const c = g.raw >= 0xF020 && g.raw <= 0xF0FF ? g.raw - 0xF000 : g.raw;
        const e = enc[g.font] || (enc[g.font] = { 61: 0, 108: 0, 199: 0, 200: 0 });
        if (c in e) e[c]++;
      }
      for (const [f, e] of Object.entries(enc)) if ((e[61] >= 10 && e[199] + e[200] >= 10 && e[108] >= 2) || (e[61] >= 40 && e[108] >= 8))   // 쉼표뿐인 쪽(기둥 없음: 소나기 총보 36쪽)
        for (const g of glyphs) if (g.font === f) {
          g.code = g.raw >= 0xF020 && g.raw <= 0xF0FF ? g.raw - 0xF000 : g.code;
          g.font = f.replace(/ \(MusicFont\)$/, '') + ' Anastasia (MusicFont)';
        }
    }
    // MuseScore 2.1+(MScore 글꼴)·SMuFL 글꼴(Bravura, Leland, Emmentaler 등: MuseScore 3·4, Dorico)로 찍은 기호를 Maestro 코드로
    // MuseScore 3·4의 'MScore' 글꼴은 이름은 같아도 SMuFL 번호(검은 머리 E0A4 등)를 쓴다 → 글꼴마다 어느 표에 더 많이 맞는지 세어 고름(214번, 신아리랑 MuseScore 3.2.3)
    const msSmufl = new Set();
    {
      const hit = {};
      for (const g of glyphs) if (/MScore(?!Text)/i.test(g.font) && g.raw >= 0xE000 && g.raw <= 0xF8FF) { const h = hit[g.font] || (hit[g.font] = { m: 0, s: 0 }); if (MSCORE_PUA.has(g.raw)) h.m++; if (SMUFL_PUA.has(g.raw)) h.s++; }
      if (!globalThis.__swNoMsSmufl) for (const [f, h] of Object.entries(hit)) if (h.s >= 10 && h.s > h.m * 2) msSmufl.add(f);   // __swNoMsSmufl: 시험용(216번 '음표를 거의 못 읽음' 경고를 214번 전 상태로 재현)
    }
    for (const g of glyphs) {
      const tab = /MScore(?!Text)/i.test(g.font) && !msSmufl.has(g.font) ? MSCORE_PUA : (msSmufl.has(g.font) || /Bravura|Leland|Petaluma|Gootville|Emmentaler|Edwin|Leipzig|Sebastian|Finale ?(Maestro|Broadway|Ash|Jazz|Legacy)/i.test(g.font)) && !/Text/i.test(g.font) ? SMUFL_PUA : null;
      if (!tab) continue;
      const c = tab.get(g.raw);
      if (c != null) g.code = c; else if (g.raw >= 0xE000 && g.raw <= 0xF8FF) g.code = 0;
      if (tab === SMUFL_PUA && g.raw >= 0xE0A7 && g.raw <= 0xE0A9) g.xh = true;   // SMuFL X 머리
      if (tab === SMUFL_PUA) { const o = { 0xE052: -1, 0xE053: 1, 0xE051: -2, 0xE054: 2, 0xE064: -1, 0xE065: 1, 0xE063: -2, 0xE066: 2 }[g.raw]; if (o) g.clefOct = o; }
      if (!/\(MusicFont\)/.test(g.font)) g.font += ' (MusicFont)';
    }
    // 윈도에서 만든 PDF(한컴 PDF 등): Maestro·Petrucci 글자 번호를 Latin-1 문자로 적어 둠(250 → ú). 맥 문자표로 바꾸면 엉뚱한 기호가 되므로
    // 그 글꼴의 128 이상 글자가 모두 Latin-1(U+00A0~00FF)이고 음표 머리·쉼표 자리(Ï Î ú · î)가 보이면 번호를 그대로 쓴다
    {
      const hi = {}, bad = new Set();
      for (const g of glyphs) if (MUSIC_FONT.test(g.font) && !/Anastasia|MusicFont/i.test(g.font) && g.raw >= 128 && !(g.raw >= 0xF000 && g.raw < 0xF100)) {
        if (g.raw >= 0xA0 && g.raw <= 0xFF) (hi[g.font] = hi[g.font] || new Set()).add(g.raw); else bad.add(g.font);
      }
      for (const [f, set] of Object.entries(hi)) if (!bad.has(f) && [0xCF, 0xCE, 0xFA, 0xB7, 0xEE].filter(c => set.has(c)).length >= 2)
        for (const g of glyphs) if (g.font === f && g.raw >= 0xA0 && g.raw <= 0xFF) g.code = g.raw;
    }
    // Maestro·Petrucci·Opus(Sibelius)의 X 음표 머리(192, 징·심벌·꽹과리 막음 등): 보통 머리로 읽고 X 표시
    for (const g of glyphs) if (/Maestro|Petrucci|Opus/i.test(g.font) && !/Percussion|Text|Wide/i.test(g.font) && g.code === 192) { g.code = 207; g.xh = true; }
    // Maestro·Petrucci의 옥타브 음자리표: 'V' = 높은음자리표 아래 8, 't' = 낮은음자리표 아래 8 (한 옥타브 낮게 소리 남)
    for (const g of glyphs) if (/Maestro|Petrucci/i.test(g.font) && !/Percussion|Text|Wide/i.test(g.font) && (g.code === 86 || g.code === 116)) { g.clefOct = -1; g.code = g.code === 86 ? 38 : 63; }
    // 454번: 아예 읽지 않던 음표 머리 — MaestroPercussion의 ⊗('X'·'Y')·⊕('P'), Sibelius OpusSpecial의 ⊗('Y')는 2분음표 자리(기둥이 없으면 온음표),
    //  Maestro의 마름모 머리(하모닉스: 79 빈 것, 226 까만 것). 월광·공 등에서 공·징 소리가 통째로 빠졌음
    for (const g of glyphs) {
      if ((/MaestroPercussion/i.test(g.font) && [80, 88, 89].includes(g.code)) || (/OpusSpecial/i.test(g.font) && g.code === 89)) { g.code = 250; g.xh = true; g.circ = true; }
      else if ((g.code === 79 || g.code === 226) && /Maestro/i.test(g.font) && !/Percussion|Text|Wide/i.test(g.font)) g.code = g.code === 79 ? 250 : 207;
    }
    // SMuFL 글자 글꼴(BravuraText·LelandText 등)의 메트로놈 음표: 빠르기 표시 '♩.=110'
    {
      const MET = new Map([[0xECA3, 104], [0xECA5, 113], [0xECA7, 101], [0xECB7, 107], [0xE1D3, 104], [0xE1D5, 113], [0xE1D7, 101], [0xE1E7, 107]]);
      for (const g of glyphs) if (/Bravura|Leland|Petaluma|Finale|MScore|Emmentaler/i.test(g.font) && /Text/i.test(g.font) && MET.has(g.raw)) { g.code = MET.get(g.raw); g.font += ' (MusicFont)'; }
    }
    // Maestro를 CID 글꼴로 넣은 PDF(PDF-XChange 등): 일부 글자의 유니코드가 Symbol 글꼴 배치의 그리스 문자로 나오고,
    // 그 자리가 실제 글자보다 하나 앞이다 (α→b 내림표, ι→j·Ι→J 꼬리, ϖ→w 온음표, −→. 점, µ→n 제자리표)
    {
      const byFont = {};
      for (const g of glyphs) if (/Maestro/i.test(g.font) && g.raw >= 0x391 && g.raw <= 0x3D6 && g.raw !== 0x3C0 && g.raw !== 0x3A9) byFont[g.font] = (byFont[g.font] || 0) + 1;   // π·Ω는 보통 Maestro(MacRoman)에도 있는 글자
      for (const [f, c] of Object.entries(byFont)) if (c >= 3) {
        for (const g of glyphs) if (g.font === f) { const sc = SYMBOL_UNI.get(g.raw); if (sc != null) g.code = sc + 1; else if (g.raw > 32 && g.raw < 127) g.code = g.raw + 1; }   // ASCII 자리 글자도 하나씩 밀려 있다 (% → & 높은음자리표, > → ? 낮은음자리표, 숫자)
      }
    }
    // 굵게 보이려고 같은 글자를 살짝 어긋나게 여러 번 찍은 경우(가짜 굵은 글씨) 하나만 남긴다
    {
      const keep = [], grid = new Map();
      // (278번: 글꼴·글자마다 칸 표를 따로, 칸 열쇠는 수(가로·세로 반올림) — 이웃 9칸마다 글자 열쇠를 만들던 것보다 빠름, 결과는 같음)
      const K = (x, y) => (x + 50000) * 100000 + (y + 50000);
      for (const g of glyphs) {
        const base = g.font + '|' + g.code, rx = Math.round(g.ox), ry = Math.round(g.oy);
        let sub = grid.get(base); if (!sub) grid.set(base, sub = new Map());
        const music = isMusicFont(g.font);
        let dup = false;
        for (let dx = -1; dx <= 1 && !dup; dx++) for (let dy = -1; dy <= 1 && !dup; dy++) { const a = sub.get(K(rx + dx, ry + dy)); if (a) dup = a.some(h => { const d = Math.hypot(h.ox - g.ox, h.oy - g.oy); return music ? (d > 0.01 && d < 0.6) : d < 0.6; }); }
        if (dup) continue;
        keep.push(g);
        const k = K(rx, ry); let a = sub.get(k); if (!a) sub.set(k, a = []); a.push(g);
      }
      glyphs.length = 0; glyphs.push(...keep);
    }
    // 흰색으로 덮인 가로선(숨긴 오선)은 지운다
    const hidden = d => {
      const r = d.rect; if (r.height > 0.3 || r.width < 50) return false;
      let cov = 0; for (const w of whites) if (w.seq > d.seq && w.y0 <= r.y0 + 0.3 && w.y1 >= r.y0 - 0.3) cov += Math.max(0, Math.min(w.x1, r.x1) - Math.max(w.x0, r.x0));
      return cov > r.width * 0.9;
    };
    convertEncore(glyphs, drawings);
    // 오선·마디선을 한 경로에 몰아 그린 PDF(Finale 2004~2005 + Distiller 6 등): 선분마다 따로 나눈다
    for (let i = drawings.length - 1; i >= 0; i--) {
      const d = drawings[i];
      if (d.type !== 's' || d.items.length <= 6 || !d.items.every(it => it.op === 'l')) continue;
      const parts = d.items.map(it => ({ type: 's', items: [it], width: d.width, seq: d.seq,
        rect: { x0: Math.min(it.p[0], it.q[0]), y0: Math.min(it.p[1], it.q[1]), x1: Math.max(it.p[0], it.q[0]), y1: Math.max(it.p[1], it.q[1]),
          width: Math.abs(it.p[0] - it.q[0]), height: Math.abs(it.p[1] - it.q[1]) } }));
      drawings.splice(i, 1, ...parts);
    }
    // 똑같은 도형을 두 번 그린 경우(doPDF 등) 하나만 남긴다 — 빔이 두 겹으로 세어지지 않게
    {
      const seen = new Set(), keepD = [];   // (278번: 하나씩 splice 대신 남길 것을 모음 — 결과는 같음)
      for (const d of drawings) {
        const r = d.rect, k = d.type + '|' + d.items.length + '|' + Math.round(r.x0 * 20) + ',' + Math.round(r.y0 * 20) + ',' + Math.round(r.x1 * 20) + ',' + Math.round(r.y1 * 20);
        if (!seen.has(k)) { seen.add(k); keepD.push(d); }
      }
      if (keepD.length !== drawings.length) { const lg = drawings.ledgers; drawings.length = 0; for (const d of keepD) drawings.push(d); if (lg) drawings.ledgers = lg; }
    }
    let kept = drawings.filter(d => !(d.type === 's' && hidden(d)));
    kept = mergeHatched(kept);
    // 글꼴 없이 기호를 외곽선으로 그린 PDF(MuseScore 2 등): 모양으로 기호를 알아본다
    let outlined = false;
    if (looksOutlined(glyphs, kept)) {
      const r = recognizeOutlines(kept);
      if (r.glyphs.length >= 10) { glyphs.push(...r.glyphs); kept = r.drawings; outlined = true; }
    }
    if (drawings.ledgers) kept.ledgers = drawings.ledgers;
    pages.push({ glyphs, drawings: kept, width: vp.width, height: H, outlined, encore: glyphs.some(g => /Anastasia/i.test(g.font)) });
  }
  if (swClip) pages.swClip = true;
  fixHangulMap(pages);
  return pages;
}

// 굵은 선을 얇은 선 여러 개로 촘촘히 겹쳐 그린 PDF(pdfFactory 등): 나란한 얇은 선을 굵은 선 하나로 합친다
function mergeHatched(drawings) {
  const single = [], other = [];
  for (const d of drawings) {
    if (d.type === 's' && d.items.length === 1 && d.items[0].op === 'l' && (d.width || 0) < 0.6) single.push(d); else other.push(d);
  }
  const used = new Set(), out = [...other];
  const vert = single.filter(d => d.rect.width < 0.05 && d.rect.height > 2), horz = single.filter(d => d.rect.height < 0.05 && d.rect.width > 2);
  const groupBy = (list, key, pos) => {
    const m = new Map();
    for (const d of list) { const k = key(d); if (!m.has(k)) m.set(k, []); m.get(k).push(d); }
    for (const g of m.values()) {
      g.sort((a, b) => pos(a) - pos(b));
      let run = [g[0]];
      const flush = () => {
        if (run.length >= 2) {
          const lo = pos(run[0]), hi = pos(run[run.length - 1]), mid = (lo + hi) / 2, w = hi - lo + (run[0].width || 0.24);
          const r = run[0].rect, isV = r.width < 0.05;
          const p = isV ? [mid, r.y0] : [r.x0, mid], q = isV ? [mid, r.y1] : [r.x1, mid];
          const cut = run.reduce((a, d) => a | (d.items[0].cut || 0), 0);   // 455번: 띠 끝에서 잘린 마디선 표시를 잃지 않게(가는 선 여러 개로 그린 마디선 — 연변목가)
          out.push({ type: 's', items: [cut ? { op: 'l', p, q, cut } : { op: 'l', p, q }], rect: { x0: Math.min(p[0], q[0]), y0: Math.min(p[1], q[1]), x1: Math.max(p[0], q[0]), y1: Math.max(p[1], q[1]), width: Math.abs(q[0] - p[0]), height: Math.abs(q[1] - p[1]) }, width: w });
          run.forEach(d => used.add(d));
        }
      };
      for (let i = 1; i < g.length; i++) { if (pos(g[i]) - pos(run[run.length - 1]) < 0.45) run.push(g[i]); else { flush(); run = [g[i]]; } }
      flush();
    }
  };
  // 기울어진 빔을 얇은 사선 여러 개로 그린 경우
  const slant = single.filter(d => d.rect.width > 2 && d.rect.height >= 0.05 && d.rect.height / d.rect.width < 0.7);
  {
    const L = d => { const { p, q } = d.items[0]; return p[0] <= q[0] ? [p, q] : [q, p]; };
    const m = new Map();
    for (const d of slant) { const [a, b] = L(d); const k = Math.round(a[0] * 5) + ':' + Math.round(b[0] * 5) + ':' + Math.round((b[1] - a[1]) * 5); if (!m.has(k)) m.set(k, []); m.get(k).push(d); }
    for (const g of m.values()) {
      g.sort((x, y) => L(x)[0][1] - L(y)[0][1]);
      let run = [g[0]];
      const flush = () => {
        if (run.length >= 3) {
          const [a0, b0] = L(run[0]), [a1, b1] = L(run[run.length - 1]);
          const p = [a0[0], (a0[1] + a1[1]) / 2], q = [b0[0], (b0[1] + b1[1]) / 2];
          out.push({ type: 's', items: [{ op: 'l', p, q }], rect: { x0: p[0], y0: Math.min(p[1], q[1]), x1: q[0], y1: Math.max(p[1], q[1]), width: q[0] - p[0], height: Math.abs(q[1] - p[1]) }, width: a1[1] - a0[1] + (run[0].width || 0.06) });
          run.forEach(d => used.add(d));
        }
      };
      for (let i = 1; i < g.length; i++) { if (L(g[i])[0][1] - L(run[run.length - 1])[0][1] < 0.45) run.push(g[i]); else { flush(); run = [g[i]]; } }
      flush();
    }
  }
  groupBy(vert, d => Math.round(d.rect.y0 * 5) + ':' + Math.round(d.rect.y1 * 5), d => d.rect.x0);
  groupBy(horz, d => Math.round(d.rect.x0 * 5) + ':' + Math.round(d.rect.x1 * 5), d => d.rect.y0);
  for (const d of single) if (!used.has(d)) out.push(d);
  return out;
}

// ---------- 2. 악보 구조 해석 ----------
function findStaves(drawings) {
  const vls = vlines(drawings);
  // 가로선: 같은 높이에서 맞닿아 이어지는 선(마디마다 끊어 그린 오선, MuseScore 등)은 하나로 잇는다
  const segs = [];
  for (const d of drawings) {
    if (d.type !== 's' || (d.width || 0) > 1.5) continue;
    if (d.items.length === 1 && d.items[0].op === 'l') {
      const r = d.rect;
      if (r.height < 0.1 && r.width > 10) segs.push([r.y0, r.x0, r.x1]);
    } else if (d.items.length === 5 && d.items.every(it => it.op === 'l' && Math.abs(it.p[1] - it.q[1]) < 0.1 && Math.abs(it.q[0] - it.p[0]) > 10)
      && d.items.every(it => Math.abs(Math.min(it.p[0], it.q[0]) - Math.min(d.items[0].p[0], d.items[0].q[0])) < 0.5)
      && (() => { const ys = d.items.map(it => it.p[1]).sort((a, b) => a - b), g = ys.slice(1).map((y, i) => y - ys[i]); return g.every(v => Math.abs(v - g[0]) < 0.3 && v > 2); })()) {
      // 한 번에 다섯 줄을 그린 오선 토막(MuseScore 2.1 등)
      for (const it of d.items) segs.push([it.p[1], Math.min(it.p[0], it.q[0]), Math.max(it.p[0], it.q[0])]);
    }
  }
  segs.sort((a, b) => Math.round(a[0] * 10) - Math.round(b[0] * 10) || a[1] - b[1]);
  const hl = [];
  const usedSeg = new Set();
  for (let i = 0; i < segs.length; i++) {
    if (usedSeg.has(i)) continue;
    let [y, x0, x1] = segs[i];
    for (let k = i + 1; k < segs.length && Math.abs(segs[k][0] - y) < 0.15; k++) {
      if (usedSeg.has(k)) continue;
      if (segs[k][1] <= x1 + 1 && segs[k][1] >= x0 - 1) { x1 = Math.max(x1, segs[k][2]); usedSeg.add(k); }
    }
    if (x1 - x0 > 100) hl.push([y, x0, x1]);
  }
  hl.sort((a, b) => a[0] - b[0]);
  const groups = []; let cur = [];
  for (const h of hl) {
    if (cur.length && h[0] - cur[cur.length - 1][0] > 11) { groups.push(cur); cur = []; }
    cur.push(h);
  }
  if (cur.length) groups.push(cur);
  // 오선 바로 위·아래에 붙은 긴 선(1·2번 괄호 선, '2nd time only ____' 연장선 등)이 오선 줄과 한 덩어리가 되면 뺀다:
  // 오선 줄은 모두 같은 자리에서 시작하고 끝나는데, 이런 선은 마디 중간에서 시작한다
  for (let gi = 0; gi < groups.length; gi++) {
    const g = groups[gi]; if (g.length < 6) continue;
    const mx0 = [...g.map(h => h[1])].sort((a, b) => a - b)[g.length >> 1], mx1 = [...g.map(h => h[2])].sort((a, b) => a - b)[g.length >> 1];
    const keep = g.filter(h => Math.abs(h[1] - mx0) < 4 && Math.abs(h[2] - mx1) < 4);
    if (keep.length >= 5 && keep.length < g.length && (g[0] !== keep[0] || g[g.length - 1] !== keep[keep.length - 1])) groups[gi] = keep;
  }
  // 오선 바로 위·아래에 붙은 긴 선(1·2번 괄호 선, '2nd time only ____' 연장선 등)이 오선 줄과 한 덩어리가 되면 뺀다:
  // 오선 줄은 모두 같은 자리에서 시작하고 끝나는데, 이런 선은 마디 중간에서 시작한다
  for (let gi = 0; gi < groups.length; gi++) {
    const g = groups[gi]; if (g.length < 6) continue;
    const mx0 = [...g.map(h => h[1])].sort((a, b) => a - b)[g.length >> 1], mx1 = [...g.map(h => h[2])].sort((a, b) => a - b)[g.length >> 1];
    const keep = g.filter(h => Math.abs(h[1] - mx0) < 4 && Math.abs(h[2] - mx1) < 4);
    if (keep.length >= 5 && keep.length < g.length && (g[0] !== keep[0] || g[g.length - 1] !== keep[keep.length - 1])) groups[gi] = keep;
  }
  // 오선 두 개가 11pt보다 가깝게 붙어 한 덩어리가 된 경우: 줄 간격이 갑자기 넓어지는 곳에서 나눈다
  for (let gi = 0; gi < groups.length; gi++) {
    const g = groups[gi]; if (g.length < 6) continue;
    const gaps = g.slice(1).map((h, i) => h[0] - g[i][0]);
    const med = [...gaps].sort((a, b) => a - b)[gaps.length >> 1];
    const cut = gaps.findIndex(d => d > med * 1.6);
    if (cut >= 0) { groups.splice(gi, 1, g.slice(0, cut + 1), g.slice(cut + 1)); gi--; }
  }
  const out1 = [];
  // 한 줄 오선은 단의 왼쪽 끝에서 시작한다. 1·2번 괄호 선, '2nd time only ____' 같은 연장선, 긴 셈여림 선은 마디 중간에서 시작하므로 오선이 아니다
  const multiX0 = groups.filter(g => g.length >= 2).map(g => Math.min(...g.map(h => h[1])));
  const singleX0 = groups.filter(g => g.length === 1).map(g => g[0][1]);
  const singles = groups.filter(g => g.length === 1).map(g => g[0]);
  const startsSystem = (x0, y, x1) => multiX0.length ? multiX0.some(v => Math.abs(v - x0) < 4)
    : singleX0.filter(v => Math.abs(v - x0) < 4).length >= Math.max(1, singleX0.length / 2)
      // 첫 단을 들여 쓴 한 줄 파트보: 맨 위 줄은 시작이 달라도 오른쪽 끝이 다른 줄과 같으면 오선
      || (y === Math.min(...singles.map(h => h[0])) && singles.filter(h => Math.abs(h[2] - x1) < 2).length >= Math.max(2, singles.length / 2));
  for (const g of groups.filter(g => g.length === 1)) {
    const [y, x0, x1] = g[0];
    if (!startsSystem(x0, y, x1)) continue;
    const cross = vls.filter(v => !v[4] && v[0] > x0 - 1 && v[0] < x1 + 1 && v[1] < y - 2 && v[2] > y + 2 && v[2] - v[1] > 6 && (v[2] - v[1] < 17 || (v[2] - v[1] < 24 && Math.abs(v[1] + v[2] - 2 * y) < 6)));
    const med = a => a.sort((p, q) => p - q)[a.length >> 1];
    let top, bottom;
    if (cross.length) {
      // 길이가 다른 세로선이 섞이면(겹마디쉼표 양끝의 짧은 선 등) 두 개 이상 있는 것 중 가장 긴 것이 마디선
      const tall = cross.filter(v => cross.filter(o => Math.abs(o[1] - v[1]) < 0.6 && Math.abs(o[2] - v[2]) < 0.6).length >= 2).sort((a, b) => (b[2] - b[1]) - (a[2] - a[1]))[0];
      if (tall) { top = tall[1]; bottom = tall[2]; } else { top = med(cross.map(v => v[1])); bottom = med(cross.map(v => v[2])); }
    }
    else {
      // 여러 오선을 한꺼번에 관통하는 마디선만 있는 경우 (총보의 타악기 줄)
      const span = vls.filter(v => !v[4] && v[0] > x0 - 1 && v[0] < x1 + 1 && v[1] < y - 2 && v[2] > y + 2 && (v[2] - v[1] > 25 || (v[5] && v[2] - v[1] > 10)));   // 455번: 고른 악기 PDF의 띠 끝에서 잘린 마디선은 짧음(프론티어 모듬북 — 타악 묶음 맨 끝 줄)   // 묶음의 맨 끝 줄은 마디선이 줄 바로 아래(2~3pt)에서 끝나기도 한다
      if (span.length < 2) continue;
      top = Math.max(y - 5, med(span.map(v => v[1]))); bottom = Math.min(y + 5, med(span.map(v => v[2])));
    }
    out1.push({ lines: [y], top, bottom, mid: y, x0, x1, oneLine: true });
  }
  return [...out1, ...groups.filter(g => g.length >= 2).map(g => {
    const lines = g.map(h => h[0]);
    return { lines, top: lines[0], bottom: lines[lines.length - 1], mid: (lines[0] + lines[lines.length - 1]) / 2,
      x0: Math.min(...g.map(h => h[1])), x1: Math.max(...g.map(h => h[2])) };
  })].sort((a, b) => a.top - b.top);
}

// 한 쪽의 오선들을 단으로 묶는다: 여러 오선을 함께 지나는 세로선(단 왼쪽 줄, 관통 마디선)으로 연결된 오선은 같은 단
// 454번: 글자표(ToUnicode)가 잘못 만들어진 한글 글꼴(달빛항해 총보 — 한 낱말의 글자가 모두 첫 글자로 적혀 '소금'이 '소소', '변죽으로'가 '변변변술'): 이 글꼴은 글자 번호가 한글 차례(가·각·갂…)와
// 나란하므로, 글자표에서 맞는 글자들이 가리키는 시작 번호(가의 번호)를 찾아 모두 다시 읽는다. 서로 다른 번호 여럿이 같은 글자로 적혀 있고 시작 번호가 같은 글자가 여럿일 때만
function fixHangulMap(pages) {
  const F = new Map();
  for (const pg of pages) for (const g of pg.glyphs) if (g.cc != null) { let m = F.get(g.font); if (!m) F.set(g.font, m = new Map()); m.set(g.cc, g.code); }
  for (const [f, m] of F) {
    const by = new Map(), base = new Map(); for (const [cc, u] of m) { by.set(u, (by.get(u) || 0) + 1); const b = cc - (u - 0xAC00); base.set(b, (base.get(b) || 0) + 1); }
    const dup = [...by.values()].reduce((a, n) => a + n - 1, 0), top = [...base].sort((a, b) => b[1] - a[1]), [b0, n0] = top[0];
    if (m.size < 6 || dup < m.size * 0.2 || n0 < 4 || n0 < m.size * 0.25 || (top[1] && top[1][1] * 3 > n0) || ![...m.keys()].every(cc => cc >= b0 && cc < b0 + 11172)) continue;
    for (const pg of pages) for (const g of pg.glyphs) if (g.cc != null && g.font === f) { g.code = 0xAC00 + g.cc - b0; g.uni = String.fromCharCode(g.code); }
  }
}

export function pageLayout(pg) {
  const staves = findStaves(pg.drawings).filter(s => s.bottom > 0 && s.top < (pg.height || 1e9));   // 쪽 밖으로 넘친 오선(잘려서 안 보임)은 버림
  const vls = vlines(pg.drawings);
  const vlsJoin = vlines(pg.drawings, true);   // 단 묶기용: 겹쳐 이어 그린 괄호 토막도 하나로
  const parent = staves.map((_, i) => i);
  const find = i => parent[i] === i ? i : (parent[i] = find(parent[i]));
  for (const v of vlsJoin) {
    if (v[2] - v[1] < 20) continue;
    const cov = [];
    staves.forEach((st, i) => { if (v[1] <= st.top + 1.5 && v[2] >= st.bottom - 1.5 && v[0] >= st.x0 - 3 && v[0] <= st.x1 + 3) cov.push(i); });
    for (let k = 1; k < cov.length; k++) parent[find(cov[k])] = find(cov[0]);
  }
  // 왼쪽 큰 괄호(굵은 세로 막대)로 묶인 경우도
  for (const d of pg.drawings) {
    const r = d.rect;
    if (r.height < 25 || r.width > 8) continue;
    if (d.type === 's' && (d.width || 0) < 1.5) continue;
    const cov = [];
    staves.forEach((st, i) => { if (r.y0 <= st.top + 3 && r.y1 >= st.bottom - 3 && r.x1 <= st.x0 + 3 && r.x1 >= st.x0 - 15) cov.push(i); });
    for (let k = 1; k < cov.length; k++) parent[find(cov[k])] = find(cov[0]);
  }
  // 한 단이 마디선이 끊겨 두 묶음으로 갈린 경우(관악 묶음과 나머지 사이에 마디선이 이어지지 않음): 바로 붙어 있고
  // 마디선 위치가 같으면 한 단으로 합친다
  {
    const pre = new Map(); staves.forEach((st, i) => { const r = find(i); if (!pre.has(r)) pre.set(r, []); pre.get(r).push(i); });
    const gs = [...pre.values()].map(g => g.sort((a, b) => staves[a].top - staves[b].top)).sort((a, b) => staves[a[0]].top - staves[b[0]].top);
    const inner = gs.flatMap(g => g.slice(1).map((i, k) => staves[i].top - staves[g[k]].bottom)).sort((a, b) => a - b);
    const typ = inner.length ? inner[inner.length >> 1] : 0;
    const bx = i => vls.filter(v => v[1] <= staves[i].top + 1.5 && v[2] >= staves[i].bottom - 1.5 && v[0] > staves[i].x0 + 5).map(v => v[0]);
    for (let k = 0; k + 1 < gs.length; k++) {
      const a = gs[k], b = gs[k + 1], A = staves[a[a.length - 1]], B = staves[b[0]];
      if (!typ || B.top - A.bottom > typ * 2.2 || Math.abs(A.x0 - B.x0) > 2 || Math.abs(A.x1 - B.x1) > 2) continue;
      // 총보의 한 단이면 두 묶음 모두 오선마다 다른 악기 이름이 붙어 있다 (파트보의 이어진 단은 이름이 없거나 같다)
      const lab = i => pg.glyphs.filter(g => !isMusicFont(g.font) && g.code > 32 && g.x1 <= staves[i].x0 + 1 && g.oy > staves[i].top - 6 && g.oy < staves[i].bottom + 6).sort((p, q) => p.ox - q.ox).map(g => g.uni || '').join('');
      const la = a.map(lab), lb = b.map(lab);
      if (la.filter(Boolean).length < a.length * 0.6 || lb.filter(Boolean).length < b.length * 0.6 || lb.some(t => t && la.includes(t))) continue;
      const xa = bx(a[a.length - 1]), xb = bx(b[0]);
      if (xa.length < 2 || xb.length < 2) continue;
      const hit = xa.filter(x => xb.some(y => Math.abs(x - y) < 1.5)).length;
      if (hit >= Math.max(2, 0.8 * Math.min(xa.length, xb.length))) parent[find(b[0])] = find(a[0]);   // 단 사이 간격이 오선 사이 간격과 같을 때만
    }
  }
  const groups = new Map();
  staves.forEach((st, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(i); });
  const systems = [...groups.values()].map(g => g.sort((a, b) => staves[a].top - staves[b].top)).sort((a, b) => staves[a[0]].top - staves[b[0]].top);
  const sysOf = new Array(staves.length), posOf = new Array(staves.length);
  systems.forEach((g, k) => g.forEach((i, p) => { sysOf[i] = k; posOf[i] = p; }));
  // 줄 왼쪽 글자 = 악기 이름, 첫 악보 기호 = 음자리표
  // 왼쪽 글자는 세로로 가장 가까운 오선에 붙인다 (괄호로 묶은 악기 이름은 오선 사이에 있기도 함)
  // 쪽 맨 위의 큰 파트 이름(예: "타악")은 빼고, 줄 옆 작은 악기 이름만
  const clefBase0 = st => { const g = pg.glyphs.filter(g => isMusicFont(g.font) && g.ox >= st.x0 - 2 && g.ox < st.x0 + 18 && g.oy > st.top - 10 && g.oy < st.bottom + 10).sort((a, b) => a.ox - b.ox)[0]; return g ? ({ 38: 30, 63: 18, 66: 24 })[g.code] : null; };
  const clefsTmp = st => { const g = pg.glyphs.filter(g => isMusicFont(g.font) && g.ox >= st.x0 - 2 && g.ox < st.x0 + 18 && g.oy > st.top - 10 && g.oy < st.bottom + 10).sort((a, b) => a.ox - b.ox)[0]; return g && (g.code === 38 || g.code === 63 || g.code === 66) ? 'p' : 'x'; };
  const leftAll = pg.glyphs.filter(g => !isMusicFont(g.font) && g.x1 <= Math.min(...staves.map(s => s.x0)) + 1 && g.code > 32 && g.size < 14);
  // 숫자는 마디 번호일 수 있어 빼되, 글자 바로 뒤에 붙은 숫자('가야금2', '해금 1')는 이름의 일부로 남긴다
  const leftGlyphs = leftAll.filter(g => !isDigit(g.code) || leftAll.some(o => !isDigit(o.code) && Math.abs(o.oy - g.oy) < 1.5 && g.x0 - o.x1 > -1 && g.x0 - o.x1 < Math.max(3, g.size * 0.4)));
  // 365번: 글자 바로 앞에 붙은 숫자('18현금 Ⅰ', '5고' — 남도아리랑)도 이름의 일부 — 예전에는 뒤에 붙은 숫자만 남겨 '현금 Ⅰ'·'고'로 읽음. 숫자가 이어지면('18') 오른쪽부터 차례로
  for (let pass = 0; pass < 3; pass++) for (const g of leftAll) if (isDigit(g.code) && !leftGlyphs.includes(g) && leftGlyphs.some(o => Math.abs(o.oy - g.oy) < 1.5 && Math.abs(o.size - g.size) < 0.6 && o.x0 - g.x1 > -1 && o.x0 - g.x1 < Math.max(3, g.size * 0.4))) leftGlyphs.push(g);
  const nearestStaff = y => { let b = -1, bd = 26; staves.forEach((st, i) => { const d = Math.max(0, st.top - y, y - st.bottom - 4); if (d < bd) { bd = d; b = i; } }); return b; };
  // 한글 글꼴의 유니코드 표가 깨져 같은 글자로 나오는 PDF(예: '피리'→'피피', '거문고'→'거거거', '대고'→'대거'):
  // 이 쪽 이름 글자 가운데 떨어져 찍힌 같은 글자가 이어지는 이름이 둘 이상인 글꼴은 깨진 것으로 보고,
  // 알려진 악기 이름이 아니면 첫 글자 + 글자 수(+ 선율/타악)로 악기 이름을 정한다
  const brokenFonts = new Set();
  {
    const byFont = {};
    for (const g of leftGlyphs) if (g.code >= 0xAC00 && g.code <= 0xD7A3) (byFont[g.font] = byFont[g.font] || []).push(g);
    for (const [f, gs] of Object.entries(byFont)) {
      gs.sort((a, b) => a.oy - b.oy || a.ox - b.ox);
      let n = 0;
      for (let k = 1; k < gs.length; k++) { const a = gs[k - 1], b = gs[k]; if (a.code === b.code && Math.abs(a.oy - b.oy) < 1 && b.ox - a.ox > a.size * 0.6 && b.ox - a.ox < a.size * 1.6 && !(k > 1 && gs[k - 2].code === a.code && Math.abs(gs[k - 2].oy - a.oy) < 1)) n++; }
      if (n >= 2) brokenFonts.add(f);
    }
  }
  const KNOWN_INST = /^(소금|대금|중금|피리|대피리|세피리|향피리|태평소|생황|단소|해금|저해금|아쟁|소아쟁|대아쟁|가야금|거문고|양금|장구|장고|꽹과리|쇠|징|북|대고|모듬북|바라|공|편종|편경|박|피아노|신디|타악기?)$/;
  const BROKEN_BY = { 2: { '소': '소금', '피': '피리', '해': '해금', '양': '양금', '장': '장구', '북': '북', '징': '징', '쇠': '쇠', '생': '생황', '바': '바라', '단': '단소', '아': '아쟁', '노': '노래', '건': '건반' },   // 노래·건반: 308번
    3: { '베': '베이스', '태': '태평소', '소': '소아쟁', '대': '대아쟁', '가': '가야금', '거': '거문고', '꽹': '꽹과리', '모': '모듬북', '저': '저해금', '피': '피아노', '타': '타악기', '대피': '대피리' } };
  const fixBroken = (w, perc) => {
    if (KNOWN_INST.test(w) || !/^[가-힣]+$/.test(w)) return w;
    const n = [...w].length, c0 = [...w][0];
    if (n === 2 && c0 === '대') return perc ? '대고' : '대금';
    return (BROKEN_BY[n] && BROKEN_BY[n][c0]) || w;
  };
  // 259번: 겹쳐 찍힌 깨진 글꼴 이름들은 오른쪽 끝을 맞춰 적혀 있음 — 줄마다 시작 자리가 한 글자(폭) 이상씩 다르면(가장 짧은 이름 = 한 글자로 보고) 그 오른쪽 끝
  const stackRight = (() => {
    const rows = []; for (const g of leftGlyphs) { if (g.code < 0xAC00 || g.code > 0xD7A3 || nearestStaff(g.oy) < 0) continue; const r = rows.find(r => Math.abs(r.y - g.oy) < 1); if (r) { r.x = Math.min(r.x, g.ox); r.xs.push(g.ox); } else rows.push({ y: g.oy, x: g.ox, xs: [g.ox], sz: g.size }); }
    const st = rows.filter(r => Math.max(...r.xs) - r.x < r.sz * 0.4); if (st.length < 3) return null;
    const szs = st.map(r => r.sz).sort((a, b) => a - b), sz = szs[szs.length >> 1], xs = st.filter(r => Math.abs(r.sz - sz) < 0.3).map(r => r.x), lo = Math.min(...xs), hi = Math.max(...xs);   // 같은 크기 글자만(쪽 아래 다른 글 빼기)
    // 308번: 겹쳐 찍었어도 글자마다 글리프가 하나씩 있으면(0.6pt씩 비껴 찍힌 Finale+Ghostscript 판 — 홀로아리랑) 시작 자리 + 글리프 수 × 글자 폭이 줄마다 같은 오른쪽 끝
    //  (가장 짧은 이름이 한 글자라고 보는 아래 방법은 가장 짧은 이름이 두 글자('노래'·'소금')인 악보에서 한 글자 모자랐음)
    const ends = st.map(r => r.x + r.xs.length * r.sz).sort((a, b) => a - b), me = ends[ends.length >> 1];
    if (st.length >= 4 && st.every(r => r.xs.length >= 2) && ends.filter(e => Math.abs(e - me) < sz * 0.5).length >= st.length * 0.75) return me;
    return hi - lo >= sz * 1.8 ? hi + sz : null;
  })();
  // 308번: 겹쳐 찍힌 깨진 글꼴 이름 — 첫 글자 + 글자 수로 고르되, 둘째 글리프가 첫 글자·'소'가 아니면 둘째 글자도 맞는 이름을 먼저('저피리' — '저해금' 아님)
  const labels = staves.map((st, i) => {
    const gs = leftGlyphs.filter(g => nearestStaff(g.oy) === i).sort((a, b) => a.ox - b.ox);
    // 일부 PDF의 한글 폰트는 글리프의 유니코드 매핑이 실제 인쇄 문자와 다르다.
    // 같은 문자가 연속된다는 이유로 제거하면 '소금'이 '소'로 잘리는 문제가 생기므로
    // 원문자열을 먼저 보존하고, 확인된 해당 폰트의 대표 오매핑만 교정한다.
    // 굵게 보이려고 같은 글자를 바로 옆(1.2pt 안)에 한 번 더 찍은 것은 하나로 친다.
    // (글자만 같고 떨어져 있으면 다른 글자 — 아래 오매핑 교정을 위해 남긴다)
    // 여러 줄로 쓴 이름(예: 'Cymbal' 아래 '꽹과리 징')은 줄마다 따로 읽어 ' / '로 잇는다.
    // x 순서로만 이으면 두 줄의 글자가 섞인다('C꽹ym가b리징al'). 글자 하나씩 세로로 쓴 이름(장/구)은 그대로 붙인다
    const rowsG = [];
    for (const g of [...gs].sort((a, b) => a.oy - b.oy)) { const r = rowsG.find(r => Math.abs(r.y - g.oy) < Math.max(1.5, g.size * 0.3)); if (r) r.g.push(g); else rowsG.push({ y: g.oy, g: [g] }); }
    // 365번: 오선 위에 작은 글씨로 한 번 더 적은 악기 이름(남도아리랑 6.7pt — 오선 앞 이름은 7.7pt)을 함께 붙여 '소금 / 소금'·'해 / 해금 Ⅰ / 해금 Ⅱ / 소아'(아래 줄의 작은 이름 조각까지)로 읽던 것
    //  → 이름 줄이 여럿이고 글자 크기가 다르면, 가장 큰 글자보다 확실히 작은(0.92배 아래) 한글 몇 글자짜리 줄은 뺌. 같은 이름이 두 번이면 하나만. 큰 줄이 한글 이름일 때만('Score' 머리글 + '소금'은 그대로 — Fly to the sky)
    if (rowsG.length > 1) {
      const med = r => { const a = r.g.map(g => g.size).sort((x, y) => x - y); return a[a.length >> 1]; }, mx = Math.max(...rowsG.map(med));
      const cap = r => med(r) < mx * 0.92 && r.g.length <= 6 && r.g.every(g => (g.code >= 0xAC00 && g.code <= 0xD7A3) || isDigit(g.code) || g.code === 32);
      if (rowsG.some(r => !cap(r) && r.g.some(g => g.code >= 0xAC00 && g.code <= 0xD7A3))) for (let k = rowsG.length - 1; k >= 0; k--) if (cap(rowsG[k])) rowsG.splice(k, 1);
    }
    const readRow = list => { let raw = '', t = '', prev = null;
      for (const g of list.sort((a, b) => a.ox - b.ox)) {
        const c = g.uni || String.fromCodePoint(g.code);
        raw += c;
        if (!(prev && prev.c === c && Math.abs(g.ox - prev.ox) < 1.2 && Math.abs(g.oy - prev.oy) < 1)) t += c;
        prev = { c, ox: g.ox, oy: g.oy };
      }
      return [raw.replace(/\s+/g, ''), t.replace(/\s+/g, ' ').trim()]; };
    const isPercSt = clefsTmp(st) !== 'p';
    // 259번: 글자가 모두 한자리에 겹쳐 찍히는 깨진 글꼴(아래 '첫 글자 + 글자 수' 보정)을 이름이 두 줄일 때도 줄마다 — 프론티어 '장구 / 북'이 '장북', '꽹과리 / 징'이 '꽹피 / 징',
    // 타악 '대고'가 '대거'(선율 표만 봐 '대금'도 못 됨)로 읽히던 것
    const stackRow = rg => {
      if (!rg.length || rg.length > 4 || !rg.every(g => g.code >= 0xAC00 && g.code <= 0xD7A3)) return null;
      const xs = rg.map(g => g.ox), sz = rg[0].size, span = Math.max(...xs) - Math.min(...xs);
      if (span >= sz * 0.4) return null;
      const sp = pg.glyphs.find(g => g.code === 32 && Math.abs(g.oy - rg[0].oy) < 1 && g.ox > Math.max(...xs) && g.ox - Math.min(...xs) < sz * 5);
      const right = sp ? sp.ox : stackRight;   // 공백 글자가 없으면 이름들의 맞춘 오른쪽 끝(이 쪽의 겹쳐 찍힌 이름 줄들에서)
      if (right == null) return null;
      const n = Math.round((right - Math.min(...xs)) / sz), c0 = String.fromCodePoint([...rg].sort((a, b) => a.ox - b.ox)[0].code);
      if (n === 2 && c0 === '대') return isPercSt ? '대고' : '대금';
      const BY = { 2: { '소': '소금', '피': '피리', '해': '해금', '양': '양금', '장': '장구', '북': '북', '징': '징', '쇠': '쇠', '생': '생황', '공': '공', '바': '바라' },
        3: { '태': '태평소', '소': '소아쟁', '대': '대아쟁', '가': '가야금', '거': '거문고', '꽹': '꽹과리', '모': '모듬북', '저': '저해금', '피': '피아노', '타': '타악기' } };
      return (BY[n] && BY[n][c0]) || null;
    };
    // 한 줄 이름은 첫 글자만으로 단정하지 않음('저피'(저피리)를 저해금, '대피'를 대아쟁으로 바꾸던 것) — 두 줄 이름, 또는 타악 줄의 두 글자 '대…'(대고)만
    const parts = rowsG.map(r => { let sr = rowsG.length > 1 ? stackRow(r.g) : null; if (!sr && rowsG.length === 1 && isPercSt) { const s1 = stackRow(r.g); if (s1 === '대고') sr = s1; } if (sr) return [sr, sr]; const p = readRow(r.g); return r.g.some(g => brokenFonts.has(g.font)) ? [p[0], p[1].split(/\s+/).map(w => fixBroken(w, isPercSt)).join(' ')] : p; }).filter(p => p[1]);
    const vertical = parts.length > 1 && parts.every(p => [...p[1].replace(/\s/g, '')].length <= 1);
    let raw = parts.map(p => p[0]).join(''), t = parts.length > 1 && !vertical ? parts.map(p => p[1]).filter((x, k, a) => a.indexOf(x) === k).join(' / ') : parts.map(p => p[1].replace(/\s+/g, '')).join('');   // 365번: 같은 이름 줄은 하나만
    // 일부 PDF(Finale Type3 한글 글꼴)는 둘째 글자 이후를 모두 '소'로 잘못 알려 준다 → 알려진 악기 이름으로 교정
    const MISLABEL = { '소소': '소금', '대소': '대금', '태소': '태평소', '태태소': '태평소', '해소': '해금', '양소': '양금', '가소': '가야금', '가가소': '가야금' };
    // Finale+Ghostscript의 Type3 한글 글꼴: 글자가 모두 같은 자리에 찍히고 둘째 글자부터 엉뚱한 글자로 나온다.
    // 이름 끝(오른쪽 맞춤된 공백)까지의 폭으로 글자 수를 세어, 첫 글자 + 글자 수로 악기 이름을 정한다
    // 308번: 오른쪽 끝에 공백 글자가 없는 겹쳐 찍힌 한 줄 이름(홀로아리랑 '노노'→노래, '소소소'→소아쟁, '25현현소'→25현가야금) — 이름들의 맞춘 오른쪽 끝(stackRight)으로 글자 수
    if (parts.length === 1) {
      const hg = gs.filter(g => g.code >= 0xAC00 && g.code <= 0xD7A3), pre = gs.filter(g => !(g.code >= 0xAC00 && g.code <= 0xD7A3));
      const xs = hg.map(g => g.ox), sz = hg.length ? hg[0].size : 0;
      if (hg.length >= 2 && hg.length <= 4 && Math.max(...xs) - Math.min(...xs) < sz * 0.4 && pre.every(g => g.ox < Math.min(...xs)) && !pg.glyphs.some(g => g.code === 32 && Math.abs(g.oy - hg[0].oy) < 1 && g.ox > Math.max(...xs) && g.ox - Math.min(...xs) < sz * 5)) {
        // 글자 수: 0.4~1.2pt씩 고르게 비껴 찍혔으면 글리프 수(글자마다 하나), 아니면 이름들의 맞춘 오른쪽 끝으로(들여 쓴 첫 단은 오른쪽 끝이 달라 글리프 수가 먼저)
        const sx = [...xs].sort((a, b) => a - b), even = sx.every((x, k) => !k || (x - sx[k - 1] > 0.4 && x - sx[k - 1] < 1.2));
        const nR = stackRight != null ? Math.round((stackRight - Math.min(...xs)) / sz) : 0, n = even ? hg.length : nR, cs = [...hg].sort((a, b) => a.ox - b.ox).map(g => String.fromCodePoint(g.code)), c0 = cs[0], c1 = cs[1];
        let head = pre.map(g => String.fromCodePoint(g.code)).join('').replace(/\s+/g, '');
        if (!head) { let x = Math.min(...xs); const ds = []; for (;;) { const d = pg.glyphs.find(g => isDigit(g.code) && !isMusicFont(g.font) && Math.abs(g.oy - hg[0].oy) < 1 && Math.abs(g.x1 - x) < 1); if (!d || ds.length > 2) break; ds.unshift(d); x = d.x0; } head = ds.map(g => String.fromCodePoint(g.code)).join(''); }   // '25현가야금'의 25(숫자는 마디 번호로 보고 이름 글자에서 빠짐)
        if (n === 2 && c0 === '대' && isPercSt) return head + '대고';
        const bass = clefsTmp(st) === 'p' && clefBase0(st) === 18, pick = (n && stackName(c0, c1, n, bass)) || (nR && nR !== n && stackName(c0, c1, nR, bass)) || null;
        if (pick) return head + pick;
      }
    }
    if (gs.length && gs.length <= 4 && parts.length === 1) {
      const xs = gs.map(g => g.ox), sz = gs[0].size, span = Math.max(...xs) - Math.min(...xs);
      const sp = pg.glyphs.find(g => g.code === 32 && Math.abs(g.oy - gs[0].oy) < 1 && g.ox > Math.max(...xs) && g.ox - Math.min(...xs) < sz * 5);
      if (span < sz * 0.4 && sp) {
        const n = Math.round((sp.ox - Math.min(...xs)) / sz), c0 = [...t][0];
        const BY = { 2: { '소': '소금', '대': '대금', '피': '피리', '해': '해금', '양': '양금', '장': '장구', '북': '북', '징': '징', '쇠': '쇠', '생': '생황' },
          3: { '태': '태평소', '소': '소아쟁', '대': '대아쟁', '가': '가야금', '거': '거문고', '꽹': '꽹과리', '모': '모듬북', '저': '저해금', '피': '피아노', '타': '타악기' } };
        if (n === 2 && c0 === '대' && isPercSt) return '대고';   // 259번: 타악 줄의 두 글자 '대…'는 대고(대금 아님)
        if (BY[n] && BY[n][c0]) return BY[n][c0];
      }
    }
    return MISLABEL[t] || MISLABEL[raw.replace(/(.)\1+/g, '$1')] || t;
  });
  // 두 오선을 묶은 악기(25현 가야금, 양금 등)는 이름이 두 오선 사이에 하나만 있다 → 이름 없는 옆 오선에도 붙인다
  staves.forEach((st, i) => {
    if (!labels[i]) return;
    const gs = leftGlyphs.filter(g => nearestStaff(g.oy) === i); if (!gs.length) return;
    const y = gs.reduce((a, g) => a + g.oy, 0) / gs.length;
    const j = y > st.bottom + 2 ? i + 1 : y < st.top - 2 ? i - 1 : -1;
    const o = staves[j];
    if (!o || labels[j] || sysOf[j] !== sysOf[i] || clefsTmp(o) !== clefsTmp(st)) return;
    if (Math.abs(posOf[j] - posOf[i]) !== 1) return;
    const gap = j > i ? o.top - st.bottom : st.top - o.bottom;
    if (gap > (st.bottom - st.top) * 2.5) return;
    labels[j] = labels[i];
  });
  const clefs = staves.map(st => {
    const g = pg.glyphs.filter(g => isMusicFont(g.font) && g.ox >= st.x0 - 2 && g.ox < st.x0 + 18 && g.oy > st.top - 10 && g.oy < st.bottom + 10).sort((a, b) => a.ox - b.ox)[0];
    if (!g) return 'perc';
    if (g.code === 214 || g.code === 47) return 'perc';
    if (g.code === 38 || g.code === 63 || g.code === 66) return 'pitched';
    return 'perc';
  });
  // 음자리표 종류 (맨 아랫줄의 온음 번호: 높은음 30, 낮은음 18, 가온 24) — 낮은음자리표에 적은 북처럼 타악 줄을 MusicXML로 내보낼 때
  const clefBase = staves.map(st => {
    const g = pg.glyphs.filter(g => isMusicFont(g.font) && g.ox >= st.x0 - 2 && g.ox < st.x0 + 18 && g.oy > st.top - 10 && g.oy < st.bottom + 10).sort((a, b) => a.ox - b.ox)[0];
    return g && ({ 38: 30, 63: 18, 66: 24 })[g.code] != null ? ({ 38: 30, 63: 18, 66: 24 })[g.code] + (g.clefOct || 0) * 7 : null;
  });
  return { staves, vls, systems, sysOf, posOf, labels, clefs, clefBase };
}

// 308번: 겹쳐 찍힌 깨진 한글 글꼴(Finale+Ghostscript) 이름 — 첫 글자 + 글자 수로 고르되, 둘째 글리프가 첫 글자·'소'가 아니면 둘째 글자도 맞는 이름을 먼저('저피리' — '저해금' 아님)
const STACK_NAMES = ['노래', '소금', '대금', '중금', '피리', '대피리', '저피리', '세피리', '향피리', '태평소', '생황', '단소', '해금', '저해금', '소아쟁', '대아쟁', '가야금', '현가야금', '거문고', '양금', '장구', '꽹과리', '모듬북', '바라', '피아노', '타악기', '건반', '베이스'];
function stackName(c0, c1, n, bass) {
  const cands = STACK_NAMES.filter(w => [...w].length === n && w[0] === c0);
  return (c1 !== c0 && c1 !== '소' && cands.find(w => w[1] === c1)) || (n === 3 && c0 === '대' ? (bass === false ? '대피리' : '대아쟁') : null) || (n === 3 && c0 === '저' ? '저피리' : null)
    || (n === 2 && c0 === '대' ? '대금' : null) || (cands.length === 1 ? cands[0] : null);   // 둘째 글자를 모르는 '대○○'는 낮은음자리표면 대아쟁, 아니면 대피리
}

// 단마다 같은 줄(악기)을 찾아 번호를 붙인다
export function assignLines(pages) {
  const layouts = pages.map(pageLayout);
  let tmpl = null;
  // 308번: 같은 크기면 단 가운데서 시작하는 오선(음자리표 없음)이 없는 단을 본보기로 — 파트보 큰보표 아래 오선이 '타악'으로 잡히던 것
  const midStart = (L, g) => g.some(i => L.staves[i].x0 > Math.min(...g.map(j => L.staves[j].x0)) + 30);
  for (const L of layouts) for (const g of L.systems) if (!tmpl || g.length > tmpl.g.length || (g.length === tmpl.g.length && tmpl.mid && !midStart(L, g))) tmpl = { L, g, mid: midStart(L, g) };
  if (!tmpl) return { layouts, lines: [] };
  const lines = tmpl.g.map((i, k) => ({ id: k, name: tmpl.L.labels[i] || '', clef: tmpl.L.clefs[i], clefBase: tmpl.L.clefBase ? tmpl.L.clefBase[i] : null, oneLine: !!tmpl.L.staves[i].oneLine, first: null, count: 0 }));
  // 총보 뒤에 파트보를 이어 붙인 PDF: 총보가 끝난 뒤 쪽마다 1~2단짜리 단만 여럿 있으면 파트보 → 읽지 않는다
  let partFrom = layouts.length;
  if (tmpl.g.length >= 4) {
    let k = layouts.length;
    while (k > 0 && layouts[k - 1].systems.every(g => g.length <= 2)) k--;
    const tail = layouts.slice(k), nSys = tail.reduce((a, L) => a + L.systems.length, 0);
    if (k > 0 && tail.length >= 2 && nSys >= tail.length * 3) partFrom = k;
  }
  layouts.forEach((L, pi) => {
    L.lineOf = new Array(L.staves.length).fill(null);
    if (pi >= partFrom) { L.partPage = true; return; }
    for (const g of L.systems) {
      if (g.length === lines.length) g.forEach((i, k) => { L.lineOf[i] = k; });
      else {
        // 쉬는 악기를 숨긴 단: 이름이 같은 줄, 아니면 같은 종류의 다음 줄
        let next = 0;
        for (const i of g) {
          let k = L.labels[i] ? lines.findIndex(l => l.name && (l.name.startsWith(L.labels[i]) || L.labels[i].startsWith(l.name))) : -1;
          if (k < next) k = -1;
          if (k < 0) { k = lines.findIndex((l, j) => j >= next && l.clef === L.clefs[i] && l.oneLine === !!L.staves[i].oneLine); }
          if (k < 0) k = next < lines.length ? next : -1;
          if (k < 0) { L.lineOf[i] = null; continue; }   // 남은 줄이 없으면(첫 단에 없던 악기, 예: 끝에만 나오는 Bell) 이 오선은 버린다. 마지막 줄에 겹쳐 붙이면 그 줄 마디가 늘어난다
          L.lineOf[i] = k; next = k + 1;
        }
      }
      for (const i of g) { if (L.lineOf[i] == null) continue; const ln = lines[L.lineOf[i]]; ln.count++; if (!ln.first) ln.first = { page: pi, top: L.staves[i].top, bottom: L.staves[i].bottom, x0: L.staves[i].x0, x1: L.staves[i].x1 }; if (!ln.name && L.labels[i]) ln.name = L.labels[i];
        if (g.length === lines.length && L.labels[i]) { const v = ln.votes || (ln.votes = {}); v[L.labels[i]] = (v[L.labels[i]] || 0) + 1; } }
    }
  });
  // 첫 쪽에서 읽은 이름이 다른 줄 이름과 겹치고(옆 악기 이름을 잘못 붙임) 다른 쪽들은 다른 이름으로 읽었으면 그 이름으로
  const names0 = lines.map(l => l.name);
  lines.forEach((l, k) => {
    const v = l.votes; if (!v) return;
    const best = Object.entries(v).sort((a, b) => b[1] - a[1])[0][0];
    const dup = names0.some((n, j) => Math.abs(j - k) > 1 && n === names0[k]);   // 바로 옆 줄과 같은 이름은 두 줄 악기라 괜찮다
    if (best !== l.name && (dup || !l.name) && v[best] > (v[l.name] || 0)) l.name = best;
  });
  lines.forEach(l => { delete l.votes; });
  return { layouts, lines };
}

function vlines(drawings, overlap = false) {
  const out = [];
  for (const d of drawings) {
    if (d.type !== 's') continue;
    for (const it of d.items) {
      if (it.op !== 'l') continue;
      const [p, q] = [it.p, it.q];
      if (Math.abs(p[0] - q[0]) < 0.1 && Math.abs(p[1] - q[1]) > 3) out.push([p[0], Math.min(p[1], q[1]), Math.max(p[1], q[1]), d.width || 0, !!d.stem, it.cut || 0]);
    }
  }
  // 454번: 화살표(줄 뜯는 표시 ↟·↓)의 세로줄은 기둥이 아님 — 끝에 같은 굵기의 짧은 비스듬한 선 둘이 모임. 화살촉이 머리에 닿으면 기둥이 둘인 음으로 읽어
  // 같은 음을 윗성부로 한 번 더 넣고 마디가 넘쳤음(달빛항해 대아쟁 122마디)
  let dg = null;
  const arrow = v => {
    if (v[2] - v[1] > 22) return false;
    if (!dg) { dg = []; for (const d of drawings) if (d.type === 's' && d.items.length < 4) for (const it of d.items) if (it.op === 'l') { const w = Math.abs(it.p[0] - it.q[0]), h = Math.abs(it.p[1] - it.q[1]); if (w > 0.8 && w < 5 && h > 0.8 && h < 5) dg.push([it.p, it.q, d.width || 0]); } }
    return [v[1], v[2]].some(y => { let l = 0, r = 0; for (const [p, q, w] of dg) { if (Math.abs(w - v[3]) > 0.1) continue; for (const [a, b] of [[p, q], [q, p]]) if (Math.abs(a[0] - v[0]) < 0.8 && Math.abs(a[1] - y) < 0.8 && Math.abs(b[0] - v[0]) > 0.8 && (y === v[1] ? b[1] > y : b[1] < y)) { if (b[0] < v[0]) l++; else r++; break; } } return l && r; });
  };
  for (let i = out.length - 1; i >= 0; i--) if (arrow(out[i])) out.splice(i, 1);
  // 토막으로 이어 그린 세로선(Encore의 단 괄호 등)은 하나로 잇는다
  out.sort((a, b) => Math.round(a[0] * 5) - Math.round(b[0] * 5) || a[1] - b[1]);
  const merged = [];
  for (const v of out) {
    const same = merged.filter(m => Math.abs(m[0] - v[0]) < 0.15 && Math.abs(m[3] - v[3]) < 0.1 && m[4] === v[4]);
    if (same.some(m => v[1] >= m[1] - 0.05 && v[2] <= m[2] + 0.05)) continue;   // 이미 있는 선 안에 들어감(두 번 그림 등)
    const m = same.find(m => v[1] <= m[2] + 0.6 && v[1] >= (overlap ? m[1] : m[2] - 1));                              // 끝과 끝이 이어짐 (overlap: 겹쳐도 이음)
    if (m) { m[2] = Math.max(m[2], v[2]); m[5] = m[5] | v[5]; } else merged.push([...v]);
  }
  return merged.map(m => m.slice(0, 6));
}

const cx = g => (g.x0 + g.x1) / 2;
const cy = g => (g.y0 + g.y1) / 2;
// 454번: Sibelius 코드 이름 글꼴(OpusChords — 'B♭6'의 B·숫자)은 악보 기호가 아님: 프론티어 피아노 파트보 104마디 위 'B'를 가온음자리표로 읽어 104~107마디 음이 아홉째 아래로 내려감
const isMaestro = g => isMusicFont(g.font) && !/OpusChords/i.test(g.font);

function decodeRun(gs) { return gs.map(g => String.fromCharCode(g.code)).join(''); }

// 템포 표시 찾기 (EngraverText 글꼴 또는 작은 Maestro 음표)
// Sibelius 메트로놈 글꼴: 숫자를 Option+숫자 자리(맥 문자)에 둔다. '='는 » 자리
const OPT_CHAR = { 193: '1', 170: '2', 163: '3', 162: '4', 176: '5', 164: '6', 166: '7', 165: '8', 187: '9', 188: '0', 200: '=' };
function findTempoMarks(glyphs) {
  const marks = [];
  const eng = glyphs.filter(g => g.font.includes('Engraver')).sort((a, b) => a.oy - b.oy || a.ox - b.ox);
  const runs = [];
  for (const g of eng) {
    const r = runs[runs.length - 1];
    if (r && Math.abs(r[r.length - 1].oy - g.oy) < 2 && g.ox - r[r.length - 1].x1 < 8) r.push(g); else runs.push([g]);
  }
  for (const r of runs) {
    // '♩=70~73'의 물결표가 다른 글꼴로 찍혀 빠지면 숫자 사이가 벌어진다 → 그 자리를 '~'로
    let s = r.map((g, k) => (k && isDigit(g.code) && isDigit(r[k - 1].code) && g.x0 - r[k - 1].x1 > 2.5 ? '~' : '') + String.fromCharCode(g.code)).join('');
    // 숫자를 다른(일반) 글꼴로 이어 쓴 경우: '♪= C'(Engraver) + 'a 60'(Times) → 같은 줄 바로 뒤 글자를 붙여 읽는다
    if (/=\s*[A-Za-z.\s]*$/.test(s)) {
      let last = r[r.length - 1].x1; const y0 = r[0].oy;
      for (const h of glyphs.filter(h => !h.font.includes('Engraver') && !MUSIC_FONT.test(h.font) && Math.abs(h.oy - y0) < 2 && h.ox >= last - 1).sort((a, b) => a.ox - b.ox)) {
        if (h.x0 - last > 8 || s.length > 24) break; s += String.fromCharCode(h.code); last = h.x1;
      }
    }
    const m = s.match(/([qehx])\s*([.k]?)\s*=\s*(?:[cC](?:a|irca)?\.?\s*)?(\d+)(?:\s*[-~]\s*(\d+))?/);   // '♩ = c. 108'·'♪= Ca 60'(약 60)도
    if (!m) continue;
    const unit = { q: [1, 4], e: [1, 8], h: [1, 2], x: [1, 16] }[m[1]];
    const dotted = !!m[2];
    const lo = +m[3], hi = m[4] ? +m[4] : lo;
    const sym = { q: '♩', e: '♪', h: '2분', x: '16분' }[m[1]];
    marks.push({ x: r[0].ox, y: r[0].oy, unit, dotted, bpm: Math.round((lo + hi) / 2), text: `${sym}${dotted ? '.' : ''}=${m[3]}${m[4] ? '-' + m[4] : ''}` });
  }
  // 악보 글꼴 음표(q, e, h) 뒤에 일반 글꼴 "=숫자"
  const plain = glyphs.filter(g => !MUSIC_FONT.test(g.font));
  // 음표 글자가 악보 글꼴로 표시되지 않은 경우(Ghostscript로 바꾼 Finale PDF의 'TTE…t00' 글꼴 등): 'q'·'e'·'h' 한 글자 바로 뒤에 다른 글꼴의 '=숫자'가 오면 음표로 본다
  const looseNote = g => !MUSIC_FONT.test(g.font) && [113, 101, 104].includes(g.code) && !/Times|Arial|Helvet|Gulim|Batang|Dotum|Malgun|Gothic|Myeong|Serif|Sans|Roman/i.test(g.font)
    && !glyphs.some(h => h !== g && h.font === g.font && Math.abs(h.oy - g.oy) < 2 && h.code > 32 && Math.abs(h.ox - g.ox) < g.size * 1.2)
    && glyphs.some(h => h.code === 61 && h.font !== g.font && Math.abs(h.oy - g.oy) < 3 && h.ox > g.ox && h.x0 - g.x1 < 8);
  for (const g of glyphs) {
    if (!(MUSIC_FONT.test(g.font) || looseNote(g)) || ![113, 101, 104].includes(g.code)) continue;
    if (marks.some(mk => Math.abs(mk.y - g.oy) < 3 && Math.abs(mk.x - g.ox) < 30)) continue;
    // 점: 악보 글꼴의 점, 또는 바로 붙여 쓴 일반 글꼴 '.'(Sibelius가 '♩.=48'의 점을 글자 글꼴로 찍기도 함)
    const dotted = glyphs.some(h => (h.code === 107 || h.code === 46) && Math.abs(h.oy - g.oy) < 3 && h.ox > g.ox && (MUSIC_FONT.test(h.font) ? h.ox - g.x1 < 5 : h.x0 - g.x1 < 2.5));
    const right = glyphs.filter(h => h !== g && Math.abs(h.oy - g.oy) < 4 && h.ox > g.ox && h.ox - g.x1 < 70).sort((a, b) => a.ox - b.ox);
    let txt = '', last = g.x1 + 4;
    for (const h of right) { if (h.x0 - last > 9) break; txt += MUSIC_FONT.test(h.font) && OPT_CHAR[h.code] ? OPT_CHAR[h.code] : String.fromCodePoint(h.code); last = h.x1; }
    // 'Tempo I' 같은 글자가 음표와 '=' 사이에 끼어 있어도 읽는다
    // 점 앞에 빈칸이 끼기도 한다(Encore: 'q' + 빈칸 + '.' + ' = 120' — 소나기 43·131·188마디)
    const txt2 = txt.replace(/^\s*[.k]/, '');
    const m = txt2.match(/^\s*(?:[A-Za-z]\s*){0,2}=\s*(?:c(?:a|irca)?\.?\s*)?(\d+)(?:\s*[-~]\s*(\d+))?/i);
    // 음표=음표 (빠르기 바꿈 없이 박 단위만 바꿈, 예: ♩=♪, ♪=♩)
    const eq = !m && txt2.match(/^\s*=\s*([qeh])\s*([.k]?)/);
    if (eq) {
      const unit = { 113: [1, 4], 101: [1, 8], 104: [1, 2] }[g.code];
      const ru = { q: [1, 4], e: [1, 8], h: [1, 2] }[eq[1]];
      const sym = u => u[1] === 8 ? '♪' : u[1] === 2 ? '2분' : '♩';
      marks.push({ x: g.ox, y: g.oy, unit, dotted, bpm: null, eq: { left: unit[0] / unit[1] * (dotted ? 1.5 : 1), right: ru[0] / ru[1] * (eq[2] ? 1.5 : 1) },
        text: `${sym(unit)}${dotted ? '.' : ''}=${sym(ru)}${eq[2] ? '.' : ''}` });
      continue;
    }
    if (!m) continue;
    const lo = +m[1], hi = m[2] ? +m[2] : lo;
    const unit = { 113: [1, 4], 101: [1, 8], 104: [1, 2] }[g.code];
    marks.push({ x: g.ox, y: g.oy, unit, dotted, bpm: Math.round((lo + hi) / 2), text: `${dotted ? '♩.' : '♩'}=${m[1]}${m[2] ? '-' + m[2] : ''}`.replace('♩', unit[1] === 8 ? '♪' : unit[1] === 2 ? '2분' : '♩') });
  }
  // Maestro 작은 음표(q)로 표기된 템포: 숫자를 읽을 수 없는 경우가 많다
  for (const g of glyphs) {
    if (isMaestro(g) && g.code === 113 && g.size < 16) {
      const dotted = glyphs.some(h => isMaestro(h) && h.code === 107 && Math.abs(h.oy - g.oy) < 2 && h.ox > g.ox && h.ox - g.x1 < 4);
      if (!marks.some(mk => Math.abs(mk.y - g.oy) < 3 && Math.abs(mk.x - g.ox) < 30))
        marks.push({ x: g.ox, y: g.oy, unit: [1, 4], dotted, bpm: null, text: dotted ? '♩.=?' : '♩=?' });
    }
  }
  return marks;
}

// 쪽마다 줄(악기)과 상관없는 준비 작업. 총보에서 여러 줄을 읽을 때 쪽마다 한 번만 한다.
const PAGE_PREP = new WeakMap(), VLS_EXTRA = new WeakMap(), SEG_GLISS = new WeakMap();
// 333번: 세로 물결선(아르페지오 글자 g를 세로로 쌓은 기둥) — 쪽마다 한 번. { x: 가운데, x0, y0: 위 끝, y1: 아래 끝 }
const WAVY_COLS = new WeakMap();
function wavyCols(pg) {
  let out = WAVY_COLS.get(pg); if (out) return out;
  out = [];
  const gs = pg.glyphs.filter(g => g.code === 103 && isMaestro(g)).sort((a, b) => a.ox - b.ox || a.oy - b.oy), cols = [];
  for (const g of gs) { const c = cols.find(c => Math.abs(c[0].ox - g.ox) < 0.3); if (c) c.push(g); else cols.push([g]); }
  for (const c of cols) {
    c.sort((a, b) => a.oy - b.oy);
    let run = [c[0]];
    const flush = () => { if (run.length >= 4) { const sp = (run[run.length - 1].oy - run[0].oy) / (run.length - 1); out.push({ x: (run[0].x0 + run[0].x1) / 2, x0: run[0].x0, y0: run[0].oy - sp, y1: run[run.length - 1].oy }); } };
    for (let i = 1; i < c.length; i++) { if (c[i].oy - c[i - 1].oy < 7) run.push(c[i]); else { flush(); run = [c[i]]; } }
    flush();
  }
  WAVY_COLS.set(pg, out); return out;
}
function pagePrep(pg, layout, pi) {
  // 읽는 도중 '썼음(used)' 표시를 다는 목록(템포 표시·글자 묶음·선)은 줄마다 새로 복사해 준다
  const fresh = v => ({ ...v, pageMarks: v.pageMarks.map(o => ({ ...o })), runs: v.runs.map(o => ({ ...o })), segs: v.segs.map(o => ({ ...o })) });
  return fresh(pagePrepV(pg, layout, pi));
}
// 쪽 준비 결과(복사하지 않은 것 — 읽기만 할 때)
function pagePrepV(pg, layout, pi) {
  const hit = PAGE_PREP.get(pg); if (hit && hit.layout === layout) return hit.v;
  const { glyphs, drawings } = pg; const staves = layout.staves;
  const fills = drawings.filter(d => d.type === 'f' || d.type === 'fs');
  const rects = fills.filter(d => d.items.length === 1 && d.items[0].op === 're').map(d => d.rect);
  // 빔: 직사각형 또는 기울어진 사각형(선 4개로 닫힌 다각형)
  // doPDF: 붙임줄을 곡선 테두리 + 같은 크기의 사각형 채움으로 그린다 → 빔이 아니라 붙임줄
  const curveStrokes = drawings.filter(d => d.type === 's' && d.items.some(i => i.op === 'c')).map(d => d.rect);
  const tieRect = r => curveStrokes.some(c => Math.abs(c.x0 - r.x0) < 0.6 && Math.abs(c.x1 - r.x1) < 0.6 && Math.abs(c.y0 - r.y0) < 1 && Math.abs(c.y1 - r.y1) < 1);
  const tieRects = rects.filter(tieRect);
  // 여러 마디 쉼표 막대를 고를 때 빼는 붙임줄 채움: 곡선 테두리 안에 들어가는 납작한 사각형 (Microsoft Print to PDF는 크기 차이가 1pt 가까이 남)
  // doPDF는 긴 붙임줄을 반쪽씩(곡선 둘 + 채운 사각형) 그리는데 채움이 곡선 끝까지 닿지 않아 폭 차이가 2pt를 넘기도 한다(판놀음II 태평소 41마디: 곡선 60.3pt, 채움 58.1pt)
  //  → 한쪽 끝이 곡선 끝과 1.25pt 안에 맞으면 폭 차이 4pt까지 붙임줄 채움으로 본다
  //  (윈도 인쇄 Encore 소나기 해금 파트보 307→308마디: 곡선 61.6pt, 채움 59.5pt, 양 끝 1.0·1.1pt — 1pt 기준에 걸려 붙임줄 앞 반쪽이 통째로 빠짐, 186번)
  const looseTie = r => curveStrokes.some(c => c.x0 - 1 <= r.x0 && r.x1 <= c.x1 + 1 && c.y0 - 1 <= r.y0 && r.y1 <= c.y1 + 1
    && (c.width < r.width + 2 || ((Math.abs(c.x0 - r.x0) < 1.25 || Math.abs(c.x1 - r.x1) < 1.25) && c.width < r.width + 4)));
  const mrRects = rects.filter(r => !tieRects.includes(r) && !looseTie(r));
  // 454번: 곡선 안에 든 붙임줄 채움이 기둥 옆에서 시작하면 빔으로 세어 ♩가 ♪로 읽혔음(방황 신디 36마디 넷째 박) → 느슨한 기준(looseTie)으로도 뺌
  const beamList = rects.filter(r => r.height <= 4 && r.width >= 2 && !tieRects.includes(r) && !looseTie(r)).map(r => ({ x0: r.x0, x1: r.x1, yAt: () => (r.y0 + r.y1) / 2 }));
  // 선 4개로 닫아 채운 납작한 가로 사각형(Microsoft Print to PDF의 여러 마디 쉼표 막대: 소나기 대금 124마디 '7'): 여러 마디 쉼표 후보에 함께 넣는다
  const flatPolys = fills.filter(d => d.items.length >= 3 && d.items.length <= 5 && d.items.every(i => i.op === 'l') && d.rect.width > 20 && d.rect.height >= 1 && d.rect.height <= 5
    && d.items.every(i => Math.abs(i.p[0] - i.q[0]) < 0.1 || Math.abs(i.p[1] - i.q[1]) < 0.1)).map(d => d.rect)
    .filter(r => !looseTie(r));   // 붙임줄 채움(곡선 테두리와 같은 크기)은 빼고
  // 한 도형에 사각형 여러 개(선 4개씩)를 담아 그린 빔(Microsoft Print to PDF의 16분음표 두 겹 빔: 소나기 총보 북)은 4개씩 나눠 본다
  const quadParts = d => d.items.length >= 3 && d.items.length <= 5 ? [d.items] : d.items.length % 4 === 0 && d.items.length <= 16 && d.rect.width >= d.rect.height * (narrowOk(d) ? 1 : 1.5) ? Array.from({ length: d.items.length / 4 }, (_, k) => d.items.slice(k * 4, k * 4 + 4)) : [];
  // 302번: 짧은 두 겹 빔(16분음표 두 개 — 폭 5.5pt, 두 빔 높이 합 3.8pt)은 폭이 높이의 1.5배가 안 되어 빔으로 못 읽고 4분음표가 됨(소나기 총보 145마디 소아쟁 G3·B♭3 ♬).
  // 양 끝에 기둥이 하나씩 닿아 있으면(기둥 끝이 도형 안) 폭이 높이 이상만 되어도 빔으로 본다 — 임시표 등 빔이 아닌 도형은 기둥이 양 끝에 닿지 않음
  let vSegs = null;
  const fillV = () => { if (!vSegs) { vSegs = []; for (const e of drawings) if (e.type === 's' && e.items.length === 1 && e.items[0].op === 'l' && e.rect && e.rect.width < 0.3 && e.rect.height > 3) vSegs.push(e.rect); } };
  const stemAt = (x, y) => { fillV(); return vSegs.some(s => Math.abs(s.x0 - x) < 0.6 && s.y0 <= y + 1.5 && s.y1 >= y - 1.5); };
  const narrowOk = d => {
    const r = d.rect; if (!r || r.height > 8 || r.width < 2) return false;
    fillV();
    const at = x => vSegs.some(s => Math.abs(s.x0 - x) < 0.6 && ((s.y0 >= r.y0 - 0.6 && s.y0 <= r.y1 + 0.6) || (s.y1 >= r.y0 - 0.6 && s.y1 <= r.y1 + 0.6)) && (s.y1 > r.y1 + 3 || s.y0 < r.y0 - 3));
    return at(r.x0) && at(r.x1);
  };
  for (const d of fills) for (const items of quadParts(d)) {
  if (!items.every(i => i.op === 'l')) continue;
  // 붙임줄 채움(곡선 테두리 안의 납작한 사각형 — Microsoft Print to PDF Encore는 붙임줄을 반쪽씩 곡선+채움으로 그림)은 빔이 아니다
  // (소나기 총보 191마디: 8분음표 바로 옆 붙임줄 머리 조각(6pt)을 빔으로 세어 길이가 틀렸음)
  // 단, 납작한 곡선(높이 3.2pt 이하 — 붙임줄 반쪽)일 때만: 빔 묶음을 덮는 이음줄의 상자 안에 든 진짜 빔까지 빼면 안 된다(판놀음·방황·멋으로 사는 세상에서 경고 107개)
  if (items.length <= 5 && d.rect && curveStrokes.some(c => c.height <= 3.2 && c.x0 - 1 <= d.rect.x0 && d.rect.x1 <= c.x1 + 1 && c.y0 - 1 <= d.rect.y0 && d.rect.y1 <= c.y1 + 1 && c.width < d.rect.width + 2)) continue;
  const pts = [];
  for (const it of items) for (const p of [it.p, it.q]) if (p && !pts.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.05)) pts.push(p);
  if (pts.length !== 4) continue;
  pts.sort((a, b) => a[0] - b[0]);
  const [l1, l2, r1, r2] = pts;
  if (Math.abs(l1[0] - l2[0]) > 0.6 || Math.abs(r1[0] - r2[0]) > 0.6) continue;
  const th = Math.abs(l1[1] - l2[1]), w = r1[0] - l1[0];
  if (th < 0.8 || th > 4 || w < 2) continue;
  const ly = (l1[1] + l2[1]) / 2, ry = (r1[1] + r2[1]) / 2;
  // 454번: 촘촘한 두 음의 가파른 짧은 빔(소나기 북 파트보 145마디 16분음표 둘: 폭 5pt에 3.6pt 오름)은 양 끝에 기둥이 있을 때만
  const slope = Math.abs(ry - ly) / w;
  if (slope > 0.7 && !(slope < 1.1 && w < 9 && stemAt(l1[0], ly) && stemAt(r1[0], ry))) continue;
  beamList.push({ x0: l1[0], x1: r1[0], yAt: x => ly + (ry - ly) * (x - l1[0]) / w });
  }
  // 굵은 선(stroke)으로 그린 빔 (Finale 2004~2005 + Distiller 6 등)
  for (const d of drawings) {
  if (d.type !== 's' || d.items.length !== 1 || d.items[0].op !== 'l' || !((d.width || 0) >= 1.2 && d.width <= 4)) continue;
  const { p, q } = d.items[0]; const [a, b] = p[0] <= q[0] ? [p, q] : [q, p]; const w = b[0] - a[0];
  if (w < 2 || Math.abs(b[1] - a[1]) / w > 0.7) continue;
  // 454번: 가야금 줄 뜯는 화살표(↟)의 짧은 가로줄 — 한가운데를 같은 굵기 세로줄이 지나감 — 은 빔이 아님: 기둥 위에 겹쳐 ♩가 ♪가 되던 것(월광 가야금 파트보 59·61·63·64·73마디)
  if (w < 12 && Math.abs(b[1] - a[1]) < 0.3 && drawings.some(e => e.type === 's' && e !== d && Math.abs((e.width || 0) - d.width) < 0.1 && e.items.length === 1 && e.items[0].op === 'l' && e.rect.width < 0.3 && e.rect.height > 4
    && Math.abs(e.rect.x0 - (a[0] + b[0]) / 2) < w * 0.15 && e.rect.y0 < a[1] - 1 && e.rect.y1 > a[1] + 1)) continue;
  if (beamList.some(o => o.sw && Math.abs(o.x0 - a[0]) < 0.3 && Math.abs(o.x1 - b[0]) < 0.3 && Math.abs(o.yAt(a[0]) - a[1]) < 0.4 && Math.abs(o.yAt(b[0]) - b[1]) < 0.4)) continue;   // 454번: 같은 자리에 두 번 그린 빔(연변목가 양금 141마디 — 8분음표가 16분음표가 됨)
  beamList.push({ x0: a[0], x1: b[0], sw: d.width, yAt: x => a[1] + (b[1] - a[1]) * (x - a[0]) / w });
  }
  // 454번: 굵은 빔 하나를 가는 선 여러 겹으로 나눠 그린 것(연변목가 — 오선 줄과 겹치는 둘째 빔을 0.5~0.9pt 선 셋으로): 바짝 붙은 나란한 선을 합쳐 1.2pt 넘으면 빔.
  // 못 읽어 16분음표가 8분음표가 되고 마디가 늘어났음(양금 133~135마디 등)
  {
    const thin = [];
    for (const d of drawings) {
      if (d.type !== 's' || d.items.length !== 1 || d.items[0].op !== 'l' || !((d.width || 0) >= 0.1 && d.width < 1.2)) continue;
      const { p, q } = d.items[0]; const [a, b] = p[0] <= q[0] ? [p, q] : [q, p], w = b[0] - a[0];
      if (w < 2 || w > 200 || Math.abs(b[1] - a[1]) / w > 0.7) continue;
      thin.push({ a, b, w: d.width });
    }
    thin.sort((p, q) => Math.round(p.a[0] * 4) - Math.round(q.a[0] * 4) || p.a[1] - q.a[1]);
    for (let i = 0; i < thin.length;) {
      let j = i + 1;
      while (j < thin.length && Math.abs(thin[j].a[0] - thin[i].a[0]) < 0.3 && Math.abs(thin[j].b[0] - thin[i].b[0]) < 0.3 && thin[j].a[1] - thin[j - 1].a[1] <= (thin[j].w + thin[j - 1].w) / 2 + 0.15 && Math.abs((thin[j].b[1] - thin[j].a[1]) - (thin[i].b[1] - thin[i].a[1])) < 0.3) j++;
      if (j - i > 1) {
        const t0 = thin[i], t1 = thin[j - 1], th = t1.a[1] - t0.a[1] + (t0.w + t1.w) / 2;
        if (th >= 1.2 && th <= 4) { const ly = (t0.a[1] - t0.w / 2 + t1.a[1] + t1.w / 2) / 2, ry = (t0.b[1] - t0.w / 2 + t1.b[1] + t1.w / 2) / 2, x0 = t0.a[0], w = t0.b[0] - x0; beamList.push({ x0, x1: x0 + w, yAt: x => ly + (ry - ly) * (x - x0) / w }); }
      }
      i = j;
    }
  }
  // 곡선(붙임줄·이음줄). 피날레 PDF 가운데에는 곡선을 짧은 직선 수십 개로 펴서 그린 것도 있다(채운 다각형, 납작하고 가로로 긴 모양)
  const polyCurve = d => d.type.includes('f') && d.items.length >= 12 && d.items.every(i => i.op === 'l') && d.rect.width > 6 && d.rect.width > d.rect.height * 2.2 && d.rect.height < 30;
  // 299번: 곡선 양 끝(가장 왼쪽·오른쪽 점)의 높이 ly·ry — 높이가 다른 두 음을 잇는 비스듬한 이음줄은 테두리 위·아래만으로는 끝 음을 못 찾음(달빛항해 해금 9→10→11마디)
  const withEnds = d => { let l = null, r = null; for (const it of d.items) for (const q of it.op === 'l' ? [it.p, it.q] : it.op === 'c' ? [it.pts[0], it.pts[it.pts.length - 1]] : []) { if (!q) continue; if (!l || q[0] < l[0]) l = q; if (!r || q[0] > r[0]) r = q; }
    return l && r ? Object.assign({}, d.rect, { ly: l[1], ry: r[1] }) : d.rect; };
  const curves0 = [...fills.filter(d => d.items.some(i => i.op === 'c')).map(withEnds), ...drawings.filter(polyCurve).map(withEnds), ...tieRects,
    ...rects.filter(r => !tieRects.includes(r) && r.height <= 6 && r.width > 8 && looseTie(r)),   // 곡선 테두리 안 채움(폭이 조금 다른 붙임줄 채움)
    // 윈도 인쇄 Encore(소나기 새 판)는 붙임줄 반쪽의 채움을 사각형 명령이 아닌 선 4개 다각형으로 그린다 — 예전에는 곡선으로 보지 않아
    // 붙임줄이 통째로 빠짐(소나기 해금 파트보 91마디 점2분 화음 ⌒ 점2분 화음)
    // (폭 3pt 넘으면 — 짧은 붙임줄 반쪽은 6.5pt: 해금 파트보 161마디 ♪⌒♩.)
    ...fills.filter(d => d.items.length >= 4 && d.items.length <= 5 && d.items.every(i => i.op === 'l') && d.rect.height <= 6 && d.rect.width > 3 && looseTie(d.rect)).map(d => d.rect)];
  // doPDF: 긴 붙임줄을 반쪽 둘로 그린다(판놀음II 태평소 41→42마디). 끝과 끝이 맞닿은 같은 높이의 조각은 하나로 이어 본다
  const curves = [];
  for (const r of [...curves0].sort((a, b) => a.x0 - b.x0)) {
    // 이어지는 두 붙임줄(♩⌒𝅗𝅥.⌒♩.)은 가운데 음표 머리에서 만나므로, 맞닿는 자리에 악보 글자(머리)가 없을 때만 잇는다
    // 틈 없이 딱 맞닿고(0.4pt 안) 위·아래 끝이 같은 반쪽 둘은 근처 글자와 상관없이 잇는다 — 가운데 머리에서 만나는 두 붙임줄은 머리 폭만큼 틈이 있다
    // (소나기 신디 아랫줄 217마디: 아래 오선(신디2) 음표 머리가 맞닿는 자리 옆에 있어 잇지 못함)
    const prev = curves.find(c => c._chain && Math.abs(c.x1 - r.x0) < 1.5 && Math.abs((c.y0 + c.y1) / 2 - (r.y0 + r.y1) / 2) < 2.5 && r.height <= 6 && c.height <= 6
      && ((Math.abs(c.x1 - r.x0) < 0.4 && Math.min(Math.abs(c.y0 - r.y0), Math.abs(c.y1 - r.y1)) < 0.4 && Math.max(Math.abs(c.y0 - r.y0), Math.abs(c.y1 - r.y1)) < (c.width < 5 && r.width < 5 ? 1 : 0.4))
        || !glyphs.some(g => isMusicFont(g.font) && g.x0 - 4 < r.x0 && r.x0 < g.x1 + 4 && Math.abs(g.oy - (r.y0 + r.y1) / 2) < Math.min(14, (g.size || 20) * 0.6))));
    // (세로 기준을 글자 크기의 60%로: 빽빽한 총보(소나기 12pt 오선)에서 위 오선의 음표 머리(13pt 위)에 걸려 붙임줄 반쪽을 잇지 못하던 것 — 신디 79마디)
    if (prev) { if (r.x1 > prev.x1) prev.ry = r.ry; prev.x1 = Math.max(prev.x1, r.x1); prev.y0 = Math.min(prev.y0, r.y0); prev.y1 = Math.max(prev.y1, r.y1); prev.width = prev.x1 - prev.x0; prev.height = prev.y1 - prev.y0; }
    else curves.push({ x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1, width: r.width, height: r.height, _chain: true, ly: r.ly, ry: r.ry });
  }
  const thickH = drawings.filter(d => d.type === 's' && d.items.length === 1 && (d.width || 0) > 1.5 && d.rect.height < 0.2 && d.rect.width > 20).map(d => d.rect);
  const boxes = drawings.filter(d => d.type === 's' && ((d.items.length === 1 && d.items[0].op === 're') ||
  (d.items.length >= 4 && d.items.length <= 5 && d.items.every(i => i.op === 'l' && (Math.abs(i.p[0] - i.q[0]) < 0.1 || Math.abs(i.p[1] - i.q[1]) < 0.1)))) &&
  d.rect.width > 5 && d.rect.height > 5 && d.rect.height < 25).map(d => d.rect);
  const brackets = drawings.filter(d => d.type === 's' && d.items.length === 2 && d.items.every(i => i.op === 'l')).map(d => d.rect);
  const maestro = glyphs.filter(isMaestro);
  // 이 쪽의 보통 음표 머리 크기 (악보를 축소해 찍으면 글자 크기가 작아지므로 절대값 대신 비율로)
  const hs = maestro.filter(g => g.code === HEAD_FILLED || g.code === HEAD_HALF).map(g => g.size).sort((a, b) => a - b);
  // 온음표만 있는 쪽(판놀음II 마지막 쪽 109마디)은 온음표 크기로 — 없으면 20으로 보아 모두 꾸밈음이 되던 것
  const hw = hs.length ? hs : maestro.filter(g => g.code === HEAD_WHOLE).map(g => g.size).sort((a, b) => a - b);
  const normSize = hw.length ? hw[Math.floor(hw.length * 0.75)] : 20;
  const smallSize = normSize * 0.75;
  // 잇단음표 숫자: Finale은 굵은 기울임, Sibelius는 OpusText 글꼴의 작은 숫자 하나 (옆에 다른 글자가 붙어 있으면 템포 등 글자)
  const hSegs = drawings.filter(d => d.type === 's' && d.items.length <= 3).flatMap(d => d.items.filter(i => i.op === 'l' && Math.abs(i.p[0] - i.q[0]) > 3 && Math.abs(i.p[1] - i.q[1]) < 0.4 * Math.abs(i.p[0] - i.q[0])).map(i => ({ x0: Math.min(i.p[0], i.q[0]), x1: Math.max(i.p[0], i.q[0]), y0: Math.min(i.p[1], i.q[1]), y1: Math.max(i.p[1], i.q[1]) })));
  const bracketAround = g => { const ym = (g.y0 + g.y1) / 2, near = r => r.y1 > ym - 6 && r.y0 < ym + 6; return hSegs.some(r => near(r) && r.x1 <= g.x0 + 1 && r.x1 >= g.x0 - 8) && hSegs.some(r => near(r) && r.x0 >= g.x1 - 1 && r.x0 <= g.x1 + 8); };
  const lone = g => !glyphs.some(o => o !== g && Math.abs(o.oy - g.oy) < 1.5 && o.code > 32 && (Math.abs(o.x0 - g.x1) < 3 || Math.abs(g.x0 - o.x1) < 3));
  const tupletNums = glyphs.filter(g => ((g.code === 51 || g.code === 57) && (g.font.includes('BoldItal') || (/OpusText|Opus Text/.test(g.font) && g.size < normSize * 0.75 && lone(g))))
    // MuseScore 2 등: 기울임 글꼴의 작은 숫자 하나(3·4·5·6·7) — 4잇단(겹박자에서 셋 자리에 넷) 등도
    || ([51, 52, 53, 54, 55].includes(g.code) && /Italic|Oblique/i.test(g.font) && !MUSIC_FONT.test(g.font) && g.size < normSize * 0.75 && lone(g))
    // 보통 글꼴(Arial 등)의 작은 숫자 하나가 양옆 괄호 선 사이에 있으면 잇단음표 숫자 (한컴 PDF로 옮긴 피날레 악보)
    || ([51, 53, 54, 55].includes(g.code) && !MUSIC_FONT.test(g.font) && !/Italic|Oblique|BoldItal/i.test(g.font) && g.size < normSize * 0.75 && lone(g) && bracketAround(g) && (g.plainTup = true)));
  const runs = textRuns(glyphs);
  const segs = strokeSegs(drawings);
  const italicNums = glyphs.filter(g => !MUSIC_FONT.test(g.font) && isDigit(g.code) && g.size < 14);
  const sysNums = glyphs.filter(g => !MUSIC_FONT.test(g.font) && isDigit(g.code) && g.size < 20);
  const staffOf = y => {
  let best = null, bd = 1e9;
  staves.forEach((s, i) => { if (s.top - 45 <= y && y <= s.bottom + 45) { const dd = Math.abs(y - s.mid); if (dd < bd) { best = i; bd = dd; } } });
  return best;
  };
  // 오선 사이 음표 머리의 주인 오선: 가운데가 가장 가까운 오선(staffOf)이 기본이지만, 빽빽한 총보에서는 아래 오선의 높은 덧줄 음이
  // 위 오선 가운데에 더 가깝다(소나기 총보: 소금의 높은 음을 장고 줄 음으로 읽음). 머리와 오선 사이에 그려진 덧줄이 어느 쪽 오선으로 이어지는지로 가린다:
  // 이웃 오선 쪽으로는 덧줄이 빠짐없이 놓여 있고, 가까운 오선 쪽으로는 반도 없을 때만 이웃 오선 것으로 한다
  const ownerFix = new Map();
  if (staves.length > 1) {
    const sp0 = staves.map(t => (t.bottom - t.top) / 4).filter(v => v > 1).sort((a, b) => a - b), spM = sp0[sp0.length >> 1] || 0;
    let ledgers = drawings.ledgers || null;
    const getLedgers = () => {
      if (ledgers) return ledgers; ledgers = [];
      const inStaff = y => staves.some(t => t.top - 0.3 <= y && y <= t.bottom + 0.3);
      for (const d of drawings) { const r = d.rect; if (!r) continue;
        const horiz = d.type === 's' ? d.items.length === 1 && d.items[0].op === 'l' && r.height < 0.3 : (d.type === 'f' && d.items.length === 1 && d.items[0].op === 're' && r.height < spM * 0.3);
        if (!horiz || r.width < spM * 0.9 || r.width > spM * 4) continue;
        const y = (r.y0 + r.y1) / 2; if (!inStaff(y)) ledgers.push({ x0: r.x0, x1: r.x1, y });
      }
      return ledgers;
    };
    const support = (g, t, up) => {   // up: 머리가 오선 t 위쪽에 있음
      if (t.oneLine || t.lines.length !== 5) return [0, 0];
      const sp = (t.bottom - t.top) / 4, out = up ? t.top - g.oy : g.oy - t.bottom, n = Math.floor(out / sp + 0.25);
      if (n < 1) return [0, 0];
      const cx = (g.x0 + g.x1) / 2; let c = 0;
      for (let k = 1; k <= n; k++) { const y = up ? t.top - k * sp : t.bottom + k * sp; if (getLedgers().some(l => Math.abs(l.y - y) < sp * 0.22 && l.x0 - 1.5 <= cx && cx <= l.x1 + 1.5)) c++; }
      return [c, n];
    };
    const HEADS = new Set([HEAD_FILLED, HEAD_HALF, HEAD_WHOLE]);
    let vlsO = null;
    const ownStem = (g, up) => {   // up: 머리가 오선 t 위쪽(이웃은 위) → 제 오선 쪽 = 아래로 뻗은 기둥
      if (!vlsO) { vlsO = []; for (const d of drawings) { const r = d.rect; if (r && d.type === 's' && d.items.length === 1 && d.items[0].op === 'l' && r.width < 0.3 && r.height > spM * 2) vlsO.push(r); } }
      // 기둥은 머리 옆 끝에 붙는다(위로 뻗으면 오른쪽, 아래로 뻗으면 왼쪽) — 마디선과 헷갈리지 않게
      return vlsO.some(v => (up ? Math.abs(v.x0 - g.x0) < 1 && Math.abs(v.y0 - g.oy) < spM * 0.8 && v.y1 - g.oy > spM * 2 : Math.abs(v.x0 - g.x1) < 1 && Math.abs(v.y1 - g.oy) < spM * 0.8 && g.oy - v.y0 > spM * 2));
    };
    for (const g of maestro) {
      if (!HEADS.has(g.code)) continue;
      const i = staffOf(g.oy); if (i == null) continue; const t = staves[i];
      const up = g.oy < t.top, out = up ? t.top - g.oy : g.oy - t.bottom;
      if (out < spM * 0.3) {
        // 302번: 이웃 오선의 덧줄 음이 이 오선의 맨 아랫줄·맨 윗줄에 꼭 겹쳐 놓인 것(덧줄 셋 너머 칸 = 이 오선 바깥 줄) — 소나기 총보 244마디 대금 F6가
        // 소금 맨 아랫줄(E♭4)로, 228마디 소아쟁 낮은 음이 대아쟁 맨 윗줄로 읽혀 두 줄 모두 마디가 넘침. 이웃 오선 쪽 덧줄이 머리까지 빠짐없이(둘 이상) 있고,
        // 같은 자리에 다른 머리가 없고, 머리의 기둥이 이 오선 쪽으로 뻗지 않았을 때만 이웃 것
        // Encore는 덧줄을 글자로 찍어 이웃 오선 안에도 덧줄이 남음 → 덧줄 넷 넘는 음(소나기 238·240마디 대금 G6·A♭6 — 소금 오선 맨 아래 칸)도 바깥 줄에서 1.6칸 안이면
        // 같은 방법으로 가림(다른 악보 프로그램은 오선 안 덧줄을 덧줄로 세지 않아 바깥 줄 위 음만 해당)
        const onTop = g.oy < t.mid, dIn = onTop ? g.oy - t.top : t.bottom - g.oy;
        if (dIn > spM * 1.6 || t.oneLine || !t.lines || t.lines.length !== 5) continue;
        const j = onTop ? i - 1 : i + 1, o = staves[j]; if (!o) continue;
        const oOut = onTop ? g.oy - o.bottom : o.top - g.oy; if (oOut < 0 || oOut > 45) continue;
        const [co, no] = support(g, o, !onTop);
        if (no < 2 || co !== no || ownStem(g, onTop)) continue;
        if (maestro.some(h => h !== g && HEADS.has(h.code) && Math.abs(h.ox - g.ox) < 0.5 && Math.abs(h.oy - g.oy) < 0.5)) continue;
        ownerFix.set(g, j);
        // 같은 가로 자리에서 이 머리와 이웃 오선 사이에 있는 머리(화음의 다른 음)도 이웃 것 — 소나기 353·355마디 대금 F6·C6: C6 자리에 소금 덧줄(C4)도 그려져 있어
        // 덧줄로는 못 가림
        for (const h of maestro) if (h !== g && HEADS.has(h.code) && !ownerFix.has(h) && Math.abs(h.ox - g.ox) < 0.5 && (onTop ? h.oy < g.oy - 0.5 && h.oy > o.bottom + spM * 0.3 : h.oy > g.oy + 0.5 && h.oy < o.top - spM * 0.3) && staffOf(h.oy) === i) ownerFix.set(h, j);
        continue;
      }   // 오선 바로 밖 칸(덧줄 없이 적는 자리)이어도 이웃 오선의 덧줄이 머리까지 이어져 있으면 이웃 것
      const j = up ? i - 1 : i + 1, o = staves[j]; if (!o) continue;
      const oOut = up ? g.oy - o.bottom : o.top - g.oy; if (oOut < 0 || oOut > 45) continue;
      const [co, no] = support(g, o, !up), [cs, ns] = support(g, t, up);
      // 머리의 기둥이 이웃 오선 반대쪽(제 오선 쪽)으로 2칸 넘게 뻗어 있으면 옮기지 않는다(196번) — 소나기 신디 𝅗𝅥.의 덧줄 아랫음이 아래 오선(신디2) 16분음표의
      // 덧줄 머리와 같은 자리에 겹쳐, 그 덧줄을 근거로 신디2 음으로 옮겨져 둘째 𝅗𝅥.이 빠지던 것(221~223마디)
      // 454번: 이웃 쪽 덧줄은 둘 이상 빠짐없고 가까운 오선 쪽 덧줄은 하나라도 빠졌으면(이웃 덧줄이 우연히 그 자리에 하나 겹침 — 달빛항해 대금 50마디 끝 E♭6) 이웃 것
      const toO = no >= 1 && co === no && (cs * 2 < Math.max(ns, 1) || (no >= 2 && cs < ns));
      if (toO && g.code === HEAD_HALF && ownStem(g, up)) continue;
      if (toO) ownerFix.set(g, j);
    }
    // 옮긴 머리에 딸린 기호(임시표·점·아티큘레이션)도 같은 오선으로
    if (ownerFix.size) {
      const moved = [...ownerFix.keys()];
      const movedH = moved.filter(h => HEADS.has(h.code));
      for (const g of maestro) {
        if (ownerFix.has(g) || HEADS.has(g.code)) continue;
        const i = staffOf(g.oy); if (i == null) continue; const t = staves[i];
        if (t.top - 0.5 <= g.oy && g.oy <= t.bottom + 0.5) {
          // 302번: 옮긴 머리가 이 오선 바깥 줄 위·바로 밖이면 그 임시표(머리 왼쪽)·점(머리 오른쪽)은 오선 안에 있음 — 머리와 거의 같은 높이이고, 가로로 가장 가까운 머리가
          // 그 머리일 때만(소나기 234·236마디 대금 E♭6 ♩.: 셋째 덧줄 음의 점이 소금 맨 아랫줄에 찍혀 점이 빠지고 4분음표가 됨 — 처음부터)
          const isDot = g.code === DOT; if (!movedH.length || !(isDot || [98, 35, 110, 186, 220].includes(g.code))) continue;
          const near = h => Math.abs(h.oy - g.oy) < spM * 0.6 && (isDot ? g.x0 > h.x1 - 0.5 && g.x0 < h.x1 + spM * 2.6 : g.x1 < h.x0 + 0.5 && g.x1 > h.x0 - spM * 2.6);
          const h = movedH.find(h => staffOf(h.oy) === i && near(h));
          if (!h) continue;
          const dx = q => Math.max(q.x0 - g.x1, g.x0 - q.x1, 0);
          if (maestro.some(q => q !== h && HEADS.has(q.code) && !ownerFix.has(q) && near(q) && dx(q) <= dx(h))) continue;
          ownerFix.set(g, ownerFix.get(h));
          continue;
        }
        const h = moved.find(h => staffOf(h.oy) === i && Math.abs(h.oy - g.oy) < spM * 1.3 && g.x1 > h.x0 - spM * 2.6 && g.x0 < h.x1 + spM * 2.6);
        if (h) ownerFix.set(g, ownerFix.get(h));
      }
    }
    // 454번: 두 오선 사이에 적힌 악센트·스타카토·테누토·트레몰로는 가까운 오선이 아니라 그 가로 자리 음(머리·기둥·오선을 합친 자리)이 더 가까운 오선의 것 —
    // 빽빽한 총보에서 윗오선 낮은 음 아래의 >가 아래 오선 것으로 가 빠지던 것(남도아리랑 18현 81~93마디, 달빛항해 소금 33마디)
    if (staves.length > 1 && spM) {
      const heads = maestro.filter(h => HEADS.has(h.code) && h.size >= smallSize), mid = g => (g.x0 + g.x1) / 2, RESTS = new Set([REST_Q, REST_8, REST_16, REST_32, REST_HALF, REST_WHOLE]), UPS = new Set([249, 138, 94, 171]), DNS = new Set([223, 137, 216]), artC = new Set([ACCENT, 249, 223, 137, 138, 94, 171, 216, 46, 45, TREMOLO3, 64, 65]);
      let vl = null; const own = h => ownerFix.has(h) ? ownerFix.get(h) : staffOf(h.oy);
      for (const g of maestro) {
        if (!artC.has(g.code) || ownerFix.has(g)) continue;
        const y = g.code === 46 ? g.oy : g.oy - g.size * 0.13, i = staffOf(g.oy); if (i == null) continue; const t = staves[i];
        if (y > t.top - spM * 0.4 && y < t.bottom + spM * 0.4) continue;
        if (g.code === 46) {   // 점음표의 점은 그 머리의 오선 것 — 붙임줄을 피해 반 칸 위에 찍은 점이 위 오선에 더 가까우면 위 줄로 갔던 것(소나기 대금 151마디)
          let bh = null, bd = 1e9; for (const h of heads) { const dx = g.x0 - h.x1, dy = Math.abs(h.oy - g.oy); if (dx > -0.5 && dx < spM * 1.6 && dy < spM * 0.7 && dx + dy < bd) { bd = dx + dy; bh = h; } }
          if (bh) { const k = own(bh); if (k != null && k !== i) ownerFix.set(g, k); continue; }
        }
        if (g.code === 46 && maestro.some(h => (HEADS.has(h.code) || RESTS.has(h.code)) && Math.abs(h.oy - g.oy) < spM * 1.2 && g.x0 > h.x1 - 0.5 && g.x0 < h.x1 + spM * 3)) continue;   // 점음표·점쉼표의 점
        const j = y < t.top ? i - 1 : i + 1, o = staves[j]; if (!o || (y < t.top ? y < o.bottom : y > o.top)) continue;
        if (!vl) { vl = []; for (const d of drawings) { const r = d.rect; if (r && d.type === 's' && d.items.length === 1 && d.items[0].op === 'l' && r.width < 0.3 && r.height > spM * 2 && r.height < spM * 12) vl.push(r); } }
        const tr = g.code === TREMOLO3 || g.code === 64 || g.code === 65, side = UPS.has(g.code) ? 1 : DNS.has(g.code) ? -1 : 0;   // 묶인 표시는 모양으로 음 위에 적은 것(249·138·94·171)·아래에 적은 것(223·137·216)을 앎
        const near = heads.filter(h => Math.abs(mid(h) - mid(g)) < (g.code === 46 ? spM : tr ? 8 : 5) && (!side || (side > 0 ? h.oy > y : h.oy < y)));
        const dist = (k, s) => { const hs = near.filter(h => own(h) === k); if (!hs.length) return 1e9; let a = s.top, b = s.bottom;
          for (const h of hs) { a = Math.min(a, h.oy); b = Math.max(b, h.oy); for (const v of vl) if (v.x0 > h.x0 - 1 && v.x0 < h.x1 + 1 && v.y0 - 2 < h.oy && h.oy < v.y1 + 2) { a = Math.min(a, v.y0); b = Math.max(b, v.y1); } }
          return y < a ? a - y : y > b ? y - b : 0; };
        const dj = dist(j, o); if (dj > spM * 5) continue;
        if (dj < dist(i, t) - spM * 0.3) ownerFix.set(g, j);
      }
    }
  }
  const ownerOf = g => ownerFix.has(g) ? ownerFix.get(g) : staffOf(g.oy);
  // 템포 표시 → 바로 아래 단
  const pageMarks = findTempoMarks(glyphs).map(mk => {
  const below = staves.map((s, i) => [i, s.top - mk.y]).filter(([, d]) => d > -5 && d < 90).sort((a, b) => a[1] - b[1]);
  return below.length ? { ...mk, staff: below[0][0], page: pi } : null;
  }).filter(Boolean);

  // 오선별 악보 기호 (staffOf를 오선마다 다시 돌리지 않게)
  let byStaff = null;
  const sgOf = si => { if (!byStaff) { byStaff = new Map(); for (const g of maestro) { const k = ownerOf(g); if (k == null) continue; if (!byStaff.has(k)) byStaff.set(k, []); byStaff.get(k).push(g); } } return byStaff.get(si) || []; };
  // 잇단음표 숫자의 괄호와 주인 오선 (쪽마다 숫자 하나에 한 번)
  const TUP = new Map();
  const tupInfo = t => {
    let r = TUP.get(t); if (r) return r;
    // 454번: 다른 숫자의 괄호 반쪽(그 숫자 바로 옆에서 시작·끝나는 선)은 이 숫자의 괄호가 아님(월광 모듬북 파트보 100마디 — 빔 아래 3이 아래 오선 괄호와 겹침)
    const halfOfOther = b => tupletNums.some(o => o !== t && Math.abs((b.y0 + b.y1) / 2 - cy(o)) < 5 && ((b.x0 >= o.x1 - 1 && b.x0 <= o.x1 + 5) || (b.x1 <= o.x0 + 1 && b.x1 >= o.x0 - 5)));
    let br = brackets.find(b => b.x0 - 2 <= cx(t) && cx(t) <= b.x1 + 2 && Math.abs((b.y0 + b.y1) / 2 - cy(t)) < 8 && !halfOfOther(b));
    if (!br) {
      // 괄호가 숫자 양쪽으로 끊겨 그려진 경우: 숫자 왼쪽에서 끝나는 가로선 + 오른쪽에서 시작하는 가로선
      const slope = t.plainTup ? 0.4 : 0.12;   // 보통 글꼴 숫자(한컴 PDF)의 괄호는 빔을 따라 많이 기울기도
      const hz = segs.filter(q => Math.abs(q.y1 - q.y0) < Math.max(0.3, (q.x1 - q.x0) * slope) && q.x1 - q.x0 > 2 && Math.abs(q.y0 - cy(t)) < 8);   // 기울어진 괄호(빔을 따라 비스듬히)도
      const Ls = hz.filter(q => q.x1 <= t.x0 + 2 && q.x1 >= t.x0 - 8).sort((a, b) => b.x1 - a.x1);
      const RsOf = L => hz.filter(q => q.x0 >= t.x1 - 2 && q.x0 <= t.x1 + 8 && (!L || (t.plainTup ? Math.abs(q.y0 - L.y1) < 2 : Math.abs(q.y0 - L.y0) < 1.5))).sort((a, b) => a.x0 - b.x0);
      let L = Ls[0], R = RsOf(L)[0];
      // 454번: 위·아래로 바짝 붙은 두 괄호(프론티어 피아노 15마디: 윗오선 아래 괄호와 아랫오선 위 괄호가 7pt 사이)에서는 숫자 높이에 가장 가깝고 숫자가 한가운데 오는 짝
      if (Ls.length > 1 || (L && RsOf(L).length > 1)) {
        let bs = null;
        for (const l of Ls) for (const r of RsOf(l)) { const c = Math.abs((l.y1 + r.y0) / 2 - cy(t)) + Math.abs((l.x0 + r.x1) / 2 - cx(t)); if (!bs || c < bs.c - 0.5) bs = { c, l, r }; }
        if (bs) { L = bs.l; R = bs.r; }
      }
      const cost = (l, r) => Math.abs((l.y1 + r.y0) / 2 - cy(t)) + Math.abs((l.x0 + r.x1) / 2 - cx(t));
      let bc = 1e9;
      if (L && R) { br = { x0: L.x0, x1: R.x1, yl: L.y0, yr: R.y1, pw: L.x1 - L.x0 }; bc = cost(L, R); }
      if (bc > 1.5) {
        // 많이 기운 괄호(위·아래 성부 괄호가 빔을 따라 비스듬히): 숫자 양옆 선분이 한 직선으로 이어질 때만 (달빛항해 136마디)
        // 454번: 곧은 괄호를 찾았어도 숫자 높이와 어긋나고 비스듬한 쪽이 더 꼭 맞으면 그것 — 위 오선 아래의 곧은 괄호와 이 오선 위의 비스듬한 괄호가 겹친 곳(달빛항해 총보 대금 130마디)
        const sl = segs.filter(q => q.x1 - q.x0 > 4 && Math.abs(q.y1 - q.y0) <= (q.x1 - q.x0) * 0.4);   // 짧고 비스듬한 괄호 토막(프론티어 Piano 93마디: 4.7pt, 기울기 0.34)도 — 한 직선으로 이어질 때만(196번)
        const yAt = (q, x) => q.y0 + (q.y1 - q.y0) * (x - q.x0) / (q.x1 - q.x0);
        const L2 = sl.filter(q => q.x1 <= t.x0 + 2 && q.x1 >= t.x0 - 8 && Math.abs(q.y1 - cy(t)) < 6);
        for (const l of L2) {
          // 454번: 기울기 차는 토막이 짧을수록 너그럽게(좌표가 0.24pt 눈금으로 반올림된 PDF — 남도아리랑 양금 91·95마디: 8pt 토막의 기울기가 0.03 넘게 어긋남)
          for (const r of sl) {
            if (!(r.x0 >= t.x1 - 2 && r.x0 <= t.x1 + 8 && Math.abs(r.y0 - cy(t)) < 6 && Math.abs(yAt(l, r.x0) - r.y0) < 1.5 && Math.abs((r.y1 - r.y0) / (r.x1 - r.x0) - (l.y1 - l.y0) / (l.x1 - l.x0)) < 0.03 + 0.5 / Math.min(r.x1 - r.x0, l.x1 - l.x0))) continue;
            const c = cost(l, r); if (c < bc - 1) { br = { x0: l.x0, x1: r.x1, yl: l.y0, yr: r.y1 }; bc = c; }
          }
        }
      }
    }
    let own = null;
    if (staves.length > 1) {
      const HEADS = [HEAD_FILLED, HEAD_HALF, HEAD_WHOLE], hd = maestro.filter(g => HEADS.includes(g.code) && g.size >= smallSize), y = cy(t), by = new Map();
      const stemOf = g => layout.vls.filter(v => g.x0 - 1.2 <= v[0] && v[0] <= g.x1 + 1.2 && (Math.abs(v[1] - g.oy) < 3.5 || Math.abs(v[2] - g.oy) < 3.5) && v[2] - v[1] < 60);
      const put = (g, d) => { const k = ownerOf(g); if (k == null) return; if (!by.has(k)) by.set(k, []); by.get(k).push(d); };
      if (br && br.yl != null) {
        // 괄호 양 끝의 짧은 갈고리는 음표 쪽을 향한다: 갈고리가 위로 뻗으면 음표가 위(괄호가 음표 아래), 아래로 뻗으면 음표가 아래
        const hook = (x, yb) => { let h = 0; for (const q of [...segs, ...layout.vls.map(v => ({ x0: v[0], x1: v[0], y0: v[1], y1: v[2] }))]) { const ya = Math.min(q.y0, q.y1), yz = Math.max(q.y0, q.y1); if (Math.abs(q.x0 - x) > 0.7 || Math.abs(q.x1 - x) > 0.7 || yz - ya < 0.8 || yz - ya > 9) continue; if (Math.abs(yz - yb) < 0.8 && ya < yb - 0.8) h--; else if (Math.abs(ya - yb) < 0.8 && yz > yb + 0.8) h++; } return Math.sign(h); };
        const dir = hook(br.x0, br.yl) + hook(br.x1, br.yr);
        const inR = g => cx(g) >= br.x0 - 4 && cx(g) <= br.x1 + 4;
        if (dir) for (const g of hd) {
          if (!inR(g) || (dir < 0 ? g.oy > y : g.oy < y)) continue;
          const d = Math.min(Math.abs(g.oy - y), ...stemOf(g).map(v => Math.min(Math.abs(v[1] - y), Math.abs(v[2] - y))));
          if (d < 45) put(g, d);
        }
        // 갈고리가 하나도 없고 짧은(제 길이의 셋보다 좁은 틈으로 이어지는) 선이 줄지어 있으면 괄호가 아니라 점선(옥타브 표시 등) — 월광 대금 파트보 106마디: 빔 아래 숫자 3이 점선과 겹쳐 셋잇단을 못 읽음
        if (!dir && !by.size) { const w = br.pw || 0; if (w > 0 && w < 6 && segs.filter(q => Math.abs(q.y0 - q.y1) < 0.2 && Math.abs(q.y0 - br.yl) < 0.3 && Math.abs(q.x1 - q.x0 - w) < 0.3).length >= 4) br = null; }
      }
      if (!br) {
        // 괄호 없는 숫자: 숫자 바로 옆 빔에 기둥이 닿은 음표의 오선 — 두 오선 사이의 빔이 위 오선 가운데에 더 가까워 셋잇단을 못 읽던 것(달빛항해 해금 130마디 윗성부)
        // 두 오선의 숫자가 위아래로 바짝 붙어 있으면(소금 아래 3, 대금 위 3) 위 숫자는 위쪽 빔, 아래 숫자는 아래쪽 빔
        const pair = tupletNums.find(o => o !== t && Math.abs(cx(o) - cx(t)) < 10 && Math.abs(o.oy - t.oy) < 16 && Math.abs(o.oy - t.oy) > 0.5), side = pair ? Math.sign(t.oy - pair.oy) : 0;
        const b = beamList.filter(b => b.x0 - 2 <= cx(t) && cx(t) <= b.x1 + 2 && (!side || (b.yAt(cx(t)) - y) * side > -2)).map(b => ({ b, d: Math.abs(b.yAt(cx(t)) - y) })).sort((p, q) => p.d - q.d)[0];
        if (b && b.d < 16) for (const g of hd) {
          if (g.x1 < b.b.x0 - 1.5 || g.x0 > b.b.x1 + 1.5) continue;
          if (stemOf(g).some(v => b.b.x0 - 0.6 <= v[0] && v[0] <= b.b.x1 + 0.6 && (v[1] < g.oy - 4 ? Math.abs(v[1] - b.b.yAt(v[0])) < 3 : Math.abs(v[2] - b.b.yAt(v[0])) < 3))) put(g, 0);
        }
      }
      const s = [...by].map(([k, a]) => [k, a.reduce((p, q) => p + q, 0) / a.length, a.length]).sort((a, b) => a[1] - b[1] || b[2] - a[2]);
      if (s.length) own = s[0][0];
    }
    TUP.set(t, r = { br, own });
    return r;
  };
  const v = { fills, rects, mrRects, flatPolys, tieRects, beamList, curves, thickH, boxes, brackets, maestro, normSize, smallSize, tupletNums, tupInfo, runs, segs, italicNums, sysNums, staffOf, pageMarks, sgOf, dynC: {} };
  PAGE_PREP.set(pg, { layout, v });
  return v;
}

export function parseScore(pages, opts = {}) {
  const lineSel = opts.line ?? null;
  const LA = opts.layouts || (lineSel != null ? assignLines(pages).layouts : null);
  const measures = [];
  const systemNumbers = [];
  const tempoMarks = [];
  let pendingTimesig = null, pendingTwoBar = false, prevRightDouble = false;
  const pendingTie = {};
  let pendingSlur = null;   // 299번: 단 끝까지 가는 이음줄의 시작 음 — 다음 단 첫머리에서 들어오는 곡선의 끝 음과 잇는다(MusicXML 내보내기용)
  let scanned = 0, maestroCount = 0;
  const marks = [];       // 셈여림·템포 변화 (마디 인덱스 + 마디 안 위치)
  const softCand = [];    // 333번: 마디선일 수도 있는 세로 물결선
  const codaSigns = [];
  const lineState = { clef: 30, key: {}, pitched: false };   // 음높이용: 직전 단의 음자리표와 조표
  let curTs = null; const sysState = new Map();
  let sysBase = 0, lastSysG = null;   // 308번: 쪽을 넘어 센 단 번호, 이 줄이 마지막으로 있던 단
  // 308번: 줄의 첫 오선이 단 가운데서 시작해 음자리표·조표·박자표가 없으면(파트보 큰보표의 아래 오선을 앞 마디에서 숨긴 것 — 홀로아리랑 25현가야금·건반)
  // 음자리표는 그 줄의 다음 오선 것, 조표·박자는 같은 단 첫 오선의 줄을 먼저 읽어 그 단 것으로 시작. 전에는 4/4·조표 없음·타악으로 읽어 마디마다 경고
  if (lineSel != null && LA && !opts._probe) {
    const seen = [];
    for (let pi = 0; pi < LA.length && seen.length < 2; pi++) { const L = LA[pi]; if (L.lineOf) L.lineOf.forEach((k, si) => { if (k === lineSel && seen.length < 2) seen.push([pi, L, si]); }); }
    if (seen.length) { const [p0, L0, s0] = seen[0], sys0 = L0.systems[L0.sysOf[s0]], top = sys0[0];   // late: 앞 단들은 이 단보다 오선이 적음(이 줄을 숨김)
      const mid = L0.clefs[s0] !== 'pitched' && L0.staves[s0].x0 > Math.min(...sys0.map(i => L0.staves[i].x0)) + 30;
      // 첫 단에서 숨긴 줄(건반 파트보 아래 오선 1~9마디): 박자표는 첫 단에만 있어 4/4로 읽었음
      const late = (p0 > 0 || L0.sysOf[s0] > 0) && !LA.slice(0, p0 + 1).some((L, pi) => L.systems.some((g, k) => (pi < p0 || k < L0.sysOf[s0]) && g.length === sys0.length));
      if ((mid || late) && top !== s0 && L0.lineOf[top] != null) {
        const s1 = seen[1]; if (mid && s1 && s1[1].clefs[s1[2]] === 'pitched' && s1[1].clefBase && s1[1].clefBase[s1[2]] != null) { lineState.clef = s1[1].clefBase[s1[2]]; lineState.pitched = true; }
        const pr = parseScore(pages, { ...opts, line: L0.lineOf[top], layouts: LA, _probe: true }).sysState.get(p0 + ':' + L0.sysOf[s0]);
        if (pr) { lineState.key = { ...pr.key }; if (pr.ts) pendingTimesig = pr.ts; }
      } }
  }
  let curPage = null;

  pages.forEach((pg, pi) => {
    const { glyphs, drawings } = pg;
    const layout = LA ? LA[pi] : pageLayout(pg);
    const staves = layout.staves;
    // 278번: 고른 줄이 이 쪽에 없으면(총보에서 한 줄 읽기) 쪽 준비 복사·세로선·큰 박자표를 건너뜀 — 오선 차례가 모두 건너뛰므로 결과는 같음
    if (!staves.some((s, si) => lineSel != null ? layout.lineOf[si] === lineSel : layout.posOf[si] === 0)) {
      maestroCount += pagePrepV(pg, layout, pi).maestro.length;
      if (!staves.length) scanned++;
      return;
    }
    const vls = layout.vls;
    // 잇지 않은 긴 세로선 중 vls에 없는 것 — 쪽·배치마다 한 번(278번: 예전에는 줄마다·오선마다 다시 셈, 읽기만 하므로 결과는 같음)
    let vlsExtra = VLS_EXTRA.get(pg);
    if (!vlsExtra || vlsExtra.layout !== layout) {
      const vlsRaw = [];
      for (const d of pg.drawings) if (d.type === 's') for (const it of d.items) if (it.op === 'l' && Math.abs(it.p[0] - it.q[0]) < 0.1 && Math.abs(it.p[1] - it.q[1]) > 20) vlsRaw.push([it.p[0], Math.min(it.p[1], it.q[1]), Math.max(it.p[1], it.q[1]), d.width || 0, !!d.stem, it.cut || 0]);
      VLS_EXTRA.set(pg, vlsExtra = { layout, list: vlsRaw.filter(v => !vls.some(w => w[0] === v[0] && w[1] === v[1] && w[2] === v[2])) });
    }
    const sysOf = i => (i == null ? -1 : layout.sysOf[i]);
    const sysTop = si => staves[layout.systems[layout.sysOf[si]][0]];
    const { fills, rects, mrRects, flatPolys, tieRects, beamList, curves, thickH, boxes, brackets, maestro, normSize, smallSize, tupletNums, tupInfo, runs, segs, italicNums, sysNums, staffOf, pageMarks, sgOf, dynC } = pagePrep(pg, layout, pi);
    maestroCount += maestro.length;
    if (!staves.length) { scanned++; return; }

    // 8va 구간: 글자 바로 아래 오선, 글자부터 점선 끝까지
    const ottSpans = () => {
      if (dynC.ott) return dynC.ott;
      const out = dynC.ott = [];
      for (const g of maestro) {
        if (g.code !== 195 || g.size < smallSize || /Text|Special|Chords|Percussion|Metronome|Opus/i.test(g.font)) continue;
        let k = null; staves.forEach((s, i) => { const sp = (s.bottom - s.top) / 4 || 2.5; if (s.top - g.oy > -sp * 1.5 && s.top - g.oy < sp * 16 && s.lines && s.lines.length === 5 && (k == null || s.top < staves[k].top)) k = i; });
        if (k == null) continue;
        const sp = (staves[k].bottom - staves[k].top) / 4, y = g.oy - g.size * 0.085;
        const ds = pg.drawings.filter(d => d.rect && d.rect.y1 - d.rect.y0 < sp * 0.5 && d.rect.x1 > g.x0 && Math.abs((d.rect.y0 + d.rect.y1) / 2 - y) < g.size * 0.19).sort((a, b) => a.rect.x0 - b.rect.x0);
        let end = g.x1, n = 0, dy = null;
        for (const d of ds) { const ym = (d.rect.y0 + d.rect.y1) / 2; if (d.rect.x1 <= end || (dy != null && Math.abs(ym - dy) > 0.6)) continue; dy = ym; if (d.rect.x0 - end > (n ? g.size : g.size * 1.6)) break; end = d.rect.x1; n++; }
        if (n) { const hk = pg.drawings.find(d => d.rect && d.rect.x1 - d.rect.x0 < 1 && d.rect.y1 - d.rect.y0 > 0.8 && d.rect.y1 - d.rect.y0 < sp * 3 && Math.abs(d.rect.y0 - dy) < 1 && d.rect.x0 > end - 1 && d.rect.x0 < end + g.size * 0.6); if (hk) end = Math.max(end, hk.rect.x0); }   // 끝 갈고리
        if (n) out.push({ si: k, x0: g.x0 - sp * 1.5, x1: end + sp });   // 점선이 없는 글자('(12현은 8va Up)' 같은 말, 어디까지인지 적지 않은 것)는 그대로 둠
      }
      return out;
    };

    curPage = { sg: maestro, all: pg.glyphs, runs, segs, staffOf, sysOf, sysTop, smallSize, normSize, staves, sgOf, dynC };
    // 큰 박자표 (Sibelius 등 '단 위에 크게' 쓰는 박자표): 오선 밖, 오선 높이보다 훨씬 큰 숫자를 위아래로 쌓은 것.
    // 바로 아래 오선이 속한 단의 모든 오선에 적용한다
    const bigTs = (() => {
      const hs = staves.map(t => t.bottom - t.top).sort((a, b) => a - b), sh = hs[hs.length >> 1] || 0;
      const inStaff = g => staves.some(t => t.top - 2 <= g.oy && g.oy <= t.bottom + 2);
      const dg = glyphs.filter(g => isDigit(g.code) && g.size > sh * 1.3 && !inStaff(g)).sort((a, b) => a.ox - b.ox);
      const runs2 = [];
      for (const g of dg) { const r = runs2.find(r => { const p = r[r.length - 1]; return Math.abs(p.oy - g.oy) < 1 && g.ox - p.ox < g.size * 0.75 && g.ox > p.ox; }); if (r) r.push(g); else runs2.push([g]); }
      const out = [];
      for (const a of runs2) for (const b of runs2) {
        if (a === b) continue;
        const ax = (a[0].ox + a[a.length - 1].ox) / 2, bx = (b[0].ox + b[b.length - 1].ox) / 2, dy = b[0].oy - a[0].oy;
        if (Math.abs(ax - bx) > a[0].size * 0.4 || dy < a[0].size * 0.3 || dy > a[0].size * 0.8) continue;
        const below = staves.map((t, i) => [t, i]).filter(([t]) => t.top > b[0].oy - 2).sort((p, q) => p[0].top - q[0].top)[0];
        if (!below || below[0].top - b[0].oy > a[0].size * 2) continue;
        out.push({ x: Math.min(a[0].x0, b[0].x0), x1: Math.max(a[a.length - 1].x1, b[b.length - 1].x1), sys: sysOf(below[1]),
          ts: [+a.map(g => g.code - 48).join(''), +b.map(g => g.code - 48).join('')] });
      }
      return out;
    })();
    staves.forEach((st, si) => {
      if (lineSel != null && layout.lineOf[si] !== lineSel) return;
      // 총보가 아닌데 한 단에 오선이 여러 개면(선택 없이 읽을 때) 단의 첫 오선만
      if (lineSel == null && layout.posOf[si] !== 0) return;
      const sg = sgOf(si);
      const tst = sysTop(si);
      const cand = sysNums.filter(g => tst.top - 25 < g.oy && g.oy < tst.top && g.ox < st.x0 + 25 && g.ox > st.x0 - 15).sort((a, b) => a.ox - b.ox);
      // 숫자 묶음이 여럿이면(쪽 번호 등) 오선에 가장 가까운 묶음
      const numRuns = [];
      for (const g of cand) { const r = numRuns.find(r => { const p = r[r.length - 1]; return p.font === g.font && Math.abs(p.oy - g.oy) < 1 && g.x0 - p.x1 < 3 && g.x0 - p.x1 > -1; }); if (r) r.push(g); else numRuns.push([g]); }
      numRuns.sort((a, b) => b[0].oy - a[0].oy || a[0].ox - b[0].ox);
      const nums = numRuns.length && numRuns[0][0].ox <= st.x0 + 10 ? numRuns[0] : [];
      if (nums.length) { const last = nums[nums.length - 1]; if (glyphs.some(g => !isDigit(g.code) && g.code > 32 && !isMusicFont(g.font) && Math.abs(g.oy - last.oy) < 2 && g.x0 - last.x1 > -0.5 && g.x0 - last.x1 < 3)) nums.length = 0; }
      // '♩ = 150' 같은 빠르기 숫자는 마디 번호가 아님
      if (nums.length) { const f0 = nums[0]; if (glyphs.some(g => g.code === 61 && !isMusicFont(g.font) && Math.abs(g.oy - f0.oy) < 2 && f0.x0 - g.x1 > -0.5 && f0.x0 - g.x1 < 14)) nums.length = 0; }
      if (nums.length) systemNumbers.push([measures.length, +nums.map(g => String.fromCharCode(g.code)).join('')]);
      // 308번: 단 가운데서 시작하는 오선(파트보 큰보표의 아래 오선을 앞 마디에서 숨긴 것 — 홀로아리랑 25현가야금·건반 파트보 10마디):
      // 단 첫 오선의 인쇄 번호 + 그 오선에서 이 오선 시작 앞까지의 마디선 수. 전에는 번호 없이 1마디부터 세어 뒤가 모두 밀렸음
      else if (tst !== st && st.x0 > tst.x0 + 30) {
        const c0 = sysNums.filter(g => tst.top - 25 < g.oy && g.oy < tst.top && g.ox < tst.x0 + 10 && g.ox > tst.x0 - 15).sort((a, b) => b.oy - a.oy || a.ox - b.ox);
        const run = c0.length ? c0.filter(g => Math.abs(g.oy - c0[0].oy) < 1).sort((a, b) => a.ox - b.ox) : [];
        if (run.length && run.length <= 4 && run.every((g, k) => !k || (g.x0 - run[k - 1].x1 < 3 && g.x0 - run[k - 1].x1 > -1))) {
          const xs = [...new Set(vls.filter(v => !v[4] && Math.abs(v[1] - tst.top) < 1.5 && v[2] >= tst.bottom - 1.5 && v[0] > tst.x0 + 8 && v[0] < st.x0 + 2).map(v => v[0]))].sort((a, b) => a - b);
          let n = 0, px = -1e9; for (const x of xs) { if (x - px > 6) n++; px = x; }
          systemNumbers.push([measures.length, +run.map(g => String.fromCharCode(g.code)).join('') + n]);
        }
      }

      // 음표 머리에 붙은 세로선은 기둥 (작은 오선에서 기둥 길이가 오선 높이와 거의 같을 때)
      const stemHeads = sg.filter(g => g.code === HEAD_FILLED || g.code === HEAD_HALF);
      const touchesHead = v => !(Math.abs(v[1] - st.top) < 0.15 && Math.abs(v[2] - st.bottom) < 0.15) && stemHeads.some(g => g.x0 - 0.8 <= v[0] && v[0] <= g.x1 + 0.8 && (Math.abs(g.oy - v[1]) < 2.5 || Math.abs(g.oy - v[2]) < 2.5));
      // 줄이 2~4개인 타악 오선(피날레): 마디선이 오선 위·아래로 같은 만큼(3~9pt) 삐져나오게 그려짐
      const shortBar = v => st.lines && st.lines.length > 1 && st.lines.length < 5 && !st.oneLine && v[1] < st.top - 3 && v[1] > st.top - 9 && v[2] > st.bottom + 3 && v[2] < st.bottom + 9 && Math.abs((st.top - v[1]) - (v[2] - st.bottom)) < 1;
      // 큰보표 마디선을 토막으로 그렸는데 오선이 작아 이은 선이 짧은 경우(소나기 총보 가야금·신디 윗오선, 오선 높이 12pt):
      // 이 오선 맨 윗줄에서 시작해 아래 오선 안에서 끝나고, 같은 자리 다른 토막이 아래 오선 맨 아랫줄까지 이어짐
      const gsBar = v => !v[4] && Math.abs(v[1] - st.top) < 0.6 && v[2] > st.bottom + 3 && staves.some((o, oi) => oi !== si && o.top > st.bottom && v[2] >= o.top - 0.5 && v[2] < o.bottom
        && vls.some(w => w !== v && !w[4] && Math.abs(w[0] - v[0]) < 0.3 && w[1] <= v[2] + 0.5 && w[1] > v[1] && Math.abs(w[2] - o.bottom) < 1.5));
      // 445번: 마디선이 앞 음의 머리에 바짝 붙은 곳(달빛항해 거문고 57마디: 맨 윗줄 음, 틈 0.1pt) — 그 머리에 제 기둥이 따로 있고, 이 오선의 다른 마디선 둘 이상과 위아래 끝이 꼭 같으면 기둥이 아니라 마디선
      const headsAt = v => stemHeads.filter(g => g.x0 - 0.8 <= v[0] && v[0] <= g.x1 + 0.8 && (Math.abs(g.oy - v[1]) < 2.5 || Math.abs(g.oy - v[2]) < 2.5));
      const ownStem = (g, v) => vls.some(w => w !== v && !w[4] && Math.abs(w[0] - v[0]) > 2 && g.x0 - 0.8 <= w[0] && w[0] <= g.x1 + 0.8 && w[2] - w[1] > 8 && (Math.abs(g.oy - w[1]) < 2.5 || Math.abs(g.oy - w[2]) < 2.5));
      const tightBar = v => !v[4] && Math.abs(v[1] - st.top) < 0.6 && Math.abs(v[2] - st.bottom) < 0.6 && touchesHead(v) && headsAt(v).every(g => ownStem(g, v))
        && vls.filter(w => w !== v && !w[4] && Math.abs(w[0] - v[0]) > 6 && w[0] > st.x0 && w[0] < st.x1 + 1 && Math.abs(w[1] - v[1]) < 0.1 && Math.abs(w[2] - v[2]) < 0.1 && Math.abs((w[3] || 0) - (v[3] || 0)) < 0.1 && !touchesHead(w)).length >= 2;
      // 322번: ScoreWorks가 만든 고른 악기 PDF는 총보의 긴 마디선을 띠 끝에서 자름(v[5]) — 오선을 위아래로 다 덮으면 마디선
      // 455번: (1) 잘린 선이라도 가운데에 이 오선의 머리가 붙어 있으면 두 오선에 걸친 화음 기둥 — 달빛항해 가야금 윗줄만 뽑은 PDF 40마디가 여섯 마디로 갈라졌음
      //         (2) 마디선을 오선마다 토막으로 그린 총보(방황)는 띠 끝에서 잘린 토막이 너무 짧아 버려지고 '잘린 선'으로 보지 않았음 → 머리 없이 두 토막 넘게 이어져 오선을 다 덮는 선이면 마디선
      const hasStem = (g, v) => vls.some(w => w !== v && Math.abs(w[0] - v[0]) > 0.4 && w[1] <= g.oy + 1.5 && w[2] >= g.oy - 1.5 && g.x0 - 0.8 <= w[0] && w[0] <= g.x1 + 0.8);   // 제 기둥이 따로 있는 머리(마디선에 바짝 붙은 마지막 음 — 월광 가야금 197마디)는 셈하지 않음
      const midHead = v => stemHeads.some(g => g.x0 - 0.8 <= v[0] && v[0] <= g.x1 + 0.8 && g.oy > v[1] - 2.5 && g.oy < v[2] + 2.5 && !hasStem(g, v));
      //         (3) 잘리지 않은 쪽 끝은 이 오선의 맨 윗줄·맨 아랫줄이어야 함(아래 오선 음에서 올라와 이 오선 위 빔에 닿는 기둥은 마디선이 아님)
      const endTol = st.oneLine || (st.lines && st.lines.length < 5) ? 9.5 : 0.6;
      const covers = v => st.oneLine ? v[1] <= st.mid + 1.5 && v[2] >= st.mid - 1.5 && v[2] - v[1] > 8 : v[1] <= st.top + 1.2 && v[2] >= st.bottom - 1.2;   // 한 줄 오선은 위아래 끝(top·bottom)이 어림값이라 줄 자리로(프론티어 장구+대금)
      //         (4) 이 오선의 마디선이 위아래 모두 잘려 있으면(가운데 악기) 한쪽만 잘린 선은 아래 오선 음에서 올라와 윗줄 빔에 닿는 기둥(월광 가야금 윗줄 160마디 — 빔이 오선 맨 윗줄에 있음)
      const both = !st.oneLine && vls.some(v => v[5] === 3 && !v[4] && v[0] > st.x0 + 3 && covers(v) && !midHead(v));
      const cutBar = v => v[5] && !v[4] && !(both && v[5] !== 3) && !midHead(v) && covers(v) && ((v[5] & 1) || v[1] >= st.top - endTol) && ((v[5] & 2) || v[2] <= st.bottom + endTol);
      const pieceBar = v => pages.swClip && !v[5] && !v[4] && covers(v) && !midHead(v) && pg.drawings.reduce((n, d) => d.type === 's' && !d.stem ? n + d.items.filter(it => it.op === 'l' && Math.abs(it.p[0] - v[0]) < 0.15 && Math.abs(it.q[0] - v[0]) < 0.15 && Math.min(it.p[1], it.q[1]) > v[1] - 0.6 && Math.max(it.p[1], it.q[1]) < v[2] + 0.6 && Math.abs(it.p[1] - it.q[1]) > 3).length : n, 0) >= 2;
      const isBar = v => gsBar(v) || tightBar(v) || pieceBar(v) || cutBar(v) || !v[4] && !touchesHead(v) && ((Math.abs(v[1] - st.top) < 0.6 && Math.abs(v[2] - st.bottom) < 0.6) || shortBar(v))
        || (!v[4] && v[1] <= st.top + 1.2 && v[2] >= st.bottom - 1.2 && v[2] - v[1] > (st.bottom - st.top) + 20   // !v[4]: Encore 글자 기둥(두 오선에 걸친 화음)은 마디선이 아니다 (소나기 총보 신디 101마디)
          // 마디선은 어떤 오선의 맨 윗줄에서 시작해 어떤 오선의 맨 아랫줄에서 끝난다 (두 오선에 걸친 화음 기둥은 위·아래로 삐져나옴)
          && staves.some(o => Math.abs(v[1] - o.top) < 1.5 || (o.oneLine && v[1] <= o.mid + 1.5 && v[1] >= o.mid - 9)) && staves.some(o => Math.abs(v[2] - o.bottom) < 1.5 || (o.oneLine && v[2] >= o.mid - 1.5 && v[2] <= o.mid + 9) || vls.some(w => w !== v && Math.abs(w[0] - v[0]) < 0.3 && w[1] <= v[2] + 0.5 && Math.abs(w[2] - o.bottom) < 1.5))
          && staves.some((o, oi) => oi !== si && v[1] <= o.top + 1.5 && (v[2] >= o.bottom - 1.5
          // 큰보표 마디선을 토막으로 나눠 그린 경우(위 오선~아래 오선 가운데, 아래 오선 부분 따로)
          || (v[2] >= o.top - 0.5 && vls.some(w => w !== v && Math.abs(w[0] - v[0]) < 0.3 && w[1] <= v[2] + 0.5 && w[2] >= o.bottom - 1.5)))));
      // 같은 자리에 두 번 그린 마디선(한컴 PDF 등)은 하나로: 겹세로줄로 잘못 읽어 마디마다 '구간 시작'이 되던 문제
      // 기둥이 마디선 끝에 맞닿아 하나로 이어 읽힌 경우를 위해 잇지 않은 긴 세로선도 후보로 (같은 자리 중복은 아래에서 하나로)
      const bars = [...vls, ...vlsExtra.list].filter(isBar).sort((a, b) => a[0] - b[0]).filter((v, i, arr) => !(i > 0 && Math.abs(v[0] - arr[i - 1][0]) < 0.5 && Math.abs((v[3] || 0) - (arr[i - 1][3] || 0)) < 0.3));
      // 333번: 마디선 없이 큰보표 두 오선을 가로지르는 세로 물결선(아르페지오)만 있는 곳 — 월광 가야금 파트보 5|6·7|8마디(물결선 바로 뒤 온음표).
      // 마디 가운데의 진짜 아르페지오와 모양이 같으므로 후보(softCand)로만 적고, 그 단의 인쇄된 마디 번호가 꼭 그만큼 모자랄 때만(analyzeLine이 opts.softBars로 다시 읽음) 마디선으로 본다.
      // 마디선 바로 뒤(15pt 안)의 물결선, 앞에 이 오선의 음·쉼표가 없는 물결선(단 첫머리)은 마디 첫 화음의 아르페지오라 후보가 아님
      for (const c of wavyCols(pg)) {
        if (c.y0 > st.bottom + 2 || c.y1 < st.top - 2 || c.x < st.x0 + 20 || c.x > st.x1 - 8) continue;
        if (!staves.some((o, oi) => oi !== si && sysOf(oi) === sysOf(si) && c.y0 < o.bottom && c.y1 > o.top)) continue;
        const prev = bars.filter(v => v[0] < c.x - 0.5).reduce((a, v) => Math.max(a, v[0]), st.x0);
        if (c.x - prev < 15 || bars.some(v => Math.abs(v[0] - c.x) < 4)) continue;
        if (!sgOf(si).some(g => [HEAD_FILLED, HEAD_HALF, HEAD_WHOLE, REST_Q, REST_8, REST_16, REST_32, REST_HALF, REST_WHOLE].includes(g.code) && g.x0 > prev && g.x1 < c.x0)) continue;
        const key = pi + '|' + c.x.toFixed(1);
        if (opts.softBars && opts.softBars.has(key)) bars.push([c.x, st.top, st.bottom]); else softCand.push({ page: pi, staff: si, x: c.x, key });
      }
      bars.sort((a, b) => a[0] - b[0]);
      const groups = [];
      for (const v of bars) {
        const lg = groups[groups.length - 1];
        if (lg && v[0] - lg[lg.length - 1][0] < 6) lg.push(v); else groups.push([v]);
      }
      const bounds = [[st.x0, st.x0, 0], ...groups.map(g => [g[0][0], g[g.length - 1][0], g.length])];
      const regions = [], leftDouble = [];
      for (let i = 0; i < bounds.length; i++) {
        const left = bounds[i][1];
        const right = i + 1 < bounds.length ? bounds[i + 1][0] : st.x1;
        // 단 맨 앞의 굵은+가는 세로줄(Encore 등의 단 시작 표시)은 겹세로줄로 보지 않는다
        if (right - left > 3) { regions.push([left, right]); leftDouble.push(bounds[i][2] >= 2 && !(i > 0 && bounds[i][0] < st.x0 + 4)); }
      }

      // 높은·낮은·가온음자리표가 보이는 5줄 오선만 선율 악보로 본다 (다음 단은 음자리표를 이어받음)
      const percClef = sg.some(g => (g.code === 47 || g.code === 214) && g.x0 < st.x0 + 40);
      const pitchClef = sg.some(g => [38, 63, 66].includes(g.code) && g.oy > st.top - 15 && g.oy < st.bottom + 15);
      const pitchedStaff = st.lines && st.lines.length === 5 && !percClef && (pitchClef || lineState.pitched);
      lineState.pitched = pitchedStaff;
      const heads = sg.filter(g => g.code === HEAD_FILLED || g.code === HEAD_WHOLE || g.code === HEAD_HALF);
      const rests = sg.filter(g => [REST_Q, REST_8, REST_16, REST_32, REST_HALF, REST_WHOLE].includes(g.code) && g.size > smallSize);
      const dots0 = sg.filter(g => g.code === DOT), dots = dots0.filter((g, i, a) => !a.slice(0, i).some(o => Math.abs(o.ox - g.ox) < 0.3 && Math.abs(o.oy - g.oy) < 0.3));   // 같은 자리에 두 번 찍은 점은 하나
      // 301번: 두 번 찍은 점은 옆에 붙여 적은 두 성부의 같은 음이 하나씩 가짐(아래 makeNote)
      const dupDot = new Set(dots.map((g, i) => dots0.filter(o => Math.abs(o.ox - g.ox) < 0.3 && Math.abs(o.oy - g.oy) < 0.3).length > 1 ? i : -1).filter(i => i >= 0));
      // 도돌이표 점: 같은 x에 위아래 대칭인 점 두 개 + 바로 옆이 겹세로줄(굵은 줄 포함)
      const reserved = new Set();
      dots.forEach((a, i) => dots.forEach((b, j) => {
        if (j <= i || Math.abs(a.ox - b.ox) > 0.6 || Math.abs(a.oy - b.oy) < 2 || Math.abs((a.oy + b.oy) / 2 - st.mid) > 1.5 || (st.lines && st.lines.length === 5 && Math.abs(a.oy - b.oy) > (st.bottom - st.top) * 0.6)) return;   // 454번: 도돌이 점은 가운데 줄 위·아래 칸 — 겹세로줄 바로 뒤 옥타브 화음의 점 둘(얼씨구야 신디 219마디 𝅗𝅥.)을 도돌이 점으로 빼 놓던 것
        const near = groups.some(gr => gr.length >= 2 && gr.some(v => Math.abs(v[0] - a.ox) < 10));
        if (near) { reserved.add(i); reserved.add(j); }
      }));
      const usedDots = new Map(), sharedDots = new Set();   // 점 번호 → 가져간 머리
      const staffSp = st.lines && st.lines.length === 5 ? (st.bottom - st.top) / 4 : 5;   // 줄 간격 (작은 오선이면 점 높이 차 허용도 줄인다)
      // 부점 높이: 칸에 있는 음은 머리와 같은 높이, 줄 위의 음은 반 칸 위. 그보다 멀면 스타카토 점
      const dotTol = g => {
        if (!pitchedStaff) return 3.5;
        const k = (st.bottom - g.oy) / (staffSp / 2), onSpace = Math.abs(Math.round(k)) % 2 === 1;
        return Math.min(3.5, staffSp * (onSpace && !/Anastasia/.test(g.font) ? 0.3 : 0.75));   // 454번: Encore는 붙임줄이 걸린 칸 음의 점을 반 칸 위에 찍음 — 점을 못 읽어 마디가 짧아졌음(소나기 대금 153마디 ♩ ♪⌒♩.⌒𝅗𝅥.)
      };
      // 네모 칸(마디 번호·연습 번호)의 세로 변은 기둥이 아니다: 칸 오른쪽 변이 음표 머리에 닿아 위 기둥 음이 하나 더 생기던 것(미락흘 소금 238마디)
      const boxLeader = v => boxes.some(b => (Math.abs(v[0] - b.x0) < 0.8 || Math.abs(v[0] - b.x1) < 0.8) && Math.abs(v[1] - b.y0) < 1 && Math.abs(v[2] - b.y1) < 1);
      const stems = vls.filter(v => !isBar(v) && st.top - 30 < v[1] && v[2] < st.bottom + 30 && !boxLeader(v));

      // 위 기둥이 붙는 자리(머리 왼쪽 끝에서 글자 너비의 몇 배인지 — 이 오선 채운 머리들의 가운데값). 글자 상자 끝과 거의 같으면 1
      const rightK = (() => {
        const a = []; for (const g of heads) { if (g.code !== HEAD_FILLED) continue; const w = g.x1 - g.x0, c = stems.filter(v => v[0] > g.x0 + w * 0.5 && v[0] <= g.x1 + 1.2 && v[1] < g.oy - 4 && Math.abs(v[2] - g.oy) < 2.5); if (c.length === 1) a.push((c[0][0] - g.x0) / w); }
        a.sort((p, q) => p - q); const k = a.length >= 3 ? a[a.length >> 1] : 1; return k < 0.92 ? k : 1;
      })();
      const dirOf = g => { const u = stems.some(v => Math.abs(v[0] - hRight(g)) < 0.7 && v[1] < g.oy - 4 && v[2] > g.oy - 1.5), d = stems.some(v => Math.abs(v[0] - g.x0) < 0.7 && v[2] > g.oy + 4 && v[1] < g.oy + 1.5); return u && !d ? 'u' : d && !u ? 'd' : ''; };
      const twins0 = g => heads.filter(h => Math.abs(h.ox - g.ox) < 0.5 && Math.abs(h.oy - g.oy) < 0.5 && h.size === g.size).length;
      const hRight = g => rightK === 1 ? g.x1 : g.x0 + (g.x1 - g.x0) * rightK;

      const stemsOf = g => stems.filter(v => g.x0 - 1.2 <= v[0] && v[0] <= g.x1 + 1.2 && v[1] - 3 <= g.oy && g.oy <= v[2] + 3);
      const makeNote = (g, isRest, forceStem = null, forceDots = null) => {
        const n = { voice: g.oy < st.mid ? 'R' : 'L', x: cx(g), y: g.oy, pos: staffSp > 0 ? Math.round((g.oy - st.mid) / (staffSp / 2)) : 0, xh: !!g.xh, ...(g.circ ? { circ: true } : {}), rest: isRest, grace: g.size < smallSize, accent: false, tied: false, roll: false, tuplet: false, dur: ZERO };
        if (isRest) {
          n.dur = { [REST_Q]: F(1, 4), [REST_8]: F(1, 8), [REST_16]: F(1, 16), [REST_32]: F(1, 32), [REST_HALF]: F(1, 2), [REST_WHOLE]: F(1) }[g.code];
          if (g.code === REST_WHOLE) n.wholeRest = true;
          n._w = g.x1 - g.x0;   // 301번: 겹쳐 그린 쉼표 찾기(fixOverlapRests)
          if (Math.abs(g.oy - st.mid) < 4 || g.code === REST_WHOLE) n.centered = true;
        }
        else if (g.code === HEAD_WHOLE) n.dur = F(1);
        else {
          let cand = stems.filter(v => g.x0 - 1.2 <= v[0] && v[0] <= g.x1 + 1.2 && v[1] - 3 <= g.oy && g.oy <= v[2] + 3);
          // 302번: 다른 오선 머리에서 뻗어 와 이 머리 바로 앞에서 끝난 기둥은 그 머리 것 — 소나기 총보 244마디: 대금 덧줄 F6 𝅗𝅥.(화음 윗머리, 기둥은 아랫머리 B♭5에서 시작)
          // 위에 소금 F5 𝅗𝅥.의 아래 기둥 끝이 닿아 F6를 윗성부 2분음표로 읽음. 그런 기둥만 걸리면, 같은 가로 자리 같은 오선 머리(화음)의 기둥 중 이 머리 반대쪽으로 뻗은 것을 씀
          if (cand.length) {
            const fromForeign = c => { const far = c[1] < g.oy - 4 && c[2] <= g.oy + 3 ? c[1] : c[2] > g.oy + 4 && c[1] >= g.oy - 3 ? c[2] : null;
              return far != null && pg.glyphs.some(h => (h.code === HEAD_FILLED || h.code === HEAD_HALF) && !heads.includes(h) && Math.abs(h.oy - far) < 1 && Math.abs(c[0] - (far < g.oy ? h.x0 : h.x1)) < 0.8); };   // 그 머리에 제자리로 붙은 기둥(위 머리는 왼쪽 끝 아래 기둥, 아래 머리는 오른쪽 끝 위 기둥)
            const own = cand.filter(c => !fromForeign(c));
            if (own.length < cand.length) {
              if (own.length) cand = own;
              else {
                let mate = null;
                for (const h of heads) {
                  if (h === g || h.code !== g.code || h.size !== g.size || Math.abs(h.ox - g.ox) > 0.5 || Math.abs(h.oy - g.oy) < 1 || Math.abs(h.oy - g.oy) > staffSp * 2.6) continue;
                  const below = h.oy > g.oy;   // 짝 머리가 아래면 그 머리에서 아래로 뻗은 기둥
                  const s = stems.find(c => h.x0 - 1.2 <= c[0] && c[0] <= h.x1 + 1.2 && (below ? Math.abs(c[1] - h.oy) < 1 && c[2] > h.oy + 4 : Math.abs(c[2] - h.oy) < 1 && c[1] < h.oy - 4));
                  if (s) { mate = below ? [s[0], g.oy, ...s.slice(2)] : [s[0], s[1], g.oy, ...s.slice(3)]; break; }
                }
                if (mate) cand = [mate];
              }
            }
          }
          let beams = 0, flags = 0;
          if (cand.length) {
            // 가장 가까운 기둥. 거리가 거의 같으면 제자리 쪽 기둥(위 기둥은 머리 오른쪽, 아래 기둥은 왼쪽)을 먼저:
            // 촘촘한 16분음표에서 앞 음의 위 기둥이 다음 머리 왼쪽 끝에 닿아 두 음을 한 기둥의 2도 화음으로 읽던 것(미락흘 소금·대금·피리 208마디)
            // 454번: 머리 오른쪽 끝은 글자 상자 끝이 아니라 위 기둥이 실제로 붙는 자리(hRight — Opus는 글자 상자가 머리보다 1.2pt 넓음)로 재서, 앞 음의 위 기둥이 상자 왼쪽 끝에
            // 0.1pt 더 가까워 두 음이 한 기둥의 화음이 되던 것(미락흘 해금·소금·대아쟁 97·212·249마디 ♪𝅘𝅥𝅯♪𝅘𝅥𝅯|♪♪♪의 넷째·다섯째 음)
            const gR = hRight(g);
            const sideOk = c => c[1] < g.oy - 4 ? Math.abs(c[0] - gR) <= Math.abs(c[0] - g.x0) : Math.abs(c[0] - g.x0) <= Math.abs(c[0] - gR);
            // 단, 제자리 쪽 기둥의 머리 쪽 끝이 반대쪽 기둥보다 이 머리 높이에 더 가깝고 1.2pt 안일 때만 (2도 화음의 비켜 찍은 머리는 그대로)
            const headEnd = c => c[1] < g.oy - 4 ? c[2] : c[1], gap = c => Math.abs(headEnd(c) - g.oy);
            // 같은 높이의 옆 머리가 그 기둥을 제자리 쪽에 달고 있으면 그 머리의 기둥이다 (같은 음을 촘촘히 되풀이한 16분음표: 머리가 겹쳐 앞 음의 기둥이
            // 이 머리 왼쪽 끝에 더 가까움 — 아름다운 인생 가야금2 79마디에서 세 음 중 하나가 빠짐)
            const ownedBySame = c => heads.some(h => h !== g && h.size === g.size && Math.abs(h.oy - g.oy) < g.size * 0.3 && Math.abs(h.ox - g.ox) > 1.5 && (c[1] < h.oy - 4 ? Math.abs(c[0] - hRight(h)) < 0.6 : Math.abs(c[0] - h.x0) < 0.6));
            const score = c => Math.min(Math.abs(c[0] - g.x0), Math.abs(c[0] - gR))
              + (!sideOk(c) && cand.some(c2 => c2 !== c && sideOk(c2) && gap(c2) < 1.2 && (gap(c2) + 0.3 < gap(c) || ownedBySame(c))) ? 0.8 : 0);
            // 454번: 빽빽한 16분음표 화음(월광 해금·피리 총보 199·201마디, 소나기 태평소 109마디) — 아랫머리에는 제 기둥(화음 윗머리에서 시작)보다 바로 옆 화음의 기둥 끝이 높이가 가까워
            // 아랫머리가 옆 화음에 붙던 것. 가로 자리가 같은 짝 머리가 제자리 쪽 기둥 끝에 달려 있으면 그 기둥이 이 화음의 기둥
            // (기둥 방향은 어느 쪽 끝에 머리가 제자리로 — 위 기둥은 머리 오른쪽, 아래 기둥은 머리 왼쪽 — 붙었는지로 봄)
            const foot = c => { let up = null, dn = null; for (const h of heads) { if (h.size !== g.size) continue; if (Math.abs(c[2] - h.oy) < 1.3 && Math.abs(c[0] - hRight(h)) < 0.7) up = h; if (Math.abs(c[1] - h.oy) < 1.3 && Math.abs(c[0] - h.x0) < 0.7) dn = h; } return up && !dn ? { h: up, up: true } : dn && !up ? { h: dn, up: false } : null; };
            let own1 = null;
            if (!forceStem && cand.length > 1 && twins0(g) < 2) {
              const f = cand.map(c => [c, foot(c)]), mine = f.filter(([c, q]) => q && Math.abs(q.h.x0 - g.x0) < 0.5 && Math.abs(c[0] - (q.up ? hRight(g) : g.x0)) < 0.7 && (q.up ? g.oy <= q.h.oy + 0.5 : g.oy >= q.h.oy - 0.5));
              if (mine.length === 1 && f.every(([c, q]) => c === mine[0][0] || (q && Math.abs(q.h.x0 - g.x0) > 1.5))) own1 = mine[0][0];
            }
            let v = forceStem || own1 || cand.reduce((b, v) => (score(v) < score(b) ? v : b));
            // 같은 자리에 머리가 두 개(두 성부가 같은 음): 하나는 위 기둥, 하나는 아래 기둥
            const twins = heads.filter(h => Math.abs(h.ox - g.ox) < 0.5 && Math.abs(h.oy - g.oy) < 0.5 && h.size === g.size);
            if (!forceStem && twins.length >= 2) {
              const k = twins.indexOf(g);
              const want = cand.filter(c => k === 0 ? c[1] < g.oy - 4 : c[2] > g.oy + 4);
              if (want.length) v = want[0];
            }
            // 가장 가까운 기둥이 이 머리를 끝에 달고 있지 않으면(같은 자리에 위·아래 기둥이 둘), 이 머리가 끝에 붙은 기둥이 이 음의 기둥
            const endAt = c => Math.abs(c[1] - g.oy) < 3.5 || Math.abs(c[2] - g.oy) < 3.5;
            if (!forceStem && !own1 && twins.length < 2 && !endAt(v)) { const own = cand.filter(endAt); if (own.length) v = own.reduce((b, c) => Math.abs(c[0] - cx(g)) < Math.abs(b[0] - cx(g)) ? c : b); }
            let up = v[1] < g.oy - 4;
            // 302번: 기둥이 이 머리를 지나가고 한쪽 끝에만 다른 오선의 머리가 있으면, 위·아래 오선 음의 기둥이 한 줄로 이어진 것(Encore 기둥 토막을 잇는
            // convertEncore — 소나기 총보 228마디 소금 ♪의 아래 기둥 끝에 대금 덧줄 C6 머리, 그 머리의 아래 기둥이 이어짐): 이 머리부터 다른 쪽 끝까지가 이 음의 기둥.
            // 예전에는 다른 오선 머리 쪽을 기둥 끝으로 보아 대금 C6를 꼬리 없는 윗성부 4분음표로 읽어 마디가 넘침
            if (!forceStem && !endAt(v) && v[1] < g.oy - 4 && v[2] > g.oy + 4) {
              // 그 머리에 제자리로 붙은 기둥일 때만(위 끝 머리는 아래 기둥 = 머리 왼쪽 끝, 아래 끝 머리는 위 기둥 = 오른쪽 끝) — 위 오선 화음 아랫머리에 아래 오선
              // 위 기둥 끝이 우연히 닿은 것(신디 아랫줄 138마디, 기둥은 위 머리 오른쪽 끝 밖)은 아님
              const foreignEnd = (y, top) => pg.glyphs.some(h => (h.code === HEAD_FILLED || h.code === HEAD_HALF) && !heads.includes(h) && Math.abs(h.oy - y) < 1 && Math.abs(v[0] - (top ? h.x0 : h.x1)) < 0.8);
              const fTop = foreignEnd(v[1], true), fBot = foreignEnd(v[2], false);
              if (fTop !== fBot) { v = fTop ? [v[0], g.oy, ...v.slice(2)] : [v[0], v[1], g.oy, ...v.slice(3)]; up = !fTop; }
            }
            // 302번: 2분음표 기둥이 다른 오선 머리(같은 쪽에 기둥이 붙은 — 그 음의 기둥이 이어진 것)를 지나 그 너머 빔까지 가면 기둥 끝은 그 머리 —
            // 소나기 226마디 대아쟁 𝅗𝅥.의 위 기둥이 소아쟁 G3 ♪의 기둥·빔까지 이어져 빔을 세어 ♩.로 읽음(2분음표는 빔·꼬리가 없으니 다른 음은 바뀌지 않음)
            if (!forceStem && g.code === HEAD_HALF && endAt(v)) {
              const side = h => Math.abs(v[0] - (up ? h.x1 : h.x0)) < 0.8;
              let cut = null;
              for (const h of pg.glyphs) if ((h.code === HEAD_FILLED || h.code === HEAD_HALF) && !heads.includes(h) && side(h) && (up ? h.oy > v[1] + 1 && h.oy < g.oy - staffSp : h.oy < v[2] - 1 && h.oy > g.oy + staffSp) && (cut == null || Math.abs(h.oy - g.oy) < Math.abs(cut - g.oy))) cut = h.oy;
              if (cut != null) v = up ? [v[0], cut, ...v.slice(2)] : [v[0], v[1], cut, ...v.slice(3)];
            }
            // 한 기둥에 머리가 여럿인 화음: 기둥 가운데 놓인 머리는 위·아래로 모두 기둥이 뻗어 있다. 기둥 한쪽 끝에만 머리가 있으면
            // 머리가 없는 끝이 기둥 끝 (아래 음이 '위 기둥'으로 읽혀 위·아래 음이 다른 성부·다른 길이로 갈리던 문제: 바르도 거문고 144마디)
            if (!forceStem && !endAt(v) && v[1] < g.oy - 4 && v[2] > g.oy + 4) {
              const onStem = h => h.size === g.size && h.x0 - 1.2 <= v[0] && v[0] <= h.x1 + 1.2;
              const topH = heads.some(h => onStem(h) && Math.abs(h.oy - v[1]) < 3.5), botH = heads.some(h => onStem(h) && Math.abs(h.oy - v[2]) < 3.5);
              // 머리 없는 끝에 꼬리·빔이 있을 때만 (없으면 길이가 같아 예전대로 둔다 — 성부만 바뀌어 경고가 생기던 것)
              // 지금 기둥 끝으로 본 쪽에는 꼬리·빔이 없고 반대쪽 끝에만 있을 때 (그때만 길이가 틀린다)
              const marksAt = y => beamList.some(r => r.x0 - 0.6 <= v[0] && v[0] <= r.x1 + 0.6 && Math.abs(r.yAt(v[0]) - y) < 10)
                || sg.some(f => [FLAG_UP, FLAG_DN, FLAG16_UP, FLAG16_DN].includes(f.code) && Math.abs(f.x0 - v[0]) < 2.5 && Math.min(Math.abs(f.y0 - y), Math.abs(f.y1 - y), Math.abs(f.oy - y)) < 8);
              // 선율 오선은 꼬리·빔이 없어도(4분·2분 화음) 머리가 붙은 끝이 기둥 시작: 아래 기둥 화음의 아랫머리를 위 성부로 갈라
              // 쉼표 자리에 놓고 셋잇단도 못 붙이던 것(Frontier 총보 대금·해금 15·19·47·51마디)
              if (topH !== botH && (pitchedStaff || (marksAt(botH ? v[1] : v[2]) && !marksAt(up ? v[1] : v[2])))) up = botH;
            }
            n.voice = up ? 'R' : 'L';
            n._stem = v[0]; n._up = up;
            const tip = up ? v[1] : v[2];
            for (const r of beamList) {
              if (!(r.x0 - 0.6 <= v[0] && v[0] <= r.x1 + 0.6)) continue;
              const ry = r.yAt(v[0]);
              // 짧은 토막 빔(점8분+16분 등): 양 끝에 기둥이 둘 다 걸치면 끝이 더 가까운 기둥 하나의 것
              const tipY = up ? v[1] : v[2];
              // 454번: 바깥 빔이 이 토막과 양 끝이 같으면(촘촘한 16분음표 둘 — 산도깨비 3마디) 토막이 아니라 두 겹 빔
              if (r.x1 - r.x0 < g.size * 0.45 && Math.abs(ry - tipY) > 1.5 && !beamList.some(b => b !== r && Math.abs(b.x0 - r.x0) < 0.4 && Math.abs(b.x1 - r.x1) < 0.4 && Math.abs(b.yAt(v[0]) - tipY) < Math.min(3, Math.abs(ry - tipY) - 1))) {
                const near = stems.filter(o => r.x0 - 0.6 <= o[0] && o[0] <= r.x1 + 0.6 && o[1] - 3 <= ry && ry <= o[2] + 3);
                const endD = o => Math.min(Math.abs(o[0] - r.x0), Math.abs(o[0] - r.x1));
                if (near.length === 2 && near.some(o => endD(o) < endD(v) - 0.4)) continue;
                // 기둥 간격과 토막 길이가 같아 어느 쪽 것인지 모를 때: 왼쪽 기둥 것으로 보고, 마디가 넘치면 나중에 되돌린다
                if (near.length === 2 && v[0] > Math.min(near[0][0], near[1][0]) + 0.5 && Math.abs(endD(near[0]) - endD(near[1])) < 0.2) { n._ambigBeam = true; continue; }
              }
              if (up && tip - 2 <= ry && ry <= tip + 10) beams++;
              if (!up && tip - 10 <= ry && ry <= tip + 2) beams++;
            }
            // 꼬리: 기둥 끝 가까이의 꼬리 글자. 위 기둥 꼬리와 아래 기둥 꼬리가 함께 걸리면(두 성부의 기둥이 바로 붙어 있음 — 판놀음 장구 60마디:
            // 옆 음의 아래 기둥 꼬리까지 세어 8분음표를 16분음표로 읽음) 이 기둥 방향의 꼬리만 센다
            let fOwn = 0, fOther = 0;
            // Encore(Anastasia)는 꼬리 글자를 기둥 끝이 아니라 머리 자리에 찍는다. 위·아래 오선의 음이 같은 가로 자리에 있으면 두 오선의 기둥이
            // 한 줄로 이어져(소나기 총보 253마디 소아쟁 D4 ↔ 대아쟁 G#3+G#2) 기둥 끝이 다른 오선까지 멀어지므로, 이 기둥에 달린 머리 자리의 꼬리도 이 음의 꼬리로 센다
            // (머리 자리의 꼬리는 이 기둥 방향의 것만 — 같은 자리 다른 성부의 반대 방향 꼬리를 세지 않게)
            const encoreAt = f => heads.some(h => h.size === g.size && h.x0 - 1.2 <= v[0] && v[0] <= h.x1 + 1.2 && v[1] - 3 <= h.oy && h.oy <= v[2] + 3 && Math.abs(f.oy - h.oy) < 1);
            for (const f of sg) {
              const fl = (f.code === FLAG_UP || f.code === FLAG_DN) ? 1 : (f.code === FLAG16_UP || f.code === FLAG16_DN) ? 2 : 0;
              if (!fl || Math.abs(f.x0 - v[0]) >= 2.5 || Math.abs(f.size - g.size) >= 3) continue;
              const fUp = f.code === FLAG_UP || f.code === FLAG16_UP;
              if (Math.min(Math.abs(f.y0 - tip), Math.abs(f.y1 - tip), Math.abs(f.oy - tip)) < 8) { if (fUp === up) fOwn += fl; else fOther += fl; }
              else if (fUp === up && /Anastasia/i.test(f.font) && encoreAt(f)) fOwn += fl;   // 기둥 끝에서 먼, 머리 자리의 Encore 꼬리(위 설명)
            }
            // 454번: 기둥이 이웃 오선 가까이까지 뻗어 꼬리 글자가 이웃 오선 것으로 나뉜 음(남도아리랑 가야금 아랫줄 115마디 다섯째 박 ♪, 아름다운나라 대금 118마디 윗성부):
            // 꼬리 시작이 이 기둥 끝에 꼭 붙고 방향이 같으면 이 음의 꼬리
            if (!fOwn && !beams && g.code === HEAD_FILLED) for (const f of maestro) {
              const fl = (f.code === FLAG_UP || f.code === FLAG_DN) ? 1 : (f.code === FLAG16_UP || f.code === FLAG16_DN) ? 2 : 0;
              if (!fl || sg.includes(f) || /Anastasia/i.test(f.font) || (f.code === FLAG_UP || f.code === FLAG16_UP) !== up || Math.abs(f.x0 - v[0]) >= 1.5 || Math.abs(f.size - g.size) >= 1) continue;
              if (Math.abs(f.oy - tip) < g.size * 0.35) fOwn += fl;
            }
            flags += fOwn && fOther ? fOwn : fOwn + fOther;
          }
          n.dur = g.code === HEAD_HALF ? (g.circ && n._stem == null ? F(1) : F(1, 2)) : F(1, 4).div(2 ** (beams + flags));   // 454번: 빈 머리(2분음표)에는 꼬리·빔이 없음 — 기둥에 닿은 옆 오선 빔(달빛항해 총보 대금 113마디)을 세어 짧아지던 것
        }
        let nd = forceDots ?? 0, firstDot = null, lastDot = null;
        // 2도 화음: 기둥 반대쪽으로 비켜 찍은 머리가 오른쪽에 있으면 점은 그 머리 뒤에 온다
        let gx1 = g.x1;
        if (!isRest && pitchedStaff) for (let k = 0; k < 3; k++) for (const h of heads) if (h !== g && h.x0 > g.x0 + 1 && h.x0 < gx1 + 0.5 && h.x1 > gx1 && Math.abs(h.oy - g.oy) < staffSp * 1.6 && Math.abs(h.size - g.size) < 1) gx1 = h.x1;
        if (forceDots == null) dots.forEach((dg, i) => {
          if (reserved.has(i)) return;
          // 301번: 같은 자리에 두 번 찍은 점을 바로 옆 같은 높이 머리(다른 성부 — 같은 음을 옆에 붙여 적은 것)가 이미 가져갔으면 이 머리도 하나 가짐
          // (프론티어 대금 42·74·134마디 ♩.+𝅗𝅥.: 점 하나로 합쳐 한 성부만 점음표가 되어 다른 성부가 짧아짐)
          let share = false;
          if (usedDots.has(i)) {
            const u = usedDots.get(i);
            if (!(dupDot.has(i) && !sharedDots.has(i) && u !== g && !isRest && u.size === g.size && Math.abs(u.oy - g.oy) < 0.5 && Math.abs(u.ox - g.ox) > 1.5 && Math.abs(u.ox - g.ox) < (g.x1 - g.x0) * 1.3)) return;
            share = true;
          }
          if (firstDot && Math.abs(dg.oy - firstDot.oy) > 1) return;   // 겹점은 같은 높이에
          // 300번: 겹점의 다음 점은 앞 점 바로 옆(1.5칸 안)이고 사이에 다른 머리가 없어야 함 — 촘촘한 ♪.♪.에서 첫 음이 다음 음의 점까지 가져가
          // 겹점(♪..)이 되고 마디가 모자라 '숨은 쉼표'로 시각을 추정하던 것(미락흘 232마디 거의 모든 줄 — 231마디는 음 간격이 0.5pt 넓어 괜찮았음)
          if (lastDot && (dg.x0 - lastDot.x1 > staffSp * 1.5 || heads.some(h => h !== g && h.x0 > lastDot.x1 - 0.3 && h.x0 < dg.x0 && Math.abs(h.oy - dg.oy) < staffSp * 3))) return;
          if (gx1 + (isRest ? -0.3 : 0.3) <= dg.x0 && dg.x0 <= gx1 + 6 + nd * 4 && Math.abs(dg.oy - g.oy) < (isRest ? 8 : dotTol(g))
            && (isRest || !heads.some(h => h !== g && Math.abs(cx(h) - cx(g)) < 1.5 && Math.abs(h.oy - dg.oy) < Math.abs(g.oy - dg.oy) - 0.1))   // 화음(타악의 위·아래 성부 포함): 점은 높이가 가장 가까운 머리의 것
            // 300번: 타악 오선(다섯 줄)·쉼표도 — 다음 음의 스타카토 점을 점음표·점쉼표 점으로 가져가 마디가 길어지던 것(월광 쇠 38~41마디 ♩ → ♩., 소금 30·32마디 16분쉼표)
            // (꾸밈음 작은 머리 밑의 점은 제 점 — 달빛항해 장구 41마디 아랫성부 ♩.)
            && ((!isRest && !pitchedStaff && st.bottom - st.top < staffSp * 3) || !heads.some(h => h !== g && (pitchedStaff && !isRest || h.size > g.size * 0.8) && h.x0 > g.x1 - 0.5 && Math.abs((dg.x0 + dg.x1) / 2 - (h.x0 + h.x1) / 2) < (h.x1 - h.x0) * 0.2 && Math.abs(dg.oy - h.oy) > staffSp * 0.6 && Math.abs(dg.oy - h.oy) < staffSp * 1.8))   // 다른 머리 한가운데 위·아래 점 = 스타카토
            && !bars.some(b => b[0] > g.x1 - 0.5 && b[0] < dg.x0 + 0.5)
            // 454번: 이 머리와 점 사이에 점과 더 높이가 맞는 큰 머리가 있으면 그 머리의 점 — 줄 위 16분음표 바로 뒤 칸의 ♩.(미락흘 피리 199마디): 16분음표가 점을 가져가 ♩.이 ♩가 됨
            && (isRest || !heads.some(h => h !== g && h.size > smallSize && h.x0 > g.x0 + (g.x1 - g.x0) * 0.8 && h.x1 <= dg.x0 + 0.3
              && (pitchedStaff && Math.abs(h.oy - dg.oy) < Math.abs(g.oy - dg.oy) - 0.3 || (Math.abs(h.oy - g.oy) < (pitchedStaff ? staffSp * 0.75 : 0.5) && Math.abs(h.oy - dg.oy) < dotTol(h) && dirOf(h) && dirOf(h) === dirOf(g)))))   // 같은 높이·같은 기둥 방향이면 차례로 치는 두 음: 점은 뒤 음 것(월광 피리 199마디 𝅘𝅥𝅯 F ⌒ 𝅗𝅥. F)
            // 302번: 꾸밈음(작은 머리)과 점 사이에 큰 머리가 있으면 그 머리의 점 — 월광 소금·대금 17마디 ♬(꾸밈음) A♭♩.: 꾸밈음이 점을 가져가 ♩.이 ♩가 됨
            && (isRest || !heads.some(h => h !== g && h.size > g.size * 1.25 && h.x0 > gx1 && h.x1 <= dg.x0 + 0.3 && Math.abs(h.oy - dg.oy) < staffSp))
            // 점과 이 머리 사이에(같은 높이) 다른 오선 머리가 있으면 그 머리의 점(196번 — 소나기 신디 𝅗𝅥.의 점을 아래 오선 16분음표가 가져가던 것)
            && (isRest || !pg.glyphs.some(h => (h.code === HEAD_HALF || h.code === HEAD_FILLED) && h !== g && !heads.includes(h) && Math.abs(h.oy - dg.oy) < dotTol(g) && h.x1 > gx1 + 0.5 && h.x1 <= dg.x0 + 0.3))) { if (share) sharedDots.add(i); else usedDots.set(i, g); nd++; firstDot = firstDot || dg; lastDot = dg; }
        });
        if (nd === 1) n.dur = n.dur.mul(F(3, 2)); else if (nd >= 2) n.dur = n.dur.mul(F(7, 4));
        n._dots = nd;
        return n;
      };
      // 머리 하나에 위·아래 기둥이 모두 붙으면 두 성부가 같이 치는 음: 음표 둘로 나눈다
      const headNotesAll = heads.flatMap(g => {
        if (g.code === HEAD_WHOLE) return [makeNote(g, false)];
        const twins = heads.filter(h => Math.abs(h.ox - g.ox) < 0.5 && Math.abs(h.oy - g.oy) < 0.5 && h.size === g.size);
        const cand = stemsOf(g);
        const upS = cand.filter(c => c[1] < g.oy - 4 && c[2] <= g.oy + 3), dnS = cand.filter(c => c[2] > g.oy + 4 && c[1] >= g.oy - 3);
        if (twins.length < 2 && upS.length && dnS.length) {
          // 454번: 제자리(위 기둥 = 머리 오른쪽, 아래 기둥 = 왼쪽)에 제 기둥이 있고, 반대 방향 기둥은 바로 옆 머리의 제자리 기둥이면 그 기둥은 옆 음의 것 —
          // 촘촘한 𝅘𝅥𝅯 바로 뒤 아래 기둥 ♪(미락흘 가야금 97마디, 대아쟁 12·20·121·220마디): 16분음표가 두 성부로 나뉘어 옆 음과 화음이 되고 뒤 음이 밀림
          const pU = upS.find(c => Math.abs(c[0] - hRight(g)) < 0.6 && Math.abs(c[2] - g.oy) < 2), pD = dnS.find(c => Math.abs(c[0] - g.x0) < 0.6 && Math.abs(c[1] - g.oy) < 2);
          const other = (c, up) => heads.some(h => h !== g && Math.abs(c[0] - (up ? hRight(h) : h.x0)) < 0.6 && Math.abs(c[up ? 2 : 1] - h.oy) < 2.5);   // 꾸밈음(작은 머리) 기둥도(얼씨구야 장구 145마디)
          if (pU && !pD && dnS.every(c => Math.abs(c[0] - g.x0) > 1.5 && other(c, false))) return [makeNote(g, false, pU)];
          if (pD && !pU && upS.every(c => Math.abs(c[0] - hRight(g)) > 1.5 && other(c, true))) return [makeNote(g, false, pD)];
          // 301번: 두 성부의 같은 음·2도를 옆에 붙여 적은 것(왼쪽 머리는 위 기둥이 오른쪽 끝에, 오른쪽 머리는 아래 기둥이 왼쪽 끝에 — 두 기둥이 맞닿음):
          // 두 기둥이 두 머리에 모두 걸려 머리마다 두 성부로 나뉘어 같은 음을 차례로 두 번 쳤다(프론티어 대금 42·74·134, 피리 132마디). 왼쪽 머리는 위 기둥, 오른쪽 머리는 아래 기둥
          const hw = g.x1 - g.x0, adj = (l, r) => r !== l && r.size === l.size && Math.abs(r.oy - l.oy) < staffSp * 0.75 && r.x0 - l.x0 > hw * 0.6 && r.x0 - l.x0 < hw * 1.4;
          const tol = staffSp * 0.5, uL = upS.find(c => Math.abs(c[0] - g.x1) < tol), dR = dnS.find(c => Math.abs(c[0] - g.x0) < tol);
          if (uL && heads.some(h => adj(g, h) && dnS.some(c => Math.abs(c[0] - h.x0) < tol && Math.abs(c[0] - uL[0]) < tol * 1.2))) return [makeNote(g, false, uL)];
          if (dR && heads.some(h => adj(h, g) && upS.some(c => Math.abs(c[0] - h.x1) < tol && Math.abs(c[0] - dR[0]) < tol * 1.2))) return [makeNote(g, false, dR)];
          // 기둥의 반대쪽 끝이 다른 오선의 음표 머리에 닿아 있으면 그 기둥은 다른 오선 음의 것 — 빽빽한 총보에서 아래 오선 화음의 위 기둥이
          // 이 오선 덧줄 음 머리까지 올라와 '두 성부가 함께 치는 음'으로 나뉘던 것(소나기 태평소 242마디 C4 ♪⌒𝅗𝅥.: 다시 치고 마디가 넘침)
          // 반대쪽 끝이 다른 오선 안(줄 사이)의 빔에 닿고 머리에서 3.5칸 넘게 떨어졌으면 그것도 남의 기둥(196번) — 소나기 신디 221~223마디:
          // 아래 오선(신디2) 16분음표 화음의 기둥이 위 오선 𝅗𝅥.의 덧줄 아랫음에 닿아, 그 음을 따로 16분 빔 음(4분음표 길이)으로 읽어 붙임줄이 끊기고 다시 침
          const beamEnd = (x, y) => pg.drawings.some(d => d.type === 'f' && d.rect && d.rect.width > staffSp * 0.8 && d.rect.height < staffSp * 2 && d.rect.x0 - 1 <= x && x <= d.rect.x1 + 1 && d.rect.y0 - 1.5 <= y && y <= d.rect.y1 + 1.5);
          const foreign = (c, up) => { const yE = up ? c[1] : c[2]; return pg.glyphs.some(h => (h.code === HEAD_FILLED || h.code === HEAD_HALF) && h !== g && !heads.includes(h)
            && Math.abs(h.oy - yE) < staffSp * 1.2 && h.x0 - 2 <= c[0] && c[0] <= h.x1 + 2)
            || (Math.abs(yE - g.oy) > staffSp * 3.5 && staves.some((o, oi) => oi !== si && !o.oneLine && yE >= o.top - 0.5 && yE <= o.bottom + 0.5) && beamEnd(c[0], yE)); };
          // 301번: 기둥이 이 머리까지 오지 않고 다른 머리에서 끝나면(위 기둥의 아래 끝·아래 기둥의 위 끝에 다른 머리, 이 머리는 그 너머 0.7칸 밖) 그 머리의 기둥 —
          // 위·아래 성부 머리를 한 칸 사이로 거의 같은 자리에 적은 장고(소나기 186~192마디 ♩.과 ♪): 아랫머리가 윗머리의 위 기둥까지 가져가 두 성부로 나뉘어
          // 윗성부에 4분음표가 하나 더 생겨 마디가 넘쳤다
          const endsAtOther = (c, up) => { const yE = up ? c[2] : c[1]; return (up ? g.oy - yE : yE - g.oy) > staffSp * 0.7
            && heads.some(h => h !== g && h.size === g.size && Math.abs(h.oy - yE) < staffSp * 0.35 && h.x0 - 1.2 <= c[0] && c[0] <= h.x1 + 1.2); };
          const up2 = upS.filter(c => !foreign(c, true) && !endsAtOther(c, true)), dn2 = dnS.filter(c => !foreign(c, false) && !endsAtOther(c, false));
          if (up2.length && !dn2.length) return [makeNote(g, false, up2[0])];
          if (dn2.length && !up2.length) return [makeNote(g, false, dn2[0])];
          const a = makeNote(g, false, upS[0]);
          return [a, makeNote(g, false, dnS[0], a._dots)];
        }
        return [makeNote(g, false)];
      });
      // 같은 자리에 머리를 두 번 그린 같은 음(두 성부가 함께 치는 음)은 점도 함께: 점은 먼저 읽은 머리만 가져가 다른 성부가 짧아지던 것(Frontier 피리 34마디)
      for (const a of headNotesAll) for (const b of headNotesAll) {
        if (a === b || a.grace || b.grace || a.voice === b.voice || !(a._dots > (b._dots || 0)) || Math.abs(a.x - b.x) > 0.5 || Math.abs(a.y - b.y) > 0.5) continue;
        if (b.dur.mul(a._dots === 1 ? F(3, 2) : F(7, 4)).div(b._dots === 1 ? F(3, 2) : F(1)).eq(a.dur)) { b.dur = a.dur; b._dots = a._dots; }
      }
      // Encore: 한 기둥에 머리가 여럿(화음)이면 기둥 끝 쪽 머리만 그 성부, 나머지 하나는 반대 성부(장구의 덩), 더 있으면 버린다
      if (false && pg.encore) {   // 시험해 보니 Encore 파트·총보 사이 일치가 나빠져 꺼 둠
        const byStem = new Map();
        for (const n of headNotesAll) if (n._stem != null && !n.grace) { const k = n._stem.toFixed(1) + (n._up ? 'u' : 'd'); if (!byStem.has(k)) byStem.set(k, []); byStem.get(k).push(n); }
        const drop = new Set();
        for (const grp of byStem.values()) {
          if (grp.length < 2) continue;
          grp.sort((a, b) => grp[0]._up ? a.y - b.y : b.y - a.y);        // 기둥 끝에 가까운 머리부터
          const other = grp[0].voice === 'R' ? 'L' : 'R';
          const busy = headNotesAll.some(o => o.voice === other && !o.grace && Math.abs(o.x - grp[0].x) < 2 && !grp.includes(o));
          grp.slice(1).forEach((n, i) => { if (i === 0 && !busy && Math.abs(n.y - grp[0].y) > 2) n.voice = other; else drop.add(n); });
        }
        if (drop.size) for (let i = headNotesAll.length - 1; i >= 0; i--) if (drop.has(headNotesAll[i])) headNotesAll.splice(i, 1);
      }
      // 선율 악보에서 한 기둥에 붙은 여러 머리(화음): 첫 머리만 길이 계산에 쓰고 나머지는 같은 때 함께 울린다
      if (pitchedStaff) {
        const groups = new Map();
        // 같은 기둥: 기둥 가로 자리가 0.6pt 안이면 한 묶음(예전에는 0.25pt 칸으로 반올림해, 222.77·222.95처럼 칸 경계에 걸친 2도 화음이
        // 두 묶음으로 갈려 윗머리가 뒤 음으로 밀렸다 — 연변목가 양금 2마디)
        const stemKeys = [];
        // 기둥 없는 음(온음표): 머리를 비켜 적은 2도 화음·같은 음 둘(달빛항해 해금 138마디, 프론티어 거문고 44마디)은 가로로 머리 하나 폭쯤 떨어져 있다.
        // 예전에는 x를 반올림한 값이 같을 때만 한 묶음이어서 차례로 치는 온음표 둘로 읽어 마디가 2/1이 되었다 → 같은 성부에서 머리 폭(1.9칸) 안에 이어진 것은 한 묶음(전체 폭 2.4칸까지)
        const spC = (st.bottom - st.top) / 4 || 2.5, xKey = new Map();
        {
          const loose = headNotesAll.filter(n => !n.grace && n._stem == null).sort((a, b) => a.x - b.x);
          const open = {};
          for (const n of loose) {
            // 온음표(길이 1 이상) 머리끼리만: 기둥을 못 찾은 4분·8분 머리는 예전대로 x가 거의 같을 때만 묶는다(멋으로 사는 세상 25현 113마디의 이어진 두 음)
            if (n.dur.v < 1) { xKey.set(n, n.voice + 'x' + Math.round(n.x)); continue; }
            const o = open[n.voice];
            if (o && n.x - o.last < spC * 1.9 && n.x - o.x0 < spC * 2.4) { o.last = n.x; xKey.set(n, o.k); }
            else { const k = n.voice + 'x' + n.x.toFixed(2); open[n.voice] = { k, x0: n.x, last: n.x }; xKey.set(n, k); }
          }
        }
        for (const n of headNotesAll) {
          if (n.grace) continue;
          let k;
          if (n._stem != null) {
            const hit = stemKeys.find(q => q.v === n.voice && Math.abs(q.s - n._stem) < 0.6);
            if (hit) k = hit.k; else { k = n.voice + 's' + stemKeys.length; stemKeys.push({ v: n.voice, s: n._stem, k }); }
          } else k = xKey.get(n);
          if (!groups.has(k)) groups.set(k, []); groups.get(k).push(n);
        }
        for (const g of groups.values()) if (g.length > 1) {
          g.sort((a, b) => a.x - b.x || a.y - b.y);
          // 한 기둥의 머리는 길이가 같다: 점이 붙은 머리가 있으면(2도 화음 등에서 점 하나를 두 머리가 나눠 씀) 모두 점음표로
          const sm = g.filter(n => n._stem != null), mx = sm.reduce((b, n) => (n._dots || 0) > (b?._dots || 0) ? n : b, null);
          if (mx && mx._dots) for (const n of sm) if ((n._dots || 0) < mx._dots && n.dur.mul(mx._dots === 1 ? F(3, 2) : F(7, 4)).div(n._dots === 1 ? F(3, 2) : F(1)).eq(mx.dur)) { n.dur = mx.dur; n._dots = mx._dots; }
          // 기둥 없는 음(온음표)은 x가 거의 같을 때만
          for (const n of g.slice(1)) if (n.dur.eq(g[0].dur)) n.chordOf = g[0];   // 기둥 없는 음은 위에서 머리 폭 안의 것끼리만 묶였다
        }
      }
      // 타악 오선에서 한 기둥에 머리가 둘(장구 덩 등): 기둥 끝 쪽 머리는 그 성부, 다른 머리는 같은 때 반대 성부로 친다
      // (전에는 같은 성부의 음 둘로 이어 읽어 마디가 길어졌음)
      if (!pitchedStaff) {
        const byStem = new Map();
        for (const n of headNotesAll) if (n._stem != null && !n.grace) { const k = n.voice + Math.round(n._stem * 4); if (!byStem.has(k)) byStem.set(k, []); byStem.get(k).push(n); }
        for (const grp of byStem.values()) {
          if (grp.length < 2) continue;
          grp.sort((a, b) => grp[0]._up ? a.y - b.y : b.y - a.y);
          const main = grp[0];
          grp.slice(1).forEach(n => { if (Math.abs(n.y - main.y) > 1 && n.dur.eq(main.dur)) { n.chordOf = main; n.voice = main.voice === 'R' ? 'L' : 'R'; } });
        }
      }
      const notes = [...headNotesAll, ...rests.map(g => makeNote(g, true))];
      const headNotes = notes.filter(n => !n.rest);
      // 454번: 빗금 두 개짜리(Maestro 64·65)도 트레몰로 — 남도아리랑 해금·아쟁·신디(♩.=52)의 1,000곳쯤이 긴 음 하나로만 났음. 빗금 하나(33·243)는 8분음표로 나눠 치기(아래 splitSlash8)
      const isMae = g => /Maestro|Petrucci|\(MusicFont\)/i.test(g.font) && !/Anastasia|Percussion|Text|Wide/i.test(g.font);
      for (const t of sg.filter(g => g.code === TREMOLO3 || ([64, 65, 33, 243].includes(g.code) && isMae(g)))) {
        // 빗금은 기둥 위에 놓이므로 그 기둥의 음부터(연변목가 양금 7마디: 촘촘한 악보에서 앞 음이 더 가까워 굴림이 앞 음으로 감)
        const onStem = headNotes.filter(n => !n.grace && n._stem != null && Math.abs(n._stem - cx(t)) < t.size * 0.1 && Math.abs(n.y - t.oy) < t.size * 3);
        const c = onStem.length ? onStem : headNotes.filter(n => !n.grace && Math.abs(n.x - cx(t)) < 8);
        if (c.length) c.reduce((b, n) => Math.hypot(n.x - cx(t), n.y - t.oy) < Math.hypot(b.x - cx(t), b.y - t.oy) ? n : b)[t.code === 33 || t.code === 243 ? 'slash8' : 'tremolo'] = true;
      }

      {
        const spS = (st.bottom - st.top) / 4 || 2.5;
        for (const d of sg.filter(g => g.code === 46)) {
          if (headNotes.some(n => Math.abs(n.y - d.oy) < spS * 0.5 && cx(d) - n.x > spS * 0.6 && cx(d) - n.x < spS * 2.6)) continue;   // 부점(음표 오른쪽 같은 높이의 점)
          const c = headNotes.filter(n => !n.grace && Math.abs(n.x - cx(d)) < spS * 0.9 && Math.abs(n.y - d.oy) > spS * 0.55 && Math.abs(n.y - d.oy) < spS * 3.2);
          if (c.length) c.reduce((b, n) => Math.abs(n.y - d.oy) < Math.abs(b.y - d.oy) ? n : b).staccato = true;
        }
        // 테누토(음표 위·아래의 짧은 가로줄 '-', 악보 글꼴): 음 길이를 꽉 채워 조금 무게 있게
        for (const d of sg.filter(g => g.code === 45 && isMusicFont(g.font))) {
          const c = headNotes.filter(n => !n.grace && Math.abs(n.x - cx(d)) < spS * 0.9 && Math.abs(n.y - d.oy) > spS * 0.5 && Math.abs(n.y - d.oy) < spS * 3.2);
          if (c.length) c.reduce((b, n) => Math.abs(n.y - d.oy) < Math.abs(b.y - d.oy) ? n : b).tenuto = true;
        }
      }
      // 454번: 한 글자로 묶인 표시도 — Maestro 249·223(악센트+스타카토), 137·138(악센트+테누토), 94(^), 171·216(쐐기 = 짧게). 1,900곳쯤이 표시 없이 보통 음으로 났음
      const COMBO = { 249: 's', 223: 's', 137: 't', 138: 't' };
      for (const a of sg.filter(g => g.code === ACCENT || ((g.code in COMBO || g.code === 171 || g.code === 216) && isMae(g)) || (g.code === 94 && (isMae(g) || /Opus/i.test(g.font)) && !/Text|Special|Chords|Metronome/i.test(g.font)))) {
        // 454번: 예전에는 오선 가운데보다 위에 있는 악센트는 윗성부(머리가 가운데보다 위), 아래는 아랫성부 음만 찾아서, 선율 악보에서 음과 반대쪽에 적힌 악센트
        //  (낮은 음 위의 > 등)가 모두 빠졌다 — 샘플 208개의 악센트 25,600개 가운데 22,500개. 그 가로 자리에 두 성부가 다 있을 때만 위·아래로 가름
        // 기둥 끝 쪽에 적힌 것은 머리가 아니라 기둥에 맞춰 놓기도 함(남도아리랑 북 159마디: 촘촘한 악보에서 뒤 음으로 감)
        const dx = n => { const h = Math.abs(n.x - cx(a)); return h < 0.8 || n._stem == null || !(n._up ? a.oy < n.y : a.oy > n.y) ? h : Math.min(h, Math.abs(n._stem - cx(a)) + 0.8); };
        const all = headNotes.filter(n => !n.grace && dx(n) < 5), want = a.oy < st.mid ? 'R' : 'L';
        const c = all.some(n => n.voice === want) ? all.filter(n => n.voice === want) : all;
        if (!c.length) continue;
        const n = c.reduce((b, n) => dx(n) < dx(b) ? n : b), k = COMBO[a.code];
        if (a.code !== 171 && a.code !== 216) n.accent = true;
        if (k === 't') n.tenuto = true; else if (k || a.code === 171 || a.code === 216) n.staccato = true;
      }
      // 잇단음표 숫자 → 길이 배율 (3: 셋을 둘 자리, 4: 넷을 셋 자리, 5·7: 넷 자리, 6: 넷 자리)
      const TUP_F = { 51: F(2, 3), 52: F(3, 4), 53: F(4, 5), 54: F(2, 3), 55: F(4, 7), 57: F(2, 3) };
      // 두 오선 사이의 숫자: 아래(위) 오선에 더 가까워도, 숫자 바로 옆 빔이 이 오선의 것이면 이 오선의 잇단음표(엇갈린 기둥 묶음 아래 숫자 — 아침을 두드리는 소리 가야금 147마디)
      const beamNear = g => {   // 숫자에 가장 가까운 빔이 이 오선의 것일 때만
        const bs = beamList.filter(b => b.x0 - 2 <= cx(g) && cx(g) <= b.x1 + 2).map(b => ({ d: Math.abs(b.yAt(cx(g)) - cy(g)), y: b.yAt(cx(g)) })).sort((a, b) => a.d - b.d);
        return bs.length > 0 && bs[0].d < 16 && staffOf(bs[0].y) === si;
      };
      // 454번: 괄호가 있으면 괄호 안 음표(기둥 끝·머리)가 가장 가까운 오선의 것 — 큰보표 파트보에서 윗오선 아래 괄호가 아래 오선 가운데에 더 가까워 셋잇단을 못 읽던 것
      for (const t of tupletNums.filter(g => { const own = tupInfo(g).own; return own != null ? own === si : staffOf(g.oy) === si || (Math.abs(staffOf(g.oy) - si) === 1 && beamNear(g)); })) {
        const tf = TUP_F[t.code] || F(2, 3), tk = t.code - 48;
        const tf9 = n => t.code === 57 && n.dur.eq(F(1, 32)) ? F(8, 9) : tf;   // 454번: 32분음표 아홉은 여덟 자리(프론티어 Piano 119마디 — 2/3로 세어 한 박이 모자랐음)
        const voice = t.oy < st.mid ? 'R' : 'L';
        const br = tupInfo(t).br;
        if (br) {
          // 잇단음표 숫자와 세로로 가장 가까운 음표의 성부에 적용 (숫자가 오선 위에 있어도 아랫성부일 수 있음)
          const inBr = notes.filter(n => !n.grace && br.x0 - 4 <= n.x && n.x <= br.x1 + 4);
          const v = inBr.length ? inBr.reduce((b, n) => Math.abs(n.y - t.oy) < Math.abs(b.y - t.oy) ? n : b).voice : voice;
          // 괄호 바로 뒤(4pt 안)의 음까지 넣으면 잇단 길이가 안 맞고, 괄호 안쪽(1.5pt) 음만으로 (가장 짧은 음 × 숫자)와 꼭 맞으면 안쪽 음만 —
          // 프론티어 Piano 93마디: ♩♪ 셋잇단 바로 뒤 ♩(파)까지 셋잇단으로 읽어 파솔파를 함께 줄여 침(196번)
          const xsT = arr => [...new Set(arr.map(n => Math.round(n.x)))], oneT = arr => xsT(arr).map(x => arr.find(n => Math.round(n.x) === x));
          const fits = arr => { const o = oneT(arr); if (!o.length) return false; const u = o.reduce((a, n) => n.dur.lt(a) ? n.dur : a, F(1)); return frSum(o.map(n => n.dur)).eq(u.mul(F(tk))); };
          const vIn = inBr.filter(n => n.voice === v), vTight = vIn.filter(n => br.x0 - 1.5 <= n.x && n.x <= br.x1 + 1.5);
          (vTight.length < vIn.length && fits(vTight) && !fits(vIn) ? vTight : vIn).forEach(n => { n.tuplet = tf; });
          // 괄호 안 그 성부 음이 숫자보다 적고, 기둥 방향만 다른 다른 성부 음을 더하면 가로 자리가 숫자와 꼭 맞으면 그 음도 잇단음표
          // (한 성부 선율의 셋잇단에서 첫 음만 기둥이 아래로 — 미락흘 소금 86마디)
          const xsOf = arr => [...new Set(arr.map(n => Math.round(n.x)))];
          const inB2 = inBr.filter(n => br.x0 - 1.5 <= n.x && n.x <= br.x1 + 1.5);   // 빽빽한 악보에서 옆 묶음 음이 끼지 않게 괄호 안쪽만
          const mine = inB2.filter(n => n.voice === v), oth = inB2.filter(n => n.voice !== v && !n.tuplet);
          // 가로 자리마다 음 하나씩, 모두 합친 길이가 (가장 짧은 음 × 숫자)와 같을 때 (4분+8분 셋잇단처럼 음 수가 숫자보다 적어도 — Frontier 대피리 142마디)
          if (mine.length && oth.length && xsOf(mine).length + xsOf(oth).length === xsOf(inB2).length) {
            const one = arr => xsOf(arr).map(x => arr.find(n => Math.round(n.x) === x));
            const sum = arr => frSum(one(arr).map(n => n.dur)), unit = one(inB2).reduce((a, n) => n.dur.lt(a) ? n.dur : a, F(1));
            if (sum(inB2).eq(unit.mul(F(tk))) && sum(mine).lt(unit.mul(F(tk)))) oth.forEach(n => { n.tuplet = tf; });
          }
        } else {
          // 괄호 없이 숫자 3만 빔 묶음 위·아래에 적힌 경우: 숫자 가운데에 놓인 이웃한 음표 3개
          const near = notes.filter(n => !n.grace && Math.abs(n.x - cx(t)) < 20);
          if (near.length && t.code === 57) {
            // 9잇단: 숫자 위·아래의 가장 긴 빔이 덮는 음표·쉼표 전부
            const v = near.reduce((b, n) => Math.abs(n.y - t.oy) < Math.abs(b.y - t.oy) ? n : b).voice;
            const bm = beamList.filter(b => b.x0 - 3 <= cx(t) && cx(t) <= b.x1 + 3 && Math.abs(b.yAt(cx(t)) - t.oy) < 25).sort((a, b) => (b.x1 - b.x0) - (a.x1 - a.x0))[0];
            const inSpan = n => n.x >= bm.x0 - 5 && n.x <= bm.x1 + 5;
            const solo = bm && !notes.some(n => !n.rest && n.voice !== v && inSpan(n));
            if (bm) notes.forEach(n => { if ((n.voice === v || (n.rest && solo)) && !n.grace && inSpan(n)) n.tuplet = tf9(n); });
          } else if (near.length) {
            // 숫자와 세로로 가까운 음의 성부부터, 거기에 숫자 가운데 놓인 음 묶음이 없으면 다른 성부로
            // (기둥이 엇갈린 두 묶음: 위 숫자가 아래 기둥 묶음 위에 — 아침을 두드리는 소리 가야금 147마디)
            // 괄호 없는 숫자는 빔 쪽에 적는다: 오선 밖 위면 윗성부(기둥 위), 아래면 아랫성부부터
            // (빔이 숫자 바로 옆에 있을 때만 — 빔 없는 4분음표 셋잇단은 머리 쪽에 곡선 괄호와 함께 적기도 함)
            const beamSide = beamList.some(b => b.x0 - 2 <= cx(t) && cx(t) <= b.x1 + 2 && Math.abs(b.yAt(cx(t)) - cy(t)) < 16);
            const v0 = beamSide && cy(t) < st.top - 2 ? 'R' : beamSide && cy(t) > st.bottom + 2 ? 'L' : near.reduce((b, n) => Math.abs(n.y - t.oy) < Math.abs(b.y - t.oy) ? n : b).voice;
            for (const v of [v0, v0 === 'R' ? 'L' : 'R']) {
              const xs = [...new Set(notes.filter(n => n.voice === v && !n.grace).map(n => Math.round(n.x * 10) / 10))].sort((a, b) => a - b);
              let best = null, bd = 1e9;
              for (let i = 0; i + tk - 1 < xs.length; i++) { const d = Math.abs((xs[i] + xs[i + tk - 1]) / 2 - cx(t)); if (d < bd) { bd = d; best = i; } }
              const wide = best != null && notes.filter(n => n.voice === v && !n.grace && n.x >= xs[best] - 0.2 && n.x <= xs[best + tk - 1] + 0.2).every(n => !n.dur.lt(F(1, 4)));   // 4분음표 이상 셋잇단은 간격이 넓다 (화랑 25현 203마디)
              // 454번: 숫자 바로 옆 빔이 꼭 그 음들만 묶으면 간격이 넓어도(달빛항해 가야금 파트보 107마디 — 25pt씩 벌어진 셋잇단 둘을 못 읽어 다섯 박으로)
              const beamed = best != null && bd < 6 && beamList.some(b => Math.abs(b.yAt(cx(t)) - cy(t)) < 16 && b.x0 > xs[best] - 6 && b.x0 < xs[best] + 8 && b.x1 > xs[best + tk - 1] - 6 && b.x1 < xs[best + tk - 1] + 8);
              if (best != null && bd < 6 && (beamed || xs[best + tk - 1] - xs[best] < (wide ? Math.max(20, normSize * 1.6) : 20) * (tk - 1))) {
                const lo = xs[best] - 0.2, hi = xs[best + tk - 1] + 0.2;
                // 다른 성부로 넘어간 경우는 더 조심: 이미 잇단음표인 음·마디선을 넘는 묶음·4분음표 이상이 끼면 버림(고구려의 혼 피리 84마디)
                const win = notes.filter(n => n.voice === v && !n.grace && n.x >= lo && n.x <= hi);
                if (v !== v0 && (win.some(n => n.tuplet || !n.dur.lt(F(1, 4))) || bars.some(b => b[0] > lo && b[0] < hi))) break;
                notes.forEach(n => { if (n.voice === v && !n.grace && n.x >= lo && n.x <= hi) n.tuplet = tf; });
                break;
              }
            }
          }
        }
      }
      // 두 성부가 같은 리듬으로 함께 치는 잇단음표(화음을 윗·아랫성부로 나눈 경우): 숫자는 한 성부 쪽에만 있으므로,
      // 다른 성부에도 잇단음표 음과 같은 자리(x)에만 음이 놓여 있으면 그 음들도 잇단음표로 본다
      {
        const tupl = notes.filter(n => n.tuplet && !n.grace);
        const groups = [];
        for (const n of tupl.sort((a, b) => a.x - b.x)) { const g = groups.find(g => g.v === n.voice && n.x - g.xs[g.xs.length - 1] < 40); if (g) g.xs.push(n.x); else groups.push({ v: n.voice, xs: [n.x], tf: n.tuplet }); }
        for (const g of groups) {
          if (g.xs.length < 2) continue;
          const lo = g.xs[0] - 1.5, hi = g.xs[g.xs.length - 1] + 1.5;
          for (const v of ['R', 'L']) {
            if (v === g.v) continue;
            const other = notes.filter(n => n.voice === v && !n.grace && n.x >= lo && n.x <= hi);
            if (other.length < 2 || other.some(n => n.tuplet)) continue;
            const ox = [...new Set(other.map(n => Math.round(n.x)))];
            if (ox.length === new Set(g.xs.map(x => Math.round(x))).size && ox.every(x => g.xs.some(t => Math.abs(t - x) < 1.6))) other.forEach(n => { n.tuplet = g.tf; });
          }
        }
      }
      const curvePairs = [];   // 곡선의 시작 음·끝 음 (음높이를 정한 뒤 이음줄인지 가린다 — MusicXML 내보내기용)
      const tieCurves = new Set();   // 붙임줄로 쓴 곡선(단을 넘는 붙임줄 포함) — 단을 넘는 이음줄 찾기에서 뺀다(299번)
      // 곡선 주인 가리기(184번): 빽빽한 총보에서 위 오선 화음의 아래쪽 붙임줄이 아래 오선 머리 가까이 지나 이 오선 음의 붙임줄로 읽히던 것
      // (소나기 거문고 6·8·10…마디: 가야금 붙임줄이 거문고 C3·C2에 붙어 짝수 마디 첫 박을 치지 않음 — 173번부터). 곡선 양 끝 가로 자리에
      // 다른 오선의 머리가 있고, 그 머리가 이 오선의 머리보다 곡선에 더 가까우면(양 끝 모두) 그 곡선은 이 오선 것이 아니다
      const headCodes = new Set([HEAD_FILLED, HEAD_HALF, HEAD_WHOLE]), myHeads = new Set(heads);
      const pageHeads = pg.glyphs.filter(h => headCodes.has(h.code) && isMaestro(h));
      const nearAt = (arr, x, lo, hi, y) => { let d = 1e9; for (const h of arr) { const hx = (h.x0 + h.x1) / 2; if (hx >= x + lo && hx <= x + hi) d = Math.min(d, Math.abs(h.oy - y)); } return d; };
      const foreignCurve = c => {
        const ccy = (c.y0 + c.y1) / 2;
        const oth = pageHeads.filter(h => !myHeads.has(h) && Math.abs(h.oy - ccy) < 14);
        if (!oth.length) return false;
        const mine = pageHeads.filter(h => myHeads.has(h));
        const o0 = nearAt(oth, c.x0, -10, 6, ccy), o1 = nearAt(oth, c.x1, -6, 12, ccy);
        if (o0 > 12 || o1 > 12) return false;
        const m0 = nearAt(mine, c.x0, -10, 6, ccy), m1 = nearAt(mine, c.x1, -6, 12, ccy);
        const spc = (st.bottom - st.top) / 4 || 3;   // 확실할 때만: 이 오선 머리가 다른 오선 머리보다 오선 간격 3칸 넘게 더 멀 때(애매한 곡선은 예전대로)
        // 타악 오선(장구 등 — 한 줄이거나 흐린 작은 5줄)은 3칸(9pt) 기준이 너무 큼 — 아래 오선 덧줄 위 음(소나기 소금 93·97·192마디)의
        // 붙임줄이 장고 머리 4.7pt(소금 머리 2.8pt) 옆을 지나 장고 붙임줄로 읽혀 장고 음이 빠지던 것(251번). 양 끝 모두 다른 오선 머리가 1pt 넘게 더 가까우면 남의 곡선
        const gap = !pitchedStaff ? 1 : spc * 3;
        if (!(m0 > o0 + gap && m1 > o1 + gap)) return false;
        // 이 오선에도 같은 자리(양 끝 ±8pt)에 곡선이 있으면 예전대로 둔다 — 그 곡선이 이음줄 모양이라 붙임줄로 못 잡던 것을
        // 남의 곡선이 대신 잡아 주던 마디(9203ad49 소금 79: 같은 음 E.~E)를 깨지 않게
        // (타악 오선은 위아래 8pt 안만 — 25pt면 소금 아래 대금 줄 곡선까지 '이 오선 곡선'으로 세어 소금 곡선을 장고 것으로 두었음, 251번)
        const band = !pitchedStaff ? 8 : 25;
        return !curves.some(o => o !== c && Math.abs(o.x0 - c.x0) < 8 && Math.abs(o.x1 - c.x1) < 8 && (o.y0 + o.y1) / 2 > st.top - band && (o.y0 + o.y1) / 2 < st.bottom + band);
      };
      // 454번: 4pt보다 좁은 곡선 — 바짝 붙은 두 음 사이의 붙임줄(월광 총보 201마디 화음, 방황 95마디)과 단 맨 앞에서 넘어오는 붙임줄 끝(Encore는 반쪽만 짧게: 방황 87·62·35마디)도 붙임줄.
      // 장식 기호·꾸밈음 이음줄의 작은 곡선과 헷갈리지 않게 양 끝 음 높이가 같고 곡선이 그 높이에서 1.6칸 안, 곡선이 두 머리 사이를 꼭 채울 때만(전에는 모두 버려 이어진 음을 다시 침)
      const tinyTie = c => {
        if (c.width < staffSp * 0.6 || c.height > staffSp) return false;
        const y = (c.y0 + c.y1) / 2, hn = headNotes.filter(n => Math.abs(n.x - c.x0) < staffSp * 6);
        const R = hn.filter(n => !n.grace && Math.abs(n.y - y) < staffSp * 1.6 && n.x > c.x1 - staffSp * 0.4 && n.x - c.x1 < staffSp * 1.4);
        const L = hn.filter(n => !n.grace && Math.abs(n.y - y) < staffSp * 1.6 && n.x < c.x0 + staffSp * 0.4 && c.x0 - n.x < staffSp * 1.4);
        let best = null;
        for (const r of R) for (const l of L) if (l.x < r.x - 1 && Math.abs(l.y - r.y) < 0.6 && !headNotes.some(o => o.x > l.x + 0.6 && o.x < r.x - 0.6) && (!best || Math.abs(r.y - y) < Math.abs(best[1].y - y))) best = [l, r];
        if (!best && R.length && c.x0 - st.x0 < 70 && !headNotes.some(o => o.x < c.x0 + 1)) best = [null, R.sort((p, q) => p.x - q.x || Math.abs(p.y - y) - Math.abs(q.y - y))[0]];
        if (best) tinyPair.set(c, best);
        return !!best;
      };
      const tinyPair = new Map();
      const scurves = curves.filter(c => !(st.top - 40 < c.y0 && c.y0 < st.bottom + 40) || !foreignCurve(c));
      // 454번: 앞 단 끝에서 넘어온 붙임줄(이 단에서 새로 나가는 것과 섞이지 않게 따로) — 예전에는 이 단 끝에서 나가는 붙임줄이 '이 단'의 첫 음을 이은 음으로 만들어
      // 타악은 단 첫 음이 안 울리고(얼씨구야 Cym. 160마디 𝅝.), 다음 단의 이은 음은 다시 쳤음
      const tieIn = { ...pendingTie }; for (const v of Object.keys(pendingTie)) delete pendingTie[v];
      // 화음 붙임줄 차례 짝짓기(172번): 같은 자리(양 끝 ±2pt)의 곡선 수가 양 끝 화음의 머리 수와 같고 양 끝 머리 높이가 하나하나 같으면,
      // 곡선을 위에서부터 머리에 차례로 짝짓는다 — '가장 가까운 머리'로 고르면 두 곡선이 같은 음을 잡고 한 음이 남아 다시 울림
      // (소나기 피리 169·가야금2 159·신디2 260마디: 3음 화음의 맨 위 음). 화음의 모든 음이 이어지므로 예전 붙임줄은 그대로 남는다
      const rankTie = new Map();
      {
        const cs = scurves.filter(c => st.top - 30 < c.y0 && c.y0 < st.bottom + 30 && (c.width >= 4 || tinyTie(c))), used = new Set();
        const hn = headNotes.filter(n => !n.grace);
        for (const c of cs) {
          if (used.has(c)) continue;
          // 같은 자리 묶기: 이웃 곡선과 3pt 안이면 이어 붙여 모음(전체 벌어짐 6pt까지) — 3음 화음의 곡선 시작이 2.5pt씩 계단으로 엇갈려(미락흘 syn. 92마디: 495·497.5·500)
          // 맨 위 곡선이 묶음에서 빠지고 G가 다시 울리던 것. (3pt: 위·아래 곡선 시작이 2.3pt 엇갈림 — 소나기 태평소 41마디)
          const g0 = [c]; for (let grew = true; grew;) { grew = false; for (const o of cs) if (!used.has(o) && !g0.includes(o) && g0.every(q => Math.abs(o.x0 - q.x0) < 6 && Math.abs(o.x1 - q.x1) < 6) && g0.some(q => Math.abs(o.x0 - q.x0) < 3 && Math.abs(o.x1 - q.x1) < 3)) { g0.push(o); grew = true; } }
          g0.forEach(o => used.add(o));
          // 같은 자리에 두 번 잡힌 곡선(테두리·채움이 따로 곡선 후보가 된 경우)은 하나로 — 소나기 신디 137마디
          const g = []; for (const o of g0.sort((p, q) => (p.y0 + p.y1) - (q.y0 + q.y1))) if (!g.some(q => Math.abs((q.y0 + q.y1) - (o.y0 + o.y1)) < 2)) g.push(o);
          if (g.length < 2) continue;
          const ends = hn.filter(n => c.x1 - 6 <= n.x && n.x <= c.x1 + 12 && n.x > c.x0 + 2); if (!ends.length) continue;
          // 같은 높이에 두 번 그린 머리(두 성부가 같이 치는 음 — 소나기 태평소 41마디 온음표)는 하나로
          const uniqY = arr => arr.filter((n, i) => !arr.slice(0, i).some(o => Math.abs(o.y - n.y) < 0.5));
          const ex = Math.min(...ends.map(n => n.x)), en = uniqY(ends.filter(n => n.x < ex + 2).sort((p, q) => p.y - q.y));
          const sts = hn.filter(n => c.x0 - 10 <= n.x && n.x <= c.x0 + 4); if (!sts.length) continue;
          const sx = Math.max(...sts.map(n => n.x)), sn = uniqY(sts.filter(n => n.x > sx - 2).sort((p, q) => p.y - q.y));
          // 화음 높이 범위(위·아래 1.6칸 밖까지) 안의 곡선만 — 큰보표 아래 오선 쪽 곡선까지 세어 개수가 안 맞던 것(소나기 신디 79마디)
          const hs = (st.bottom - st.top) / 4 || 7, cy = o => (o.y0 + o.y1) / 2, dist = o => Math.min(...en.map(n => Math.abs(cy(o) - n.y)));
          // 곡선이 머리보다 많으면(위·아래 오선의 곡선·높이 큰 이음줄이 같은 자리에) 화음에 가장 가까운 것을 머리 수만큼(오선 간격 3칸 안) — 소나기 신디 79, 프론티어 대금 80
          const g2 = g.length === en.length ? g : [...g].sort((p, q) => dist(p) - dist(q)).slice(0, en.length).filter(o => dist(o) < hs * 3);
          if (en.length !== g2.length || sn.length !== g2.length || sn.some((n, i) => Math.abs(n.y - en[i].y) > 1)) continue;
          if (headNotes.some(o => !o.grace && o.x > sx + 2 && o.x < ex - 2)) continue;   // 사이에 다른 머리 — 이음줄일 수 있음
          g2.sort((p, q) => (p.y0 + p.y1) - (q.y0 + q.y1)).forEach((o, i) => rankTie.set(o, [sn[i], en[i]]));
        }
      }
      for (const c of scurves) {
        if (!(st.top - 30 < c.y0 && c.y0 < st.bottom + 30) || (c.width < 4 && !tinyTie(c))) continue;
        const ccy = (c.y0 + c.y1) / 2;
        const voice = ccy < st.mid ? 'R' : 'L';
        const vn = headNotes.filter(n => n.voice === voice && !n.grace);
        const start = vn.filter(n => c.x0 - 10 <= n.x && n.x <= c.x0 + 4 && Math.abs(n.y - ccy) < 10);
        const end = vn.filter(n => c.x1 - 6 <= n.x && n.x <= c.x1 + 12 && Math.abs(n.y - ccy) < 10 && n.x > c.x0 + 2);
        // 169번 — 붙임줄 짝짓기는 '예전에 읽던 것은 그대로, 확실히 틀린 경우만 바꾸고, 못 읽던 것은 조심해서 더하기'(159번이 월광을 망가뜨린 뒤 사용자 원칙).
        // dIn: 머리가 곡선 테두리 안으로 들어간 깊이(밖이면 0 이하). 1pt 넘게 안에 있으면 곡선이 가로지르는 머리 = 이 곡선의 임자가 아님
        const hd = (st.bottom - st.top) / 4 || 7;
        const dIn = n => Math.min(n.y - c.y0, c.y1 - n.y), dOut = n => (n.y < c.y0 ? c.y0 - n.y : n.y > c.y1 ? n.y - c.y1 : 0);
        // 같은 가로 자리의 머리들(화음) 가운데 예전 선택(old)을 바꾸는 것은 ① 예전 머리를 이미 다른 곡선이 잡았거나(뱃노래 피리 166마디 두 곡선이 같은 아랫음)
        // ② 예전 머리를 곡선이 가로지르고(1pt 넘게 안) 테두리 밖에 다른 머리가 있을 때(방황 피리·신디 화음 붙임줄)만 — 테두리 밖 머리 중 가장 가까운 것
        const better = (old, arr, flag) => {
          const same = arr.filter(n => Math.abs(n.x - old.x) < 2 && n !== old);
          if (!same.length) return old;
          const out = same.filter(n => dIn(n) <= 1 && !n[flag]).sort((p, q) => dOut(p) - dOut(q));
          if ((old[flag] || (dIn(old) > 1 && c.y1 - c.y0 <= hd * 1.2)) && out.length && dOut(out[0]) < hd) return out[0];   // ②는 납작한(붙임줄 모양) 곡선만 — 길고 높은 곡선은 여러 머리가 테두리 안에 든다(월광 피리 188마디)
          return old;
        };
        // 곡선 높이 쪽 성부에 끝 음이 없으면(한 기둥 화음: 위·아래 음이 같은 성부) 성부와 상관없이 곡선 높이에 가장 가까운 머리
        // (화음 붙임줄 둘 중 하나만 읽혀 나머지 음이 다시 울리던 문제: 바르도 대아쟁·거문고)
        let added = false;
        if (!end.length && pitchedStaff) {
          const all = headNotes.filter(n => !n.grace && c.x1 - 6 <= n.x && n.x <= c.x1 + 12 && Math.abs(n.y - ccy) < 6 && n.x > c.x0 + 2
            && headNotes.some(o => !o.grace && o !== n && Math.abs(o.y - n.y) < 1 && c.x0 - 10 <= o.x && o.x <= c.x0 + 4));   // 시작 쪽에도 같은 높이 머리
          if (all.length) { const mx = Math.min(...all.map(n => n.x)); const en0 = all.filter(n => n.x < mx + 2).reduce((b, n) => Math.abs(n.y - ccy) < Math.abs(b.y - ccy) ? n : b);
            const st0 = headNotes.filter(o => !o.grace && Math.abs(o.y - en0.y) < 1 && c.x0 - 10 <= o.x && o.x <= c.x0 + 4);
            // 사이에 다른 음표 머리가 있으면 같은 높이로 끝나는 이음줄(슬러)일 수 있으니 붙임줄로 보지 않는다
            const sx = st0.length ? Math.max(...st0.map(o => o.x)) : c.x0;
            if (!headNotes.some(o => !o.grace && o.x > sx + 1.5 && o.x < en0.x - 1.5)) { end.push(en0); start.push(...st0); } }
        }
        // 예전 규칙으로 못 찾았을 때만 더하기: 테두리 밖(1pt 안까지)으로 6pt 안의 머리, 시작 쪽에 같은 높이 머리, 사이 머리는 2도로 비켜 적은 화음(머리 너비 1.4배 안)은 빼고.
        // 키 큰 곡선(머리 1.2칸 넘게 — 다른 오선에서 올라오는 미끄러짐 선 끝, 월광 가야금 26마디)과 시작 머리에서 멀리 떨어져 시작하는 곡선은 붙임줄로 보지 않음. 타악 줄도(심벌 울림 잇기)
        if (!end.length && c.y1 - c.y0 <= hd * 1.2) {
          const all = headNotes.filter(n => !n.grace && c.x1 - 6 <= n.x && n.x <= c.x1 + 12 && dIn(n) <= 1 && dOut(n) < 6 && n.x > c.x0 + 2
            && headNotes.some(o => !o.grace && o !== n && Math.abs(o.y - n.y) < 1 && c.x0 - 10 <= o.x && o.x <= c.x0 + 4));
          if (all.length) { const mx = Math.min(...all.map(n => n.x)); const en0 = all.filter(n => n.x < mx + 2).sort((p, q) => dOut(p) - dOut(q))[0];
            const st0 = headNotes.filter(o => !o.grace && Math.abs(o.y - en0.y) < 1 && c.x0 - 10 <= o.x && o.x <= c.x0 + 4);
            const sx = st0.length ? Math.max(...st0.map(o => o.x)) : c.x0;
            if (st0.length && c.x0 - sx < hd * 1.6 && !headNotes.some(o => !o.grace && o.x > sx + hd * 1.4 && o.x < en0.x - hd * 1.4)) { end.push(en0); start.push(...st0); added = true; } }
        }
        // 타악 오선(꽹과리·장구 등)의 붙임줄(251번): 기둥이 위인 음(윗성부)의 붙임줄을 줄 아래에 그리면 곡선 높이로 아랫성부를 찾아 못 잡고,
        // 머리와 곡선 사이도 7pt 넘어 위 규칙에도 안 걸려 이어진 뒷음을 또 쳤음(미락흘 꽹과리 151·153마디 트라이앵글 ♩⌒♩.).
        // 성부와 상관없이 양 끝 같은 높이(1pt 안) 머리 짝, 곡선에서 12pt 안, 사이에 다른 머리(꾸밈음 포함) 없을 때만 — 같은 성부 짝이 있으면 그것을
        if (!end.length && !pitchedStaff && c.y1 - c.y0 <= 8) {
          const hn = headNotes.filter(n => !n.grace && Math.abs(n.y - ccy) < 12);
          const ens = hn.filter(n => c.x1 - 6 <= n.x && n.x <= c.x1 + 5 && n.x > c.x0 + 2);   // 끝 음은 곡선 끝 5pt 안(붙임줄은 0.7~2pt) — 9pt 뒤 음까지 잡던 것(프론티어 대고 83마디)
          const prs = [];
          for (const e of ens) for (const q of hn) if (q !== e && Math.abs(q.y - e.y) < 1 && c.x0 - 10 <= q.x && q.x <= c.x0 + 4 && q.x < e.x - 2) prs.push([q, e]);
          if (prs.length) {
            const ex = Math.min(...prs.map(p => p[1].x));
            const cand = prs.filter(p => p[1].x < ex + 2).sort((a, b) => (a[1].voice === voice ? 0 : 1) - (b[1].voice === voice ? 0 : 1) || Math.abs(a[0].x - c.x0) - Math.abs(b[0].x - c.x0));
            const [q, e] = cand[0];
            // 사이에 꾸밈음이 있어도 아님 — 음 ⌒ 꾸밈음
            if (!headNotes.some(o => o.x > q.x + 1.5 && o.x < e.x - 1.5)) { end.push(e); start.push(q); added = true; }
          }
        }
        // 454번: 높이가 큰(길게 휜) 붙임줄 — 곡선 테두리 가운데가 머리에서 멀어 못 잡고 다음 마디에서 다시 치던 것(달빛항해 양금 파트보 13~15마디 온음표, 대금 15→16마디 아랫음).
        // 곡선 양 끝 높이 바로 옆(2칸 안) 머리 둘이 같은 높이이고 그 둘이 이 쪽에서 곡선 끝에 가장 가까운 머리이며, 같은 성부의 머리가 사이에 하나도 없을 때만
        if (pitchedStaff && c.width > hd * 3 && !rankTie.has(c)) {
          const at = (x, y, lo, hi, dir) => {
            const a = []; let bd = 1e9;
            for (const h of pageHeads) { const hx = (h.x0 + h.x1) / 2; if (hx < x + lo || hx > x + hi) continue; const dy = (h.oy - y) * dir; if (dy < -hd * 0.6 || dy > hd * 2) continue; const d = Math.abs(hx - x) * 0.5 + Math.abs(dy); bd = Math.min(bd, d); a.push([h, d]); }
            const o = []; for (const [h, d] of a) if (d <= bd + hd && myHeads.has(h)) { const n = headNotes.find(n => !n.grace && Math.abs(n.x - (h.x0 + h.x1) / 2) < 0.5 && Math.abs(n.y - h.oy) < 0.5); if (n) o.push([n, d]); }
            return o;
          };
          let bp = null, bdir = 1;
          for (const dir of [1, -1]) {
            const yl = c.ly != null ? c.ly : dir > 0 ? c.y1 : c.y0, yr = c.ry != null ? c.ry : dir > 0 ? c.y1 : c.y0;
            if (dir > 0 ? Math.min(yl, yr) < c.y1 - hd : Math.max(yl, yr) > c.y0 + hd) continue;   // 위로 굽은 곡선은 끝이 아래쪽, 아래로 굽은 곡선은 끝이 위쪽
            const Q = at(c.x0, yl, -10, 4, dir), E = at(c.x1, yr, -6, 12, dir);
            for (const [q, dq] of Q) for (const [e, de] of E) {
              if (q === e || q.x > e.x - 2 || Math.abs(q.y - e.y) > 0.6 || (bp && dq + de >= bp[2])) continue;
              // 온음표 화음이 마디 끝 화음에 이어진 붙임줄 둘(프론티어 Piano 20마디 𝅝 화음 ⌒ ♩ 화음, 사이에 아랫성부 가락): 사이 음은 보지 않음
              const pair = q._stem == null && !q.dur.lt(F(1)) && headNotes.some(a => a !== q && Math.abs(a.x - q.x) < 1 && a._stem == null && a.dur.eq(q.dur) && headNotes.some(b => b !== e && Math.abs(b.x - e.x) < 1 && Math.abs(b.y - a.y) < 0.6));
              if (!pair && headNotes.some(o => o !== q && o !== e && o.x > q.x + 1.5 && o.x < e.x - 1.5 && !(Math.abs(o.y - q.y) < hd * 1.1 && Math.abs(o.y - q.y) > 0.6 && (o.x - q.x < hd * 1.6 || e.x - o.x < hd * 1.6)) && (o.voice === q.voice || o.voice === e.voice || Math.abs(o.y - q.y) < 0.6))) continue;   // 2도로 비켜 적은 화음 짝 머리는 사이 음이 아님
              bp = [q, e, dq + de]; bdir = dir;
            }
          }
          if (bp) {
            // 이미 같은 높이 짝을 찾았으면 이 짝이 곡선에 뚜렷이 더 가까울 때만 바꿈(두 성부가 같은 자리일 때 다른 성부의 음을 잡던 것 — Fly to the sky 소아쟁 40마디)
            const yy = bdir > 0 ? c.y1 : c.y0, old = []; for (const q of start) for (const e of end) if (q.x < e.x - 1 && Math.abs(q.y - e.y) < 1) old.push(Math.abs(q.y - yy));
            if (!old.length || Math.abs(bp[0].y - yy) + hd * 0.9 < Math.min(...old)) { end.length = 0; start.length = 0; end.push(bp[1]); start.push(bp[0]); added = true; }
          }
        }
        if (globalThis.__curveLog) globalThis.__curveLog.push({ pi, st: st.top, c: { x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1 }, voice, added, start: start.map(n => [n.x, n.y, n.voice]), end: end.map(n => [n.x, n.y, n.voice]) });
        // 단 맨 앞(왼쪽에 음표가 하나도 없음)에서 앞 단으로부터 넘어오는 붙임줄 끝: 성부와 상관없이 곡선 테두리 바로 바깥 머리에 잇는다
        // (소나기 피리·태평소 파트보 22마디: 화음 두 음이 모두 윗성부로 읽혀 아래 곡선이 아랫성부에서 끝 음을 못 찾고 C4를 다시 침)
        // 단 맨 앞 = 곡선이 오선 왼쪽 끝에서 70pt 안(음자리표·조표 자리)에서 시작하고 그 왼쪽에 음표·꾸밈음이 없음
        // (단 첫머리 꾸밈음 ⌒ 본음은 제외 — 월광 대금 148마디)
        if (!end.length && !start.length && c.y1 - c.y0 <= hd * 1.2 && c.x0 - st.x0 < 70 && !headNotes.some(o => o.x < c.x0 + 2)) {
          const all = headNotes.filter(n => !n.grace && c.x1 - 6 <= n.x && n.x <= c.x1 + 12 && dIn(n) <= 1 && dOut(n) < 6 && !n.tied);
          if (all.length) { const mx = Math.min(...all.map(n => n.x)); end.push(all.filter(n => n.x < mx + 2).sort((p, q) => dOut(p) - dOut(q))[0]); added = true; }
        }
        // 시작 음 없이 끝 음만 있는 아주 짧은 곡선(7pt 미만)이 꾸밈음 바로 뒤에 있거나 단 중간(왼쪽 60pt 안에 다른 음표)에 있으면 꾸밈음 이음줄
        // (장구 '기덕', 선율 꾸밈음 ⌒ 본음) — 예전에는 붙임줄로 보아 꾸밈음 뒤 본음을 치지 않았음(월광 대금 94·피리 175·대아쟁 115, 장구 74·120마디 등).
        // 단 맨 앞의 짧은 곡선(앞 단에서 넘어오는 붙임줄 끝 — 프론티어 대금 151, 달빛항해 대아쟁 20·145)은 그대로 붙임줄
        // 꾸밈음 바로 뒤 곡선은 12pt 미만까지(월광 소금·대금 96·98마디: 꾸밈음 ⌒ 온음표 곡선 7.5pt를 붙임줄로 읽어 꾸밈음·악센트가 빠졌음 — 260번)
        // 454번: 곡선이 본음 머리 위까지 들어와 본음이 '시작 음'으로도 잡힌 것(월광 장구 75~85마디 — 꾸밈음 뒤 둘째 박 ♪를 치지 않았음)도 시작 음이 없는 것
        const eMin = end.length ? Math.min(...end.map(n => n.x)) : 0;
        if (end.length && !start.some(n => n.x < eMin - 1) && c.x1 - c.x0 < 12 &&
          headNotes.some(o => o.grace ? (o.x < c.x0 + 2 && c.x0 - o.x < 10) : (c.x1 - c.x0 < 7 && o.x < c.x0 - 2 && c.x0 - o.x < 60))) end.length = 0;
        // 445번: 같은 높이 두 음 사이에 꾸밈음이 있고 곡선이 그 꾸밈음에서 시작하면 꾸밈음 ⌒ 본음 — 같은 음마다 앞꾸밈음을 단 곳(달빛항해 거문고 57마디 F♪⌒A♭ 다섯 번)을 붙임줄로 이어 한 번만 치던 것
        if (pitchedStaff && end.length && start.length) {
          const e0 = end.reduce((b, n) => n.x < b.x ? n : b), s0 = start.reduce((b, n) => n.x > b.x ? n : b);
          const g0 = headNotes.filter(o => o.grace && o.x > s0.x + 1 && o.x < e0.x - 1).reduce((b, o) => !b || Math.abs(o.x - c.x0) < Math.abs(b.x - c.x0) ? o : b, null);
          if (g0 && Math.abs(g0.x - c.x0) < 6 && Math.abs(g0.x - c.x0) < Math.abs(s0.x - c.x0) && Math.abs(g0.y - e0.y) > 1) { end.length = 0; start.length = 0; }
        }
        const tp = tinyPair.get(c), rk = rankTie.get(c) || (tp && tp[0] ? tp : null);
        if (rk) { end.length = 0; end.push(rk[1]); start.length = 0; start.push(rk[0]); }
        else if (tp) { end.length = 0; start.length = 0; end.push(tp[1]); }
        // 299번: 시작 음 없이 끝 음만 잡혔는데 곡선 왼쪽 끝에 다른 높이 머리만 있으면(같은 높이 머리 없음) 붙임줄이 아니라 높이가 다른 음을 잇는 이음줄
        // (달빛항해 해금 9→10→11→12마디 F4⌒F5⌒F4⌒F5 — 끝 음을 붙임줄 뒷음으로 보아 10·12마디가 울리지 않았음). 단 맨 앞에서 넘어오는 붙임줄 끝은 그 왼쪽에 머리가 없어 그대로
        // 끝 후보(화음) 가운데 시작 쪽에 같은 높이 머리가 있는 음이 따로 있으면 그 음만 붙임줄(해금 E♭·A♭ ⌒ E♭·G — 예전에는 x가 같은 첫 후보 G를 이어 G가 안 울리고 E♭가 다시 울렸음)
        else if (end.length && !start.length) {
          const e0 = end.reduce((b, n) => n.x < b.x ? n : b), same = (o, n) => Math.abs(o.y - n.y) < 1;
          const sh = headNotes.filter(o => !o.grace && c.x0 - 10 <= o.x && o.x <= c.x0 + 4 && o.x < e0.x - 2);
          if (sh.length && !sh.some(o => same(o, e0)) && sh.some(o => o.y > c.y0 - hd * 2 && o.y < c.y1 + hd * 2)) {
            // 같은 기둥의 다른 머리(다른 성부 포함 — 아래 better()가 고르던 것, 달빛항해 대금 113마디 위 A♭·아래 E♭)도 후보로
            // (곡선 끝에서 1.5칸 안 머리만 — 곡선이 닿지 않는 화음 아래 음은 아님: 프론티어 피아노 38마디 E♭5⌒D5 이음줄 아래 F4, 월광 피리 188마디 F4⌒C5 이음줄 아래 F4.
            //  끝 높이 ry를 알면 그것으로 — 비스듬한 곡선은 테두리가 시작 쪽 낮은 음 높이까지 덮음)
            const near1 = n => (c.ry != null ? Math.abs(n.y - c.ry) : dOut(n)) < hd * 1.5;
            const keep = [...new Set([...end, ...headNotes.filter(n => !n.grace && Math.abs(n.x - e0.x) < 2)])].filter(n => n.x < e0.x + 2 && near1(n) && sh.some(o => same(o, n)));
            end.length = 0;
            if (keep.length) { end.push(...keep); start.push(...sh.filter(o => keep.some(n => same(o, n)))); }
          }
        }
        if (end.length) {
          // 한 기둥 화음에서 시작·끝 후보가 여럿이면 같은 높이(1pt 안) 머리끼리 짝 — 그런 짝이 여럿이면 곡선에 가장 가까운 것.
          // 예전에는 x가 0.0002pt 작은 머리를 골라 화음 아래 곡선이 바뀐 가운데 음에 붙던 것(방황 피리 64→65마디: C를 다시 치고 바뀐 E를 이음).
          // 시작 머리가 없는 곡선(꾸밈음 이음줄·앞 단에서 넘어오는 끝)과 같은 높이 짝이 없으면 예전 그대로
          const near = (p, q) => dOut(p) - dOut(q) || Math.abs(p.y - ccy) - Math.abs(q.y - ccy);
          let pr = null;
          if (!rk && start.length > 1 || !rk && end.length > 1) {
            const ex0 = Math.min(...end.map(n => n.x)), sx0 = Math.min(...start.map(n => Math.abs(n.x - c.x0)));
            const es = end.filter(n => n.x < ex0 + 1), ss = start.filter(n => Math.abs(n.x - c.x0) < sx0 + 1);
            const cand = []; for (const e of es) for (const q of ss) if (Math.abs(e.y - q.y) < 1) cand.push([q, e]);
            if (cand.length) pr = cand.sort((a, b) => near(a[1], b[1]))[0];
            // 454번: 머리가 겹칠 만큼 바짝 붙은 음 셋(방황 모듬북 193마디 𝅘𝅥𝅯𝅘𝅥𝅯⌒♪)에서 한 머리가 시작·끝 후보에 모두 들면 곡선 양 끝에 가장 가까운 같은 높이 짝
            if (end.some(e => start.includes(e))) {
              const c2 = []; for (const e of end) for (const q of start) if (q.x < e.x - 1 && Math.abs(e.y - q.y) < 1 && !vn.some(o => o.x > q.x + 1 && o.x < e.x - 1)) c2.push([q, e, Math.abs(q.x - c.x0) + Math.abs(e.x - c.x1)]);
              if (c2.length) { c2.sort((a, b) => a[2] - b[2]); pr = [c2[0][0], c2[0][1]]; }
            }
          }
          const en = rk ? rk[1] : better(pr ? pr[1] : end.reduce((b, n) => n.x < b.x ? n : b), headNotes.filter(n => !n.grace), 'tied'); en.tied = true;
          const sn0 = pr ? pr[0] : start.length ? start.reduce((b, n) => Math.abs(n.x - c.x0) < Math.abs(b.x - c.x0) ? n : b) : null;
          const sn = rk ? rk[0] : sn0 ? better(sn0, headNotes.filter(n => !n.grace && n.x < en.x), '_tieOut') : null;
          if (sn) sn._tieOut = true;
          if (sn && sn !== en && sn.x < en.x) curvePairs.push([sn, en, voice]);
          tieCurves.add(c);
        }
        else if (start.length && c.x1 > st.x1 - 15) { if (!headNotes.some(n => !n.grace && start.every(q => n.x > q.x + 2))) pendingTie[voice] = start.map(n => (n.y - st.mid) / hd); tieCurves.add(c); }   // 454번: 단의 마지막 음에서 나갈 때만(앞 음에서 나가면 이음줄)
      }
      // 454번: 음이 셋 넘는 화음이 같은 화음으로 이어질 때 그 사이 곡선 수가 음 수만큼이면 모두 붙임줄 — 곡선을 하나씩 가까운 머리에 대면
      // 2도로 비켜 쌓인 화음에서는 몇 음만 이어지고 나머지를 마디마다 다시 쳤음(달빛항해 해금 139~147마디 여섯 음 화음)
      if (pitchedStaff) {
        const hw = (st.bottom - st.top) / 4 || 7, cols = [];
        for (const n of headNotes.filter(n => !n.grace && !n.rest).sort((a, b) => a.x - b.x)) { const c = cols[cols.length - 1]; if (c && n.x - c[0].x < hw * 1.7 && n.dur.eq(c[0].dur)) c.push(n); else cols.push([n]); }
        const xr = c => [c[0].x, c[c.length - 1].x], yr = c => [Math.min(...c.map(n => n.y)) - hw * 4, Math.max(...c.map(n => n.y)) + hw * 4];
        for (let i = 0; i < cols.length; i++) {
          const B = cols[i], A = cols[i - 1]; if (B.length < 2) continue;
          const [b0, b1] = xr(B), [t0, t1] = yr(B), into = c => c.x1 > b0 - hw * 2.5 && c.x1 < b1 + 2 && c.y0 > t0 && c.y1 < t1;
          let cs, prs = null, sure = false;
          if (A) {
            if (A.length !== B.length) continue;
            prs = B.map(n => [A.find(a => Math.abs(a.y - n.y) < 0.6), n]); if (prs.some(p => !p[0]) || new Set(prs.map(p => p[0])).size !== B.length) continue;
            const [a0, a1] = xr(A); cs = scurves.filter(c => into(c) && c.x0 > a0 - 2 && c.x0 < a1 + hw * 2.5);
          } else {   // 단 맨 앞: 앞 단에서 넘어오는 끝(앞 단 끝 화음이 같은 자리이고 거기서 나간 곡선이 음 수만큼이면 이 단의 짧은 토막을 못 읽었어도)
            cs = scurves.filter(c => into(c) && c.x1 - c.x0 < b1 - st.x0 && c.x0 - st.x0 < 90);
            const o = lineState.tieOut; if (o && o.length === B.length && B.every(n => o.some(p => Math.abs(p - (n.y - st.mid) / hw) < 0.2))) sure = true;
          }
          if ((!sure && cs.length < B.length) || B.every(n => n.tied)) continue;
          for (const c of cs) tieCurves.add(c);
          for (const n of B) n.tied = true;
          if (prs) for (const [a, n] of prs) { a._tieOut = true; if (!curvePairs.some(p => p[1] === n)) curvePairs.push([a, n, a.voice]); }
        }
        const Z = cols[cols.length - 1];
        lineState.tieOut = Z && Z.length > 1 && scurves.filter(c => c.x1 > st.x1 - 15 && c.x0 > Z[0].x - 2 && c.x0 < Z[Z.length - 1].x + hw * 2.5 && c.y0 > yr(Z)[0] && c.y1 < yr(Z)[1]).length >= Z.length ? Z.map(n => (n.y - st.mid) / hw) : null;
      }
      // 이음줄(슬러) 찾기: 붙임줄로 쓰이지 않은 곡선의 양 끝 가까이(위로 굽으면 음 위, 아래로 굽으면 음 아래)에 음이 있으면 그 두 음을 잇는다.
      // 소리에는 쓰지 않고 MusicXML 내보내기에서만 쓴다 (붙임줄 처리와 무관)
      {
        const taken = new Set(curvePairs.map(p => p[1])), sp = (st.bottom - st.top) / 4 || 7;
        let slIn = null, slOut = null;   // 299번: 이 단에 들어오는·나가는 이음줄 끝 음(아래 openEnd)
        for (const c of scurves) {
          if (!(st.top - 40 < c.y0 && c.y1 < st.bottom + 40) || c.width < 8) continue;
          const near = (x, y, dir) => headNotes.filter(n => !n.grace && !n.rest && Math.abs(n.x - x) < sp * 1.6 && (dir > 0 ? n.y - y > -sp * 0.8 && n.y - y < sp * 4 : y - n.y > -sp * 0.8 && y - n.y < sp * 4))
            .sort((p, q) => Math.abs(p.x - x) + Math.abs(p.y - y) * 0.3 - Math.abs(q.x - x) - Math.abs(q.y - y) * 0.3)[0];
          let best = null;
          for (const dir of [1, -1]) {   // 1: 위로 굽은 곡선(끝이 아래쪽 y1), -1: 아래로 굽은 곡선(끝이 위쪽 y0)
            const y = dir > 0 ? c.y1 : c.y0, a = near(c.x0, y, dir), b = near(c.x1, y, dir);
            if (a && b && a !== b && a.x < b.x - 2 && (!best || Math.abs(a.y - y) + Math.abs(b.y - y) < best.d)) best = { a, b, d: Math.abs(a.y - y) + Math.abs(b.y - y) };
          }
          // 299번: 못 찾으면 곡선 양 끝 높이(ly·ry)로 한 번 더 — 높이가 다른 음을 잇는 비스듬한 곡선
          if (!best && c.ly != null && !tieCurves.has(c)) for (const dir of [1, -1]) {
            const a = near(c.x0, c.ly, dir), b = near(c.x1, c.ry, dir);
            if (a && b && a !== b && a.x < b.x - 2 && (!best || Math.abs(a.y - c.ly) + Math.abs(b.y - c.ry) < best.d)) best = { a, b, d: Math.abs(a.y - c.ly) + Math.abs(b.y - c.ry) };
          }
          if (!best) { if (!tieCurves.has(c)) openEnd(c, near); continue; }
          if (taken.has(best.b)) continue;
          if (curvePairs.some(p => p[0] === best.a && p[1] === best.b)) continue;
          curvePairs.push([best.a, best.b, best.a.voice, true]);
        }
        // 299번: 단을 넘는 이음줄(달빛항해 해금 9→10마디) — 단 끝까지 가는 곡선(시작 음만 있음)과 다음 단 맨 앞에서 들어오는 곡선(끝 음만 있음)을 잇는다.
        // 예전에는 양 끝 음이 한 단 안에 있어야 해서 둘 다 버렸음. 곡선 끝 가장 가까운 머리가 이 오선 머리일 때만, 한 단에 들어오는 것·나가는 것 하나씩
        function openEnd(c, near) {
          const mineAt = (n, x, y) => { let bd = 1e9, bh = null; for (const h of pageHeads) { const d = Math.abs((h.x0 + h.x1) / 2 - x) + Math.abs(h.oy - y) * 0.3; if (d < bd) { bd = d; bh = h; } } return !bh || myHeads.has(bh) || Math.abs(bh.oy - n.y) < 1; };
          const pick = x => { let r = null; for (const dir of [1, -1]) { const y = dir > 0 ? c.y1 : c.y0, n = near(x, y, dir); if (n && (!r || Math.abs(n.y - y) < r.d) && mineAt(n, x, y)) r = { n, d: Math.abs(n.y - y) }; } return r && r.n; };
          if (c.x1 > st.x1 - 15 && !headNotes.some(n => n.x > c.x1 - 2)) {   // 단 끝까지(뒤에 음 없음): 시작 음
            const a = pick(c.x0); if (a && (!slOut || a.x > slOut.x)) slOut = a;
          }
          else if (c.x0 - st.x0 < 70 && !headNotes.some(n => n.x < c.x0 + 2)) {   // 단 맨 앞(왼쪽에 음 없음): 끝 음
            const b = pick(c.x1); if (b && (!slIn || b.x < slIn.x)) slIn = b;
          }
        }
        // 붙임줄로 이어진 음(뒷조각)은 소리 사건에서 앞 음에 합쳐져 표시가 사라지므로 이 단 안 붙임줄 첫 음으로 — 끝만 사라져 시작이 엉뚱한 끝과 짝지어지지 않게
        // (프론티어 대금 27→28마디: 들어오는 곡선 끝이 G5.⌒G5의 뒷음). 앞 단에서 넘어오는 붙임줄 끝이면(이 단에 첫 음 없음) 버림
        const chainHead = n => { for (let k = 0; n && n.tied && k < 64; k++) { const p = curvePairs.find(q => q[1] === n && !q[3]); n = p ? p[0] : null; } return n; };
        slIn = chainHead(slIn); slOut = chainHead(slOut);
        if (slIn && pendingSlur && pendingSlur !== slIn) { pendingSlur.slurS = (pendingSlur.slurS || 0) + 1; slIn.slurE = (slIn.slurE || 0) + 1; }
        pendingSlur = slOut;
      }
      const ferm = sg.filter(g => g.code === FERMATA);
      const trills = sg.filter(g => g.code === TRILL_EXT).sort((a, b) => a.x0 - b.x0);
      // 물결선 묶음(182번): 예전에는 한 단의 첫 물결선 시작 ~ 마지막 물결선 끝을 한 구간으로 보아, 둘째 물결선 아래 음은 표시를 못 받고(달빛항해 가야금 93마디)
      // 그 사이 빈 마디가 굴림 연장(rollExt)이 됐다 → 이어진 물결선 글자(사이 8pt 안, 높이 4pt 안)를 묶음마다 따로. 앞에 'tr'가 붙은 묶음은 트릴,
      // 'tr' 없는 물결선만은 농현(vib) — 국악 악보의 농현 표시(가야금 C♪⌒C♩.~~~). 타악 오선은 예전처럼 굴림
      const rollSpans = [];
      // 비스듬한 물결선(글리산도 — 'Glissando' 글자가 함께, 프론티어 가야금 87마디·달빛항해 가야금 75마디)은 트릴도 농현도 아님: 글자 높이가 4pt 넘게 오르내리면 뺌
      for (const g of trills) { const s0 = rollSpans[rollSpans.length - 1]; if (s0 && g.x0 - s0.x1 < 8 && Math.abs(g.oy - s0.yl) < 6) { s0.x1 = Math.max(s0.x1, g.x1); s0.yl = g.oy; s0.ymin = Math.min(s0.ymin, g.oy); s0.ymax = Math.max(s0.ymax, g.oy); } else rollSpans.push({ x0: g.x0, x1: g.x1, y: g.oy, yl: g.oy, ymin: g.oy, ymax: g.oy }); }
      // 글리산도(209번): 음표 머리 바로 오른쪽에서 비스듬히 오르내리는 곧은 선(프론티어 가야금 20·52마디 — X 머리 + 'gliss.')과 비스듬한 물결선.
      // 음표에 gliss = { steps: 끝까지 오르내린 온음계 단계(반 칸 = 1, 위가 +), x1: 끝 가로 자리 } — 재생이 그 사이를 훑는다(뜯는 악기)
      const glissLines = [];
      if (pitchedStaff) for (let k = rollSpans.length - 1; k >= 0; k--) if (rollSpans[k].ymax - rollSpans[k].ymin > 4) { const w = rollSpans[k]; glissLines.push({ x0: w.x0, y0: w.y, x1: w.x1, y1: w.yl, wavy: true }); rollSpans.splice(k, 1); }   // 타악 굴림 물결선은 그대로(달빛항해 장구 137마디)
      // (278번: 오선과 상관없는 조건(길이·기울기)을 먼저 통과한 선의 차례만 쪽마다 한 번 — 줄마다 복사한 segs도 차례는 같음)
      let segIdx = SEG_GLISS.get(pg);
      if (pitchedStaff && (!segIdx || segIdx.n !== segs.length || segIdx.layout !== layout)) SEG_GLISS.set(pg, segIdx = { layout, n: segs.length, idx: segs.map((s, k) => { const dx = s.x1 - s.x0, dy = s.y1 - s.y0; return dx < 14 || Math.hypot(dx, dy) < 18 || Math.abs(dy) / dx > 2.5 ? -1 : k; }).filter(k => k >= 0) });
      if (pitchedStaff) for (const k of segIdx.idx) {
        const s = segs[k], dx = s.x1 - s.x0, dy = s.y1 - s.y0;
        // 꺾쇠(헤어핀)는 벌어진 폭이 1칸 안팎이라 1.5칸 넘게 오르내리는 선만. 기둥처럼 선 것(기울기 1.5 넘음)·짧은 선은 뺌.
        // 시작(왼쪽 끝)이 이 오선 가까이 — 다른 오선까지 건너가는 선도(프론티어 가야금 87마디: 윗줄 X에서 아랫줄 아래까지)
        if (s.used || dx < 14 || Math.hypot(dx, dy) < 18 || Math.abs(dy) < staffSp * 1.5 || Math.abs(dy) / dx > 2.5 || s.y0 < st.top - staffSp * 4 || s.y0 > st.bottom + staffSp * 4) continue;
        // 곧은 선은 'gliss.' 글자 조각(비스듬히 찍혀 'gli'·'ss.'·'is'처럼 끊겨 읽힘)이 선 둘레에 있거나, 같은 오선의 다음 음에서 끝날 때만(달빛항해 피리 75마디 — 음과 음 사이 미끄러짐).
        // 월광 양금 12마디처럼 음에서 다른 곳으로 뻗은 선(글자 없음)은 글리산도가 아님
        const yl = Math.min(s.y0, s.y1), yh = Math.max(s.y0, s.y1);
        const tr = runs.filter(r => /^[glis.\s]+$/i.test(r.text.trim()) && r.x0 < s.x1 + 10 && r.x1 > s.x0 - 10 && r.y > yl - 14 && r.y < yh + 14);
        const txt = tr.length >= 2 || tr.some(r => r.text.trim().length >= 2);   // 글자 하나씩 따로 찍힌 PDF도(프론티어 가야금 87마디)
        const toNote = notes.some(n => !n.rest && Math.abs(n.x - s.x1) < 9 && Math.abs(n.y - s.y1) < staffSp * 1.2);
        if (!txt && !toNote) continue;
        glissLines.push({ x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1, seg: s });
      }
      for (const sp0 of rollSpans) sp0.tr = sg.some(g => g.code === 217 && isMaestro(g) && sp0.x0 - g.x1 < 6 && sp0.x0 > g.x0 && Math.abs(g.oy - sp0.y) < 12);
      const trSyms = sg.filter(g => g.code === 217 && isMaestro(g) && !trills.some(w => w.x0 - g.x1 < 6 && w.x0 > g.x0));   // 물결선이 이어지는 tr는 위에서

      const staffStart = measures.length;
      const sysG = sysBase + layout.sysOf[si], gapBefore = lineSel != null && lastSysG != null && sysG > lastSysG + 1; lastSysG = sysG;   // 앞 단(들)에서 이 줄 오선을 숨김
      for (let i = 0; i < regions.length; i++) {
        const [a, b] = regions[i];
        const isBeam = r => beamList.some(bm => bm.x0 - 2 <= r.x0 && r.x1 <= bm.x1 + 2 && Math.abs(bm.yAt((r.x0 + r.x1) / 2) - (r.y0 + r.y1) / 2) < 3) && (notes.filter(n => !n.rest && n.x >= r.x0 - 4 && n.x <= r.x1 + 4).length >= 2
          || glyphs.filter(g => isMaestro(g) && (g.code === HEAD_FILLED || g.code === HEAD_HALF) && g.ox >= r.x0 - 6 && g.ox <= r.x1 + 4 && Math.abs(g.oy - st.mid) < 45).length >= 2);   // 빔 아래(옆 오선 포함)에는 음표가 있다 (여러 마디 쉼표 막대에는 없음)
        // 마디 안의 굵은 가로 막대(여러 마디 쉼표)로 마디를 나눈다. 가운데 줄 높이에 놓인 빔(16분음표 묶음 등)은 제외
        // 붙임줄을 곡선 테두리 + 채운 사각형으로 그린 PDF(doPDF, Microsoft Print to PDF): 그 사각형은 여러 마디 쉼표 막대가 아니다 (소나기 대금 95마디)
        const r = [...mrRects, ...flatPolys, ...thickH].find(r => a <= r.x0 && r.x1 <= b && r.width > 20 && Math.abs((r.y0 + r.y1) / 2 - st.mid) < 3 && !isBeam(r));
        if (r && notes.some(n => n.x > r.x1 + 3 && n.x < b)) { regions.splice(i, 1, [a, r.x1 + 2], [r.x1 + 2, b]); leftDouble.splice(i + 1, 0, false); i++; }
      }
      // ---- 음높이: 음자리표·조표·임시표로 음표마다 MIDI 번호를 붙인다 (오선 5줄, 타악기 음자리표가 아닐 때) ----
      if (pitchedStaff) {
        const sp = (st.bottom - st.top) / 4;
        const stepOf = y => Math.round((st.bottom - y) / (sp / 2));
        // 음자리표: 맨 아랫줄의 음 (C0=0부터 센 온음계 번호)
        const clefs = sg.filter(g => [38, 63, 66].includes(g.code) && g.oy > st.top - sp * 3 && g.oy < st.bottom + sp * 3).map(g => {
          let base = g.code === 38 ? 30 : g.code === 63 ? 18 : 24;           // 높은음 E4, 낮은음 G2, 가온(알토) F3
          if (g.code === 66 && stepOf(g.oy) >= 6) base = 22;                 // 테너 음자리표(넷째 줄 C)
          if (g.clefOct) base += g.clefOct * 7;                             // 옥타브 음자리표(아래 8 = 한 옥타브 낮게 소리 남)
          return { x: g.x0, x1: g.x1, base };
        }).sort((a, b) => a.x - b.x);
        // 임시표·조표 글자
        const ACC = { 98: -1, 35: 1, 110: 0, 186: -2, 220: 2 };
        const accs = sg.filter(g => g.code in ACC && g.size > smallSize * 0.9 && g.oy > st.top - sp * 4 && g.oy < st.bottom + sp * 4);
        const heads0 = notes.filter(n => !n.rest);
        // 조표(454번): ♭·♯이 정해진 차례(♭ 시미라레솔도파, ♯ 파도솔레라미시)로 한 칸 남짓씩 이어진 묶음. 악보 208개에서 재 보니
        //  조표끼리의 간격은 모두 오선 칸의 0.96~1.13배, 조표에서 첫 음까지는 1.7배 이상, 임시표에서 제 음까지는 1.3배 이하로 뚜렷이 갈린다.
        //  예전에는 ① 음자리표 뒤 묶음을 2.2칸까지 이어 첫 음의 임시표까지 조표로 읽어 다음 단까지 ♭이 하나 더 붙고(미락흘 총보 112~234마디 저피리·아쟁·생황·신디의 라♭·레♭,
        //  프론티어 해금·피리 158~163) ② 단 가운데 조바꿈은 조표 끝 글자와 첫 음의 높이가 같으면 그 음의 임시표로 읽어 조표에서 빠졌다(아름다운나라 32~72, 남도아리랑 해금 101~108)
        const KEY_PC = { '-1': [6, 2, 5, 1, 4, 0, 3], 1: [3, 0, 4, 1, 5, 2, 6] }, KEY_POS = { '-1': [4, 7, 3, 6, 2, 5, 1], 1: [8, 5, 9, 6, 3, 7, 4] };
        const accSz = Math.max(0, ...accs.filter(a => a.oy >= st.top - sp && a.oy <= st.bottom + sp).map(a => a.size));
        // 오선에서 멀리 떨어진 것(코드 이름 'E♭' 등의 ♭)은 조표가 아니다. 조표는 오선 위·바로 위아래에 놓인다
        const inKeyRow = accs.filter(a => a.oy >= st.top - sp * 1.6 && a.oy <= st.bottom + sp * 1.2 && a.size > accSz * 0.85).sort((a, b) => a.x0 - b.x0);
        const accHead = (a, d) => heads0.find(n => Math.abs(n.y - a.oy) < sp * 0.6 && n.x - a.x1 > -1 && n.x - a.x1 < sp * d);
        const keyRun = new Set(), keyChanges = [];
        const clefAt0 = x => { let b = lineState.clef; for (const c of clefs) if (c.x <= x) b = c.base; return b; };
        for (let i = 0; i < inKeyRow.length;) {
          let j = i + 1;
          while (j < inKeyRow.length && inKeyRow[j].x0 - inKeyRow[j - 1].x0 < sp * 1.5 && !heads0.some(n => n.x > inKeyRow[j - 1].x1 && n.x < inKeyRow[j].x0)) j++;
          const grp = inKeyRow.slice(i, j); i = j;
          const x0 = grp[0].x0, base = clefAt0(x0), afterClef = clefs.some(c => x0 > c.x1 - 1 && x0 - c.x1 < sp * 2.6 && !notes.some(n => n.x > c.x1 && n.x < x0));
          const val = a => ACC[a.code], pc = a => (((base + stepOf(a.oy)) % 7) + 7) % 7;
          let k0 = 0; while (k0 < grp.length && val(grp[k0]) === 0) k0++;   // 앞의 제자리표(옛 조표 지우기)
          const sign = k0 < grp.length ? val(grp[k0]) : 0;
          let k = 0;
          if (KEY_PC[sign]) while (k0 + k < grp.length && k < 7 && val(grp[k0 + k]) === sign && pc(grp[k0 + k]) === KEY_PC[sign][k] && (k === 0 || grp[k0 + k].x0 - grp[k0 + k - 1].x0 > sp * 0.6)) k++;
          let tail = grp.length - k0 - k;
          while (k > 0 && accHead(grp[k0 + k - 1], 1.5)) { k--; tail++; }   // 바로 옆 음의 임시표
          let items = null;
          if (k > 0 && k <= 2) {   // 한두 개짜리는 화음에 붙은 임시표와 헷갈리기 쉬움: 뒤에 다른 임시표가 붙어 있지 않고 조표의 제 높이에 놓였을 때만(테너 음자리표는 높이를 따지지 않음)
            const sh = { 30: 0, 18: -2, 24: -1 }[base];
            if (!tail && (sh == null || grp.slice(k0, k0 + k).every((a, q) => stepOf(a.oy) === KEY_POS[sign][q] + sh))) items = grp.slice(0, k0 + k);
          } else if (k > 2) items = grp.slice(0, k0 + k);
          else if (k0 === grp.length ? !grp.some(a => accHead(a, 4.5)) : (afterClef && grp.length > 1 && !grp.some(a => accHead(a, 1.5)))) items = grp;   // 제자리표만(조표 지우기)·차례가 어긋난 글꼴
          if (!items) continue;
          items.forEach(a => keyRun.add(a)); keyChanges.push({ x: items[0].x0, x1: items[items.length - 1].x1, items });
        }
        // 임시표마다 임자 머리: 높이가 꼭 맞는(0.3칸 안) 머리 먼저, 그다음 가까운 머리(454번) — 2도로 붙은 화음(소나기 253마디 C♭·D♮, 156마디 D♭·E♮)에서
        // 높이가 반 칸 다른 옆 머리에 막혀 D의 ♮이 빠지고, 총보는 C가 D의 ♮을 가져갔다
        const accOwner = new Map();
        for (const a of accs) {
          if (keyRun.has(a)) continue;
          const c = heads0.filter(n => Math.abs(n.y - a.oy) < sp * 0.6 && n.x - a.x1 > -1 && n.x - a.x1 < sp * 4.5).map(n => ({ n, far: Math.abs(n.y - a.oy) < sp * 0.3 ? 0 : 1 })).sort((p, q) => p.far - q.far || p.n.x - q.n.x || Math.abs(p.n.y - a.oy) - Math.abs(q.n.y - a.oy));
          if (c.length) accOwner.set(a, c[0].n);
        }
        const accFor = n => { for (const [a, o] of accOwner) if (o === n || (Math.abs(o.y - n.y) < sp * 0.3 && Math.abs(o.x - n.x) < 0.5)) return a; return null; };   // 하나보다 많으면(두 성부가 따로 적은 것 — 연변목가 가야금 46마디 ♮♭B) 먼저 적은 것
        const clefAt = x => { let b = lineState.clef; for (const c of clefs) if (c.x <= x) b = c.base; return b; };
        const keyFromItems = (items, x) => {
          const base = clefAt(x), k = {};
          for (const a of items) { if (ACC[a.code] !== 0) k[(base + stepOf(a.oy)) % 7] = ACC[a.code]; }
          return k;
        };
        const keyAt = x => { let k = lineState.key; for (const c of keyChanges) if (c.x <= x) k = keyFromItems(c.items, c.x); return k; };
        const SEMI = [0, 2, 4, 5, 7, 9, 11];
        // 454번: '8va -----'(Maestro·Encore 195번 글자 + 점선) 아래 음은 한 옥타브 위로 울린다 — 예전에는 통째로 모르고 지나가 적힌 높이로만 남(연변목가 소금·가야금 등 113곳)
        const otts = ottSpans().filter(o => o.si === si);
        // 8va가 단 끝까지 가면 다음 단에는 글자 없이 점선만 이어지기도 한다(방황 소금 파트보 109~115마디)
        if (lineState.ott && !otts.some(o => o.x0 < st.x0 + sp * 20)) {
          const rows = [];
          for (const d of pg.drawings) { const r = d.rect; if (!r || r.y1 - r.y0 > sp * 0.5 || r.x1 - r.x0 < 0.8 || (d.type === 's' && r.x1 - r.x0 > sp * 4)) continue; const y = (r.y0 + r.y1) / 2; if (y > st.top - sp * 0.4 || y < st.top - sp * 16) continue; const w = rows.find(w => Math.abs(w.y - y) < 0.5); if (w) w.d.push(r); else rows.push({ y, d: [r] }); }
          for (const w of rows) {
            w.d.sort((a, b) => a.x0 - b.x0); let k = 0, end = w.d[0].x1;
            while (k + 1 < w.d.length && w.d[k + 1].x0 - end < sp * 4) { k++; end = Math.max(end, w.d[k].x1); }
            if (w.d[0].x0 < st.x0 + sp * 18 && (k >= 3 || end - w.d[0].x0 > sp * 12)) { otts.push({ si, x0: st.x0, x1: end + sp }); break; }
          }
        }
        lineState.ott = otts.some(o => o.x1 > st.x1 - sp * 4);
        const inOtt = n => otts.some(o => n.x >= o.x0 && n.x <= o.x1), ottN = new Set(otts.length ? notes.filter(n => !n.rest && inOtt(n)) : []);
        // 붙임줄로 이어진 음은 둘 다 (글자·점선이 음보다 조금 늦게 시작하거나 먼저 끝난 것)
        if (otts.length) for (const [a, b, , onlySlur] of curvePairs) if (!onlySlur && Math.abs(a.y - b.y) < sp * 0.3 && ottN.has(a) !== ottN.has(b) && !headNotes.some(n => n.voice === a.voice && !n.grace && n.x > a.x + 1 && n.x < b.x - 1)) { ottN.add(a); ottN.add(b); }
        for (const [rx0, rx1] of regions) {
          const barAcc = {};      // 이 마디에서 임시표가 붙은 음 (온음계 번호 → 변화)
          const inBar = notes.filter(n => !n.rest && n.x >= rx0 && n.x < rx1).sort((a, b) => a.x - b.x);
          for (const n of inBar) {
            const base = clefAt(n.x), d = base + stepOf(n.y);
            n.cl = base;   // 음자리표 (MusicXML 내보내기용: 30 높은음, 18 낮은음, 24 알토, 22 테너, ±7 옥타브)
            const acc = accFor(n);
            if (acc) { barAcc[d] = ACC[acc.code]; n.accOwn = true; }
            const key = keyAt(n.x);
            n.kf = Object.values(key).reduce((a, v) => a + (v > 0 ? 1 : v < 0 ? -1 : 0), 0);   // 조표 (샵 개수 +, 플랫 개수 −) — MusicXML 내보내기용
            const alt = d in barAcc ? barAcc[d] : (key[d % 7] || 0);
            n.midi = 12 * (Math.floor(d / 7) + 1) + SEMI[((d % 7) + 7) % 7] + alt;
            const ott = ottN.has(n) ? 1 : 0;
            if (ott) { n.midi += 12; n.ott = 1; }
            n.dia = d + ott * 7;   // 적힌 자리(온음계 번호, C4 = 28) — MusicXML 음 이름을 악보에 적힌 대로(♭도를 시로 적지 않게)
            const d1 = d + 1, alt1 = d1 in barAcc ? barAcc[d1] : (key[d1 % 7] || 0);
            n.upInt = 12 * (Math.floor(d1 / 7) + 1) + SEMI[((d1 % 7) + 7) % 7] + alt1 + ott * 12 - n.midi;   // 트릴(떤음)로 오갈 위 음까지의 반음 수
          }
        }
        // 이음줄(슬러): 곡선 양 끝의 음높이가 다르거나 사이에 다른 음이 있으면 붙임줄이 아니라 이음줄. 소리(붙임줄 처리)는 그대로 두고 표시만 남긴다
        for (const [sn, en, v, onlySlur] of curvePairs) {
          if (sn.midi == null || en.midi == null) continue;
          const between = headNotes.some(n => n.voice === v && !n.grace && !n.rest && n.x > sn.x + 1 && n.x < en.x - 1);
          if (onlySlur || sn.midi !== en.midi || between) { sn.slurS = (sn.slurS || 0) + 1; en.slurE = (en.slurE || 0) + 1; }
        }
        // 다음 단으로 넘길 상태 (끝의 음자리표·조표)
        if (clefs.length) lineState.clef = clefs[clefs.length - 1].base;
        if (keyChanges.length) lineState.key = keyFromItems(keyChanges[keyChanges.length - 1].items, keyChanges[keyChanges.length - 1].x);
      }

      regions.forEach(([rx0, rx1], ri) => {
        const inr = x => rx0 <= x && x < rx1;
        const m = { page: pi, staff: si, x0: rx0, x1: rx1, timesig: null, notes: notes.filter(n => inr(n.x)), kind: 'normal', multirest: 0, pitched: pitchedStaff,
          repeatStart: false, repeatEnd: false, fermata: false, sectionStart: false, warnings: [], tempoMarks: [] };
        // 박 되풀이 빗금(Maestro 213, 오선 가운데의 굵은 '/'): 앞 박을 한 번 더 — 한 박 길이의 쉼표 자리로 넣었다가 timing 뒤 앞 박 음을 베껴 넣음(196번, 월광 소금·대금·피리 117마디)
        { const spS = (st.bottom - st.top) / 4 || 7;
          for (const g of sg) if (g.code === 213 && isMaestro(g) && inr(cx(g)) && Math.abs(g.oy - st.mid) < spS * 1.5 && g.size > smallSize * 0.9) {
            const pv = m.notes.filter(n => !n.rest && !n.grace && n.x < cx(g)).sort((a, b) => b.x - a.x)[0];
            // 한 박 길이: 첫 빗금 앞 같은 성부 음(화음은 한 번)의 합이 ♩·♩.·𝅗𝅥이면 그 길이(12/8의 ♩♪ 뒤 빗금 = 3/8), 아니면 4분음표
            let u = F(1, 4);
            const prevSl = m.notes.find(n => n.slash);
            if (prevSl) u = prevSl.dur;
            else if (pv) {
              // 한 박: 빗금 앞 음을 거꾸로 더해 가며 ♩(1/4)·♩.(3/8)에 꼭 닿는 길이 가운데, 빗금 앞 전체 길이가 그 배수인 것
              // (16분음표 넷 → 1/4, 12/8의 ♩♪·♩♪♩♪·16분음표 여섯 → 3/8. 둘 다 맞으면 1/4)
              // 302번: 음이 없는 성부의 쉼표도 넣음 — 월광 가야금 윗줄 46·52마디: 𝄿 C F A♭ C(♪) 빗금 셋에서 𝄿가 아랫성부로 나뉘어 한 박을 3/8이 아니라 1/4로 읽음
              const xs = new Set(), seq = [], noteV = new Set(m.notes.filter(n => !n.rest && !n.grace).map(n => n.voice));
              for (const n of m.notes.filter(n => (n.voice === pv.voice || (n.rest && !noteV.has(n.voice))) && !n.grace && n.x < cx(g)).sort((a, b) => a.x - b.x)) { const k = Math.round(n.x); if (xs.has(k)) continue; xs.add(k); seq.push(n.dur); }
              const S = frSum(seq), hit = new Set(); let acc = ZERO;
              for (let q = seq.length - 1; q >= 0; q--) { acc = acc.add(seq[q]); if (acc.eq(F(1, 4))) hit.add('q'); if (acc.eq(F(3, 8))) hit.add('dq'); if (acc.gt(F(3, 8))) break; }
              const mult = c => S.v > 0 && Math.abs(S.v / c.v - Math.round(S.v / c.v)) < 1e-9;
              const q = hit.has('q') && mult(F(1, 4)), dq = hit.has('dq') && mult(F(3, 8));
              u = q ? F(1, 4) : dq ? F(3, 8) : hit.has('dq') ? F(3, 8) : F(1, 4);
            }
            m.notes.push({ voice: pv ? pv.voice : 'R', x: cx(g), y: st.mid, pos: 0, rest: true, slash: true, grace: false, accent: false, tied: false, roll: false, tuplet: false, dur: u });
          } }
        let content = m.notes.length > 0;
        const ts = sg.filter(g => isDigit(g.code) && inr(cx(g)) && st.top - 2 <= g.oy && g.oy <= st.bottom + 2);
        const cts = sg.filter(g => g.code === COMMON_TIME && inr(cx(g)));
        let tsig = null;
        if (ts.length) {
          const big = Math.max(...ts.map(g => g.size));
          const ts2 = ts.filter(g => g.size > big - 1.5);
          const x0 = Math.min(...ts2.map(g => g.ox));
          // 더해 쓴 박자(3+3+2/8): 분자 숫자 바로 옆에 '+'(Maestro ˆ)가 끼어 이어지는 경우만 이어 읽어 더한다
          let near = ts2.filter(g => g.ox - x0 < 12);
          let num = near.filter(g => g.oy < st.mid + 0.5).sort((a, b) => a.ox - b.ox);
          const den = near.filter(g => g.oy >= st.mid + 0.5).sort((a, b) => a.ox - b.ox);
          let numV = +num.map(g => g.code - 48).join('');
          if (num.length) {
            const row = sg.filter(g => (isDigit(g.code) || g.code === 43 || g.code === 246) && Math.abs(g.oy - num[0].oy) < 1 && g.ox >= num[0].ox).sort((a, b) => a.ox - b.ox);
            const chain = [row[0]];
            for (const g of row.slice(1)) { const p = chain[chain.length - 1]; if (g.ox - p.ox > g.size * 0.75) break; chain.push(g); }
            const pl = chain.filter(g => g.code === 43 || g.code === 246);
            const isP = g => g.code === 43 || g.code === 246;
            const ok = pl.length && isDigit(chain[0].code) && isDigit(chain[chain.length - 1].code) && chain.every((g, i) => i === 0 || !(isP(g) && isP(chain[i - 1])));
            if (ok) {
              let sum = 0, cur = ''; for (const g of chain) { if (!isDigit(g.code)) { sum += +cur || 0; cur = ''; } else cur += String(g.code - 48); } numV = sum + (+cur || 0);
            }
          }
          if (num.length && den.length) tsig = [numV, +den.map(g => g.code - 48).join('')];
        }
        // 박자표 C: 오선 안에 걸친 다른 숫자(마디 번호 등)가 있어 숫자 박자표로 못 읽었을 때도
        if (!tsig && cts.length) tsig = [4, 4];
        if (!tsig) { const bt = bigTs.find(t => t.sys === sysOf(si) && inr((t.x + t.x1) / 2)); if (bt) tsig = bt.ts; }
        if (tsig) pendingTimesig = tsig;
        if (sg.some(g => g.code === MEAS_REPEAT && inr(cx(g)))) { m.kind = 'repeat1'; content = true; }
        let pendingTwoBarNext = false;
        if (sg.some(g => g.code === TWO_BAR_REPEAT && rx0 + 3 < cx(g) && cx(g) <= rx1 + 3)) { m.kind = 'repeat2a'; content = true; pendingTwoBarNext = true; }
        // 막대 밑에 음표가 둘 이상이면 빔(오선 아래 덧줄 음에서 기둥이 올라와 빔이 가운데 줄에 걸린 경우 등)이지 여러 마디 쉼표가 아니다
        // (화랑 25현 147~166마디가 모두 빈 마디로 읽히던 원인)
        const mr = [...mrRects, ...flatPolys, ...thickH].filter(r => inr(r.x0 + 1) && r.width > 20 && Math.abs((r.y0 + r.y1) / 2 - st.mid) < 3
          && m.notes.filter(n => !n.rest && !n.grace && n.x >= r.x0 - 4 && n.x <= r.x1 + 4).length < 2);
        if (mr.length) {
          const r = mr[0];
          const above = g => isDigit(g.code) && g.oy < (st.oneLine ? st.mid - 2 : st.top - 2) && g.oy > st.top - 30;
          const rc = (r.x0 + r.x1) / 2;
          const pickRun = list => {
            list = [...list].sort((a, b) => Math.abs(a.oy - b.oy) < 1 ? a.ox - b.ox : a.oy - b.oy);
            const runs = [];
            for (const g of list) { const lr = runs[runs.length - 1]; const p = lr && lr[lr.length - 1];
              if (p && p.font === g.font && Math.abs(p.oy - g.oy) < 1 && g.x0 - p.x1 < 3) lr.push(g); else runs.push([g]); }
            let best = null, bd = 1e9;
            for (const rn of runs) { const c = (rn[0].x0 + rn[rn.length - 1].x1) / 2, d = Math.abs(c - rc); if (d < bd) { bd = d; best = rn; } }
            return best && bd < 15 ? best : [];
          };
          let nd = pickRun(sg.filter(above));
          // 네모 칸 안의 마디 번호('222 - 224' 등)는 쉼표 마디 수가 아니다
          const inBox = g => boxes.some(b => b.x0 - 0.5 <= cx(g) && cx(g) <= b.x1 + 0.5 && b.y0 - 0.5 <= g.oy - g.size * 0.3 && g.oy - g.size * 0.3 <= b.y1 + 0.5);
          if (!nd.length) nd = pickRun(italicNums.filter(g => isDigit(g.code) && !inBox(g) && g.oy < st.top + 2 && g.oy > st.top - 30));
          if (!nd.length) nd = pickRun(glyphs.filter(g => isDigit(g.code) && !inBox(g) && g.size < 26 && g.oy < st.top + 2 && g.oy > st.top - 30));
          m.kind = 'multirest'; m.multirest = Math.max(1, nd.length ? +nd.map(g => g.code - 48).join('') : 1); content = true;
          // 숫자 일부가 네모 칸에 가려졌거나 못 찾았으면 나중에 인쇄된 마디 번호로 맞춘다
          m.mrUncertain = !nd.length || glyphs.some(g => isDigit(g.code) && inBox(g) && Math.abs(cx(g) - rc) < (r.x1 - r.x0) / 2 + 10 && g.oy < st.top + 2 && g.oy > st.top - 30);
        } else if (!st.oneLine && !m.notes.some(n => !n.rest) && m.kind === 'normal') {
          // 막대 대신 Finale JazzPerc 글꼴의 짧은 기호('5' 자리) 하나 위에 숫자만 찍은 여러 마디 쉼표(뱃노래 타악 첫 마디 '2' 등).
          // 오선 안에 그 기호 하나만 있고, 바로 위(오선 위 30pt 안) 같은 자리에 숫자가 있을 때만
          const dg = sg.filter(g => isDigit(g.code) && inr(cx(g)) && g.oy < st.top - 2 && g.oy > st.top - 30);
          if (dg.length >= 1 && dg.length <= 2 && Math.abs(dg[0].oy - dg[dg.length - 1].oy) < 1) {
            const c0 = (Math.min(...dg.map(g => g.x0)) + Math.max(...dg.map(g => g.x1))) / 2;
            const sym = sg.filter(g => Math.abs(cx(g) - c0) < 15 && Math.abs(g.oy - st.mid) < (st.bottom - st.top) / 2 + 1);
            const n = +[...dg].sort((a, b) => a.ox - b.ox).map(g => g.code - 48).join('');
            if (sym.length === 1 && sym[0].code === 53 && /JazzPerc/i.test(sym[0].font) && !pendingTwoBar && Math.abs(c0 - cx(sym[0])) < 6 && n >= 2 && n < 100) { m.kind = 'multirest'; m.multirest = n; m.mrUncertain = false; content = true; }
          }
        }
        // 도돌이 점: 같은 세로줄에 가운데선 위·아래로 대칭인 점 두 개.
        // 음표의 부점으로도 쓰인 점이면 겹세로줄(굵은+가는 선) 옆일 때만 도돌이로 본다
        const near = (inRange) => {
          const ds = dots.map((g, i) => ({ g, used: usedDots.has(i) })).filter(d => inRange(d.g) && Math.abs(d.g.oy - st.mid) < 6);
          for (const a of ds) for (const b of ds) {
            if (a === b || Math.abs(a.g.ox - b.g.ox) > 0.8 || !(a.g.oy < st.mid && b.g.oy > st.mid)) continue;
            if (Math.abs(a.g.oy + b.g.oy - 2 * st.mid) > 2.5) continue;
            return (a.used || b.used) ? 'weak' : 'pair';
          }
          return st.oneLine ? (ds.some(d => !d.used) ? 'single' : null) : null;
        };
        const rightDbl = bounds.slice(1).some(bb => Math.abs(bb[0] - rx1) < 1 && bb[2] >= 2);
        const st0 = near(g => rx0 - 1 <= g.x0 && g.x0 <= rx0 + 7), st1 = near(g => rx1 - 7 <= g.x1 && g.x1 <= rx1 + 1);
        if (st0 === 'pair' || ((st0 === 'weak' || st0 === 'single') && leftDouble[ri])) m.repeatStart = true;
        if (st1 === 'pair' || ((st1 === 'weak' || st1 === 'single') && rightDbl)) m.repeatEnd = true;
        m.sectionStart = leftDouble[ri] || (ri === 0 && prevRightDouble);
        const rightIsDouble = bounds.slice(1).some(bb => Math.abs(bb[0] - rx1) < 1 && bb[2] >= 2);
        m.fermata = ferm.some(g => rx0 - 3 <= cx(g) && cx(g) <= rx1 + 3);
        m.fermataX = ferm.filter(g => rx0 - 3 <= cx(g) && cx(g) <= rx1 + 3).map(cx);   // 늘임표 가로 자리 (어느 음 위인지)
        const inRoll = rollSpans.some(sp0 => sp0.x0 < rx0 && sp0.x1 > rx0 + 5);
        const isFirst = ri === 0;
        const isTrailing = ri === regions.length - 1 && (!groups.length || rx0 >= groups[groups.length - 1][groups[groups.length - 1].length - 1][0] - 0.5) && rx1 >= st.x1 - 0.5;
        if (pendingTwoBar && isFirst && !content) content = true;
        if (isFirst && !content) {
          // 단 머리(음자리표·조표·박자표)가 차지한 자리. 셈여림·빠르기 글자는 빼고 잰다(첫 마디 끝의 f 때문에 빈 첫 마디를 놓치던 문제)
          const HEADC = new Set([38, 63, 66, 214, 47, 139, 98, 35, 110, 99, 67, 43, 246]);
          const head = sg.filter(g => inr(cx(g)) && g.oy > st.top - 12 && g.oy < st.bottom + 12 && (isDigit(g.code) || HEADC.has(g.code)));
          const used = head.length ? Math.max(...head.map(g => g.x1)) : rx0;
          if (rx1 - used > 40) content = true;
          // 총보: 같은 단의 다른 오선에 이 칸의 음표·쉼표가 있으면 이 오선도 그 마디가 있다(빈 마디를 쉼표 없이 비워 둔 관악 줄 등)
          if (!content && rx1 - used > 12) {
            const sys = layout.systems[layout.sysOf[si]] || [];
            if (sys.length > 1) {
              const NOTEISH = new Set([207, 250, 119, 183, 238, 206, 228, 197, 168]);
              content = sys.some(oi => oi !== si && glyphs.some(g => isMusicFont(g.font) && NOTEISH.has(g.code) && g.ox > used && g.ox < rx1 - 1 && g.oy > staves[oi].top - 12 && g.oy < staves[oi].bottom + 12));
            }
          }
        }
        if (!content && !isFirst && !isTrailing) {
          // 겹세로줄과 도돌이 시작 사이에 박자표만 들어 있는 좁은 칸은 마디가 아니다
          // 조표만(조가 바뀌는 곳의 제자리표·내림표·올림표, 음자리표) 들어 있는 좁은 칸도 마디가 아니다(멋으로 사는 세상 173마디: 마디선 뒤 새 조표 → 도돌이 시작)
          const head = sg.filter(g => inr(cx(g)) && g.oy > st.top - 12 && g.oy < st.bottom + 12);
          const used = head.length ? Math.max(...head.map(g => g.x1)) : rx0;
          const KEYC = new Set([98, 35, 110, 38, 63, 66, 214, 47, 139]);   // 내림·올림·제자리표, 음자리표(Maestro 번호)
          const mus = head.filter(g => isMusicFont(g.font));
          const isKey = gs => gs.length > 0 && gs.every(g => KEYC.has(g.code)) && gs.some(g => g.code === 98 || g.code === 35 || g.code === 110);
          let keyOnly = isKey(mus);
          // 조표가 없는 줄(타악 등)의 빈 칸: 같은 단의 다른 오선에서 이 자리가 조표만 있는 칸이면 이 줄도 마디가 아니다
          if (!keyOnly && !mus.length && rx1 - rx0 < 75) {
            const sys = layout.systems[layout.sysOf[si]] || [];
            keyOnly = sys.some(oi => oi !== si && isKey(glyphs.filter(g => isMusicFont(g.font) && g.ox > rx0 + 1 && g.ox < rx1 - 1 && g.oy > staves[oi].top - 12 && g.oy < staves[oi].bottom + 12)));
          }
          content = !((tsig || keyOnly) && rx1 - rx0 < (keyOnly && !tsig ? 75 : 45) && (rx1 - used < 12 || (keyOnly && !mus.length)) && !rests.some(r => inr(cx(r))));
        }
          if (!content) { if (m.repeatEnd && measures.length) measures[measures.length - 1].repeatEnd = true; return; }
        if (pendingTwoBar && m.kind === 'normal' && !m.notes.length) m.kind = 'repeat2b';
        if (measures.length === staffStart) for (const v of Object.keys(tieIn)) {
          const by = (a, b) => a.x - b.x, hd1 = (st.bottom - st.top) / 4 || 7, all = m.notes.filter(n => !n.rest && !n.grace).sort(by), vn = all.filter(n => n.voice === v);
          const at = n => tieIn[v].some(p => Math.abs(p - (n.y - st.mid) / hd1) < 0.3);
          // 그 성부에 음이 없으면(위·아래 기둥이 함께인 ♩ → 기둥 없는 음 — 얼씨구야 대고 43⌒44마디) 같은 자리의 첫 음
          const q = vn.length ? vn.find(n => n.x < vn[0].x + 2 && at(n)) : all.find(n => n.x < all[0].x + 2 && at(n));
          // 이 단으로 들어오는 곡선이 첫 음을 지나 뒤 음까지 가면 이음줄
          if (q && q.x - rx0 < (rx1 - rx0) * 0.5 && !scurves.some(c => c.x0 < q.x - 4 && c.x1 > q.x + hd1 * 2 && c.y1 > st.top - 30 && c.y0 < st.bottom + 30 && c.x0 - st.x0 < 90)) q.tied = true;
        }
        if (pendingTimesig) { m.timesig = pendingTimesig; pendingTimesig = null; }
        if (m.timesig) curTs = m.timesig;
        for (const sp0 of rollSpans) m.notes.forEach(n => { if (!n.rest && sp0.x0 - n.x > 0 && sp0.x0 - n.x < 20) { if (sp0.tr || !pitchedStaff) n.roll = true; else n.vib = true; } });
        for (const gl of glissLines) {   // 글리산도: 선이 시작하는 곳 바로 왼쪽(26pt 안)·비슷한 높이의 음
          if (gl.done) continue;
          const c = m.notes.filter(n => !n.rest && !n.grace && n.midi != null && gl.x0 - n.x > 1 && gl.x0 - n.x < 26 && Math.abs(gl.y0 - n.y) < staffSp * 2.2).sort((a, b) => Math.abs(a.y - gl.y0) - Math.abs(b.y - gl.y0));
          // 선 바로 왼쪽의 음이 다음 마디에 있으면 그 음 것(프론티어 총보 20마디 X 머리 — 앞 마디 끝 음에 붙던 것)
          if (!c.length || notes.some(n => !n.rest && !n.grace && n.x > c[0].x + 1 && n.x < gl.x0 - 1 && Math.abs(gl.y0 - n.y) < staffSp * 2.2)) continue;
          c[0].gliss = { steps: Math.round((gl.y0 - gl.y1) / (staffSp / 2)), x1: gl.x1, ...(gl.wavy ? { wavy: true } : {}) };   // wavy: 물결선(MusicXML line-type, 299번)
          gl.done = true; if (gl.seg) gl.seg.used = true;
        }
        // 물결선 없이 'tr' 글자만 음표 위·아래에 적은 트릴(판놀음II 마지막 마디 온음표 tr + 늘임표)
        if (trSyms.length) m.notes.forEach(n => { if (!n.rest && !n.grace && !n.roll && trSyms.some(g => Math.abs(cx(g) - n.x) < 6 && Math.abs(g.oy - n.y) < staffSp * 6)) n.roll = true; });
        if (inRoll && !m.notes.length) m.rollExt = true;
        if (gapBefore && measures.length === staffStart) m.gapBefore = true;
        measures.push(m);
        prevRightDouble = rightIsDouble;
        pendingTwoBar = m.kind === 'repeat2a' ? pendingTwoBarNext : false;
      });
      // 템포 표시는 그 x 위치 이후 처음 시작하는 마디에 붙인다
      for (const mk of pageMarks) {
        if (sysOf(mk.staff) !== sysOf(si) || mk.used) continue;
        const tgt = measures.slice(staffStart).find(m => m.x1 > mk.x + 1);
        if (tgt) { tgt.tempoMarks.push(mk); mk.used = true; }
      }
      readMarks(st, si, measures.slice(staffStart), staffStart);
      sysState.set(pi + ':' + layout.sysOf[si], { key: { ...lineState.key }, ts: curTs });   // 308번: 단마다 끝 조표·박자(단 가운데서 시작하는 다른 줄이 빌려 씀)
    });
    sysBase += layout.systems.length;
  });

  // 코다: To Coda 글자가 없으면 코다 기호 두 개 중 앞은 To Coda, 뒤는 코다 시작
  // 457번: 기호가 마디 앞쪽에 있으면 그 마디를 연주하지 않고 바로 코다로(toCodaPre) — 아름다운나라 48마디. 뒤쪽이면 그 마디를 마치고
  codaSigns.sort((a, b) => a.mi - b.mi);
  if (!measures.some(m => m.toCoda) && codaSigns.some(c => c.mi !== codaSigns[0].mi)) {
    const c = codaSigns.shift(), m = measures[c.mi]; m.toCoda = true; m.toCodaSym = true; if (c.pre) m.toCodaPre = true; addLabel(m, 'To Coda');
  }
  for (const c of codaSigns) if (!measures[c.mi].toCoda && !measures[c.mi].codaStart) { measures[c.mi].codaStart = true; addLabel(measures[c.mi], 'Coda'); }

  return { measures, systemNumbers, scanned, maestroCount, marks, sysState, softCand };

  // ---- 한 단의 악상기호 읽기 ----
  function readMarks(st, si, sm, base) {
    if (!sm.length) return;
    const pg = curPage;
    const { sg, runs, segs, staffOf, sysOf, sysTop, staves, sgOf } = pg;
    const sameSys = i => i != null && sysOf(i) === sysOf(si);
    const tTop = sysTop(si).top;
    const posAt = x => {
      const k = sm.findIndex(m => x < m.x1);
      if (k < 0) return { mi: base + sm.length - 1, frac: 1 };
      const m = sm[k];
      return { mi: base + k, frac: Math.max(0, Math.min(1, (x - m.x0) / Math.max(1, m.x1 - m.x0))) };
    };
    const mAt = x => measures[posAt(x).mi];
    // 457번: x가 마디 앞쪽인지 — 음자리표·조표가 앞에 붙은 단 첫 마디가 있어 첫 음(온쉼표 말고)부터 마디 끝까지의 앞 절반으로 봄
    const early = (p, x) => { const m = measures[p.mi], ns = m.notes.filter(n => !n.grace && !(n.rest && n.x > (m.x0 + m.x1) / 2 - 12)), x0 = ns.length ? Math.min(...ns.map(n => n.x)) : m.x0; return p.frac < 1 && (x - x0) / Math.max(1, m.x1 - x0) < 0.5; };
    // 기호 바로 위·아래 음표 (25pt 안). 시간 위치를 그 음표에 맞춘다
    const nearNote = (p, x) => {
      const c = measures[p.mi].notes.filter(n => !n.grace && Math.abs(n.x - x) < 25);
      return c.length ? c.reduce((b, n) => Math.abs(n.x - x) < Math.abs(b.x - x) ? n : b) : null;
    };
    const at = x => { const p = posAt(x); return { ...p, note: nearNote(p, x) }; };
    const HEADS_W = new Set([HEAD_FILLED, HEAD_HALF, HEAD_WHOLE]);
    // 454번: 셈여림(글자·꺾쇠)을 쪽 전체에서 한 번 모아 오선마다 나눔. 예전에는 글자 밑줄에서 가장 가까운 '오선 가운데'로 정해, 빽빽한 총보에서는
    // 오선 바로 밑에 적은 셈여림 넷 가운데 하나쯤이 아래 악기 것이 되었다(연변목가·얼씨구야·프론티어·미락흘·월광 총보를 파트보와 견줘 확인).
    //  ① 같은 자리에 같은 셈여림이 여러 오선에 적혀 있으면 — 위 오선과의 사이가 일정하면 오선 아래에, 아래 오선과의 사이가 일정하면 오선 위에 적은 악보(월광은 둘이 섞여 있음)
    //  ② 그 밖에는 가까운 오선(아래에 적는 쪽을 조금 더 봐 줌), 그 자리에 음이 있는 오선을 더 봐 줌
    const txtF = g => /Text/i.test(g.font);
    if (!pg.dynC.items) {
      const isDyn = g => (DYN_COMPOSITE[g.code] || DYN_LETTER[g.code]) && (g.size > pg.smallSize || (txtF(g) && g.size > pg.normSize * 0.4)), inSt = y => staves.some(s => s.top - 2 <= y && y <= s.bottom + 2);
      const items = [];
      for (const g of sg.filter(g => isDyn(g) && !inSt(g.oy)).sort((a, b) => a.ox - b.ox)) {
        const lg = items.find(q => { const z = q.g[q.g.length - 1]; return Math.abs(z.oy - g.oy) < 2 && g.x0 - z.x1 < 3 && g.x0 - z.x1 > -g.size; });
        if (lg) lg.g.push(g); else items.push({ g: [g] });
      }
      for (const q of items) { q.tag = q.g.map(g => DYN_COMPOSITE[g.code] || DYN_LETTER[g.code]).join(''); q.x0 = q.g[0].x0; q.x1 = q.g[q.g.length - 1].x1; q.y = q.g[0].oy - q.g[0].size * 0.1; }
      // 헤어핀 < > : 한쪽 끝이 맞닿은 두 빗금
      const diag = segs.filter(s => s.x1 - s.x0 > 8 && Math.abs(s.y1 - s.y0) > 0.4 && Math.abs(s.y1 - s.y0) / (s.x1 - s.x0) < 0.35 && !inSt((s.y0 + s.y1) / 2)), usedD = new Set();
      for (let i = 0; i < diag.length; i++) for (let j = i + 1; j < diag.length; j++) {
        const a = diag[i], b = diag[j]; if (usedD.has(a) || usedD.has(b)) continue;
        const dir = Math.hypot(a.x0 - b.x0, a.y0 - b.y0) < 1.5 && Math.abs(a.y1 - b.y1) > 2 ? 1 : Math.hypot(a.x1 - b.x1, a.y1 - b.y1) < 1.5 && Math.abs(a.y0 - b.y0) > 2 ? -1 : 0;
        if (!dir) continue; usedD.add(a); usedD.add(b);
        items.push({ dir, a, b, tag: dir > 0 ? '<' : '>', x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y: (a.y0 + a.y1 + b.y0 + b.y1) / 4 });
      }
      for (const q of items) {
        q.near = staffOf(q.y); q.up = q.dn = null;
        staves.forEach((s, i) => { if (s.bottom < q.y && (q.up == null || s.bottom > staves[q.up].bottom)) q.up = i; if (s.top > q.y && (q.dn == null || s.top < staves[q.dn].top)) q.dn = i; });
        const sp = (staves[q.near ?? 0].bottom - staves[q.near ?? 0].top) / 4 || 2.5; q.sp = sp;
        q.da = q.up != null ? (q.y - staves[q.up].bottom) / sp : 1e9; q.db = q.dn != null ? (staves[q.dn].top - q.y) / sp : 1e9;
        q.sys = q.near == null ? -1 : sysOf(q.near);
        if (q.up != null && sysOf(q.up) !== q.sys) q.da = 1e9; if (q.dn != null && sysOf(q.dn) !== q.sys) q.db = 1e9;
      }
      const has = (i, q) => sgOf(i).some(g => HEADS_W.has(g.code) && g.x1 > q.x0 - q.sp * 3 && g.x0 < q.x1 + q.sp * 3);
      // 이 쪽이 셈여림을 오선 아래에 적는 악보인지 위에 적는 악보인지: 단 맨 윗줄 위·맨 아랫줄 아래에 적은 것과 ①의 묶음으로 셈
      let below = 0, above = 0; const rest = [];
      for (const q of items) {
        q.own = q.near;
        if (q.da > 1e8 && q.db < 6) above += 2; if (q.db > 1e8 && q.da < 6) below += 2;
        if (q.near == null || q.da > 1e8 || q.db > 1e8) { if (q.near != null) q.own = q.da < 1e8 ? q.up : q.db < 1e8 ? q.dn : q.near; continue; }
        const chain = items.filter(o => o.tag === q.tag && o.sys === q.sys && Math.abs(o.x0 - q.x0) < 4 && Math.abs(o.x1 - q.x1) < 4);
        const same = k => { let m = 0; for (const o of chain) if (o[k] < 12) m = Math.max(m, chain.filter(z => Math.abs(z[k] - o[k]) < 0.12).length); return m; };
        const mine = k => chain.filter(z => Math.abs(z[k] - q[k]) < 0.12).length;
        const na = same('da'), nb = same('db');
        // 오선 사이가 모두 같으면 둘 다 일정해 가릴 수 없음 → 진 쪽이 0.5칸 넘게 들쭉날쭉할 때만
        const rng = k => { const v = chain.map(o => o[k]).filter(v => v < 1e8); return v.length > 1 ? Math.max(...v) - Math.min(...v) : 0; };
        const win = chain.length >= 3 && Math.max(na, nb) >= 3 && na !== nb && rng(na > nb ? 'db' : 'da') > 0.5 ? (na > nb ? 'da' : 'db') : null;
        if (win === 'da') below++; else if (win) above++;
        if (win && mine(win) >= 2) { q.own = win === 'da' ? q.up : q.dn; q.why = 'chain'; continue; }
        const hu = has(q.up, q), hd = has(q.dn, q);
        rest.push([q, hu, hd]);
      }
      const bias = below > above * 4 + 1 ? 2.2 : above > below * 4 + 1 ? 0.6 : 1.3;
      for (const [q, hu, hd] of rest) q.own = q.da <= q.db * bias * (hu === hd ? 1 : hu ? 2 : 0.5) ? q.up : q.dn;
      // 455번: 같은 자리에 한 오선 위·아래로 꺾쇠(셈여림)가 하나씩이면 위의 것은 위 악기 것 — 두 오선 사이가 넓어 가까운 쪽으로 고르면 남도아리랑 192마디 소아쟁의 <가 대아쟁에 두 번 붙고 소아쟁에는 없었음
      for (const q of items) if (q.own === q.dn && q.up != null && q.da < 14 && items.some(o => o !== q && o.own === q.own && !o.dir === !q.dir && o.y > staves[q.own].bottom && Math.min(o.x1, q.x1) - Math.max(o.x0, q.x0) > (q.x1 - q.x0) * 0.6 && Math.abs((o.x1 - o.x0) - (q.x1 - q.x0)) < 12)
        && !items.some(o => o !== q && o.own === q.up && !o.dir === !q.dir && Math.min(o.x1, q.x1) - Math.max(o.x0, q.x0) > (q.x1 - q.x0) * 0.6)) q.own = q.up;
      pg.dynC.items = items;
    }
    // 마디선 바로 앞에 적은 셈여림(앞 음을 지나서 다음 마디 첫 음에 맞춘 것)은 다음 마디 첫머리 것(454번 — 월광 65→66마디 mf)
    const dynAt = (x0, x1) => {
      const p = posAt(x0 + 2), k = p.mi - base, m = sm[k], nx = sm[k + 1], sp = (st.bottom - st.top) / 4 || 2.5, xc = (x0 + x1) / 2;
      if (m && nx && nx.staff === m.staff && nx.page === m.page && x1 > m.x1 - sp * 3.6 && xc < m.x1 + sp * 2 && !m.notes.some(n => !n.grace && n.x > xc - sp * 1.5 && n.x < m.x1)) {
        const first = nx.notes.filter(n => !n.grace && !n.wholeRest).sort((a, b) => a.x - b.x)[0];
        return { mi: p.mi + 1, frac: 0, note: first && first.x - nx.x0 < sp * 14 ? first : null };
      }
      return at(x0 + 2);
    };

    // 셈여림 글자
    //  Sibelius 등은 셈여림을 글자 글꼴(Opus Text)로 음표보다 작게 찍는다: 글자 글꼴이면 크기 기준을 낮추되, 앞뒤에 다른 글자가 붙은 낱말(poco·cresc. 등)은 뺀다
    for (const q of pg.dynC.items) {
      if (!q.g || q.own !== si) continue;
      const grp = q.g;
      const lab = grp.map(g => DYN_COMPOSITE[g.code] || DYN_LETTER[g.code]).join('');
      if (!(lab in DYN_LEVEL) && !DYN_ACCENT.has(lab)) continue;
      if (grp.some(g => g.size <= pg.smallSize)) {
        const a = grp[0], z = grp[grp.length - 1];
        if (pg.all.some(o => !grp.includes(o) && Math.abs(o.oy - a.oy) < 2 && /[A-Za-z\u3131-\uD7A3]/.test(o.uni || '') &&
          ((o.x0 >= z.x1 - 0.5 && o.x0 - z.x1 < 4) || (o.x1 <= a.x0 + 0.5 && a.x0 - o.x1 < 4)))) continue;
      }
      const x = (grp[0].x0 + grp[grp.length - 1].x1) / 2;
      const p = dynAt(q.x0, q.x1), m = measures[p.mi];
      addLabel(m, lab);
      if (DYN_ACCENT.has(lab)) {
        const c = m.notes.filter(n => !n.rest && !n.grace);
        if (c.length) c.reduce((b, n) => Math.abs(n.x - x) < Math.abs(b.x - x) ? n : b).accent = true;
      }
      const lv = DYN_LEVEL[DYN_AFTER[lab] || lab];
      if (lv != null) marks.push({ type: 'dyn', ...p, label: lab, level: lv });
    }

    // 세뇨, 코다 기호
    for (const g of sg) {
      if (!sameSys(staffOf(g.oy)) || g.oy > tTop) continue;
      if (g.code === SEGNO) { const m = mAt(cx(g) + 3); m.segno = true; addLabel(m, 'Segno'); }
      if (CODA_CODES.has(g.code) && !(g.code === 222 && /special/i.test(g.font || ''))) { const p = posAt(cx(g) + 3); codaSigns.push({ mi: p.mi, pre: early(p, cx(g)) }); }   // 457번: Opus Special의 222는 꾸밈음 빗금(프론티어·미락흘 — 코다가 아님)
    }

    // 1·2번 괄호: 오선 위 가로선 + 왼쪽 아래 "1." 같은 숫자
    for (const s of segs) {
      if (s.used || Math.abs(s.y1 - s.y0) > 0.3 || s.x1 - s.x0 < 12) continue;
      if (!(s.y0 < tTop - 4 && s.y0 > tTop - 45) || !sameSys(staffOf(s.y0))) continue;
      const r = runs.find(r => !r.used && /^\s*\d+(\s*[.,]\s*\d+)*\s*\.?\s*$/.test(r.text) && r.text.trim().length <= 6 && r.x0 >= s.x0 - 3 && r.x0 <= s.x0 + 20 && r.y >= s.y0 + 2 && r.y <= s.y0 + 18);
      if (!r) continue;
      r.used = true; s.used = true;
      const nums = r.text.match(/\d+/g).map(Number);
      let first = true;
      for (const m of sm) {
        const ov = Math.min(m.x1, s.x1) - Math.max(m.x0, s.x0);
        if (ov > 0.5 * (m.x1 - m.x0)) { m.volta = nums; if (first) { addLabel(m, nums.join(',') + '.'); first = false; } }
      }
    }

    // 점선 끝 찾기 (글자 '-' 또는 짧은 선분)
    const rampEnd = r => {
      let x = r.x1, found = /-\s*-/.test(r.text);
      for (;;) {
        const s = segs.find(s => !s.used && s.x1 - s.x0 < 9 && Math.abs(s.y1 - s.y0) < 0.3 && s.y0 > r.y - 9 && s.y0 < r.y + 2 && s.x0 >= x - 1 && s.x0 - x < 14);
        if (!s) break;
        s.used = true; x = s.x1; found = true;
      }
      return { x, found };
    };

    // 299번: 지시 글자 뒤에 연장선(실선 한 줄·점선 토막·'- - -')이 이어지면('2nd time only ____') 두 오선 사이 글자의 주인은 아래 오선(피날레는 이런 글자를
    // 오선 위에 둠). 연장선이 없거나 오선 안 글자, 옥타브 줄·페달(오선 아래에도 둠)은 null — 예전대로 가장 가까운 오선
    const wordOwnerBelow = (r, yy) => {
      if (/^(8v|15m|loco|ped)/i.test(r.text.trim())) return null;
      const hz = s => Math.abs(s.y1 - s.y0) < 0.3 && s.y0 > r.y - 9 && s.y0 < r.y + 2;
      // 글자 끝에서 시작하는 선만 — 글자 왼쪽부터 이어 오는 선(오선 아래 점선 괄호 밑에 적은 글자, 월광 대금 17마디)은 연장선이 아님
      const ext = segs.find(s => hz(s) && s.x0 >= r.x1 - 1 && s.x0 - r.x1 < 14
        && (s.x1 - s.x0 > 20 || segs.some(q => q !== s && hz(q) && Math.abs(q.y0 - s.y0) < 0.3 && q.x0 > s.x1 && q.x0 - s.x1 < 14)));
      const line = /-\s*-\s*$|[_\-–]{3,}\s*$/.test(r.text) || (ext && !segs.some(q => Math.abs(q.y1 - q.y0) < 0.3 && Math.abs(q.y0 - ext.y0) < 0.3 && q.x0 < r.x1 - 1 && q.x1 > r.x0 - 20));
      if (!line || staves.some(s => s.top <= yy && yy <= s.bottom)) return null;
      let dn = null;
      staves.forEach((s, i) => { if (s.top > yy && (dn == null || s.top < staves[dn].top)) dn = i; });
      return dn != null && staves[dn].top - yy <= 45 ? dn : null;
    };

    // 441번: '2nd time only'·'1st time only' 글자에 딸린 선(점선·실선)의 처음과 끝 — 선이 글자 앞(그 앞 마디)에서 시작하는 악보가 많음(월광 총보 17·139·142마디).
    // 재생이 도돌이의 어느 차례에 쉴지 정할 때 씀(앱 timeOnlySkip). 선이 없으면 null
    const timeSpan = (r, x0) => {
      const cy = r.y - (r.size || 10) * 0.3, flat = segs.filter(s => Math.abs(s.y1 - s.y0) < 0.6 && s.x1 - s.x0 > 1.5 && Math.abs((s.y0 + s.y1) / 2 - cy) < 11 && !staves.some(q => (s.y0 + s.y1) / 2 > q.top - 1 && (s.y0 + s.y1) / 2 < q.bottom + 1));
      const grow = (x, y, dir, gap) => {   // 글자 끝에서 한쪽으로 이어지는 토막을 따라감(토막 길이 3개 넘거나 20pt 넘게 이어질 때만 — 덧줄 하나는 아님)
        let end = x, n = 0, len = 0;
        for (;;) {
          const s = flat.filter(q => (dir > 0 ? q.x1 > end + 0.5 && q.x0 - end < gap : q.x0 < end - 0.5 && end - q.x1 < gap) && (y == null || Math.abs((q.y0 + q.y1) / 2 - y) < 0.8))
            .sort((p, q) => dir > 0 ? p.x0 - q.x0 : q.x1 - p.x1)[0];
          if (!s) break;
          y = (s.y0 + s.y1) / 2; end = dir > 0 ? s.x1 : s.x0; n++; len += s.x1 - s.x0; gap = 14;
        }
        return n >= 3 || len > 20 ? end : null;
      };
      const l = grow(x0, null, -1, 24), e = grow(r.x1, null, 1, 24);
      return l == null && e == null ? null : { a: posAt(l == null ? x0 : l + 1), b: posAt(e == null ? r.x1 : e - 1) };
    };

    // 300번: 두 오선 사이 글자 — 가장 가까운 오선이 위 오선(글자가 그 아래)이고 그 마디에 음표 머리가 하나도 없는데(쉼) 바로 아래 오선(같은 단, 45pt 안)에는
    // 있으면 아래 오선 것(연주 지시는 그 악기 오선 위에 적음). 프론티어 121마디 '(꽹가리채의 대 부분으로 연주)'·달빛항해 65마디 '<꽹과리>'가 쉬는 장구 줄로 가던 것
    const restOwnerBelow = (r, yy) => {
      const near = staffOf(yy); if (near == null || !sgOf || yy <= staves[near].bottom) return null;
      let dn = null; staves.forEach((s, i) => { if (s.top > yy && (dn == null || s.top < staves[dn].top)) dn = i; });
      if (dn == null || dn === near || staves[dn].top - yy > 45) return null;
      if (sysOf(dn) !== sysOf(near)) {   // 441번: 파트보에서 쉬는 단과 다음 단 사이에 적은 'N time only'는 음이 있는 다음 단 것(월광 대금 파트보 135마디)
        const hd = i => sgOf(i).some(g => HEADS_W.has(g.code) && g.ox >= r.x0 - 60 && g.ox <= r.x1 + 60);
        return timeWord(r.text) && !hd(near) && hd(dn) ? dn : null;
      }
      const m = sm.find(q => r.x0 + 1 < q.x1); if (!m) return null;
      // 같은 글자를 오선마다 적은 악보: 글자와 위 오선 사이 간격이 일정하면(오선 아래에 적음 — 월광 8마디 'intro tempo rubato') 위 오선 것,
      // 아래 오선 사이 간격이 일정하면(오선 위에 적음 — 월광 16마디 '서정적으로') 아래 규칙대로
      const tt = r.text.trim(), sy = sysOf(near);
      const chain = runs.filter(q => q.text.trim() === tt && Math.abs(q.x0 - r.x0) < 4 && sysOf(staffOf(q.y)) === sy);
      if (chain.length >= 2) {
        const da = [], db = [];
        for (const q of chain) {
          let up = null, lo = null;
          staves.forEach((s, i) => { if (sysOf(i) !== sy) return; if (s.bottom < q.y && (up == null || s.bottom > staves[up].bottom)) up = i; if (s.top > q.y && (lo == null || s.top < staves[lo].top)) lo = i; });
          if (up != null) da.push(q.y - staves[up].bottom); if (lo != null) db.push(staves[lo].top - q.y);
        }
        const spread = a => a.length >= 2 ? Math.max(...a) - Math.min(...a) : Infinity;
        if (spread(da) + 0.5 < spread(db)) return null;
      }
      const heads = i => sgOf(i).some(g => HEADS_W.has(g.code) && g.ox >= m.x0 && g.ox <= m.x1);
      return !heads(near) && heads(dn) ? dn : null;
    };

    const TEMPO_WORD = /^(rit|rall|allarg|slent|accel|string(\.|endo|e\b)|a tempo|in tempo)|점점\s*(느리게|빠르게)/i;
    // 'poco a poco accel. & cresc.'처럼 빠르기와 셈여림을 함께 적은 글자: 셈여림 변화도 넣는다
    const alsoDyn = (r, tc, e) => {
      const m = tc.match(/(cresc|dim|decresc)/i); if (!m || m.index === 0) return;
      marks.push({ type: 'dramp', dir: /cresc/i.test(m[1]) ? 1 : -1, a: at(r.x0 + 2), b: posAt(e.x), dashed: e.found });
    };

    // 글자로 된 지시어
    for (const r of runs) {
      if (r.used) continue;
      // 빠르기 변화 글자가 두 단 사이에 있으면 글자 밑줄(기준선)이 아니라 글자 가운데로 어느 단 것인지 정한다
      // (파트보에서 단 아래에 적은 '약간 accel'이 다음 단 첫 마디로 가던 문제)
      const yy = r.size && TEMPO_WORD.test(r.text.replace(/^((poco\s+a\s+poco|un\s+poco|poco|molto|sempre|subito|più|piu|ancora|약간|조금)\s*)+/i, '').trim()) ? r.y - r.size * 0.35 : r.y;
      const own = staffOf(yy) === si, sys = sameSys(staffOf(yy));
      // 299번: 연장선이 붙은 지시 글자('2nd time only ____')는 오선 위에 적는다(피날레 기본) — 두 오선 사이면 아래 오선 것.
      // 가장 가까운 오선(staffOf)으로 정하면 위 오선 바로 밑에 놓인 글자가 위 악기 것이 되었음(달빛항해 1마디 해금 글자가 태평소로). 셈여림·빠르기 글자는 그대로
      const below = wordOwnerBelow(r, yy) ?? restOwnerBelow(r, yy), ownW = below != null ? below === si : own;
      if (!sys && below !== si) continue;
      const wordsOnly = !sys;   // 아래 오선이 다른 단이면(단 사이 글자) 지시 글자로만 쓴다 — 빠르기·반복 글자를 두 단에 넣지 않게
      let t = r.text.replace(/\s+/g, ' ').trim(), tx = r.x0;
      // 299번: 빠르기 표시와 한 덩어리로 읽힌 'N time only'(달빛항해 1마디 '♩.=105 경쾌하게 2nd time only')는 뒷글자만 지시 글자로
      if (/=/.test(t)) {
        const tl = r.text.match(/(\b(\d\s*(st|nd|rd|th)|first|second|third|last)\s+time\b.*)$/i);
        if (!tl || !r.xs) continue;
        t = tl[1].replace(/\s+/g, ' ').trim(); tx = r.xs[Array.from(r.text.slice(0, tl.index)).length] ?? r.x0;
      }
      if (!t) continue;
      // 단 왼쪽 바깥의 글자는 악기 이름(예: 'D. S. 1' = Drum Set 1)이지 지시어가 아니다
      if (r.x1 < st.x0 + 2) continue;
      if (/^([A-Za-z]-){2,}/.test(t)) t = t.replace(/([A-Za-z])-(?=[A-Za-z])/g, '$1').replace(/^([A-Za-z]+)-/, '$1 -');
      // 셈여림 글자는 그 줄 것만, 반복·빠르기 지시는 단 전체 공통
      if (!own && /^(cresc|dim|decresc)|점점\s*(세게|여리게)/i.test(t)) continue;
      let hit = true;
      const tc = t.replace(/^((poco\s+a\s+poco|un\s+poco|poco|molto|sempre|subito|più|piu|ancora|약간|조금)\s*)+/i, '');
      // 빠르기 변화 글자가 두 단 사이에 있으면 글자 밑줄(기준선)이 아니라 글자 가운데로 어느 단 것인지 정한다
      // (파트보에서 단 아래에 적은 '약간 accel'이 다음 단 첫 마디로 가던 문제)
      // 그 밖의 연주 지시 글자(pizz.·arco·div.·SOLO·빠르게·여유있게 등): 소리에는 쓰지 않고 MusicXML 내보내기에 글자로 옮긴다.
      // 숫자·쪽 번호·연습 번호(대문자 한 글자)·이 줄에서 먼 글자(제목·저작권 등)는 뺀다
      const isWords = () => ownW && t.length >= 2 && t.length <= 40 && !(r.size > 13 && !timeWord(t)) && !/^[\d\s.,:;()~\-–/×x]+$/i.test(t) && !/^[A-Z](-\d+)?$/.test(t) && !/^[가-힣]$/.test(t)
        && !/작곡|편곡|작사|채보|composed|arranged|arr\.|\bby\b|lyrics|words|copyright|ⓒ|©/i.test(t) && !/^(cre|cres|sc\.?|esc\.?|resc\.?|dim|im\.?)$/i.test(t)
        && /[A-Za-z가-힣]{2}|[가-힣]/.test(t) && !/曲|^\s*-\s*\d+\s*-|-\s*\d+\s*-\s*$|[\u0080-\u00ff]{2,}|\.(tif|pdf|mus|musx|jpg|png)\b|\(score\)|_\d|관현악단|악단$|orchestra|ensemble|ㅡ/i.test(t)
        && !/^[A-G][#b♯♭]?(m|maj|min|dim|aug|sus)?\d*$/.test(t)   // 코드 이름 && !(typeof pi !== 'undefined' && pi === 0 && sysOf(si) === sysOf(0) && yy < tTop)   // 첫 쪽 첫 단 위(제목·작곡자)는 빼기
        && yy > st.top - 40 && yy < st.bottom + 40;
      const pushWords = () => {
        // 굵게 보이려고 같은 글자를 겹쳐 두 번 찍은 PDF('세세'·'징징'): 거의 같은 자리의 같은 글자는 하나로
        let tw = t;
        if (r.g && r.g.length > 1) { const dd = r.g.filter((g, k) => !(k && g.code === r.g[k - 1].code && Math.abs(g.x0 - r.g[k - 1].x0) < Math.max(1.2, (g.x1 - g.x0) * 0.5))); if (dd.length < r.g.length) tw = dd.map(g => String.fromCodePoint(g.code)).join('').replace(/\s+/g, ' ').trim(); }
        const ln = timeWord(tw) ? timeSpan(r, tx) : null;
        marks.push({ type: 'words', text: tw, a: at(tx + 1), above: yy < (st.top + st.bottom) / 2, ...(ln ? { ln } : {}) });
      };
      if (wordsOnly) { if (isWords()) pushWords(); else hit = false; }
      else if (/(^|[^A-Za-z])D\.\s?S\.?|^D\.?S\.?$|달\s*세뇨/.test(t)) { const m = mAt(r.x1 - 2); m.ds = true; addLabel(m, 'D.S.'); }
      else if (/(^|[^A-Za-z])D\.\s?C\.?|^D\.?C\.?$|다\s*카\s*포/.test(t)) { const m = mAt(r.x1 - 2); m.dc = true; addLabel(m, 'D.C.'); }
      else if (/to\s*coda|코다로/i.test(t)) { const p = posAt(r.x1 - 2), m = measures[p.mi]; m.toCoda = true; if (early(p, r.x1 - 2)) m.toCodaPre = true; addLabel(m, 'To Coda'); }
      else if (/^coda$|^코다$/i.test(t)) { const p = posAt(r.x0 + 2); codaSigns.push({ mi: p.mi, pre: early(p, r.x0 + 2) }); }
      else if (/^fine\.?$|^피네$/i.test(t)) { const m = mAt(r.x1 - 2); m.fine = true; addLabel(m, 'Fine'); }
      else if (/^(a tempo|in tempo|tempo i\b|tempo primo)|(원래|처음)\s*빠르기/i.test(t)) { marks.push({ type: 'atempo', a: at(r.x0 + 2) }); addLabel(mAt(r.x0), 'a tempo'); }
      // 'poco a poco accel.', 'molto rit.'처럼 앞에 꾸밈말이 붙은 것도. allargando(점점 느리고 넓게)는 rit.와 같이, stringendo는 accel.와 같이
      else if (/^(rit|rall|allarg|slent)|점점\s*느리게/i.test(tc)) { const e = rampEnd(r); marks.push({ type: 'tramp', kind: 'rit', a: at(r.x0 + 2), b: posAt(e.x), dashed: e.found, gradual: /poco\s+a\s+poco/i.test(t) }); addLabel(mAt(r.x0), /^allarg/i.test(tc) ? 'allarg.' : 'rit.'); alsoDyn(r, tc, e); }
      else if (/^(accel|string(\.|endo|e\b))|점점\s*빠르게/i.test(tc)) { const e = rampEnd(r); marks.push({ type: 'tramp', kind: 'accel', a: at(r.x0 + 2), b: posAt(e.x), dashed: e.found, gradual: /poco\s+a\s+poco/i.test(t) }); addLabel(mAt(r.x0), 'accel.'); alsoDyn(r, tc, e); }
      else if (/^cresc|점점\s*세게/i.test(t)) { const e = rampEnd(r); marks.push({ type: 'dramp', dir: 1, a: at(r.x0 + 2), b: posAt(e.x), dashed: e.found }); addLabel(mAt(r.x0), 'cresc.'); }
      else if (/^(dim|decresc)|점점\s*여리게/i.test(t)) { const e = rampEnd(r); marks.push({ type: 'dramp', dir: -1, a: at(r.x0 + 2), b: posAt(e.x), dashed: e.found }); addLabel(mAt(r.x0), 'dim.'); }
      else if (isWords()) pushWords();
      else hit = false;
      if (hit) r.used = true;
    }

    // 헤어핀 < >
    for (const q of pg.dynC.items) {
      if (!q.dir || q.own !== si) continue;
      const { a, b, dir } = q; if (a.used || b.used) continue;
      a.used = b.used = true;
      const x0 = Math.min(a.x0, b.x0), x1 = Math.max(a.x1, b.x1);
      marks.push({ type: 'dramp', dir, a: at(x0), b: posAt(x1), dashed: true, hp: true });   // hp: 그린 꺾쇠(헤어핀) — 글자 cresc.와 구분 (MusicXML 내보내기)
      addLabel(mAt(x0), dir > 0 ? '<' : '>');
    }
  }
}

// ---------- 3. 시간 계산 ----------
function timing(m, barLen) {
  fixCenteredRests(m);
  // 온쉼표: 그 성부에 다른 음표가 없으면 마디 전체, 있으면 온음표 길이
  // 단, 그 성부에 온쉼표가 하나뿐이고 나머지 음의 합 + 온음표가 마디를 넘으면 마디의 남은 길이(6/8에서 ♩. 뒤 온쉼표 모양 = 남은 쉼, 뱃노래 양금 114마디)
  for (const n of m.notes) if (n.wholeRest) {
    const others = m.notes.filter(o => o !== n && o.voice === n.voice && !o.grace && !o.chordOf);
    if (!others.length) { n.dur = barLen; continue; }
    n.dur = F(1);
    if (!others.some(o => o.wholeRest)) { const s = frSum(others.map(o => o.dur)); if (s.lt(barLen) && s.add(F(1)).gt(barLen)) n.dur = barLen.sub(s); }
  }
  const chordMembers = m.notes.filter(n => n.chordOf && !n.grace);
  const main = m.notes.filter(n => !n.grace && !n.chordOf);
  const graces = m.notes.filter(n => n.grace);
  fixAmbigBeams(m, barLen);
  mergeFlippedStems(m, main, chordMembers, graces, barLen);
  for (const v of ['R', 'L']) {
    const vn = main.filter(n => n.voice === v);
    if (vn.some(n => n.tuplet)) {
      const plain = frSum(vn.map(n => n.dur));
      const scaled = frSum(vn.map(n => n.tuplet ? n.dur.mul(n.tuplet === true ? F(2, 3) : n.tuplet) : n.dur));
      if (scaled.eq(barLen) || (!plain.eq(barLen) && scaled.lt(plain))) vn.forEach(n => { if (n.tuplet) n.dur = n.dur.mul(n.tuplet === true ? F(2, 3) : n.tuplet); });
    }
  }
  shareRests(main, barLen);
  const onset = new Map();
  const complete = new Set();
  for (const v of ['R', 'L']) {
    const vn = main.filter(n => n.voice === v).sort((a, b) => a.x - b.x);
    const tot = frSum(vn.map(n => n.dur));
    if (vn.length && tot.eq(barLen)) {
      complete.add(v);
      let t = ZERO;
      for (const n of vn) { onset.set(n, t); t = t.add(n.dur); }
    }
  }
  const cols = [];
  for (const n of [...main].sort((a, b) => a.x - b.x)) {
    const lc = cols[cols.length - 1];
    if (lc && n.x - lc[0] < 2.0) lc[1].push(n); else cols.push([n.x, [n]]);
  }
  let t = ZERO; const ends = []; const lastEnd = { R: ZERO, L: ZERO };
  for (const [, col] of cols) {
    const anchor = col.filter(n => onset.has(n)).map(n => onset.get(n));
    if (anchor.length) t = anchor[0];
    for (const n of col) {
      if (!onset.has(n)) onset.set(n, frMax(t, lastEnd[n.voice]));
      lastEnd[n.voice] = onset.get(n).add(n.dur);
      ends.push(onset.get(n).add(n.dur));
    }
    const later = ends.filter(e => e.gt(t));
    if (later.length) t = later.reduce((a, b) => (b.lt(a) ? b : a));
  }
  for (const v of ['R', 'L']) {
    if (complete.has(v)) continue;
    const vn = main.filter(n => n.voice === v);
    if (!vn.length) continue;
    const endMax = vn.map(n => onset.get(n).add(n.dur)).reduce((a, b) => frMax(a, b));
    if (endMax.gt(barLen)) m.warnings.push(`${v === 'R' ? '윗' : '아랫'}성부가 마디 길이를 넘음`);
    else m.warnings.push(`${v === 'R' ? '윗' : '아랫'}성부 쉼표 일부 숨김 → 위치로 추정`);
  }
  // 454번: 마디에 음(화음)이 하나뿐이고 쉼표가 모두 숨겨졌는데 그 음이 마디의 딱 절반 길이이고 가운데를 지나 찍혀 있으면 뒤쪽 반(얼씨구야 Cym. 152·156마디 트레몰로 𝅗𝅥.) — 예전에는 마디 처음에 쳤음
  if (main.length && main.every(n => !n.rest && Math.abs(n.x - main[0].x) < 2 && n.dur.eq(main[0].dur)) && main[0].dur.mul(F(2)).eq(barLen) && m.x1 > m.x0 && (main[0].x - m.x0) / (m.x1 - m.x0) > 0.45) {
    for (const n of main) onset.set(n, main[0].dur);
  }
  const gcount = new Map();
  // 꾸밈음이 붙을 본음: 같은 성부의 바로 뒤 음. 선율 오선에서 같은 성부에 뒤 음이 없으면(꾸밈음 기둥은 위, 본음 기둥은 아래 — 달빛항해 대금 123마디)
  // 바로 뒤(25pt 안)의 다른 성부 음에 — 예전에는 꾸밈음이 통째로 빠졌다(184번)
  const graceTgt = g => {
    let c = main.filter(n => n.voice === g.voice && !n.rest && n.x >= g.x - 4);
    if (c.some(n => n.x < g.x + 1) && c.some(n => n.x > g.x + 1 && n.x < g.x + 14)) c = c.filter(n => n.x > g.x + 1);   // 454번: 앞 음 바로 위에 겹쳐 찍은 꾸밈음은 뒤 음 것(연변목가 가야금 64마디)
    if (!c.length && m.pitched) c = main.filter(n => !n.rest && n.x > g.x + 1 && n.x <= g.x + 25);
    return c.length ? c.reduce((b, n) => n.x < b.x ? n : b) : null;
  };
  for (const g of graces) { const tgt = graceTgt(g); if (tgt) gcount.set(tgt, (gcount.get(tgt) || 0) + 1); }
  const evs = [];
  for (const n of chordMembers) if (onset.has(n.chordOf)) { onset.set(n, onset.get(n.chordOf)); main.push(n); }
  for (const n of main) n.onset = onset.get(n);
  const seen = new Map();
  // 꾸밈음 음높이 (선율용)
  const graceMidi = new Map();
  for (const g of graces) {
    if (g.midi == null) continue;
    const tgt = graceTgt(g); if (tgt) { if (!graceMidi.has(tgt)) graceMidi.set(tgt, []); graceMidi.get(tgt).push(g.midi); }
  }
  // 음 하나의 소리 사건(꾸밈음·악센트 등 모두). 454번: 붙임줄이 아닌 것으로 뒤늦게 밝혀진 음도 같은 모양으로 만들게 따로 뺌
  const mkEv = n => {
    const ev = { voice: n.voice, t: onset.get(n), dur: n.dur, accent: n.accent, grace: gcount.get(n) || 0, roll: n.roll || !!n.tremolo, x: n.x }; if (n._pv) ev.pv = n._pv;   // x: 음표 가로 자리 (다른 줄과 세로로 맞춰 시각을 다시 읽을 때)
    if (n.pos != null) ev.pos = n.pos;
    if (n.xh) ev.xh = true;   // X 머리 음표   // 오선 가운데에서 몇 칸(반 칸 단위, 위가 -) — 모듬북처럼 자리마다 다른 북을 칠 때 음높이로
    if (n.tremolo && !n.roll) ev.rollDur = n.dur;
    if (n.midi != null) { ev.midis = [n.midi]; ev._end = new Map([[n.midi, onset.get(n).add(n.dur)]]); if (n.dia != null) ev.dia = { [n.midi]: n.dia }; if (n.ott) ev.ott = n.ott; if (graceMidi.has(n)) ev.graceMidis = graceMidi.get(n); if (n.kf != null) ev.kf = n.kf; if (n.cl != null) ev.cl = n.cl; }
    if (n.slurS) ev.slurS = n.slurS; if (n.slurE) ev.slurE = n.slurE;   // 이음줄 (MusicXML 내보내기용)
    if (n.staccato) ev.stacc = true;   // 스타카토: 선율은 짧게 끊어 낸다
    if (n.tenuto) ev.ten = true;   // 테누토: 길이를 꽉 채우고 조금 무게 있게
    if (n.roll && n.midi != null) { ev.trill = true; ev.trillInt = n.upInt || 2; }   // 선율의 트릴(tr + 물결선): 위 음과 빠르게 오간다
    if (n.vib) ev.vib = true;   // 'tr' 없는 물결선 = 농현(182번)
    // 글리산도(209번): 온음계 단계 수와 끝 시각(온음표 단위, 선 끝의 가로 자리를 마디 안 비율로 — 적어도 이 음 끝까지)
    if (n.gliss && n.midi != null) { const fr = Math.max(0, Math.min(1, (n.gliss.x1 - m.x0) / Math.max(1, m.x1 - m.x0))); ev.gliss = { steps: n.gliss.steps, endW: Math.max(onset.get(n).add(n.dur).v, fr * barLen.v), ...(n.gliss.wavy ? { wavy: true } : {}) }; }
    if (n.accOwn) ev._acc = true;
    if (n.circ) ev.circ = true;
    if (n.slash8 && !n.grace && n.dur.gt(F(1, 8)) && !n.tremolo) ev.rep8 = true;   // 기둥에 빗금 하나: 8분음표로 되풀이
    return ev;
  };
  // 454번: 마디 가운데 '붙임줄 뒷음'인데 같은 높이로 그 앞까지 울리는 음이 없으면(높이가 다른 음을 잇는 이음줄·옆 오선 곡선의 끝을 붙임줄로 본 것) 새로 치는 음.
  // 예전에는 이어진 음으로 남겨 악센트·트릴·꾸밈음이 빠지고 고칠 수 없는 음으로 보였으며, 타악은 아예 치지 않았음(소나기 해금 8마디, 월광 해금 165마디 등)
  const tieOk = n => {
    const t = onset.get(n); if (!t.v) return true;   // 마디 첫머리는 앞 마디를 보고 정함(dropFalseTies)
    const same = main.filter(o => o !== n && !o.rest && (n.midi != null ? o.midi === n.midi : o.midi == null && o.pos === n.pos) && onset.get(o).lt(t));
    if (same.some(o => onset.get(o).add(o.dur).eq(t))) return true;
    // 앞 음 길이를 잘못 읽었을 수 있으면(바로 앞이 같은 음, 사이에 음·쉼표 없음) 예전대로
    const last = same.sort((a, b) => b.x - a.x)[0];
    return !!last && !main.some(o => o.x > last.x + 1 && o.x < n.x - 1);
  };
  for (const n of [...main].sort((a, b) => a.x - b.x)) {
    if (n.rest) continue;
    // 꾸밈음이 붙은 음은 새로 치는 음 — 앞 단에서 넘어오는 이음줄 끝을 붙임줄로 보아 꾸밈음까지 빠지던 것(월광 피리 91마디 아랫음, 260번)
    if (n.tied && n.midi != null && gcount.get(n) && main.filter(o => o.voice === n.voice && !o.rest && o.x < n.x - 2).length === 0) n.tied = false;
    if (n.tied && !tieOk(n)) n.tied = false;
    if (n.tied) {
      // 붙임줄로 이어진 음: 선율 악기는 앞 음을 길게 (마디를 넘는 붙임줄은 재생할 때 잇는다)
      if (n.midi != null) {
        const prev = evs.filter(e => e.voice === n.voice && e.midis && e.midis.includes(n.midi) && e.t.lt(onset.get(n))).pop();
        if (prev && prev.t.add(prev.sus || prev.dur).eq(onset.get(n))) {
          prev.sus = (prev.sus || prev.dur).add(n.dur); prev.pcs = [...(prev.pcs || [prev.dur]), n.dur]; prev._lp = [onset.get(n), n.dur];   // pcs: 악보에 적힌 붙임줄 조각 (내보내기용)
          if (prev._end) prev._end.set(n.midi, onset.get(n).add(n.dur));
          if (prev._cs) prev._tm = prev._tm ? new Set([...prev._tm].filter(m => prev._cs.has(m))) : prev._cs;   // 앞 조각까지 이어진 음
          prev._cs = new Set([n.midi]);
        }
        else if (prev && prev._lp && prev._lp[0].eq(onset.get(n)) && prev._lp[1].eq(n.dur)) { prev._cs.add(n.midi); if (prev._end) prev._end.set(n.midi, onset.get(n).add(n.dur)); }   // 화음의 다른 음이 같은 조각을 잇는 붙임줄: 이미 이어짐
        else evs.push({ voice: n.voice, t: onset.get(n), dur: n.dur, tie: true, ...(n.ott ? { ott: n.ott } : {}), midis: [n.midi], ...(n.dia != null ? { dia: { [n.midi]: n.dia } } : {}), x: n.x, ...(n.kf != null ? { kf: n.kf } : {}), ...(n.cl != null ? { cl: n.cl } : {}), ...(n.slurS ? { slurS: n.slurS } : {}), ...(n.slurE ? { slurE: n.slurE } : {}), ...(onset.get(n).v ? {} : { _mk: () => mkEv(n), ...(n.accOwn ? { _acc: true } : {}) }) });
      }
      else {
        // 타악 줄의 붙임줄(심벌 울림 잇기 등): 같은 자리의 앞 음을 길게 (MusicXML에 적힌 조각대로 이어 내보내기용). 앞 음이 없으면 예전처럼 치지 않는 음으로 둠
        const prev = evs.filter(e => e.voice === n.voice && !e.midis && e.pos === n.pos && e.t.lt(onset.get(n))).pop();
        if (prev && prev.t.add(prev.sus || prev.dur).eq(onset.get(n))) { prev.sus = (prev.sus || prev.dur).add(n.dur); prev.pcs = [...(prev.pcs || [prev.dur]), n.dur]; }
        // 앞 마디에서 넘어온 붙임줄(251번): 치지 않는 음으로 두되 길이를 남겨 analyzeLine이 앞 마디 끝 음의 굴림을 이어 늘린다(susX)
        else if (!prev) (evs.tieIn || (evs.tieIn = [])).push({ voice: n.voice, pos: n.pos, t: onset.get(n), dur: n.dur, mk: () => mkEv(n) });
      }
      continue;
    }
    const key = n.voice + onset.get(n).toString();
    const ex = seen.get(key);
    if (ex) { if (n.xh) ex.xh = true; ex.accent = ex.accent || n.accent; ex.roll = ex.roll || n.roll || !!n.tremolo; if (n.staccato) ex.stacc = true; if (n.tenuto) ex.ten = true; if (n.roll && n.midi != null) { ex.trill = true; if (!ex.trillInt) ex.trillInt = n.upInt; } if (n.vib) ex.vib = true; if (n.midi != null && ex.midis && !ex.midis.includes(n.midi)) { ex.midis.push(n.midi); if (n.dia != null) (ex.dia = ex.dia || {})[n.midi] = n.dia; if (ex._end) ex._end.set(n.midi, ex.t.add(ex.dur)); } if (n.slurS) ex.slurS = Math.max(ex.slurS || 0, n.slurS); if (n.slurE) ex.slurE = Math.max(ex.slurE || 0, n.slurE); continue; }
    const ev = mkEv(n);
    seen.set(key, ev); evs.push(ev);
  }
  // 화음 가운데 일부 음만 붙임줄로 이어졌으면 이어진 음만 길게 두고 나머지 음은 떼어 낸다
  // (화음 전체가 늘어나 다시 치는 음과 겹쳐 울리던 것: 바르도 대아쟁 등)
  for (const e of evs.slice()) {
    if (!e._cs) continue;
    const tm = e._tm ? new Set([...e._tm].filter(m => e._cs.has(m))) : e._cs;
    delete e._cs; delete e._tm;
    if (!e.midis || e.midis.length < 2 || tm.size >= e.midis.length || !tm.size) continue;
    const rest = e.midis.filter(m => !tm.has(m));
    // 떼어 낸 음도 붙임줄로 이어진 데까지는 길게(_end: 음마다 이어진 끝) — 예전에는 첫 조각 길이만 남아 나머지 조각 동안 소리가 없었음
    // (달빛항해 Score 대금 79마디: 위 음은 셋째 조각까지, 아래 음은 마디 끝까지 이어짐)
    const ends = new Map(); for (const m of rest) { const en = e._end && e._end.get(m); const k = en && e.pcs && en.gt(e.t.add(e.dur)) ? en.sub(e.t).toString() : ''; if (!ends.has(k)) ends.set(k, []); ends.get(k).push(m); }
    for (const [k, ms] of ends) {
      const o = { ...e, midis: ms }; delete o.sus; delete o.pcs; delete o._lp; delete o._end;
      if (k) { const L = e._end.get(ms[0]).sub(e.t); let acc = null; const pcs = []; for (const p of e.pcs) { acc = acc ? acc.add(p) : p; pcs.push(p); if (!acc.lt(L)) break; }
        if (acc && acc.eq(L) && pcs.length > 1) { o.sus = L; o.pcs = pcs; } }
      evs.push(o);
    }
    e.midis = e.midis.filter(m => tm.has(m));
  }
  for (const e of evs) { delete e._lp; delete e._end; if (!e._mk) delete e._acc; }
  evs.sort((a, b) => a.t.v - b.t.v);
  return evs;
}

// 박자 길이를 사람이 읽는 박자표로 (추정한 경우)
function lenToSig(L) {
  const e = L.n * 8 / L.d;
  if (Number.isInteger(e) && e % 3 === 0 && e >= 6) return [e, 8];
  if ((L.n * 4) % L.d === 0) return [L.n * 4 / L.d, 4];
  if (Number.isInteger(e)) return [e, 8];
  return [L.n * 16 / L.d, 16];
}

// 선율 오선의 한 성부인데 음 높이에 따라 기둥 방향만 바뀐 마디(파트보에 흔함): 기둥 방향으로 나눈 두 '성부'가
// 같은 때 울리는 음이 하나도 없고, 둘 다 마디 길이에 모자라며, 모두 이어 붙이면 마디 길이와 꼭 같으면 한 성부로 합친다.
// (전에는 두 성부로 갈라 '쉼표 일부 숨김' 경고가 나고 MusicXML에도 성부 둘 + 숨긴 쉼표로 나갔다)
function mergeFlippedStems(m, main, chordMembers, graces, barLen) {   // 454번: 타악도(연변목가 북 107마디 ♫♩.♫♩. — 두 성부가 함께 치는 6/8로 읽었음)
  const vs = new Set(main.map(n => n.voice));
  if (vs.size !== 2) return;
  const sum = (arr, sc) => frSum(arr.map(n => sc && n.tuplet ? n.dur.mul(n.tuplet === true ? F(2, 3) : n.tuplet) : n.dur));
  const fits = arr => sum(arr, false).eq(barLen) || sum(arr, true).eq(barLen);
  // 잇단음표가 있는 마디(184번): 한 성부가 잇단음표를 빼고 더한 길이로 우연히 마디와 같아도(프론티어 가야금 90마디 — 아래 기둥 A♯4 ♩가 다른 성부로 빠지고
  // ♩♪ 셋잇단 둘을 보통 길이로 세면 5/4), 어느 성부도 잇단음표로 줄인 길이가 마디와 맞지 않고 모두 합쳐 줄인 길이가 마디와 꼭 맞으면 한 성부로 합친다
  const R0 = main.filter(n => n.voice === 'R'), L0 = main.filter(n => n.voice === 'L');
  const tupOnly = main.some(n => n.tuplet) && sum(main, true).eq(barLen) && !sum(R0, true).eq(barLen) && !sum(L0, true).eq(barLen);
  if ((!tupOnly && (fits(R0) || fits(L0))) || !fits(main)) return;
  const s = [...main].sort((a, b) => a.x - b.x);
  for (let i = 1; i < s.length; i++) if (s[i].voice !== s[i - 1].voice && s[i].x - s[i - 1].x < 2.0) return;   // 같은 때 두 성부 = 진짜 두 성부
  const heads = s.filter(n => !n.rest);
  const v = heads.filter(n => n.voice === 'L').length > heads.filter(n => n.voice === 'R').length ? 'L' : 'R';
  for (const n of main) if (n.voice !== v) { if (!m.pitched) n._pv = n.voice; n.voice = v; }   // _pv: 타악은 어느 손(소리)인지 따로 남김
  for (const n of chordMembers) if (n.voice !== v) { if (!m.pitched) n._pv = n.voice; n.voice = v; }
  for (const n of graces) n.voice = v;
  m.merged = true;
}

// 두 성부가 함께 쓰는 쉼표(가운데 하나만 찍음): 한 성부에만 붙어 다른 성부가 모자라면, 그 성부의 음과 겹치지 않는
// 다른 성부 쉼표들을 넣어 보아 마디 길이와 꼭 같아질 때만 그 성부에도 같은 쉼표를 둔다
function shareRests(main, barLen) {
  for (const v of ['R', 'L']) {
    const o = v === 'R' ? 'L' : 'R';
    const vn = main.filter(n => n.voice === v);
    if (!vn.length || frSum(vn.map(n => n.dur)).eq(barLen)) continue;
    const cand = main.filter(n => n.rest && n.voice === o && !n._shared && !vn.some(x => Math.abs(x.x - n.x) < 2.0));
    if (!cand.length || !frSum([...vn, ...cand].map(n => n.dur)).eq(barLen)) continue;
    // 나눠 쓴 뒤에도 두 성부의 가로 순서와 시각 순서가 맞아야 한다 (왼쪽 음이 더 늦게 시작하면 안 됨)
    const seq = arr => { let t = ZERO; return [...arr].sort((a, b) => a.x - b.x).map(n => { const r = [n.x, t, n.rest]; t = t.add(n.dur); return r; }); };
    const A = seq([...vn, ...cand]), B = seq(main.filter(n => n.voice === o));
    if (A.some(([ax, at, ar]) => B.some(([bx, bt, br]) => (bx < ax - 2 && bt.gt(at)) || (bx > ax + 2 && bt.lt(at)) || (Math.abs(bx - ax) < (ar !== br ? 1.2 : 2) && !bt.eq(at))))) continue;   // 쉼표와 음은 1.2pt 안만 같은 자리(남도아리랑 타악 156마디: 5번째 쉼표와 옆 8분음표가 1.9pt)
    for (const r of cand) main.push({ ...r, voice: v, _shared: true });
  }
}

// 오선 가운데 쉼표는 성부를 위치로 알 수 없다: 음표가 한 성부뿐이면 그 성부, 아니면 가까운 음표의 성부
function fixCenteredRests(m) {
  if (m._restsFixed) return; m._restsFixed = true;
  const heads = m.notes.filter(n => !n.rest && !n.grace);
  const voices = new Set(heads.map(n => n.voice));
  // 두 성부가 모두 있으면 각 성부 음표 높이의 중간을 기준으로 쉼표 성부를 정한다
  const avg = v => { const h = heads.filter(n => n.voice === v); return h.length ? h.reduce((a, n) => a + n.y, 0) / h.length : null; };
  const yR = avg('R'), yL = avg('L');
  for (const n of m.notes) {
    if (!n.rest || !heads.length) continue;
    if (voices.size === 1) { if (n.centered) n.voice = [...voices][0]; continue; }
    if (yR != null && yL != null && yL - yR > 2) {
      n.voice = n.y < (yR + yL) / 2 ? 'R' : 'L';
      // 301번: 두 성부 머리 높이 사이의 쉼표가 고른 성부의 머리와 같은 가로 자리에 있으면(한 성부가 같은 때 음과 쉼표를 함께 가질 수 없음) 다른 성부의 쉼표
      // — 월광 모듬북 82·83마디: 위 성부 ♪𝄾♪ 묶음의 8분쉼표가 아래 성부 머리와 같은 자리 가운데에 있어 아랫성부로 가 아래 음이 1/8 늦게 쳐졌다
      const o = n.voice === 'R' ? 'L' : 'R';
      if (n.y > yR && n.y < yL && heads.some(h => h.voice === n.voice && Math.abs(h.x - n.x) < 1) && !heads.some(h => h.voice === o && Math.abs(h.x - n.x) < 1)) n.voice = o;
    }
    else if (n.centered) n.voice = heads.reduce((b, h) => Math.abs(h.x - n.x) < Math.abs(b.x - n.x) ? h : b).voice;
  }
}

// 애매한 토막 빔을 뺐더니(긴 음표로 읽음) 마디가 넘치면 그 음표를 짧게 되돌린다
function fixAmbigBeams(m, barLen) {
  if (!m.notes.some(n => n._ambigBeam)) return;
  fixCenteredRests(m);
  for (const v of ['R', 'L']) {
    const vn = m.notes.filter(n => n.voice === v && !n.grace && !n.chordOf);
    let tot = frSum(vn.map(n => n.dur));
    for (const n of vn.filter(n => n._ambigBeam && !n._ambigDone).sort((a, b) => a.x - b.x)) {
      if (!tot.gt(barLen)) break;
      const nd = n.dur.mul(F(1, 2)); tot = tot.sub(n.dur.sub(nd)); n.dur = nd; n._ambigDone = true;
    }
  }
  // 기둥 방향만 바뀐 한 성부(두 '성부' 음이 같은 자리에 없음)는 성부마다 따로 재면 넘치지 않는다 → 모두 이어 붙인 길이로 한 번 더
  // (같은 음을 되풀이하는 16분·16분·8분 묶음에서 둘째 음을 8분으로 읽어 마디가 5/4가 되던 것 — 7a23410d 82마디)
  const all = m.notes.filter(n => !n.grace && !n.chordOf && !n.wholeRest);
  const R = all.filter(n => n.voice === 'R'), L = all.filter(n => n.voice === 'L');
  if (m.pitched && R.length && L.length && !R.some(a => L.some(b => Math.abs(a.x - b.x) < 2))) {
    let tot = frSum(all.map(n => n.dur));
    for (const n of all.filter(n => n._ambigBeam && !n._ambigDone).sort((a, b) => a.x - b.x)) {
      if (!tot.gt(barLen)) break;
      const nd = n.dur.mul(F(1, 2)); tot = tot.sub(n.dur.sub(nd)); n.dur = nd; n._ambigDone = true;
    }
  }
}

// 301번: 같은 성부에서 가로로 겹쳐 그린 쉼표 둘(월광 소금 31마디 첫머리 8분쉼표·16분쉼표): 둘 다 세면 마디가 넘쳐 늘려 읽고 모든 음이 1/8 늦었다.
// 하나를 빼면 그 성부가 박자와 꼭 같을 때만 그 쉼표를 뺀다
function fixOverlapRests(m, barLen) {
  fixCenteredRests(m);
  for (const v of ['R', 'L']) {
    const vn = m.notes.filter(n => n.voice === v && !n.grace && !n.chordOf);
    if (vn.some(n => n.tuplet || n.wholeRest)) continue;
    const rs = vn.filter(n => n.rest && n._w); if (rs.length < 2) continue;
    const tot = frSum(vn.map(n => n.dur)); if (!tot.gt(barLen)) continue;
    const a = rs.find(a => tot.sub(a.dur).eq(barLen) && rs.some(b => b !== a && Math.abs(a.x - b.x) < (a._w + b._w) / 2 - 0.3 && Math.abs(a.y - b.y) < Math.max(a._w, b._w)));
    if (a) m.notes.splice(m.notes.indexOf(a), 1);
  }
}

// 301번: 한 성부의 맨 끝 음 하나만 기둥을 반대로 적은 것(소나기 장고 189마디 끝 ♩ — 윗자리 음인데 아래 기둥): 그 음을 빼면 이 성부가, 더하면 다른 성부가
// 박자와 꼭 같고 다른 성부의 음이 모두 그 앞에 있으면 다른 성부의 끝 음으로 본다(예전에는 아랫성부가 넘쳐 마디를 늘려 읽고 윗성부 끝이 비었음)
function fixLastFlip(m, barLen) {
  const main = m.notes.filter(n => !n.grace && !n.chordOf);
  if (main.some(n => n.tuplet || n.wholeRest)) return;
  for (const v of ['R', 'L']) {
    const V = main.filter(n => n.voice === v), O = main.filter(n => n.voice !== v);
    if (!V.length || !O.length) continue;
    const n = V.reduce((b, q) => q.x > b.x ? q : b);
    if (n.rest || !frSum(V.map(q => q.dur)).sub(n.dur).eq(barLen) || !frSum(O.map(q => q.dur)).add(n.dur).eq(barLen) || O.some(q => q.x > n.x - 2)) continue;
    n.voice = O[0].voice; for (const c of m.notes) if (c.chordOf === n) c.voice = n.voice;
    return;
  }
}

// 454번: 두 성부인데 기둥을 모두 한쪽으로 적은 마디(월광 대고·공 200마디: 대고 ♩♩♩♩와 공 𝅗𝅥. 𝄽의 기둥이 모두 아래) — 모두 한 성부로 이어 붙여 마디가 두 배가 되고 음이 늦었음.
// 같은 가로 자리에 길이가 다른 음(또는 음과 쉼표)이 겹쳐 있고, 왼쪽부터 먼저 끝난 성부에 차례로 나눠 주면 두 성부가 모두 박자와 꼭 같을 때만 나눈다(위 음이 윗성부)
function fixStackedVoices(m, barLen) {
  fixCenteredRests(m);
  const main = m.notes.filter(n => !n.grace && !n.chordOf).sort((a, b) => a.x - b.x);
  if (main.length < 2 || main.some(n => n.tuplet || n.slash) || new Set(main.map(n => n.voice)).size !== 1) return;
  if (!frSum(main.map(n => n.dur)).gt(barLen)) return;
  const cols = [];
  for (const n of main) { const c = cols[cols.length - 1]; if (c && n.x - c[0].x < 2) c.push(n); else cols.push([n]); }
  if (cols.some(c => c.length > 2) || !cols.some(c => c.length === 2 && !(c[0].rest && c[1].rest))) return;
  const end = { R: ZERO, L: ZERO }, ly = { R: null, L: null }, to = new Map();
  const put = (n, v) => { to.set(n, v); end[v] = end[v].add(n.dur); ly[v] = n.y; };
  for (const c of cols) {
    if (c.length === 2) { if (!end.R.eq(end.L)) return; const [u, d] = c[0].y <= c[1].y ? c : [c[1], c[0]]; put(u, 'R'); put(d, 'L'); }
    else put(c[0], end.R.lt(end.L) ? 'R' : end.L.lt(end.R) ? 'L' : ly.R != null && ly.L != null && Math.abs(c[0].y - ly.L) < Math.abs(c[0].y - ly.R) ? 'L' : 'R');
  }
  if (!end.R.eq(barLen) || !end.L.eq(barLen)) return;
  for (const [n, v] of to) { n.voice = v; for (const c of m.notes) if (c.chordOf === n) c.voice = v; }
}

// 성부별 음표 길이 합 (잇단음표 표시가 있으면 2/3로 줄인 값도 고려)
function voiceSums(m, len) {
  fixCenteredRests(m);
  const out = {};
  for (const v of ['R', 'L']) {
    const vn = m.notes.filter(n => n.voice === v && !n.grace && !n.chordOf);
    if (!vn.length || (vn.length === 1 && vn[0].wholeRest)) continue;
    // 온쉼표 하나 + 다른 음: 온음표를 더하면 박자를 넘을 때는 남은 길이로 센다(timing과 같은 규칙)
    const wr = vn.filter(n => n.wholeRest), oth = vn.filter(n => !n.wholeRest);
    const wd = n => { if (!len || !n.wholeRest || wr.length !== 1) return n.dur; const s = frSum(oth.map(o => o.dur)); return s.lt(len) && s.add(F(1)).gt(len) ? len.sub(s) : n.dur; };
    const plain = frSum(vn.map(wd));
    const scaled = frSum(vn.map(n => n.tuplet ? n.dur.mul(n.tuplet === true ? F(2, 3) : n.tuplet) : wd(n)));
    out[v] = [plain, scaled];
  }
  return out;
}

// 454번: 두 성부 마디에서 한 성부 길이가 박자와 안 맞을 때, 성부를 바로 나누면 꼭 맞는 경우만 고친다
//  ① 가로로 나란히 겹친 온음표 둘은 한 화음(기둥이 없어 높이로 두 성부로 갈렸던 것 — 프론티어 Piano 20마디)
//  ② 한 성부가 음만으로 꽉 찼는데 가운데 온쉼표가 더 있으면 다른 성부의 쉼표(프론티어 거문고 44마디 — 마디가 두 배가 됐음)
//  ③ 오선 밖 멀리 있는 쉼표가 음과 같은 자리이고 빼면 꼭 맞으면 옆 오선의 쉼표(아침을 두드리는 소리 132마디)
//  ④ 쉼표를 위·아래·둘 다로 나눠 두 성부가 모두 꼭 맞고 가로 순서와 시각 순서가 맞는 나누기가 하나뿐이면 그대로(남도아리랑 타악 156마디)
function fixVoicing(m, len) {
  fixCenteredRests(m);
  const d = n => n.tuplet ? n.dur.mul(n.tuplet === true ? F(2, 3) : n.tuplet) : n.dur;
  const main = () => m.notes.filter(n => !n.grace && !n.chordOf && !n.slash), of = v => main().filter(n => n.voice === v), sum = a => frSum(a.map(d));
  if (!main().some(n => !n.rest)) return;
  const bad = () => ['R', 'L'].some(v => { const vn = of(v).filter(n => !n.wholeRest); return vn.length && sum(vn).gt(len); });
  if (m.pitched && bad()) for (const [v, o] of [['L', 'R'], ['R', 'L']]) {   // ①
    const w = of(v).find(n => !n.rest && n._stem == null && !n.dur.lt(F(1))), h = w && of(o).find(n => !n.rest && n._stem == null && n.dur.eq(w.dur) && Math.abs(n.x - w.x) < 2);
    if (!h || !sum(of(v)).sub(w.dur).eq(len) || sum(of(o)).gt(len)) continue;
    w.voice = o; w.chordOf = h; for (const c of m.notes) if (c.chordOf === w) { c.voice = o; c.chordOf = h; }
    break;
  }
  for (const v of ['R', 'L']) {   // ②
    const vn = of(v), wr = vn.filter(n => n.wholeRest), o = v === 'R' ? 'L' : 'R';
    if (wr.length === 1 && vn.length > 1 && !of(o).length && sum(vn.filter(n => n !== wr[0])).eq(len)) wr[0].voice = o;
  }
  if (m.pitched) for (const v of ['R', 'L']) {   // ③
    const vn = of(v); if (!sum(vn).gt(len)) continue;
    const out = vn.filter(n => n.rest && !n.wholeRest && Math.abs(n.pos) >= 7 && vn.some(h => !h.rest && Math.abs(h.x - n.x) < 3));
    if (out.length === 1 && sum(vn).sub(d(out[0])).eq(len)) m.notes.splice(m.notes.indexOf(out[0]), 1);
  }
  // ⑦ 쉼표와 음이 겹쳐 찍힌 촘촘한 타악 파트보(방황 심벌 201~212마디 𝅘𝅥𝅯𝅘𝅥𝅯 바로 뒤 𝄽): 마디가 꼭 맞고 바로 앞 음과 한 빔인 음이면 음이 먼저, 쉼표가 뒤
  for (const v of ['R', 'L']) {
    const vn = of(v).sort((a, b) => a.x - b.x); if (!vn.some(n => n.rest) || !sum(vn).eq(len)) continue;
    for (let i = 1; i < vn.length - 1; i++) { const r = vn[i], n = vn[i + 1], p = vn[i - 1], q = vn[i + 2];
      if (r.rest && !n.rest && !p.rest && n.x - r.x < 1.5 && n.dur.eq(p.dur) && n.dur.lt(F(1, 4)) && !(q && !q.rest && q.dur.lt(F(1, 4)))) r.x = n.x + 0.3; }
  }
  // ⑤ 다른 오선의 빔이 겹쳐 그려져 8분음표 하나만 16분음표로 읽힌 것(달빛항해 총보 소금·대금 113마디): 그 성부에 하나뿐이고 8분음표면 꼭 맞을 때
  if (m.pitched) for (const v of ['R', 'L']) {
    const vn = of(v), s = vn.filter(n => !n.rest && n._stem != null && n.dur.eq(F(1, 16)) && !n.tuplet);
    if (s.length === 1 && vn.every(n => n === s[0] || (!n.tuplet && !n.dur.lt(F(1, 8)))) && !vn.some(n => n.dur.n % 2 && n.dur.d === 16 && n !== s[0]) && sum(vn).add(F(1, 16)).eq(len)) { s[0].dur = F(1, 8); for (const c of m.notes) if (c.chordOf === s[0]) c.dur = F(1, 8); }
  }
  // ⑥ 한 성부가 박자에 꼭 음 하나만큼 모자라고, 기둥만 반대로 단 그 길이 음이 그 빈자리에 있으면(다른 성부 음은 모두 이 성부 음과 같은 자리) 이 성부의 음 — 연변목가 해금 88마디 가운데 E♭ 트레몰로
  if (m.pitched) for (const [v, o] of [['L', 'R'], ['R', 'L']]) {
    const vn = of(v), on = of(o); if (!vn.length || !on.length || sum(vn).eq(len) || sum(on).eq(len)) continue;
    const c = vn.filter(n => !n.rest && sum(on).add(d(n)).eq(len) && !on.some(q => Math.abs(q.x - n.x) < 2));
    if (c.length === 1 && vn.length > 1 && vn.every(n => n === c[0] || on.some(q => Math.abs(q.x - n.x) < 1.5))) { c[0].voice = o; for (const q of m.notes) if (q.chordOf === c[0]) q.voice = o; break; }
  }
  const ex = v => { const vn = of(v); return !vn.length || sum(vn).eq(len) || (vn.length === 1 && vn[0].wholeRest); };
  if (ex('R') && ex('L')) return;   // ④
  if (!bad()) { const t = main(), n0 = t.length; shareRests(t, len); if (t.length > n0) return; }   // 쉼표를 같이 쓰면 풀리는 마디는 예전 길로
  const all = main(), rs = all.filter(n => n.rest), hs = all.filter(n => !n.rest);
  if (!rs.length || rs.length > 7 || rs.some(n => n.wholeRest) || !['R', 'L'].every(v => hs.some(n => n.voice === v))) return;
  const near = (n, v) => hs.some(h => h.voice === v && Math.abs(h.x - n.x) < 1);
  const opts = rs.map(n => { const tw = rs.find(o => o !== n && Math.abs(o.x - n.x) < 1); return (tw ? [n.y < tw.y ? 'R' : 'L'] : ['R', 'L', 'RL']).filter(o => ![...o].some(v => near(n, v))); });
  if (opts.some(o => !o.length)) return;
  const seq = arr => { let t = ZERO; return [...arr].sort((a, b) => a.x - b.x).map(n => { const r = [n, t]; t = t.add(d(n)); return r; }); };
  // (base: 음만 더한 길이)
  const base = { R: sum(hs.filter(n => n.voice === 'R')), L: sum(hs.filter(n => n.voice === 'L')) };
  let best = null, tie = false;
  const go = (i, pick, r, l, cost) => {
    if (r.gt(len) || l.gt(len) || (best && cost > best.cost)) return;
    if (i === rs.length) {
      if (!r.eq(len) || !l.eq(len)) return;
      const A = seq(all.filter(n => n.rest ? pick[rs.indexOf(n)].includes('R') : n.voice === 'R')), B = seq(all.filter(n => n.rest ? pick[rs.indexOf(n)].includes('L') : n.voice === 'L'));
      if (A.some(([a, at]) => B.some(([b, bt]) => a !== b ? (b.x < a.x - 2 && bt.gt(at)) || (b.x > a.x + 2 && bt.lt(at)) || (Math.abs(b.x - a.x) < (a.rest !== b.rest ? 1.2 : 2) && !bt.eq(at)) : !bt.eq(at)))) return;
      const key = [...A, ...B].filter(([n]) => !n.rest).map(([n, t]) => t.v.toFixed(4)).join();
      if (best && cost === best.cost) { if (key !== best.key) tie = true; return; }
      best = { cost, pick: pick.slice(), key }; tie = false; return;
    }
    for (const o of opts[i]) go(i + 1, [...pick, o], o.includes('R') ? r.add(d(rs[i])) : r, o.includes('L') ? l.add(d(rs[i])) : l, cost + (o === rs[i].voice ? 0 : 1));
  };
  go(0, [], base.R, base.L, 0);
  if (!best || tie) return;
  rs.forEach((n, i) => { const o = best.pick[i]; n.voice = o[0]; if (o.length > 1) m.notes.push({ ...n, voice: 'L', _shared: true }); });
}

// 454번: ⊗ 머리(징·심벌 — 동그라미라 2분음표로 셈)를 4분음표로 적은 마디(연변목가 심벌 206마디, 얼씨구야 9마디): 2분음표로 세면 박자를 넘고 4분음표로 세면 꼭 맞을 때만
function fixCirc(m, barLen) {
  for (const v of ['R', 'L']) {
    const vn = m.notes.filter(n => n.voice === v && !n.grace && !n.chordOf), c = vn.filter(n => n.circ && n._stem != null && n.dur.eq(F(1, 2)));
    if (c.length && !vn.some(n => n.tuplet) && frSum(vn.map(n => n.dur)).sub(F(1, 4).mul(F(c.length))).eq(barLen)) for (const n of c) n.dur = F(1, 4);
  }
}

// 위·아래 기둥 음이 같은 가로 자리에 하나도 없으면(한 성부) 모두 이어 붙인 길이, 아니면 null
function flatSum(m) {
  const mn = m.notes.filter(n => !n.grace && !n.chordOf && !n.wholeRest).sort((a, b) => a.x - b.x);
  for (let i = 1; i < mn.length; i++) if (mn[i].x - mn[i - 1].x < 2) return null;
  return mn.length ? frSum(mn.map(n => n.tuplet ? n.dur.mul(n.tuplet === true ? F(2, 3) : n.tuplet) : n.dur)) : null;
}
const agrees = (m, L) => { if (Object.values(voiceSums(m)).some(([p, q]) => p.eq(L) || q.eq(L))) return true; const f = m.pitched && flatSum(m); return !!f && f.eq(L); };

export function resolveBars(measures, systemNumbers = []) {
  const out = [];
  let ts = [4, 4], tsLen = F(4, 4), num = 1, inferredTs = false, tsExplicit = false;
  const printedAt = new Map(systemNumbers);
  // 마디선을 숨긴 칸(MuseScore 등): 음표 뒤에 마디 가운데 온쉼표가 따로 이어지면 쉼표마다 한 마디.
  // 다음 단의 인쇄된 마디 번호가 모자란 만큼과 꼭 맞을 때만 나눈다 (♩+온쉼표 같은 5/4 마디를 잘못 나누지 않게)
  const trailingRests = m => {
    if (m.kind !== 'normal' || m._first == null) return 0;
    const wr = m.notes.filter(n => n.wholeRest && n.centered && !n.grace).sort((a, b) => a.x - b.x).filter((n, i, a) => i === 0 || n.x - a[i - 1].x > 3);
    if (!wr.length || wr.some(n => Math.abs(n.y - wr[0].y) > 1)) return 0;
    const others = m.notes.filter(n => !n.grace && !(n.wholeRest && wr.some(w => Math.abs(w.x - n.x) < 3)));
    if (others.length ? others.some(o => o.x > wr[0].x - 8) : wr.length < 2) return 0;
    if (wr.length >= 2) { const sp = (wr[wr.length - 1].x - wr[0].x) / (wr.length - 1); if (wr.some((w, i) => i && Math.abs(w.x - wr[i - 1].x - sp) > sp * 0.25)) return 0; }
    return others.length ? wr.length : wr.length - 1;
  };
  let sysStart = 0;
  const splitHiddenBars = (diff, allowLess = false) => {
    const cand = [];
    // 온쉼표가 없으면(붙임줄로 이은 긴 음 등) 늘려 읽은 마디 길이가 박자의 정수배인 마디
    const overK = j => { const m = measures[j], e = out[m._first]; if (m.kind !== 'normal' || !e || !m._tsLen || !e.warnings.some(w => /보다 김/.test(w))) return 0; const r = e.barLen.v / m._tsLen.v; return Math.abs(r - Math.round(r)) < 1e-9 && r >= 2 ? Math.round(r) - 1 : 0; };
    for (let j = sysStart; j < measures.length && measures[j] !== curM; j++) { const k = trailingRests(measures[j]) || overK(j); if (k) cand.push([j, k]); }
    const tot = cand.reduce((a, c) => a + c[1], 0);
    if (!cand.length || (tot !== diff && !(allowLess && tot < diff))) return false;
    for (const [j, k] of cand.reverse()) {
      const at = measures[j]._first, e = out[at];
      e.barLen = measures[j]._tsLen || e.barLen;
      e.warnings = e.warnings.filter(w => !/보다 김/.test(w));
      const tc = e.toCoda && !e.toCodaPre, tail = { repeatEnd: e.repeatEnd, ds: e.ds, dc: e.dc, fine: e.fine, toCoda: tc };   // 마디 앞의 코다 기호는 첫 마디에 그대로
      Object.assign(e, { repeatEnd: false, ds: false, dc: false, fine: false, toCoda: e.toCoda && !tc });
      const add = Array.from({ length: k }, (_, q) => ({ ...e, ...(q === k - 1 ? tail : {}), number: e.number + 1 + q, events: [], note: '쉼', kind: 'rest', labels: [], segno: false, codaStart: false, toCodaPre: false,
        repeatStart: false, sectionStart: false, fermata: false, warnings: q === 0 ? ['마디선이 숨겨져 있어 온쉼표마다 마디를 나눠 읽음'] : [], tempoMarks: [], timesigChange: false }));
      // 늘려 읽은 마디의 뒤쪽 음은 나눈 마디로 옮긴다
      const L = e.barLen;
      for (const ev of e.events.slice()) { const t = typeof ev.t === 'object' ? ev.t : F(0); const q = Math.min(k, Math.floor(t.v / L.v + 1e-9)); if (q > 0) { e.events.splice(e.events.indexOf(ev), 1); add[q - 1].events.push({ ...ev, t: t.sub(L.mul(F(q))) }); add[q - 1].note = ''; add[q - 1].kind = 'normal'; } }
      out.splice(at + 1, 0, ...add);
      for (let q = at + 1 + k; q < out.length; q++) out[q].number += k;
      for (let q = j + 1; q < measures.length; q++) if (measures[q]._first != null) measures[q]._first += k;
    }
    return tot;
  };
  let curM = null;
  measures.forEach((m, mi) => {
    if (m.blankLead) { m._first = out.length; m._count = 0; return; }   // 표지의 빈 오선: 마디로 세지 않는다
    curM = m;
    if (m.timesig) { ts = m.timesig; tsLen = F(ts[0], ts[1]); inferredTs = false; tsExplicit = true; }
    // 악보에 인쇄된 단 첫 마디 번호에 맞춘다 (숨긴 마디선이 있으면 번호가 건너뜀)
    const printed = printedAt.get(mi);
    if (printed && printed < num && num - printed < 200 && out.length) {
      // 인쇄된 번호보다 많이 셌다: 바로 앞쪽의 여러 마디 쉼표 숫자를 잘못 읽은 경우가 많다 → 그 쉼표를 줄인다
      const diff = num - printed;
      let j = mi - 1;
      while (j >= 0 && measures[j].kind !== 'multirest' && mi - j < 12) j--;
      const mr = j >= 0 ? measures[j] : null;
      if (mr && mr.kind === 'multirest' && mr._count > diff) {
        const at = mr._first + mr._count - diff;
        out.splice(at, diff);
        mr._count -= diff; mr.multirest -= diff;
        for (let k = j + 1; k < mi; k++) if (measures[k]._first != null) measures[k]._first -= diff;
        for (let k = at; k < out.length; k++) out[k].number -= diff;
        if (out[at - 1]) out[at - 1].warnings.push(`여러 마디 쉼표 숫자를 인쇄된 마디 번호(${printed})에 맞춰 ${mr._count}마디로 고침`);
        num = printed;
      }
    }
    if (printed && printed > num && printed - num < 200 && out.length) {
      // 숫자가 가려진 여러 마디 쉼표가 바로 앞에 있으면 그 쉼표를 늘린다
      let j = mi - 1;
      while (j >= 0 && measures[j].kind !== 'multirest' && mi - j < 12) j--;
      const mr = j >= 0 ? measures[j] : null;
      if (mr && mr.kind === 'multirest' && mr.mrUncertain) {
        const diff = printed - num, at = mr._first + mr._count, tpl = out[at - 1];
        const add = Array.from({ length: diff }, (_, k) => ({ ...tpl, number: tpl.number + 1 + k, repeatStart: false, repeatEnd: false, sectionStart: false, warnings: [], tempoMarks: [], timesigChange: false }));
        out.splice(at, 0, ...add);
        mr._count += diff; mr.multirest += diff;
        for (let k = j + 1; k < mi; k++) if (measures[k]._first != null) measures[k]._first += diff;
        for (let k = at + diff; k < out.length; k++) out[k].number += diff;
        out[at + diff - 1].warnings.push(`가려진 여러 마디 쉼표 숫자를 인쇄된 마디 번호(${printed})에 맞춰 ${mr._count}마디로 읽음`);
        num = printed;
      }
    }
    if (printed && printed > num && printed - num < 40 && out.length && !m.gapBefore && splitHiddenBars(printed - num)) num = printed;
    if (printed && printed > num && printed - num < 40 && out.length && m.gapBefore) {
      // 308번: 앞 단(들)에서 이 줄 오선을 숨겼다(파트보 큰보표 아래 오선 — 홀로아리랑 25현가야금 42~49마디): 빠진 수만큼 쉬는 마디. 전에는 앞 마디 하나로 합쳐 뒤가 밀렸음
      const tpl = out[out.length - 1], diff = printed - num;
      for (let k = 0; k < diff; k++) out.push({ ...tpl, number: num + k, kind: 'rest', note: '', repeatStart: false, repeatEnd: false, sectionStart: false, warnings: [], tempoMarks: [], timesigChange: false, events: [] });
      num = printed;
    } else if (printed && printed > num && printed - num < 40 && out.length && !out[out.length - 1].events.length && out[out.length - 1].kind === 'rest') {
      // 비어 있는 마디 뒤에서 번호가 건너뛰면(파트보의 숨긴 마디선·모양이 다른 여러 마디 쉼표): 한 마디로 합치지 않고 빠진 수만큼 쉬는 마디로
      // (합치면 연주 길이가 그만큼 짧아져 다른 줄과 어긋남)
      const done = splitHiddenBars(printed - num, true); if (done) num += done;   // 늘려 읽은 마디를 먼저 나눌 수 있는 만큼 나누고
      const tpl = out[out.length - 1], diff = printed - num;
      for (let k = 0; k < diff; k++) out.push({ ...tpl, number: num + k, repeatStart: false, repeatEnd: false, sectionStart: false, warnings: [], tempoMarks: [], timesigChange: false, events: [] });
      out[out.length - 1].warnings.push(`인쇄된 마디 번호(${printed})에 맞춰 쉬는 마디 ${diff}개를 채움`);
      num = printed;
    } else if (printed && printed > num && printed - num < 40 && out.length) {
      out[out.length - 1].warnings.push(`마디선이 보이지 않아 ${out[out.length - 1].number}~${printed - 1}마디를 한 마디로 읽음`);
      num = printed;
    } else if (printed && printed > num && !out.length && printed < 2000) {
      num = printed;   // 총보에서 처음 몇 단 동안 숨겨진 악기: 처음 보이는 단의 인쇄 번호부터
    } else if (printed && printed > num && out.length) {
      // 총보에서 쉬는 동안 이 악기 오선을 숨긴 경우: 인쇄된 번호가 크게 뛴다. 뒤 단 번호도 계속 커지면 믿고 맞춘다
      const later = [...printedAt.entries()].filter(([k]) => k > mi).sort((a, b) => a[0] - b[0])[0];
      if (!later || later[1] > printed) num = printed;
    }
    if (printedAt.has(mi)) sysStart = mi;
    let barLen = tsLen;
    let thisTs = ts, tsNote = '';
    // 박자표를 못 읽었거나 다른 경우: 두 성부 길이가 같으면 그 길이를 박자로 본다
    if (m.kind === 'normal' && m.notes.length) {
      fixAmbigBeams(m, tsLen);
      fixOverlapRests(m, tsLen);
      fixLastFlip(m, tsLen);
      fixCirc(m, tsLen);
      fixStackedVoices(m, tsLen);
      fixVoicing(m, tsLen);
      const vs = voiceSums(m, tsLen);
      const vals = Object.values(vs);
      // 기둥 방향만 바뀐 한 성부(두 성부 음이 같은 때 없음): 모두 이어 붙인 길이가 박자와 같으면 맞는 마디 (timing의 mergeFlippedStems와 같은 판단)
      const oneVoice = (() => {
        if (vals.length !== 2) return false;
        const mn = m.notes.filter(n => !n.grace && !n.chordOf).sort((a, b) => a.x - b.x);
        for (let i = 1; i < mn.length; i++) if (mn[i].voice !== mn[i - 1].voice && mn[i].x - mn[i - 1].x < 2.0) return false;
        const sc = frSum(mn.map(n => n.tuplet ? n.dur.mul(n.tuplet === true ? F(2, 3) : n.tuplet) : n.dur)), pl = frSum(mn.map(n => n.dur));
        return sc.eq(tsLen) || pl.eq(tsLen);
      })();
      const matches = oneVoice || vals.some(([p, q]) => p.eq(tsLen) || q.eq(tsLen));
      if (!matches && vals.length) {
        let L = null, strong = false;
        // 454번: 기둥 방향만 바뀐 한 성부(위·아래 음이 한 번도 같은 자리에 없음)는 모두 이어 붙인 길이로 — 박자표 없이 12/8로 바뀐 마디를 두 성부로 갈라 9/8로 읽고
        // 음이 마디 첫머리로 당겨졌음(월광 소금 16마디 𝄽 ♪ ♩.⌒♩ 𝄾 𝄽.). 다음 마디도 같은 길이일 때만
        if (vals.length === 2 && m.pitched) {
          const f = flatSum(m), nx = f && f.gt(tsLen) && !m.timesig && measures.slice(mi + 1).find(x => x.kind === 'normal' && x.notes.length);
          if (nx && !nx.timesig && agrees(nx, f)) { L = f; strong = true; }
        }
        if (!L && vals.length === 2) {
          for (const x of vals[0]) for (const y of vals[1]) if (!L && x.eq(y)) { L = x; strong = true; }
          // 두 성부가 가로로 겹치지 않고 앞뒤로 이어지면(기둥 방향만 바뀐 한 성부) 두 성부 길이가 같아도 박자의 근거가 아니다
          if (strong && m.pitched) {
            const xs = v => [...new Set(m.notes.filter(n => n.voice === v && !n.grace).map(n => Math.round(n.x)))];
            const r = xs('R'), l = xs('L');
            if (r.length && l.length && r.length + l.length >= 3 && (Math.max(...r) < Math.min(...l) - 4 || Math.max(...l) < Math.min(...r) - 4)) { L = null; strong = false; }   // 음 둘(비켜 찍은 화음 머리)은 빼고
          }
        }
        // 한 기둥 화음의 한 성부(예전에는 아래 기둥 화음의 아랫머리를 다른 성부로 갈라 '두 성부 길이가 같음'으로 박자를 알아봄):
        // 화음이 있는 한 성부 마디도 같은 근거로 본다 (월광 대아쟁 15마디부터 12/8)
        if (!L && vals.length === 1 && m.pitched && vals[0][0].eq(vals[0][1]) && vals[0][0].lt(tsLen) && vals[0][0].v >= tsLen.v / 2 && m.notes.some(n => n.chordOf && !n.grace)) { L = vals[0][0]; strong = true; }   // 줄어드는 쪽만(다음 마디도 같아야 바꿈)
        if (!L) { const mx = vals.flat().reduce((a, b) => (b.gt(a) ? b : a)); if (mx.gt(tsLen)) L = mx; }
        if (L && L.lt(tsLen)) {
          // 짧은 쪽은 다음 마디도 같을 때만 새 박자로 본다 (쉼표를 못 읽었을 수 있음)
          const nxt = measures.slice(mi + 1).find(x => x.kind === 'normal' && x.notes.length);
          const ok = strong && !m.timesig && nxt && !nxt.timesig && Object.values(voiceSums(nxt)).some(([p, q]) => p.eq(L) || q.eq(L));
          if (!ok) L = null;
        }
        if (L) {
          barLen = L;
          // 새 박자로 볼지: 더 길거나, 다음 마디도 같은 길이일 때만
          const nxt = measures.slice(mi + 1).find(x => x.kind === 'normal' && x.notes.length);
          // 333번: 바로 다음 마디가 이 마디를 되풀이하는 같은 마디 되풀이(%)면 같은 길이 — 월광 가야금 파트보 9|10마디(12/8, 박자표 없이 ‖: 화음 마디 + %)
          const nextAgrees = (measures[mi + 1] && measures[mi + 1].kind === 'repeat1' && !measures[mi + 1].timesig) || (nxt && !nxt.timesig && agrees(nxt, L));
          // 악보에 박자표가 적혀 있으면 두 성부가 모두 같고 다음 마디도 같을 때만 바꾼다
          // 박자표가 적힌 악보에서 짧아지는 쪽은 바꾸지 않는다: 짧아진 박자라면 박자표가 적혀 있었을 것이고, 대개 쉼표를 못 읽은 것
          // 454번: 마디선이 안 보여 여러 마디가 붙은 마디의 길이는 박자가 아님(월광 12~15마디 — 다음 마디부터 대아쟁 18/8, 장구 22/8로 이어졌음)
          const joined = printedAt.get(mi + 1) > num + 1 && L.gt(F(15, 8));
          const adopt = joined ? false : tsExplicit ? (strong && nextAgrees && L.gt(tsLen)) : ((strong && (L.gt(tsLen) || nextAgrees)) || (L.gt(tsLen) && nextAgrees));
          if (!m.timesig && adopt) { tsLen = L; ts = lenToSig(L); inferredTs = true; thisTs = ts; tsNote = 'infer'; }
          else if (strong) { thisTs = lenToSig(L); }
          else if (!strong) { m.warnings.push('음표 길이가 박자보다 김 → 마디를 늘려 읽음'); }
        }
      }
    }
    const marks = m.tempoMarks;
    m._tsLen = tsLen;
    m._first = out.length; m._count = m.kind === 'multirest' ? m.multirest : 1; m.timesigLen = barLen.v;
    const flags = (k, cnt) => ({ segno: !!m.segno && k === 0, codaStart: !!m.codaStart && k === 0, volta: m.volta || null,
      ds: !!m.ds && k === cnt - 1, dc: !!m.dc && k === cnt - 1, fine: !!m.fine && k === cnt - 1, toCoda: !!m.toCoda && k === (m.toCodaPre ? 0 : cnt - 1), toCodaPre: !!m.toCodaPre && k === 0, toCodaSym: !!m.toCodaSym,
      labels: k === 0 ? (m.labels || []).slice() : [] });
    if (m.kind === 'multirest') {
      for (let k = 0; k < m.multirest; k++) {
        out.push({ ...flags(k, m.multirest), number: num++, timesig: ts, barLen: tsLen, events: [], note: '쉼', kind: 'rest', src: mi,
          repeatStart: m.repeatStart && k === 0, repeatEnd: m.repeatEnd && k === m.multirest - 1,
          sectionStart: m.sectionStart && k === 0, fermata: false, warnings: [], tempoMarks: k === 0 ? marks : [], timesigChange: !!m.timesig && k === 0, tsInferred: inferredTs });
      }
      return;
    }
    const prevBar = out[out.length - 1];
    const e = { ...flags(0, 1), number: num++, timesig: thisTs, barLen, src: mi, repeatStart: m.repeatStart, repeatEnd: m.repeatEnd,
      sectionStart: m.sectionStart, fermata: m.fermata, note: '', kind: m.kind, warnings: m.warnings, tempoMarks: marks,
      timesigChange: !!m.timesig || (tsNote === 'infer' && (!prevBar || prevBar.barLen.v !== barLen.v)), tsInferred: inferredTs };
    const copy = arr => arr.map(x => ({ ...x }));
    if (m.kind === 'repeat1' && !out.length) { e.events = []; e.note = '% (앞 마디 없음)'; }
    else if (m.kind === 'repeat1') {
      const prev = out[out.length - 1];
      e.events = copy(prev.events); e.barLen = prev.barLen; e.timesig = prev.timesig; e.timesigChange = false;
      e.note = prev.note === '롤 연장' ? '롤 연장' : '% 앞 마디 반복';
      if (prev.note === '롤 연장') e.kind = 'rollext';
    } else if ((m.kind === 'repeat2a' || m.kind === 'repeat2b') && out.length < 2) { e.events = []; e.note = '두 마디 반복 (앞 마디 없음)'; }
    else if (m.kind === 'repeat2a' || m.kind === 'repeat2b') {
      const src = out[out.length - 2];
      e.events = copy(src.events); e.barLen = src.barLen; e.timesig = src.timesig; e.timesigChange = false;
      e.note = m.kind === 'repeat2a' ? '두 마디 반복 ①' : '두 마디 반복 ②';
    } else {
      const slashes = m.notes.filter(n => n.slash).sort((a, b) => a.x - b.x);
      const unitS = slashes.length ? slashes[0].dur : F(1, 4);
      e.events = timing(m, barLen);
      if (e.events.tieIn) e.tieIn = e.events.tieIn;
      // 박 되풀이 빗금: 빗금 바로 앞 한 박(모든 성부)의 음을 빗금 자리로 베낌
      for (const n of slashes) {
        if (n.onset == null) continue;
        const s0 = n.onset.sub(unitS);
        for (const ev of e.events.filter(ev => !ev.t.lt(s0) && ev.t.lt(n.onset))) {
          const c = { ...ev, t: ev.t.add(unitS), x: n.x, _slashCopy: true }; delete c.tie; delete c.sus; delete c.pcs; delete c.slurS; delete c.slurE;
          e.events.push(c);
        }
      }
      if (slashes.length) { for (const ev of e.events) delete ev._slashCopy; e.events.sort((a, b) => a.t.v - b.t.v); e.slashRep = true; }   // slashRep: 세로 맞추기가 베낀 음을 한 화음으로 뭉치지 않게(302번)
      // 적힌 쉼표(성부·시각·길이): 앱이 '숨은 쉼표'(음도 적힌 쉼표도 없는 빈 자리)를 보여 줄 때 씀(198번). 소리·마디 읽기에는 안 씀
      { const rs = m.notes.filter(n => n.rest && !n.slash && !n.grace && n.onset != null && n.dur).map(n => ({ voice: n.voice, t: n.onset, dur: n.tuplet ? n.dur.mul(n.tuplet) : n.dur }));
        if (rs.length) e.rests = rs; }
      // 그래도 넘치면 마디를 늘린다
      const end = e.events.reduce((a, ev) => frMax(a, ev.t.add(ev.dur)), ZERO);
      if (end.gt(e.barLen)) e.barLen = end;
      if (!m.notes.length) { e.note = m.rollExt ? '롤 연장' : '쉼'; e.kind = m.rollExt ? 'rollext' : 'rest'; }
      // 늘임표가 붙은 음의 시각: 늘임표 바로 아래(가로 12pt 안) 음. 마디 끝까지 울리는 음이거나 음이 없으면(쉼표·마디선 위) 적지 않음 → 마디 끝에서 늘임
      // (미락흘 129마디: 첫 음에 늘임표가 있는데 마지막 음을 늘이던 것)
      if (m.fermata && m.fermataX && e.events.length) {
        const ts = []; let atEnd = false;
        for (const fx of m.fermataX) {
          const near = e.events.filter(ev => ev.x != null && !ev.tie && Math.abs(ev.x - fx) < 12).sort((a, b) => Math.abs(a.x - fx) - Math.abs(b.x - fx))[0];
          if (!near) { atEnd = true; continue; }
          if (!near.t.add(near.dur).lt(e.barLen)) { atEnd = true; continue; }   // 마디 끝까지 울리는 음이면 예전처럼 마디 끝에서
          if (!ts.some(t => t.eq(near.t))) ts.push(near.t);
        }
        if (ts.length) e.fermataT = ts.sort((a, b) => a.v - b.v);
        // 음마다 늘임표(판놀음II 105·106마디 ♩𝄐 ♩𝄐): 가운데 음 늘임표와 함께 마디 끝 늘임표도
        if (ts.length && atEnd) e.fermataEnd = true;
      }
    }
    out.push(e);
  });
  // 롤 길이
  out.forEach((b, i) => {
    for (const ev of b.events) if (ev.roll && !ev.rollDur) {
      let total = b.barLen.sub(ev.t), j = i + 1;
      while (j < out.length && out[j].note === '롤 연장') { total = total.add(out[j].barLen); j++; }
      ev.rollDur = total;
    }
  });
  return out;
}

// 441번: 도돌이의 한 차례에만 연주하라는 글자 — '2nd time only'·'2nd. time only'·'1st time only'·'2nd Time'(달빛항해 예전 판은 only 없이)·'양금 2nd Time'·'2번째에만' → 차례 번호, 아니면 0.
//  '1st time----mf /2nd time cresc--f'(셈여림)·'반복후 2ND TIME 때 약간 RIT'처럼 다른 말이 섞인 글자는 0
const TIME_ONLY = /^\(?\s*(?:[가-힣]{1,6}\s+)?(?:play\s+)?(?:([1-9])\s*(?:st|nd|rd|th)|(first|second|third))\s*\.?\s*time(?:\s+only)?\s*\.?[\s\-_–]*(?:solo)?\s*\)?$|^\(?\s*([1-9]|첫|두|세)\s*번째\s*(?:에만|만)\s*(?:연주)?\s*\)?$/i;
export function timeWord(t) {
  const m = TIME_ONLY.exec((t || '').trim()); if (!m) return 0;
  return +(m[1] || m[3]) || { first: 1, second: 2, third: 3, '첫': 1, '두': 2, '세': 3 }[(m[2] || m[3]).toLowerCase()] || 0;
}

// 442번: 도돌이 차례마다 다르게 하라는 글자 — '1st time----mf /2nd time cresc--f'(월광 86마디)·'*반복후 2ND TIME 때 약간 RIT.....*'(연변목가 118마디)
//  → [{ n: 차례, from: 처음 셈여림|null, dir: 1 점점 크게·-1 점점 작게·0, to: 끝 셈여림|null, tempo: 'rit'|'accel'|null }]. 어떻게 하라는지 적지 않은 글자('반복시는 f,p 를 조절할것')는 []
export function timeDirs(t) {
  const s = t || '', out = [], at = []; if (timeWord(s)) return out;
  const re = /([1-9])\s*(?:st|nd|rd|th)\s*\.?\s*time|(first|second|third)\s+time|([1-9]|첫|두|세)\s*번째/ig; let m;
  while ((m = re.exec(s))) at.push([+(m[1] || m[3]) || { first: 1, second: 2, third: 3, '첫': 1, '두': 2, '세': 3 }[(m[2] || m[3]).toLowerCase()], re.lastIndex, m.index]);
  at.forEach(([n, a], i) => {
    const seg = s.slice(a, i + 1 < at.length ? at[i + 1][2] : s.length), d = { n, from: null, dir: 0, to: null, tempo: null }, tk = /(cresc|decresc|dim)[a-z]*|(rit|rall|accel)[a-z]*|([a-z]+)|점점\s*(세게|크게|여리게|작게|느리게|빠르게)/ig; let q;
    while ((q = tk.exec(seg))) {
      const w = (q[4] || '').trim();
      if (q[1] || /세게|크게|여리게|작게/.test(w)) d.dir = /^cresc/i.test(q[1] || '') || /세게|크게/.test(w) ? 1 : -1;
      else if (q[2] || w) d.tempo = /accel/i.test(q[2] || '') || w === '빠르게' ? 'accel' : 'rit';
      else { const L = DYN_LEVEL[q[3].toLowerCase()]; if (L != null) { if (d.dir) d.to = L; else d.from = L; } }
    }
    if (d.from != null || d.dir || d.tempo) out.push(d);
  });
  return out;
}

// 악상기호 위치를 마디 번호 축(0부터, 소수 = 마디 안 위치)으로 바꾼다
export function resolveMarks(measures, marks) {
  const P = q => {
    const m = measures[q.mi];
    if (q.note && q.note.onset && m.timesigLen) return m._first + q.note.onset.v / m.timesigLen;
    return m._first + q.frac * (m._count || 1);
  };
  const dyn = [], tempo = [], words = [];
  for (const k of marks) {
    if (k.type === 'dyn') dyn.push({ kind: 'mark', p0: P(k), level: k.level, label: k.label });
    else if (k.type === 'dramp') dyn.push({ kind: 'ramp', p0: P(k.a), p1: P(k.b), dir: k.dir, dashed: k.dashed, ...(k.hp ? { hp: true, p1d: P(k.b) } : {}) });   // p1d: 그린 꺾쇠의 실제 끝 (소리용 p1은 짧으면 2마디로 늘림)
    else if (k.type === 'words') words.push({ p0: P(k.a), text: k.text, above: k.above, ...(k.ln ? { ln: [P(k.ln.a), P(k.ln.b)] } : {}) });   // ln: 'N time only' 글자에 딸린 선의 처음·끝(441번)
    else if (k.type === 'tramp') tempo.push({ kind: k.kind, p0: P(k.a), p1: P(k.b), dashed: k.dashed, gradual: k.gradual });
    else if (k.type === 'atempo') tempo.push({ kind: 'atempo', p0: P(k.a), p1: P(k.a) });
  }
  const byP = (a, b) => a.p0 - b.p0;
  dyn.sort(byP); tempo.sort(byP);
  for (const list of [dyn, tempo]) {
    list.forEach((it, i) => {
      if (it.kind === 'mark' || it.kind === 'atempo') return;
      const next = list.slice(i + 1).find(x => x.p0 > it.p0 + 0.01);
      // 끝 점선이 없으면 2마디 동안 바뀐다고 본다. 'poco a poco'(조금씩)는 다음 빠르기 표시까지 길게(최대 16마디)
      if (!it.dashed || it.p1 - it.p0 < 0.2) it.p1 = Math.min(it.p0 + (it.gradual ? 16 : 2), next ? next.p0 : Infinity);
      if (list === dyn) { const t = list.find(x => x.kind === 'mark' && x.p0 > it.p0 + 0.01 && x.p0 <= it.p1 + 1); it.target = t ? t.level : null; }
    });
  }
  words.sort(byP);
  return { dyn, tempo, words };
}

// 연주 순서: 도돌이표, 1·2번 괄호, D.S./D.C., 코다, Fine
// D.S.·D.C.로 돌아간 뒤에는 도돌이표를 반복하지 않고 마지막 괄호를 연주한다(일반 관례)
// 코다: D.S.·D.C. 뒤, 또는 도돌이만 있는 악보(뒤에 D.S.·D.C.가 없음)에서는 도돌이 안의 코다 기호를 마지막 번에 만났을 때 코다로(457번)
export function playbackOrder(bars, { from = 1, to = Infinity, repeats = true } = {}) {
  const N = bars.length;
  const vmax = new Array(N).fill(0);
  for (let i = 0; i < N;) {
    if (!bars[i].volta) { i++; continue; }
    let j = i, mx = 0;
    while (j < N && bars[j].volta) { mx = Math.max(mx, ...bars[j].volta); j++; }
    for (let k = i; k < j; k++) vmax[k] = mx;
    i = j;
  }
  const order = [];
  if (!repeats) {
    for (let i = 0; i < N; i++) if (!bars[i].volta || bars[i].volta.includes(vmax[i])) order.push(i);
  } else {
    const segno = bars.findIndex(b => b.segno);
    const codaAfter = i => bars.findIndex((b, k) => k > i && b.codaStart);
    // 도돌이 안의 코다 기호: 몇 번째에 건너뛰는지(0 = 건너뛰지 않음). 1·2번 괄호가 있으면 괄호가 두 번째 길이라 쓰지 않음
    const hopPass = i => {
      if (bars.some((b, k) => k >= i && (b.ds || b.dc))) return 0;
      const e = bars.findIndex((b, k) => k >= i && b.repeatEnd);
      if (e < 0 || codaAfter(i) <= e || bars.slice(i, e + 2).some(b => b.volta)) return 0;
      return Math.max(2, bars[e].repeatTimes || 2);
    };
    // explicit: 지난 도돌이 끝 뒤에 점이 있는 도돌이 시작(repeatStart)을 만났는지. 만났으면 그 뒤의 겹세로줄(박자 바뀜 등)을 시작으로 보지 않는다
    let i = 0, back = 0, pass = 1, after = false, landed = true, guard = 0, explicit = false;
    const used = new Set();
    while (i < N && guard++ < 50000) {
      const b = bars[i];
      const justLanded = landed; landed = false;
      if ((b.repeatStart || (b.sectionStart && !b.volta && !explicit)) && !justLanded) { back = i; pass = 1; }
      if (b.repeatStart) explicit = true;
      const ep = after ? (vmax[i] || pass) : pass;
      if (b.volta && !b.volta.includes(ep)) { i++; continue; }
      if (!b.volta && !justLanded && pass > 1 && order.length && bars[order[order.length - 1]].volta) { pass = 1; back = i; explicit = false; }
      const hop = b.toCoda && (after || (pass > 1 && pass === hopPass(i))) ? codaAfter(i) : -1;
      if (hop < 0 || !b.toCodaPre) order.push(i);
      else { i = hop; back = hop; pass = 1; landed = true; explicit = false; continue; }
      if (b.repeatEnd && !after) {
        const total = b.volta ? Math.max(2, vmax[i]) : (b.repeatTimes >= 1 ? b.repeatTimes : 2);   // repeatTimes: MusicXML <repeat times> — 그 구간을 모두 몇 번 (1·2번 괄호가 있으면 괄호 번호가 먼저)
        if (pass < total) { pass++; i = back; landed = true; continue; }
      }
      if (b.repeatEnd) { back = i + 1; pass = 1; explicit = false; }
      if (after && b.fine) break;
      if (hop > i) { i = hop; back = hop; pass = 1; landed = true; explicit = false; continue; }
      if ((b.ds || b.dc) && !used.has(i)) {
        used.add(i); after = true;
        i = b.ds && segno >= 0 ? segno : 0; back = i; pass = 1; landed = true; explicit = false; continue;
      }
      i++;
    }
  }
  return order.filter(k => bars[k].number >= from && bars[k].number <= to);
}

export function orderToText(bars, order) {
  const segs = [];
  for (const k of order) {
    const n = bars[k].number, last = segs[segs.length - 1];
    if (last && n === last[1] + 1) last[1] = n; else segs.push([n, n]);
  }
  return segs.map(([a, b]) => a === b ? `${a}` : `${a}-${b}`).join(', ');
}

export function parseOrderText(text, bars) {
  const idx = new Map(bars.map((b, i) => [b.number, i]));
  const out = [];
  for (const tok of text.split(',').map(t => t.trim()).filter(Boolean)) {
    const m = tok.match(/^(\d+)\s*(?:[-~]\s*(\d+))?$/);
    if (!m) return { error: `"${tok}"를 이해하지 못했습니다. 9-12처럼 적어 주세요.` };
    const a = +m[1], b = m[2] ? +m[2] : a;
    if (!idx.has(a) || !idx.has(b)) return { error: `${!idx.has(a) ? a : b}마디는 이 악보에 없습니다.` };
    if (b < a) return { error: `${tok}: 작은 번호를 앞에 적어 주세요.` };
    for (let n = a; n <= b; n++) if (idx.has(n)) out.push(idx.get(n));
  }
  if (!out.length) return { error: '연주할 마디를 적어 주세요.' };
  return { order: out };
}

// 템포 구간 기본값: 템포 표시 + 박자표 변경 위치
export function defaultTempoRows(bars) {
  if (!bars || !bars.length) return [{ start: 1, unit: 'q', bpm: null, text: '' }];   // 마디를 못 읽은 악보(스캔 등)
  const rows = [];
  const unitFor = ts => (ts[1] === 8 && ts[0] % 3 === 0) ? 'dq' : ts[1] === 8 ? 'e' : ts[1] === 2 ? 'h' : 'q';
  // '♩=♪'처럼 박자표를 바꾸며 빠르기를 바꾼 뒤, 표시 없이 원래 박자표로 돌아오면 원래 빠르기로 (악보에 되돌림 표시를 빠뜨린 경우)
  let modFrom = null, prevTs = null;
  for (const b of bars) {
    const tsKey = b.timesig ? b.timesig.join('/') : '';
    if (modFrom && !b.tempoMarks.length && b.timesigChange && tsKey === modFrom.ts && rows[rows.length - 1] === modFrom.row) {
      const base = modFrom.base;
      rows.push({ start: b.number, unit: base.unit, bpm: base.bpm, auto: true, text: `${modFrom.ts} 복귀 (표시 없음)`, restoreOf: base.start });
      modFrom = null;
    }
    const seenMk = new Set();
    for (const mk of b.tempoMarks) {
      if (seenMk.has(mk.text)) continue;   // 총보에서 여러 오선 묶음 위에 같은 표시가 거듭 찍힌 것
      if (mk.bpm == null && !mk.eq && rows.length && rows[rows.length - 1].start === b.number && rows[rows.length - 1].bpm) continue;   // 같은 마디에서 숫자를 읽은 표시가 있으면 못 읽은 표시('♩=?')는 버린다
      seenMk.add(mk.text);
      const unit = mk.dotted ? 'dq' : ({ '1/4': 'q', '1/8': 'e', '1/2': 'h' }[mk.unit.join('/')] || 'q');
      if (rows.length && rows[rows.length - 1].start === b.number) rows.pop();
      let bpm = mk.bpm;
      if (mk.eq) {
        // 왼쪽 음표의 새 빠르기 = 오른쪽 음표의 이전 빠르기
        const prev = rows[rows.length - 1];
        const UF = { q: 1 / 4, e: 1 / 8, h: 1 / 2, dq: 3 / 8 };
        // 왼쪽 음표 단위가 표에 없는 길이(점8분 등)면 4분음표 기준으로 바꿔 적는다
        const UNIT_OF = { [1 / 4]: 'q', [3 / 8]: 'dq', [1 / 8]: 'e', [1 / 2]: 'h' };
        let u = UNIT_OF[mk.eq.left], conv = 1;
        if (!u) { u = 'q'; conv = mk.eq.left / (1 / 4); }
        if (prev && prev.bpm) bpm = Math.round(prev.bpm * UF[prev.unit] / mk.eq.right * conv);
        rows.push({ start: b.number, unit: u, bpm, auto: true, text: mk.text, eq: { left: UF[u], right: mk.eq.right / conv }, eqFrom: prev ? prev.start : null });
        // 박자표도 함께 바뀐 경우만 '돌아옴'을 지켜본다. 앞 구간이 이미 바뀐 구간이면 그 앞의 원래 빠르기를 기준으로
        // 이미 바꾼 구간에서 원래 박자표로 돌아오며 붙은 표시면 '돌아옴' 표시이므로 지켜볼 것이 없다
        if (modFrom && tsKey === modFrom.ts) modFrom = null;
        else if (b.timesigChange && prevTs && prevTs !== tsKey && prev) modFrom = { row: rows[rows.length - 1], ts: prevTs, base: prev };
        else modFrom = null;
        continue;
      }
      rows.push({ start: b.number, unit, bpm, auto: true, text: mk.text });
      modFrom = null;
    }
    prevTs = tsKey;
  }
  if (!rows.length || rows[0].start !== 1) rows.unshift({ start: 1, unit: unitFor(bars[0].timesig), bpm: null, auto: false, text: '' });
  return rows;
}

// PDF를 읽어 쪽·단·줄 구조까지 만든다 (해석은 analyzeLine에서)
export async function loadScore(pdfjs, data, onPage, docOpt) {   // docOpt(455번): 화면에서 더 주는 pdf.js 설정(한글 글자표 등)
  const doc = await pdfjs.getDocument({ data, disableFontFace: true, isEvalSupported: false, ...(docOpt || {}) }).promise;
  const pages = await extractPages(doc, pdfjs.OPS, onPage);
  const { layouts, lines } = assignLines(pages);
  const isFull = layouts.some(L => L.systems.some(g => g.length > 1));
  // 한글이 없는 제목(영문 등): 맨 위의 가장 큰 글자 줄
  const latinTitle = (yMax = 130) => {
    const all = (pages[0]?.glyphs || []).filter(g => !isMusicFont(g.font) && !g.font.includes('Engraver') && g.oy < yMax && g.code >= 32);
    const big = Math.max(0, ...all.filter(g => g.code > 32).map(x => x.size));
    if (big < 16) return '';
    const y = all.find(g => g.size > big - 1 && g.code > 32).oy;
    const tg = all.filter(x => x.size > big - 1 && Math.abs(x.oy - y) < 2).sort((a, b) => a.ox - b.ox);
    return tg.map((x, i) => (i && x.x0 - tg[i - 1].x1 > x.size * 0.2 ? ' ' : '') + (x.uni || String.fromCharCode(x.code))).join('').replace(/\s+/g, ' ').trim();   // 글자 사이가 벌어진 곳은 띄어쓰기('Flowers of K')
  };
  let titleBroken = false;
  const title = (() => {
    let g = pages[0]?.glyphs.filter(g => !isMaestro(g) && !g.font.includes('Engraver') && g.oy < 120 && g.code >= 0xAC00) || [];   // '가'(0xAC00)도 한글 (예전에는 빠져 '연변목가'가 '연변목'으로)
    // 259번: 표지 쪽 가운데의 아주 큰 제목(한자 '月光' 등) — 위쪽의 작은 한글(위촉 문구 '경기도립 국악단 위촉작품')보다 1.8배 넘게 크면 그것
    if (pages[0]) {
      const hanOrHanja = c => (c >= 0xAC00 && c <= 0xD7A3) || (c >= 0x4E00 && c <= 0x9FFF);
      const big = pages[0].glyphs.filter(x => !isMaestro(x) && !x.font.includes('Engraver') && hanOrHanja(x.code) && x.oy < pages[0].height * 0.5 && x.size >= 24);
      const gTop = g.length ? Math.max(...g.map(x => x.size)) : 0, bTop = big.length ? Math.max(...big.map(x => x.size)) : 0;
      if (bTop >= 24 && bTop > gTop * 1.8) g = big;
    }
    // 표지 쪽: 제목이 쪽 위쪽 1/3 안의 큰 글자로 따로 있다
    if (!g.length && pages[0]) {
      g = pages[0].glyphs.filter(g => !isMaestro(g) && !g.font.includes('Engraver') && g.oy < pages[0].height * 0.35 && g.code >= 0xAC00 && g.size >= 18);
      // 365번: 표지 쪽에 영문 제목이 한글(작곡가 이름 '양 방언')보다 훨씬 크게 있으면 영문 제목 — 프론티어 총보가 '양방언'으로 읽히던 것('FRONTIER' 33pt, 이름 21.9pt)
      if (g.length) { const yMax = pages[0].height * 0.35, latinBig = Math.max(0, ...pages[0].glyphs.filter(x => !isMusicFont(x.font) && !x.font.includes('Engraver') && x.oy < yMax && x.code > 64 && x.code < 0x2000).map(x => x.size));
        if (latinBig >= Math.max(...g.map(x => x.size)) + 4) { const lt = latinTitle(yMax); if (lt) return lt; } }
    }
    // 영문 제목이 한글(작곡자·빠르기 말 등)보다 훨씬 크면 영문 제목 ('Frontier', 'Fly to the sky')
    if (g.length && pages[0]) {
      const latinBig = Math.max(0, ...pages[0].glyphs.filter(x => !isMusicFont(x.font) && !x.font.includes('Engraver') && x.oy < 130 && x.code > 64 && x.code < 0x2000).map(x => x.size));
      if (latinBig >= Math.max(...g.map(x => x.size)) + 4) { const lt = latinTitle(); if (lt) return lt; }
    }
    if (!g.length) return latinTitle();
    const big = Math.max(...g.map(x => x.size));
    let t = g.filter(x => x.size > big - 1);
    // 같은 크기의 글이 여러 줄이면(제목 + 악보 안의 빠르기 말 '느리고 신비스럽게' 등) 맨 위 줄만
    const top = Math.min(...t.map(x => x.oy));
    t = t.filter(x => x.oy - top < Math.max(3, big * 0.6)).sort((a, b) => a.ox - b.ox);
    const seen = new Set(); let s = '';
    // 259번: 글꼴 표가 깨져 다른 자리의 글자가 같은 글자로 나오면(달빛항해 → '달달달해') 깨진 제목으로 표시 — 앱이 파일 이름으로 대신함
    let prevU = null, rep = 0;
    for (const x of t) { const k = Math.round(x.ox); if (seen.has(k)) continue; seen.add(k); if (x.uni === prevU) rep++; prevU = x.uni; if (!s.endsWith(x.uni)) s += x.uni; }
    if (rep >= 2) titleBroken = true;
    return s;
  })();
  // 왼쪽 위 작은 글자 = 파트 이름 (예: 장구, 쇠, 모듬북)
  const partName = (() => {
    const pg = pages[0]; if (!pg) return '';
    // 첫 오선 위(쪽 위쪽)까지 본다: 예전에는 위에서 110점까지만 봐서 조금 아래 적힌 이름(연변목가 장고 파트보 116점)을 놓쳤다. '가'(0xAC00)도 한글
    const L0 = layouts[0], top0 = L0 && L0.staves && L0.staves.length ? Math.min(...L0.staves.map(t => t.top)) : 110;
    const lim = Math.max(110, Math.min(top0 - 6, pg.height * 0.3));
    const near = g => !isMusicFont(g.font) && g.ox < pg.width * 0.3 && g.code >= 0xAC00 && g.code <= 0xD7A3;
    let g = pg.glyphs.filter(g => near(g) && g.oy < lim).sort((a, b) => a.oy - b.oy || a.ox - b.ox);
    // 454번: 왼쪽 30%에 첫 글자만 걸친 긴 글(미락흘 Contrabass 파트보의 '강원도립국악관현악단' → '강')이나 장단·빠르기 말(아름다운나라 Cymbal 파트보 '굿거리' → '굿', 얼씨구야 '여유있게')은 이름이 아님
    { const hg = c => c >= 0xAC00 && c <= 0xD7A3, bad = new Set();
      for (const a of g) { if (bad.has(a)) continue; const row = pg.glyphs.filter(x => hg(x.code) && Math.abs(x.oy - a.oy) < 2).sort((p, q) => p.ox - q.ox); let run = [a];
        for (const x of row) if (x.ox > run[run.length - 1].ox + 0.5) { if (x.ox - run[run.length - 1].ox > a.size * 1.6) break; run.push(x); }
        const t = run.map(x => x.uni).join(''); if (run.some(x => !near(x)) && t.length > 6 || /게$|^(굿거리|자진모리|중모리|중중모리|휘모리|엇모리|세마치|타령|동살풀이|터벌림|별달거리|칠채|육채)/.test(t)) for (const x of row) bad.add(x); }
      g = g.filter(x => !bad.has(x)); }
    if (!g.length) return '';
    const y = g[0].oy; let s = ''; for (const x of g.filter(x => Math.abs(x.oy - y) < 2).sort((a, b) => a.ox - b.ox)) if (!s.endsWith(x.uni)) s += x.uni;
    // 308번: 겹쳐 찍힌 깨진 글꼴(글자마다 글리프 하나, 0.6pt씩 비껴 — 홀로아리랑 파트보 '거거거' → 거문고). 앞 숫자('25현가야금')는 붙임
    { const row = g.filter(x => Math.abs(x.oy - y) < 2).sort((a, b) => a.ox - b.ox), xs = row.map(x => x.ox);
      if (row.length >= 2 && row.length <= 4 && (Math.max(...xs) - Math.min(...xs) < row[0].size * 0.4 || row.every(x => x.code === row[0].code))) {   // 겹쳐 찍었거나, 띄어 찍었어도 모두 같은 글자('거거거')
        const pick = stackName(row[0].uni, row[1].uni, row.length);
        if (pick) { const ds = pg.glyphs.filter(d => isDigit(d.code) && !isMusicFont(d.font) && Math.abs(d.oy - y) < 1 && d.x1 <= Math.min(...xs) + 1 && d.x1 > Math.min(...xs) - row[0].size * 1.5).sort((a, b) => a.ox - b.ox); return ds.map(d => String.fromCodePoint(d.code)).join('') + pick; } } }
    // 110점 아래에서 찾은 것이 빠르기 말(…게)이거나 너무 길면 이름이 아니다
    if (s.length > 6 || (y >= 110 && /게$|빠르|느리|보통|여유|조금|천천/.test(s))) return '';   // 긴 글(연주 안내 등)은 이름이 아니다
    // 454번: 두 줄로 적은 '25현 / 가야금'(아름다운나라)은 이어서
    if (/^\d*현$/.test(s)) { const r0 = g.filter(x => Math.abs(x.oy - y) < 2), sz = r0[0].size, x0 = r0[0].ox, r1 = g.filter(x => x.oy > y + 2 && x.oy < y + sz * 1.8).sort((a, b) => a.ox - b.ox);
      const ds = pg.glyphs.filter(d => isDigit(d.code) && !isMusicFont(d.font) && Math.abs(d.oy - y) < 1 && d.x1 <= x0 + 1 && d.x1 > x0 - sz * 1.5).sort((a, b) => a.ox - b.ox).map(d => String.fromCodePoint(d.code)).join('');
      s = ds + s + (r1.length > 1 && r1.length < 5 ? ' ' + r1.map(x => x.uni).join('') : ''); }
    return s;
  })() || (() => {
    // 한글 이름이 없으면 왼쪽 위의 영어 악기 이름(예: 'Piano'). 악기 이름으로 보이는 낱말만
    const pg = pages[0]; if (!pg) return '';
    const L0 = layouts[0], top0 = L0 && L0.staves && L0.staves.length ? Math.min(...L0.staves.map(t => t.top)) : 110;
    const g = pg.glyphs.filter(g => !isMusicFont(g.font) && !g.font.includes('Engraver') && g.ox < pg.width * 0.3 && g.oy < Math.max(110, Math.min(top0 - 6, pg.height * 0.3)) && g.code >= 32 && g.code < 127).sort((a, b) => a.oy - b.oy || a.ox - b.ox);
    const rows = []; for (const x of g) { const r = rows.find(r => Math.abs(r.y - x.oy) < 2); if (r) r.g.push(x); else rows.push({ y: x.oy, g: [x] }); }
    for (const r of rows) {
      const t = r.g.sort((a, b) => a.ox - b.ox).map(x => String.fromCharCode(x.code)).join('').replace(/\s+/g, ' ').trim();
      if (/^(piano|pno\.?|keyboard|synth\w*|organ|harp|timpani|timp\.?|percussion|perc\.?|drums?|marimba|vibraphone|glockenspiel|xylophone|cymbals?|cym\.?|gong|tambourine|triangle|snare drum|bass drum|celesta|violin|viola|cello|contrabass|double bass|bass|flute|clarinet|oboe|horn|trumpet|guitar)( ?[0-9IV]+)?$/i.test(t)) return t;
    }
    return '';
  })();
  const musicCount = pages.reduce((a, p) => a + p.glyphs.filter(isMaestro).length, 0);
  // 악보 기호 인식 통계(216번): 악보 글꼴 글자 중 음표 머리·쉼표로 알아본 수, 글꼴마다 모르는 기호(번호표에 없는 글자) 수 — 앱이 '음표를 거의 못 읽음' 경고와 원인에 씀
  const glyphStats = (() => {
    const NR = new Set([HEAD_FILLED, HEAD_WHOLE, HEAD_HALF, REST_Q, REST_8, REST_16, REST_32, REST_HALF, REST_WHOLE]), fonts = {};
    let music = 0, nr = 0;
    for (const p of pages) for (const g of p.glyphs) {
      if (!isMaestro(g)) continue;
      music++; const known = NR.has(g.code); if (known) nr++;
      const f = String(g.font || '').replace(/^[A-Z]{6}\+/, '').replace(/ \(MusicFont\)$/, '').replace(/ Anastasia$/, ''), o = fonts[f] || (fonts[f] = { n: 0, nr: 0, unk: 0 });
      o.n++; if (known) o.nr++; if (!g.code) o.unk++;
    }
    return { music, nr, fonts };
  })();
  let creator = '';
  try { const md = await doc.getMetadata(); creator = String((md && md.info && (md.info.Creator || md.info.Producer)) || '').trim(); } catch (e) {}
  // 글꼴 탓에 첫 글자만 남은 악기 이름(예: Ghostscript로 만든 Finale PDF의 '소', '피', '거')을 채운다
  const ONE = { '소': '소금', '피': '피리', '거': '거문고', '해': '해금', '가': '가야금', '양': '양금', '아': '아쟁', '태': '태평소' };
  const named = new Set(lines.map(l => l.name));
  lines.forEach(l => { if (l.name && ONE[l.name] && !named.has(ONE[l.name])) l.name = ONE[l.name];
    else if (l.name === '대') l.name = named.has('대금') ? '대아쟁' : '대금'; });
  // 줄 이름이 하나도 없는 두 줄 악보(피아노 큰보표 파트보 등): 왼쪽 위 파트 이름을 윗줄·아랫줄로
  if (lines.length === 2 && !lines.some(l => l.name) && partName) { lines[0].name = lines[1].name = partName; }
  lines.forEach(l => { l.label = l.name || `${l.id + 1}번째 줄`; });
  // 같은 이름이 이어진 두 줄 = 한 악기의 윗줄·아랫줄
  lines.forEach((l, i) => { const n = lines[i + 1]; if (n && l.name && n.name === l.name && !(lines[i - 1] && lines[i - 1].name === l.name)) { l.label = l.name + ' (윗줄)'; n.label = n.name + ' (아랫줄)'; } });
  // 이름 없는 오선이 이름 있는 선율 오선 바로 아래에 붙어 있으면 같은 악기의 아랫줄 (큰보표에 이름을 하나만 쓴 경우: '가야금1' 등)
  lines.forEach((l, i) => { const p = lines[i - 1]; if (!l.name && p && p.name && !/\(윗줄\)|\(아랫줄\)/.test(p.label) && l.clef === 'pitched' && p.clef === 'pitched') { p.label = p.name + ' (윗줄)'; l.label = p.name + ' (아랫줄)'; } });
  return { doc, pages, layouts, lines: isFull ? lines : [], isFull, title, titleBroken, partName, numPages: doc.numPages, maestroCount: musicCount, glyphStats, creator, swClip: !!pages.swClip };
}

// 한 줄(파트보면 null)을 해석한다
// 마디를 넘는 붙임줄은 앞 마디의 임시표를 이어 간다: 마디 첫머리의 '이어진 음'(tie)을 조표대로 읽어 앞 마디 끝 음과
// 음높이가 달라지면(바르도 대금 22→23마디: D♮ → 조표대로 D♭) 붙임줄이 끊겨 다시 친다. 같은 성부·같은 자리(dia)의
// 음이 앞 마디 끝까지 울리고 있으면 그 음높이로 바꾼다(앞 마디에 같은 음높이가 이미 있으면 그대로)
function carryTieAccidentals(bars) {
  for (let k = 1; k < bars.length; k++) {
    const b = bars[k], p = bars[k - 1];
    if (!p.barLen || !b.events || !p.events) continue;
    for (const e of b.events) {
      if (!e.tie || !e.t || e.t.v !== 0 || !e.midis || e.midis.length !== 1 || !e.dia) continue;
      const m = e.midis[0], d = e.dia[m]; if (d == null) continue;
      const endAll = p.events.filter(o => o.midis && o.dia && o.t.add(o.sus || o.dur).eq(p.barLen));
      if (endAll.some(o => o.midis.includes(m)) || e._acc) continue;   // 임시표를 새로 적은 음은 앞 음 높이를 따르지 않음(연변목가 대금 22→23마디 B♮ ⌒ B♭)
      // 같은 성부를 먼저 보고, 없으면 성부와 상관없이(기둥 방향만 바뀐 한 성부 — 소나기 해금 33마디 E♮ 온음표(윗성부) ⌒ 34마디 2분음표(아랫성부)가
      // 조표대로 E♭로 읽혀 붙임줄이 끊기고 E♭를 다시 침)
      const pick = ends => [...new Set(ends.flatMap(o => o.midis.filter(x => o.dia[x] === d && Math.abs(x - m) <= 2)))];
      let cand = pick(endAll.filter(o => o.voice === e.voice));
      if (!cand.length) cand = pick(endAll);
      if (cand.length !== 1) continue;
      e.midis = [cand[0]]; e.dia = { [cand[0]]: d };
    }
  }
}

// 454번: 마디 첫머리의 '붙임줄 뒷음'인데 앞 마디 끝까지 울리는 같은 음이 없으면 붙임줄이 아니라 높이가 다른 음을 잇는 이음줄의 끝(월광 해금 파트보 55마디, 달빛항해 대아쟁 69~72마디)이거나
// 옆 오선 곡선(월광 대고 196마디 — 타악은 첫 박을 치지 않았음) → 새로 치는 음으로 바꾼다. 앞 마디를 다 못 읽었거나(경고) 되돌아오는 자리(번호 괄호·코다)는 그대로 둔다
function dropFalseTies(bars) {
  for (let k = 0; k < bars.length; k++) {
    const b = bars[k], p = bars[k - 1]; if (!b.events) continue;
    const soft = p && p.warnings && p.warnings.length && p.warnings.every(w => /쉼표 일부 숨김/.test(w));   // 음 길이가 마디보다 짧게 끝난 것뿐이면 앞 마디 끝 음은 믿을 수 있음
    const keep = !!b.volta || b.codaStart || b.segno || !!(p && p.barLen && p.warnings && p.warnings.length && !soft);
    const lastOf = v => p.events.filter(o => o.voice === v).reduce((x, o) => !x || o.t.gt(x.t) ? o : x, null);
    const endAll = p && p.events ? p.events.filter(o => o.t.add(o.sus || o.dur).eq(p.barLen) || (soft && (o.midis ? lastOf(o.voice).t.eq(o.t) : !p.events.some(q => q.pos === o.pos && q.t.gt(o.t))))) : [];
    for (const e of b.events.slice()) {
      const mk = e._mk; delete e._mk;
      if (!mk || !e.tie || keep || !e.midis) { delete e._acc; continue; }
      const m = e.midis[0], d = e.dia ? e.dia[m] : null;
      if (endAll.some(o => o.midis && (o.midis.includes(m) || (!e._acc && d != null && o.dia && o.midis.some(x => o.dia[x] === d))))) {
        // 5/4·12/8 마디를 온음표 하나로만 적고 다음 마디로 붙임줄을 이은 음(달빛항해 5/4 첫머리, 소나기 태평소 113마디): 붙임줄이 이어지게 마디 끝까지 울림(전에는 한 박 비었다가 다시 침)
        const o = soft && endAll.find(o => o.midis && o.midis.includes(m) && o.t.add(o.sus || o.dur).lt(p.barLen));
        if (o) { const gap = p.barLen.sub(o.t.add(o.sus || o.dur)); if (gap.n === 1 || gap.n === 3) { o.pcs = [...(o.pcs || [o.dur]), gap]; o.sus = (o.sus || o.dur).add(gap); } }
        delete e._acc; continue; }
      const ev = mk(); delete ev._end; delete ev._acc; if (e.x != null) ev.x = e.x;
      const h = b.events.find(o => o !== e && !o.tie && o.voice === ev.voice && o.midis && o.t.eq(ev.t));
      if (h) {   // 화음의 한 음만 이어진 것으로 읽었던 것 — 화음에 도로 넣음
        for (const x of ev.midis) if (!h.midis.includes(x)) { h.midis.push(x); if (ev.dia) (h.dia = h.dia || {})[x] = ev.dia[x]; }
        if (ev.accent) h.accent = true; if (ev.roll) h.roll = true; if (ev.slurS) h.slurS = Math.max(h.slurS || 0, ev.slurS); if (ev.slurE) h.slurE = Math.max(h.slurE || 0, ev.slurE);
        b.events.splice(b.events.indexOf(e), 1);
      } else { if (e.sus) ev.sus = e.sus; if (e.pcs) ev.pcs = e.pcs; b.events[b.events.indexOf(e)] = ev; }
    }
    if (b.tieIn) {
      b.tieIn = b.tieIn.filter(t => {
        const mk = t.mk; delete t.mk;
        if (keep || t.t.v || !p || endAll.some(o => !o.midis && o.pos === t.pos) || (p.tieIn || []).some(q => q.pos === t.pos && (soft || q.t.add(q.dur).eq(p.barLen)))) return true;
        const ev = mk(); delete ev._end; delete ev._acc; b.events.push(ev); b.events.sort((x, y) => x.t.v - y.t.v); return false;
      });
      if (!b.tieIn.length) delete b.tieIn;
    }
  }
}

// 악보 앞쪽의 '음표·쉼표가 하나도 없는 쪽' 수: 표지에 빈 오선만 그려 둔 총보(월광: 표지 오선을 1마디로, 다음 쪽 인쇄 번호 8에 맞춰
// 쉬는 마디 6개를 채워 곡 앞에 빈 마디 7개가 생김)에서 그 쪽은 악보가 아니다
function blankLeadPages(score) {
  if (score._blankLead != null) return score._blankLead;
  const MUSIC = new Set([HEAD_FILLED, HEAD_WHOLE, HEAD_HALF, REST_Q, REST_8, REST_16, REST_32, REST_HALF, REST_WHOLE]);
  let k = 0;
  const has = pg => pg.glyphs.some(g => MUSIC.has(g.code) && isMaestro(g));
  while (k < score.pages.length - 1 && !has(score.pages[k])) k++;
  if (!has(score.pages[k])) k = 0;   // 음표를 하나도 못 읽는 악보(지원하지 않는 글꼴)는 건드리지 않는다
  return (score._blankLead = k);
}
// 333번: 세로 물결선 후보(parseScore softCand) 중 마디선으로 볼 것 — 그 단의 마디 수가 인쇄된 마디 번호(이 단 첫 번호 ~ 다음 단 첫 번호)보다
// 꼭 후보 수만큼 모자랄 때만(여러 마디 쉼표가 든 단은 빼고). 없으면 null
function softBarsOk(res) {
  const C = res.softCand; if (!C || !C.length) return null;
  const ms = res.measures, mOf = c => ms.findIndex(m => m.page === c.page && m.staff === c.staff && m.x0 < c.x && c.x < m.x1);
  const sn = res.systemNumbers.slice().sort((a, b) => a[0] - b[0]), ok = new Set();
  for (let i = 0; i + 1 < sn.length; i++) {
    const [a, pa] = sn[i], [b, pb] = sn[i + 1];
    if (b <= a || ms.slice(a, b).some(m => m.kind === 'multirest' || m.blankLead)) continue;
    const cs = C.filter(c => { const k = mOf(c); return k >= a && k < b; });
    if (cs.length && (b - a) + cs.length === pb - pa) for (const c of cs) ok.add(c.key);
  }
  return ok.size ? ok : null;
}
// 454번: 한 성부로 적은 타악 줄(연변목가 장고, 남도아리랑 장구 21마디~)은 기둥이 음 자리에 따라 위·아래로 바뀌거나 빔으로 함께 묶이므로 기둥으로 위·아랫성부(따·궁)를 가리면
// 아랫자리 '궁'이 '따'로 났다. 두 성부가 함께 치지 않는 마디의 음은 오선 자리로 가린다: 두 성부가 함께 치는 때 그 자리를 어느 성부가 쓰는지, 없으면 가운데 줄 위 = 윗성부·아래 = 아랫성부.
// 자리가 한 가지뿐이거나 한 자리를 두 성부가 기둥 방향으로만 나눠 쓰는 줄은 그대로. 소리를 고를 때만 쓰는 값 e.pv(성부와 다를 때만)로 남기고 e.voice·악보 모양은 그대로
export function percVoices(bars) {
  const all = bars.flatMap(b => b.events); if (!all.length || all.some(e => e.midis && e.midis.length)) return;
  const T = new Map(), N = new Map(), solo = [], flat = new Set(); let oneN = 0, mixN = 0;
  for (const b of bars) { const at = new Map(), n0 = solo.length;
    for (const e of b.events) { if (e.pos != null) N.set(e.pos, (N.get(e.pos) || 0) + 1); const k = String(e.t), q = at.get(k) || []; q.push(e); at.set(k, q); }
    let t2 = false;
    for (const q of at.values()) if (q.some(e => e.voice !== q[0].voice)) { t2 = true; for (const e of q) if (e.pos != null) { const w = T.get(e.pos) || { R: 0, L: 0 }; w[e.voice]++; T.set(e.pos, w); } } else solo.push(...q);
    if (!t2 && solo.length > n0) { oneN++; const q = solo.slice(n0); if (q.some(e => e.pos < 0) && q.some(e => e.pos > 0)) mixN++; else if (q.every(e => e.pos === q[0].pos)) for (const e of q) flat.add(e); } }
  // 두 자리를 한 마디 안에서 섞어 쓰는 줄만(Fly to the sky 장구처럼 여러 마디를 한 자리에만 적은 줄은 자리가 손을 뜻하지 않음)
  const across = mixN >= Math.max(3, oneN * 0.2), n = [...N.values()].reduce((a, b) => a + b, 0);
  const at = p => { const q = T.get(p); if (q && q.R + q.L >= 4) return Math.min(q.R, q.L) >= (q.R + q.L) * 0.35 ? null : q.R > q.L ? 'R' : 'L'; return across && p && N.get(p) >= Math.max(2, n * 0.003) ? (p < 0 ? 'R' : 'L') : null; };
  for (const e of solo) { const v = e.pos != null && (across || !flat.has(e)) ? at(e.pos) : null; if (v) e.pv = v; if (e.pv === e.voice) delete e.pv; }
}

export function analyzeLine(score, line = null) {
  let res = parseScore(score.pages, line == null ? {} : { line, layouts: score.layouts });
  { const soft = softBarsOk(res); if (soft) res = parseScore(score.pages, { ...(line == null ? {} : { line, layouts: score.layouts }), softBars: soft }); }
  const blank = blankLeadPages(score);
  if (blank) for (const m of res.measures) if (m.page != null && m.page < blank && !(m.notes && m.notes.length)) m.blankLead = true;
  const bars = res.measures.length ? resolveBars(res.measures, res.systemNumbers) : [];
  const marks = bars.length ? resolveMarks(res.measures, res.marks) : { dyn: [], tempo: [] };
  carryTieAccidentals(bars);
  dropFalseTies(bars);
  // 마디를 넘는 타악 붙임줄(251번): 뒷마디 첫머리의 이어진 음은 치지 않으므로, 앞 마디 끝까지 울리는 같은 자리 음에 이어진 길이(온음표 단위 수)를
  // susX로 더해 굴림(심벌·윈드차임 롤)이 마디 끝에서 끊기지 않게 한다 — 모듬북 102→103, 미락흘 윈드벨 96→97. 내보내기·대조는 쓰지 않음
  {
    const hold = new Map();   // 'voice|pos' → 앞 마디에서 이어 오는 음
    bars.forEach((b, i) => {
      const nx = new Map(), cur = new Map();
      if (b.tieIn && i > 0) {
        const pb = bars[i - 1];
        for (const t of [...b.tieIn].sort((x, y) => x.t.v - y.t.v)) {
          const k = t.voice + '|' + t.pos;
          let pe = cur.get(k) || hold.get(k);
          if (!pe && !t.t.v) pe = pb.events.filter(e => !e.midis && e.voice === t.voice && e.pos === t.pos && e.t.add(e.sus || e.dur).eq(pb.barLen)).pop();
          if (!pe || Math.abs((pe._at || 0) - t.t.v) > 1e-9) continue;
          pe.susX = (pe.susX || 0) + t.dur.v; pe._at = t.t.v + t.dur.v; cur.set(k, pe);
          if (Math.abs(pe._at - b.barLen.v) < 1e-9 && !b.events.some(e => e.voice === t.voice && e.pos === t.pos)) nx.set(k, pe);
        }
      }
      for (const pe of hold.values()) delete pe._at;
      for (const pe of nx.values()) pe._at = 0;
      hold.clear(); for (const [k, v] of nx) hold.set(k, v);
      delete b.tieIn;
    });
    for (const b of bars) for (const e of b.events) delete e._at;
  }
  // 인쇄된 마디 번호와 대조 (번호를 맞춘 뒤에도 다른 곳)
  const mismatches = res.systemNumbers.filter(([mi, printed]) => res.measures[mi] && bars[res.measures[mi]._first] && bars[res.measures[mi]._first].number !== printed);
  // 악보 보기용: 마디마다 PDF의 어느 쪽·어느 오선·가로 어디인지 (마디 지도 순번과 같은 순서)
  // pts: [마디 안 위치(0~1), 음표의 가로 자리] — 재생 선을 음표를 따라 움직이게 (한 칸을 여러 마디로 나눈 경우는 빼고)
  const srcCount = {}; for (const b of bars) srcCount[b.src] = (srcCount[b.src] || 0) + 1; const seenSrc = {};
  const geo = bars.map(b => {
    const m = res.measures[b.src]; if (!m || m.page == null) return null;
    const g = { page: m.page, staff: m.staff, x0: m.x0, x1: m.x1 };
    if (srcCount[b.src] > 1) {   // 여러 마디 쉼표처럼 한 칸이 여러 마디: 칸을 마디 수로 나눠 차례로
      const j = (seenSrc[b.src] = (seenSrc[b.src] ?? -1) + 1), n = srcCount[b.src], w = (m.x1 - m.x0) / n;
      g.x0 = m.x0 + w * j; g.x1 = g.x0 + w;
    }
    const L = b.barLen && b.barLen.v;
    if (srcCount[b.src] === 1 && L > 0) {
      const seen = new Map();
      for (const n of m.notes || []) if (!n.grace && n.onset && n.x != null) { const f = Math.round(n.onset.v / L * 1000) / 1000; if (f >= 0 && f < 1 && (!seen.has(f) || n.x < seen.get(f))) seen.set(f, n.x); }
      const pts = [...seen].sort((a, c) => a[0] - c[0]).filter((p, i, A) => !i || p[1] > A[i - 1][1]);   // 오른쪽으로만 가는 점
      if (pts.length) g.pts = pts.map(([f, x]) => [f, Math.round(x * 10) / 10]);
      // MusicXML 확인용: PDF에 그려진 음표 머리 자리(꾸밈음·쉼표 빼고, 보통 마디만)
      // 머리마다 [x, y, 적힌 모양] — 모양(MusicXML 겹쳐 보기에서 내보낸 음과 견줌, 소리에는 안 씀): u 기둥(1 위·-1 아래·0 없음), t 음표 종류(1 온·2 2분·4·8·16·32),
      //  d 점 수, a 아티큘레이션(a 악센트·s 스타카토·t 테누토), ti 앞 음에 붙임줄로 이어짐, ss·se 이음줄 시작·끝
      const graceOwn = new Map();   // 꾸밈음 → 바로 뒤 같은 성부 본음(없으면 25pt 안 다른 성부 음) — timing의 graceTgt와 같은 규칙
      { const mainN = (m.notes || []).filter(n => !n.grace && !n.rest);
        for (const gN of (m.notes || []).filter(n => n.grace)) {
          let c = mainN.filter(n => n.voice === gN.voice && n.x >= gN.x - 4); if (!c.length && m.pitched) c = mainN.filter(n => n.x > gN.x + 1 && n.x <= gN.x + 25);
          if (c.length) { const tgt = c.reduce((b, n) => n.x < b.x ? n : b); graceOwn.set(tgt, (graceOwn.get(tgt) || 0) + 1); } } }
      if (m.kind === 'normal' || m.kind == null) g.heads = (m.notes || []).filter(n => !n.grace && !n.rest && n.x != null && n.y != null).map(n => {
        const dots = n._dots || 0, base = n.dur && n.dur.v > 0 ? n.dur.v / (dots === 1 ? 1.5 : dots >= 2 ? 1.75 : 1) : 0, t = base > 0 ? Math.round(1 / base) : 0;
        const nt = { u: n._up === true ? 1 : n._up === false ? -1 : 0, t: [1, 2, 4, 8, 16, 32, 64].includes(t) ? t : 0, d: dots, a: (n.accent ? 'a' : '') + (n.staccato ? 's' : '') + (n.tenuto ? 't' : '') };
        if (n.tied) nt.ti = 1; if (n.slurS) nt.ss = 1; if (n.slurE) nt.se = 1;
        // 201번: v 성부(R 윗·L 아랫), o 떤음·굴림 표시(트릴·트레몰로·물결), tp 잇단 수(3·5…), gr 꾸밈음 수(이 머리 바로 앞, 같은 성부)
        nt.v = n.voice; if (n.roll || n.tremolo || n.vib) nt.o = 1; if (n.tuplet && n.tuplet.d > 1) nt.tp = n.tuplet.d;
        const gr = graceOwn.get(n); if (gr) nt.gr = gr;
        return [Math.round(n.x * 10) / 10, Math.round(n.y * 10) / 10, nt];
      });
    }
    return g;
  });
  percVoices(bars);
  return { bars, marks, mismatches, scanned: res.scanned, geo, rehearsal: findRehearsal(score, bars, geo) };
}

// ---------- 총보: 다른 줄과 세로로 맞춰 다시 읽기 ----------
// 악보 프로그램은 같은 때 나는 음을 같은 가로 자리에 찍는다. 음표 길이를 잘못 읽어(꼬리를 못 찾는 등) 마디가 넘친 줄의 마디를,
// 같은 단의 제대로 읽힌 다른 줄들이 알려 주는 '가로 자리 → 마디 안 시각'으로 다시 맞춘다.
// res: 고칠 줄의 analyzeLine 결과, others: 같은 악보의 다른 줄 결과들(마디 수가 같아야 함).
// 마디의 모든 음이 다른 줄의 음 자리와 맞을 때만 바꾸고(아니면 그대로), 바꾼 마디 수를 res.aligned에 남긴다
const ALIGN_BAD = /박자보다 김|마디 길이를 넘음/;
// 마디선 없는 자유 박(rubato) 마디: 줄마다 음 길이의 합이 달라 '길이대로' 읽으면 줄끼리 어긋난다(늦게 들어오는 악기가 마디 처음에 놓임 —
// 월광 첫 단의 가야금). 같은 단의 모든 줄에서 음의 가로 자리를 모아 왼쪽부터 시각을 정한다: 같은 줄·같은 성부의 앞 음이 끝나는 때(여러 줄이면 가장 늦은 때),
// 앞 음이 없는 음(마디 중간에 들어오는 줄)은 그 자리를 지나며 울리는 다른 줄 음의 길이를 가로 자리 비율로 나눈 때. 마디 길이는 모든 줄이 같게
const FREE_BAR = /마디선이 보이지 않아/;
function alignFreeBars(res, others) {
  const peers = (others || []).filter(o => o && o !== res && o.bars && o.geo);
  if (!peers.length) return res;
  const idxOf = peers.map(o => { const m = new Map(); o.bars.forEach((b, i) => { const g = o.geo[i]; if (g && g.page != null) m.set(b.number + '@' + g.page, i); }); return m; });
  let changed = 0;
  const bars = res.bars.map((b, i) => {
    const g = res.geo[i]; if (!g || g.page == null || (b.kind !== 'normal' && b.kind !== 'rest')) return b;
    const key = b.number + '@' + g.page;
    const grp = [b]; peers.forEach((o, k) => { const j = idxOf[k].get(key); if (j != null && o.bars[j].kind === 'normal') grp.push(o.bars[j]); });
    if (!grp.some(x => x.warnings && x.warnings.some(w => FREE_BAR.test(w)))) return b;
    // 줄·성부마다 왼쪽부터의 음 사슬
    const chains = [], xs = [];
    for (const gb of grp) for (const v of ['R', 'L']) {
      const ev = gb.events.filter(e => e.voice === v && e.x != null).sort((p, q) => p.x - q.x || p.t.v - q.t.v);
      if (ev.length) { chains.push(ev); for (const e of ev) xs.push(e.x); }
    }
    if (xs.length < 2) return b;
    xs.sort((p, q) => p - q);
    const cols = []; for (const x of xs) { const c = cols[cols.length - 1]; if (c && x - c.x1 < 2) { c.x1 = x; c.n++; c.sum += x; } else cols.push({ x1: x, n: 1, sum: x }); }
    const cx = cols.map(c => c.sum / c.n), colOf = x => { let best = 0; for (let k = 1; k < cx.length; k++) if (Math.abs(cx[k] - x) < Math.abs(cx[best] - x)) best = k; return best; };
    const cons = [];   // [앞 음의 칸, 다음 음의 칸, 앞 음 길이]
    for (const ev of chains) for (let k = 0; k + 1 < ev.length; k++) { const a = colOf(ev[k].x), c = colOf(ev[k + 1].x); if (c > a) cons.push([a, c, ev[k].dur]); }
    const T = [F(0, 1)];
    for (let k = 1; k < cx.length; k++) {
      let t = null;
      for (const [a, c, d] of cons) if (c === k) { const v = T[a].add(d); if (!t || v.gt(t)) t = v; }
      if (!t) {   // 이 자리에서 처음 들어오는 음뿐: 이 자리를 지나며 울리는 음(가장 짧게 걸친 것)을 가로 비율로
        let best = null; for (const cn of cons) if (cn[0] < k && cn[1] > k && (!best || cn[1] - cn[0] < best[1] - best[0])) best = cn;
        if (best) { const fr = (cx[k] - cx[best[0]]) / (cx[best[1]] - cx[best[0]]); t = T[best[0]].add(F(Math.max(1, Math.round(best[2].v * fr * 32)), 32)); }
        else { const rate = k > 1 && cx[k - 1] > cx[0] ? T[k - 1].v / (cx[k - 1] - cx[0]) : 1 / 160; t = T[k - 1].add(F(Math.max(1, Math.round((cx[k] - cx[k - 1]) * rate * 32)), 32)); }
      }
      if (!t.gt(T[k - 1])) t = T[k - 1].add(F(1, 32));
      T.push(t);
    }
    let L = F(0, 1);
    for (const ev of chains) { const e = ev[ev.length - 1], end = T[colOf(e.x)].add(e.dur); if (end.gt(L)) L = end; }
    if (!(L.v > 0)) return b;
    // 길이대로 읽은 것과 같으면(마디선만 안 보이는 보통 박자 마디) 그대로 둔다
    if (L.eq(b.barLen) && b.events.every(e => e.x == null || T[colOf(e.x)].eq(e.t))) return b;
    changed++;
    if (!b.events.length) return { ...b, barLen: L };   // 쉬는 줄: 길이만 맞춤
    const keep = (b.warnings || []).filter(w => !/보다 김|넘음|쉼표 일부 숨김/.test(w));
    const warnings = [...keep, '자유 박(마디선 없음): 같은 단의 다른 줄과 가로 자리를 맞춰 읽음'];
    const events = b.events.map(e => (e.x == null ? e : { ...e, t: T[colOf(e.x)] })).sort((p, q) => p.t.v - q.t.v);
    return { ...b, events, barLen: L, warnings };
  });
  return changed ? { ...res, bars } : res;
}
// 큰보표(윗줄·아랫줄) 두 오선을 번갈아 치는 음(오선을 넘나드는 빔 — 달빛항해 가야금 13~20마디 ♪ 위·아래 번갈아): 오선마다 따로 읽으면
// 두 줄 모두 마디 처음부터 음을 붙여 마디 절반만 치고 쉰다. 두 오선 모두 마디보다 짧고, 두 오선의 음을 가로 자리 순으로 이어 붙이면
// 마디 길이와 꼭 같으며, 같은 가로 자리(3pt 안)에 두 오선 음이 함께 있지 않을 때만, 가로 순으로 차례로 시각을 다시 준다
export function alignCrossStaff(res, partner) {
  if (!res || !res.bars || !partner || !partner.bars) return res;
  const byNum = new Map(partner.bars.map(b => [b.number, b]));
  const endOf = b => b.events.reduce((m, e) => frMax(m, e.t.add(e.dur)), ZERO);
  // 오선 하나의 치는 자리: 같은 시각의 음(화음·두 성부)은 한 자리. 가로 자리가 없거나 시각 순서와 가로 순서가 다르면 null
  const slots = b => {
    const m = new Map();
    for (const e of b.events) { if (e.x == null) return null; const k = e.t.toString(); const s = m.get(k); if (s) { s.x = Math.min(s.x, e.x); if (!s.dur.eq(e.dur)) s.mixed = true; s.evs.push(e); } else m.set(k, { t: e.t, x: e.x, dur: e.dur, evs: [e] }); }
    const arr = [...m.values()].sort((p, q) => p.t.v - q.t.v);
    for (let i = 1; i < arr.length; i++) if (arr[i].x <= arr[i - 1].x + 1 || arr[i - 1].t.add(arr[i - 1].dur).gt(arr[i].t)) return null;   // 겹치는 음(앞 음이 끝나기 전에 다음 음)
    return arr.some(s => s.mixed) ? null : arr;
  };
  let changed = 0;
  const bars = res.bars.map(b => {
    const o = byNum.get(b.number); if (!o || !b.events.length || !o.events.length || !b.barLen || !o.barLen) return b;
    // 333번: 숨은 쉼표로 박자를 못 읽은 오선(박자표 없이 음만 드문드문 — 월광 가야금 파트보 아랫줄 19·21마디 12/8)이 짝 오선보다 짧으면 긴 쪽 길이로 맞춰 읽음
    let grow = false;
    if (!b.barLen.eq(o.barLen)) {
      const [S, Lg] = b.barLen.lt(o.barLen) ? [b, o] : [o, b];
      if (S.timesigChange || !S.warnings.some(w => /쉼표 일부 숨김/.test(w)) || Lg.warnings.some(w => /박자보다 김|길이를 넘음/.test(w))) return b;
      grow = S === b;
    }
    const L = frMax(b.barLen, o.barLen); if (!endOf(b).lt(L) || !endOf(o).lt(L)) return b;
    const A = slots(b), B = slots(o); if (!A || !B) return b;
    const all = [...A.map(s => ({ ...s, mine: true })), ...B.map(s => ({ ...s, mine: false }))].sort((p, q) => p.x - q.x);
    for (let i = 1; i < all.length; i++) if (all[i].x - all[i - 1].x < 3) return b;   // 같은 때 치는 두 오선(번갈아 치는 것이 아님)
    if (!all.some((s, i) => i && s.mine !== all[i - 1].mine)) return b;
    let cur = ZERO; const nt = new Map();
    for (const s of all) { if (s.mine) nt.set(s, cur); cur = cur.add(s.dur); }
    if (!cur.eq(L)) return b;
    // 원래 시각 그대로인 마디(한 오선이 앞쪽 음만, 다른 오선이 뒤쪽 음만)면 바꾸지 않음
    const map = new Map(); for (const s of all) if (s.mine) for (const e of s.evs) map.set(e, nt.get(s));
    if ([...map].every(([e, t]) => e.t.eq(t))) return b;
    changed++;
    const events = b.events.map(e => map.has(e) ? { ...e, t: map.get(e) } : e).sort((p, q) => p.t.v - q.t.v);
    const warnings = b.warnings.filter(w => !/쉼표 일부 숨김/.test(w)).concat(['큰보표 두 오선을 번갈아 치는 음: 가로 자리로 시각을 다시 읽음']);
    return grow ? { ...b, barLen: L, events, warnings } : { ...b, events, warnings };
  });
  return changed ? { ...res, bars } : res;
}
export function alignToSystem(res, others, opts) {
  const allowShort = !!(opts && opts.short);   // 숨은 쉼표 마디 다시 읽기는 앱이 고른 악보만(169번)
  if (!res || !res.bars || !res.geo) return res;
  res = alignFreeBars(res, others);
  const n = res.bars.length, peers = (others || []).filter(o => o && o !== res && o.bars && o.bars.length === n && o.geo);
  if (!peers.length) return res;
  let changed = 0;
  const bars = res.bars.map((b, i) => {
    const bad = !!(b.warnings && b.warnings.some(w => ALIGN_BAD.test(w)));
    const g = res.geo[i]; if (!g || g.page == null || !b.events.length) return b;
    // 같은 단(같은 쪽)의, 경고 없이 읽힌 다른 줄의 음 자리
    // 마디 길이는 경고 없는 줄들의 다수결(둘 이상, 다른 값보다 많아야) — 한 줄이 길이를 잘못 읽었을 때 따라가지 않도록
    // 마디 길이(L)와 기준 자리: withEmpty면 쉬는 줄도 표를 넣음(예전 방식 — '박자보다 김' 마디는 그대로), 아니면 음이 있는 줄만
    const pick = withEmpty => {
      const ok = peers.map(o => [o.bars[i], o.geo[i]]).filter(([ob, og]) => ob && og && og.page === g.page && !ob.warnings.length && ob.number === b.number && ob.kind === 'normal' && (withEmpty || ob.events.length));
      const cnt = new Map(); for (const [ob] of ok) { const k = String(ob.barLen); cnt.set(k, (cnt.get(k) || 0) + 1); }
      const top = [...cnt.entries()].sort((p, q) => q[1] - p[1]);
      if (!top.length || top[0][1] < 2 || (top[1] && top[1][1] >= top[0][1])) return null;
      let L = null, lines = 0; const raw = [];
      for (const [ob] of ok) { if (String(ob.barLen) !== top[0][0]) continue; L = ob.barLen; let k = 0;
        for (const e of ob.events) if (e.x != null && !e.tie) { raw.push({ x: e.x, t: e.t }); k++; } if (k) lines++; }   // 다른 줄의 음(붙임줄 이음 제외)의 가로 자리와 정확한 시각(분수)
      return L && raw.length >= 2 ? { L, raw, lines } : null;
    };
    // 짧은 마디(166번): 성부마다 음 길이 합(같은 때 화음은 하나로)이 모두 같은 단 다른 줄(음이 있는 줄)들의 마디 길이보다 짧음 = 숨은 쉼표가 있음
    // (박자표 없이 마디 길이를 음으로 짐작한 악보). 음을 앞에서부터 붙여 읽어 시각이 당겨진다 — 월광 가야금 18·20·26마디: 12/8 마디의 ♪♪.♬♪ 앞 숨은 4분쉼표, 아랫줄 4분음표가 0·3/4이 아니라 0·1/4
    const vsum = v => { const seen = new Set(); let t = 0; for (const e of b.events) if (e.voice === v && !seen.has(String(e.t))) { seen.add(String(e.t)); t += e.dur.v; } return t; };
    const pn = allowShort && b.kind === 'normal' ? pick(false) : null;
    const short = !!(pn && pn.lines >= 2 && Math.max(vsum('R'), vsum('L')) < pn.L.v - 1e-9);
    if (!bad && !short) return b;
    const pk = short ? pn : pick(true); if (!pk) return b;
    // 302번: 박 되풀이 빗금으로 베낀 음은 가로 자리가 빗금 하나라(같은 성부에 자리가 같은데 시각이 다른 음) 자리로 시각을 못 정함 —
    // 맞추면 한 화음으로 뭉친다(월광 가야금 윗줄 46·47·52·53마디: ♬ 묶음 뒤 빗금 셋)
    if (b.slashRep) for (const e of b.events) if (e.x != null && !e.tie && b.events.some(o => o !== e && o.voice === e.voice && !o.tie && o.x != null && Math.abs(o.x - e.x) < 0.3 && !o.t.eq(e.t))) return b;
    const { L, raw } = pk;
    // 가로로 가까운 점(2pt 안)은 하나로 — 시각이 다르면 믿지 않는다
    raw.sort((p, q) => p.x - q.x);
    const anch = [];
    for (const p of raw) {
      const last = anch[anch.length - 1];
      if (last && p.x - last.x1 < 2) { if (!last.t.eq(p.t)) last.bad = true; last.x1 = p.x; last.xs.push(p.x); }
      else anch.push({ x0: p.x, x1: p.x, xs: [p.x], t: p.t });
    }
    const A = anch.filter(a => !a.bad).map(a => ({ x: a.xs.reduce((s, v) => s + v, 0) / a.xs.length, t: a.t.v, tf: a.t }));
    for (let k = 1; k < A.length; k++) if (!(A[k].t > A[k - 1].t)) return b;   // 오른쪽으로 갈수록 시각이 늘어야 한다
    const gap = Math.min(...A.slice(1).map((a, k) => a.x - A[k].x), 99);
    const tol = Math.max(1.5, Math.min(5, gap * 0.45));
    // 이 줄의 음마다 가장 가까운 자리의 시각 (하나라도 못 맞추면 이 마디는 그대로)
    const evs = [], pend = [];
    const estV = new Set(['R', 'L'].filter(v => b.warnings.some(w => w.startsWith((v === 'R' ? '윗' : '아랫') + '성부 쉼표 일부 숨김'))));
    for (const e of b.events) {
      if (e.x == null) return b;
      let best = null; for (const a of A) { const d = Math.abs(a.x - e.x); if (d <= tol && (!best || d < best.d)) best = { d, a }; }
      if (!best) { pend.push(e); continue; }
      const tt = best.a.t; if (!(tt >= 0 && tt < L.v)) return b;
      // 마디 첫 음(처음 읽기에서 시각 0)이 뒤로 밀리면 기준 자리가 어긋난 것 — 손대지 않음(짧은 마디는 앞에 숨은 쉼표가 있을 수 있음).
      // 302번: 그 성부가 '쉼표 일부 숨김 → 위치로 추정'이었으면 시각 0도 짐작이라 밀려도 됨 — 달빛항해 가야금 윗줄 51·75마디: 글리산도로 잇는 온음표 둘(E♭5 → B♭3)을
      // 위·아래 성부로 나눠 차례로 읽어 마디(5/4)가 2/1로 넘쳤다. 다른 줄 자리로 1/2·1에 놓임
      if (!e.t.n && tt > 1e-9 && !short && !estV.has(e.voice)) return b;
      if (short && best.d > 3) return b;   // 짧은 마디는 자리가 확실할 때만
      evs.push({ ...e, t: best.a.tf });
    }
    // 다른 줄에 같은 자리 음이 없는 음(이 줄에만 있는 리듬): 같은 성부 바로 앞 음의 시각 + 그 음의 적힌 길이.
    // 그 시각이 양옆 자리(가로로 앞·뒤 기준점)의 시각 사이에 들어갈 때만 받아들인다
    for (const e of pend.sort((p, q) => p.x - q.x)) {
      const prev = evs.filter(o => o.voice === e.voice && o.x < e.x - 0.5).sort((p, q) => q.x - p.x)[0];
      const lo = A.filter(a => a.x < e.x).pop(), hi = A.find(a => a.x > e.x);
      if (!prev) {
        // 302번: 짐작한 성부(쉼표 일부 숨김)나 넘친 마디의 앞 음 없는 음은 양옆 기준 자리 사이를 가로 비율로 나눈 때(8분 단위, 그보다 짧은 음은 그 길이 단위) —
        // 달빛항해 다른 판(5a5e4c8e) 가야금 윗줄 51마디, 월광 가야금 윗줄 199마디(숨은 16분쉼표 뒤 16분음표 15개)
        if (!(estV.has(e.voice) || bad) || !lo || !hi) return b;
        const gd = Math.min(32, Math.max(8, e.dur.d)), q = Math.round((lo.t + (hi.t - lo.t) * (e.x - lo.x) / (hi.x - lo.x)) * gd);
        if (!(q / gd > lo.t - 1e-9 && q / gd < hi.t + 1e-9)) return b;   // 양옆 자리 안(그 자리 시각 포함 — 넓은 온음표 머리는 가운데가 오른쪽으로 치우침)
        evs.push({ ...e, t: F(q, gd) }); continue;
      }
      const t = prev.t.add(prev.dur);
      if (!(lo && t.v > lo.t + 1e-9) || (hi ? !(t.v < hi.t - 1e-9) : !(t.v < L.v))) return b;
      evs.push({ ...e, t });
    }
    // 같은 때의 윗성부 음이 아랫성부 음들보다 낮으면(화음의 아래 음을 윗성부로 잘못 나눔) 아랫성부로
    for (const e of evs) {
      if (e.voice !== 'R' || !e.midis || e.tie) continue;
      const low = evs.filter(o => o.voice === 'L' && o.midis && !o.tie && o.t.eq(e.t));
      const lm = low.flatMap(o => o.midis);
      if (low.length && Math.max(...e.midis) < Math.min(...lm) && !e.midis.some(m => lm.includes(m))) e.voice = 'L';
    }
    // 성부마다 같은 때의 선율 음은 한 화음으로
    const out = [];
    for (const e of evs.sort((p, q) => p.t.v - q.t.v)) {
      const h = e.midis && !e.tie ? out.find(o => o.voice === e.voice && o.midis && !o.tie && o.t.eq(e.t)) : null;
      if (h && e.midis.some(m => h.midis.includes(m))) return b;   // 같은 성부 같은 때에 같은 음이 둘: 읽기가 겹친 것 — 손대지 않음
      if (h) { for (const m of e.midis) if (!h.midis.includes(m)) h.midis.push(m); h.accent = h.accent || e.accent; continue; }
      out.push({ ...e, midis: e.midis ? e.midis.slice() : e.midis });
    }
    // 길이: 적힌 길이와 같은 성부의 다음 음까지 중 짧은 쪽 (꼬리를 못 찾아 길게 읽은 것을 바로잡는다)
    // 앞 음이 잇단음표 비율(2/3, 4/5 …)로 줄었고 이 음의 적힌 길이가 앞 음과 같으면, 이 음도 같은 비율로 (잇단음표 묶음의 마지막 음)
    out.sort((p, q) => p.t.v - q.t.v);
    const prevOf = new Map();
    for (const e of out) {
      const nx = out.filter(o => o.voice === e.voice && o.t.gt(e.t)).reduce((m, o) => (!m || o.t.lt(m) ? o.t : m), null);
      const lim = (nx || L).sub(e.t);
      if (!(lim.v > 0)) return b;
      const d0 = e.dur, pv = prevOf.get(e.voice);
      if (e.dur.gt(lim)) e.dur = lim;
      if (pv && !e.tie && pv.d0.eq(d0) && pv.d.lt(pv.d0)) {
        const r = F(pv.d.n * pv.d0.d, pv.d.d * pv.d0.n);
        if ([3, 5, 6, 7].includes(r.d) && d0.mul(r).lt(e.dur)) e.dur = d0.mul(r);
      }
      // 302번: 마디 안 붙임줄로 이은 길이(sus·pcs)는 적힌 길이를 그대로 두었고 같은 성부 다음 음 전에 끝나면 살림 — 월광 소금 17마디 A♭♩.⌒♩가 ♩.로 줄던 것
      const keepTie = e.sus && e.pcs && e.dur.eq(d0) && !e.sus.gt(lim);
      if (!keepTie) { if (e.sus && e.sus.gt(e.dur)) e.sus = e.dur; if (e.pcs) delete e.pcs; }
      if (!e.tie) prevOf.set(e.voice, { d0, d: e.dur });
    }
    changed++;
    return { ...b, barLen: L, events: out, warnings: [...b.warnings.filter(w => !ALIGN_BAD.test(w) && !(short && /쉼표 일부 숨김/.test(w))), bad ? '다른 줄과 세로 자리를 맞춰 음 길이를 다시 읽음' : '숨은 쉼표: 다른 줄과 세로 자리를 맞춰 시각을 다시 읽음'] };
  });
  // 한 마디 되풀이(%) 마디는 앞 마디 음을 그대로 옮긴 것 — 앞 마디를 다시 읽었으면 같은 음을 쓴다(월광 가야금 57마디)
  for (let i = 1; allowShort && i < bars.length; i++) {
    const b = res.bars[i];
    if (b.kind !== 'repeat1' || bars[i] !== b || bars[i - 1] === res.bars[i - 1] || !b.events.length) continue;
    const sig = x => x.events.map(e => `${e.voice}${e.t}+${e.dur}[${(e.midis || []).join('.')}]`).join(' ');
    if (sig(b) !== sig(res.bars[i - 1])) continue;
    bars[i] = { ...b, barLen: bars[i - 1].barLen, events: bars[i - 1].events.map(e => ({ ...e, midis: e.midis ? e.midis.slice() : e.midis })), warnings: bars[i - 1].warnings.slice() }; changed++;
  }
  if (!changed) return res;
  return { ...res, bars, aligned: changed };
}

// 연습 번호(리허설 마크): 단 맨 위 오선 바로 위, 마디 왼쪽 끝에 있는 네모 칸 안의 짧은 글(A, B, 1, 25, 가 …)
// 마디마다 하나만, 같은 글이 이어서 나오면(한 단에 여러 줄 적힌 경우) 한 번만
const REH_BOX = new WeakMap();   // 271번: 쪽마다 네모 칸 글(줄과 상관없음) — 총보 여러 줄을 읽을 때 쪽마다 한 번만
function findRehearsal(score, bars, geo) {
  const out = [], seen = new Set();
  const boxesOf = pi => {
    const pg = score.pages[pi]; if (pg && REH_BOX.has(pg)) return REH_BOX.get(pg);
    let list = [];
    if (pg) {
      const rects = pg.drawings.filter(d => d.type === 's' && ((d.items.length === 1 && d.items[0].op === 're') ||
        (d.items.length >= 4 && d.items.length <= 5 && d.items.every(i => i.op === 'l' && (Math.abs(i.p[0] - i.q[0]) < 0.1 || Math.abs(i.p[1] - i.q[1]) < 0.1)))) &&
        d.rect.width > 5 && d.rect.height > 6 && d.rect.height < 30 && d.rect.width < 60).map(d => d.rect);
      for (const r of rects) {
        const gs = pg.glyphs.filter(g => g.code > 32 && g.ox + (g.x1 - g.x0) / 2 > r.x0 && g.ox + (g.x1 - g.x0) / 2 < r.x1 && g.oy - g.size * 0.3 > r.y0 - 1 && g.oy - g.size * 0.3 < r.y1 + 1).sort((a, b) => a.ox - b.ox);
        const text = gs.map(g => g.uni && !/[\uE000-\uF8FF]/.test(g.uni) ? g.uni : String.fromCharCode(g.code)).join('').replace(/\s+/g, '').trim();
        // 글자 모양: A·B·AA, 1~3자리 숫자, 한글(가·나, 2악장). 다른 글이 겹쳐 섞인 것('5모0' 등)은 뺀다
        if (text && text.length <= 4 && /^([A-Za-z]{1,2}|\d{1,3}|[가-힣]{1,4}|\d[가-힣]{1,3})$/.test(text)) list.push({ ...r, text });
      }
    }
    if (pg) REH_BOX.set(pg, list); return list;
  };
  bars.forEach((b, k) => {
    const g = geo[k]; if (!g) return;
    const L = score.layouts && score.layouts[g.page]; if (!L || !L.staves || !L.staves[g.staff]) return;
    const sys = L.systems && L.systems.find(s => s.includes(g.staff)); const top = sys ? L.staves[sys[0]].top : L.staves[g.staff].top;
    const w = g.x1 - g.x0;
    const hit = boxesOf(g.page).find(r => r.y1 <= top + 3 && r.y0 >= top - (score.swClip ? 80 : 50) && r.x0 >= g.x0 - 12 && r.x0 <= g.x0 + Math.max(10, w * 0.3));   // 322번: 고른 악기 PDF는 표시 띠를 띠 위에 붙여 조금 더 멂
    if (!hit) return;
    // 네모 칸에 넣은 마디 번호(그 마디 번호와 같은 숫자)는 연습 번호가 아니다 — 마디 번호로 바로 갈 수 있으므로 빼서 목록을 짧게
    if (/^\d+$/.test(hit.text) && Math.abs(+hit.text - b.number) <= 1) return;
    // 한 단의 여러 줄·이어진 마디에 같은 글이 반복되면 한 번만 (8마디 안)
    if (out.some(o => o.idx === k || (o.text === hit.text && b.number - o.number <= 8 && b.number >= o.number))) return;
    const key = hit.text + '|' + b.number; if (seen.has(key)) return; seen.add(key);
    out.push({ idx: k, number: b.number, text: hit.text });
  });
  return out;
}

export async function analyzePdf(pdfjs, data) {
  const score = await loadScore(pdfjs, data);
  const first = score.isFull ? (score.lines.find(l => l.clef === 'perc') || score.lines[0]).id : null;
  const r = analyzeLine(score, first);
  return { ...r, partName: score.partName, title: score.title, pages: score.pages.length, numPages: score.numPages, maestroCount: score.maestroCount, lines: score.lines };
}
