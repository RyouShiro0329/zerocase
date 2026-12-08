// T-011：三樓 AD3 煙霧偵測器（v0.84.0，主人 2026-12-09 定案：不用一直響、不要讓雨聲暫停；Claude 專案 zerocase/PROPOSAL_HOTEL_COST.md 6.5）
// 1. 走進 AD3 偵測器響一段時間（firealarm，不循環，8 秒＝開頭約 1.3 秒靜音＋約 6.5 秒警報）就自己停；隊友也收到同樣長度；
// 2. 下雨時雨聲照下，不被蓋掉；
// 3. 拆掉偵測器（結果的 audioStop:'firealarm'）就停；隊友收到新狀態（setG → syncAmbience）時也停；別的卡不響。
// 反向檢查（拿掉 AD3 的 audio、拿掉 syncAmbience 開頭停警報那一行，這裡都要失敗）記在 PR 與 更新說明.txt。
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');
const ST='{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2}';
async function walk(to){const g=game();await g.run('__loadAllSounds()');
 g.run(`newRun([{kind:'custom',pid:'p1',name:'甲',st:${ST},load:{}}],{diff:'normal'},'solo');push=()=>{};draw=()=>{};woundDeteriorate=async()=>{};G.lv='A';G.node='AD4';G.audioVisit=1;G.weatherOverride={kind:'rain',until:1e9};AUDIO_MOVING=false;BUF.firealarm.duration=9.25;syncAmbience()`);
 await g.run(`enterNode('${to}')`);return g}
const alarm=g=>g.sources.filter(s=>s.buffer===g.run('BUF.firealarm'));

test('走進 AD3：偵測器響一段時間就停（不循環），隊友收到同樣長度；雨聲照下',async()=>{
 const g=await walk('AD3');assert.equal(g.run('G.node'),'AD3');
 const s=alarm(g);assert.equal(s.length,1,'響一次');assert.ok(!s[0].loop,'不循環');assert.equal(s[0].stopped,undefined);
 assert.ok(s[0].stopAt>0&&s[0].stopAt<=8.01,'排好 8 秒內自己停：'+s[0].stopAt);
 assert.ok(g.events.some(e=>e.t==='s'&&e.d[0]==='firealarm'&&e.d[2]===8000),'隊友收到同樣 8 秒');
 assert.equal(g.run('soundStatus().ambient'),'rain_indoor_loop','雨聲照下，不被警報蓋掉');
 const r=g.sources.filter(x=>x.buffer===g.run('BUF.rain_indoor_loop'));assert.equal(r.length,1);assert.equal(r[0].stopped,undefined,'雨聲沒有停過');
});

test('拆掉偵測器就停；隊友收到新狀態時也停；別的卡不響',async()=>{
 const g=await walk('AD3');
 g.run("resultAudio(N.AD3.c[0].tb.find(r=>r.g==='good'))");assert.equal(alarm(g)[0].stopped,true,'拆掉就停');
 assert.equal(g.run('soundStatus().ambient'),'rain_indoor_loop','雨聲照下');
 // 隊友：還在響的時候收到「已經拆掉」的狀態
 const h=await walk('AD3');h.run('G.audioAlarmOff=G.audioVisit;syncAmbience()');assert.equal(alarm(h)[0].stopped,true,'隊友那邊也停');
 // 別的卡不響
 const k=await walk('AD4');assert.equal(alarm(k).length,0,'別的卡不響');
 assert.equal(g.run("N.AD3.c[0].tb.every(r=>r.audioStop==='firealarm')"),true,'拆失敗（叫了很久才停）也寫了 audioStop');
});
