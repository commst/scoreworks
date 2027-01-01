# ScoreWorks(옛 이름 합주연습기) 인수인계 메모

새 대화에서 이어 작업할 때 먼저 읽는 문서입니다. 무엇을 왜 고쳤는지는 CHANGELOG.md, 사용법·구성·빌드는 README.md에 있습니다. 이 문서는 **작업 규칙, 작업 환경, 샘플 목록, 검사 순서, 남은 과제**만 모았습니다. (마지막 갱신: 2027-01-01, CHANGELOG 461번까지)

## ★ 단원별 파트보 공유(2027-01-02, 460)
- 사용자 요구: 관리자 토큰은 모두, 단원은 자기 악기 파트보만 열람·저장, 저장 이름은 **파일명_이름**. 사용자가 고른 것: 보관함 한곳 + 중간 서버(Cloudflare Worker). 시안 13장 그대로 만듦(1-2 00:40 승인)
- 앱 `src/part-share.js`(build.py가 `/*__PARTSHARE__*/`에 넣음), 서버 `server/worker.js`. **파일 이름 → 악기 규칙은 worker.js에만** — build.py가 앱으로 옮김. 규칙을 고치면 사용자가 Cloudflare에 코드를 다시 붙여 넣어야 함(꼭 알릴 것)
- 명단 `_단원.json`(코드는 해시만, 코드 자체는 만든 관리자 기기의 `hapju-ps-codes`에만), 단원 편집본 `<곡>/단원 편집/<악기>/<파일명>_<이름>.json`. 관리자가 공유한 것은 `_관리자`
- 편집본 번호 `m-…` = 다른 사람 것(보기만, 고치면 `psFork`로 새 임시). 내 것은 `hapju-ps-links`로 이어짐. 보관함 저장(`libLocal`)은 `m-`를 건너뜀
- 내 판단: 파트장은 모두 열람하되 저장은 자기 악기만 / 다른 사람의 메모·필기는 안 보임 / 시안의 '마지막으로 연 때' 칸은 뺌(열 때마다 서버가 기록을 써야 함)
- **461(허용·정렬·사용법)**: 명단 `members[].more = [{song, what:'총보'|악기, edit, by, at}]`. 관리자는 명단을 바로, 파트장은 서버 `GET /people`·`PUT /grant`로(단원에게만, 켠 곡만). 저장 자리는 서버가 파일마다 `save`로 알려 줌 → 앱은 `psSaveIn(f)`만 볼 것(악기 이름으로 짐작하지 말 것). 서버 VERSION 2 — `PS_SERVER_V`보다 낮으면 관리자 화면에 '서버 코드를 새 것으로' 알림. 서버를 고치면 두 숫자를 함께 올릴 것. 사용법 팝업 `psGuide`(`hapju-ps-guide`)
- **진짜 Cloudflare·GitHub·휴대폰으로는 아직 확인 못 함** — 사용자가 서버를 설치하고 [연결 확인] 네 가지를 보는 것이 첫 확인
- 사용설명서 20장 그림은 `SHOT=폴더 DPR=2 node test/pw460.cjs 1~3`의 화면을 이어 붙인 것

## ★ 연주모드 연습 녹음(2027-01-02, 459)
- 코드는 `src/practice-rec.js`(화면·저장)·`src/rec-box.js`(파일 자르기·이어 붙이기), 연주모드와 닿는 곳은 '459번' 주석. **녹음 중 마이크를 새로 켜지 말 것** — `pfGetMic()`이 녹음이 쓰는 것을 돌려줌(`pfGetMic(true)`만 새로)
- 녹음 쪽 오류는 따라가기에 번지지 않게 try로 막음. 마이크를 끄는 곳을 더하면 꼭 `pfMicDrop`을 거칠 것
- 실제 기기에서 볼 것: 아이패드에서 듣기+녹음 동시, 안드로이드 파일 꼴, 카톡 보내기, 화면 꺼짐 뒤 이어 녹음
- 시험: `node test/recbox.mjs`(ffmpeg), `node test/pwperform26.cjs`(40초, `REC_MIME=audio/mp4`로 조각 MP4도), `node test/pwperform27.cjs`(70초)

## ★ 보관함 저장이 토큰 때문에 막힐 때(2027-01-01, 458)
- 저장소 정보의 `permissions.push`는 사람의 권한 — 토큰이 쓸 수 있는지는 실제로 올려 봐야 앎(막히면 `LIB.noWrite`). 쓰기 실패는 `throw await libErrW(r)`로(응답을 읽으므로 await)
- 설명서 [Update] 한 문장은 HTML 설명서에만 들어감(manual.pdf는 다음에 만들 때)
- 진짜 보관함에 앱이 저장한 커밋은 1-1 16시까지 없음 — 사용자 확인 기다림

## ★ 도돌이 안의 코다(2027-01-01, 457)
- 연주 순서는 `playbackOrder` 한 곳. 코다로 건너뛰는 때: D.S.·D.C. 뒤, 또는 (뒤에 D.S.·D.C.가 없을 때) 도돌이 마지막 번(`hopPass`). `b.toCodaPre` = 기호가 마디 앞 → 그 마디를 치지 않고, `b.toCodaSym` = 글자 없이 기호만(MusicXML도 기호만)
- 여러 마디로 펼치는 곳(여러 마디 쉼표·숨은 마디선)에서 `toCoda`는 끝 마디로, `toCodaPre`면 첫 마디에
- 시험: `node test/order_test.mjs`(1초), `node test/pw457.cjs`(20초)

## ★ 원본·편집본(2027-01-01, 456)
- **사용자 원칙(1-1)**: 원본 악보는 항상 보존, 음을 고쳐 저장할 때는 다른 이름으로. → 원본 파일이나 원본 모습을 바꾸는 기능을 새로 만들지 말 것
- 기록: 이 기기 `hapju-eds:<지문>` = `{v, cur, title, file, updated, E: {번호: {name, lines, updated, …}}}`. 번호 `''` = 원본(✓ 맞음 표시만), `'~'`(ED_DRAFT) = 이름 정하기 전 임시, `'e0'`(ED_OLD) = 455번까지의 기록을 옮긴 것, 나머지는 `edNewId()`. 지금 보는 것 = `state.edId`(악보를 읽는 동안은 null)
- **음 수정은 늘 `editsFor(fp)`로 읽고 `edPut`·`saveEdits`로 쓸 것**(editStore에 바로 쓰지 말 것) — 원본에서 고치면 saveEdits가 임시로 옮겨 줌. 여러 악보(총보 + 파트보)는 같은 번호로 함께 움직임(`edFps()`)
- 편집본을 바꾸면 되돌리기 기록(`undoStack`)은 비움. 밖에서 받아 입힐 때는 지금 보는 편집본일 때만 undoStack에도
- 보관함 `J.edits`: 원본은 `지문`(✓만), 편집본은 `'<번호>/<지문>'` {name, file, title, at, by, lines}, 지운 것은 `{gone, lines: {}}`. 읽을 때 늘 `libNorm`(옛 모양 → e0)을 거칠 것. 임시는 올리지 않음. 처음 여는 기기는 곡 페이지에서 고른 것 > 마지막에 쓰던 것 > 가장 나중에 저장한 것
- 공유: `S.ed = {id, name}` + `S.edits`(그 편집본만). `S.ed`가 없는 옛 설정은 `e0`. 받은 것은 `rcv` 표시
- 옛 총보는 곡 폴더 `예전 악보/`(LIB_OLD_DIR, `s.olds`)
- 시험: `for g in 1 2 3 4; do node test/pw456.cjs $g & done; wait`(약 45초). 가짜 GitHub·기기 여러 대는 `test/fakelib.cjs`(pw450과 함께 씀) — `D.note(몇째, 음, 반음, 이름)`은 이름을 주면 편집본으로 저장

## ★ 악보 읽기 깊은 점검(2027-01-01, 454)
- 고친 것은 CHANGELOG 454. **새 사건 칸**: `e.ott`(8va — midis는 이미 올린 높이), `e.rep8`(빗금 하나 = 8분음표로 나눠 치기), `e.pv`(한 성부 타악 줄의 소리 자리 'R'/'L' — 소리를 고를 때는 `e.pv || e.voice`, 편집·되돌리기의 성부는 그대로 `e.voice`)
- 붙임줄: 앞 단에서 넘어온 것은 `tieIn`, 이 단에서 나가는 것은 `pendingTie` — 섞으면 단 첫 음이 안 울림. 마지막에 `dropFalseTies`가 앞에 울리는 같은 음이 없는 '이은 음'을 새로 치는 음으로 돌려놓음
- 두 오선 사이의 악센트·점·셈여림·꺾쇠 주인을 바꿀 때는 `ownerOf`(표시)·`dynC`(셈여림) 한 곳에서. 오선 가운데와의 거리만으로 정하지 말 것
- 성부가 이상하면 `fixVoicing`의 ①~⑦부터 — 모두 '지금 길이가 박자와 안 맞고, 바로 나누면 꼭 맞을 때만' 고침
- 견주기: 총보 줄 ↔ 파트보 줄(월광은 7마디 어긋남)을 마디마다 견주는 것이 가장 잘 찾음(`test/cmp/`). 다르면 **악보 그림을 보고** 판단 — 악보끼리 실제로 다른 곳이 많음
- 시험: `node test/read454.mjs`(악보에서 확인한 마디 29곳 + 개수·이름, `show 접두어:줄:마디`로 새 줄 만들기). golden은 454번 해석기로 새로 씀

## ★ 보기·인쇄·내보내기 깊은 점검(2027-01-01, 455)
- 고친 20가지는 CHANGELOG 455. **조심할 것**: pdf.js는 `disableFontFace: true`라 글꼴이 안 든 글은 그려지지 않음 — 악보 문서를 새로 여는 곳을 더하면 `loadScore(…, PDF_DOC_OPT)` 뒤에 `pdfFontFallback(doc)`을 부를 것
- 고른 악기 PDF의 띠: `prnItems(sc, 쪽)`이 오선마다 '내 것' 상자를 만들고 `prnEdge`가 그것으로 `sp.clips`(쪽 좌표 칸들)를 정함. 새 기호가 잘리거나 이웃 것이 남으면 `prnInk`(기호의 실제 높이)·주인 규칙부터 볼 것. 규칙: 악센트·점은 같은 세로 자리 음의 오선 / 글은 읽은 말(marks.words) / 모든 오선에 되풀이된 표시는 맨 위 오선 위에도 있으면 '아래 오선 것'. 띠를 흰 칸으로 덮지 말 것(PDF를 다시 열면 가려진 글이 읽힘)
- 오선 줄은 늘 clips의 가운데 칸 하나에 통째로(토막 나면 다시 열 때 오선을 못 찾음). 해석기는 clip 밖을 읽지 않음(`it.cut`·`clipIn`)
- 악기 PDF·메모 PDF는 `prnLoadPdf`로 읽을 것(암호 PDF), 쪽 좌표는 돌려 놓은 쪽을 볼 것(`memoPgBox`·`memoPgCm`)
- 휴대폰에서 `display: grid`인 칸은 `grid-template-columns: minmax(0, 1fr)`로 — 안 그러면 긴 파일 이름이 칸을 밀어냄
- 시험: `test/pw455.cjs [1~6]`(암호 PDF는 `CANTOO=` 파일이 있을 때만)

## ★ 재생·소리 깊은 점검(2027-01-01, 452)
- 사용자 '전체를 깊이있게 보고 버그를 모조리 잡아내'(12-31 23:44) 가운데 재생·소리 갈래 → 고친 21가지는 CHANGELOG 452
- **조심할 것**: 숫자 칸 값을 코드에서 고쳐 쓸 때는 `typing('칸 id')`이면 건너뛸 것(치는 도중 칸이 바뀜). 지금 자리는 `audio.currentTime`이 아니라 `nowT()`(소리를 새로 만들어야 하는 동안에도 멈춘 마디·차례를 앎), 다시 이어 들을 자리는 `seekBar(n, 차례)`
- 박은 `beatUnit(기준 음표, 박자표)` 하나로 — 메트로놈·카운트인·쉬는 마디·'사람처럼'·메트로놈 창 안내가 함께 씀
- 새 재생 설정을 더하면 `songPlayReset()`에 넣을지 볼 것(곡마다의 것 = 새 곡에서 처음 값으로, 쓰는 사람 버릇 = 그대로)
- 북 고르기(모듬북 자리)는 `bukRefOf` — 재생과 MIDI가 함께 씀
- 시험: `test/plan452.mjs`·`test/pw452.cjs`

## ★ 연주모드 깊은 점검(1-1, 453)
- 고친 11가지는 CHANGELOG 453. **조심할 것**: 연주모드에서 악기를 셀 때 `state.lineIds` 줄 수를 쓰지 말고 `pfFams()`·`pfFam(k)`(오선 둘인 가야금 = 두 줄이 한 악기) — `PF.hear`·`PF.myBy`에는 윗줄 키만 들어감. `pfLooks()` 항목은 `keys`(1~2줄), `PF.V.many`면 여러 악기
- 화면 크기·쪽 보기처럼 '다시 그리기'를 부를 때는 바꾸기 **전에** `const k = pfSeen()`, 바꾼 뒤 `pfReshow(k)` — `PF.vkey = ''; pfSetPos(…)`만 하면 손으로 넘겨 보던 쪽(`PF.hold`)이 튀거나 옛 크기로 남음
- 악보만 보기(hand)에서는 `PF.pos`가 늘 null이어야 함 — 마디로 갈 때는 `pfShowBar(k)`
- 시험: test/pwperform25.cjs. 여럿을 함께 돌리면 pwperform6 '길게 누르기'가 가끔 21마디로 실패(시작이 늦음) — 혼자 다시

## ★ 편집·되돌리기 깊은 점검(1-1, 451)
- **음의 끝은 `evEnd(e)`**(붙임줄로 이은 끝), 다시 쓰기 항목은 `itLen(x)`·자를 때 `cutLen(x, 길이)`. `e.dur`는 첫 조각 길이일 뿐, `e.grace`는 그 음 앞 꾸밈음 '개수'(꾸밈음인지가 아님)
- 마디 다시 쓰기 기록 `bar.v = 2`(su·pc·rd·nx·dia·x). **v 없는 옛 기록도 읽어야 함**(`applyRewrite`가 보정) — 새 칸을 더하면 `evItem`·`rewriteBar`·`applyRewrite` 세 곳. 기준 음은 늘 `baseBar`(다시 쓰기까지 입힌 마디)
- 여러 곳을 한 번에 고치면 `rngBatch(() => …)` — 되돌리기 한 칸·다시 그리기 한 번. 되돌리기 수는 `undoStack.length`가 아니라 `undoCount()`
- 높이를 바꾸는 길은 `setPitch`(이어진 조각까지), 되돌리기는 `revertEdit` — `setEdit(…, {m})`을 바로 부르지 말 것
- 편집 자판을 새로 더하면 맨 앞에 `if (edKeysOff(ev)) return;`(연주모드·다른 화면·메모·필기·글 칸)
- 붙이기: 복사한 박 = 붙이는 박이면 마디끼리, 다르면 이어 흘림(`ED.clip.at`). **다시 하기(redo)는 아직 없음** — 사용자에게 권함
- 시험: `test/pw451.cjs`(15초), `test/fuzz451.cjs [접두어] [씨앗] [횟수]`(1분 안)


## ★ 저장·보관함 깊은 점검(12-31, 450)
- 코디네이터가 권하고 사용자가 '그렇게 해'(12-31 22:39) → 고친 15가지는 CHANGELOG 450
- **조심할 것(보관함 코드)**: `LIB.json[sha]`는 글(string) — 읽을 때 늘 `libJson`/`JSON.parse`로 새로 풀 것(나눠 쓰면 '바뀐 것 없음'으로 봄). 바탕(`LIB.base`)은 `libBaseSet`으로만. 받지 못했을 때(`miss`) **맞춘 기록 `sync`·바탕을 지우지 말 것** — `cur.stale`로 두고 `libCatchUp`이 다시 맞춤. 곡 설정은 `libSetMerge`가 칸마다(`LIB_SET_EACH` = 줄·메모·획은 하나하나) 견줌. 새 설정 칸을 더하면 저절로 칸 하나로 합쳐짐, 이 기기만의 것이면 `LIB_SET_SKIP`에
- 곡을 떠날 때는 `libLeave()`(저장하는 중이면 `LIB.queue`), 못 올리고 떠난 것은 IndexedDB `lq:<폴더>` → `libFlushLeft()`. 저절로 저장을 끈 때(`libAuto()`)는 [지금 저장]만 올림
- 공유 설정: `hapju-gh-ask:`(묻고 고르지 않음), `hapju-gh-got:`(받은 음 수정의 표 — 올린 사람이 되돌린 마디를 알아봄). '더 최신' 물음에서 [아니오]는 예전처럼(303번) 다음에 열 때 또 물음
- 함께 열지 않은 파트보 줄 설정은 `state.keepLines`가 들고 있다가 저장할 때 다시 넣음
- **진짜 보관함(commst/scoreworks-library)에는 12-31까지 앱이 저장한 기록이 하나도 없음**(곡 12개, 커밋은 모두 파일 올리기) — 사용자가 진짜 저장을 한 번 해 봐야 함(토큰에 이 저장소의 Contents 쓰기 권한)
- 시험: `test/pw450.cjs 1~4`(함께 약 1분) + pwlib·pwlib2~6·pwshare·pwstore

## ★ 전체 점검(12-31, 449)
- 소리를 만드는 중인지는 `building`만 보지 말고 **`building || preWait`**(미리 만들던 소리를 기다리는 중). 밖에서 재생을 끊을 때는 `playHalt()`
- 음 수정을 밖에서 받아 입힐 때(보관함·공유·설정 파일)는 **`undoStack` 기록에도 입힐 것**(`libUndoPatch`·`applyBundle`) — 안 그러면 Ctrl+Z가 받은 것까지 지움. 저장처럼 기다림이 있는 일은 `editsFor()`를 베껴 두고 쓸 것
- 화면이 가려질 때 저장할 것은 `saveOnHide()`에
- 시험: `test/pw449.cjs`(1분), `test/fuzzpf.cjs [씨앗] [횟수] [접두어] [phone|tablet|wide]`. 여러 시험을 한꺼번에 돌리면 `/tmp/pick-*.pdf`를 함께 써서 가끔 '악보를 못 읽음'으로 실패 — 혼자 다시 돌려 볼 것. 이 환경에서만 실패: pwoffline의 '통째로 따로 기억'(서비스 워커가 받는 큰 파일을 시험 도구가 못 줌 — 진짜 서버로는 됨), pwtabland·pwtabland2·pwside 230번(예전 화면 기준). pwtone '다시 열어도 저장한 값이 남음'은 가끔 실패 — 시험 브라우저가 임시 프로필의 file:// 화면을 새로 고칠 때 localStorage를 통째로 잃는 때가 있음(앱 문제 아님: http 주소·진짜 프로필로는 16번 모두 남음)

## ★ [? 사용법] = HTML 설명서 (12-30, 448)
- 앱 안에 사용법 글은 더 없음. **`tools/manual/manual.html` 한 곳만 고치고** `node tools/manual/mkweb.cjs`(→ `manual/`)와 mkpdf(→ manual.pdf)를 돌림. `manual/`은 직접 고치지 않음
- 제목 id(`s9-6`)는 색인·바로가기가 쓰므로 바꾸지 말 것(절을 더하면 그 장의 다음 번호). 새 장은 `web.index.json`의 groups에, 새 기능 이름은 index에 더함
- 시험: test/pwmanual.cjs(1분 안)·test/pwhelp448.cjs


## ★ 연주모드: 파트보만 열었을 때 (12-30, 444·445)
- 사용자 뜻(꼭 지킬 것): 파트원은 보통 **파트보만** 가짐 — '총보를 열라'고 안내하지 말 것. 개인화된 앱이라 관리자가 총보 소리를 나눠 주는 방식 금지. 연습 순서를 미리 정하지 말 것(끊고 다시, 혼자·여럿 모두). 마커는 음표 있는 마디만
- `pfSole()`(악기 하나인 파일) → 반쪽 넘기기 `pfHalfPlan`/`pfWantPart`·마커 `pfMkOff`. `pfSoleMel()`(그 가운데 선율) → `pfPartRef`(기준 소리에 `R.part`·`R.df`, 진짜 쉼은 `R.sil0`)와 `PF.ear`(`pfPartEar` — 혼자·합주). **합주로 들을 때 `R.sil`은 모두 0이어야 함**(쉼을 '조용함'으로 보면 여린 곳에서 쉼을 건너뜀). 출발마다 `pfEarStart()`
- 445(사용자 카드 '다섯 가지 모두 넣기'): `pfLateStart`(출발 뒤 30초 안에 10dB 넘게 커지면 누른 마디에서 다시 — 내 음이 잘 맞고 있으면 안 함), `pfRestHop`(혼자 + 사이가 쉬는 칸뿐일 때만 마커를 옮김), 타악은 `R.part.perc`, 거리 식 `PF_PW`. **총보 듣기는 그대로여야 함**(444와 똑같은지 same5.mjs로 확인)
- 447: 파트보로 합주를 들을 때 내 쉼에서는 다시 찾지 않음(다른 악기의 장단에 앞으로 건너뛰던 것)
- 446: 두 쪽 보기도 끝 마디 가운데(`turnAt`)에서 넘김, 위 막대 [접기](`PF.fold`, 저절로 나오는 자리는 `pfBars(true, 1)`로 부를 것)
- 값·버린 것·도구는 test/pffollow/README 444·445절. 사용자가 합주에서 써 보고 답할 차례

## ★ 재생은 악보에 적힌 대로 (12-30, 441·442)
- 사용자 원칙(12-30): **'악보가 틀렸어도 재생은 악보대로 재생해야해'**. '2nd time only' 줄은 재생·음원 저장·MIDI에서 두 번째에만(`timeWord`·`timeSpan` 해석기, `timeOnlySkip` 앱, `renderPlan` opts.skip). 범위는 도돌이 끝까지(사용자 카드). 연주모드 기준 소리에는 쓰지 말 것(`timeOnly: false`)
- 442: 차례마다 다른 셈여림·rit.(`timeDirs` 해석기, `timeDirMap` 앱 — 월광 86마디, 연변목가 118마디). '반복시는 f,p 를 조절할것'은 어떻게인지 적혀 있지 않아 그대로
- 443(사용자 '버그를 찾아 고쳐줘'): 연주모드 쉼 표시도 같은 기준(`pfTimeOnly(ord).skip`)으로, 큰보표는 두 줄 모두, MIDI에서 '소리 끄기' 성부 빼기. 줄 끝 주석 뒤에 코드를 이어 쓰면 통째로 주석이 되니 조심(210번 MIDI가 그랬음). 알고도 둔 것: 해석기 `isWords`의 '첫 쪽 첫 단 위 글자 빼기'는 주석 안(살리면 첫 단의 연주 지시 글자가 빠짐), 총보에서 맨 위 줄을 끄면 그 줄에만 적힌 '2nd time 때 rit.'는 반영되지 않음

