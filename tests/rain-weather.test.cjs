// 雨聲不中斷與天氣延續（主人 2026-12-07 定案，Claude 專案 zerocase/PROPOSAL_RAIN_WEATHER.md，docs/DESIGN.md「天氣與雨聲」）
// 1. 雨聲的 key 不含節點：同一局、室內外沒變、還在下雨時換節點不重播；室內外切換才換音軌；移動中雨聲不停。
// 2. 發電機、抽水機、水管綁定節點，離開就停；遠雷照原本規則觸發，換環境音時正在響的遠雷播完（關聲音、切走分頁才停）。
// 3. 天氣有延續性：乾段、雨段各 6～12 小時輪流，雨段中間可轉雷雨，雨停先轉陰；只看種子與遊戲時間。
// 4. 事件雨下 6 小時，不把自然雷雨蓋成普通雨，停了先多雲 2 小時再放晴。
// 反向檢查（改回舊寫法這些測試要失敗）記在 PR 與 更新說明.txt。
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');
const ST='{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2}';
async function street(){const g=game();await g.run('__loadAllSounds()');
 g.run(`newRun([{kind:'custom',pid:'p1',name:'甲',st:${ST},load:{}}],{diff:'normal'},'solo');push=()=>{};draw=()=>{};woundDeteriorate=async()=>{};G.lv='J';G.node='J1';G.audioVisit=1;G.weatherOverride={kind:'rain',until:1e9};AUDIO_MOVING=false;syncAmbience()`);return g}
const of=(g,id)=>g.sources.filter(s=>s.buffer===g.run('BUF.'+id));

test('同一個室外地點連續換 4 個節點，雨聲來源只建立一次、沒有停過；走進室內才換一次音軌',async()=>{
 const g=await street();assert.equal(of(g,'rain_outdoor_loop').length,1);
 for(const n of ['J2','J4','J4b','J5']){await g.run(`enterNode('${n}')`);assert.equal(g.run('G.node'),n);
  assert.equal(of(g,'rain_outdoor_loop').length,1,n+' 不能重建雨聲');assert.equal(of(g,'rain_outdoor_loop')[0].stopped,undefined,n+' 雨聲不能停');
  assert.ok(g.run('ACTIVE_SFX').has(of(g,'rain_outdoor_loop')[0]),n+' 雨聲還在播放清單（素材記憶體預算不會淘汰播放中的音效）')}
 await g.run(`enterNode('M1')`);assert.equal(g.run('G.lv'),'M');
 assert.equal(of(g,'rain_outdoor_loop')[0].stopped,true,'室外雨聲停掉');assert.equal(of(g,'rain_indoor_loop').length,1,'室內雨聲建立一次');
 assert.equal(g.sources.filter(s=>s.loop&&!s.stopped).length,1,'只有一條環境音');
 g.run("G.node='G1';G.lv='G';syncAmbience()");assert.equal(g.run('soundStatus().ambient'),null,'地下沒有雨聲');
});

test('移動中雨聲不停；發電機移動時就停；移動結束才依新位置判斷',async()=>{
 const g=await street();g.run('AUDIO_MOVING=true;syncAmbience();draw();syncAmbience()');
 assert.equal(g.run('soundStatus().ambient'),'rain_outdoor_loop');assert.equal(of(g,'rain_outdoor_loop').length,1);assert.equal(of(g,'rain_outdoor_loop')[0].stopped,undefined);
 g.run("G.lv='O';syncAmbience()");assert.equal(of(g,'rain_indoor_loop').length,0,'移動中不換音軌');
 g.run("G.node='O1';AUDIO_MOVING=false;syncAmbience()");assert.equal(of(g,'rain_indoor_loop').length,1);assert.equal(of(g,'rain_outdoor_loop')[0].stopped,true);
 const h=game();await h.run('__loadAllSounds()');h.run("G.node='PP3';G.lv='PP';G.flags.ppgen=1;G.audioGenAt=Date.now()-10000;G.weatherOverride={kind:'rain',until:1e9};syncAmbience()");
 assert.equal(h.run('soundStatus().ambient'),'genloop');h.run('AUDIO_MOVING=true;syncAmbience()');
 assert.equal(h.run('soundStatus().ambient'),null,'離開發電機節點就停');assert.equal(of(h,'genloop')[0].stopped,true);assert.equal(of(h,'rain_indoor_loop').length,0,'移動中不補開雨聲');
 h.run("G.node='PP4';G.audioVisit=2;AUDIO_MOVING=false;syncAmbience()");assert.equal(h.run('soundStatus().ambient'),'rain_indoor_loop');
 h.run("G.node='PP3';G.audioVisit=3;syncAmbience()");assert.equal(h.run('soundStatus().ambient'),'genloop','回到發電機節點，發電機蓋過雨聲');
});

test('遠雷：換環境音時正在響的遠雷播完；關聲音、切走分頁才一起停；一段雷雨只響一次',async()=>{
 const g=await street();g.run("G.weatherOverride={kind:'thunder',until:1e9};syncAmbience()");
 const th=()=>g.sources.filter(s=>[g.run('BUF.thunder_distant_01'),g.run('BUF.thunder_distant_02')].includes(s.buffer));
 assert.equal(th().length,1);await g.run(`enterNode('J2')`);await g.run(`enterNode('M1')`);
 assert.equal(of(g,'rain_outdoor_loop')[0].stopped,true,'室內外切換有換音軌');assert.notEqual(th()[0].stopped,true,'遠雷沒有被切掉');assert.equal(th().length,1,'同一段雷雨不重播');
 g.run('document.hidden=true');g.listeners.visibilitychange();assert.equal(th()[0].stopped,true,'切走分頁一起停');
});

