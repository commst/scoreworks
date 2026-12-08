const __SWR = process.env.SW_ROOT || '/home/claude';
// 타악 줄 마디별 소리(앱 percSndMap과 같은 계산 — 악보 글자만, 줄 설정 segs 없음)를 판(커밋)별로 보기
// REV=<커밋> node test/_psnd.mjs <접두어> <줄,줄…>   (REV 없으면 지금 작업본) → 줄마다 '마디범위 R=소리 L=소리' 구간
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'; import fs from 'fs'; import { execSync } from 'child_process';
import { loadScoreCached } from './cmp/opcache.mjs';
const REV = process.env.REV || '';
const git = p => execSync(`git show ${REV}:${p}`, { cwd: new URL('..', import.meta.url).pathname, maxBuffer: 1e8 }).toString();
let parserPath = '../src/score-parser.js', src;
if (REV) {
  const d = `${__SWR}/rev/${REV}`; fs.mkdirSync(d, { recursive: true });
  if (!fs.existsSync(d + '/score-parser.js')) { fs.writeFileSync(d + '/score-parser.js', git('src/score-parser.js')); for (const f of ['outline-glyphs.js', 'outline-templates.js']) fs.writeFileSync(d + '/' + f, git('src/' + f)); }
  parserPath = d + '/score-parser.js'; src = git('src/index.template.html');
} else src = fs.readFileSync(new URL('../src/index.template.html', import.meta.url), 'utf8');
const P = await import(process.env.PARSER || parserPath);
const sl = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error('못 찾음: ' + a); return src.slice(i, j); };
const state = { lineCfg: {}, lineList: [] }, cfgKey = id => id == null ? 'p' : String(id);
const code = sl('const PERC_NAME = ', 'const sndName') + sl('function percDefaults(', 'function defaultCfg(') + '; return { percSndMap, percDefaults };';
const { percSndMap, percDefaults } = new Function('state', 'cfgKey', code)(state, cfgKey);
const [pre0, lines] = process.argv.slice(2), S = process.env.SAMPLES || __SWR + '/samples';
const PRES = pre0 === 'ALL' ? fs.readFileSync(new URL('./cmp/samples5.txt', import.meta.url), 'utf8').split('\n').filter(x => x && !x.startsWith('#')) : [pre0];
const PERC_NAME_RE = new Function(sl('const PERC_NAME = ', '\n') + '; return PERC_NAME;')();
for (const pre of PRES) {
const fn = fs.readdirSync(S).find(x => x.startsWith(pre) && x.endsWith('.pdf')); if (!fn) continue; const f = S + '/' + fn;
let sc; try { sc = process.env.NOCACHE ? await P.loadScore(pdfjs, new Uint8Array(fs.readFileSync(f))) : await loadScoreCached(P, pdfjs, f); } catch (e) { console.log('== ' + pre + ' 못 읽음'); continue; }
const LS = lines ? lines.split(',').map(Number) : (sc.lines.length ? sc.lines.map((l, i) => i).filter(i => sc.lines[i].clef !== 'pitched' || PERC_NAME_RE.test(sc.lines[i].label || '')) : (PERC_NAME_RE.test((sc.partName || '') + ' ' + fn.replace(/^[0-9a-f]{8}-/, '')) ? [0] : []));
for (const li of LS) {
  const label = sc.lines.length ? sc.lines[li].label : (sc.partName || fn.replace(/^[0-9a-f]{8}-/, '')); const key = cfgKey(li);
  state.lineCfg[key] = { role: 'perc' }; state.lineList = [{ id: li, label }];
  const r = P.analyzeLine(sc, sc.lines.length ? li : null), def = percDefaults(label), m = percSndMap(key, r) || new Map();
  const segs = []; let cur = null;
  r.bars.forEach(b => {
    const evs = b.events.filter(e => e.voice === 'R' || e.voice === 'L'); if (!evs.length) return;
    const s = [...new Set(evs.map(e => (m.get(e) || (e.voice === 'R' ? def[0] : def[1])) + (e.voice === 'L' ? '_L' : '')))].sort().join(' ');
    if (cur && cur.s === s) cur.to = b.number; else segs.push(cur = { from: b.number, to: b.number, s });
  });
  if (!m.size && !process.env.ALLLINES) continue;
  console.log(`== ${pre} 줄 ${li} ${label} (기본 ${def.join('/')})`);
  for (const g of segs) console.log(`  ${g.from}-${g.to}: ${g.s}`);
  if (process.env.WORDS) for (const w of r.marks.words || []) { const b = r.bars[Math.floor(w.p0)]; console.log('   W', b ? b.number : '?', JSON.stringify(w.text)); }
}
}
