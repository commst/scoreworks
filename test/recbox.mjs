// 459번: 연습 녹음 파일 다루기(src/rec-box.js) — 조각 MP4·WebM 읽기, 길이 적기, 자르기, 이어 붙이기, 뒤가 잘린 파일. ffmpeg로 만든 소리(앞 12초 440Hz + 8초 880Hz)를 다시 풀어 확인
// node test/recbox.mjs   (ffmpeg·ffprobe 필요)
import { execFileSync as X } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), D = fs.mkdtempSync(path.join(os.tmpdir(), 'recbox-')); fs.copyFileSync(path.join(here, '../src/rec-box.js'), D + '/rb.mjs');
const { rbParse, rbMake, rbTime } = await import(D + '/rb.mjs');
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }, ff = (...a) => X('ffmpeg', ['-v', 'error', '-y', ...a], { cwd: D });
ff('-f', 'lavfi', '-i', 'sine=f=440:d=12', '-f', 'lavfi', '-i', 'sine=f=880:d=8', '-filter_complex', '[0][1]concat=n=2:v=0:a=1,aresample=48000', '-ac', '1', 's.wav');
ff('-i', 's.wav', '-c:a', 'aac', '-b:a', '128k', '-movflags', 'frag_keyframe+empty_moov+default_base_moof', '-frag_duration', '1000000', 'a.mp4');
ff('-i', 'a.mp4', '-c', 'copy', '-movflags', 'frag_keyframe+empty_moov', '-frag_duration', '500000', 'b.mp4');   // 기준 자리를 파일 처음부터 적은 것
ff('-i', 's.wav', '-c:a', 'libopus', '-b:a', '128k', '-f', 'webm', '-live', '1', 'c.webm');   // 길이·찾아가기 표 없음(녹음기처럼)
ff('-i', 's.wav', '-ar', '44100', '-c:a', 'aac', '-movflags', 'frag_keyframe+empty_moov', 'd.mp4');
const rd = f => new Blob([fs.readFileSync(D + '/' + f)]);
const save = async (r, n) => { const f = n + '.' + r.ext; fs.writeFileSync(D + '/' + f, Buffer.from(await r.blob.arrayBuffer())); return f; };
const probe = f => +X('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { cwd: D }).toString();
// 다시 푼 소리에서 음 높이(0.1초마다 영점 지나는 수)
const pitch = f => { const b = X('ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-ar', '48000', '-f', 's16le', '-'], { cwd: D, maxBuffer: 1 << 28 }), x = new Int16Array(b.buffer, b.byteOffset, b.length >> 1), o = []; for (let i = 0; i + 4800 <= x.length; i += 4800) { let z = 0; for (let k = 1; k < 4800; k++) if (x[i + k - 1] < 0 && x[i + k] >= 0) z++; o.push(z * 10); } return { len: x.length / 48000, o }; };
const near = (a, b, e) => Math.abs(a - b) <= e;
for (const [f, nm, e] of [['a.mp4', '조각 MP4(AAC)', .03], ['b.mp4', '조각 MP4(옛 기준 자리)', .03], ['c.webm', 'WebM(Opus)', .07]]) {
  const s = await rbParse(rd(f)); ok(s && near(rbTime(s), 20, .1), `${nm}: 읽은 길이 ${s && rbTime(s).toFixed(2)}초(20초)`);
  const w = await rbMake([rd(f)]), wf = await save(w, 'w-' + f); ok(near(probe(wf), 20, .1) && near(pitch(wf).len, 20, .1), `${nm}: 통째로 새로 적으면 길이가 적힘(${probe(wf)}초, 푼 길이 ${pitch(wf).len.toFixed(2)})`);
  const c = await rbMake([rd(f)], 10, 15), cf = await save(c, 'c-' + f), p = pitch(cf); ok(near(c.dur, 5, e) && near(probe(cf), 5, e), `${nm}: 10~15초만 → ${probe(cf)}초`);
  const sw = p.o.findIndex(v => v > 660); ok(near(sw / 10, 2, .15) && p.o.slice(1, 18).every(v => near(v, 440, 20)) && p.o.slice(22, 48).every(v => near(v, 880, 20)), `${nm}: 음이 바뀌는 자리 ${sw / 10}초(2초) — 소리도 맞음`);
  const cc = await rbMake([c.blob], 1, 3), ccf = await save(cc, 'cc-' + f), q = pitch(ccf); ok(near(cc.dur, 2, e) && near(q.o.findIndex(v => v > 660) / 10, 1, .15), `${nm}: 자른 것을 또 자르기(${cc.dur.toFixed(2)}초, 바뀌는 자리 ${q.o.findIndex(v => v > 660) / 10}초)`);
  const B = rd(f), t = await rbMake([B.slice(0, Math.round(B.size * .6))]); ok(t && near(t.dur, 12, 1.2), `${nm}: 뒤가 잘린 파일도 온전한 데까지(${t && t.dur.toFixed(2)}초)`);
  const j = await rbMake([rd(f), rd(f)]), jf = await save(j, 'j-' + f); ok(j.used === 2 && near(probe(jf), 40, .2) && near(pitch(jf).len, 40, .2), `${nm}: 두 도막 이어 붙이기 ${probe(jf)}초`);
}
const m = await rbMake([rd('a.mp4'), rd('d.mp4'), rd('a.mp4')]); ok(m.used === 1 && near(m.dur, 20, .1), `소리 틀이 다른 도막(48k·44.1k)은 섞지 않음(used ${m.used})`);
ff('-i', 's.wav', '-c:a', 'aac', '-b:a', '64k', '-movflags', 'frag_keyframe+empty_moov+default_base_moof', 'e.mp4'); const m2 = await rbMake([rd('a.mp4'), rd('e.mp4')]), m2f = await save(m2, 'm2'); ok(m2.used === 2 && near(pitch(m2f).len, 40, .2), `비트 수만 다른 도막은 하나로(used ${m2.used}) — 463번`);
ok(await rbMake([new Blob(['hello world!!'])]) === null, '녹음이 아닌 것은 null');
fs.rmSync(D, { recursive: true }); console.log(bad ? `FAIL ${bad}` : '모두 통과'); process.exit(bad ? 1 : 0);