// 自然天氣：200 個種子 × 12 天，每小時取一次
function sim(g,seeds=200){return JSON.parse(g.run(`(()=>{const out=[];for(let k=0;k<${seeds};k++){G.rid='wx-sim-'+k;G.weatherOverride=null;G.ev=null;const seq=[];for(let c=0;c<12*1440;c+=60){G.clock=c;const w=weatherState();seq.push(w.kind==='thunder'?'t':w.kind==='rain'?'r':w.kind==='clear'?'s':'c')}out.push(seq.join(''))}return JSON.stringify(out)})()`))}
test('天氣有延續性：下雨約一半時間、每場雨 6～12 小時、雷雨在雨中間、雨停先轉陰、晴天也會持續一陣子',()=>{
 const g=game();const runs=sim(g);let tot=0,wet=0,thunder=0;
 for(const s of runs){
  assert.ok(s.startsWith('ccc'),'開局前 3 小時固定多雲');
  const w=[...s].filter(c=>c==='r'||c==='t').length;tot+=s.length;wet+=w;thunder+=[...s].filter(c=>c==='t').length;
  assert.ok(w/s.length>=.35&&w/s.length<=.65,'單局下雨比例 '+(w/s.length).toFixed(2));
  for(const m of s.matchAll(/[rt]+/g)){const end=m.index+m[0].length;if(end===s.length)continue;/* 第 12 天結束時還沒下完的不算 */
   assert.ok(m[0].length>=6&&m[0].length<=12,'一場雨 '+m[0].length+' 小時');
   assert.match(m[0],/^r+(?:t+r+)?$/,'雷雨只在雨段中間、頭尾至少 1 小時普通雨：'+m[0]);
   assert.equal(s[end],'c','雨停先轉陰')}
  for(const m of s.matchAll(/[sc]+/g)){if(m.index===0||m.index+m[0].length===s.length)continue;
   assert.ok(m[0].length>=6&&m[0].length<=12,'乾段 '+m[0].length+' 小時');assert.match(m[0],/^c+s+c+$/,'乾段：轉陰→晴→轉多雲：'+m[0])}
  for(const m of s.matchAll(/t+/g))if(m.index+m[0].length<s.length)assert.ok(m[0].length>=2&&m[0].length<=4,'雷雨 2～4 小時')}
 assert.ok(wet/tot>=.45&&wet/tot<=.55,'整體下雨比例 '+(wet/tot).toFixed(3));
 assert.ok(thunder/wet>=.12&&thunder/wet<=.3,'雷雨約佔下雨時間兩成：'+(thunder/wet).toFixed(3));
 assert.deepEqual(sim(game(),20),runs.slice(0,20),'同一個種子結果固定');
});
test('天氣只看種子與遊戲時間：存檔讀回、隊友那邊、現實時間都不影響',()=>{
 const g=game();g.run("G.rid='wx-mp';G.t0=1200");for(let c=0;c<12*1440;c+=97){g.run(`G.clock=${c}`);const a=g.run('JSON.stringify(weatherState())');
  g.run('G=JSON.parse(JSON.stringify(G));ROLE="client"');assert.equal(g.run('JSON.stringify(weatherState())'),a);g.run('ROLE="solo"')}
 const s=g.run("(()=>{G.rid='wx-mp';G.clock=5000;const a=JSON.stringify(weatherState());const D=Date.now;Date.now=()=>D()+864e5;const b=JSON.stringify(weatherState());Date.now=D;return a===b})()");assert.equal(s,true);
});

// 找這一局某種自然天氣的時間點
const findAt=(g,rid,f)=>g.run(`(()=>{G.rid='${rid}';G.t0=0;G.weatherOverride=null;G.ev=null;for(let c=180;c<17280;c+=60){G.clock=c;if((${f})(c))return c}return -1})()`);
test('事件雨下 6 小時；停了自然天氣是晴就先多雲 2 小時；不會把自然雷雨蓋成普通雨',()=>{
 const g=game();
 // 從晴天開始、之後 8 小時都不是自然雨的時間點
 const c=findAt(g,'wx-ev',"c=>{const ok=k=>{G.clock=k;return !weatherState().rain};for(let k=c;k<c+480;k+=60)if(!ok(k))return false;G.clock=c+360;const a=weatherState().kind==='clear';G.clock=c;return a}");
 assert.ok(c>0,'找得到測試用的晴天');g.run(`G.clock=${c};beginRainAudio()`);
 assert.equal(g.run('G.weatherOverride.until'),c+360);
 for(const k of [c,c+180,c+359]){g.run(`G.clock=${k}`);assert.equal(g.run('weatherState().kind'),'rain',k-c+' 分鐘還在下')}
 g.run(`G.clock=${c+360}`);assert.equal(g.run('weatherState().rain'),false);assert.equal(g.run('weatherState().kind'),'cloudy','雨停先轉陰');
 g.run(`G.clock=${c+479}`);assert.notEqual(g.run('weatherState().kind'),'rain');
 const t=findAt(g,'wx-ev2',"c=>{G.clock=c;return weatherState().kind==='thunder'}");assert.ok(t>0);
 g.run(`G.clock=${t};beginRainAudio()`);assert.equal(g.run('weatherState().kind'),'thunder','自然雷雨照樣是雷雨');
 g.run(`G.weatherOverride=null;G.ev='rain'`);assert.equal(g.run('weatherState().kind'),'thunder');
 const d=findAt(g,'wx-ev3',"c=>{G.clock=c;return weatherState().kind==='clear'}");g.run(`G.clock=${d};G.ev='rain'`);assert.equal(g.run('weatherState().kind'),'rain','雨的事件場景裡一定在下雨');
});
