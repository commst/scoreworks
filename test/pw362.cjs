const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 362번 시험(사용자 12-25 지적 + 12-25 재점검 버그): ① 따라가기 — 단이 악보 칸보다 높으면 보던 높이(아래 악기 줄)를 지키고, 껐다 켜면 바로 그 높이로
// ② 알림은 겹쳐 뜨고(악보를 밀지 않음) 몇 초 뒤 사라짐, 고르는 중 안내는 남음 ③ 곡을 바꾼 직후 자동 저장이 새 곡 범위를 1~8로 덮어쓰지 않음
// ④ 멈춘 채 편집 창을 열고 닫아 다시 그린 악보 폭이 바뀌어도 노란 칸이 지금 마디 위
// NODE_PATH=/opt/npm-tools/node_modules node test/pw362.cjs [index.html]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const HTML = 'file://' + path.resolve(process.argv[2] || __dirname + '/../dist/index.html'), SM = __SWR + '/samples/', VRV = __SWR + '/work/vrv/node_modules/verovio/dist/';
const pick = pre => { const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t); return t; };
const A = pick(process.env.PRE || 'e8f58449'), B = pick(process.env.PRE2 || '61c75dd1');   // 남도아리랑(총보 한 단이 한 쪽) · 소나기(355마디)
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' ' + x : '')); };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'], ignoreDefaultArgs: ['--hide-scrollbars'] });   // ⑤: 윈도우 크롬처럼 스크롤 막대가 자리를 차지하게
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.goto(HTML); await p.waitForFunction(() => window.__appReady === 'ok');
  const loadA = async f => { await p.setInputFiles('#pdfInput', f); await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent) && !document.body.classList.contains('welcome'), null, { timeout: 180000 }); await p.waitForTimeout(1500); };
  await loadA(A);
  await p.evaluate(() => { for (const r of window.__st.tempoRows) if (!(r.bpm > 0)) r.bpm = 80; const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  await p.evaluate(() => document.getElementById('viewScore').click()); await p.waitForTimeout(3000);
  const W = '#svWrap', st = (W) => p.evaluate((W) => { const w = document.querySelector(W), hl = w.querySelector('.sv-hl'), wb = w.getBoundingClientRect(), hb = hl && !hl.hidden ? hl.getBoundingClientRect() : null; return { bar: hl ? hl.textContent : '', st: Math.round(w.scrollTop), off: hb ? Math.round(wb.top - hb.top) : null, h: hb ? Math.round(hb.height) : 0, ch: w.clientHeight }; }, W);

  // ② 알림: 겹쳐 뜨고 악보를 밀지 않음, 고르는 중 안내는 남고, 다른 알림은 몇 초 뒤 사라짐
  const top0 = await p.evaluate(() => document.getElementById('svWrap').getBoundingClientRect().top);
  await p.click('#abPick'); await p.waitForTimeout(300);
  const t1 = await p.evaluate(() => ({ top: document.getElementById('svWrap').getBoundingClientRect().top, pos: getComputedStyle(document.getElementById('msg')).position, vis: !document.getElementById('msg').hidden }));
  ok('알림이 겹쳐 뜨고 악보 칸이 밀리지 않음', t1.vis && t1.pos === 'fixed' && Math.abs(t1.top - top0) < 1, JSON.stringify({ top0, ...t1 }));
  await p.waitForTimeout(9000);
  ok('고르는 중 안내(첫 마디 A)는 9초 뒤에도 남음', await p.evaluate(() => !document.getElementById('msg').hidden && /첫 마디/.test(document.getElementById('msg').textContent)));
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  await p.evaluate(() => window.__showMsg('시험 알림'));
  ok('보통 알림은 보임', await p.evaluate(() => !document.getElementById('msg').hidden));
  await p.waitForTimeout(6000);
  ok('보통 알림은 몇 초 뒤 저절로 사라짐(글은 남김)', await p.evaluate(() => document.getElementById('msg').hidden && document.getElementById('msg').textContent === '시험 알림'));

  // ① 따라가기: 높은 단(한 쪽 = 한 단)에서 아래쪽 악기를 보고 있으면 다음 단으로 넘어가도 그 높이
  await p.evaluate(() => { const f = document.getElementById('from'); f.value = 3; f.dispatchEvent(new Event('change', { bubbles: true })); document.getElementById('playBtn').click(); });
  await p.waitForFunction(() => window.__st.playing && !/카운트|만드는/.test(document.getElementById('nowText').textContent), null, { timeout: 180000 }); await p.waitForTimeout(1500);
  let s0 = await st(W);
  ok('단이 악보 칸보다 높음(시험 전제)', s0.h > s0.ch + 100, JSON.stringify(s0));
  await p.evaluate(([W, d]) => { document.querySelector(W).scrollTop += d; }, [W, Math.round(s0.h * 0.6)]); await p.waitForTimeout(300);
  const sA = await st(W); let sB = sA, moved = false;
  for (let i = 0; i < 60; i++) { await p.waitForTimeout(500); const s = await st(W); if (s.st !== sA.st && s.bar !== sA.bar) { sB = s; moved = true; break; } }
  ok('다음 단으로 넘어가도 보던 높이(아래 악기 줄)를 지킴', moved && Math.abs(sB.off - sA.off) < 40, JSON.stringify({ sA, sB }));
  await p.evaluate(() => document.getElementById('svFollow').click());
  await p.evaluate((W) => { const w = document.querySelector(W); w.scrollTop = w.scrollHeight * 0.7; }, W); await p.waitForTimeout(1200);
  await p.evaluate(() => document.getElementById('svFollow').click()); await p.waitForTimeout(400);
  const sC = await st(W);
  ok('따라가기를 다시 켜면 바로(다음 마디를 기다리지 않고) 지금 마디·보던 높이로', sC.off != null && sC.off > -50 && sC.off < sC.h && Math.abs(sC.off - sA.off) < 60, JSON.stringify(sC));
  await p.evaluate(() => document.getElementById('playBtn').click()); await p.waitForTimeout(300);   // 일시정지

  // ⑤ 메모 단추 줄(사용자 12-25 화면): 세로 스크롤 막대가 자리를 차지하는 창(윈도우 크롬)에서 줄 끝 마디에 메모를 써도 단추 줄이 한 줄이고 글 칸을 가리지 않음
  await p.addStyleTag({ content: 'html { overflow-y: scroll !important; } ::-webkit-scrollbar { width: 16px; background: #888; }' }); await p.waitForTimeout(300);
  const sb = await p.evaluate(() => innerWidth - document.documentElement.clientWidth);
  await p.evaluate(() => window.__memo.edit(6)); await p.waitForTimeout(800); await p.keyboard.type('여기서 조금 빠르게 연주'); await p.waitForTimeout(300);
  const mf = await p.evaluate(() => { const t = document.querySelector('.sv-memo.editing'), f = document.querySelector('.memo-fmt'); if (!t || !f) return null; const a = t.getBoundingClientRect(), c = f.getBoundingClientRect(); return { sb: innerWidth - document.documentElement.clientWidth, fh: Math.round(c.height), right: Math.round(c.right), vw: document.documentElement.clientWidth, ov: Math.max(0, Math.min(a.right, c.right) - Math.max(a.left, c.left)) * Math.max(0, Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top)) }; });
  ok('줄 끝 마디 메모: 단추 줄이 한 줄, 스크롤 막대 안쪽, 글 칸을 가리지 않음', sb > 0 && mf && mf.fh < 52 && mf.right <= mf.vw && mf.ov === 0, JSON.stringify(mf));
  await p.keyboard.press('Enter'); await p.waitForTimeout(300);

  // ⑥ 악기를 고른 인쇄 모양(쪽 카드 안 띠): 곡 중반 이후에도 따라가기가 지금 마디로(예전에는 카드 안 자리로 재 첫 쪽 근처로 감)
  await p.evaluate(() => { const s = document.getElementById('svPartSel'); s.value = s.options[3].value; s.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(4000);
  ok('인쇄 모양(쪽 카드)으로 보는 중(시험 전제)', await p.evaluate(() => !!document.querySelector('#svWrap .sv-prn-page .sv-strip')));
  await p.evaluate(() => { const f = document.getElementById('from'); f.value = 100; f.dispatchEvent(new Event('change', { bubbles: true })); document.getElementById('playBtn').click(); });
  await p.waitForFunction(() => window.__st.playing && !/카운트|만드는/.test(document.getElementById('nowText').textContent), null, { timeout: 180000 }); await p.waitForTimeout(2500);
  const sP = await st(W);
  ok('인쇄 모양 100마디쯤: 노란 칸이 악보 칸 안에 보임', /^10\d마디/.test(sP.bar) && sP.off != null && -sP.off >= 0 && -sP.off < sP.ch, JSON.stringify(sP));
  await p.evaluate(() => document.getElementById('svFollow').click()); await p.evaluate((W) => { document.querySelector(W).scrollTop = 0; }, W); await p.waitForTimeout(800);
  await p.evaluate(() => document.getElementById('svFollow').click()); await p.waitForTimeout(500);
  const sQ = await st(W);
  ok('인쇄 모양: 껐다 켜면 첫 쪽이 아니라 지금 마디로', sQ.off != null && -sQ.off >= 0 && -sQ.off < sQ.ch && sQ.st > 1000, JSON.stringify(sQ));
  await p.evaluate(() => { document.getElementById('playBtn').click(); const s = document.getElementById('svPartSel'); s.value = ''; s.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(1500);

  // ④ 다시 그린 악보: 멈춘 채 편집 창을 열고 닫아도 노란 칸이 지금 마디 위
  await p.evaluate(() => document.getElementById('viewRec').click());
  await p.waitForFunction(() => document.querySelector('.rec-chunk svg'), null, { timeout: 120000 }); await p.waitForTimeout(2500);
  await p.evaluate(() => window.__barClick(4)); await p.waitForFunction(() => window.__st.playing && !/카운트|만드는/.test(document.getElementById('nowText').textContent), null, { timeout: 120000 }); await p.waitForTimeout(400);
  await p.evaluate(() => document.getElementById('playBtn').click()); await p.waitForTimeout(800);
  const hlOn = () => p.evaluate(() => { const hl = document.querySelector('#recWrap .sv-hl'), c = hl && hl.closest('.rec-chunk'); if (!hl || hl.hidden || !c) return null; const k = window.__st.bars.findIndex(x => x.number === parseInt(hl.textContent)); const ms = [...c.querySelectorAll('g.measure')], m = ms[k - (+c.dataset.from || 0)] || ms[k]; if (!m) return null; const a = hl.getBoundingClientRect(), r = m.getBoundingClientRect(); return { bar: hl.textContent, dl: Math.round(a.left - r.left), dw: Math.round(a.width - r.width) }; });
  await p.evaluate(() => document.getElementById('svEdit').click()); await p.waitForTimeout(2500);
  const nb = await p.evaluate(() => { const n = document.querySelector('.rec-chunk g.note'); const r = n.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await p.mouse.click(nb.x, nb.y); await p.waitForTimeout(1500);
  const h1 = await hlOn();
  ok('편집 창이 열려 폭이 바뀌어도 노란 칸이 지금 마디 위', h1 && Math.abs(h1.dl) < 12 && Math.abs(h1.dw) < 24, JSON.stringify(h1));
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.evaluate(() => document.getElementById('svPractice').click()); await p.mouse.move(640, 760); await p.waitForTimeout(3000);
  const h2 = await hlOn();
  ok('연습으로 돌아와도 노란 칸이 지금 마디 위', h2 && Math.abs(h2.dl) < 12 && Math.abs(h2.dw) < 24, JSON.stringify(h2));

  // ③ 재생 → 일시정지 → 바로 다른 곡: 새 곡 범위가 1~끝(예시 장단 1~8로 덮어쓰지 않음)
  await p.evaluate(() => document.getElementById('playBtn').click());
  await p.waitForFunction(() => window.__st.playing && !/카운트|만드는/.test(document.getElementById('nowText').textContent), null, { timeout: 120000 }); await p.waitForTimeout(500);
  await p.evaluate(() => document.getElementById('playBtn').click());
  await loadA(B); await p.waitForTimeout(2000);
  const r3 = await p.evaluate(() => ({ from: +document.getElementById('from').value, to: +document.getElementById('to').value, last: window.__st.bars[window.__st.bars.length - 1].number }));
  ok('곡을 바꾼 직후 자동 저장이 새 곡 범위를 덮어쓰지 않음', r3.from === 1 && r3.to === r3.last && r3.last > 100, JSON.stringify(r3));
  const saved = await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('hapju-settings:')).map(k => { try { const o = JSON.parse(localStorage.getItem(k)); return o && o.play ? [o.title || '', o.play.to] : null; } catch (e) { return null; } }).filter(Boolean));
  ok('저장된 설정 어디에도 예시 장단 범위(8마디)가 들어가지 않음', saved.every(([, to]) => to !== 8), JSON.stringify(saved));

  ok('페이지 오류 0', !errs.length, errs.slice(0, 2).join(' | '));
  await b.close(); console.log(fail ? `FAILED ${fail}` : 'ALL OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
