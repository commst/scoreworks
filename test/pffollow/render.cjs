// node render.cjs <접두어> <출력 이름> [JSON 덮어쓰기 opts] [JSON 소리 설정]
const __SWR = process.env.SW_ROOT || '/home/claude';
const { chromium } = require('playwright'); const fs = require('fs');
const [pre, out, over = '{}', snd = '{}'] = process.argv.slice(2), SM = __SWR + '/samples/'; const t = '/tmp/pick-' + pre + '.pdf'; fs.copyFileSync(SM + fs.readdirSync(SM).find(f => f.startsWith(pre)), t);
(async () => { const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr).*/, r => r.abort());
  await p.goto('file://' + require('path').resolve('' + require('path').resolve(__dirname, '../../dist/index.html') + '')); await p.waitForFunction(() => window.__appReady === 'ok');
  await p.setInputFiles('#pdfInput', t);
  await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(800);
  await p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); });
  const on0 = await p.evaluate(() => { const st = window.__st; return st.lineIds.map(id => (st.lineCfg[id] || {}).role); });
  console.log('roles before', JSON.stringify(on0));
  if (!process.env.NOALL) { await p.click('#tab-lines').catch(() => {}); await p.click('#allOn'); await p.waitForTimeout(1500); }
  await p.evaluate(s => { const set = (id, v) => { const e = document.getElementById(id); if (!e) return; if (e.type === 'checkbox') e.checked = v; else e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }; for (const [k, v] of Object.entries(JSON.parse(s))) set(k, v); }, snd);
  if (process.env.TEMPO) await p.evaluate(js => { const st = window.__st, add = JSON.parse(js), rows = [...st.tempoRows].sort((a, b) => a.start - b.start);
    const at = n => { let r = rows[0]; for (const x of rows) if (x.start <= n) r = x; return r; };
    for (const { start, f } of add) { const r = at(start); const nr = { ...r, start, bpm: Math.round((r.bpm > 0 ? r.bpm : 100) * f), manual: true }; const i = st.tempoRows.findIndex(x => x.start === start); if (i >= 0) st.tempoRows[i] = nr; else st.tempoRows.push(nr); }
    for (const r of rows) if (!add.some(a => a.start === r.start)) { const prev = add.filter(a => a.start < r.start).pop(); if (prev) r.bpm = Math.round(r.bpm * prev.f); } }, process.env.TEMPO);
  if (process.env.INFO) { const info = await p.evaluate(() => { const st = window.__st; const ev0 = st.bars[0].events[0];
    return { keys: ev0 ? Object.keys(ev0) : [], roles: Object.fromEntries(st.lineIds.map(id => [id, (st.lineCfg[id] || {}).role])), names: st.lineIds.map(id => String(id)),
      bars: st.bars.map(b => ({ n: b.number, lines: [...new Set(b.events.filter(e => !e.rest && !e.isRest && e.kind !== 'rest').map(e => e.line))], ...(b.fermata ? { f: 1 } : {}) })), tempo: st.tempoRows }; });
    fs.writeFileSync(out + '.info.json', JSON.stringify(info)); console.log('info keys', info.keys.join(',')); }
  if (process.env.SOLO) await p.evaluate(ix => { const st = window.__st; st.solo = new Set(ix.split(',').map(i => String(st.lineIds[+i]))); console.log('solo', [...st.solo].join(',')); }, process.env.SOLO);
  if (process.env.NAMES) console.log('names', JSON.stringify(await p.evaluate(() => window.__st.lineList.map(l => [l.id, l.name || l.label || l.title || '', Object.keys(l).join('/')]))));
  const t0 = Date.now();
  const r = await p.evaluate(o => window.__pf.build(JSON.parse(o)), over);
  fs.writeFileSync(out + '.wav', Buffer.from(r.b64, 'base64')); fs.writeFileSync(out + '.json', JSON.stringify({ barTimes: r.barTimes, total: r.total }));
  console.log('ok', out, r.barTimes.length, 'bars', r.total.toFixed(1), 's', ((Date.now() - t0) / 1000).toFixed(1), 's build');
  await b.close(); })();
