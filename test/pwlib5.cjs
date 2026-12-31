// 406번 시험: 보관함 곡 폴더 읽기(libParse) — 실제로 올린 모양(파일을 곡 폴더에 모두 둠, 폴더 이름과 파일 앞머리가 다름, 총보 없는 곡, 보관용 하위 폴더)
// 파일 이름은 만든 예(실제 곡 이름 아님). NODE_PATH=<npm-tools>/node_modules node test/pwlib5.cjs [dist/index.html]
const { chromium } = require('playwright'); const path = require('path');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const html = path.resolve(process.argv[2] || 'dist/index.html');
const T = (folder, names) => names.map((n, i) => ({ path: folder + '/' + n, type: 'blob', sha: (folder + n).length.toString(16).padStart(40, String(i % 10)), size: 1000 + i }));
const tree = [{ path: 'README.md', type: 'blob', sha: 'r'.repeat(40), size: 10 }].concat(
  T('Moonrise (우리앙상블)', ['MOONRISE - Full Score.pdf', 'MOONRISE - 가야금.pdf', 'MOONRISE - 대금.pdf', 'MOONRISE - Piano.pdf']),
  T('기적 (miracle)', ['기적 - 20230105 - Parts(피리, 태평소 합본).pdf', '기적 - Full Score.pdf', '기적 - 대금.pdf', '기적 - 가야금 part1 HJ편집.pdf']),
  T('설장구 협주곡 봄비', ['보관(원본)/봄비-가야금.pdf', '봄비 - Full Score.pdf', '봄비 - 가야금1(HJ 편집).pdf', '봄비 - 설장구.pdf']),
  T('새아리랑', ['새아리랑 - 가야금.pdf', '새아리랑 - 총보-(F)_V5-가야금.pdf', '새아리랑 - 총보.pdf', '새아리랑 - 대금.pdf']),
  T('봄노래', ['봄노래 - 대금.pdf', '봄노래 - 해금.pdf', '봄노래 - 피리.pdf']),
  T('아리랑', ['아리랑.pdf', '아리랑 - 대금.pdf']),
  T('물결', ['물결_총보.pdf', '파트보/물결_대금.pdf', '파트보/물결_장구.pdf']),
  T('한 곡', ['한 곡 악보.pdf']),
  T('설장구 협주곡 단비', ['단비 - Full Score.pdf', '단비 - 설장구 반주.pdf', '단비 - 대금.pdf']),
  T('대금 이중주', ['대금 1.pdf', '대금 2.pdf', '대금 솔로.pdf']),
  T('환상곡', ['환상곡 - Full Score.pdf', '환상곡 - 대금 1_4부.pdf', '환상곡 - 대금 2_4부.pdf', '환상곡 - 03 해금.pdf']),
  T('종소리', ['종소리 - Full Score.pdf', '종소리 - Bell.pdf', '종소리 - OPEN SYMBAL.pdf']));
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(u => u.protocol === 'https:', r => r.abort());
  await p.goto('file://' + html); await p.waitForFunction(() => window.__libT && window.__libT.parse, null, { timeout: 20000 });
  const R = await p.evaluate(t => window.__libT.parse(t), tree), S = f => R.find(x => x.folder === f) || { full: '?', parts: [] }, inst = f => S(f).parts.map(x => x.split('|')[0]);
  ok(!R.some(x => x.folder === 'README.md'), '맨 위 README는 곡이 아님');
  ok(S('Moonrise (우리앙상블)').full === 'MOONRISE - Full Score.pdf' && inst('Moonrise (우리앙상블)').join(',') === '가야금,대금,Piano', '폴더 이름과 파일 앞머리가 달라도 악기 이름만(앞 MOONRISE 뗌) ' + inst('Moonrise (우리앙상블)'));
  ok(inst('기적 (miracle)').includes('대금') && inst('기적 (miracle)').includes('피리 태평소 합본') && inst('기적 (miracle)').includes('가야금 part1 HJ편집'), '앞 곡 이름 낱말·날짜 숫자 뗌, 둘레 괄호 뗌 ' + inst('기적 (miracle)'));
  ok(inst('설장구 협주곡 봄비').join(',') === '가야금1(HJ 편집),설장구', '보관(원본)/ 폴더는 건너뜀 · 끝 괄호 그대로 · 폴더 낱말과 같은 악기(설장구)는 남김 ' + inst('설장구 협주곡 봄비'));
  ok(S('새아리랑').full === '새아리랑 - 총보.pdf' && inst('새아리랑').includes('총보 (F) V5 가야금'), '총보 이름이 둘이면 곡 이름 + 총보뿐인 것 ' + S('새아리랑').full);
  ok(S('봄노래').full === '' && inst('봄노래').length === 3, '총보라는 이름이 없고 파일이 여럿 = 파트보만(가장 큰 파일을 총보로 보지 않음) ' + JSON.stringify(S('봄노래')));
  ok(S('아리랑').full === '아리랑.pdf' && inst('아리랑').join(',') === '대금', '이름이 곡 이름뿐인 파일 = 총보');
  ok(S('물결').full === '물결_총보.pdf' && inst('물결').join(',') === '대금,장구', '예전 규칙(파트보/ 폴더) 그대로');
  ok(S('한 곡').full === '한 곡 악보.pdf' && !S('한 곡').parts.length, '파일 하나뿐 = 총보');
  ok(inst('설장구 협주곡 단비').includes('설장구 반주'), '폴더 낱말이라도 악기 이름(설장구)은 떼지 않음 ' + inst('설장구 협주곡 단비'));
  ok(S('대금 이중주').full === '' && inst('대금 이중주').join(',') === '대금 1,대금 2,대금 솔로', '파일들 첫 낱말이 악기 이름이면 떼지 않음 ' + inst('대금 이중주'));
  ok(inst('환상곡').slice().sort().join(',') === '대금 1 4부,대금 2 4부,해금', '450번: 몇째 파트인지(대금 1·2)는 남기고 순서 번호(03)는 뺌 ' + inst('환상곡'));
  ok(S('종소리').parts.every(x => /\|perc$/.test(x)), 'Bell·OPEN SYMBAL은 타악 ' + S('종소리').parts);
  ok(!errs.length, '페이지 오류 0 ' + errs.slice(0, 2).join(' | '));
  await b.close(); console.log(fails ? 'FAILS ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