## ★ 연주모드 템포대로 + 소리로 보정 (12-28 늦은 밤, 417 — 사용자가 티브이로 음원을 틀고 써 본 뒤)
- 사용자 결정(꼭 지킬 것): **소리로는 마커가 절대 뒤로 가거나 건너뛰지 않음**('연주자가 임의로 짚는 경우를 빼고는 소리를 듣고 진행 마커가 앞뒤로 왔다갔다하면 안 돼'). 기본은 템포대로, 소리는 빠르기 맞추기·기다리기. 시작은 시작할 마디를 짚은 순간부터('시작할 마디를 눌러 달라는 메시지'), **다시 시작할 때도 늘 안내**. 쪽 넘기기는 옆으로 밀기(마지막 마디 짚기는 사용자가 뺌). 도돌이표 같은 악보의 연주 순서는 그대로
- 417: `pfSteady`(src/perform-follow.js) = 보여 줄 자리, `pfTrkStart(i, 'tap'|'go'|'snd')`, #pfTap 안내, 옆으로 밀기(touch), #pfMini 작은 [멈춤]·[설정]·[끝내기], 설정 창 [연주모드 끝내기], 휴대폰 멈춤 카드 작게, '자신 없으면 넘기지 않기' 숨김. 잰 것은 test/pffollow/README '템포대로 + 소리로 보정'. 시험 test/pwperform10.cjs
- 418(12-29): 사용자 '공연 때 오동작이 생기면 안 된다' — **평균 인식률보다 공연 중 오동작 없음이 먼저**. 마이크 끊김(pfMicWatch → micx '마이크 끊김 · 빠르기대로' + #pfMiniMic [마이크 다시]), 화면 숨었다 돌아옴(pfVis → 못 들었으면 tap), 쪽 그림 실패(pfPaint 작게 다시·'누르면 다시'), 바탕 빠르기 = 곡 설정 × 연습 빠르기 ±20%(pfSteady band), 기준 소리 열쇠에 rit.·accel.·늘임표. 시험 test/pwperform11.cjs. 미시험: 실제 아이폰의 전화·다른 앱으로 마이크 끊김, 실기기 메모리 부족(기준 소리를 만들 때 9분 곡이면 소리 파일이 수백 MB까지 잠깐 커짐 — 옛 휴대폰은 리허설에서 확인)
- 419(12-29, 사용자 '버그를 찾아서 고쳐줘'·'다 고친 후 보고해'): 공연 중 오동작을 시험으로 재현해 연주모드 8가지 고침 — 마이크를 켜는 중 다시 불리면 마이크가 둘 열려 끝낸 뒤에도 남던 것(`PF.micTok`·`pfMicDrop`), [마이크 다시] 실패 → 마커 멈춤·단추 사라짐(`pfMicRetry`는 새 마이크를 먼저 받음), 마이크가 돌아오면 그 마디 처음으로(`pfTrkStart(i, how, at, rate)` — 가던 칸·빠르기), 끊긴 채 설정 창 → 마커 계속(micx 세기도 `PF.hp`), 듣는 기준 바꾸면 'snd'로 저절로 시작·빠르게 두 번 바꾸면 가운데 것의 소리(`pfEnsureRef`는 만드는 중인 것이 끝난 뒤 열쇠 다시), 펼치는 동안 보는 악보 바꾸면 마이크 안 켜짐(`PF.entering`), 길게 누르기 움직임은 clientX로, 처음 마이크를 못 썼을 때(err)도 [마이크 다시]·칩. 보강: pfLoop가 0.7초 넘게 못 돌았으면 끊김으로 안 셈, `pfAcWake`(아이폰 'interrupted'도 — 끊긴 동안 1초마다·누르기·페달). 펜 필기 inkClean 값 8000. 시험 **test/pwperform12.cjs**(418판 12개 실패 → ALL OK). 그대로 둔 것: 0만 오는 마이크는 2.5초 '멈춤'이 먼저(지휘자 멈춤과 구별 못 함)
- 420(12-29, 사용자 아이패드 사진 '누르면 쪽만 넘어가고 빠져나갈 수 없음'): 사진은 417 전 판(점만 있고 작은 [설정]·[끝내기] 없음 — 밤새 연주모드에 둔 탭, 새 판 알림은 연주모드 뒤에 가려짐). 구석 점 #pfDot = 단추(누르면 막대, 손 잠금이면 지나감 `.pf-lk`), `pfNewVer()` 연주모드 안 새 판 알림(따라가는 중 빼고 판마다 한 번), 손 잠금 끄면 작은 단추 다시. 시험 **test/pwperform13.cjs**(아이패드 세로)
- **421(12-29, 사용자 '아래에 control bar — 중단·나가기·현재 마디·현재 상태, 두껍게 하지 마' + 추천 다섯 가지 '좋아 진행해')**: 늘 보이는 아래 막대 `#pfBar`(40px, 낮은 화면 34px) — [멈춤] `#pfPlay`·[마이크 다시]·상태 `#pfMic`(색 점·글·눈금, 누르면 위 막대)·`#pfPos`·`#pfPg`·`#pfTempo`·`#pfRest`·[설정] `#pfSetBtn`·[나가기] `#pfExit`(따라가는 중 두 번 `pfRunning`/`pfExitSure`), 손 잠금은 [손 잠금] → 5초 단추(`pfLockOpen`). 악보 칸은 막대 위까지(`--pfbb`). 417 작은 단추·420 구석 점·예전 아래 줄은 합침, 위 막대는 도구만. **넣지 않은 것**(공연 중 잘못 누르기): 메모·확대·악기 바꾸기 → 위 막대·[설정]. 시험 **test/pwperform14.cjs**(창 8가지). 사용설명서 17장 그림·PDF도 다시 찍음(두 번째 배포), 케이스 스터디 PDF(프로젝트 파일)도 새 막대로 고침
- **422(12-29, 사용자 '달빛항해를 틀어봤더니 몇마디씩 밀려 — 원인이 뭘까' → 원인 보고 뒤 '따라잡기 고쳐서 배포')**: 유튜브 공연(목멱한마당 2024)으로 재 보니 악보 해석은 맞고, 처음 1분에 소리 따라가기가 1~4 도돌이의 앞 차례(같은 음악)에 붙어 ④기다림으로 마커가 멈춤 + 공연이 9~12 도돌이를 안 함 → 15초(far) 넘게 늦어 끝까지 못 따라잡음(1마디 안 1.8%). `pfSteady` ⑥: 따라가기가 10초(sw 200칸) 동안 끊김 없이 고르게(1초마다 -10~+50칸, 평균 cost < 0.5) 나아가면 far 넘게 늦어도 3배로 미끄러지듯 따라잡음 → 67.7%, 늘봄 두 곡·음반·합성은 그대로. far 제한만 없애면 17마디 앞서 나감(금지). 남은 것: 처음 1분 30초 4~15마디 늦음(되풀이 음악). 영상 소리는 프로젝트 파일 `연주모드/달빛항해_유튜브_목멱2024.mp3`(저장소에 넣지 않음), 시험은 `test/pffollow/README.md` 422번 절
- **423(12-29, 사용자 '고쳐줘' — 처음 1분 30초 늦음)**: 같은 소리가 여러 곳(도돌이 앞·뒤 차례)이면 다시 찾기가 마커 가까운 곳을 고름(`pfSearch` near), 마커 둘레로 돌아오기는 쉽게·마커보다 멀리 뒤로 가기는 까다롭게(`pfTracker.step(q, 마커 자리)`), 마커는 소리와 맞을 때 잰 빠르기를 지킴(`pfSteady` keep · `get rate` → 아래 막대 빠르기). 달빛항해 유튜브(소리로 시작) 처음 100초 26.8 → 83.0%, 전체 77.8 → 93.3%, 늘봄 두 곡·음반·합성 그대로. **시작 방식 '악기 소리가 들어오면 출발'(사용자 같은 때 요청)은 아래 막대 쪽 일** — 시험은 그 방식(eval TAP 없이)을 기준으로 함
- **440(12-30, 사용자 '타악만 들리는 소리는 무시하다가 합주소리가 들리면 그때부터 시작')**: `pfOnset`이 선율로 시작하는 마디는 음 높이로만 출발(mel), '2nd time only' 도돌이는 선율이 나오는 차례에서(`pfTimeOnly`·`pfTuttiI`), `pfTracker`는 15초 넘게 잘 가던 중 가까운 앞마디로 되돌아가기를 까다롭게(calm·bk). **남은 약점**: 연습실 달빛항해에서 내 악기를 해금으로 고르면 14마디부터 30초쯤 2마디 앞섬, 악보대로 9~12마디를 두 번으로 두면 13마디에서 4~5마디 늦음(8초쯤 — 연주 순서 칸으로 해결)
- **439(12-29, 사용자 '지금의 코드가 최선인지 검토, 더 나은 방식 추천' → 카드 '둘 다 넣기')**: ① 내 악기 대비 — 합주를 들을 때 '내 악기'가 있으면 내 악기가 6dB 큰 기준 소리도 만들어(`pfAltRef` → `R.alt`) `pfDist`가 가까운 쪽 ② 조율 맞추기 — `pfLive(PF_TUNES)`·`pfTuner`(지금보다 0.15 넘게 잘 맞을 때만 바꿈 — 더 쉽게 바꾸면 달빛항해 국악고가 95 → 87%) ③ 다시 찾기는 마커 60초 앞까지만·어중간하게 맞는 곳(0.57 넘음)·악보가 쉬는 곳으로는 안 감. 값·표·버린 것은 test/pffollow/README.md 439. **남은 약점**: 장구·북 소리가 앱 소리와 높이가 다르고 아주 크면(12dB) 프론티어 53~77%·월광 83%, 달빛항해 끝 늘임표 앞섬은 그대로. 실제 태블릿·합주에서 **아직 안 써 봄**. 시험 **test/pwperform20.cjs**
- **438(12-29, 사용자 '코드를 리뷰하면서 정확도를 더 높이기 위한 방법을 찾아봐')**: `pfTracker`를 새로 만듦 — 자리만 보던 온라인 DTW → **자리 × 빠르기 확률**(값 표는 test/pffollow/README.md 438). 공연 녹음 96번 1마디 안 95.5 → 98.8%, 가장 나쁜 경우 79.8 → 93.1%. 터치로 옮길 때 그동안 잰 빠르기(`PF.trk.tempo`)를 이어 쓰고 앞쪽 반 마디에서도 시작. **남은 약점**: 달빛항해 끝 늘임표 뒤 긴 멈춤에서 2~3마디 앞섬(국악고 30초쯤), 월광 166~200마디(늘임표 뒤 장단 되풀이)는 많이 시끄러우면(−15dB) 늦음, 연습 빠르기를 안 맞춘 70% 연주는 예전과 같이 57%, 많이 시끄러우면 저절로 출발을 못 할 때가 있음(48번 가운데 2번 — [바로 출발]). 예전 따라가기는 git df79475
- **437(12-29, 사용자 '버그를 찾아 수정하고 코드를 리뷰')**: 연주모드 코드 점검 — 기준 소리는 솔로·음소거와 상관없이(`pfGains`), 마디 목록이 바뀌면 새로(`PF.ref.bars`), 확대한 채 놓쳐도 화면이 따라감, 페달 되풀이 자판 무시, 두 손가락·쪽 넘어간 순간의 잘못 옮기기, [이어서]는 그 마디 쪽으로, '빠르기대로' + 구간의 마커 자리(`pfOrder` beat, `pfPosTo`). 시험 **test/pwperform19.cjs**(묶음 1~4를 나눠 함께 돌리면 1분). 연주 순서(차례 번호)는 방법·기준 소리마다 다르니 바꿀 때 `pfPosTo`로 옮길 것
- **436(12-29, 사용자 '연주모드에서 스와이프 제스처 정도만 적용해줘' — 카메라 앞 손짓으로 읽음)**: `src/pf-gesture.js`·`#pfGest`(처음엔 꺼짐, '시험'). 진짜 사람 손·아이패드·무대 조명은 **아직 안 써 봄**(손 사진을 움직인 영상으로만 시험) — 사용자가 써 보고 값(`pfSwipe` size·dist)을 맞출 것. 파일로 연 앱(file://)에서는 브라우저가 module Worker를 막아 안 됨
- **435(12-29, 사용자 '현재 위치가 틀리면 터치해서 알려주기'·'터치하면 바로 옮기고 페이지는 스와이프')**: 마커가 있는 방법(소리 듣고·앱 연주·빠르기대로)은 마디 누르기 = `pfFrom`(길게 → 짧게도), 쪽은 밀기·마우스 끌기·페달. `pfTapOn()`. '여기로 옮기기' 확인 단추는 사용자가 뺌('연주 중엔 바쁨'). 저절로 쪽이 넘어간 0.5초(`PF.viewT`)·막 출발한 마디(`PF.goAt` 1.5초)는 받지 않음
- **434(12-29, 사용자 '다듬어서 넣기')**: 따라가기 값 stay 0.3·skip 0.2 + 앞서 달아남 막기(`fwdFar`·`backMax`·pfSteady ⑦ `bw`)·늘임표 다음 마디 `R.free`(`pfFreeFrames`)·타악 첫머리 `stabW` — 공연 음원 12개 평균 80 → 96%. 값을 바꿀 때는 앞서 달아남(월광 진주)부터 볼 것: stay 0.25·0.35, skip 0.15, fwdFar·backMax 빼기는 모두 30초 넘게 앞서는 경우가 생김(test/pffollow/README '434번')
- **433(12-29, 사용자 '악보파일 버튼 옆에 악보닫기 버튼 → 초기화면')**: 위 막대 `#closeBtn` → `closeScore()`(resetEmpty + 보관함이면 보관함 첫 화면), 읽는 중 `closeBusy` 흐리게. 위 막대에 단추를 더할 때는 폭 320~1440 겹침을 test/pwclose.cjs로 확인
- **431(12-29, 사용자 '커서 모양 바꾸기 — 지우개·펜·두꺼운 형광펜·기호 모양')**: `inkCursor()` → `--ink-cur`(32×32 SVG, 끝점 펜 3,29·형광펜 5,27·지우개 6,26·기호 16,16 = 실제로 그려지는 자리), 원본 악보 보기·연주모드 메모 줄 둘 다. 432(사용자 '아이콘들은 무채색으로'): 커서는 회색·검정만, 고른 색과 상관없음. 시험 pwinkcur(24). 원본 보기에서 기호→지우개로 바꾸면 도구 줄 높이가 줄어 악보가 약 50화소 올라감(예전부터, 그대로 둠)
- **430(12-29, 사용자 '마커를 휙휙 말고 템포에 맞춰 천천히'·'추천 대책 구현')**: 마커 빠르기 고르게 `PF_SD`(smooth 0.05·ef 0.1·fa 4) — 9곡 정확도 그대로, 멈칫 절반·휙 1/3 줄어듦. 빠르기 지도·확실한 곳 찾기는 재 보니 효과가 없거나 믿을 수 없어 앱에 넣지 않음(test/pffollow/README '430번'). 남은 한계 = 소리 맞춤이 엉뚱한 곳에 붙는 것(프론티어 KBS 45%·월광 진주 74%)
- **428(12-29, 사용자 '들어갈 때 새 창이 마이크 허용 창을 가림'·'시작하면 자동으로 켜고 종료하면 끄도록')**: `pfMicAsk` — 마이크 먼저(`PF.micPre`) → 허락 뒤 `pfFs` 전체 화면(늦으면 `PF.fsLater` 다음 누르기), 처음 쓰는 기기도 들어갈 때 켬. 허락 창은 브라우저 것 — '방문할 때마다 허용' 안내. 시험 pwperform16 ①~⑥
- **429(12-29, 사용자 '소리듣기를 안 쓰는 옵션 — 전체화면·확대·넘기기·메모, 비상시 악보뷰어, 눈에 잘 띄게')**: 설정 창 맨 위 큰 두 칸 `.pf-mode`(소리 듣고 따라가기 / 악보만 보기 = 예전 '직접' hand) + 작은 연습용 [앱 연주에 맞춰]·[빠르기대로], `pfSetModeUI`(칸·빈 열 숨김·[악보 보기]). 시험 pwperform16 ⑦⑧
- **427(12-29, 사용자 '마커를 휙휙 말고 마디 따라 템포에 맞춰 천천히, 끊어지지 않게')**: ▼가 마디 안을 `PF.pos.f`대로 지나감(`pfMkRange`·`mk.xa/xb`, CSS 전환 0.16초, 마디 바뀌면 바로). 다음: 마커 빠르기 자체를 고르게(`pfSteady` 시험 옵션 `smooth`·`ef`·`vmax`·`vmin` — 기본 0 = 예전, 잣대 = 공연 음원 9개 '멈칫·휙·빠르기 차이')
- **426(12-29, 사용자 '중단했다가 다시 시작할 때 resume 옆에 시작 마디 입력칸')**: 멈춤 카드 `[▶ 이어서] [칸] 마디부터`(`pfResumeGo`·`pfResumeLbl`, 처음 값 = 멈춘 마디, 다른 번호면 'n마디부터'). 저절로 멈춘 때는 '마디 [칸] [가기]' 그대로. 시험 pwperform10·4
- **425(12-29, 사용자 공연 음원 9개 시험 → '둘 다 고쳐 줘')**: ① `pfOnset` 타악만 첫머리 → 4초(`win2`) 보고 장단 0.4(`ol`) — 미락흘 달달·늘봄 출발 ② `pfSteady` `up`(늦을 때 곡 설정 빠르기 밑으로 안 감)·`sc2`/`far2`(60초 안 따라잡기 cost 0.6)·`wmax`(7초보다 멀리 뒤면 기다리지 않음), `pfTracker` `fwdStrict`(마커보다 20초 넘게 앞으로 건너뛰기 까다롭게). 1마디 안: 달빛 KBS 94·국악고 86·미락흘 강원 96·달달 84·늘봄 93·월광 늘봄 84·진주 71·프론티어 KBS 45·양방언 72%(424는 월광 57·55, 미락흘 둘 출발 못 함). 예전 시험 같거나 나음(국악고 잡음 판만 85.5 → 81.4). 녹음·정답·도구는 저장소 밖(프로젝트 파일 연주모드/공연음원시험/, test/pffollow/README.md 425번). **더 올릴 길(사용자에게 제안 — 13:5x KST '50~70%로는 못 씀')**: 소리만으로는 같은 소리가 여러 곳이라 한계. 오프라인 시험에서 '빠르기 지도(악보 빠르기 또는 다른 녹음) + 15초마다 맞는 자리 하나'면 9곡 모두 93~100%, 늘봄 연습 녹음 지도 → 늘봄 공연은 30초마다 100% → 다음 일: ① 소리로 '틀림없는 곳'을 얼마나 자주 찾는지 재기 ② 확실할 때만 소리를 믿고 그 사이는 빠르기 지도대로 가는 마커 시험 ③ 우리 악단 연습 녹음으로 빠르기 지도 만들기
- **424(12-29, 사용자 '컨트롤바에도 원형 시작 버튼 + 시작하면 바로 템포를 세지 말고 악기 소리가 들어오면 그때부터')**: 아래 막대 동그란 `#pfPlay`(`pfRound` — ▶ 시작 / 깜빡이는 ▶ 바로 출발 / ‖ 멈춤, 스페이스 같음). 시작 = 보이는 쪽의 마커 마디(없으면 첫 마디 — `pfStartI`), 마디 누르기(멈춤·기다림 중)·[이어서]·카드 [n마디에서 시작]도 `pfStartSnd` → 기다림(wait) → `pfOnset`(perform-follow.js — 솟은 소리를 2초 보고 크기·크로마 고름·기준 소리 박/음 높이로 판단)이 찾으면 `pfOnsetGo`(찾은 칸부터 다시 넣어 앞으로). 같은 마디 한 번 더·[바로 출발] = 그 순간부터, '쉬는 마디 세기' 켜면 예전처럼. 앱 연주·빠르기대로는 ▶ = 바로 시작. 시험: `test/pffollow/onset.mjs`(100가지 — 말소리·박수·조율·카운트에 출발 0), `pwperform15`(가짜 마이크), pwperform10~14 새 흐름에 맞춤. 녹음 시험: 첫 음에 짚기와 같은 정확도(프론티어 88.8 · 미락흘 98.7 · 음반 88.8 · 달빛 93.3%), 달빛 영상을 박수·사회부터 넣어도 첫 음에 출발. **내 판단(사용자 확인 전)**: 기다리는 동안 [나가기]도 두 번, 자동 멈춤 뒤 이어 가기는 예전처럼 아무 소리나(2.5초 쉼 뒤 — 고칠 만함), 알아채는 2~3초 동안 마커는 시작 마디에 머묾
- 남은 것: 코디네이터가 제안한 '공연용' 설정은 사용자 답 없음. 인식률을 더 올릴 길(제안만): 늘봄 실제 녹음을 기준 소리로 쓰기(앱이 만든 소리 대신), 지휘자 태블릿 하나가 넘기고 단원 태블릿이 따라오기(서버 필요)

## ★ 펜 필기 (12-28~, 사용자 '펜글씨·기호 그려 넣기·손글씨 글꼴') — 3단계로 나눠 배포
- 3(415 끝) [PDF에 저장]에 필기(inkPdfOps·memoPdfTarget), 손글씨 글꼴 셋 더(또박·동글·연필), 다시 저장 때 개체 지움 — 펜 필기 세 단계 모두 끝
- 2(414 끝) 원본 악보 보기 [✏️ 메모 쓰기] 줄에도 같은 도구(inkBarTo), svPages 칸마다 SVG
- 1(413 끝) 연주모드 메모 줄 [글·펜·형광펜·기호·지우개]·↶, 자료 `state.inks`(PDF 쪽 pt 좌표, 메모와 같은 저장·공유) → 2 원본 악보 보기에서도 쓰고 보기(svPages 쪽마다 같은 SVG 층, 편집 막대 [📝 메모 ▾]에 펜) → 3 [PDF에 저장]에 획·기호 그려 넣기(memoPdfSave — ScoreWorksMemos에 inks도), 손글씨 글꼴 두세 개 더(MEMO_FONTS — 이미 손글씨·붓글씨 있음), 사용설명서 그림
- 메모(마디 번호에 붙음)와 달리 필기는 쪽 자리에 붙음 — 따로 올린 파트보 PDF에 그린 것은 그 파트보에만('L:<열쇠>')

## ★ 연주모드 마커·먼 건너뜀 (12-28, 410·411·412 main 배포 끝)
- 410 사용자 '마디 전체를 칠하면 잘못 읽어도 시선이 간다 → 마디 위 마커로': 지금 마디 = 마디 위 가운데 쪽빛 ▼(`#pfHl::before`, 상자 자리는 그대로 투명 — 확대 따라가기·시험이 씀), 자신 없음·놓침이면 흐리게(`#pf[data-st]`), 들어갈 마디 = 속 빈 ▽(`#pfIn`). 12-27의 '마커 없이 색만' 결정을 사용자가 바꿈
- 412 사용자 '마커는 마디 중앙, 총보는 각 악기마다': 마커 = 악기 오선마다 그 마디 가운데 위(`r.mk`, pfMidX·pfMkY·pfMkPaint), ▽는 내 악기 오선 위. 같이: 360px 휴대폰 위 막대 칩 겹침(`.pf .pf-top .btn`). 케이스 스터디 PDF(/mnt/project-files/연주모드/)도 함께 고침 — 연주모드가 바뀌면 사용설명서 17장·사용법 창·케이스 스터디 세 곳
- 411 늘봄 실제 녹음(프로젝트 파일 uploads/hearth/85dde218…·1b11308f…, 저장소엔 없음)으로 재 보니 미락흘 처음(1~8마디 타악만) 4초 만에 126마디로 47초, 프론티어 2:25·4:00에 같은 가락으로 건너뜀 → pfTracker 다시 찾기에 먼 건너뜀 막기(README 연주모드·test/pffollow/README '늘봄 실제 녹음 시험'). 맞는 쪽 시간 미락흘 89→99%, 프론티어 88→94%
- 남은 것: 실제 무대·실제 블루투스 페달은 여전히 미시험. 같은 휴대폰으로 음원을 틀며 연주모드는 아이폰에서 다른 앱 소리가 멈출 수 있음(미시험) — 사용자에게 '다른 기기로 틀기' 안내함

## ★ 화면 색 테마 (12-28, 409 main 배포 끝)
- 사용자 요청 '색상 테마 다섯 개쯤, 취향대로'. 시안 1의 백자는 '한지와 비슷' → 빼고 남색 밤. 결정: **자동(처음 값)·한지·청자·홍매·먹·남색 밤**, 위 막대 [🎨] 판, 이 기기에만(`hapju-theme`)
- 구조: 머리 짧은 스크립트(그리기 전) + CSS '색상 테마' 묶음(`:root[data-pal=…]`, 남색 밤은 `[data-theme="dark"][data-pal="nam"]`) + JS `THEMES`·themeApply·themeSet·themePop(훅 `window.__theme`). 새 테마 = 세 곳. 악보 종이·재생 노랑·편집 자주·악기 갈래 색은 테마와 상관없이 같게 둘 것
- 하드코딩 색(약 220가지)은 그대로라 새 화면을 만들 때는 `--c-*`를 쓸 것(그래야 테마를 따름). 시험 `node test/pwtheme.cjs`, 대비 `THEMES=… node test/pwcontrast.cjs`, 사용설명서 그림 `tools/manual/mancap14.cjs`(19장)

## 408번(12-28) 따라가기 줄바꿈 늦음 — 끝남
- 사용자 신고(소나기 총보): 다음 줄 두 번째 마디에서야 화면이 내려감 → svPlaceScroll이 세로·가로 scrollTo를 따로 두 번 불러 두 번째가 첫 번째(부드럽게)를 끊음(크기 +로 옆으로 넘칠 때). 한 번에 옮기고, 0.9초 안 한쪽만 옮길 때도 가던 자리(wrap._go)를 함께. 시험 test/pw408.cjs. **악보 칸 스크롤은 scrollTo를 한 번만**(연주모드 pfZFollow는 원래 한 번)

## ★ 악보 보관함 (12-28~, 사용자 '코드작업을 시작해') — 398·399·400·401(사용설명서 18장)·402([새 곡 넣기] 단추 숨김)·403(목록으로 보기)·404(보관함 화면 토큰 넣기·⬇ 곡 폴더째 zip)·405(곡 페이지 경로 크게·탭 = 첫 화면)·406(버그: 총보 고르기·악기 이름·보관 폴더·알림)·407(처음 열 때 공유 설정 더 최근 것·다른 파일 물음) main 배포
- 사용자 요구: GitHub에 곡 이름 폴더마다 총보·파트보 → 관리자 토큰 기기에서 바로 열기 → 거기서 고친 곡 설정·음 수정은 그대로 저장. **파일 열기 창 방식은 쓰지 말 것**. 단원 공유는 **[단원에게 공유]를 누를 때만**(12-28 결정 — 자동 저장은 비공개 보관함에만, 공개 저장소 main 커밋은 Pages 빌드라서)
- 시안(디자인 캔버스 8장) https://claude.ai/artifact/B69aGvpaq6jBXgVszh33s5 — 0 구조, 1 보관함 홈, 2 곡 페이지, 3 연 뒤 저장 판, 4 저장 표시 5가지·두 기기 겹침 띠, 5 새 곡 넣기(홈 안에서 펼침), 6 [저장] 칸 관리자, 7 휴대폰
- 보관함 저장소 **commst/scoreworks-library**(비공개, 12-28 사용자 결정으로 만듦, 기본 브랜치 dev). 사용자는 토큰의 저장소 선택에 이 저장소를 더해야 함
- 398(끝): 보관함 홈·곡 페이지·열기·이 기기에 받아 두기·[‹ 보관함]·[저장] 칸 저장소/기기 이름. 코드는 `// ---------- 398번: GitHub 악보 보관함` 묶음(전역은 var — LIB), CSS `/* 398번 */`, 시험 test/pwlib.cjs
- 399(끝): 저절로 저장·합치기·인터넷 없을 때·저장 표시/판·[단원에게 공유] — `// ---------- 399번` 묶음, 시험 test/pwlib2.cjs(가짜 git 저장소). 첫 화면 단추 [총보 열기]·[파트보 열기]·탭 [이 기기에서 열기](사용자 12-28 11:25). 사용설명서 그림·PDF(01_welcome 등)는 400 뒤 보관함 장과 함께 다시 찍기
- (399 설계 메모) 고치고 10초 뒤 scoreworks.json + _보관함.json을 git data API로 커밋 하나(ref → commit → tree → commit → PATCH ref force:false, 422면 다시 받아 합침), 커밋 메시지에 바뀐 것·기기 이름, 위 막대 저장 표시 5가지(저장됨·저장 중·기기에 모아 둠·겹침·실패) + 저장 판, 인터넷 없으면 기기에 모았다가 올림(받은 판을 base로 3-way), [단원에게 공유] = ghSave 길(묻지 않고) + sharedAt·sinceShare
- 400(끝): [새 곡 넣기](홈 안 #libNew — 곡 이름 + 총보 + 파트보 → git/blobs base64 → tree(sha) → commit → ref, 빈 저장소 409면 contents PUT README.md로 시작)·곡 페이지 [총보·파트보 더하기](같은 칸, 폴더 고정)·저장 기록 [이때로](libRevert — contents?ref=커밋 → 새 커밋, 열어 둔 곡이면 libAdopt, 그때 없던 악보 = 음 수정 없음)·두 기기 겹침(libMerge cl → LIB.conf → 저장 표시 .cf 빨간 점 + 저장 판 .lib-pop-cf [그 기기 것으로 바꾸기] libConfTake). `// ---------- 400번` 묶음, CSS `/* 400번 */`, 시험 test/pwlib3.cjs(빈 저장소에서 시작하는 가짜 git, commits?path 거름)
- 401(끝): 사용설명서 18장 '악보 보관함'(81~86쪽) — 그림은 새 tools/manual/mancap13.cjs(가짜 GitHub 보관함, 66~73번), 01_welcome·11c_share는 mancap12 ONLY로 다시. PDF는 tools/manual/fonts/에 PretendardVariable.woff2·outfit woff2를 두고(저장소엔 안 넣음 — $SW_ROOT/work/fonts에서 복사) ~/.fonts에 Pretendard OTF → mkpdf → shrinkpdf(pip install pikepdf). 1~17장 쪽 번호 그대로 확인(pypdf로 장 제목 쪽 뽑기). test/pw367 고침(항목 24, 쪽 수 pdf.js)
- 402(끝, 사용자 12-28 12:04 '새 곡넣기 기능은 일단 빼줘'): 홈 [새 곡 넣기] 단추만 hidden(코드·칸은 그대로 — 곡 페이지 [총보·파트보 더하기]가 같은 칸을 씀). 되살리면 빈 보관함 안내·사용법·사용설명서 18-4도 함께 되돌릴 것
- 403(끝, 사용자 12-28 12:10 '리스트로 보기도'): ‘전체 곡’ 줄 [카드 | 목록](#libViewSeg, hapju-lib-view) — 목록 줄 libRow(.lib-row/.lib-rm), 이번 연주회 줄도. 시험 pwlib 12절
- 404(끝, 사용자 12-28 12:15 '보관함에도 access token 입력 화면'·'저장됐으면 저장된 상태, 없으면 입력창', 12:17 '메인 내려받기는 총보·파트보 모두 폴더째 zip'): 토큰 없는 기기 첫 화면 [관리자 · 악보 보관함](#lvLibAdmin, LIB.wantTok) → 보관함 탭 + #libTokForm(body.lib-notok로 다른 칸 숨김), 저장 libTokSave(Bearer/token 떼기·20글자 미만 거절 → GH_TOKEN_KEY·ghSaveVis·libGo('lib')), 토큰 있으면 #libTokSt(가림·연결 상태 libTokRender·[바꾸기] LIB.tokEdit·[지우기]). 카드·목록 ⬇ = libDlBtn → libDownload(s, 모두, zip). 시험 test/pwlib4.cjs, 사용설명서 18-1 4번 + 75_lib_token
- 405(끝, 사용자 12-28 12:32 '경로가 너무 작아'·'악보보관함 단추를 누르면 초기화면으로'): .lib-crumb/.lib-back CSS `/* 405번 */`(44px 알약), #lvTabLib 클릭 → libGo('lib') + libShowSong(null). 시험 pwlib 13절
- 406(끝, 사용자 12-28 13:02 '버그를 찾아서 수정해줘'): 사용자가 실제로 올린 모양 = **곡 폴더에 파일을 모두 함께**('곡 - Full Score.pdf'·'곡 - 대금.pdf', 파트보/ 없음, 폴더 이름과 파일 앞머리가 다른 곳 있음, '보관(원본)/' 하위 폴더 하나). libParse 총보 고르기(총보 이름 없으면 파트보만)·libInstName(libLead·폴더 낱말·날짜·괄호)·LIB_SKIP_DIR·libErrW·LIB.code 초기화. 시험 pwlib5(이름만 — 빠름)·pwlib2 12절. 이 세션은 commst/scoreworks-library를 읽기로 붙여 파일 이름만 확인(blob 없이 clone)
- 407(끝, 사용자 카드 13:24 '더 새 쪽 쓰고 다른 파일도 찾기'): libApplyRemote !J 갈래 — 같은 PDF 공유 설정 vs 이 기기(연 때 시각 LIB.loc0) 더 최근 것, 없으면 ghFindAlt(폴더·곡 이름) → ghOfferShow(…, lib, alt) 물음. 시험 pwlib6
- 사용자 할 일: 저장 토큰의 저장소 선택에 commst/scoreworks-library 더하기(Contents Read and write) → 관리자 기기 첫 화면 [관리자 · 악보 보관함]에서 토큰 넣기(이미 넣었으면 보관함 탭) → GitHub에서 곡 폴더째 올리기([새 곡 넣기]는 402에 숨김)

## ★ 연주모드 (12-27~, 사용자 '설계안대로 만들어 시험판 배포') — 4단계 모두 main 배포 끝(388~392), 사용설명서 17장(393), 마지막 점검(394), 보기에서 고른 악기·내 악기(397)
- 사용자 요구: 원본 악보 전체화면 · 지금 위치 표시 · 연주 소리를 듣고 자동 쪽 넘김. 목적 = **공연 무대·합주 연습에서 종이 악보 대신 태블릿**. 위치는 **마커 없이 색만, 종이보다 약간 짙은 무채색**(rgba(0,0,0,.08), 어두운 무대 .12). 합주 중 멈추고 메모 → **[저장]**('다 됨' 아님). 확대한 채로도 동작
- 설계안(디자인 캔버스 11장) https://claude.ai/artifact/5Q12T6vQo15pGNWcYYJ859 · 시안 문서(경우별 동작·정확도) https://claude.ai/artifact/Squ2CVQJEq55ffCqLNMHJn
- 코드: `src/perform-follow.js`(build.py가 `/*__FOLLOW__*/`에 넣음 — 16kHz, 0.05초 칸 크로마(평균 뺌)·어택 → 온라인 DTW `pfTracker`, 쉼 세기·쉼 끝 건너뛰기, 1초마다 3초 조각 다시 찾기, `rate` = 실제 빠르기), 화면은 template의 '388번' 묶음(CSS·`#pf` 마크업·JS `PF`, 훅 `window.__pf` — hear/setOpen/status/setPos/turn…). 설정은 `hapju-perform`(v2) — 처음 기기는 설정 창부터, [연주 시작]을 누를 때만 마이크
- 기준 소리 = `buildAudio(…, o)`(카운트인·메트로놈 없이 100%). 듣기: 합주(총보 기본) / 혼자 연습(내 악기·다른 악기 — `state.solo`를 잠깐 바꿔 만듦) / 파트보는 그 줄 하나
- 단계: **1(388 끝)** 위 막대 한 줄·설정 창·회색 위치·상태 칩·구석 점·무대 설정(어두운 무대·손 잠금·자신 없으면 넘기지 않기)·페달 키 맞추기·늦게 들어올 때 카드 → **2(389 끝)** 보는 악보: 총보 / 내 파트보([악보 추가]로 함께 올린 파트보 PDF) / 내 파트만(총보에서 뽑은 인쇄 모양 배치, 쪽 모양 = 화면 칸 모양) — 소리는 늘 총보(합주), `PF.V`·`pfLookApply`. 파트보만 연 경우의 같은 곡 총보 연결은 안 함 → **3(390 끝)** 멈춤 카드(2.5초 조용 + 기준 소리는 쉬는 곳 아님)·바로 가기(연습 번호·마디 번호)·메모 쓰기(듣기 쉼, 마디 메모 자료 그대로 — where `pf`, 자주 쓰는 말) [저장] + [PDF에도 저장](332번), 끝낼 때 `PF.memoNew` 있으면 묻기 → **391(사용자 추가)** '소리 듣고'에도 [멈춤]/[이어서](`PF.hp`, 스페이스)·연주모드 동안 화면 꺼짐 막기(wakeWant에 PF.on, 풀리면 다시, 예비 동영상 `src/pf-nosleep.js` — iOS 18.4 전 홈 화면 앱·Wake Lock 없음/거절) → **4(392 끝)** 확대(쪽 맞춤·폭 맞춤·크게(단 나눠 이어 붙임)·직접 — 두 손가락·Ctrl+휠·+ − 0), 굴려 따라가기(`PF.Z`·pfZFollow, `PF.zGoal`로 앱이 굴린 scroll 구분), 손으로 옮기면 5초 쉼 + [지금 n마디로 돌아가기], 총보처럼 화면보다 높은 단은 옮긴 높이 기억(`zoffF`), 악보마다 기억(`zoomBy`) → 사용설명서 17장(393 끝, 69~73쪽) → 전체 버그 점검 → 케이스 스터디 PDF
- 시험: `node test/pwperform2.cjs 9203ad49 52f7f3f4 [그림]`(마이크 없이 화면 25개), `node test/pwperform3.cjs 9203ad49 52f7f3f4`(보는 악보 23개), `node test/pwperform4.cjs 9203ad49`(멈춤·메모 28개 — pdf-lib 필요), `node test/pwperform5.cjs 9203ad49`([멈춤]·화면 꺼짐 막기 26개), `node test/pwperform6.cjs 9203ad49 52f7f3f4`(확대 38개), `node test/pwperform.cjs <접두어> <wav> pc|ipad all <그림> <초>`(크롬 가짜 마이크 `--use-file-for-fake-audio-capture=WAV%noloop`), `test/pffollow/`(Node 마디 오차 — README). 12-27: 합성 합주 98~100%, 프론티어 실제 음원 85%(한 마디 안 91%), 혼자 연습 대금·파트보 100%, 대금 혼자인데 합주 기준 31%·합주인데 파트보 기준 28%(쓸 수 없음 — 안내)
- 사용자 요청(12-27 13:31): 모든 작업이 끝나면 **연주모드 활용 케이스 스터디 PDF**(합주 연습·중간에 멈추고 메모·임의 마디부터 다시·공연장에서 시작 등 협의한 경우 모두, 배포된 실제 동작 기준) → **12-27 만듦**(17쪽, 케이스 14가지 + 부록. 프로젝트 파일 `연주모드/연주모드_활용하기_케이스스터디.pdf`, 원본 html·그림은 `연주모드/케이스스터디_원본/` — 샘플 악보 그림이 있어 이 저장소에는 넣지 않음. 연주모드 동작이 바뀌면 함께 고칠 것)
- 394(12-27, 사용자 '작업이 모두 끝나면 버그가 있는지 다시 한번 점검'): 가장자리 경우 25가지를 돌려 3가지 고침 — 직접으로 바꾸면 PF.pos·PF.rest 지움, 지금 마디 없을 때 pfTurn(0)이 지금 쪽을 다시(쪽 보기·화면 돌림), 메모 쓰는 중 resize는 미뤘다가 memoEndEdit 뒤 pfFit(안드로이드 화면 자판). 시험 `node test/pwperform7.cjs 9203ad49`
- 395(12-27, 사용자 '연주모드 활용하기 매뉴얼을 사용설명서 및 사용하기 매뉴얼에 반영'): 케이스 스터디 내용을 사용설명서 17장(17-7 '이럴 때 이렇게' 14가지 표 등, 그림 62·63, 78쪽)과 [? 사용법] 창 '연주모드 — 이럴 때 이렇게'([설명서 77쪽])에. 연주모드 동작이 바뀌면 이 세 곳(사용설명서 17장·사용법 창·케이스 스터디 PDF)을 함께 고칠 것
- 396(12-27 사용자 제보 '휴대폰에서는 연주모드가 안보이네'): 900px 이하는 보기 줄(#vsBar) 오른쪽 #vsPerform(360px 미만 아이콘만), [보기 설정 ▾] 안 #svPerform은 뺌. 시험 `node test/pwperform8.cjs`
- 397(12-27 22:36 KST 사용자 '보기에서 악기를 선택한 후 연주모드 → 선택한 악기만 인쇄모양, 두 개 이상도, 내 악기는 따로 고르고 안 골라도 실행'): 들어갈 때 보는 악보 = [보기 ▾] 고른 악기(`pfEnterLook`/`pfViewLook`, 여럿은 `PF.look = 'prns:키|키'` → `pfPrnBuild`가 단마다 고른 오선을 모음, `V.keys`·`V.geos`, 마디 자리 = 고른 오선 모두 덮는 한 칸). '총보 전체'면 총보(설정에서 고른 내 파트보 pdf만 `lookBy`로 이어 씀 — 설정에서 고른 '악기 하나만'은 그 연주모드 동안만). 설정 창 '내 악기' `#pfMy`(`PF.myBy` 악보마다, '' = 고르지 않음) → `pfMine`. 시험 `node test/pwperform9.cjs`(24개). 사용설명서 17-2 그림 64_pf_multi·65_pf_my, PDF 80쪽(17-7 = 79쪽). **케이스 스터디 PDF도 같은 내용으로 고침**(아래 경로)
- 아직 못 한 시험: 실제 아이폰·아이패드의 화면 꺼짐 막기(특히 홈 화면 앱 예비 동영상), 실제 블루투스 페달(아이패드는 페달 연결 시 화면 자판 숨음 → 메모는 펜슬 손글씨), 실제 무대·연습실 소리

## ★ 디자인 개편 (12-25~) — 진행 중
- 발표 자료: https://claude.ai/artifact/NSVcxYsVohNgeTxnYc3p25 (23장). 사용자 12-25 "이제 수정을 시작해". 정할 것 세 가지는 추천안: 바탕 한지색, 떠 있는 어두운 연주 막대, 1단계부터 차례로. 사용자 요청으로 **악기 맵(켜기·끄기 타일) 컨셉은 살림**(구역 맵·옅은 가족 색·스크롤 없이), **메모 글꼴 네 가지 더함**(나눔손글씨 펜·붓, 고운바탕, 도현 — OFL)
- 단계: 1 토큰(372 끝) → 2 기본 부품(단추·고르기 칸·스위치·칩·메뉴·알림) → 3 선 아이콘(Lucide 약 30개 SVG) → 4 화면별(연주 막대 → 연습 화면 → 편집 → 악기 맵 → 메모 글꼴) → 5 휴대폰·어두운 모드·사용설명서 그림. 단계마다 main 배포. 단추 id는 그대로(시험 선택자)
- 387(12-26, 사용자): 홈 화면에 아이콘 만들기 단추(`#a2hsBtn` 첫 화면·`#a2hsBtn2` 사용법 창). 머리의 짧은 `<script>`가 `beforeinstallprompt`를 `window.__bip`에 받아 둠 — build.py 머리 정규식이 `<script>[^<]*</script>`도 받게 고침(머리 스크립트에 '<' 쓰지 말 것). 아이폰은 웹페이지가 설치할 수 없어(Safari에 설치 API 없음, 12-26 확인) 브라우저별 안내 창 `a2hsGuide`. 시험 pwa2hs. pwoffline '사용설명서 206' 1개는 386판에서도 실패(이번 회귀 아님)
- 386(12-26, 사용자): [전 구간] 켜짐 표시 rangeAllSync()(범위 = 곡 전체면 aria-pressed, updateOut·changed·dockMoreSync에서 — 시험 pw383 ⑪)
- 385(12-26, 사용자): 연주 막대 [전 구간 | 구간 반복 | 구간 고르기] 붙은 한 묶음(PC — DOM 그대로, #dockLoop·#abPick을 gap+1px 왼쪽으로 당김, 시험 pw383 ⑩)
- 384(12-26, 사용자 제안): 연주 막대·저장 칸 [전곡] → [전 구간](#rangeAll·#sAll id 그대로, 곡 전체 뜻의 '전곡'은 그대로), 연주 막대 아래 줄 단추를 창 폭에 맞춰 고르게(묶음마다 margin-left auto, 901~1199px 한 줄 — 시험 pw383 ⑩)
- 383(12-26, 사용자 화면 다듬기 16가지): [더 보기] 없애고 #viewJg 보기 줄에, 머리 부분 얇게(악보 칸 257→189px), 황종·한자 svBaseSync(율명 보이는 곳만), [재생 ○ 편집] 스위치 #svModeSw(글 '재생', id 그대로), 메모 꼬리표 [메모 입력], [📄 PDF 만들기], 인쇄 모양 띠 그림자 없앰·첫 띠 작곡 글 가림, 나란히 왼쪽도 인쇄 모양(prnOn 'side', 인식 칸은 prnRecOn), 단추·고르기 칸 폭, 저장된 악보 [모두 지우기]. CSS는 맨 끝 '383번' 묶음. 시험 pw383
- 382: 연습 번호를 진행 막대 위 눈금으로(시안대로, rehMarks·rehSnap, PC 진행 막대 한 줄 전체·휴대폰 지금/다음 글자만, 시험 pwrehmarks) — 미룬 것 없음
- 381: 어두운 모드 점검(고칠 것 없음), 사용설명서 그림 다시·55_inst_map·PDF 67쪽, 사용법 창 쪽 링크 +1. **디자인 개편(372~381) 모두 끝남** — 남은 생각거리: 악기 맵 제목 '악기 켜기·끄기' 그대로
- 380: 휴대폰·태블릿 세로(높이 541+) 연주 막대 = .dock::before 먹색 카드 + 밝은 .dock-tabs(아이콘). 다음: 5-2 어두운 모드 점검 → 5-3 사용설명서 글·그림(mancap12.cjs, manual.pdf)
- 379: 메모 글꼴 MEMO_FONTS·fonts/memo/(dist 시험은 dist/fonts → ../fonts 이음, pwmemofont가 만듦). 4단계 끝 — 남은 것 5단계(휴대폰 작은 재생기·탭 막대, 어두운 모드 확인, 사용설명서 글·그림)
- 378: 악기 맵 = renderQuickLines(구역 .qzone·타일 .qbtn — 시험 선택자 그대로) + quickCard(QSEL, 길게 누르기·contextmenu). #quickLines는 [악기] 칸 맨 위로 옮김
- 377: 편집 색 = --c-edit(켠 단추·악보 칸 둘레), 자주 위 글자 --c-on-edit. 음표판 아이콘 IC('mouse-pointer-2'·'volume-2'·'volume-x'·'trash-2'·'undo-2'). pwpal은 #svFull 단계에서 멈춤(363 뒤 원래부터)
- 376: 악보 화면은 바깥 판·악보 칸 테두리 없음(한지 바탕 위 .sv-page 그림자), 인식 악보 .rec-wrap만 흰 판+그림자
- 375: PC 연주 막대는 떠 있음(.dock left·right·bottom, 901~1365px은 6px). --dockh에 띄운 만큼 포함(setBarVars)
- 374: 선 아이콘은 .app2 앞 SVG symbol 묶음(#i-이름) + `IC('이름')`. 새 아이콘은 lucide-static(npm)의 svg 안쪽을 symbol로 더할 것. 단추 글을 textContent로 바꾸면 아이콘이 지워지니 innerHTML + IC()
- 373: 부품 모양은 CSS 맨 끝 '디자인 4 부품'(`html:not(#_):not(#_)` 앞머리). 고른 칸 = 흰 판, 편집(#svEdit) = 자주
- 372: 색은 CSS 맨 끝 '디자인 4 토큰' 한 곳(`--c-*`). 옛 이름은 새 이름을 가리킴. 새 규칙은 `--c-*`·`--fs-*`·`--rad-*`·`--sh-*`를 쓸 것. 남은 하드코딩 색(약 220가지)은 2단계부터 부품을 고치며 줄임

## ★ Studio 기능 접목 (11-25~) — 기획·롤백

- 기획서: https://claude.ai/artifact/FPMxjgJ9zvfyQKNb2rjgXB (프로젝트 문서 claude/studio/HANDOFF.md 4장에 요점). 이름은 **ScoreWorks Studio**(211번), 모드 이름은 [연습 | 편집], 동작은 '수정'
- 정할 것 답(사용자 11-25): 1 이 기획으로, 2 [편집]은 모두에게 보이되 GitHub 공유 저장은 토큰 있는 사람만, 3 Studio 웹 주소는 기능을 다 옮기면 내림(배포한 적 없음), 4 마디 나누기·합치기는 5단계까지 써 본 뒤, 5 25현 가야금은 율명 아래 **줄 번호**(기본 조율은 아직 모름), 6 .mxl 열기 더함
- 진행: 211 이름·휴대폰 화면, 212 0단계 끝(src/studio + studio-bundle.js(SWS), Verovio jsDelivr 지연, buildMusicXml({ids:true}) 음 id = 수정 기록 키, 시험 test/pwstudio0.cjs), **213 2단계 끝 — 인식 악보·나란히 보기(보기 전용)**
- **순서 바꿈(11-25)**: 2단계(인식 악보 보기)를 1단계(마디맵 지우기)보다 먼저 — 쪽 그림 없는 악보(MusicXML 악보·예시 장단·마디 위치 못 읽은 PDF)도 볼 화면이 있게. 213번으로 됨
- 213번 구조(자세한 것은 CHANGELOG 213):
  - 보기 단추 [원본 PDF #viewScore][인식 악보 #viewRec][나란히 #viewSide][마디맵 #viewMap]. viewMode는 그대로 'score'|'map', 악보 안에서 무엇을 볼지는 `svSrc`('pdf'|'rec'|'side', hapju-view.src), 쪽 그림이 없으면 `svSrcEff()`='rec'
  - 상태는 `REC`(앞쪽에 선언 — 113번 규칙). recBuild: buildMusicXml({ids, evIds}) → DOMParser → recSlice(from,to,keep) → SWS.engrave → 조각(.rec-chunk, c.ms = g.measure 목록, 마디 k = c.from + 순서). 화면용에서는 multiple-rest를 넣지 않음(1:1 맞춤). 같은 구조면 잘라 본 글이 달라진 조각만 다시
  - 훅: svShow→recShow, svCursor→recCursor, svNotesAt→recNotesAt(marks.ev → REC.evIds → REC.idx(data-id 앞 네 칸)), svClick·recClick→svBarAction, renderPartSel(인식 악보면 켠 줄 모두), buildScoreView→recBuildSerial(30ms 뒤, 하나씩)
  - 엔진 marks에 `ev`(그 음)를 실음, x가 없는 음도 담음(PDF 쪽 svNotesAt은 x로 거름)
  - engrave.ts: 쪽 폭 하한 300(휴대폰 크기 +), Verovio 로그는 오류만
  - 시험 `NODE_PATH=/opt/npm-tools/node_modules node test/pwrec.cjs [접두어] [phone]`(ALL=1). Verovio는 /home/claude/work/vrv(`npm i verovio@6.4.1`)
- **217 1단계 끝 — 마디맵 지움**: viewMode 늘 'score', svSyncView, 마디 미리보기는 svTipHover(마우스 0.6초)·svLongDown(길게 0.45초) → barTipContent([타임라인|상세]·[✎ 수정]), warnGo → svGoBar/recGoBar, 첫 화면(body.welcome)에서는 인식 악보 안 그림. 시험 test/pwnomap.cjs
- **218 사용설명서 갱신 끝**(그림 tools/manual/mancap11.cjs, 훅 window.__svBarRect)
- **219 3단계 1차 끝 — 편집 모드·검사기**(자세한 것은 CHANGELOG 219): [연습|✎ 편집](#svPractice/#svEdit, 악보 칸 도구줄), 상태 `ED`(REC 앞에 선언), edNoteAt → edSelect(id) → edCtx(줄·마디·raw/cur 음·수정 기록) → edRender(#edInsp) → edPatch = setEdit. 판정 edJudge(그 마디 recSlice → xmlReadBack(n.id) → xmlNoteXY ↔ geo.heads). 보이게 edReveal/edRevealPdf(REC.sync로 함께 넘기기 잠깐 멈춤). 이 마디 듣기 ED.playOne(svShow). 훅 window.__ed, window.__barClick(n). 시험 test/pwed.cjs(FROM=100)
- **220 — 불러오면 원본 PDF + 3단계 2차 끝**(자세한 것은 CHANGELOG 220): clearScoreUi에서 svSrc='pdf'. xmlCheck `edEvAt` → p.intent(주황 점선 ✎ `.sv-ovn.intent`, 짝 없는 머리 mk.iMiss 주황 네모, 확인할 곳·악보대로 고치기에서 빠짐), `svOverData.intents` → #svDiff [✎ 악보와 다르게 n]·openDiffSheet(diffIdx, fixRender에서 셈 — overStale은 편집 중·목록 있을 때도 fixSoon). ✓ 맞음 = 수정 기록 마디 칸 `ok: 1`(setBarOk·barOk, applyEdits → rb.okd, countEdits(e, all)·countOks), 겹쳐 보기 `.sv-okd`. PDF 머리 고르기 edPdfNoteAt(EV_SRC → 화면용 id, edEnsureIds). 끌어서 높이 edDragDown/edDragTo/edDragEnd(마우스·펜, midiToDia). 편집 자판은 .edit-back 창이 있으면 안 받음. 시험 test/pwed2.cjs
- **221 — 나란히: 인식 악보 단 = PDF 단**(사용자 제보 11-25): REC.enc이면 recSlice가 기준 geo의 쪽·오선이 바뀌는 마디에 `<print new-system>`, Verovio breaks 'encoded', 그릴 폭 recEncFactor(PDF 단 마디 수 ÷ 3, 휴대폰 ÷ 2) → 넘치면 recOverflow만큼 한 번 더(최대 6배), c.encF. 시험 test/pwside.cjs(훅 __recSys). ~~단이 아주 빽빽하면 글자가 작음~~(276번)
- **222 — 4단계 구조 편집·음표판·전체화면 편집**(자세한 것은 CHANGELOG 222): PAL·palRender·palPlace·palClick·palHover, recPosAt(오선 줄·음표 data-id로 박·높이), opInsert/opDelete/opVoice → rewriteBar → 수정 기록 마디 칸 `bar {o: barSig, ev}` → applyEdits가 applyRewrite(지문 같을 때만), baseBar(그 위 음 수정 기준). 겹쳐 보기 rb.rew 마디의 짝 없는 머리 = 주황. 전체화면: body.sv-lock이면 검사기·음표판 z 1600, palPlace가 .sv-fdock 위로. recHit·recPosAt은 세로로 가장 가까운 마디. 시험 test/pwpal.cjs(PC·휴대폰)
- **223 — 마디 정보 줄**(사용자가 고른 1+4안): svTipPref('strip' 처음·'hover'·'off', hapju-view.tip), svInfoShow(#svInfo, [상세 ▸] → showBarTip). 시험 pwnomap
- **224 — 인식 악보 긴 악기 이름 여러 줄**(사용자 11-25: 이름이 길면 두세 줄로 접더라도 마디 폭을 넓게): buildMusicXml 화면용(SCREEN)만 `wrapPartName`(폭 12, '/'·','·'·'·빈칸 뒤, `&#10;` → Verovio 여러 줄). 시험 test/pwname.cjs
- **225 — 5단계 율명·구음·정간보**(자세한 것은 CHANGELOG 225): 아래 글자 svLab('none'·'yul'·'gu')·svBase → recXmlOpts()(recBuild·edEnsureIds 같은 글) → buildMusicXml 화면용 lyricObjs(가사 칸), 파일은 적은 구음(rec.gu → e.gu)만 가사. 정간보 svSrc 'jg'(svSrcEff, svSyncView, buildScoreView → jgBuildSoon, svShow → jgShow, svCursor·svNotesAt·svGoBar 분기), SWS.parseMusicXml + renderJeonggan. 시험 test/pwyul.cjs
- **226 — 길이 단추를 음표 모양으로**(사용자 11-25): 음표판·검사기 길이(온~32분·점·셋잇단)와 넣기·지우기 모드 단추에 직접 그린 SVG 아이콘(noteIcon 등, currentColor). 단추 title·aria-label은 그대로라 시험 선택자 그대로
- **227 — [음표만·율명·구음] 단추**(사용자: 율명 보기 옵션이 빠진 듯 — 휴대폰은 보기 설정에 접혀 있었음): #svLabLbl 늘 보임, 값은 숨은 select #svLab
- **228 — 음표 끌어 놓기**(사용자: 드래그앤드롭): 음표판 길이 단추 끌어 넣기(마우스·펜·손가락), 인식 악보 음 옆으로 끌어 옮기기(마우스·펜), 시험 test/pwdnd.cjs. 손가락으로 악보 위 음 끌기는 6단계
- **229 — 편집 속도**(사용자: 느린 속도 해결 방안): 잰 값(프론티어 19줄 170마디, PC) — PDF 읽기 2.5초, 모든 줄 켜기 4초, 인식 악보 첫 조각 1.5초·전체 9초, 겹쳐 보기 대조 0.5초, 재생 시작 4초, **음 하나 고치기 10.3초 → 0.7초**. 원인·고친 것: ① 검사기가 열려 칸이 좁아진 폭 차이로 다음 고치기 때 인식 악보 전체를 다시 그림 → 편집 중이거나 48px 안 폭 차이는 그대로(REC.width) ② 화면용 MusicXML을 통째로 다시 읽음(0.25초) → recSetXml(달라진 마디만 읽어 바꿔 끼움, REC.split·REC.changed) ③ 모든 조각 글자를 견줌 → 바뀐 마디 조각(+다음 조각)만 ④ recAfterDraw(only) 다시 그린 조각만 ⑤ 경고 목록을 그릴 때마다 '악보대로 고칠 곳' 곡 전체 대조(0.7초) → 처음·켠 줄이 바뀔 때만(fixSig) ⑥ '악보와 다르게' 수는 diffQuick(고친 음만 edJudge). 재는 도구 window.__perfDbg(recBuild 단계별 시간), __recState().nRender, __recSrcs. 시험 pwfixlist·pwovfix2는 220번부터 깨져 있었음(✎로 잘못 읽은 음을 흉내 → 주황) → lineRaw를 직접 바꾸고 __ovDbgApi().fixRecount()로 고침(pwovfix2의 오래된 한 줄 실패도 함께 없어짐)
- **230 — 나란히 마디 맞춤**(사용자: 좌우 마디 수를 같게): 한 단 마디 수는 221번부터 같았고, 왼쪽은 총보 19줄·오른쪽은 켠 2줄이라 같은 높이에 1단 대 11단이 보였던 것 → 나란히 + 총보 전체 + 일부 줄이면 왼쪽 PDF를 켠 줄 오선 띠로(svCropKeys, svLayoutPart 여러 줄, svHit은 띠의 줄 geo). 남은 차이(6단 대 10단)는 인식 악보가 작게 그려지는 탓 — [크기 +]로 맞춤. 편집 중 나란히는 REC.enc 끔(PDF 단 나눔이면 오선 칸 1.2px라 누를 수 없음 — pwpal·pwdnd가 이것으로 실패했었음)
- **229~231 속도**: 229 편집 한 음 10초 → 0.7초(그리던 폭 유지·바뀐 조각만), 230 나란히 왼쪽 PDF 켠 줄 띠, 231 Verovio Web Worker(engrave.ts의 WORKER_SRC, file://에서는 화면 그리기로 물러남 — 시험은 대부분 file://이라 일꾼 길은 http 사본으로 따로 시험: test/의 시험을 sed로 주소만 http://localhost:8766/index.html + api.github.com·raw.githubusercontent 막기, `python3 -m http.server 8766 --directory <저장소>`), 그림 캐시, 나란히 조각 = PDF 단 경계·미리 그리기, 소리 미리 만들기(preSoon·runPre·PRE, 시험에서 끄기 `window.__noPre`). 남은 후보: 인식 악보 전체 8.7초는 일꾼 시간이 거의 전부 — 줄이려면 보이는 곳 둘레만 그리기(조각 경계가 앞 조각 결과에 달려 있어 큰 변경), 재생 소리 만들기 3초(앞부분만 먼저는 크기 맞추기 때문에 보류)
- **232**: 보기 단추 이름(원본 악보·인식 악보·나란히 보기·정간보 보기 — id·값은 그대로), 단추 줄 #vsBar sticky(--vsh), 나란히 함께 넘기기 되울림 막기(REC.lastSync). 사용설명서 그림은 예전 단추 이름 그대로(다시 찍을 때 바꿀 것)
- **233**: 나란히 조각 첫 마디에도 `<print new-system>`(없으면 Verovio가 encoded를 버림), 함께 넘기기는 마디 안 높이 비율로, 악보 칸 높이 svFit(--svwh). 아이패드 재현 /tmp/ipad.cjs 방식(devices['iPad Pro 11 landscape'], 소나기 61c75dd1 모두 켜기 → 나란히 → 끝까지 내림)
- **234**: 나란히(breaks encoded)는 Verovio `minLastJustification: 0` — 조각마다 단 하나라 모든 단이 '마지막 단'으로 늘려지지 않던 것
- **235**: 왼쪽 패널 서랍(LAY·layApply·layOpen, hapju-layout, body.lay-ov·side-off·top-off — 처음 쓰는 기기는 닫힘). 넓은 화면에서 왼쪽 탭을 누르는 옛 시험은 addInitScript로 hapju-layout {mode:'push', side:true}를 넣을 것(pwsheetx·pwtabland처럼)
- **236(긴급)**: 시작 검사 6초는 DOMContentLoaded부터(16MB 받는 중 잘못된 경고), preSoon에서 SV_PHONE 대신 matchMedia
- **237**: 접기·펴기 = 서랍 손잡이(.drawer-h #sideTgl 왼쪽 가장자리 가운데 --sidew, #topTgl 위 가운데) — 밀기 동작 없음(Safari 뒤로 가기)
- **UI 다듬기(11-26~, 제안 문서 https://claude.ai/artifact/WaxbbubNVCc4Arkqo8AyfG)**: 사용자 결정 — 율명·구음 단추는 바깥 유지, 단위 작업마다 배포, 가벼운 것부터 ①경고 목록 접기(238 끝) ②연습·편집을 첫 줄로(239 끝 — svModesHome, 휴대폰·전체화면은 예전 자리) ③단추 모양(240 끝 — 스위치·알약·select, 휴대폰은 작은 스위치만·select 기본) ④[보기▾](241 — #svPop·svPopSet, 전체화면은 바깥에 둠)·[검토 n](248 끝 — #svRev·#svRevPop·svRevCount·popFit, 휴대폰 폭 넘침 .sv-info 고침) ⑤편집 도구(249 끝 — 음표판 grp(이름,…) 다섯 묶음·↓8↑8, 검사기는 화음 음별 높이·다른 길이·다시 침만) ⑥첫 사용 안내(250 끝 — .hero-steps 세 단계, 편집 처음 #edTips·hapju-tips-edit, 시험에서는 hapju-tips-test) (242 — 사용자 요청으로 설정 칸 모양 맞추기 먼저: `.pane2` CSS, 제목 왼쪽·스위치 목록) ⑤편집 도구 역할 ⑥첫 사용 안내 ⑦사용설명서 보강(악보 불러오기→경우별 음 고치기→내보내기 따라하기). 나머지 '정할 것'은 작업하며 정함
- **243**: svFit 아래 남는 높이 = #shell 끝 − 칸 끝 + body padding-bottom(scrollHeight는 닫힌 아래 서랍까지 세어 아이패드 세로에서 칸이 280px로 줄었음). 재현 /tmp/ipadp.cjs(devices['iPad Pro 11'], 어두운 모드). 244: body.svfit .app2 min-height 0(100vh + body 아래 여백이 끝에 빈 곳을 만듦)
- **245**: 율명·구음 겹침 — 화면용 가사 lyrPad(두 글자 이상 한글 양옆 U+2009 ×(n−1)), 그린 뒤 recLyricFit(넘치는 글자만 가로 줄임). 겹침 세기 /tmp/sylp3.cjs
- **다음 순서(사용자 11-27)**: 할 일 2번(되돌리기·모두 되돌리기) → 3번(속도) → UI ⑦ 사용설명서 보강은 가장 마지막. 12-01부터 사용자는 맥 VS Code의 Claude Code로 옮겨 이어 감(이 claude.ai 대화는 마무리)
- **사용자 할 일 목록(11-27 — 지금은 하지 말고 기록만, 사용자가 물으면 알려 줄 것)**:
  1. ~~Claude Code로 작업을 옮기기 위한 인수인계 문서 작성~~ — 11-27 끝남: 저장소 맨 위 `CLAUDE.md`(Claude Code가 세션마다 자동으로 읽음 — 규칙·빌드·경로·진행 요약), `tools/setup-workspace.sh`(새 작업 공간 준비), 아래 'Claude Code로 이어 하기'
  2. ~~변경 내용 되돌리기~~ — 11-30 끝남(252번: 음표판 [↶ 되돌리기]·[마디 모두 되돌리기], clearLineBar·undoCount, 시험 pwundo). 원래 메모: 음표판에 [되돌리기] — 마디 음표 편집을 할 때마다 이전 변경을 하나씩 되돌림, [모두 되돌리기] — 마디 변경사항 모두 취소
  3. ~~속도 개선~~ — 11-30 253번(미리 만들기는 손 뗀 뒤·스크롤하면 그만둠·조금씩, PDF 쪽 그림은 스크롤 멈춘 뒤·휴대폰 배율 2, 줄 해석 나눠서, 측정 test/pwperf.cjs). 원래 메모: 악보 불러오기가 상당히 느림, 편집 중 화면 스크롤·음표 끌기에서 랙이 많이 걸림 → 최적화·개선 방안
  4. ~~악보 보기의 '보기' 여러 개 고르기~~ — 11-27 끝남(247번: #svPartBtn·#svPartPop, svParts·svSelKeys·svSelHas, 시험 pwparts). 원래 메모: '보기'(#svPartSel, 화면에 표시할 악보 고르기)를 하나만이 아니라 여러 개 고를 수 있게 — 지금은 '총보 전체' 또는 한 줄('OO만'). 여러 줄 띠 보기는 나란히(230번 svCropKeys)에 이미 있음
  - 사용자 문제점 목록(11-30) — **5~8번 모두 254번에서 끝남**(시험 pwresize·pwdlgdrag·pwui254):
  5. 브라우저 창을 줄이면 화면 틀이 잘려 잘린 쪽 메뉴가 가려지고, 마우스로 끌어야 보임 → 창 크기를 바꾸면 그 크기에 맞춰 자동으로 다시 짜이게
  6. [문제점 신고하기] 창을 띄운 뒤 마우스 끌기가 일어나면 창이 사라짐(끌기만 그런지, 다른 동작도 그런지는 사용자가 확인 못 함)
  7. 재생 줄의 마디 범위 칸에 숫자를 넣으면 앞에 엉뚱한 숫자가 저절로 붙음(예: 4를 치면 124) → 입력이 힘듦
  8. 보기 설정의 [연주 위치 따라가기]는 재생 중 자주 쓰므로 보기 설정 밖(보기 설정 단추 왼쪽)으로 꺼내기
  - **260(12-06)**: 악보 인식·대조 — 꾸밈음 ⌒ 본음을 붙임줄로 읽던 것(해석기), 겹쳐 보기 가로 자리 geoEvPts, 장고 쌍둥이 머리 대조 짝짓기(CHANGELOG 260). 다섯 곡 회귀는 마디별 사건 비교 test/_zregb.mjs <옛 해석기> <PDF…>, 바뀐 마디 그림 대조 test/_zcmp.mjs <옛 해석기> <접두어> <줄|null> <마디…>
  - **259(12-04)**: aside 2차 보고서 반영(CHANGELOG 259). ~~잇단음표 모양 대조~~(260번: 달빛항해 장구 101·105는 12/8 보조 표기 '3'이라 그대로, 130~136은 소나기 장고 쌍둥이 머리였음 — 고침)
- **257(12-01)**: 외부 UI 점검(aside) 결과 반영 — CHANGELOG 257. aside는 악보 PDF 없이 첫 화면·예시 장단만 봄(올린 뒤 기능은 pw* 시험이 맡음). 남은 제안: ~~16MB 한 파일 나누기~~(277번), ~~설명서 PDF 줄이기~~(261번 10→6.3MB, tools/manual/shrinkpdf.py), ~~신고 내용 비었을 때 묻기~~(이미 있음)
- **256(12-01 긴급)**: 처음 재생 때 소리를 새로 만들지 않던 것 — 253번 미리 만들기 그만둘 때 dirty를 안 켜던 빈틈 등. fresh()는 이제 rendered.bars === state.bars도 봄(CHANGELOG 256).
- **실행 순서(사용자 11-30)**: 2번(252) → 3번(253) → 5~8번(254) → UI ⑦ 사용설명서(255) — **모두 끝남(11-30)**. 사용설명서 그림은 tools/manual/mancap12.cjs로 다시 찍음(README 1-1-1)
- 25현 가야금 줄 번호·샘플 PDF 삭제·'코드모드'·브랜치 삭제(사용자 직접)는 사용자 11-30 결정으로 할 일에서 뺌
- **파트보로 총보 만들기(사용자 12-14 '설계안대로, 편집 기능에 영향 없게 보수적으로')**: 설계안 https://claude.ai/artifact/2GRoTaEdUSiUfHArpaRQzB — 1·2단계 마디 맞추기(**314 끝**) → 3단계 마디 맞추기 확인 창(**315 끝** — `openPartAlign`·`paPage`·`hapju-partfix-<fp>`) → 4단계 총보 내보내기(**316 끝** — MusicXML 파일은 geo 안 씀·곡 제목, `prnCompAll` 총보 PDF) → 5단계 반복을 펼쳐 적은 파트보(**317 끝** — `foldUnrolled`, 음이 같을 때만 접음, 실제 샘플 PDF는 아직 없음) 사용자 결정: 악기 순서 = 파트보 올린 순서, MusicXML·PDF 둘 다, 반복 펼친 파트보 있을 수 있음
- **327(12-21)**: 인식 악보도 악기를 고르면 바로 인쇄 모양(같은 PRN.pdf), 쪽 카드를 REC.chunks(prn: true)로 → 재생 따라가기·누르기. 편집 중에는 보통 인식 악보(setSvEdit이 다시 그림). 329에서 사용설명서 그림·PDF 다시 만듦(09_tempo_missing은 샘플 3193c459가 작업 공간에 없어 예전 그림)
- **334(12-22)**: 고른 악기 PDF 마디 번호를 글꼴 대신 숫자 윤곽(`PRN_DIG`)으로 — Helvetica는 ScoreWorks(pdf.js 글꼴 끔)에서 안 그려졌음
- **322~324(12-21)**: 총보에서 만든 파트보(고른 악기 PDF) 보완 — 322 빠르기·연습 번호·큰 박자표(원본 `prnSysMarks` 표시 띠, 인식 `recMoveTop`), 323 마디 번호 옵션(`PRN.num`), 324 다시 열기(해석기: Creator가 ScoreWorks인 PDF만 clip을 따름·잘린 마디선 `cut`, PDF 정보 `ScoreWorks`에 악기 설정 → `swPartApply`, 인식 악보 PDF는 MusicXML 첨부). 시험 pwprint(`MARKS=`)·pwprintrec·pwpartreopen. snap check 차이 0
- **325(12-21)**: 원본 악보에서 악기를 고르면 바로 인쇄 모양(`PRN.pdf`, hapju-print.pdf, 휴대폰은 처음엔 끔). 인식 악보 인쇄 모양은 아직 보기 전용이라 저절로 켜지 않음(재생 따라가기를 넣으려면 쪽 카드마다 마디 범위를 REC.chunks처럼 — 수십 줄). 322~324는 같은 날 다른 작업(파트보 보완)이 씀
- **333(12-22, 단원 신고)**: 파트보 칸 오선 여럿 파일 줄 모두(`partLinesOf`, 수정 'p'→'0' `partEditsMigrate`, 설정 `fp:p`는 첫 줄, 마디 맞추기는 PDF마다 맨 앞 줄로). 해석기: 마디선 자리 세로 물결선(`wavyCols`·`softCand`·`softBarsOk` — 단 마디 수가 인쇄 번호보다 꼭 후보 수만큼 모자랄 때만 다시 읽음), 바로 뒤 % 마디는 박자 근거, `alignCrossStaff` 짧은(숨은 쉼표) 짝 오선은 긴 쪽 길이로. golden 다시 씀(월광 가야금 파트보·월광 총보만 바뀜). 시험 test/pwparts333.cjs
- **보고서 추천안 진행(사용자 12-24 '기능 추가 4·10번 빼고 나머지는 추천안대로, 버그부터')**: 순서 버그 ①~④ → 화면 ①~⑦ → 기능 ①~⑦(⑦ 재생 중 켜고 끄기는 설계 먼저 보여 줌) → 사용설명서 그림. 단위마다 main 배포. 보고서 https://claude.ai/artifact/4ZF8KubeGp5hWXmD6ZY2rU
- **재점검 보고(12-25)**: https://claude.ai/artifact/5zM6S6i2Qsd5afXhZUqh13 — 사용자 결정(12-25) '추천안대로 모두 수정, 내가 지적한 것부터'(① 따라가기 첫 페이지로 ② 메모 단추 줄이 글 칸 가림 ③ PDF에 메모 저장 알림). 순서: 362(지적 3가지+버그 3·4+알림 겹쳐 띄우기) → 화면(구간 고르기를 연주 막대로·편집 중 도구 줄·연습 중 경고 회색·내 악기 상자 접기·인식 결과 JSON 고급으로) → 휴대폰(악보만 보기·재생하면 악보로·가로 화면·도구 줄 한 줄) → 줄 이름 겹침 정리(해석기, 전체 회귀)·사용법 창 목차·저장소 정리(pc-·ph-*.png, wip/)·사용설명서 PDF 오프라인·연주회 [다음 곡 ▶]. 12-24에 뺀 PageDown·내 연주 녹음은 다시 꺼내지 않음
- **371(12-25)**: 사용설명서 글·그림 50장(+새 54_phone_focus)·PDF 66쪽 다시 — 12-25 재점검 추천안 모두 끝남(362~371). 설명서 쪽이 바뀌면 [사용법] 창 a.mpg 쪽 번호(367번)도 맞출 것
- **370(12-25, 사용자 요청)**: 보기 이름 '다시 그린 악보' → **'인식 악보'**로 되돌림(휴대폰 '인식'). 업데이트 이력 옛 글·CHANGELOG·HANDOFF 옛 메모는 그대로. [확인 ▾]은 그대로
- **369(12-25)**: 연주회 [다음 곡 ▶] — 위 막대 `#tbNext`, `concertRender`에서 지금 곡 다음 자리 계산(`dataset.key` = 최근 악보 키), `concertNext`. 목록 `li.cc-next`
- **368(12-25)**: sw `manualPdf` — manual.pdf 인터넷 먼저·끊기면 기억한 판, 206(Range)은 기억 안 하고 통째로 따로 받아 둠(ETag 비교). 저장소 맨 위 pc-·ph-*.png 8장·wip/ 패치 2개 지움
- **367(12-25)**: [사용법] 창 `#fullHelp` 여섯 묶음(`h4.hp-h` id hp-up·hp-listen·hp-loop·hp-edit·hp-save·hp-etc) + 차례 단추 `.hp-go`(scrollIntoView), 새 항목 구간 고르기·음 고치기, 항목 옆 `a.mpg` 설명서 쪽(`manual.pdf#page=n`) — **사용설명서를 다시 만들어 쪽이 바뀌면 이 번호도 고칠 것**(pw367은 범위만 봄). 366은 메트로놈 스레드 번호
- **366(12-25, 사용자 요청)**: 연주 막대 메트로놈 [♩ | ▾] — `#dockMetroWrap`(.dock-metro) 안 `#dockMetro`(켜고 끄기)·`#dockMetroMore`(▾, 단위 짧은 글 `#dockMetroU`)·작은 창 `#dockMetroPop`(`dockMetroBuild`가 `#optMetroDiv`·`#optMetroVol` 항목으로 단추, `dockMetroSync`·`dockMetroSet`·`metroSetCtl`). optMetro·optMetroDiv·optMetroVol 바꾸기는 `liveChanged`(재생 중 안 멈춤). 휴대폰은 서랍 안(order 4), 창은 fixed로 연주 막대 위. has-mine 재생 줄 200px을 1599까지. 365는 재점검 스레드(줄 이름), 그쪽 다음은 367부터. 시험 pwmetro
- **365(12-25)**: 해석기 이름 — `pageLayout` 왼쪽 글자에서 글자 **앞**에 붙은 숫자도 이름('18현금', '5고'), 이름 줄이 여럿이면 작은 한글 줄(오선 위에 한 번 더 적은 이름, 남도아리랑) 빼고 같은 이름 줄은 하나만. 제목 — 표지 쪽 위 35% 안 영문이 한글보다 4pt 넘게 크면 영문(`latinTitle(yMax)`, 프론티어 총보). `guessInstrument`는 '25현'·'12현소'도 가야금. 마디 차이 0(snap·regrn), 이름 바뀐 곡 7개는 CHANGELOG
- **364(12-25)**: 휴대폰 — 재생하면 '악보만 보기'(`body.sv-focus`, `focusSync`는 `setPlayIcon`에서, 멈추면 0.5초 뒤 풂, `#svFocusX` [▾ 도구], 설정 `hapju-focus`), `playScrollIn`(악보 칸 아래끝을 연주 막대 위로), `body.no-edit` [확인 n] → 보기 설정 안, 600px 이하 `#topTgl` 오른쪽(22px 띠 없음), 낮은 화면(≤900·높이≤540) 위 줄 안 붙임·악보 칸 최소 140, `svFit`·`--tbh`는 숨기거나 안 붙인 위 막대를 빼지 않음(top-off 57px 버그). 실제 아이폰은 못 봄. 다음: 줄 이름 겹침(해석기, 전체 회귀)·사용법 창 목차·저장소 정리·연주회 [다음 곡 ▶]·sw 설명서 기억 → 사용설명서 그림
- **363(12-25)**: 화면 — `#abPick`을 연주 막대 [⟲ 구간 반복] 옆으로(휴대폰 서랍 안 'A–B', 누르면 서랍 닫힘), 1180~1440 폭 연주 막대 한 줄 규칙(901~1439 [⟲ 반복], 901~1365 메트로놈 ♩, has-mine 1599까지 ♩·1365까지 재생 칸 200px, 901~1279 구간 칸 '1 ~ 8'), 편집 중 [따라가기] 숨김·검사기 열리면 [⛶] 빼고 [📝 ▾]·[ⓘ](`.sv-tl` 숨김), 연습 중 경고 칩 `warn-q` 회색 개수, 내 악기 `#mineRow.set` 한 줄 [바꾸기], 악기 단추 `.qb-t` 두 줄, JSON 저장 `#expAdv` [고급]. 다음: 휴대폰(악보만 보기·재생 시 악보로 내리기·가로·[확인 n] 보기 설정 안·마디 정보 줄 접기·22px 띠)
- **362(12-25)**: 따라가기 자리 `offIn`(인쇄 모양 쪽 카드 안 띠의 offsetTop이 카드 기준이라 곡 중반 이후 첫 쪽으로 갔음)·`folY`(높은 단은 보던 높이 지킴)·`svFollowNow`(다시 켜면 바로), 메모 단추 줄 `memoFmtPos`(스크롤 막대 뺀 폭·놓은 뒤 높이), 메모 PDF 저장 단추 '✓ 저장했습니다', `showMsg(t, {stay})` 겹쳐 뜨는 알림, `autoSaveFlush`(곡 바꿀 때 자동 저장 겹침), `recHlRefresh`(멈춘 채 폭 바뀌면 노란 칸). 시험 pw362(스크롤 막대 보이게 `ignoreDefaultArgs: ['--hide-scrollbars']`)
- **361(12-24)**: 사용설명서 그림 48장·PDF 다시(전체 점검 일 모두 끝). 글꼴은 `$SW_ROOT/work/fonts`(npm) → `/home/claude/work/manual/fonts/`에 복사해 mkpdf
- **360(12-24, 기능 ⑦)**: 재생 중 줄 켜기·끄기·음량·좌우·솔로·음소거는 멈추지 않음 — `LIVE`(var)·`liveChanged`, `changed()`가 마디 수 같을 때만 `spdOnly`+`bgBuild`, `adopt`에서 `LIVE.wait` 끔. 사용자 결정(12-24 카드): '멈추지 않고 몇 초 뒤 바뀜'(추천안 그대로). 시험 pwlive
- **359(12-24, 점검 12번)**: PDF 시험 공통 `test/_pdfcheck.cjs`(읽기 오류 줄 수·다시 열어 줄/마디/치는 음 수) — pwprint·pwprintrec·pwmemopdf·pwmemo에 넣음. 이 검사로 찾은 버그: 원본 고른 악기 PDF에서 묶음 사이 > 단 사이면 다시 열 때 관악 띠를 다른 단으로 읽음 → `prnJoins`로 단 왼쪽 세로줄을 이음(해석기는 안 고침). **PDF를 만드는 곳을 고치면 이 네 시험을 볼 것**
- **358(12-24, 기능 ⑥)**: 연주회 곡 목록 `settings/_concert.json`(`CC`(var)·`concertFetch`·`concertRender`(recentRender 끝에서도)·`openConcertDlg`), 첫 화면 `#lvConcert`는 hero 위. 시험 pwconcert
- **357(12-24, 기능 ⑤)**: 서비스 워커 `src/sw.js` → build.py가 맨 위 `sw.js`(녹음 해시 BANKS). 캐시 이름 `sw-app-1`·`sw-cdn-1`·`sw-banks-<해시>` — sw.js의 가져오기 규칙을 바꿀 때는 이름 숫자를 올려 옛 캐시를 지울 것. manifest·icons/ 직접 둠(`tools/make_icons.cjs`). 시험 pwoffline(navigator.webdriver를 false로 바꿔 등록)
- **356(12-24, 기능 ④)**: [⟲ 구간 고르기] `#abPick`, `AB`(var)·`abMark`·`abApply`, `pickBar`의 'ab' 갈래, `svBarAction(best, ev)`(Shift). 시험용 `__barClick(n, ev)`·`__ab()`. 시험 pwab
- **355(12-24, 기능 ③)**: 내 악기 `MINE`(`var`, hapju-mine)·`mineKinds`·`mineNums`·`mineMatch`·`mineSync`(renderLineList 끝에서), 열 때 보기는 `renderPartSel` 안(악보 fp마다 한 번 — 읽는 중 마지막 renderBars 때 걸림), 단추 `#dockMine`. 시험 pwmine
- **354(12-24, 기능 ②)**: 최근 연 악보 `#lvRecent`(`recentRender`·`recentOpen`·`recentUpdate`, IndexedDB `recent`·`r:<sig>`, `last={ref}`). 시험 pwrecent(배포본을 commst.github.io 주소로)
- **353(12-24, 기능 ①)**: 화면 켜 두기 `wakeSync`(WAKE 전역은 audio 옆, `#wakeMode` hapju-wake, 휴대폰 기본 score·컴퓨터 play, setPlayIcon·updateTopbar·visibilitychange에서), Media Session `msSync`·action handler(앞뒤 = jumpBars). 시험 pwwake(가짜 wakeLock)
- **352(12-24, 화면 ⑦)**: 음표판 한 줄(도구·길이·높이·되돌리기) + [더 ▾](`PAL.more`, `hapju-palmore`, `.pal-extra` 묶음 4개). 시험에서 꾸밈·마디·복사 단추는 `hapju-palmore=1`로 시작. 검사기 [⌨️ 단축키](`openKeysDlg`, `ED_KEYS`, 편집 중 ?)
- **351(12-24, 화면 ⑥-2)**: 정간보 보기는 [더 보기 ▾](#viewMore → #viewMorePop 안 #viewJg — 시험은 #viewMore 먼저), [음색] 칸 없앰 → [연주] 칸 맨 아래 접힌 #toneBox(#tonePanel). 설정 칸 넷, hapju.tab=tone·showTab('tone')은 연주 칸으로
- **350(12-24, 화면 ⑥-1)**: 빨간 선 음표 따라·숨은 쉼표·마디 정보 단추 뺌(숨은 .sv-fixed, 값 고정), 저장 칸 [고급 ▸](#setAdv), #ghSave는 토큰 있는 기기만(시험에서는 evaluate로 누름)
- **349(12-24, 화면 ⑤)**: 화면 이름 '인식 악보' → '다시 그린 악보'(코드·이력·console은 그대로, 시험에서 글자로 누를 때 주의), [검토] → [확인], 설정 칸 긴 설명 [ⓘ 자세히](.hint-i), 악기 켜기 단추 켬=갈래 색 채움
- **348(12-24, 화면 ④)**: 900px 이하 연주 막대 서랍(#dockMore, .dock.dm-open, hapju-dockmore) — 휴대폰 시험에서 #from·#to·#jumpN·#dockLoop를 쓰려면 먼저 #dockMore. #rehMode는 [연주] 칸(hapju-rehmode)
- **347(12-24, 화면 ③)**: 위 막대 [악보 파일]·[? 사용법] 둘(이력·설명서·신고는 사용법 창 머리 — #histBtn은 그쪽으로 옮김, #reportBtn·#manualBtn 없음), 닫힌 손잡이 '악기·설정', #sideMode는 [보기 설정 ▾] 안(.sv-sidemode)
- **346(12-24, 화면 ②)**: 정보 줄 [📝 메모] 뺌, 음원 저장은 재생 설정 그대로 + [다르게 저장 ▸](#saveDiff), 연주 막대 [음원 저장] → [♩ 메트로놈](#dockMetro = optMetro)
- **345(12-24, 화면 ①)**: 요약 칩 줄·경고 목록 PC에서도 감춤(내용은 [검토 ▾]·#svRevSum), 도구 한 줄([⛶ 전체화면]·'따라가기'·크기 글자 뺌), 연습 중 경고 회색, 접힌 [설명 보기]는 svFit에서 뺌. 1280×800 악보 320 → 431px
- **344(12-24, 버그 ④)**: 인식 악보 오선 위 글 겹침 — 그린 뒤 `recDirFit`(마디 번호·연습 번호·옥타브·다른 글과 겹치면 위로, 위 단·곡 제목에 닿으면 아래 단을 내리고 그림 높이 늘림, 인쇄 쪽은 글만). 버그 ①~④ 끝 → 다음은 화면 정리 ①
- **343(12-24, 버그 ③)**: 편집 중 위쪽 접기(`ed-fold` — 요약 칩·편집 안내·마디 정보·설명 보기 숨김, [ⓘ 안내] #svEdFold로 펴기, `hapju-edfold`). 1280×800 편집 악보 175 → 287px. 시험 test/pwedfold.cjs
- **342(12-24, 버그 ②)**: 휴대폰 원본 악보에서 악기 하나를 고르면 인식 악보로(`phoneRecSwitch`, [원본]으로 돌아가면 `hapju-phonerec`='0'으로 다음부터 안 바꿈). 시험 pwstore 휴대폰 부분
- **341(12-24, 버그 ①)**: 저장 실패 까닭 나눔(`storeFailMsg` — 꽉 참/사생활), [저장] 탭 '이 기기에 저장된 악보'(`storeRender`, 지우기), 다른 창 `storage` 이벤트 알림, 보기 단추 위 빈 띠(`vsTglPad` — 손잡이와 겹칠 때만 22px), 휴대폰 띠 'n쪽' 숨김, 마디 정보 줄 옆으로 밀기, 악기 하나 PDF 다시 열기(이름 = 만들 때 악기 이름, 해석기 clip 글자 검사 세 점). 시험 test/pwstore.cjs, pwpartreopen(줄 하나 `PICK='^대금' … e8f58449`)
- **340(12-24, 전체 점검에서 찾음)**: 338번 `pdfDedupe`가 pdf-lib flush 전에 돌아 고른 악기 PDF가 깨지던 것 — `await out.flush()` 뒤에 합침. **PDF를 만드는 곳을 고치면 pwprint의 'PDF 읽기 오류 없음'(pdftotext 오류 글 0)과 ScoreWorks로 다시 열어 음 수 확인을 꼭 볼 것**. 같은 점검의 보고서: https://claude.ai/artifact/4ZF8KubeGp5hWXmD6ZY2rU (화면 정리·추가 기능 제안 — 사용자 결정 전)
- **339(12-22)**: 첫 화면 [예시 장단으로 먼저 들어 보기](#demoBtn) 뺌(사용자 요청). 시험은 `window.__demo()`(시험용)로 예시 장단에 들어감. 사용설명서 PDF는 다음에 다시 만들 때 반영
- **338(12-22)**: 총보에서 만든 파트보 PDF가 느리던 것 — embedPage가 쪽마다 워터마크 그림·글꼴을 따로 복사(프론티어 27벌) → `prnFinish`에서 `pdfDedupe`로 같은 개체 합침(3쪽 14초→1.5초, 4.2MB→0.9MB). 예전에 만든 파트보는 다시 만들어야 함
- **337(12-22)**: 재생 시간 첫 마디 0:00(`songT`·`songTotal` = plan.t0 기준, 진행 막대는 그대로). 336번의 '옛 판도 실패' 시험 8개는 모두 시험 쪽 원인 — 고쳐서 통과(CHANGELOG 337). 새로고침 뒤 다시 읽기는 '마디를 읽었습니다'·'읽는 중' 아님까지 기다릴 것
- **336(12-22, 사용자 '전체 점검')**: 시험 28개·fuzz2·ESLint·새 편집 무작위 시험 `test/fuzzed.cjs`(`CHECK=undo` 되돌리기 끝까지 = 처음 MusicXML, `CHECK=1` 다시 열어도 그대로) — 페이지 오류 0. 고친 것: 타악 음 누르면 다른 줄 음 골라짐(edDragDown `ED.downAt`), 겹친 머리는 가운데 가까운 음(edNoteAt), 원본 보기 고른 음이 음표판 뒤에 가림(edRevealPdf), 파일로 연 화면 신고 `APP_URL`. 그때 실패로 둔 시험들은 337번에 고침
- **335(12-22)**: 메모 넣은 PDF는 주석이 아니라 쪽 그림(OCG 층 BDC 흐름, 쪽 SWMemo에 적어 다시 저장 때 뺌) — 엣지 말풍선 없앰
- **332(12-22, 456번에서 덮어쓰기를 뺌 — 늘 새 파일)**: [💾 PDF에 메모 저장] 덮어쓰기(FH 손잡이 — 올리기 라벨 마우스 누름은 showOpenFilePicker, 끌어 놓기 getAsFileSystemHandle; 없으면 저장 창; 미지원은 내려받기) + [다른 이름으로 저장]
- **331(12-22)**: 파트보 열기로 연 파트보 하나도 메모 넣은 PDF 저장(memoOnePart)
- **330(12-22)**: 메모 넣은 PDF 저장(memoPdfMake) — Stamp 주석+OCG 'ScoreWorks 메모'(앱에서는 pdfRP로 감춤)+정보 ScoreWorksMemos. 다시 저장하면 SWMemo 주석 빼고 새로. 합친 파트보·MusicXML은 안 됨. 시험 pwmemopdf.cjs
- **328(12-21)**: 메모를 id로(한 마디에 여러 개, n = 마디) — 📝를 누를 때마다 새 메모, 끌어 놓으면 가까운 마디로(memoBarAt). 옛 자료(열쇠 = 마디) 그대로 읽음
- **326(12-21)**: 메모 쓰는 칸이 쪽·조각 밖으로 나가 가려지던 것 — `memoFit`로 안으로 당김(자리 가진 메모는 당긴 자리 저장)
- **321(12-21)**: 메모 쓰는 방식 — 도구줄 메뉴 #memoPop(기본 색·크기, 마우스 아이콘, 메모 쓰기 모드, 목록), 마우스 옆 📝(MH·memoHoverMove), 그 자리 contenteditable(memoStartEdit·memoEndEdit, 서식 줄 .memo-fmt, memoApply로 고른 부분만), 글 일부 모양 `r`. 가운데 메모 창은 없앰. 휴대폰 메모 쓰기 모드는 pwmemo가 컴퓨터 화면에서만 시험함
- **320(12-19)**: 메모 글자 크기 4단계(`MEMO_SZ`)·쪽지 끌어 옮기기(자리 x·y = 마디 폭·오선 높이 비율, `svMemoGeo`·`recMemoGeo`)·[자리 되돌리기]
- **319(12-19) 마디 메모**: 사용자 요청 '마디마다 글 쓰고 저장 + 글자 색' — 설계안 '추천대로'(마디 공통·재생 영향 없음·인쇄 켬·MusicXML 끔). 코드는 `MEMO`(PRN 앞 var)·`memo*` 함수(svMarks 뒤), 시험 test/pwmemo.cjs. 남은 생각거리(사용자가 원하면): 악기별 메모, '이 마디는 무시'를 실제 건너뛰기로
- **318(12-14)**: 사용법 창(#fullHelp '파트보로 총보 만들기'·'총보에서 파트보 뽑기')과 사용설명서 6장·9장에 두 방법. 새 그림 51_pa·52_score_pdf(mancap12.cjs `ONLY=51_pa,52_score_pdf`), manual.pdf 63쪽
- **314(12-14)**: `src/part-align.js` `alignParts` + 앱 `partAlignApply`(applySelection 안, isComposite만). 번호만 다시 매김(`_n0`), 마지막 번호가 다수와 다를 때만. 샘플 12곡 모두 그대로. 시험 test/partalign.mjs, test/pwpartalign.cjs(`PREV=`). pwsession 2건 실패는 옛 판도 같음(이 환경)
- **313(12-14)**: 인식 악보에서도 고른 악기만 PDF로 — 312번 단추·인쇄 모양 줄·저장을 같이 쓰고, 인식 악보면 `recBuild` → `prnRecBuild`(Verovio A4 쪽, engrave.ts `print`), 저장은 쪽 SVG를 PNG(300/200dpi)로 찍어 pdf-lib에(`prnRecMake`, 사용자 결정: 그림 PDF). 인쇄 모양 줄은 '오선 크기'(hapju-print.size). 시험 test/pwprintrec.cjs. 남은 것: 인식 악보 인쇄 모양은 보기 전용(누르기·따라가기 없음), 사용설명서 그림·PDF는 다음에 다시 찍을 때
- **312(12-13)**: 고른 악기만 원본 악보 그대로 PDF로('보기' 창 [📄 고른 악기 PDF로 만들기] → 인쇄 모양 줄·흰 쪽 카드 미리 보기, `prnLayout`·`prnMake`, pdf-lib CDN). 시험 test/pwprint.cjs — pdf-lib를 `$SW_ROOT/work/pdflib`에 `npm i pdf-lib@1.17.1`로 받아 둠(시험이 CDN을 이 파일로 바꿔 끼움). 남은 것: 원본 쪽이 돌려 놓은 쪽(rotate)이면 못 만듦, 단 위 마디 번호는 맨 위 악기를 고를 때만 나옴(원본 그대로)
- **310(12-10)**: 편집 중 음 하나 듣기(`nsPlay`·`edHear`, 음표판 🔊 소리, 시험 test/pwnotesnd.cjs). test/pwpal.cjs는 311번에 고침(누를 오선을 가운데로·캔버스 미리 보기 __ovl) — 다시 모두 통과
- **309(12-09)**: 사용설명서 9장 '편집 화면 한눈에' — 음표판 전체·검사기·마디 음 목록 창 그림(46_pal_full·47_insp·48_barlist, mancap12 7-1절 남도아리랑 e8f58449)과 항목별 설명 표. PDF 59쪽. 화면이 바뀌면 `ONLY=46_pal_full,47_insp,48_barlist`로 다시 찍기
- **308(12-09)**: 홀로아리랑 — 깨진 Type3 한글 이름(`stackName`·`stackRight` 글리프 수), 이름 감춘 Maestro 'x'/'X' = X 머리, 숨긴 큰보표 아래 오선(가운데 시작 오선 인쇄 번호·`_probe`로 조표·박자 빌림·`gapBefore` 쉬는 마디). 산도깨비 샘플 10개 더함. golden 새로 씀
- **307(12-09)**: 악보를 불러오면 모든 줄을 켬(사용자 요청) — 총보 줄 설정 정하는 곳(cfgNewLines 다음)에서 [모두 켜기] 규칙. defaultCfg는 그대로(파트보·추가 악보도 원래 모두 켬), 저장한 설정이 있으면 덮어씀
- **306(12-09)**: 파트보 합주 원본·나란히 보기는 파트보 PDF 하나씩 — `state.compGeoDef`(기본 = 맨 위 파트보)·`svCompSync()`가 고른 파트보로 `state.scoreGeo`를 바꿔 끼움, `svCompPdf()`, '보기' radio, `#svCompSrc` 이름. 시험 test/pwcompsrc.cjs
- **305(12-09)**: 불러오기 진행 막대 `#loadProg`(loadProg(f,글)·loadProgEnd·paintTick) — 총보 쪽 0~75%·줄 해석 75~95%·그리기 96%, 파트보·추가 악보도. 시험 test/pwloadprog.cjs
- **샘플 다시 올림(12-09)**: scoreplay_sample pdf/는 12-09에 모두 지웠다가 사용자가 zip으로 다시 보낸 곡만 올림 — 달빛항해·소나기·Frontier·월광·미락흘·연변목가·Fly To The Sky(117개). 새 파일은 manifest.json에 더함(소나기 아쟁·가야금1 261206판, 월광 타악 스코어, 미락흘 가야금 part1 HJ편집, Fly To The Sky 파트보 9개). 12-09 뒤에 아름다운 나라, 홀로아리랑(총보 440699f9 + 파트보 15개 — manifest에는 예전부터 있어 pdf/만 더함)도 다시 올림. 산도깨비(총보 9e478e41 + 파트보 9개, zip 이름 산도깨비.zip)는 새로 더함. 남도아리랑 최종수정편집(총보 e8f58449 + 파트보 16개, 12-09 — manifest에는 예전부터 있어 pdf/만 더함)도 다시 올림. **소나기 예전 가야금(c8df8196)은 없음** — 회귀 기준(golden)에는 있음
- **303·304(12-09)**: 303 저장소 공유 설정이 더 최신이면 #ghOffer [예]·[아니오]로 물음(시험 pwshare). 304 악보 크기 50·75%(SV_ZOOMS) — 원본 PDF 미리 그림 범위 svMargin()=800px×크기, 인식 악보 조각 마디 수 recChunkEnd ÷ 크기(100% 이상·나란히는 그대로), 시험 test/pwzoomout.cjs. 19줄 모두 켠 인식 악보 50%는 굴릴 때 가끔 끊김(사용자가 고를 때만) — 문제 되면 50%를 빼고 75%만
- **264(12-07 사용자 결정)**: 휴대폰은 음 편집을 막음(edPhone·body.no-edit, test/pwnoedit.cjs) — 편집은 태블릿·PC만. 예전 시험의 `phone` 갈래(편집)는 쓰지 않음
- **뮤즈스코어처럼 편집(사용자 12-07 결정 — 다섯 가지 모두, 단위마다 배포)**: ① 자판으로 음 넣기(**265 끝** — test/pwkbd.cjs) → ② 복사·붙여넣기(**266 끝** — test/pwclip.cjs) → ③ 꾸밈표(**267 끝** — test/pworn.cjs) → ④ 박자·빠르기·조표(**268 끝** — 사용자 결정: 그 마디 박자만·소리 높이 그대로, test/pwmeta.cjs) → ⑤ 태블릿 손가락 끌기(**269 끝** — test/pwtouch.cjs). **다섯 가지 모두 끝남.** 뒤이어 빈 마디(음 없는 쉬는 마디)에도 붙여넣기(**270 끝** — 사용자 12-07, 복사해 둔 뒤 빈 마디 오선을 누르면 첫 박이 붙일 자리, pwclip.cjs). 사용설명서 manual.html에는 글을 더했고, PDF·그림은 다음에 그림을 다시 찍을 때(mancap12.cjs) 함께
- **271(12-07, 사용자: 남은 일 중 '바로 할 만한 것' 실행)**: 큰 총보 불러오기 멈춤 — 맞춰 읽을 줄이면 다른 줄 해석을 lineRawWarm에서 한 줄씩 쉬며(alignWants), 연습 번호 네모 칸은 쪽마다 한 번(REH_BOX). 소나기 PC 최대 멈춤 5.4 → 0.7초, 전체 시간은 그대로(약 12초 — 줄이려면 extractPages를 일꾼으로, 큰 작업). 다음: 인식 악보 그리기 속도 → 사용설명서 PDF·그림
- **272**: 인식 악보 처음 그릴 때 recAfterDraw를 새 조각만(전에는 400ms마다 모든 조각 — 19줄 1.1 → 0.25초). 전체 9초는 대부분 Verovio 일꾼 시간 + 조각 자르기 자리를 재는 레이아웃(recRender getBoundingClientRect 1.5초 — 화면에 그릴 때 어차피 드는 비용). '보이는 곳 둘레만 그리기'는 하지 않음(12-08 할 일에서 뺌). pwperf에 ALL=1(모든 줄)·PARENT=함수(부른 쪽별 시간)
- **280**(사용자 제보 12-08): 음 끌기 중 미리 보기 — 원래 음은 흐리게(.ed-src), 놓일 자리에 파란 음표 `edGhost`(.ed-ghost, 화면 고정 좌표). 예전 CSS transform(px)은 Verovio SVG 단위라 손을 못 따라왔음. 옆으로 옮길 때 높이는 놓을 단 기준(`edDragAnchor`·d.ms). 시험 pwdnd(SHOT=경로)·pwtouch
- **UI 개선 제안(사용자 12-08 '추천 순서대로')**: ①·② 악보 칸 넓히기(290 끝) → ③ 편집 때 음표판이 악보를 가림·편집 안내 늘 펼침(291 끝) → ④ 재생 칸 `◀◀ [4] ▶▶` 숫자 뜻 → ⑤ '빠르기 입력 필요' 빨강(④⑤ 292 끝) → ⑥ 흐린 보기 탭 이유 알리기(293 끝) → ⑦ 위 상태 글 초록·잘림(294 끝) → ⑧ 휴대폰 탭 글자(290에서 함께 끝) → ⑨ 휴대폰 로고(294 끝) → ⑩ 첫 화면 [총보 추가]가 아래로 밀림(295 끝) — **열 가지 모두 끝남(12-08)**. 사용설명서 그림·PDF는 297번에서 다시 만듦
- **302**(사용자 12-09: 301번 뒤 남은 잘림 마저): 해석기 — 이웃 오선 바깥 줄 둘레에 겹친 덧줄 음은 그 이웃 오선 것(pagePrep `ownerFix`, 점·임시표 `movedH`), Encore가 이어 그린 두 오선 기둥은 다른 오선 머리에서 끊음(makeNote `fromForeign`·화음 짝 기둥), 좁은 겹 꼬리(quadParts `narrowOk`), 줄 맞춰 읽기(alignToSystem) — 짐작한 성부(`estV`) 첫 음·앞 음 없는 음은 다른 줄 자리 비율로(8분, 짧은 음은 그 단위), 빗금 마디(`slashRep`)의 베낀 음은 맞추지 않음, 마디 안 붙임줄 길이(`sus`·`pcs`) 살림. 빗금 한 박에 음 없는 성부 쉼표도 셈, 꾸밈음은 큰 머리 너머 점을 못 가져감. 소나기 앱 점검 잘림은 **신디 172만(악보 오류 — 3/2 마디에 13/8, 파트보도 같음)**, 달빛항해·월광 0. 바뀐 마디 모두 그림 대조, 시험 test/spill302.mjs, golden 다시 씀. 줄 맞춰 읽기를 고치면 snap check와 함께 `node test/_alreg.mjs`(PREV=옛 해석기 — 앱처럼 alignCrossStaff·alignToSystem까지 견줌). 달빛항해 다른 판(5a5e4c8e 총보) 앱 점검에는 예전부터의 잘림이 더 있음(대금 130·134·136, 해금 130·132, 대아쟁 123·124, 가야금 윗줄 107~114) — 사용자 목록 밖이라 그대로
- **301**(사용자 12-09: 300번에서 남긴 잘림 마디 마저): 해석기 — 옆에 붙여 적은 두 성부 같은 음·2도의 맞닿은 기둥은 왼쪽 머리 위 기둥·오른쪽 머리 아래 기둥(headNotesAll), 두 번 찍은 점은 옆 머리가 나눠 가짐(`dupDot`·`sharedDots`), 다른 머리에서 끝나는 기둥은 그 머리 것(`endsAtOther`), 성부 끝 음 하나만 반대 기둥(`fixLastFlip`), 겹쳐 그린 쉼표(`fixOverlapRests`, 쉼표 폭 `_w`), 두 성부 사이 쉼표가 고른 성부 머리와 같은 자리면 다른 성부(fixCenteredRests). 프론티어 대금 42·74·134·해금 74·피리 132, 소나기 장고 186~192, 월광 소금 31·모듬북 81~83 끝. 바뀐 마디 38개 모두 그림 대조(악보와 맞음), 시험 test/spill301.mjs, golden 다시 씀. 남은 잘림(소나기 소금 244·대금·대아쟁 228·소아쟁 145, 달빛항해 가야금 윗줄 51·75)은 302번에서 끝남. 작업 공간 보조 도구(커밋 안 함): 마디 영역 글자·세로선 보기, 기준과 새 해석기 마디 나란히 보기 — 필요하면 test/_dots.mjs·snap.mjs show로
- **300**(사용자 12-08: 미락흘·프론티어 재생 문제 + 악센트 플랫 + 고른 악기 이름 + 다섯 곡 점검): 타악 글자 — 해석기 `restOwnerBelow`(쉬는 위 오선 아래 글자는 머리가 있는 아래 오선 것, 같은 글자를 오선마다 적은 악보는 간격이 일정한 쪽), 앱 `PERC_TOOL`(채·주법 글자 지움)·`HAND_DRUM`(봉고 등은 자리가 바뀌어도 그대로)·'back'은 자리 밖 음이 하나라도 있으면·악기 이름 앞 한글이면 악기 아님('피꽹')·깨진 글꼴 '바바'→바라(바·꽹만). 해석기 점 — 겹점은 앞 점 1.5칸 안·사이 머리 없을 때만(미락흘 232), 타악 다섯 줄 오선·쉼표도 스타카토 점 검사(꾸밈음 작은 머리는 빼고). 소리 다듬기 `#sExpr`(처음 끔 — renderPlan opts.expr: 악센트·꺾쇠 무시, 셈여림은 글자만). 'OO만'·여러 악기 띠 왼쪽 이름 칸(`gut`·`.sv-lname`). 점검 도구 test/pwplaycheck.cjs(훅 `window.__lines`). **남은 잘림**(사용자 12-08 결정으로 남김 — CHANGELOG 300 끝): 프론티어 대금 42·74·134 등 같은 음·2도 두 성부 머리 옆에 붙인 것, 월광 소금 31(쉼표 둘 겹침)·모듬북 82·83(위 성부 쉼표가 아래 성부로). 회귀 기준(golden)은 300번 해석기(fcd565c)로 새로 써 scoreplay_sample에 올림(7fcc85e — 예전 기준은 251번 때 것이라 260·299번 바뀐 마디가 OTHER로 나왔음). 지금 snap check 차이 0
- **299**(남은 일 — MusicXML): 해석기 이음줄 — 단을 넘는 것(`openEnd`가 단 끝으로 나가는 곡선의 시작 음 `slOut`·단 앞에서 들어오는 곡선의 끝 음 `slIn`을 잡고 `pendingSlur`로 다음 단과 짝, `chainHead`로 붙임줄 첫 음, 붙임줄 곡선 `tieCurves`는 뺌), 비스듬한 것(곡선 양 끝 높이 `ly`·`ry` — pagePrep `withEnds`, 예전 방법으로 못 찾을 때만), **시작 음 없이 끝만 잡힌 곡선의 왼쪽 끝에 다른 높이 머리만 있으면 붙임줄 아님**(소리 바뀜 — 5곡 71마디, 같은 기둥에 같은 높이 짝이 곡선 끝 1.5칸 안에 있으면 그 음만 붙임줄). 글자 주인 `wordOwnerBelow`(연장선이 오른쪽으로 이어지면 아래 단 — readMarks에 `staves`). 내보내기: 숨은 쉼표 `print-object="no"`(staffObjs 끝 `hiddenGaps`), 글리산도 `glS`·`glE`(SS 앞 처리 — 다음 음이 끝 박이면 `<glissando>`(뜯는 악기)/`<slide>`, 아니면 'gliss.' 글자 + doit/falloff). 겹친 이음줄은 안쪽만(시작만 남은 것은 내보내기가 버림 — integrity 짝 오류 0). 이음줄만 보는 비교 `node test/_slurdiff.mjs <옛 parser> <pdf…>`(UNBAL = 시작·끝 수가 안 맞는 줄), 글자 `_wordsdiff.mjs`, 글리산도 `_glisslist.mjs`
- **298**(같은 요청 — 속도): 놓은 뒤 `ED.dragEnd`·`PAL.dragDone`을 고치기를 마친 뒤 다시 적음(느린 기기에서 놓으면 음 목록 창이 열리던 것 — pwdnd ④), buildMusicXml 줄별 음 목록 `EVL`·`evOf`(결과 글자 하나까지 같음 — 바꾸면 예전 판과 화면용·파일용 MusicXML을 견줄 것: 작업 공간 scratchpad의 xmlprof 방식 `window.__swScreenXml()`·`__swFileXml()`), recAfterDraw(only)는 그 조각만 마디 칸 다시 재기(`c.rg`). 다시 그린 조각 하나의 스타일·배치(태블릿 약 1.2초 — 조각 요소 수에 비례)·재생 음 색 캔버스·마우스 올림 파랑·마디 테두리는 하지 않음(CHANGELOG 298 까닭). 성능 재기: `ALL=1 CPU=4 NOPRE=1 INCL=1 node test/pwperf.cjs 9203ad49 pc drag`, 부른 쪽 `PARENT=getBoundingClientRect DEPTH=4`, 예전 판과 견주기 `APP=<옛 index.html>`(저장소 맨 위에 두고)
- **297**(사용자 12-08 '남은 두 가지 모두'): 클라우드 작업 공간 준비 — add_repo commst/scoreplay_sample → /home/user/scoreplay_sample에 받고 `/home/claude/scoreplay_sample`로 링크, `SW_ROOT=/home/claude NPM_TOOLS=/opt/npm-tools bash tools/setup-workspace.sh`. 사용설명서 글꼴: /home/claude/work/fonts(npm i pretendard@1.3.9 @fontsource-variable/outfit), /home/claude/work/manual/fonts에 woff2 둘, ~/.fonts에 Pretendard OTF, `pip install pikepdf`. 편집 시험 5개 통과, 설명서 글(288~295 화면)·그림 43장·PDF 54쪽
- **296**(사용자 12-08 '버그·문제점, 특히 성능'): 재생 중 빨간 선은 멈춘 WAAPI 애니메이션 currentTime(`curMove` — left·transform은 매 화면 Layout·Layerize), 선 자리는 `REC.curC`·`svPlaceW`에 두고 ResizeObserver·`REC.rgen`으로만 버림. tick은 읽기(선·음) 먼저 쓰기(글자·막대) 나중. svShow 재기→굴리기→쓰기(`*Measure`·`*Apply`). 음 표시 차이만(`svNoteOn`·`REC.on`). `recRectOf` WeakMap. 쪽 그림 기억 열쇠에 악보(`svDocIds`) — 다른 총보 뒤 앞 그림 섞임. runBg 재생이 넘어가면 abort. 인식 악보 음 색(rec-on) 바뀜마다 SVG 배치+Layerize(PC 약 8ms) — 298번에서 하지 않기로(60fps 나옴, 모양 바뀔 위험). 성능 재기는 CDP Profiler/Tracing(Emulation.setCPUThrottlingRate 4 = 태블릿)
- **295**(사용자 12-08): 첫 화면 소개 아래 `.hero-cta`([총보 올리기]·[파트보 올리기] — label for=pdfInput·partsInput)
- **294**(사용자 12-08): 위 막대 상태 글 tbStateSync(짧게·회색/초록/빨강·title에 긴 글), 560px 이하 악보 연 뒤 로고 그림만
- **293**(사용자 12-08): 흐린 [원본]·[나란히] 누르면 nearTip(…, preferBelow) 탭 아래 말풍선, title에 까닭(data-t0에 원래 title)
- **292**(사용자 12-08): 건너뛸 마디 칸 `.jump-n`+'마디'(.jump-u), 빠르기 없는 마디 노란 `.si-chip.todo` → showTab('tempo', true)
- **291**(사용자 12-08): 편집 중 악보 칸 높이 = --svwh − 음표판(palPlace가 칸에 바로 씀), 편집 안내 `<details>` 한 줄. pwed·pwdnd·pwundo·pwtouch는 297번에서 돌려 모두 통과
- **290**(사용자 12-08): PC 설명 글(#barsHint)을 [설명 보기] 안으로·악보 아래로, 휴대폰 도구줄 한 줄(율명·크기·따라가기는 [보기 설정] 안), 탭 짧게(`.vs-w`), 고른 율명 단추 흰 글자 고침
- **289**(사용자 12-08): 되돌리기 알림을 맨 위 #msg 대신 [↶ 되돌리기] 위 말풍선(`nearTip(el, text, shake)` — 다른 단추에도 쓸 수 있음), 없으면 빨강+흔들기
- **288**(사용자 12-08): 편집 음 머리 위 마우스 모양 ↕ → 손(grab, 끄는 동안 grabbing `.ed-grabbing`), 올린 음 파랑(`.ed-hov`, recOnNote(el, id)). 비용: 태블릿 속도에서 새 음마다 약 25ms(측정 `pwperf … hover`)
- **287**(사용자 12-08: 음표판 끌기 느림·되돌리기 알림): 끄는 동안 `body.pal-dragging *` 커서 규칙이 악보 전체 스타일을 다시 셈(시작·놓기 각 1.2~1.4초, 태블릿) → 끄는 단추에만 클래스 + setPointerCapture. **body·문서 전체에 끄기·모드 클래스를 달지 말 것**. 태블릿 손가락 끌기가 비스듬하면 취소되던 것(pan-x) → 음표판이 굴러갈 때만 pan-x(`.pal-scroll`). [↶ 되돌리기]는 aria-disabled(누르면 '더 되돌릴 편집이 없습니다', undoTap). 측정 `node test/pwperf.cjs 363ca361 pc pal`(ALL=1 CPU=4)
- **286**(사용자 12-08: 편집 전체 점검): 기능 고장 없음(시험 20개). 속도 — **인식 악보 SVG(19줄 약 10만 요소)가 바깥에서 물려받는 값이 바뀌면 전체 스타일 재계산(태블릿 1.2초)**: 새 CSS 변수·물려받는 속성(cursor·pointer-events·touch-callout 등)을 악보 위쪽(body·#scoreView·.rec-sheet·.rec-chunk)에서 바꾸지 말 것. 레이아웃 변수는 `.rec-chunk`에서 고정(새 변수를 루트에 쓰면 여기 목록에 더할 것), SVG 안 도형은 누르기 안 받음(음 찾기는 edNoteAt), ↕ 모양은 `recOnNote`. 편집 중 소리 미리 만들기는 6초 쉰 뒤·입력에 그만둠.
- **285**(사용자 12-08: 놓은 뒤 느림·포커스): 놓을 때 MusicXML 두 번 만들던 것 한 번으로(edIdAt은 partKeys만, recBuild 뒤 ED.dirty=false), 새 그림 올 때까지 미리 보기 유지(`ED.hold`), 고친 마디 화면 높이 고정(`ED.anchor`·`edAnchorFix`). pwclip 실패는 시험이 284번 mirror 칸을 먼저 읽던 것(시험 고침). **새 시험에서 `.sv-ehl`을 찾을 때는 `#recWrap .sv-ehl:not(.mirror)`처럼 쪽을 정할 것**
- **284**(사용자 12-08): 나란히 + 편집에서 가리킨 마디를 다른 쪽 악보에도(`svEhlMirror`·`recEhlMirror`, `.sv-ehl.mirror`), 시험 pwehlside. 283번 줄 끝 `//` 설명이 같은 줄 mouseleave를 가렸던 것 고침 — **한 줄에 여러 문장을 쓰는 곳에 설명을 붙일 때는 줄 맨 끝인지 확인**
- **283**(사용자 12-08: 편집·끌기 속도): 악보 위에서 HTML 요소를 움직이면 Verovio SVG 전체를 Layerize(태블릿 한 번 수십 ms) → 끌기 미리 보기는 캔버스 한 장(`ovlSet`·`window.__ovl`). 새 미리 보기를 더할 때도 DOM 대신 ovlSet을 쓸 것.
- **282**: 편집 모드 마디 테두리 글자(.sv-ehl b)가 조각 맨 윗단에서 잘리던 것 — 자리가 없으면 `.in`(칸 안쪽), 시험 pwehl
- **281**: 끌기 안내 글자를 미리 보기 음표(기둥 끝) 위로 — edGhost가 맨 위 y를 돌려줌
- **279**: 할 일 두 가지 뺌(사용자 12-08), 사용법·사용설명서에 정간보·나란히 빽빽한 단·녹음 따로 받기 더함, PDF 다시 만듦(그림은 그대로)
- **273**: 사용설명서 그림 43장 다시 찍고(mancap12) PDF 다시 만듦(54쪽, 6.5MB) — 265~270·262번 글이 이제 PDF에도. 이로써 '바로 할 만한 것' 세 가지 끝
- **12-08 사용자: 남은 일 작은 것부터 → 큰 것, 정할 것은 추천안으로 진행 후 알림**: 274 꺾쇠 끊김 끝, 275 정간보 다른 타악(갱·징·궁·박·챙, 여러 악기 줄은 ●) 끝, 276 나란히 빽빽한 단 글자(음 사이 좁힘·어림 4.5마디·REC_ENC_FMAX 3) 끝, 277 16MB 나누기 끝 — **맨 위 index.html은 가벼운 판(1.5MB, banks/·banks/perc.json을 받음), 화면 시험은 dist/index.html(한 파일 판)**, 시험 pwsplit, 278 불러오기 속도(해석기 되풀이 줄임 — 일꾼은 전체 시간이 거의 안 줄어 하지 않음, 소나기 9.3 → 6.9초, 결과 같음 확인 test/xpbench.mjs·parsebench.mjs)
- **사용자 답을 기다리던 항목 모두 지움(사용자 12-08)**: 프론티어 가야금 78·미락흘 가야금 67마디, 신고 첨부·FormSubmit 확인, 아이폰 실기기(134), 월광 설정 다시 저장(127), rit 제보(107), 쉬는 마디 곡·마디, 방황 245마디 따라가기. 사용자가 다시 알려 주면 그때 새로 다룸
- **리스크 대비 효과가 작은 남은 항목 지움(사용자 12-08)**: ① 해석기 몇 마디 예외 — 잘림(170)·넘친 마디·'쉼표 숨김' 경고 분류·붙임줄 짝짓기 다시(159)·ALIGN_SHORT 다른 곡으로 넓히기·총보↔파트보 대조 과제·106·109·111·116·121·139번 남은 마디(고치려면 전체 회귀가 필요하고, 159번처럼 다른 곡을 망가뜨린 적 있음) ② 속도 잔손질 — 고칠 때마다 MusicXML·놓은 뒤 다시 그리기·음 색·마우스 올림 테두리·fixIndex·불러오기 일꾼·줄별 소리 캐시(253·278·298번에서 이미 크게 줄었거나 모양이 바뀔 위험) ③ 관·현악기 미끄러짐 소리·칸 자리별 타악 소리(필요한 악보가 없음), 음원 대조 음량 후보(150 — 157번 원칙과 부딪힘), 파트보 제목 한 곳, 뮤즈스코어 쪽 수(우리 쪽에서 못 고침). **남긴 것은 6장 맨 위 '남은 할 일'**(MusicXML 내보내기 — 규칙 11)
- **할 일에서 뺌(사용자 12-08)**: 인식 악보 보이는 곳만 그리기, 7단계 마디 나누기·합치기 — 하지 않기로 함(이유: 조각 경계가 앞 조각 결과에 달린 구조·수정 기록이 마디 번호로 이어짐). 다시 하자고 하기 전에는 꺼내지 않음. 마디선을 놓친 곳은 [신고]로 받아 해석기에서 고침
- **다음 할 일**: 6단계 태블릿 손가락 끌기는 269번에서 끝남(줄 사이가 좁으면 [크기 +] 안내만 — 자동 키우기는 안 함). 사용자 요청(12-07): 요소 넣기·지우기·고치기를 뮤즈스코어처럼 쉽게 — 계획을 사용자와 정한 뒤 진행. 5단계도 끝남(정간보 다른 타악 275번, 한자 율명 262번 — 사용설명서 PDF는 273번). 산조가야금 줄 구음(12현)은 25현 쓰는 늘봄에는 안 넣음
- 남은 시험 문제: ~~pwovfix2 'Ctrl+Z 뒤 단추 1개'~~ — 260번 뒤 통과. 예전 시험(pwedit·pwshare)은 219번에서 마디맵 없는 화면으로 옮김. 다른 시험에도 `#bars .b`(마디 칸)를 쓰는 것이 남아 있으면 같은 방식(__openEditor·__barClick)으로 옮길 것
- 214(긴급): MuseScore 3 PDF('MScore' 글꼴이 SMuFL 번호)를 못 읽던 것 고침 — 글꼴마다 두 번호표 맞는 수로 고름. 샘플 신아리랑 73929564 — 비공개 샘플 저장소에는 사용자가 직접 올리기로 함(11-25). 216: 음표를 거의 못 읽은 악보 경고(glyphStats·readHealth, test/pwreadwarn.cjs), 옛 저장 설정 바로잡기(줄 설정 pitched, test/pwcfgfix.cjs)
- 213에서 남은 것: ~~조각 경계를 넘는 붙임줄·이음줄~~(263번 recXTies 겉그림), ~~꺾쇠 <·>~~(274번 recXWedgeList·recXWedgeDraw, test/pwxwedge.cjs), 인식 악보에서 [MusicXML 겹쳐 보기]·[⚠ 경고]·[✎ 악보대로]는 원본 PDF 쪽 기능(인식 악보만 볼 때는 효과 없음)
- 단계: 0 준비 → 1 마디맵 지우기 → 2 대조(인식 악보 + 나란히) → 3 수정·바로 듣기 → 4 구조 편집 → 5 율명·구음·정간보 → 6 태블릿·휴대폰 (7 마디 나누기·합치기는 12-08 할 일에서 뺌)
- **롤백**: 사용자 11-30 결정으로 **rollback 브랜치는 더 만들지 않음**(main 외 브랜치는 모두 지우기로 함). 되돌릴 때는 git 이력의 커밋을 씀
  - 되돌리기(앱이 올린 settings/ 커밋을 지우지 않게 reset 대신 파일만 되돌림): `git fetch origin main && git checkout origin/main -B main && git checkout <되돌릴 커밋> -- src index.html version.json build.py && python3 build.py && git commit -am "롤백: <커밋> 판으로" && git push origin main`
  - 저장 형식은 더하기만(hapju-edits 등에 새 칸을 더하되 옛 판이 읽는 칸은 그대로) → 옛 판으로 돌아가도 단원 설정·수정 기록이 깨지지 않음. 새 기록은 옛 판에서는 무시됨

## Claude Code로 이어 하기 (11-27)

- 사용자는 VS Code의 Claude Code 확장으로 이어 가려 함. 저장소를 열면 `CLAUDE.md`를 자동으로 읽고, 거기서 이 문서로 옴
- 새 환경 준비(246번부터 경로는 환경 변수): 맥은 `SW_ROOT=$HOME/sw bash tools/setup-workspace.sh` 한 번, 시험 전 `export SW_ROOT=$HOME/sw NPM_TOOLS=$HOME/sw/npm-tools NODE_PATH=$HOME/sw/npm-tools/node_modules`. 리눅스·클라우드는 기본값(/home/claude, /opt/npm-tools) 그대로. 뮤즈스코어(test/msall.sh는 `$SW_ROOT/mscore`)·MusicXML XSD(`$SW_ROOT/work/xsd`)는 2장대로 따로
- 장소 옮기기: VS Code 확장과 터미널은 대화 기록을 함께 씀(터미널 `claude --resume`, 터미널용 CLI는 따로 설치). VS Code → 웹·휴대폰은 패널에서 `/remote-control`(PC에서 계속 돎). 웹 클라우드 세션 → VS Code는 세션 기록의 Web 탭, 터미널은 `claude --teleport`(사본이라 웹으로 다시 반영 안 됨). 코드는 언제나 main에 올리고 받아서 맞춤
- claude.ai 프로젝트 '악보 리더기'의 문서(claude/CHANGELOG.md·README.md·HANDOFF.md)는 이 저장소 파일의 사본 — Claude Code에서는 저장소 파일만 고치면 됨(프로젝트 동기화는 claude.ai에서 작업할 때만)

## 210번(11-24) 타악 마디별 소리 — 끝남

- 251(11-30): 젬베 글자(봉고 소리), percWordMarks — 장구·꽹과리·북 줄의 특수 악기 글자 뒤 음 자리가 바뀌면 줄 설정으로('back'), 타악 붙임줄(성부 상관없는 짝·남의 곡선 1pt·susX 마디 넘는 굴림). 시험 전용 `node test/percword.mjs`
- percWordSound(악보 글자) + c.segs(줄 카드 표) + 수정 기록 ps → percSndMap → refreshPercSnd(e.snd, EV_SRC) → renderPlan·MIDI·MusicXML. 시험 `node test/percsnd.mjs`, `node test/pwpercsnd.cjs index.html [mobile]`(미락흘 Cymbals 파트보 004d79b5)

## 209번(11-24) 사용자 제보 6가지 — 끝남

- 글리산도: 해석기 glissLines(곧은 선은 'gliss.' 글자 조각이나 다음 음에서 끝날 때만) → e.gliss {steps, endW}, renderPlan GLISS_PLUCK 악기만 음계(scaleOf)로 훑음. 시험 `node test/glissplan.mjs`. MusicXML은 299번(다음 음이 끝 박이면 `<glissando>`/`<slide>`, 아니면 'gliss.'+doit/falloff)
- 두 오선 첫 악기 아랫줄 함께 켜기(총보 칸), 마디 이동 JUMP_PRE, 빨간 선 고르게(svCurNotes 끄면), 메트로놈 metroDiv(`node test/metrodiv.mjs`)

## 208번(11-23) 아쟁 pizz.·arco — 끝남

- 뜯기 소리 = 켠 아쟁 녹음 음색 + 뜯는 줄 합성(`tools/make_ajaeng_pizz.py` → banks/ajaeng_pizz, 사용자가 비교 4가지 중 1번을 고름). 실제 뜯은 녹음을 구하면 같은 이름 뱅크로 바꾸면 됨
- 앱 `markPizz`(marks.words의 pizz.~arco + 수정 기록 pz: 'pf'·'af'·'p1'·'a1') → e.pz → renderPlan이 아쟁 줄만 ajaeng_pizz. 해석기는 그대로
- 아쟁 주법을 건드리면 `node test/pizzmark.mjs` + `node test/pwpizz.cjs index.html [mobile]`(뒤 MusicXML은 /tmp/pwpizz-*.musicxml → xsdcheck.py)

## 악보대로 고치기·겹쳐 보기 메모 (11-18, 205번까지)

- **악보대로 고치기(203~205번) 실제 곡 확인**: 다섯 곡(소나기·월광·프론티어·달빛항해·미락흘) 전 줄에서 고칠 수 있는 곳 0(보라·빨강 모두). 시험·캡처는 맞는 음을 ✎로 바꾼 시연(test/pwovfix2.cjs·pwfixlist.cjs). 나머지 총보 일괄 검사는 사용자가 '하지 마'(11-18). 곡 하나 볼 때는 `node test/pwovink.cjs <접두어> '' 2`(배율별 보라·빨강 단추 수)
- 빨강 '높이만 다름' 조건(204번): 같은 가로 자리 0.6칸 안 짝 하나, 그 마디 문제가 높이뿐(빠진 머리·남는 음·박 위치 다름 없음), 맞은 음 2개 이상·고칠 음의 2배 이상, 1.5칸 안. 조건을 넓히면 월광 1~15마디(박 없는 마디)·가야금 18~27마디에서 엉뚱한 고치기(파2 → 솔♯3 등)가 다시 나옴
- ~~**월광 1~15마디 겹쳐 보기 자리 계산 의심**~~ — 260번에서 고침(geoEvPts: 시각을 다시 맞춘 마디는 맞춘 뒤 음으로 가로 자리 표). 예전 메모: 12마디(k=1 등)에서 모든 줄 음이 PDF 머리보다 0.5칸 위로 그려짐(해석기 음높이는 머리와 맞음) → xmlNoteXY(박 없는 마디·조표/음자리표 자리)를 볼 것
- [악보대로 고치기]는 조표만 따르고 임시표는 보지 않음(diaToMidi) — ♯·♭은 ✎로
- fixIndex(대조 다시 셈)는 프론티어 전 줄 약 0.56초 → 경고 목록 그릴 때·고칠 곳이 있던 상태에서 바꿀 때만
- 시험용 훅: 주소 #…dbg일 때 `window.__ovDbgApi()`(svOverBuild·state·setEdit·noteList·diaToMidi·cfgKey), `window.__ovInk(쪽, x, y, sp)`
- 배포 주의: `git fetch --depth=5` 뒤 rebase하면 앱이 올린 설정 커밋이 많을 때 공통 조상이 잘려 충돌처럼 보임 → `git rebase --abort` 후 `git fetch --deepen=200 origin main`으로 다시

## 다음 할 일 (11-17 사용자)

- **MusicXML 불러오기 남은 것 — 191번에서 끝남**(이음줄 번호·겹친 이음줄, 붙임줄 time-only 재생). ~~time-only 붙임줄을 내보내기에 적기~~(206번에서 끝남). MusicXML 불러오기를 고치면 `node test/musicxml-import.mjs` + 예전 판과 `PREV=<옛 musicxml.js> node test/_xmlcmp.mjs xmlout/*.musicxml` + 되읽기 `node test/pwxmlrt.cjs <파일>`

- **MusicXML 겹쳐 보기 확장 — 193번에서 끝남**(1단계 음표 종류·점·기둥·아티큘레이션, 2단계 셈여림·꺾쇠·붙임줄·이음줄). 시험 test/pwovdiff.cjs. 주황 마디에서 찾은 해석기·내보내기 문제(예: 월광 소금 96 꾸밈음 이음줄을 붙임줄로 읽어 악센트가 빠짐)는 CHANGELOG 193

## 172번(11-17) 붙임줄 검사 도구

- `PREV=<예전 해석기> NEW=src/score-parser.js node test/_tiecmp.mjs <악보…>` → 줄마다 LOST(예전에 잇던 음을 이제 침)·ADDED(새로 이음)·OTHER(울림 길이만) 마디
- `PREV=<예전> node test/_tiecrop.mjs <접두어> <줄:마디,…> <출력.png>` → 앞 마디와 함께 잘라 쌓고 예전·새 사건을 글로
- `node test/_tl3.mjs <접두어> <줄> <마디>` → 그 마디 곡선의 짝짓기 기록(__curveLog)
- `node test/_tiemiss.mjs <악보…>` → 놓친 붙임줄 후보(176번). `node test/_drw.mjs <접두어> <쪽> <x0> <x1> <y0> <y1>` → 그 영역 그리기 명령

## 170번(11-13) 연주회 6곡 음 재생 점검 — 끝남

- 도구: `NODE_PATH=/opt/npm-tools/node_modules node test/pwspill.cjs <접두어> out.json` — 앱에서 모든 줄을 켠 뒤 마디 길이를 넘는 음(잘림) 목록. 서명(dumpbars)으로 줄 간 마디 길이 불일치를 뽑는 방식은 /tmp/chk/*.py(이 작업 공간에만)
- 고친 것: 앱 마디 길이 투표에 되풀이 마디 포함(달빛항해 10~14·34마디 5/4), 해석기 온음표 2도 화음 묶기(머리 폭 안). 회귀 289마디 전부 온음표 화음 유형으로 확인
- 미락흘은 잘리는 마디 0

## 할 일 (11-12 23:12 사용자 지정)

**원칙(사용자): 수정 때문에 기존에 잘 되던 것이 오류를 일으키면 안 됨** — 해석기를 고치면 바뀌는 마디를 표본이 아니라 전부 그림 대조(오늘 159번이 표본 대조만 하다 월광을 망가뜨림)

진행 상황: ③ 끝(168번). ① 169번에서 월광에만 적용해 배포(ALIGN_SHORT). ② 172번에서 붙임줄 짝짓기 부분만 넣음(더하기만 + 꾸밈음 이음줄 제외), 방황 피리 64→65마디 화음 붙임줄은 192번에서 고침. ①을 다른 곡으로 넓히기·붙임줄 짝짓기 다시 하기는 12-08 할 일에서 뺌(위험이 큼 — 아래 159번)

우선 처리(11-12 순서, 기록): ① 숨은 쉼표 마디 세로 맞춤(169번) ② ✎ 음 고치기에 '붙임줄 잇기/끊기'(168번) ③ 해석기 붙임줄 짝짓기 다시(172번 더하기만 — 나머지는 뺌)

④ 버그 찾기 마무리(11-12 기록) — MusicXML 일괄 점검은 6장 '남은 할 일'로 옮김
확인 끝남: 신고 첨부가 gmail에서 실제 파일로 옴(162번, 사용자 11-12 23:12)

## 할 일 순서 (11-12 16:44 사용자 지정 — 이 순서대로)

**가. 160번 — 특정 악기 소리가 갑자기 작아짐 — 고쳐 긴급 배포함(11-12). 원인: 끝 셈여림 없는 꺾쇠 뒤로 줄어든 크기가 곡 끝까지 남음(145번에서 두드러짐)., 재발 막는 시험 test/dynlevel.mjs·dynstuck.mjs(CHANGELOG 160)**: 달빛항해 대금만 켜고 재생하면 처음엔 크다가 17마디부터 갑자기 작아짐, 해금은 15마디부터. 다른 곡·타악기에도 있을 수 있음. **원인과 발생 시점(처음부터인지, 어느 업데이트부터인지)을 밝히고 재발 막는 시험까지**
**나. 159번 붙임줄 — 167번에서 재생·MusicXML은 다시 넣음(165 상태), 172번에서 해석기 짝짓기는 더하기만 넣음. 나머지(짝짓기 다시)는 12-08 할 일에서 뺌**(165번에서 월광 가야금 26·173, 거문고 167마디가 틀려져 되돌린 적 있음. wip-159 브랜치·/tmp 작업본은 남아 있지 않음 — 기록은 CHANGELOG 159·165·167·172)
**다. 음색 탭 [들어보기] — 161번에서 끝남**: 멈춤을 누를 때까지 계속 재생, 재생 중 설정을 바꾸면 바로 들리게. 음색 설정도 원격 저장소(공유 설정)에 저장·불러오기
**마. 아래 159번의 3번 — 164번에서 고침(묶음으로 나뉜 쪽의 노란 칸)** (아랫단 따라가기)

## 159번 (11-12 사용자 제보) — 정리됨

1. 붙임줄 뒤 음을 다시 침 — 재생 쪽(lastOf)·MusicXML은 167번, 해석기 짝짓기는 172번(더하기만)까지. 나머지는 12-08 할 일에서 뺌(위 '나.')
2. 방황 253마디부터 따라가기 멈춤 — 164번에서 고침(245마디는 재현 안 됨, 사용자 답 기다리던 항목이라 12-08에 지움)
3. 한 쪽에 단이 여러 개일 때 윗단에서만 따라가기 — 164번에서 고침

## 1. 작업 규칙 (사용자 요청)

- **프로그램 이름은 ScoreWorks**(부제 '국악관현악 악보 분석 및 재생 도구', 11-11에 합주연습기에서 바꿈). 글꼴 Pretendard(본문)·Outfit(이름), 아이콘은 src/index.template.html의 `<symbol id="swMark">`(파비콘은 같은 그림의 data URI). 저장 키(hapju-*)·내보낸 파일 형식 이름(hapju-settings 등)은 예전 것과 맞도록 그대로 둠. **저장소는 11-11에 commst/scoreplay → commst/scoreworks로 이름을 바꿈**(실행 링크 https://commst.github.io/scoreworks/ — 옛 링크 commst.github.io/scoreplay는 GitHub이 넘겨주지 않아 404, 사용자가 넘겨주는 페이지는 두지 않기로 함)

- 고칠 때마다 **GitHub main에 바로 올리고**(https://github.com/commst/scoreworks), 답은 **짧게 + 실행 링크** https://commst.github.io/scoreworks/
- **독립실행 html 파일은 만들지 않는다.** html·zip을 따로 보내지 않는다(단원은 링크로만 씀)
- 고칠 때마다 함께 갱신:
  1. CHANGELOG.md — 날짜 + 일련번호 `## 2026-MM-DD (번호) · 제목`, 원인·고친 방법·확인 결과
  2. README.md — 사용법·구성·도구·빌드가 바뀌면
  3. **앱 안 '업데이트 이력'** — src/index.template.html의 `<template id="histTpl">`. 날짜별 `<section class="hday">`, `<h4>기능 업데이트 <small>n</small>`의 `<details><summary>제목</summary><p>설명</p></details>`, 버그는 **접힌 묶음** `<details class="hbug"><summary>버그 수정 <small>n건</small></summary><ul class="hlist bug"><li><details>…</details></li></ul></details>` 안에(사용자 11-26 — 하나씩 늘어놓지 말 것). 개수(small)도 맞출 것
  4. **프로젝트 문서 동기화** — Projects 도구 project_write로 `claude/CHANGELOG.md`, `claude/README.md`에 local_path로 올림
- **토큰 절약(사용자 11-12)**: 꼭 필요한 시험만 한다 — 고친 부분에 직접 닿는 시험 + pwboot 정도. 전체 화면 시험·전체 회귀는 해석기를 고칠 때만, 그림 대조는 바뀐 유형마다 대표 마디만
- 목표는 **무결점 프로그램**: 고칠 때 기존 기능을 깨지 않는다
- **회귀 검사는 기준 스냅숏으로(181번)**: `node test/cmp/snap.mjs check`(다섯 곡 101파일, 약 27초) — 기준(지금 받아들인 해석 결과)과 새 해석기 결과를 마디 번호로 맞대 FILL·EMPTIED·OTHER(TIE/STEM)·NEW·LOST·NEWWARN을 보여 줌. 옛 해석기를 따로 둘 필요 없음. 바뀐 마디를 그림 대조로 받아들였으면 **커밋 전에 `GITREV=$(git rev-parse --short HEAD) node test/cmp/snap.mjs make`로 기준을 새로 씀**(안 쓰면 다음 검사에 이번 변화가 또 나옴). 기준은 비공개 샘플 저장소 `/home/claude/scoreplay_sample/golden/`(악보 내용이라 공개 저장소에 두지 않음), PDF 해석 캐시는 `/home/claude/opcache/`(test/cmp/opcache.mjs — 해석기가 pdf.js에서 새 명령·글자 속성을 읽게 되면 OPCACHE_VER를 올릴 것). 새 작업 공간에서 기준이 없으면 `PARSER=<git show 지금 main의 score-parser.js를 outline-*.js와 같은 폴더에 둔 경로> node test/cmp/snap.mjs make`. 한 마디 기준 보기 `node test/cmp/snap.mjs show <접두어> <줄> <마디…>`
- **회귀 범위(사용자 11-17)**: 해석기를 고치면 전체 샘플이 아니라 **소나기·월광·프론티어·미락흘·달빛항해**의 총보·파트보(test/cmp/samples5.txt, 101파일)만 비교한다 — `ls /home/claude/samples | grep -f <(grep -v '^#' test/cmp/samples5.txt) | sed 's#^#/home/claude/samples/#' > /tmp/readable5; LIST=/tmp/readable5 bash test/cmp/reg2.sh /home/claude/prev test/regrn.mjs`(약 2분). 나머지 곡은 필요할 때 git 이력의 옛 해석기(`git show <커밋>:src/score-parser.js`)와 전체 비교하면 누적된 변화가 한꺼번에 나온다
- **MusicXML 내보내기가 매우 중요**: 사용자는 내보낸 MusicXML을 피날레·뮤즈스코어에서 열어 새 악보를 편집하는 일이 많다. 읽어 들인 PDF와 최대한 같아야 함
- 디자인: A안(가운데 악보, 아래 연주 막대, 왼쪽 탭 설정). 다크 테마 안 씀(시스템 어두운 모드에서 글씨는 보여야 함)
- 오래 걸리는 작업은 **단계가 끝날 때마다 진행 상황을 알린다**. 사용량 한도로 끊기면 리셋 뒤 **묻지 말고 이어서** 한다(진행 메모를 남겨 둘 것)
- **문법은 ES2020까지만**(`??=`·`||=`·`&&=`, 클래스 private `#`·static 블록, 정규식 lookbehind 등 금지): 단원 기기 중 옛 브라우저가 있어 한 곳만 써도 앱 전체가 시작되지 않음(113번). build.py가 test/syntaxcheck.cjs로 검사해 넘으면 빌드를 멈춤
- 커밋 메시지 끝: `Co-Authored-By: Claude …` 줄(세션 안내에 따름)

## 2. 작업 환경

- 저장소 클론: `/home/claude/scoreplay` — 저장소 이름은 scoreworks지만 시험 도구들이 이 로컬 경로를 쓰므로 폴더 이름은 그대로(없으면 add_repo commst/scoreworks 후 `git clone https://github.com/commst/scoreworks /home/claude/scoreplay`). `npm install`(pdfjs-dist 4.10.38) 후 test/의 .mjs가 돈다
- 소스: `src/index.template.html`(앱 화면·MusicXML 내보내기 buildMusicXml·재생 흐름), `src/score-parser.js`(PDF 해석기), `src/audio-engine.js`(소리), `src/musicxml.js`(MusicXML 읽기), `src/outline-*.js`
- 빌드: `python3 build.py` → `index.html` + `version.json`(판 번호 = 한국 시각) + `dist/`
- 이전 세션은 `/home/claude/web`(melody.html = index.template.html, score-parser.js, build_melody.py → deploy-hapju/index.html)에서 고친 뒤 저장소 src로 복사했다. 새 세션은 저장소 src에서 바로 고쳐도 됨
- 뮤즈스코어 4.4.4 AppImage: `/home/claude/mscore/squashfs-root/AppRun` (없으면 다시 받아 압축 풀기; test/msall.sh가 사용)
- **샘플 악보는 비공개 저장소 commst/scoreplay_sample(밑줄)에 있음** — 새 대화(= 새 작업 공간)에서는 사용자에게 zip을 다시 받지 말고: add_repo commst/scoreplay_sample → `git clone --depth 1 https://github.com/commst/scoreplay_sample /home/claude/scoreplay_sample` → `mkdir -p /home/claude/samples && cp /home/claude/scoreplay_sample/pdf/*.pdf /home/claude/samples/`. 611개(약 300MB), manifest.json = md5 → 받은 zip·zip 안 경로. 새 악보를 받으면 ingest.py로 푼 뒤 그 저장소 pdf/와 manifest.json에도 더해 푸시(저작권 — 공개 저장소 scoreplay에는 PDF를 넣지 않음)
- **작업 공간이 새로 만들어지면**(샘플·도구가 모두 사라짐): 저장소 다시 받기 → `npm install` → `mkdir -p /home/claude/web && ln -sfn /home/claude/scoreplay/node_modules /home/claude/web/node_modules` → `mkdir -p /home/claude/web/deploy-hapju && ln -sf /home/claude/scoreplay/dist/index.html /home/claude/web/deploy-hapju/index.html`(fuzz2·pwxml 기본 경로). Playwright는 `NODE_PATH=/opt/npm-tools/node_modules`. MusicXML XSD는 `https://raw.githubusercontent.com/w3c/musicxml/v4.0/schema/{musicxml,xml,xlink}.xsd` → `/home/claude/work/xsd/`. 뮤즈스코어는 `https://github.com/musescore/MuseScore/releases/download/v4.4.4/MuseScore-Studio-4.4.4.243461245-x86_64.AppImage` 받아 `--appimage-extract`
- **작업 공간 사양이 작음(메모리 7GB·코어 2개)**: regall.sh(8개 동시)는 메모리 부족 → `bash test/cmp/reg2.sh <이전 해석기 폴더> test/regrn.mjs`(2개씩, 약 10분). 회귀가 도는 동안 src/score-parser.js를 고치면 결과가 섞이므로 끝날 때까지 손대지 말 것(git stash도 금지)
- **시험 도구용 샘플 별칭**: 샘플을 받은 뒤 `bash test/samples-alias.sh`(옛 접두어 b3a31a97·44e95fb3 → 지금 샘플). 회귀 목록은 `ls /home/claude/samples | grep -v ALIAS`로. axe는 `/home/claude/work/axetmp`에 `npm i axe-core@4.10`
- 처음 돌릴 때 만들 폴더: `mkdir -p xmlout`(pwxml), `mkdir -p /home/claude/mscore/all`(msall.sh)
- 작업 공간에서 github.io·jsdelivr CDN에는 접속이 막혀 배포 페이지를 직접 열 수 없음 → 배포본과 같은 index.html을 Playwright로(pdf.js는 node_modules로 바꿔 끼움) 시험
- 샘플은 사용자에게 **zip으로** 받는다(PDF를 그대로 첨부하면 대화에 펼쳐져 토큰을 많이 씀). 맥에서 만든 zip은 파일 이름이 `#Uc18c` 꼴로 풀리므로 `#U(4자리)`를 글자로 바꿔 이름 붙임
- 한글 파일 이름은 Playwright setInputFiles로 올라가지 않음 → 시험 도구는 `/tmp/pick-<접두어>.pdf`로 복사해 올림(이미 반영)
- 시험 스크립트 대부분은 `/home/claude/samples`(샘플 PDF), `/home/claude/web/node_modules/pdfjs-dist`(앱 시험 때 CDN 대신 쓰는 pdf.js) 경로를 씀. 환경이 새로 만들어졌으면 경로를 맞추거나 SAMPLES 환경변수 사용

## 3. 샘플 악보

### 2026-11-10 다시 받은 zip 전체 (작업 공간이 새로 만들어져 다시 받음: 샘플 611개, 회귀에 쓰는 '읽히는' 악보 481개)
- **이 611개는 비공개 저장소 commst/scoreplay_sample의 pdf/에 올려 둠**(2026-11-10). 2절의 방법으로 받는다
- 받은 zip 36개를 `python3 test/cmp/ingest.py /mnt/user-data/uploads/*.zip`로 넣음. 34-2 프론티어는 34-1 zip 안에 함께 있음
- **소나기는 새 판으로 바뀜(사용자 지정, 옛 pdfFactory 판은 무시)**: zip 63 'Microsoft Print To PDF'로 인쇄한 Encore 악보 — 총보 61c75dd1(22줄 355마디), 대금 031413dc, 소금 b181d587, 피리·태평소 6e27980d, 해금 54ebac86, 가야금 c8df8196·2 1dc61f3a, 거문고 ee2a16f2, 신디1 00cc3dc7·2 8ed32fe5, 타악기 3b5a0517 / 아쟁 a4736a85는 아이폰 사진 PDF(못 읽음). 아래 11-05 목록의 소나기 md5는 더 이상 없음
- 아래 '이전 작업 공간의 샘플 (87개)' 중 이번 zip에 없는 것: 1fe03d65·26dd8f21·44e95fb3·52cfd0bf·59ee4663·9128e77f·9e386483·a05c32d0·b3a31a97·bfb7e6f7·d95ddafe 등 → pwv2는 `PRE=9203ad49`로 돌림(곡 제목 'Flower' 확인 1건만 실패하는 것은 정상), pwedit는 옛 샘플이 없어 못 돌림
- 회귀 목록 /tmp/readable = `ls /home/claude/samples/*.pdf > /tmp/readable`(611개, 읽히지 않는 것은 도구가 건너뜀 — 114번 회귀에서 해석된 파일 499개). 이전 해석기는 /home/claude/prev/에 outline-*.js와 함께. MusicXML XSD는 /home/claude/work/xsd/에 받아 둘 것(xsdcheck.py 경로)


### 2026-11-05 사용자 zip 전체 (샘플 613개, 읽을 수 있는 PDF 542개)
- 받은 zip: /mnt/user-data/uploads/*.zip (곡마다 하나, 이름 앞 번호 = 곡 번호). `python3 test/cmp/ingest.py <zip…>`로 풀어 넣고, zip 안 경로(폴더 = 곡·판) 목록은 manifest.json으로 다시 만든다(ingest.py와 같은 이름 풀기로 zip을 읽어 경로·md5를 적음)
- **대조 규칙(사용자 지정)**: 그룹 = zip 맨 위 폴더. 멋으로 사는 세상(ver0·1·2)·프린스오브제주(두 폴더)·프론티어(34-1·34-2)는 폴더마다 다른 판이라 폴더 안 총보↔파트보끼리. 신뱃놀이는 '신뱃놀이…' 파일끼리(그냥 '총보'와 악기 이름만 있는 파트보는 그림 PDF). 화랑은 관악·타악·현악 폴더 파트보를 총보.pdf와. 아침을 두드리는 소리 총보(5693b576)는 실내악(15-1) 폴더에 있으나 15번 파트보와 대조. 총보가 없는 곡(뱃노래·배띄워라·쑥대머리·길 위에서 만난 사람들·멋으로 사는 세상 ver1·신모듬 3악장(총보가 그림))은 파트보만으로 학습
- 판 차이로 대조 제외: Flowers of K(총보 3/2 66마디 ↔ 파트보 3/4 131마디, 뒤로 갈수록 구성이 다름)
- 그림 PDF(못 읽음, 지원 안 함): 신뱃놀이 타악·건반·'총보' 16개, 판놀음II 스코어 추출 18개, 프린스오브제주 선율 파트보 8개, Fly to the sky 파트보 9개, 아리랑(환상곡)-편집 4개, 신모듬 3악장 스코어·가야금 HJ편집, 미락흘 가야금 HJ편집, 월광 타악 스코어
- **열두 달이 다 좋아 파트보 10개는 그림이 아니라 글꼴 없이 선으로만 그린 PDF** — MuseScore 2.0처럼 모양 맞추기로 지원할 수 있음(과제)


### 2026-11-05 새 작업 공간에 받은 것 (103개, zip 5개: 34-1·34-2 프론티어, 37 월광, 42 달빛항해, 57 미락흘, 63 소나기)
아래 87개 목록과 겹치는 것은 총보 4개뿐(달빛항해 5a5e4c8e, Frontier 9203ad49, 월광 = 경기도립 위촉작품 2bc31eef, 미락흘 = 강원도립 신년음악회 5b2e1f54). 나머지 87개 옛 샘플은 이 작업 공간에 없음.
**선율 파트보가 총보와 함께 있어 마디별 대조에 쓸 수 있음.** 다만 사용자가 가진 악보를 모두 올려 **판이 총보와 다를 수 있음** — 마디 수가 다르면 다른 판으로 보고, 마디 순서를 맞춘 뒤 대부분 일치하는 짝 안에서 국소적으로 어긋난 곳만 오류 후보로 볼 것
- 소나기 (설장구 협주곡, pdfFactory): 총보 78767dd2(22줄 274마디), 타악 989bed97, 가야금1 4d14b65a·2 d01fdca8, 거문고 30ecf7c5, 대금 a20fb355, 소금 05c142e6, 피리 340c8186, 태평소 d5810074, 해금 cc07366e(277마디 — 판 다를 수 있음), 소아쟁 7d439097, 대아쟁 d1283340, 건반 cb301e6b·2 bc30801e
- 프론티어 34-1 (PScript5): 총보 363ca361(15줄 171마디, 옛 a33365d9와 다른 파일), 소금 f26de2e2, 대금 db1091d7, 피리태평소 fffcb9e2, 해금 7cce8f62, 대아쟁 f6400eaa, 가야금 738f131a·2 209a06bb, 거문고 e4b67b61, 건반 af049f24, 타악 1ea4bf1f
- 프론티어 34-2 우리앙상블 (Sibelius 20.6, 총보 9203ad49 170마디): 소금 71309168, 대금 52f7f3f4, 피리 f8a5cee4, 대피리 7a7b0010, 태평소 52dee6a8, 해금 348383a3, 소아쟁 f3f4b1c7, 대아쟁 c89e2641, 가야금 4cd2237f, 거문고 a159a572, 양금 33e41278, Piano b2ad8152, 장구 eeacfd93, 모듬북 5572839c, 꽹가리·징 e37dd8e0, Brass chime·징·잼베 30c7f710
- 달빛항해 (doPDF, 총보 5a5e4c8e 152마디 / 다른 판 Score 6a8c363c): 소금 f71ee972, 대금 4ff5d13d, 피리 4c11c62e, 태평소 a435527b, 해금 d74e426b, 대아쟁 6a124bec, 가야금 65547a57, 거문고 0e4db8dc, 양금 242e8d42, 장구 082ee014, 북 8d480304, 대고 73401d64, 징 2faa3aa8, 공 e731a6ea, OPEN SYMBAL f1a3f359, Bell cc62fc8e, 탬버린 29a4d840, 트라이앵글 7a10f13f
- 월광 (PScript5, 총보 2bc31eef 193마디): 소금 e8e04c44, 대금 047aeebe, 피리 a5d361b5, 대피리 ab608a97, 태평소 31d13b53, 해금 10ef889e, 소아쟁 5139dcdd, 대아쟁 04107df0, 양금 42e6719b, 가야금 2ab6053d, 거문고 2abfe33b, 신디 7d47f709, 장구 8dd5f49b, 쇠 d9ff8023, 징 a2cfc6ba, 모듬북 ab414a04, 심벌·윈드차임 9c5b4722, 대고·공 03d96428 / 타악 스코어 c6413c84는 그림 PDF(못 읽음)
- 미락흘 (Sibelius 22.10, 총보 5b2e1f54 264마디): 소금 985e95bb, 대금 ccb5bf3e, 피리 bd38a457, 저피리 20875ffb, 태평소 cef37825, 피리·태평소 합본 daad401a, 생황 340e1cd7, 해금 671dc786, 소아쟁 89ad9170, 대아쟁 b0bf3d18, 가야금 50f274a6·2 92f62e02, 거문고 6db43133, syn. 4cf0e820, Contrabass 1a5f86c1, 장구 22dd0425, 모듬북 16723f30, 꽹과리·젬베·triangle c0b6c20d, Cymbals·windbell·징·대북 004d79b5 / 가야금 part1 HJ편집 6e5c0683은 그림 PDF(못 읽음)

### 이전 작업 공간의 샘플 (87개)

- 위치: `/home/claude/samples/<md5 앞 8자>-<원래 파일 이름>.pdf` — **저장소에는 없음**(저작권). 작업 공간이 비워졌으면 사용자에게 다시 받거나, 대화 첨부(/mnt/user-data/attachments/…)에서 md5 앞 8자로 이름 붙여 복사
- 새 악보를 받으면 md5로 중복 확인(`md5sum`) 후 `<md5 8자>-이름.pdf`로 추가
- 아래 '줄·마디'는 첫 줄 기준

### 못 읽는 것 (5개) — 스캔 그림 PDF(ezPDF Maker)
신뱃놀이 타악 파트보 5개: 꽹과리·징(12419d72), 북1·북2(19605c57), 장구(5cd1e6e9), 북(91a3a115), 꽹과리(b79d82f4)

### 총보: 선율 + 타악 (33개)
| 곡 | 접두어 | 줄 | 마디 | 파트보 |
|---|---|---|---|---|
| 강원도립국악관현악단 신년음악회 (美!樂!扢!_miracle) | 5b2e1f54 | 21 | 264 | 타악만 |
| 경기도립국악단 위촉작품 (2002) | 2bc31eef | 20 | 193 | 없음 |
| 고구려의 혼 | dbe4d244 | 15 | 118 | 없음 |
| 관현악곡 아리랑 | 1fe03d65 | 14 | 179 | 없음 |
| 남도 아리랑 | e8f58449 | 16 | 194 | 타악만 |
| 남도 아리랑 (다른 판) | a9697ae6 | 16 | 204 | 없음 |
| 달빛항해 | 5a5e4c8e | 21 | 152 | 타악만 |
| 달빛항해 (다른 판, dalbit-Score) | 76ecdce9 | 16 | 152 | (장구·북 파트보가 이 판일 수도) |
| 밀양아리랑 (MuseScore 2.1) | 1e636b86 | 9 | 164 | 없음 |
| 바르도 (Sibelius) | 6268ef29 | 19 | 482 | 없음 |
| 방황 | 20983efb | 17 | 268 | 없음(타악 총보 있음) |
| 신맞이 (2021 수정) | dee46270 | 22 | 316 | 없음 |
| 신뱃놀이 | f69a7ce3 | 14 | 245 | 타악만(스캔이라 못 읽음) |
| 아름다운 나라 | 1aeefe07 | 17 | 118 | 없음 |
| 아름다운 인생 2 – Passion | ea34b050 | 20 | 250 | 타악만 |
| 아리랑 랩소디 (MuseScore 2.1) | 59e5089b | 11 | 116 | 없음 |
| 아리랑 환상곡 (MuseScore 2.1) | 5dce28a0 | 7 | 69 | 없음 |
| 아침을 두드리는 소리 | 5693b576 | 22 | 374 | 타악만 |
| 얼씨구야 | 52cfd0bf | 22 | 249 | 없음 |
| 연변목가 | b3a31a97 | 15 | 158 | 타악만 |
| 열두 달이 다 좋아 | 1c15f8d2 | 17 | 119 | 없음 |
| 축연무 | 59b91b36 | 15 | 89 | 없음(타악 총보 있음) |
| 타(TA) (Finale 2012) | c61daae9 | 19 | 330 | 없음 |
| 판놀음 | 65f37e53 | 20 | 109 | 타악만 |
| 홀로 아리랑 | dbd12037 | 16 | 89 | 없음 |
| 화랑의 기상 | 9e386483 | 21 | 266 | 없음 |
| 청산 (한컴 PDF, Petrucci) | 3c395456 | 21 | 319 | 없음 |
| 소금협주곡 「길」 | 7a797745 | 16 | 304 | 없음 |
| Flower of K | 44e95fb3 | 12 | 66 | 없음 |
| Fly to the sky | 40c156c7 | 20 | 54 | 없음 |
| Frontier (양방언, Sibelius) | 9203ad49 | 19 | 170 | 타악만 |
| Frontier (다른 판) | a33365d9 | 15 | 171 | 타악만 |
| Prince of CHEJU | b6e0ee9d | 15 | 101 | 타악만 |

### 타악 총보 (8개)
남도 아리랑 타악(91373a93) · 멋으로 사는 세상 타악(11637cb5) · 방황 타악(2feeab8e) · 신모듬 3악장 타악(8ab47907) · 아름다운 인생 2 타악(0a657772, 경고 많음 90/249) · 축연무 타악(20e36aa0) · 판놀음 타악(cb8b6436) · Prince of je-ju 타악(a32e0925)

### 파트보 (41개, 선율은 3개뿐)
- 강원도립 신년음악회: 장구 5ef31747, 모듬북 6144f89d, 꽹과리·젬베 fa08e11a
- 길 위에서 만난 사람들 (MuseScore 2.0.3, **총보 없음**): 소금 9192cc4a, 대아쟁 951ae4f2, 북 ab23dfc8, 꽹과리 ce44921e, 장구 f1fd9649
- 남도 아리랑: 북(고) 17113663, 장구 7e6fa5ea·fe1130fa, 쇠 4c4eb272, 모듬북 9900dce5
- 달빛항해: 장구 52e96694, 북 b52d816b
- 멋으로 사는 세상: 모듬북 e0c4a9d1, 스네어·하이햇 e53f406b
- 아름다운 인생 2: 모듬북 63191cce, 봉고 648e2702(경고 79/249)
- 아침을 두드리는 소리: 꽹과리 2c89fa52, 모듬북 ca8c1caa, 장구 11aad2cc, 다른 판 11c7127c·640f819f·7b668d7c
- 연변목가: 목탁 26dd8f21, 북 5b6313b5, 장고 d95ddafe
- 축제 (**총보 없음**): 꽹과리·징 2e6051aa, 모듬북 6423deca, 장구 a05c32d0(경고 63/127)
- FRONTIER: 꽹과리·징 9128e77f, 모듬북 bfb7e6f7, 장구 59ee4663
- Prince of Cheju: 모듬북 91b99175, 봉고 a0dbfb55, 장고 be9b5b83, 악기 미확인 818bf285·de220c62
- 신모듬 3악장: 소아쟁 468af318 (선율 총보 없음)
- 판놀음: 장구 5f54fd88(경고 84/109)

### 더 받으면 좋은 샘플 (사용자에게 안내함)
- **선율 악기 파트보**(가야금·대금·해금·피리·거문고·아쟁) — 특히 총보가 있는 곡(달빛항해·연변목가·남도 아리랑·아침을 두드리는 소리·청산·길)의 것: 총보 결과를 정답 삼아 마디마다 자동 대조 가능
- 길 위에서 만난 사람들·축제의 총보
- MuseScore 3·4, Dorico PDF (아직 시험 못 함)

## 4. 고친 뒤 검사 순서

해석기(score-parser.js)를 고쳤으면 (마디 수가 바뀌는 수정은 `test/regrn.mjs`(마디 번호로 맞댐), 일괄 실행은 `TOOL=test/regrn.mjs bash test/cmp/regall.sh <이전 해석기 폴더>` — 샘플 목록은 /tmp/readable. 이전 파일은 `/home/claude/prev/`에 outline-*.js와 함께 복사해 두어야 import가 됨):
1. 고치기 전 파일을 복사해 둔다(예: `/home/claude/score-parser.prev.js`)
2. `node --max-old-space-size=6000 test/regr.mjs <이전 파일 절대경로> <샘플들>` — 85곡 이상은 메모리 부족(137)이 나므로 40여 개씩 나눠서. `files diff 0`이 기본, 차이가 나면 `PREV=… node test/bdiff.mjs <접두어>`로 마디별 확인 후 그림 대조(`test/vis.mjs`, pdftoppm으로 해당 마디 잘라 보기)
   - 성부(R/L) 나누기를 건드렸으면 regr는 모두 차이로 나오므로 `test/regrv.mjs`(성부 빼고 음만 비교, 경고 마디 수 변화)와 `test/alignv.mjs`(세로 맞춤까지) 사용. 바뀐 마디는 `test/crop.mjs <접두어> <줄> <마디>`로 잘라 그림과 대조
3. 새 악보: `test/inv.mjs`(요약), `test/lstat.mjs`(줄별 경고)
4. 세로 맞춤을 건드렸으면 `test/alignregr.mjs` (alt=0, lost 없음, broken=0)

앱·MusicXML:
5. 빌드 후 **`node test/dynlevel.mjs`(셈여림 규칙 — 160번)**, **`node test/tieplan.mjs`(재생 붙임줄 잇기)**, **`node test/musicxml-import.mjs`(MusicXML 불러오기 — 178번)**, **`node test/tdzcheck.cjs index.html`(선언 전 접근 후보)**, **`node test/pwboot.cjs dist/index.html`(저장된 설정으로 시작되는지 — 113번)**, `node test/pwv2.cjs <html> desktop|tablet|phone`, `node test/fuzz2.cjs <씨앗> 50 [mobile]`, `node test/pwedit.cjs <html>`, 화면 관련이면 pwtabland·pwseek·pwspeed·pwpause·pwaxe·pwcontrast
6. MusicXML: `node test/pwxml.cjs <접두어…>`(앱에서 모든 줄 켜고 내보내기 → test/xmlout/), `python3 test/xsdcheck.py xmlout/*.musicxml`(전부 VALID), `python3 test/xmlcheck.py <접두어…>`(원래 음 대비 빠짐·더함), `python3 test/integrity.py …`(붙임줄·이음줄·잇단 짝 0 오류), `bash test/msall.sh <절대경로…>`(뮤즈스코어로 열기 rc=0, 쪽 수)
7. 이전 판과 견줄 때: `HTML=<이전 index.html> node test/pwxml.cjs …`

## 5. 구조 요점 (자세한 것은 CHANGELOG)

- 해석기: 쪽 → 오선·단(layout) → 줄(lines) → `analyzeLine(score, 줄)` = 마디 목록(bars: number, barLen(분수, 온음표=1), events{t,dur,voice R/L,midis,x,tie…}, warnings) + geo(마디의 쪽·오선·x) + marks
- 악보 글꼴 번호는 Maestro(맥) 번호로 맞춤: Petrucci·SMuFL·MScore·Anastasia·윈도 PUA·Latin-1(한컴 PDF) 변환은 extractPages 뒤 글자 후처리
- **세로 맞춤(alignToSystem)**: 총보에서 '박자보다 김/마디 길이를 넘음' 마디만, 같은 단의 경고 없는 줄들의 음 시각(분수)과 가로 자리로 다시 읽음. 앱은 줄을 처음 해석할 때 `alignRaw`로 적용(다른 줄 해석은 악보마다 `_rawCache`)
- MusicXML 내보내기(buildMusicXml): 4분음표 = 3360, 조표·음 이름, 성부 합치기, 빔·잇단·붙임줄·이음줄, 쪽·오선 크기(KS 0.8)·마디 폭, 파트 묶음·악기 소리, 셈여림·연주 지시 글자, 깨진 잇단 마디는 16분 칸으로 다시 만듦
- 음 고치기(✎): 원래 음(시각·길이·음높이)이 같을 때만 다시 입힘 → 인식이 바뀌면 '적용하지 못함'으로 알림
- 설정 저장 키는 파일 내용 지문(fp) — 제목이 바뀌어도 설정은 유지

## 6. 남은 과제·알려진 한계

**남은 할 일(12-08 정리 — 리스크 대비 효과가 작은 것은 지움, ★ 절 메모)**:
- ~~MusicXML 내보내기: 마디를 넘는 이음줄(달빛항해 해금 9→10), '2nd Time' 같은 글자, 숨긴 쉼표가 보이는 것, 글리산도~~ — 299번 끝(해석기도 고침: 이음줄을 붙임줄로 읽어 안 울리던 음 71마디)
- ~~MusicXML 일괄 점검~~ — 299번에서 6곡(프론티어·달빛항해 두 판·월광·미락흘·소나기) pwxml → XSD VALID, integrity 오류 0
- 남은 것(작음): 겹친 이음줄(이음줄 안 이음줄 — 프론티어 대금 33→36)·끝이 붙임줄 뒷음인 이음줄(프론티어 해금 61·129)은 내보내기에서 빠짐, 한 음에서 화음으로 갈라지는 두 곡선 중 붙임줄 쪽을 못 읽는 곳(프론티어 해금 파트보 31마디 — 위 곡선이 음에서 10pt 넘게 떨어짐)

**알려진 한계(고치지 않음)**: 스캔 PDF는 읽지 못함(신뱃놀이 파트 5개), 뮤즈스코어로 열면 쪽 수가 늘어나는 곡(뮤즈스코어가 마디 폭을 쓰지 않음 — 아름다운 인생 2 42→71쪽 등), 앱의 기준 줄(master)은 경고가 가장 적은 줄이라 경고 수가 바뀌면 기준 줄이 바뀔 수 있음(103번 월광 8·16마디)

### 128번(11-11) — 문제점 신고하기·다른 파일의 음 수정 (끝남)

- [문제점 신고하기]: FormSubmit(`REPORT_TO`, 사용자 계정 메일 — 공개 소스에 두는 것에 사용자 동의)로 전송, 실패하면 mailto.
- 음 수정 공유: 같은 파일은 122번부터 이미 됨. 다른 파일(판)로 받을 때도 원래 음이 같은 곳에 적용하도록 고침. 시험 test/pwreport.cjs, test/pwshare.cjs(음 수정 항목 추가)

**158번(11-12) 끝남**: 음색 탭(전역 `hapju-tone`, 앱 TONE_MEL·TONE_PERC·toneApply·percSounds·demoRender, 엔진 applyTone·setInstTones·setPercVolumes), 신고 첨부(FormData, 여러 개는 zipFiles), 사용법·사용설명서 갱신(그림 전부 다시 찍음: tools/manual/mancap → 4 → 5 → `mancap6 shot 107 장고` → 7 → 8 → 새 mancap9 = 27_tone_tab·28_report). 시험 test/pwtone.cjs(새), pwboot·pwreport에 항목 추가. wip-158 브랜치는 지워도 됨. 새 타악 소리를 더하면 TONE_PERC에도 넣을 것. 이 작업 공간에서 pwv2의 'topbar song'·'no errors(ERR_TUNNEL)' 2건과 pwtabland iPad 세로 2건은 main도 같음(환경·옛 시험)

**157번(11-12)**: 기본 음량 원칙(사용자): 곡·음원 하나에 맞추지 않는다 — 시험 악보로 모두 같은 크기 + 악기 특성 보정(LV·GAIN 표는 CHANGELOG 157), 곡마다는 음량 막대. 측정 test/levelref.py → levelstems.mjs → levelmeas.py

**156번(11-12)**: 음량 막대 = 들리는 크기 %(pctToVol/volToPct, 10dB = 두 배), 저장은 vol(배율) 그대로

**155번(11-12)**: 관악 LV +3dB(대금·소금 1.4, 피리·대피리·태평소 1.6), 장구 JG 2.0으로 되돌림. 줄별 크기 비교: test/stems.mjs <html> <접두어> <폴더> 0 <마디부터> <마디까지> 뒤 소리 나는 구간 0.4초 RMS 중앙값

**154번(11-12)**: 대금·소금·해금·피리 LV를 150번 전으로(사용자: 다른 곡에서 너무 작음). 음원 한 곡에 맞춘 관악·해금 크기는 쓰지 말 것

**153번(11-12)**: [악보 제목으로] 단추 없앰(비우면 읽은 제목)

**152번(11-12)**: .song-rename grid minmax(0,1fr) — 휴대폰 악보 파일 창 넘침. 확인용 스크립트 /tmp/filesdlg.cjs 방식(iPhone 13 흉내, 화면 밖 요소 목록)

**151번(11-12)**: ghCheck·ghSave — 저장소 saved와 이 기기 설정 saved 비교(저장소가 나중일 때만 알림)

**150번(11-12)**: 프론티어 음원 대조로 LV·KG·JG 조정. 도구 test/frontier/(README), test/stems.mjs(줄마다 크기 맞추기 없이 WAV, 앱 window.__rawLevel·window.__st). 음원은 scoreplay_sample audio/.

**149번(11-12)**: fermataEnd(가운데+마디 끝 늘임표), 온음표만 있는 쪽의 normSize, 'tr'(217) 글자 트릴(trSyms)

**148번(11-11)**: playbackOrder — 점 있는 도돌이 시작을 만난 뒤에는 겹세로줄(sectionStart)을 돌아갈 자리로 안 씀(explicit). 연주 순서 비교 도구 /tmp/ord.mjs 방식(줄 0의 orderToText, PARSER=이전 해석기)

**147번(11-11)**: 심벌 롤 = 녹음 롤 × env(cymbalRoll envAt, 작아지면 큰 부분부터). 직접 mix 시험 스크립트는 /tmp/rt3.mjs 방식(samples.json 디코드)

**146번(11-11)**: 양금 LV 0.85, 타악 굴림도 줄 셈여림 env(addRoll env), 트레몰로·굴림 안 셈여림은 dB×1.8(dramatic)

**145번(11-11)**: 작아지는 꺾쇠 ×0.25(그림)·×0.45(글자)

**144번(11-11)**: 꽹과리막음 녹음 0번(딸깍만)을 빼고 1번만

**143번(11-11)**: 꽹과리 X 머리는 성부 상관없이 막음(kkMute 예외 없앰), 서랍 ✕ 44px

**141·142번(11-11)**: 트레몰로 되풀이(expandTremolo, nt.env 줄별 셈여림), 꺾쇠 겹침·크기, 2도 화음 기둥 묶음 0.6pt, 타악 소리 팀파니(samples.json '팀파니' → 높은 G·낮은 C). 시험 test/tremwav.mjs·pwtimp.cjs

**140번(11-11)**: 잔향 처음 값 보통(0.22)

**139번(11-11)**: 조표만 있는 칸은 마디 아님(keyOnly, 조표 없는 줄은 같은 단 다른 오선을 봄).

**138번(11-11)**: 메트로놈 클릭 4/5kHz '틱', 음악 크기 맞추기 뒤 따로 더함, 크기 선택(optMetroVol). 측정 test/metrolvl.mjs·metroband.py

**137번(11-11)**: 저장소 이름 scoreworks로 — 앱 안 주소(GH_REPO, APP_URL, 사용설명서 링크, 브라우저에서 실행), README·설명서·시험 도구(라우팅 주소)를 새 주소로

**136번(11-11)**: 이 기기에 설정이 없는 곡에 공유 설정이 있으면 #ghOffer 알림으로 물어 [확인]으로 적용(전에는 바로 적용). **303번(12-09)**: 이 기기 설정이 있어도 저장소 것이 더 최신이면 같은 #ghOffer로 물음(전에는 #msg로 알리기만), 단추 이름 [예]·[아니오]

**135번(11-11)**: 이름 ScoreWorks, 글꼴·아이콘·위 막대(가운데 이름, 3칸 grid: .tb-left/.tb-logo/.tb-right, 단추 .ll/.ls 긴·짧은 이름)·첫 화면 가운데 배치. 사용설명서 그림 전부 다시 찍음(tools/manual/mancap*.cjs — 글꼴은 /home/claude/work/fonts에 `npm i pretendard@1.3.9 @fontsource-variable/outfit`, PDF 만들 때 /home/claude/work/manual/fonts/에 PretendardVariable.woff2·outfit-latin-wght-normal.woff2 복사, mancap6은 `shot 79 가야금`, 새 mancap8 = 04b·15). 화면 그림 비교는 test/pwshot.cjs

**134번(11-11)**: 휴대폰이 메모리 때문에 페이지를 다시 열면 악보가 사라지던 것 → 올린 파일을 IndexedDB `hapju-session`에 기억(sessSave/sessBoot/sessClear, 같은 탭이면 저절로, 새 탭이면 #resumeBtn). 터치 기기 입력칸 16px(iOS 저절로 확대 막음), 악보 보기 캔버스 상한(svScale·SV_KEEP·freeCanvas). 시험 test/pwsession.cjs

**133번(11-11)**: 서랍 탭 줄과 ✕를 sticky 머리 `.side-head`로 묶음(굴리면 ✕가 사라지던 것). 시험 test/pwsheetx.cjs

**132번(11-11)**: ♩=♪ 기본 방향 = 오른쪽이 새 박(앱 eqRight: eqFlip 없음/true = 오른쪽). 해석기 defaultTempoRows는 예전(왼쪽) 방식 값 그대로 두고 앱에서 propagateEq로 다시 계산. 시험 test/pweq.cjs

**131번(11-11)**: Sibelius Opus 글꼴의 X 머리(192)를 X 머리 음표로 읽음(프론티어 꽹과리 12마디 제보). 회귀 경고 7,920 → 7,795, 새 경고 0

**130번(11-11) 끝남**: 연주 칸 제목 '재생 설정', 빠르기 탭 '빠르기'·'rit. · accel.' 제목 왼쪽 정렬(`.ttl-row.ttl-left`). main에 올림. wip-130 브랜치는 남아 있음(지워도 됨)

**129번(11-11) 단추·제목 정리**: 단추 색(--b-bg 등)·같은 너비(.btn-grid)·제목 가운데(.ttl-row)·곡 제목 바꾸기(state.titleRead/state.title, 설정 songTitle). 시험 test/pwtitle.cjs. 사용설명서 그림·글은 273·297번에서 다시 만듦


### 이전 기록(11-10~11-11)

- 총보↔파트보 대조 도구는 test/cmp/ (104번). MusicXML 대량 검사는 /tmp/xsel(75곡) + `node test/pwxml.cjs` 4개씩 나눠 돌림(합쳐 약 15분)
- 108번: MusicXML 저장 뒤 확인 창(xmlCheck/openXmlCheck)과 겹쳐 보기(svOverPanel, #svOver). 확인 창은 '치는 때'만 비교(음높이 비교는 옥타브·조옮김 설정 때문에 안 함). 겹쳐 보기 세로 자리는 MusicXML 음 이름 + 음자리표로 계산
- 109번: 확인 창·겹쳐 보기를 PDF 음표 머리(geo.heads, 해석기가 normal 마디에 넣음) 기준으로. xmlNoteXY가 음의 쪽 좌표 계산, 허용 가로 1.4칸·세로 0.3칸. 타악 줄(role perc)·옥타브·조옮김 줄은 가로만(pitchOk). 이벤트에 dia(적힌 온음 번호)를 실어 MusicXML 음 이름을 적힌 대로(C♭ 등).
- 110번: Sibelius의 작은 글자 셈여림(Opus Text) 읽기. 셈여림을 건드리면 `TOOL=test/regdyn.mjs bash test/cmp/regall.sh <이전 해석기 폴더>`
- **111·112번(11-10)**: 소나기 새 판(윈도 인쇄 Encore) 읽기, 아래 기둥 화음의 아랫음 성부 갈림 고침.
- **이어 할 일(11-10 사용자 요청 '아랫성부 표기 누락·쉬는 마디·악상기호')**: ① 아랫성부 — **112번에서 고침(아래 내용은 기록)** — 한 기둥(아래로 향한) 화음의 아랫머리를 따로 성부 R로 갈라 읽는 문제. 예: Frontier 총보 9203ad49 대금(줄 1)·해금(줄 16) 15·19·47·51마디, Piano 윗줄 19마디: 아랫음 A♭을 쉼표 자리(0.625)에 놓고 셋잇단도 못 붙임 → MusicXML 성부1(위 기둥)=아랫음, 성부2=윗음으로 뒤바뀜. 해석기 makeNote 기둥 고르기·성부 나누기 쪽을 볼 것, 고친 뒤 regrn 전체 회귀. 확인 창(저장 뒤 확인)의 'PDF 머리에 맞는 음 없음/음 높이 다름' 마디가 이런 곳의 목록이 됨 ③ 악상기호 — 셈여림은 110번에서 고침, 나머지(아티큘레이션·글자 지시)는 MusicXML에 들어감(Frontier: staccato 801·accent 768·slur 704·tenuto 97·words 64)
- **113번(11-10)**: '악보로 보기'를 저장해 두면 시작이 멈추던 것(`svOverData` 선언 전 접근) 고침. 시작할 때 실행되는 코드가 쓰는 전역 `let`/`const`는 반드시 그 앞에 선언할 것(선언 전 접근 = 앱 전체 멈춤). 화면을 고친 뒤에는 `node test/pwboot.cjs dist/index.html`(저장된 설정 여러 가지로 시작)을 꼭 돌릴 것. 114번: 바르도 대금 23마디 붙임줄 임시표·판놀음II 태평소 41마디(반쪽씩 그린 붙임줄 채움을 여러 마디 쉼표로 읽음) 고침.
- 117번에서 찾은 해석기 문제: 연변목가 총보(52271c34) 가야금 윗줄 79~82·86~89마디 — 141번에서 고침(사용설명서 9장 예시는 158번에서 장고 107마디로 바꿈)
- 사용설명서를 바꾸면: tools/manual/manual.html 고치고 `cp -r tools/manual/{manual.html,img} /home/claude/work/manual/` 뒤 `node tools/manual/mkpdf.cjs` → manual.pdf 복사. 장 번호를 바꾸면 차례·'n장' 참조도
- **121번(11-10)**: 오선 사이 덧줄 음표의 주인 오선(ownerFix, 덧줄로 판단), 같은 음 되풀이 16분음표의 기둥 고르기, 겹친 위·아래 꼬리. 경고 유형 집계는 `node test/wtally.mjs <악보…>`(샘플 전체 약 10분, 결과 JSON 줄).
- **122번(11-11)**: 공유 설정(저장소 `settings/*.json`, 앱이 GitHub API로 main에 바로 커밋함 → **푸시 전에 반드시 `git fetch origin main` 후 rebase**), 마디 골라 넣기(pickMode), 뒤 구간 함께 옮기기(tempoShift), tempoDet. 시험 `node test/pwshare.cjs`.
- **126번(11-11)**: 자유 박 마디(alignFreeBars — '마디선이 보이지 않아' 경고가 있는 단을 가로 자리로 맞춤), 표지 빈 오선(blankLeadPages). 고친 뒤 `node test/freechk.mjs <총보…>`로 out·nonmono·lenMismatch가 0인지 볼 것. 회귀 비교용 이전 해석기는 /home/claude/prev/

