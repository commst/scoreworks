// 253번(속도): 미리 만들기에 쓰는 나눠 하기(mixAsync·fitLevelAsync·encodeWavAsync)가 한 번에 하기(mix·fitLevel·encodeWav)와 같은 결과인지
// node test/asyncmix.mjs
const E = await import('../src/audio-engine.js');
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const S = E.makeSounds();
const hits = []; for (let i = 0; i < 900; i++) hits.push([i * 0.11, ['따', '궁', '꽹과리', '징', '북'][i % 5], 0.5 + (i % 7) / 14, i % 2 ? 'R' : 'L', i % 97 === 0 ? { roll: 0.6 } : undefined]);
const plan = { hits, total: 900 * 0.11 + 2, notes: [] };
const a = E.mix(plan, S, {}, null, false);
const b = await E.mixAsync(plan, S, {}, null, false, () => new Promise(r => setTimeout(r, 0)));
ok(a.length === b.length && a.every((v, i) => v === b[i]), `mixAsync = mix (${a.length} 표본)`);
const a2 = a.slice(), b2 = b.slice(), r2 = a.map(v => v * 0.7), r3 = r2.slice();
E.fitLevel(a2, r2); await E.fitLevelAsync(b2, r3, () => new Promise(r => setTimeout(r, 0)));
ok(a2.every((v, i) => v === b2[i]) && r2.every((v, i) => v === r3[i]), 'fitLevelAsync = fitLevel (두 채널)');
const w1 = E.encodeWav(a2, r2), w2 = await E.encodeWavAsync(b2, r3, () => new Promise(r => setTimeout(r, 0)));
ok(w1.length === w2.length && w1.every((v, i) => v === w2[i]), `encodeWavAsync = encodeWav (${w1.length} 바이트)`);
const m1 = E.encodeWav(a2), m2 = await E.encodeWavAsync(b2, null, () => new Promise(r => setTimeout(r, 0)));
ok(m1.every((v, i) => v === m2[i]), 'encodeWavAsync 한 채널');
console.log(bad ? `FAILED ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
