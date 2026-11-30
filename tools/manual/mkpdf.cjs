const __SWR = process.env.SW_ROOT || '/home/claude';   // 작업 공간 뿌리(샘플·pdf.js·Verovio·저장소) — 맥 등은 SW_ROOT로 바꿈
const { chromium } = require('playwright'); const path = require('path');
// 사용설명서 PDF: node tools/manual/mkpdf.cjs [원본 html] [출력 pdf] — 기본 tools/manual/manual.html → 저장소 맨 위 manual.pdf
const SRC = path.resolve(process.argv[2] || path.join(__dirname, 'manual.html')), OUT = path.resolve(process.argv[3] || path.join(__dirname, '../../manual.pdf'));
(async () => { const b = await chromium.launch(); const p = await b.newPage();
 await p.goto('file://' + SRC); await p.waitForTimeout(1500);
 await p.pdf({ path: OUT, format: 'A4', printBackground: true, displayHeaderFooter: true,
   headerTemplate: '<div></div>',
   footerTemplate: '<div style="width:100%;font-size:8px;color:#8a90a0;text-align:center;font-family:Pretendard,Noto Sans CJK KR">ScoreWorks Studio 사용설명서 · <span class="pageNumber"></span> / <span class="totalPages"></span></div>',
   margin: { top: '16mm', bottom: '18mm', left: '15mm', right: '15mm' } });
 await b.close(); })();
