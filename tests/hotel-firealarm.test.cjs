// T-011：三樓 AD3 煙霧偵測器（v0.84.0，主人 2026-12-09 定案 D5 選 A；Claude 專案 zerocase/PROPOSAL_HOTEL_COST.md 6.5）
// 1. 在 AD3 這張卡上一直響火警聲（環境音 firealarm，循環），雨聲暫停；
// 2. 拆掉偵測器（結果的 audioStop:'firealarm'）就停，同一次造訪不再響；離開 AD3 也停，雨聲接回來；
// 3. 只循環檔案中間的週期（頭尾各約 1.3 秒靜音不循環）；別的卡不會響。
// 反向檢查（把 ambientKind 的 AD3 那一行拿掉、或 audioStop 不再改 G.audioAlarmOff，這裡都要失敗）記在 PR 與 更新說明.txt。
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');
const ST='{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2}';
async function at(node,rain){const g=game();await g.run('__loadAllSounds()');
 g.run(`newRun([{kind:'custom',pid:'p1',name:'甲',st:${ST},load:{}}],{diff:'normal'},'solo');push=()=>{};draw=()=>{};woundDeteriorate=async()=>{};G.lv='A';G.node='${node}';G.audioVisit=1;${rain?"G.weatherOverride={kind:'rain',until:1e9};":''}AUDIO_MOVING=false;BUF.firealarm.duration=9.25;syncAmbience()`);
 return g}
const alarm=g=>g.sources.filter(s=>s.buffer===g.run('BUF.firealarm'));

test('AD3 一直響火警聲（循環、只循環中間的週期），下雨時雨聲先停',async()=>{
 const g=await at('AD3',true);
 assert.equal(g.run('soundStatus().ambient'),'firealarm');
 const s=alarm(g);assert.equal(s.length,1);assert.equal(s[0].loop,true,'要循環');assert.equal(s[0].stopped,undefined);
 assert.ok(s[0].loopStart>1.2&&s[0].loopEnd<7.8&&s[0].loopEnd>s[0].loopStart,'只循環中間有聲音的那一段');
 assert.equal(g.sources.filter(x=>x.loop&&!x.stopped).length,1,'只有一條環境音（雨聲暫停）');
 assert.deepEqual(JSON.parse(g.run('JSON.stringify(ambientAt("AD3"))')),['firealarm'],'預載範圍算得到');
});

test('拆掉偵測器（audioStop）就停，同一次造訪不再響；離開也停、雨聲接回來；別的卡不響',async()=>{
 const g=await at('AD3',true);
 g.run("resultAudio(N.AD3.c[0].tb.find(r=>r.g==='good'))");
 assert.equal(alarm(g)[0].stopped,true,'拆掉就停');assert.notEqual(g.run('soundStatus().ambient'),'firealarm');
 g.run('syncAmbience()');assert.equal(alarm(g).length,1,'同一次造訪不會重新響');
 const h=await at('AD3',true);h.run("G.node='AD4';G.audioVisit=2;syncAmbience()");
 assert.equal(alarm(h)[0].stopped,true,'離開 AD3 就停');assert.equal(h.run('soundStatus().ambient'),'rain_indoor_loop','雨聲接回來');
 const k=await at('AD4',false);assert.equal(alarm(k).length,0,'別的卡不響');assert.equal(k.run('soundStatus().ambient'),null);
 // 拆失敗（bad）也寫了 audioStop（文字是「叫了很久才停」）
 assert.equal(g.run("N.AD3.c[0].tb.every(r=>r.audioStop==='firealarm')"),true);
});
