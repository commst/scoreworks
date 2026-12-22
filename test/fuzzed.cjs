const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리
// 336번: 편집 화면 무작위 조작 — 음 누르기·자판(높이·길이·넣기·지우기·되돌리기)·음표판 단추·보기 바꾸기·재생/멈춤을 섞어 오류(pageerror·console error)를 찾음
// NODE_PATH=$NPM_TOOLS/node_modules node test/fuzzed.cjs [씨앗] [횟수] [접두어] [phone]
const { chromium, devices } = require((process.env.NPM_TOOLS || '/opt/npm-tools') + '/node_modules/playwright');
const fs = require('fs'), path = require('path');
const seed = +(process.argv[2] || 1), N = +(process.argv[3] || 150), pre = process.argv[4] || '9203ad49', phone = process.argv[5] === 'phone';
const SM = __SWR + '/samples/', t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
const VRV = __SWR + '/work/vrv/node_modules/verovio/dist/', HTML = 'file://' + path.resolve(process.env.HTML || __dirname + '/../dist/index.html');
let s = seed; const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; const ri = n => Math.floor(rnd() * n);
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext(phone ? { ...devices['iPad Pro 11 landscape'] } : { viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage(); const errs = [], log = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message + ' @' + log.slice(-4).join(' > ') + ' | ' + (e.stack || '').split('\n').slice(1, 5).map(x => x.trim().replace(/file:.*index.html:/, 'L')).join(' ; ')));
  p.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|Failed to load resource|ERR_FAILED|MP3 인코더|lame|일꾼/.test(m.text())) errs.push('CONSOLE ' + m.text().slice(0, 300) + ' @' + log.slice(-4).join(' > ')); });
  p.on('dialog', d => d.accept());
  await p.addInitScript(() => { try { localStorage.setItem('hapju-tips-edit', '1'); localStorage.setItem('hapju-tips-test', '1'); window.__noPre = 1; } catch (e) {} });
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.goto(HTML); await p.waitForTimeout(800);
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 150000 });
  await p.waitForTimeout(800); await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  await p.click('#svEdit'); await p.waitForTimeout(500);
  await p.waitForFunction(() => { const s = window.__recState(); return s.chunks.length && s.chunks[s.chunks.length - 1][1] >= s.nbars; }, null, { timeout: 180000 });
  const ids = await p.evaluate(() => window.__ed.ids());
  const xml0 = process.env.CHECK ? await p.evaluate(() => window.__ed.xmlFile().replace(/<encoding-date>.*?<\/encoding-date>/, '')) : null, snap0 = process.env.CHECK ? await p.evaluate(() => window.__ed.edSnap()) : null;
  const safe = async (name, fn) => { log.push(name); try { await fn(); } catch (e) { if (!/Timeout|not visible|detached|intercepts|outside of the viewport|not enabled|disabled|Target closed/i.test(e.message)) errs.push('ACT ' + name + ': ' + e.message.split('\n')[0]); } };
  const keys = ['ArrowUp', 'ArrowDown', 'Control+ArrowUp', 'Control+ArrowDown', 'ArrowLeft', 'ArrowRight', 'Delete', 'Backspace', 'Control+z', 'Control+y', 'Control+Shift+z', 'Escape', 'n', 'KeyC', 'KeyD', 'KeyG', 'Shift+KeyE', '0', '3', '4', '5', '6', '7', 'Period', 't', 'Control+c', 'Control+v', 'Alt+ArrowUp', 'Alt+ArrowDown', 'Shift+ArrowRight', 'Shift+ArrowLeft', 'KeyV', 'Digit1', 'Digit2', 'KeyH', 'KeyX'];
  const acts = [
    ['selNote', async () => { const id = ids[ri(ids.length)]; await p.evaluate(id => window.__ed.select(id), id); await p.waitForTimeout(150); }, 14],
    ['clickNote', async () => { const id = ids[ri(ids.length)]; const q = await p.evaluate(id => { const g = document.querySelector(`#recWrap g.note[data-id^="${id}_"]`); if (!g) return null; g.scrollIntoView({ block: 'center' }); const r = (g.querySelector('.notehead') || g).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, id); if (q) { await p.waitForTimeout(150); await p.mouse.click(q.x, q.y); } await p.waitForTimeout(200); }, 8],
    ['key', async () => { const k = keys[ri(keys.length)]; log[log.length - 1] = 'key ' + k; await p.keyboard.press(k); await p.waitForTimeout(120); }, 30],
    ['palBtn', async () => { const n = await p.locator('#edPal button:visible').count(); if (!n) return; const i = ri(n); const l = p.locator('#edPal button:visible').nth(i); log[log.length - 1] = 'palBtn ' + ((await l.getAttribute('title')) || (await l.textContent()) || '').slice(0, 30); await l.click({ timeout: 1500 }); await p.waitForTimeout(250); }, 14],
    ['inspBtn', async () => { const n = await p.locator('#edInsp button:visible').count(); if (!n) return; const l = p.locator('#edInsp button:visible').nth(ri(n)); log[log.length - 1] = 'inspBtn ' + ((await l.getAttribute('title')) || (await l.textContent()) || '').slice(0, 30); await l.click({ timeout: 1500 }); await p.waitForTimeout(250); }, 8],
    ['staffClick', async () => { const r = await p.evaluate(() => { const ch = [...document.querySelectorAll('#recWrap .rec-chunk')].filter(c => { const b = c.getBoundingClientRect(); return b.bottom > 0 && b.top < innerHeight; }); const c = ch[Math.floor(Math.random() * ch.length)]; if (!c) return null; const b = c.getBoundingClientRect(); return { x: b.left + 40 + Math.random() * (b.width - 80), y: Math.max(b.top, 60) + Math.random() * (Math.min(b.bottom, innerHeight - 200) - Math.max(b.top, 60)) }; }); if (r) await p.mouse.click(r.x, r.y); await p.waitForTimeout(200); }, 8],
    ['drag', async () => { const id = ids[ri(ids.length)]; const q = await p.evaluate(id => { const g = document.querySelector(`#recWrap g.note[data-id^="${id}_"]`); if (!g) return null; g.scrollIntoView({ block: 'center' }); const r = (g.querySelector('.notehead') || g).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, id); if (!q) return; await p.waitForTimeout(100); await p.mouse.move(q.x, q.y); await p.mouse.down(); const dx = (rnd() - 0.5) * 80, dy = (rnd() - 0.5) * 40; for (let i = 1; i <= 4; i++) { await p.mouse.move(q.x + dx * i / 4, q.y + dy * i / 4); await p.waitForTimeout(40); } await p.mouse.up(); await p.waitForTimeout(300); }, 5],
    ['view', async () => { const v = ['#viewScore', '#viewRec', '#viewSide'][ri(3)]; log[log.length - 1] = 'view ' + v; await p.evaluate(v => { const e = document.querySelector(v); if (e) e.click(); }, v); await p.waitForTimeout(700); }, 4],
    ['play', async () => { await p.evaluate(() => document.getElementById('playBtn').click()); await p.waitForTimeout(600 + ri(1500)); }, 4],
    ['playOne', async () => { await p.keyboard.press('Space'); await p.waitForTimeout(400); }, 2],
    ['modeToggle', async () => { await p.evaluate(() => document.getElementById('svPractice').click()); await p.waitForTimeout(400); await p.evaluate(() => document.getElementById('svEdit').click()); await p.waitForTimeout(600); }, 2],
    ['xml', async () => { await p.evaluate(() => window.__ed.xmlFile().length); }, 2],
    ['judge', async () => { await p.evaluate(() => window.__ed.judge()); }, 2],
  ];
  const W = acts.reduce((a, x) => a + x[2], 0);
  for (let i = 0; i < N; i++) {
    let r = rnd() * W, a = acts[0]; for (const x of acts) { r -= x[2]; if (r < 0) { a = x; break; } }
    const u0 = process.env.CHECK ? await p.evaluate(() => [window.__ed.undoN(), window.__ed.edSnap(), window.__ed.xmlFile().replace(/<encoding-date>.*?<\/encoding-date>/, '')]) : null;
    await safe(a[0], a[1]);
    if (process.env.CHECK) { const fe = await p.evaluate(() => { const e = document.activeElement; return e && e !== document.body ? e.tagName + '#' + e.id + '.' + String(e.className).slice(0, 30) : ''; }); console.log('ACT', i, log[log.length - 1], 'undo', await p.evaluate(() => window.__ed.undoN()), 'focus', fe); }
    if (u0) { await p.waitForTimeout(150); const u1 = await p.evaluate(() => [window.__ed.undoN(), window.__ed.edSnap(), window.__ed.xmlFile().replace(/<encoding-date>.*?<\/encoding-date>/, '')]);
      if (u1[1] !== u0[1] && u1[0] <= u0[0] && !/Control\+z|Control\+y|Control\+Shift\+z|되돌리기/.test(log[log.length - 1])) console.log('NOUNDO-SNAP', i, log[log.length - 1], u0[0], u1[0]);
      if (u1[2] !== u0[2] && u1[1] === u0[1]) console.log('XML-WITHOUT-EDIT', i, log[log.length - 1], (() => { const A = u0[2].split('\n'), B = u1[2].split('\n'); let j = 0; while (A[j] === B[j]) j++; return (A[j] || '').trim().slice(0, 100) + ' | ' + (B[j] || '').trim().slice(0, 100); })()); }
    if (errs.length > 12) break;
  }
  await p.waitForTimeout(1500);
  if (process.env.CHECK) {
    await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    const xa = await p.evaluate(() => window.__ed.xmlFile().replace(/<encoding-date>.*?<\/encoding-date>/, ''));
    await p.waitForTimeout(1500);
    // 다시 열기: 같은 탭에서 파일 다시 고르기(시험 주의 — file:// 새로고침은 localStorage 앞 내용이 읽힐 수 있음)
    if (process.env.CHECK !== 'undo') { await p.setInputFiles('#pdfInput', t); await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 150000 }); await p.waitForTimeout(1500); }
    await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
    const xb = await p.evaluate(() => window.__ed.xmlFile().replace(/<encoding-date>.*?<\/encoding-date>/, ''));
    const dif = (a, b) => { const A = a.split('\n'), B = b.split('\n'); let i = 0; while (i < A.length && A[i] === B[i]) i++; return i >= A.length && A.length === B.length ? 'same' : ('line ' + i + ': ' + (A[i] || '').trim().slice(0, 120) + ' | ' + (B[i] || '').trim().slice(0, 120)); };
    console.log('CHECK edits changed xml:', xa !== xml0, ' reopen same as before:', dif(xa, xb));
    if (xa !== xb) errs.push('CHECK reopen differs ' + dif(xa, xb));
    if (process.env.CHECK !== 'undo') console.log('(다시 열면 되돌리기 기록이 비워짐 — 되돌리기 확인은 CHECK=undo)');
    else {
    // 모두 되돌리기: Ctrl+Z를 여러 번 → 처음과 같아야
    await p.click('#svEdit').catch(() => {}); await p.waitForTimeout(800);
    for (let i = 0; i < 400; i++) { await p.keyboard.press('Control+z'); if (i % 40 === 39) await p.waitForTimeout(300); }
    await p.waitForTimeout(1500);
    const xc = await p.evaluate(() => window.__ed.xmlFile().replace(/<encoding-date>.*?<\/encoding-date>/, ''));
    console.log('CHECK undo all back to start:', dif(xml0, xc), ' snap same:', (await p.evaluate(() => window.__ed.edSnap())) === snap0, (await p.evaluate(() => window.__ed.edSnap())).slice(0, 200));
    if (xc !== xml0) { await p.setInputFiles('#pdfInput', t); await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 150000 }); await p.waitForTimeout(1500);
      const xd = await p.evaluate(() => window.__ed.xmlFile().replace(/<encoding-date>.*?<\/encoding-date>/, '')); console.log('CHECK after undo + reopen:', dif(xml0, xd)); }
    if (xc !== xml0) errs.push('CHECK undo differs ' + dif(xml0, xc));
    }
  }
  const st = await p.evaluate(() => { try { return { sel: window.__ed.sel(), xml: window.__ed.xml(), playing: window.__st.playing }; } catch (e) { return 'ERR ' + e.message; } });
  console.log('state', JSON.stringify(st).slice(0, 300));
  console.log('log tail', log.slice(-10).join(' > '));
  for (const e of errs) console.log(e);
  console.log(`seed ${seed}: errors ${errs.length}`);
  await b.close(); process.exit(errs.length ? 1 : 0);
})();
