const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 397번: '보기'에서 고른 악기(하나·여럿)만 인쇄 모양으로 연주모드 + 설정 창 '내 악기' 따로 고르기(안 골라도 그대로)
// node test/pwperform9.cjs [총보 접두어=9203ad49] [그림 접두어]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [preS = '9203ad49', shot = ''] = process.argv.slice(2), SM = __SWR + '/samples/';
const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
async function open(b, ctxo, pre, perf, mine) {
  const ctx = await b.newContext({ ...ctxo }); const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => { p.errs.push(e.message); console.log('ERR', e.message); }); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.addInitScript(([o, m]) => { window.__pfNoFs = 1; localStorage.setItem('hapju-tips-test', '1'); if (!sessionStorage.getItem('pf9')) { sessionStorage.setItem('pf9', '1'); localStorage.setItem('hapju-perform', JSON.stringify(o)); if (m) localStorage.setItem('hapju-mine', JSON.stringify(m)); } }, [perf, mine || null]);
  await p.goto('file://' + path.resolve('dist/index.html')); await p.waitForFunction(() => window.__appReady === 'ok');
  await p.setInputFiles('#pdfInput', pick(pre));
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(800);
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  return p;
}
const enter = async p => { await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.on && window.__pf.PF.V && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 90000 }); await p.waitForTimeout(500); };
const exit = p => p.evaluate(() => window.__pf.exit(true));
// '보기' 창에서 악기 고르기(이름 일부) — 빈 목록이면 총보 전체
const choose = async (p, names) => {
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  if (await p.evaluate(() => document.getElementById('svPartPop').hidden)) await p.click('#svPartBtn');
  await p.waitForTimeout(200);
  const labs = await p.evaluate(() => [...document.querySelectorAll('#svPartPop label')].map(l => l.textContent.trim()));
  // 먼저 모두 끄기
  for (const t of labs) { const on = await p.evaluate(t => { const l = [...document.querySelectorAll('#svPartPop label')].find(x => x.textContent.trim() === t); return l && l.querySelector('input').checked; }, t); if (on) { await p.evaluate(t => [...document.querySelectorAll('#svPartPop label')].find(x => x.textContent.trim() === t).querySelector('input').click(), t); await p.waitForTimeout(300); } }
  const got = [];
  for (const n of names) { const t = labs.find(x => x === n) || labs.find(x => x.includes(n)); if (!t || got.includes(t)) continue; got.push(t); await p.evaluate(t => [...document.querySelectorAll('#svPartPop label')].find(x => x.textContent.trim() === t).querySelector('input').click(), t); await p.waitForTimeout(400); }
  await p.keyboard.press('Escape'); await p.waitForTimeout(600); return got;
};
const st = p => p.evaluate(() => { const P = window.__pf.PF, V = P.V; return { kind: V && V.kind, key: V && V.key, keys: V && V.keys, name: V && V.name, look: P.look, pages: P.pages.length, rects: V ? V.rects.filter(Boolean).length : 0, my: window.__pf.myKeys(), title: document.getElementById('pfTitle').textContent, myS: !document.getElementById('pfMyS').hidden, myV: document.getElementById('pfMy').value, myN: document.getElementById('pfMyNote').textContent, lookIn: [...document.querySelectorAll('#pfLook input')].map(i => i.value + (i.checked ? '*' : '')) }; });
const setPos = (p, n) => p.evaluate(n => { const o = window.__pf.order(), i = o.findIndex(k => window.__st.bars[k].number === n); window.__pf.setPos(i, 0.1); return i; }, n);
(async () => {
  const b = await chromium.launch();
  // ── 내 악기 설정 없음 · 아이패드 가로
  let p = await open(b, { viewport: { width: 1180, height: 820 } }, preS, { v: 2, src: 'beat' });
  const nLines = await p.evaluate(() => window.__st.lineIds.length);
  const names = await p.evaluate(() => window.__pf.looks().filter(x => x.kind === 'prn').map(x => x.name));
  console.log('줄', nLines, names.join(', '));
  // 1) 총보 전체 → 총보
  await enter(p); let s = await st(p);
  ok(s.kind === 'score' && s.look === 'score', `'보기' 총보 전체 → 연주모드 총보(${s.kind})`);
  ok(s.myS && s.myV === '' && /고르면 합주에서/.test(s.myN) && s.my === null, `내 악기: 고르지 않음(쉼 표시 없음 — ${JSON.stringify(s.my)}) — ${s.myN}`);
  await exit(p);
  // 2) 악기 하나(대금)
  let got = await choose(p, ['대금']); console.log('고름', got);
  await enter(p); s = await st(p);
  ok(s.kind === 'prn' && !s.keys && s.name === '대금' && s.look === 'prn:대금', `악기 하나(대금) → 대금만 인쇄 모양(${s.look}, ${s.pages}쪽)`);
  ok(s.myV === s.key && JSON.stringify(s.my) === JSON.stringify([s.key]), `악기 하나를 보면 내 악기 자동 = 그 악기(${s.myV})`);
  await exit(p);
  // 3) 악기 셋
  const three = ['대금', '피리', '해금'];
  got = await choose(p, three); console.log('고름', got);
  await enter(p); s = await st(p);
  const want = await p.evaluate(() => window.__st.lineIds.length);
  ok(s.kind === 'prn' && s.keys && s.keys.length === three.length && s.look.startsWith('prns:'), `악기 ${three.length}개(${three.join('·')}) → 고른 악기만 인쇄 모양(${s.name}, ${s.pages}쪽)`);
  ok(/고른 악기만|·/.test(s.title) && s.lookIn.some(v => v.startsWith('prns:') && v.endsWith('*')), `제목 '${s.title}', 설정 '보는 악보'에 고른 악기만(켜짐) — ${s.lookIn.join(' ')}`);
  ok(s.my === null && s.myV === '', `여러 악기 + 내 악기 없음 → 고르지 않음(${JSON.stringify(s.my)})`);
  // 마디 자리: 모든 마디, 한 단 = 고른 오선 모두
  const rr = await p.evaluate(() => { const V = window.__pf.PF.V, out = { n: V.rects.filter(Boolean).length, all: window.__st.bars.length, h1: 0 }; const k = V.rects.findIndex(Boolean), r = V.rects[k]; out.h1 = r.y1 - r.y0; out.sh = r.sh; out.items = V.lay.pages[r.page].filter(it => it.sys === r.sys && !it.head && !it.mark).length; return out; });
  ok(rr.n === rr.all && rr.items === three.length && rr.h1 > rr.sh * 3, `마디 자리 ${rr.n}/${rr.all}, 첫 단 띠 ${rr.items}개를 한 칸으로(높이 ${Math.round(rr.h1)} > 오선 ${Math.round(rr.sh)}×3)`);
  // 지금 마디 회색
  await setPos(p, 20); await p.waitForTimeout(900);
  const h = await p.evaluate(() => { const e = document.getElementById('pfHl'), a = e.getBoundingClientRect(); return { on: !e.hidden && a.width > 4, h: a.height, pg: document.getElementById('pfPg').textContent }; });
  ok(h.on && h.h > 40, `20마디 회색(높이 ${Math.round(h.h)}, ${h.pg})`);
  // 쉬는 마디 표시: 내 악기 없음 → 없음
  ok(await p.evaluate(() => !window.__pf.PF.rest && document.getElementById('pfRest').hidden), '내 악기 없음 → 쉼 표시 없음');
  // 4) 내 악기 고르기 → 대금(13마디부터) — 1마디에서 쉼 표시
  const dk = await p.evaluate(() => [...document.getElementById('pfMy').options].find(o => /대금/.test(o.text)).value);
  await p.evaluate(() => window.__pf.setOpen(true)); await p.waitForTimeout(300);
  if (shot) await p.screenshot({ path: shot + '_set.png' });
  await p.selectOption('#pfMy', dk); await p.waitForTimeout(300);
  s = await st(p); ok(JSON.stringify(s.my) === JSON.stringify([dk]) && /대금/.test(s.myN), `설정 '내 악기' → 대금(${s.myN})`);
  const hearTop = await p.evaluate(() => [...document.querySelectorAll('#pfHear label')].map(l => l.textContent).find(t => /내 악기/.test(t)) || '');
  ok(/대금/.test(hearTop), `'혼자 연습' 맨 위도 내 악기(${hearTop.slice(0, 30)})`);
  await p.evaluate(() => window.__pf.setOpen(false)); await setPos(p, 1); await p.waitForTimeout(600);
  const rs = await p.evaluate(() => ({ r: window.__pf.PF.rest, t: document.getElementById('pfRest').textContent }));
  ok(rs.r && rs.r.i > 0 && /13마디부터/.test(rs.t), `1마디: '${rs.t}'`);
  if (shot) { await p.evaluate(() => { document.getElementById('pf').classList.add('pf-bars'); clearTimeout(window.__pf.PF.hideT); }); await p.screenshot({ path: shot + '_multi.png' }); }
  // 확대 '크게'(단 띠) · 다시 쪽 맞춤
  await p.evaluate(() => window.__pf.zoom('sys', 1.5)); await p.waitForTimeout(900);
  const zz = await p.evaluate(() => { const Z = window.__pf.PF.Z; return Z ? Z.items.length : 0; });
  ok(zz > 0, `확대 '크게' → 단 띠 ${zz}개`);
  await p.evaluate(() => window.__pf.zoom('page')); await p.waitForTimeout(500);
  // 메모
  await setPos(p, 20); await p.waitForTimeout(500);
  // 설정: 내 악기 '고르지 않음'으로 되돌림 → 기억
  await p.evaluate(() => { const e = document.getElementById('pfMy'); e.value = ''; e.dispatchEvent(new Event('change')); }); await p.waitForTimeout(200);
  s = await st(p); ok(s.my === null, '내 악기 → 고르지 않음(다시)');
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('hapju-perform')).myBy);
  ok(saved && Object.values(saved).includes(''), `악보마다 기억(${JSON.stringify(saved)})`);
  // 설정에서 '악기 하나만'으로 바꾸기 → 다시 '고른 악기만'
  await p.evaluate(() => window.__pf.look('prn:해금')); await p.waitForTimeout(1500); s = await st(p);
  ok(s.kind === 'prn' && s.name === '해금' && !s.keys, `설정에서 악기 하나만(해금)으로 바꿈(${s.look})`);
  const mv = s.lookIn.find(v => v.startsWith('prns:'));
  await p.evaluate(v => window.__pf.look(v), mv.replace('*', '')); await p.waitForTimeout(1500); s = await st(p);
  ok(s.keys && s.keys.length === three.length, `다시 '고른 악기만'(${s.name})`);
  await exit(p);
  // 5) 다시 총보 전체로 → 총보
  await choose(p, []); await enter(p); s = await st(p);
  ok(s.kind === 'score', `'보기'를 총보 전체로 → 연주모드 총보(${s.kind})`);
  await exit(p);
  ok(!p.errs.length, '오류 없음 ' + p.errs.join(' / '));
  await p.context().close();
  // ── 내 악기(대금)를 앱에 정해 둔 기기: 보기는 대금만(355) → 연주모드 대금, 여러 악기에 대금이 들면 내 악기 자동 = 대금
  p = await open(b, { viewport: { width: 1180, height: 820 } }, preS, { v: 2, src: 'beat' }, { inst: 'daegeum', view: true });
  await enter(p); s = await st(p);
  ok(s.kind === 'prn' && s.name === '대금' && JSON.stringify(s.my) === JSON.stringify([s.key]), `내 악기 대금 → 보기 대금만 → 연주모드 대금(${s.look})`);
  await exit(p);
  got = await choose(p, ['대금', '해금']); await enter(p); s = await st(p);
  ok(s.keys && s.keys.length === 2 && s.my && s.my.length === 1 && /대금/.test(s.myN), `대금·해금 → 내 악기 자동 대금(${s.myN})`);
  await exit(p);
  ok(!p.errs.length, '오류 없음 ' + p.errs.join(' / '));
  await b.close();
  console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
