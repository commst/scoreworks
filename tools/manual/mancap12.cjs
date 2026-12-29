const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
// 사용설명서 그림 모두 다시 찍기(255번 — UI 다듬기 ⑦, 지금 화면 기준). 예전 mancap·mancap4~11을 하나로 모음(그것들은 옛 화면용)
// NODE_PATH=/opt/npm-tools/node_modules node tools/manual/mancap12.cjs          모두
// ONLY=03_main,40_review node tools/manual/mancap12.cjs                          일부만
//   글꼴: $SW_ROOT/work/fonts에서 npm i pretendard@1.3.9 @fontsource-variable/outfit · Verovio: $SW_ROOT/work/vrv에서 npm i verovio@6.4.1
//   샘플: 연변목가 총보 52271c34, 장고·목탁꽹과리·북 파트보 b36addce·952d391a·70437fac, Flowers of K 3193c459(빠르기 못 읽음),
//         프론티어 총보 9203ad49(겹쳐 보기 악보대로 고치기), 미락흘 총보 5b2e1f54(타악 구간별 소리), 남도아리랑 총보 e8f58449(편집 화면 46~48)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
fs.mkdirSync('/tmp/manual-pick', { recursive: true });
const SM = process.env.SAMPLES || __SWR + '/samples/', pick = (p, nice) => { const t = '/tmp/manual-pick/' + (nice || p) + '.pdf'; fs.copyFileSync(path.join(SM, fs.readdirSync(SM).find(f => f.startsWith(p))), t); return t; };
const O = path.resolve(__dirname, 'img') + '/', HTML = 'file://' + path.resolve(process.env.HTML || path.join(__dirname, '../../dist/index.html'));
const VRV = process.env.VRV || __SWR + '/work/vrv/node_modules/verovio/dist/', FONTS = __SWR + '/work/fonts/node_modules/';
const SCORE = '52271c34';   // 연변목가 총보
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean), want = (...n) => !ONLY.length || n.some(x => ONLY.includes(x));
async function setup(b, w, h, mobile) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: !!mobile, hasTouch: !!mobile, colorScheme: 'light', acceptDownloads: true, locale: 'ko-KR', permissions: ['microphone'] });
  const p = await ctx.newPage(); p.on('dialog', d => d.accept()); p.on('pageerror', e => console.log('PAGEERR', e.message, (e.stack || '').split('\n').slice(1, 4).join(' | ')));
  await p.addInitScript(() => { try { localStorage.setItem('hapju-tips-edit', '1'); } catch (e) {} });   // 편집 처음 안내 창은 따로 찍음
  await p.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/**', r => { const f = r.request().url().split('pdfjs-dist@4.10.38/')[1].replace('.min.mjs', '.mjs'); r.fulfill({ path: __SWR + '/web/node_modules/pdfjs-dist/' + f, contentType: 'text/javascript' }); });
  await p.route('https://cdn.jsdelivr.net/npm/verovio@*/dist/**', r => { const f = r.request().url().split('/dist/')[1]; r.fulfill({ path: VRV + f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.route('https://fonts.googleapis.com/**', r => r.fulfill({ contentType: 'text/css', body: "@font-face{font-family:'Outfit';font-weight:100 900;font-display:swap;src:url(https://fonts.gstatic.com/outfit.woff2) format('woff2')}" }));
  await p.route('https://fonts.gstatic.com/**', r => r.fulfill({ path: FONTS + '@fontsource-variable/outfit/files/outfit-latin-wght-normal.woff2', contentType: 'font/woff2' }));
  await p.route('https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/**', r => { const fp = FONTS + 'pretendard/dist/web/variable/' + r.request().url().split('/variable/')[1].replace('.min.css', '.css'); return fs.existsSync(fp) ? r.fulfill({ path: fp }) : r.fulfill({ status: 404, body: '' }); });
  await p.route(/^https:\/\/(?!cdn\.jsdelivr|fonts\.)/, r => r.abort());
  await p.goto(HTML); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600);
  return p;
}
const shot = (p, n, opt = {}) => want(n) ? p.screenshot({ path: O + n + '.png', ...opt }).then(() => console.log('  찍음', n)) : null;
const el = async (p, sel, n, pad = 6, maxH = 0) => { if (!want(n)) return; const bx = await p.locator(sel).first().boundingBox(); if (!bx) { console.log('  없음', n, sel); return; } await shot(p, n, { clip: { x: Math.max(0, bx.x - pad), y: Math.max(0, bx.y - pad), width: bx.width + pad * 2, height: (maxH ? Math.min(maxH, bx.height) : bx.height) + pad * 2 } }); };
const clip = async (p, n, sels, pad = 8) => { if (!want(n)) return; const bs = []; for (const s of sels) { const b = await p.locator(s).first().boundingBox(); if (b) bs.push(b); } if (!bs.length) return; const x0 = Math.max(0, Math.min(...bs.map(b => b.x)) - pad), y0 = Math.max(0, Math.min(...bs.map(b => b.y)) - pad), x1 = Math.max(...bs.map(b => b.x + b.width)) + pad, y1 = Math.max(...bs.map(b => b.y + b.height)) + pad; await shot(p, n, { clip: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } }); };
const msgOff = p => p.evaluate(() => { const m = document.getElementById('msg'); if (m && !m.hidden) m.click(); const g = document.getElementById('ghOffer'); if (g) g.hidden = true; });
const load = async (p, pre = SCORE, nice = 'Yeonbyeon-Mokga-score') => {
  await p.setInputFiles('#pdfInput', pick(pre, nice));
  await p.waitForFunction(() => !document.body.classList.contains('welcome') && document.querySelectorAll('#lineList .lcard').length >= 1 && /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 180000 }); await p.waitForTimeout(1500);
  await msgOff(p);
};
const toView = (p, off = 150) => p.evaluate(o => { const v = document.getElementById('svPanes'); scrollTo(0, v.getBoundingClientRect().top + scrollY - o); }, off).then(() => p.waitForTimeout(500));
const recReady = p => p.waitForFunction(() => { const s = window.__recState && window.__recState(); return s && s.chunks.length && s.chunks[s.chunks.length - 1][1] >= s.nbars; }, null, { timeout: 180000 }).then(() => p.waitForTimeout(1200));
const barRect = (p, k, where) => p.evaluate(([k, w]) => { const r = window.__svBarRect(k, w); return r && { x: r.left, y: r.top, w: r.width, h: r.height }; }, [k, where]);
const names = p => p.$$eval('#lineList .lname', es => es.map(e => e.textContent.trim()));
const card = i => `#lineList .lcard:nth-child(${i + 1})`;
const lineOn = async (p, re) => { if (await p.evaluate(() => document.body.classList.contains('side-off'))) { await p.click('#sideTgl'); await p.waitForTimeout(500); } const ns = await names(p), i = ns.findIndex(n => re.test(n)); if (i < 0) return -1; if (await p.$(card(i) + '.off')) { await p.click(card(i) + ' .lsw'); await p.waitForTimeout(1500); } return i; };
const sideClose = async p => { if (await p.evaluate(() => !document.body.classList.contains('side-off'))) { await p.click('#sideTgl'); await p.waitForTimeout(500); } };
const stop = p => p.evaluate(() => { const s = window.__st; if (s && s.playing) document.getElementById('playBtn').click(); });

(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });   // 428번: 연주모드는 들어갈 때 마이크를 켬
  let p;
  // ── 1. 연변목가 총보(PC) ──
  if (want('01_welcome', '03_main', '02_files', '53_memo', '55_inst_map', '06_inst_tab', '04_card_melody', '05_card_perc', '04b_rename', '07_solo', '08_tempo_tab', '08b_tempo_pick', '10_play_tab', '11_save_tab', '11b_save_tab2', '11c_share', '16a_map_top', '16d_bar_tip', '16c_map_detail', '15_edit', '12_score_play', '13_dock', '29_full', '14_mypart', '31_rec', '32_side', '18_dock_ramp', '19_history', '27_tone_tab', '28_report', '34_edit', '40_review', '42_pal', '43_insert', '45_undo')) {
    p = await setup(b, 1280, 800);
    await shot(p, '01_welcome');
    await load(p);
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(400);
    await shot(p, '03_main');
    if (want('53_memo')) {   // 379번: 메모 설정(글꼴 칸)
      await p.click('#svMemo'); await p.waitForTimeout(1200); await clip(p, '53_memo', ['#svMemo', '#memoPop'], 10); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    }
    if (want('02_files')) { await p.click('#filesBtn'); await p.waitForTimeout(400); await shot(p, '02_files'); await p.click('#filesClose'); await p.waitForTimeout(300); }
    // 왼쪽 설정 패널 열기(서랍)
    const sideOpen = async () => { if (!(await p.evaluate(() => !document.body.classList.contains('side-off')))) { await p.click('#sideTgl'); await p.waitForTimeout(500); } };
    if (want('55_inst_map', '06_inst_tab', '04_card_melody', '05_card_perc', '04b_rename', '07_solo', '08_tempo_tab', '08b_tempo_pick', '10_play_tab', '11_save_tab', '11b_save_tab2', '11c_share', '27_tone_tab')) {
      await sideOpen();
      const ns = await names(p); console.log('  줄', ns.join(' / '));
      const di = Math.max(0, ns.findIndex(n => /대금/.test(n)));
      if (await p.$(card(di) + '.off')) { await p.click(card(di) + ' .lsw'); await p.waitForTimeout(1500); }
      await p.click(card(di) + ' .lfold'); await p.waitForTimeout(400); await p.locator(card(di)).scrollIntoViewIfNeeded(); await el(p, card(di), '04_card_melody'); await p.click(card(di) + ' .lfold');
      const ji = ns.findIndex(n => /장고|장구/.test(n));
      if (ji >= 0) {
        if (await p.$(card(ji) + '.off')) { await p.click(card(ji) + ' .lsw'); await p.waitForTimeout(1500); }
        await p.click(card(ji) + ' .lfold'); await p.waitForTimeout(300); await p.evaluate(sel => { const c = document.querySelector(sel), sb = document.getElementById('sidebar'); sb.scrollTop += c.getBoundingClientRect().top - sb.getBoundingClientRect().top - 70; }, card(ji)); await p.waitForTimeout(300); await el(p, card(ji), '05_card_perc', 6, 560);
        if (want('04b_rename')) { await p.fill(card(ji) + ' .lrename input', '모듬북'); await p.press(card(ji) + ' .lrename input', 'Enter'); await p.waitForTimeout(600); await p.locator(card(ji)).scrollIntoViewIfNeeded(); await el(p, card(ji), '04b_rename', 6, 540); await p.fill(card(ji) + ' .lrename input', ''); await p.press(card(ji) + ' .lrename input', 'Enter'); await p.waitForTimeout(400); }
        await p.click(card(ji) + ' .lfold').catch(() => {});
      }
      await p.evaluate(() => document.getElementById('sidebar').scrollTop = 0); await p.waitForTimeout(200);
      await el(p, '#sidebar', '06_inst_tab', 0);
      if (want('55_inst_map')) {   // 378번 악기 맵: 피리를 끄고 대금을 오른쪽 단추로 눌러 설정 카드
        const tile = re => p.evaluate(src => { const b = [...document.querySelectorAll('#quickGrid .qbtn')].find(b => new RegExp(src).test(b.textContent)); if (!b) return null; const q = b.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; }, re);
        const pi = await tile('^피리'); if (pi) { await p.mouse.click(pi.x, pi.y); await p.waitForTimeout(800); }
        await p.setViewportSize({ width: 1280, height: 1100 }); await p.waitForTimeout(400);   // 맵 + 설정 카드가 한 그림에 들어가게(연주 막대는 잠깐 숨김)
        await p.evaluate(() => { document.getElementById('dock').style.visibility = 'hidden'; const q = document.getElementById('quickLines'), sb = document.getElementById('sidebar'); sb.scrollTop += q.getBoundingClientRect().top - sb.getBoundingClientRect().top - 60; });
        const dg = await tile('^대금'); if (dg) { await p.mouse.click(dg.x, dg.y, { button: 'right' }); await p.waitForTimeout(500); }
        await el(p, '#quickLines', '55_inst_map', 6);
        await p.evaluate(() => { document.getElementById('dock').style.visibility = ''; }); await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(400);
        await p.click('#quickCard .qc-x').catch(() => {}); const pi2 = await tile('^피리'); if (pi2) { await p.mouse.click(pi2.x, pi2.y); await p.waitForTimeout(800); }
        await p.evaluate(() => document.getElementById('sidebar').scrollTop = 0); await p.waitForTimeout(200);
      }
      if (want('07_solo')) { await p.click(card(di) + ' .sm-row .solo'); await p.waitForTimeout(300); await p.evaluate(() => document.getElementById('sidebar').scrollTop = 0); await el(p, '#sidebar', '07_solo', 0); await p.click('#soloClear'); }
      await p.click('#tab-tempo'); await p.waitForTimeout(300); await el(p, '#sidebar', '08_tempo_tab', 0);
      if (want('08b_tempo_pick')) { await p.click('#tempoPick'); await p.waitForTimeout(500); await shot(p, '08b_tempo_pick'); await p.click('#tempoPick').catch(() => {}); await p.waitForTimeout(300); await sideOpen(); }
      await sideOpen(); await p.click('#tab-play'); await p.waitForTimeout(300); await el(p, '#sidebar', '10_play_tab', 0);
      await p.click('#tab-save'); await p.waitForTimeout(300); await el(p, '#sidebar', '11_save_tab', 0);
      if (want('11b_save_tab2')) { await p.evaluate(() => document.getElementById('setBox').scrollIntoView({ block: 'start' })); await p.waitForTimeout(300); await el(p, '#sidebar', '11b_save_tab2', 0); }
      if (want('11c_share')) { await p.evaluate(() => { document.getElementById('ghTokenBox').open = true; document.getElementById('ghBox').scrollIntoView({ block: 'start' }); }); await p.waitForTimeout(300); await el(p, '#sidebar', '11c_share', 0); }
      if (want('27_tone_tab')) {
        await p.click('#tab-play'); await p.evaluate(() => { document.getElementById('toneBox').open = true; }); await p.waitForTimeout(400);   // 351번: 음색은 [연주] 칸 아래
        const set = (id, f, v) => p.evaluate(([id, f, v]) => { const c = document.querySelector(`.tone-card[data-id="${id}"]`); if (!c) return; const i = [...c.querySelectorAll('input[type=range]')].find(e => e.id.endsWith('-' + f)); if (!i) return; i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }, [id, f, v]);
        await set('taepyeongso', 'vol', 80); await set('taepyeongso', 'hi', -3);
        await p.evaluate(() => { const c = document.querySelector('.tone-card[data-id="taepyeongso"]'); if (!c) return; c.open = true; const sb = document.getElementById('sidebar'); sb.scrollTop = 0; sb.scrollTop = c.getBoundingClientRect().top - sb.getBoundingClientRect().top - 330; });
        await p.waitForTimeout(400); const sb = await p.locator('#sidebar').boundingBox(); await shot(p, '27_tone_tab', { clip: { x: sb.x, y: sb.y, width: sb.width, height: Math.min(sb.height, 720) } });
        await p.evaluate(() => { localStorage.removeItem('hapju-tone'); });
      }
      await p.click('#tab-inst'); await p.waitForTimeout(200);
      await p.click('#sideTgl'); await p.waitForTimeout(400);
    }
    // 요약·확인 필요 목록
    if (want('16a_map_top')) { await p.evaluate(() => { scrollTo(0, 0); const w = document.querySelector('.warn-fold, #warnFold, .warnlist .wl-more'); }); await p.evaluate(() => { const b = [...document.querySelectorAll('#summary button, #warnList button')].find(x => /펼치기/.test(x.textContent)); if (b) b.click(); }); await p.waitForTimeout(500); await clip(p, '16a_map_top', ['#summary', '#warnList'], 10); }
    // 마디 미리보기(정보 줄 [상세 ▸] 대신 떠오르는 창으로 찍음)
    if (want('16d_bar_tip', '16c_map_detail', '15_edit')) {
      await p.evaluate(() => { const s = document.getElementById('svTipMode'); s.value = 'hover'; s.dispatchEvent(new Event('change')); try { localStorage.setItem('hapju-bartip', 'timeline'); } catch (e) {} });
      const tipShot = async (k, name) => {
        await p.evaluate(k => { const wr = document.querySelector('#svWrap'); wr.scrollIntoView({ block: 'start' }); const r = window.__svBarRect(k, 'pdf'); if (!r) return; const wb = wr.getBoundingClientRect(); wr.scrollTop += r.top - wb.top - 30; }, k); await p.waitForTimeout(600);
        const r = await barRect(p, k, 'pdf'); if (!r) return null; await p.mouse.move(r.x + r.w * 0.5, r.y + r.h * 0.3); await p.waitForTimeout(150); await p.mouse.move(r.x + r.w * 0.5 + 2, r.y + r.h * 0.3 + 2); await p.waitForTimeout(1100);
        const t = await p.$('.bar-tip:not([hidden])') ? await p.locator('.bar-tip:not([hidden])').boundingBox() : null;
        if (t && name) { const x0 = Math.max(0, Math.min(t.x, r.x) - 12), y0 = Math.max(0, t.y - 12), x1 = Math.min(1280, Math.max(t.x + t.width, r.x + r.w) + 12), y1 = Math.min(800, t.y + t.height + 90); await shot(p, name, { clip: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } }); }
        return t;
      };
      await tipShot(31, '16d_bar_tip');
      await p.evaluate(() => { const x = [...document.querySelectorAll('.bar-tip:not([hidden]) button, .bar-tip:not([hidden]) [role=tab]')].find(e => e.textContent.trim() === '상세'); if (x) x.click(); });
      await p.mouse.move(5, 300); await p.waitForTimeout(500);
      await tipShot(31, '16c_map_detail');
      await p.mouse.move(5, 300); await p.waitForTimeout(500);
      await p.evaluate(() => { try { localStorage.setItem('hapju-bartip', 'timeline'); } catch (e) {} });
      if (want('15_edit')) { await tipShot(20, null); const eb = p.locator('.bar-tip:not([hidden]) button', { hasText: '수정' }).first(); if (await eb.count()) { await eb.click(); await p.waitForTimeout(900); if (await p.$('.edit-dlg')) { await shot(p, '15_edit'); await p.keyboard.press('Escape'); } } }
      await p.mouse.move(5, 300); await p.waitForTimeout(400);
      await p.evaluate(() => { const s = document.getElementById('svTipMode'); s.value = 'strip'; s.dispatchEvent(new Event('change')); });
    }
    // 재생: 원본 악보 + 음표 따라가기, 연주 막대, 전체화면, 인식 악보, 나란히
    if (want('12_score_play', '13_dock', '29_full', '31_rec', '32_side')) {
      await p.evaluate(() => scrollTo(0, 0));
      const rb = await p.$$('#rehMarks .rm button'); if (rb.length > 3) await rb[3].click(); else await p.click('#playBtn');
      await p.waitForTimeout(8000); await toView(p); await p.waitForTimeout(1500); await shot(p, '12_score_play');
      await el(p, '#dock', '13_dock', 0);
      if (want('29_full')) { await p.click('#svFull'); await p.waitForTimeout(3500); await shot(p, '29_full'); await p.keyboard.press('Escape'); await p.waitForTimeout(600); }
      if (want('31_rec', '32_side')) {
        await p.click('#viewRec'); await recReady(p); await p.waitForTimeout(1500); await toView(p); await p.waitForTimeout(1200); await shot(p, '31_rec');
        await p.click('#viewSide'); await recReady(p); await p.waitForTimeout(2500); await toView(p); await p.waitForTimeout(1200); await shot(p, '32_side');
      }
      await stop(p); await p.waitForTimeout(300); await p.click('#viewScore'); await p.waitForTimeout(800);
    }
    // 보기: 대금만
    if (want('14_mypart')) {
      await lineOn(p, /대금/); await sideClose(p);
      await p.evaluate(() => { window.__prn.auto(false); });   // 327번: 악기를 고르면 바로 인쇄 모양 — 이 그림은 [✕ 끄기]한 띠 보기
      await p.evaluate(() => { const s = document.getElementById('svPartSel'); const o = [...s.options].find(o => /대금/.test(o.textContent)); if (o) { s.value = o.value; s.dispatchEvent(new Event('change')); } }); await p.waitForTimeout(2500);
      await toView(p); await shot(p, '14_mypart');
      await p.evaluate(() => { const s = document.getElementById('svPartSel'); s.value = ''; s.dispatchEvent(new Event('change')); }); await p.waitForTimeout(800);
      await p.evaluate(() => { window.__prn.auto(true); });
    }
    // 구간 반복 + 반복할 때마다 빠르게
    if (want('18_dock_ramp')) {
      await p.evaluate(() => scrollTo(0, 0));
      await p.evaluate(() => { const r = document.getElementById('optRamp'); if (!r.checked) r.click(); });
      await p.selectOption('#rehMode', 'range').catch(() => {}); const rb2 = await p.$$('#rehMarks .rm button'); if (rb2.length > 3) await rb2[3].click();
      await p.waitForTimeout(8000); await el(p, '#dock', '18_dock_ramp', 0); await stop(p);
      await p.evaluate(() => { const r = document.getElementById('optRamp'); if (r.checked) r.click(); }); await p.selectOption('#rehMode', 'play').catch(() => {}); await p.click('#rangeAll').catch(() => {}); await p.waitForTimeout(400);
    }
    // 업데이트 이력, 신고
    if (want('19_history')) { await p.evaluate(() => document.getElementById('histBtn').click()); await p.waitForTimeout(400); await p.click('.hist-dlg .hlist summary >> nth=0').catch(() => {}); await p.waitForTimeout(300); await shot(p, '19_history'); await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
    if (want('28_report')) {
      await p.evaluate(() => document.getElementById('reportBtn3').click()); await p.waitForTimeout(400);   // 347번: 신고는 사용법 창 머리
      await p.fill('#repBar', '35'); await p.fill('#repBody', '가야금 윗줄 35마디 셋째 음이 악보보다 한 음 높게 들립니다.');
      await p.evaluate(() => { const a = document.getElementById('repAttach'); if (a) a.click(); }); await p.waitForTimeout(300);
      await el(p, '.rep-dlg', '28_report', 8); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    }
    // [검토 n ▾]
    if (want('40_review')) {
      await toView(p); await p.click('#svRev'); await p.waitForTimeout(500);
      await clip(p, '40_review', ['#svRev', '#svRevPop'], 10);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    }
    // 편집 모드: 검사기·음표판(34_edit), 음표판(42_pal), 넣기 미리 보기(43_insert), 되돌리기(45_undo)
    if (want('34_edit', '42_pal', '43_insert', '45_undo')) {
      await p.click('#svEdit'); await recReady(p); await p.waitForTimeout(1200);
      const n = await p.evaluate(() => { for (const id of window.__ed.ids().filter(i => /_R\d+$/.test(i) && +i.split('_')[2] >= 20)) { window.__ed.select(id); const c = window.__ed.ctx(); window.__ed.select(null); if (!c || !c.now || !c.now.length) continue; const el = document.querySelector(`#recWrap g.note[data-id^="${id}_"]`); if (!el) continue; el.scrollIntoView({ block: 'center' }); const h = el.querySelector('.notehead') || el, r = h.getBoundingClientRect(); if (r.width) return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; } return null; });
      if (n) { await p.mouse.click(n.x, n.y); await p.waitForTimeout(800); await p.keyboard.press('Control+ArrowUp'); await p.waitForTimeout(3000); }
      await p.evaluate(() => { const i = document.querySelector('#edInsp .ei-memo'); if (i) { i.value = 'PDF 오타(지휘자 확인)'; i.dispatchEvent(new Event('change')); } }); await p.waitForTimeout(800);
      await toView(p, 120); await p.waitForTimeout(800); await shot(p, '34_edit');
      await el(p, '#edPal', '42_pal', 6);
      await clip(p, '45_undo', ['#edPal .pal-grp[data-l="되돌리기"]'], 10);
      await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z'); await p.waitForTimeout(600);
      if (want('43_insert')) {
        await p.evaluate(() => window.__ed.select(null)); await toView(p, 110); await p.keyboard.press('n'); await p.keyboard.press('4'); await p.waitForTimeout(300);
        const spot = await p.evaluate(() => { const wr = document.getElementById('recWrap').getBoundingClientRect(); const ms = [...document.querySelectorAll('#recWrap g.measure')].filter(q => { const r = q.getBoundingClientRect(); return r.top > wr.top + 10 && r.top < innerHeight - 260 && r.left > wr.left && r.right < wr.right && r.width > 60; }); const m = ms[Math.floor(ms.length / 2)]; if (!m) return null; const st = m.querySelector(':scope > g.staff'), ys = [...st.querySelectorAll(':scope > path')].slice(0, 5).map(p => { const r = p.getBoundingClientRect(); return r.top + r.height / 2; }); const mb = m.getBoundingClientRect(); return { x: mb.left + mb.width * 0.6, y: (Math.min(...ys) + Math.max(...ys)) / 2 - 3 }; });
        console.log('  넣을 자리', JSON.stringify(spot));
        if (spot) { await p.mouse.move(spot.x, spot.y); await p.waitForTimeout(150); await p.mouse.move(spot.x + 1, spot.y); await p.waitForTimeout(700);
          const g = await p.evaluate(() => { const d = ((window.__ovl || {}).pal || []).find(q => q && q.k === 'dot'); return d ? { x: d.x, y: d.y, w: d.w, h: d.h } : null; });   // 283번: 넣을 자리는 캔버스에 그림
          console.log('  넣기 미리 보기', JSON.stringify(g));
          if (g) await shot(p, '43_insert', { clip: { x: Math.max(0, g.x - 230), y: Math.max(0, g.y - 110), width: 520, height: 230 } }); }
        await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      }
      await p.click('#svPractice'); await p.waitForTimeout(600);
    }
    await p.context().close();
  }
  // ── 2. 빠르기를 못 읽은 악보(Flowers of K) ──
  if (want('09_tempo_missing') && fs.readdirSync(SM).some(f => f.startsWith('3193c459'))) {   // 샘플이 없는 작업 공간이면 예전 그림 그대로
    p = await setup(b, 1280, 800); await load(p, '3193c459', 'Flowers-of-K-score');
    await p.click('#playBtn'); await p.waitForTimeout(1200); await shot(p, '09_tempo_missing'); await p.context().close();
  }
  // ── 3. 파트보 셋 ──
  if (want('20_parts')) {
    p = await setup(b, 1280, 800);
    await p.setInputFiles('#partsInput', [pick('b36addce', 'Yeonbyeon-Mokga-Janggo'), pick('952d391a', 'Yeonbyeon-Mokga-Moktak'), pick('70437fac', 'Yeonbyeon-Mokga-Buk')]);
    await p.waitForFunction(() => !document.body.classList.contains('welcome') && document.querySelectorAll('#lineList .lcard').length >= 3, null, { timeout: 120000 }); await p.waitForTimeout(1500); await msgOff(p);
    await p.click('#sideTgl'); await p.waitForTimeout(500); await shot(p, '20_parts'); await p.context().close();
  }
  // ── 4. 못 읽는 악보(그림 PDF) ──
  if (want('30_unreadable')) {
    p = await setup(b, 1280, 800);
    require('child_process').execSync(`python3 -c "from PIL import Image, ImageDraw\nim=Image.new('RGB',(800,1100),'white'); d=ImageDraw.Draw(im)\nfor y in range(100,1000,120):\n  [d.line((50,y+k*10,750,y+k*10),fill='black') for k in range(5)]\nim.save('/tmp/manual-pick/scan.pdf')"`);
    await p.setInputFiles('#pdfInput', '/tmp/manual-pick/scan.pdf'); await p.waitForFunction(() => document.body.classList.contains('welcome') && !document.getElementById('msg').hidden, null, { timeout: 60000 }); await p.waitForTimeout(600);
    await p.evaluate(() => scrollTo(0, 0)); await shot(p, '30_unreadable', { clip: { x: 0, y: 0, width: 1280, height: 420 } }); await p.context().close();
  }
  // ── 5. MusicXML 저장 뒤 대조 창·겹쳐 보기(연변목가 대금·가야금·장고) ──
  if (want('25_xml_check', '26_xml_overlay')) {
    p = await setup(b, 1280, 900); await load(p);
    for (const re of [/대금/, /가야금/, /장고/]) await lineOn(p, re);
    await p.click('#tab-save'); await p.waitForTimeout(400);
    const dl = p.waitForEvent('download', { timeout: 90000 }); await p.click('#exportXmlBtn'); await dl;
    await p.waitForSelector('.xchk-dlg', { timeout: 90000 }); await p.waitForTimeout(800);
    await el(p, '.xchk-dlg', '25_xml_check', 8);
    if (want('26_xml_overlay')) {
      const bt = p.locator('.xchk-line', { hasText: '장고' }).locator('button', { hasText: /^107$/ }).first();
      if (await bt.count()) {
        await bt.click(); await p.waitForTimeout(3500); await p.click('#svZoomIn').catch(() => {}); await p.click('#svZoomIn').catch(() => {}); await p.waitForTimeout(2500);
        await p.evaluate(() => { const e = document.querySelector('.sv-hl') || document.querySelector('.sv-ovn'); if (e) e.scrollIntoView({ block: 'center', inline: 'center' }); }); await p.waitForTimeout(1500);
        const w = await p.locator('#svWrap').boundingBox(); await shot(p, '26_xml_overlay', { clip: { x: w.x, y: w.y, width: w.width, height: Math.min(w.height, 520) } });
      } else console.log('  107 단추 없음');
    }
    await p.context().close();
  }
  // ── 6. 겹쳐 보기에서 악보대로 고치기(프론티어 대금 148마디) ──
  // 지금 해석기는 이 악보를 맞게 읽어 고칠 곳이 없으므로, 시험 test/pwovfix2.cjs(음 둘을 일부러 한 칸 위로 — 잘못 읽은 음 흉내)의 말풍선 그림을 씀
  if (want('29_ov_fix')) {
    const tmp = '/tmp/manual-pick/ovfix';
    require('child_process').execFileSync('node', [path.join(__dirname, '../../test/pwovfix2.cjs'), '9203ad49', '대금', tmp, '2'], { stdio: 'inherit', env: { ...process.env, HTML: HTML.replace('file://', '') } });
    fs.copyFileSync(tmp + '-3-bar.png', O + '29_ov_fix.png'); console.log('  찍음 29_ov_fix');
  }
  // ── 7. 타악 구간별 소리(미락흘 장구 / windbell) ──
  if (want('44_perc_segs')) {
    p = await setup(b, 1280, 860); await load(p, '5b2e1f54', 'Miracle-score');
    const ji = await lineOn(p, /장구/);
    await p.click(card(ji) + ' .lfold'); await p.waitForTimeout(600);
    await p.evaluate(sel => { const c = document.querySelector(sel + ' .perc-segs'); if (c) c.scrollIntoView({ block: 'center' }); }, card(ji)); await p.waitForTimeout(400);
    await el(p, card(ji) + ' .perc-segs', '44_perc_segs', 8);
    await p.context().close();
  }
  // ── 7-1. 편집 화면 한눈에(309번 — 남도아리랑 총보 e8f58449, 9/8): 음표판 전체·검사기·마디 음 목록 창 ──
  if (want('46_pal_full', '47_insp', '48_barlist')) {
    p = await setup(b, 1366, 1500); await load(p, 'e8f58449', 'Namdo-Arirang-score');
    if (await p.evaluate(() => document.body.classList.contains('side-off'))) { await p.click('#sideTgl'); await p.waitForTimeout(500); }
    await p.click('#allOff'); await p.waitForTimeout(1200);   // 음 목록 창이 짧게: 피리·대피리·해금·소아쟁만
    for (const re of [/^피리/, /대피/, /^해/, /소아쟁/]) await lineOn(p, re);
    await sideClose(p);
    await p.click('#svEdit'); await recReady(p); await p.waitForTimeout(1200);
    const id = await p.evaluate(() => { for (const id of window.__ed.ids()) { window.__ed.select(id); const c = window.__ed.ctx(), nm = (document.querySelector('#edInsp h3 small') || {}).textContent || ''; if (c && /대피/.test(nm) && c.number === 2 && c.now && c.now.length) return id; } window.__ed.select(null); return null; });
    console.log('  고른 음', id);
    await p.evaluate(id => { const e = document.querySelector(`#recWrap g.note[data-id^="${id}_"]`); if (e) e.scrollIntoView({ block: 'center' }); }, id); await p.waitForTimeout(2500);
    await el(p, '#edPal', '46_pal_full', 6);
    await el(p, '#edInsp', '47_insp', 4);
    if (want('48_barlist')) { await p.evaluate(() => { for (const id of window.__ed.ids()) { window.__ed.select(id); const c = window.__ed.ctx(); if (c && c.number === 3) return; } }); await p.waitForTimeout(500); await p.locator('#edInsp button', { hasText: '마디 음 목록' }).click(); await p.waitForTimeout(1200); await p.evaluate(() => { const d = document.querySelector('.edit-dlg'); if (d) d.scrollTop = 0; }); await el(p, '.edit-dlg', '48_barlist', 6); await p.keyboard.press('Escape'); }
    await p.context().close();
  }
  // ── 7-2. 고른 악기만 PDF로(312번 — 남도아리랑 총보 e8f58449: 대금·대고·장구): '보기' 창 단추·인쇄 모양 ──
  if (want('49_prn_pop', '50_prn', '53_rec_prn_play')) {
    p = await setup(b, 1366, 1100); await load(p, 'e8f58449', 'Namdo-Arirang-score');
    await p.click('#viewScore'); await p.waitForTimeout(400); await toView(p, 230);
    await p.click('#svPartBtn'); await p.waitForTimeout(300);
    for (const re of ['^대금', '^대고', '^장구']) { await p.evaluate(re => { const l = [...document.querySelectorAll('#svPartPop label')].find(x => new RegExp(re).test(x.textContent.trim())); if (l) l.querySelector('input').click(); }, re); await p.waitForTimeout(400); }
    await p.waitForTimeout(800);
    await clip(p, '49_prn_pop', ['#svPartBtn', '#svPartPop'], 8);
    await p.click('#svPartBtn');   // 325번: 고르면 바로 인쇄 모양 — 창만 닫음
    await p.waitForFunction(() => document.querySelectorAll('#svWrap .sv-prn-page .sv-strip canvas').length >= 4, null, { timeout: 60000 }); await p.waitForTimeout(1500);
    await toView(p, 300); await p.waitForTimeout(800);
    await clip(p, '50_prn', ['#svPrnBar', '#svWrap'], 6);
    // 327번: 인식 악보 인쇄 모양에서 재생(노란 칸·빨간 선) — 이 악보는 빠르기를 못 읽어 80으로
    if (want('53_rec_prn_play')) {
      await p.click('#viewRec'); await p.waitForFunction(() => document.querySelectorAll('#recWrap .rec-prn-page svg').length > 0 && window.__recState().chunks.length > 0, null, { timeout: 120000 }); await p.waitForTimeout(1200);
      await p.evaluate(() => { for (const r of window.__st.tempoRows) if (!(r.bpm > 0)) r.bpm = 80; window.__st.dirty = true; });
      await toView(p, 300); await p.waitForTimeout(500);
      const m = await p.evaluate(() => { const e = document.querySelectorAll('#recWrap .rec-prn-page')[0].querySelectorAll('g.measure')[5], r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      await p.mouse.click(m.x, m.y);
      await p.waitForFunction(() => window.__st.playing && !/카운트/.test(document.getElementById('nowText').textContent), null, { timeout: 120000 }); await p.waitForTimeout(1800);
      await p.evaluate(() => document.getElementById('playBtn').click()); await p.waitForTimeout(400);   // 멈춰 두고 찍음(노란 칸·선은 남음)
      await clip(p, '53_rec_prn_play', ['#svPrnBar', '#recWrap'], 6);
    }
    await p.context().close();
  }
  // ── 7-2. 파트보로 총보 만들기(318번): 연변목가 파트보 5개 — 마디 맞추기 확인 창, 인식 악보 총보 PDF ──
  if (want('51_pa', '52_score_pdf')) {
    p = await setup(b, 1366, 1000);
    const PS = ['1a5f3f72', '7bc63359', 'e0037946', '176c9d6e', 'ba2d3c8f'];
    await p.setInputFiles('#partsInput', PS.map((x, i) => pick(x, 'Yeonbyeon-part-' + i)));
    await p.waitForFunction(n => window.__st && window.__st.parts && window.__st.parts.length === n && window.__st.bars.length > 0 && /등록됨/.test(document.getElementById('partsFileName').textContent), PS.length, { timeout: 180000 });
    await p.waitForTimeout(1500); await msgOff(p);
    if (want('51_pa')) {
      await p.click('#filesBtn'); await p.waitForTimeout(400);
      await p.evaluate(() => document.getElementById('paOpen').click()); await p.waitForTimeout(500);
      await p.evaluate(() => { const td = document.querySelectorAll('.pa-grid tr')[1].querySelectorAll('td'); td[Math.min(2, td.length - 1)].click(); }); await p.waitForTimeout(3000);
      await p.evaluate(() => { const c = document.querySelectorAll('.pa-strip .pa-cell'); if (c[9]) c[9].click(); }); await p.waitForTimeout(500);
      await el(p, '.pa-dlg', '51_pa', 0);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300); await p.click('#filesClose').catch(() => {}); await p.waitForTimeout(300);
    }
    if (want('52_score_pdf')) {
      await p.click('#viewRec'); await recReady(p); await toView(p, 230);
      await p.click('#svPartBtn'); await p.waitForTimeout(300);
      await p.click('#svPrnBtn'); await p.waitForFunction(() => document.querySelectorAll('#recWrap .rec-prn-page svg').length >= 2, null, { timeout: 120000 }); await p.waitForTimeout(1500);
      await toView(p, 300); await p.waitForTimeout(800);
      await clip(p, '52_score_pdf', ['#svPrnBar', '#recWrap'], 6);
    }
    await p.context().close();
  }
  // ── 7-3. 연주모드(388~392번): 프론티어 총보 9203ad49 — 아이패드 가로. 설정 창·회색 지금 마디·총보에서 뽑은 대금·멈춤 카드·메모 쓰기·크게(단 이어 붙임) ──
  if (want('56_pf_set', '57_pf_main', '58_pf_part', '59_pf_pause', '60_pf_memo', '61_pf_zoom')) {
    p = await setup(b, 1180, 820);
    await p.evaluate(() => { window.__pfNoFs = 1; for (const m of (window.__memo ? window.__memo.list() : [])) window.__memo.set(m.n, '', null, { id: m.id }); });
    await p.setInputFiles('#pdfInput', pick('9203ad49', 'FRONTIER'));
    await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(1200); await msgOff(p);
    const bars = () => p.evaluate(() => { document.getElementById('pf').classList.add('pf-bars'); clearTimeout(window.__pf.PF.hideT); });
    const at = n => p.evaluate(n => { const o = window.__pf.order(), i = o.findIndex(k => window.__st.bars[k].number === n); window.__pf.setPos(i, 0.3); }, n);
    const live = () => p.evaluate(() => { const P = window.__pf.PF; P.src = 'mic'; P.trk = P.trk || { pos: 0, rate: 0.96 }; P.hp = false; window.__pf.status('follow'); document.getElementById('pfHint').textContent = '마디 누르기 = 그 마디로 · 옆으로 밀기 = 쪽 넘김'; });
    await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.on && !document.getElementById('pfSet').hidden && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 90000 }); await p.waitForTimeout(1200);
    await shot(p, '56_pf_set');
    await p.evaluate(() => document.querySelector('#pfSrc button[data-src="hand"]').click()); await p.click('#pfGo'); await p.waitForTimeout(600);
    await live(); await at(30); await p.waitForTimeout(1500); await live(); await bars(); await p.waitForTimeout(400);
    await shot(p, '57_pf_main');
    if (want('58_pf_part', '59_pf_pause', '60_pf_memo', '61_pf_zoom')) {
      await p.evaluate(() => window.__pf.look('prn:대금')); await p.waitForFunction(() => window.__pf.PF.V && window.__pf.PF.V.kind === 'prn' && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 120000 }); await p.waitForTimeout(800);
      await live(); await at(30); await p.waitForTimeout(1500); await live(); await bars(); await p.waitForTimeout(400);
      await shot(p, '58_pf_part');
      await p.evaluate(() => { const P = window.__pf.PF; P.hp = true; window.__pf.status('pause'); }); await bars(); await p.waitForTimeout(500);
      await shot(p, '59_pf_pause');
      await p.evaluate(() => { const P = window.__pf.PF; P.hp = false; P.trk = null; window.__pf.status('follow'); window.__pf.memo(true); }); await p.waitForTimeout(400);
      const pt = await p.evaluate(() => { const r = document.getElementById('pfHl').getBoundingClientRect(); return { x: r.left + r.width * 0.3, y: r.top + 6 }; });
      await p.mouse.click(pt.x, pt.y); await p.waitForTimeout(300); await p.keyboard.type('숨 — 지휘 보기'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
      await shot(p, '60_pf_memo');
      await p.click('#pfMemoSave'); await p.waitForTimeout(400);
      await p.evaluate(() => window.__pf.zoom('sys')); await p.waitForTimeout(600); await live(); await at(45); await p.waitForTimeout(1800);
      await p.mouse.move(600, 420); await p.mouse.wheel(0, -70); await p.waitForTimeout(900); await live(); await bars(); await p.waitForTimeout(300);
      await shot(p, '61_pf_zoom');
      await p.evaluate(() => { window.__pf.zoom('page'); window.__pf.look('score'); });   // 설정 원래대로(다음 그림에 남지 않게)
    }
    await p.context().close();
  }
  // ── 7-3 이어서(395번 — 경우별 쓰기): 늦게 들어올 때 카드(뽑은 대금, 합주 소리) · 어두운 무대 + 손 잠금(총보) ──
  if (want('62_pf_wait', '63_pf_dark')) {
    p = await setup(b, 1180, 820);
    await p.evaluate(() => { window.__pfNoFs = 1; localStorage.setItem('hapju-perform', JSON.stringify({ v: 2, src: 'hand' })); });
    await p.setInputFiles('#pdfInput', pick('9203ad49', 'FRONTIER'));
    await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(1200); await msgOff(p);
    const bars = () => p.evaluate(() => { document.getElementById('pf').classList.add('pf-bars'); clearTimeout(window.__pf.PF.hideT); });
    const live = () => p.evaluate(() => { const P = window.__pf.PF; P.src = 'mic'; P.trk = P.trk || { pos: 0, rate: 0.96 }; P.hp = false; window.__pf.status('follow'); document.getElementById('pfHint').textContent = '마디 누르기 = 그 마디로 · 옆으로 밀기 = 쪽 넘김'; });
    await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.on && window.__pf.PF.V && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 90000 }); await p.waitForTimeout(800);
    if (want('62_pf_wait')) {
      await p.evaluate(() => window.__pf.look('prn:대금')); await p.waitForFunction(() => window.__pf.PF.V && window.__pf.PF.V.kind === 'prn' && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 120000 }); await p.waitForTimeout(800);
      // 417번: 시작할 마디 안내(뽑은 대금 — 내 악기는 13마디부터) + 늘 보이는 아래 막대(421번)
      await p.evaluate(() => { const P = window.__pf.PF; P.src = 'mic'; P.count = 0; P.trk = P.trk || { pos: 0 }; window.__pf.setPos(0, 0); window.__pf.status('tap'); }); await p.waitForTimeout(400);
      await p.evaluate(() => { clearTimeout(window.__pf.PF.hideT); document.getElementById('pf').classList.remove('pf-bars'); }); await p.waitForTimeout(300);   // 421번: 아래 막대는 늘
      await shot(p, '62_pf_wait');
      await p.evaluate(() => { window.__pf.PF.trk = null; window.__pf.status('off'); window.__pf.look('score'); }); await p.waitForFunction(() => window.__pf.PF.V && window.__pf.PF.V.kind === 'score' && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 120000 }); await p.waitForTimeout(800);
    }
    if (want('63_pf_dark')) {
      await p.evaluate(() => { document.getElementById('pfDark').click(); document.getElementById('pfLockOn').click(); }); await p.waitForTimeout(300);
      await live(); await p.evaluate(() => { const o = window.__pf.order(), i = o.findIndex(k => window.__st.bars[k].number === 52); window.__pf.setPos(i, 0.3); }); await p.waitForTimeout(1500); await live();
      await p.evaluate(() => { document.getElementById('pf').classList.remove('pf-bars'); }); await p.waitForTimeout(400);
      await shot(p, '63_pf_dark');
      await p.evaluate(() => { document.getElementById('pfDark').click(); document.getElementById('pfLockOn').click(); });   // 설정 원래대로
    }
    await p.evaluate(() => window.__pf.exit(true)); await p.context().close();
  }
  // ── 7-3 이어서(397번): '보기'에서 대금·피리·해금을 고르고 연주모드 — 고른 악기만 인쇄 모양 · 설정 창 '내 악기' ──
  if (want('64_pf_multi', '65_pf_my')) {
    p = await setup(b, 1180, 820);
    await p.evaluate(() => { window.__pfNoFs = 1; localStorage.removeItem('hapju-perform'); for (const m of (window.__memo ? window.__memo.list() : [])) window.__memo.set(m.n, '', null, { id: m.id }); });
    await p.setInputFiles('#pdfInput', pick('9203ad49', 'FRONTIER'));
    await p.waitForFunction(() => /읽었습니다/.test(document.getElementById('fileInfo').textContent), null, { timeout: 200000 }); await p.waitForTimeout(1200); await msgOff(p);
    await p.click('#svPartBtn'); await p.waitForTimeout(300);
    for (const n of ['대금', '피리', '해금']) { await p.evaluate(n => [...document.querySelectorAll('#svPartPop label')].find(x => x.textContent.trim() === n).querySelector('input').click(), n); await p.waitForTimeout(500); }
    await p.keyboard.press('Escape'); await p.waitForTimeout(800); await msgOff(p);
    await p.evaluate(() => window.__pf.enter()); await p.waitForFunction(() => window.__pf.PF.on && !document.getElementById('pfSet').hidden && window.__pf.PF.V && window.__pf.PF.V.keys && document.querySelector('#pfStage .pf-pg canvas'), null, { timeout: 120000 }); await p.waitForTimeout(1200);
    const dk = await p.evaluate(() => [...document.getElementById('pfMy').options].find(o => o.text === '대금').value);
    await p.selectOption('#pfMy', dk); await p.waitForTimeout(400);
    await shot(p, '65_pf_my');
    await p.evaluate(() => document.querySelector('#pfSrc button[data-src="hand"]').click()); await p.click('#pfGo'); await p.waitForTimeout(600);
    const live = () => p.evaluate(() => { const P = window.__pf.PF; P.src = 'mic'; P.trk = P.trk || { pos: 0, rate: 0.96 }; P.hp = false; window.__pf.status('follow'); document.getElementById('pfHint').textContent = '마디 누르기 = 그 마디로 · 옆으로 밀기 = 쪽 넘김'; });
    await p.evaluate(() => { window.__pf.PF.half = false; window.__pf.PF.vkey = ''; });   // 그림은 반쪽 넘기기 없이 한 쪽 그대로
    await live(); await p.evaluate(() => { const o = window.__pf.order(), i = o.findIndex(k => window.__st.bars[k].number === 30); window.__pf.setPos(i, 0.3); }); await p.waitForTimeout(1500); await live();
    await p.evaluate(() => { document.getElementById('pf').classList.add('pf-bars'); clearTimeout(window.__pf.PF.hideT); }); await p.waitForTimeout(400);
    await shot(p, '64_pf_multi');
    await p.evaluate(() => window.__pf.exit(true)); await p.context().close();
  }
  // ── 8. 휴대폰 ──
  if (want('22_phone_main', '23_phone_sheet', '33_phone_rec', '54_phone_focus')) {
    p = await setup(b, 390, 844, true); await load(p);
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(400); await shot(p, '22_phone_main');
    if (want('23_phone_sheet')) { await p.click('.dtab[data-tab="inst"]'); await p.waitForTimeout(500); await shot(p, '23_phone_sheet'); await p.click('#sheetClose'); await p.waitForTimeout(300); }
    if (want('54_phone_focus')) {   // 364번: 재생하면 악보만 보기
      await p.click('#playBtn'); await p.waitForFunction(() => document.body.classList.contains('sv-focus') && /\d+\s*마디/.test(document.getElementById('nowText').textContent), null, { timeout: 90000 }).catch(() => {});
      await p.waitForTimeout(2500); await shot(p, '54_phone_focus'); await p.click('#playBtn'); await p.waitForTimeout(900); await p.evaluate(() => scrollTo(0, 0)); }
    if (want('33_phone_rec')) { await p.click('#viewRec'); await recReady(p); await p.evaluate(() => { const s = document.getElementById('svPartSel'); const o = [...s.options].find(o => /소금/.test(o.textContent)); if (o) { s.value = o.value; s.dispatchEvent(new Event('change')); } }); await p.waitForTimeout(2500); await toView(p, 90); await shot(p, '33_phone_rec'); }
    await p.context().close();
  }
  await b.close(); console.log('끝');
})();
