# 연주모드 소리 따라가기 시험 (388번 시안)

`src/perform-follow.js`(크로마·어택 특징 + 온라인 DTW)를 앱 밖(Node)에서 재는 도구. 결과 파일은 `PFEVAL`(기본 `/tmp/pfeval`)에.

1. 기준 소리·연주 소리 만들기(앱이 악보로 만든 소리, `window.__pf.build`):
   `NOALL=1 node test/pffollow/render.cjs 9203ad49 $PFEVAL/ref '{}' '{"sReverb":"0","sStereo":false}'` (총보 프론티어, 켠 악기 모두)
   - 연주 흉내: `'{"speed":70}'`(느린 연습), `TEMPO='[{"start":30,"f":0.85},…]'`(중간 빠르기 바꿈), `SOLO=1`(대금 줄만), `INFO=1`(마디별 악기 → s100.info.json)
2. `node test/pffollow/eval.mjs <연주.wav> <연주.json> [잡음 dB] ["멈춤시각:초,…"]` — 마디 오차(반 마디·한 마디 안 %). `REF=<접두어>`로 기준 바꿈, `SEG="0-120,100-400"`(앞으로 되돌아가 다시 연주)
3. 실제 음원: `ffmpeg -i <샘플 저장소>/audio/frontier-voices-from-the-east.mp3 -ac 1 -ar 48000 -f f32le $PFEVAL/rec48.f32` → `node test/pffollow/eval.mjs $PFEVAL/rec48.f32 -` → `cp $PFEVAL/last.out.json $PFEVAL/rec.online.json` → `node --max-old-space-size=4000 test/pffollow/offline.mjs`(끝까지 듣고 맞춘 길과 견줌)
4. 앱 화면(가짜 마이크): `node test/pwperform.cjs 9203ad49 $PFEVAL/s100.wav pc all /tmp/pf_pc 40`
