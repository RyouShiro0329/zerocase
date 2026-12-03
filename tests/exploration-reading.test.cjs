// 主人定案：場景標題、移動停頓、沿用地上物品的前進確認。保留既有基準與測試。
const test=require('node:test'),assert=require('node:assert/strict');
const {load}=require('./helpers/game-vm.cjs');
function setup(html){const g=load(html);g.run(`newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');G.node='J2';G.lv='J';G.ev=null;LOG=[];FAST=1;card=async()=>{};chapterCard=async()=>{};hazard=async()=>false;startCd=()=>{};reportEffects=()=>{};reportGround=()=>{};tickAll=async()=>true;alarmCheck=async()=>false;woundDeteriorate=async()=>{}`);return g}
const logs=g=>JSON.parse(g.run('JSON.stringify(LOG)'));

test('探索結果先等閱讀：空地沿用前進確認，結果只結算一次，原地行動與立即戰鬥不另停',async()=>{
 const g=setup();
 await g.run(`doChoice(choices().findIndex(c=>c.id==='J2.2'),P('p1'))`);
 assert.equal(g.run('G.node'),'J2');assert.equal(g.run('G.phase'),'gw');
 assert.equal(g.run('G.ground.length'),0);assert.equal(g.run('G.gw.go'),'J2s');
 assert.equal(logs(g).filter(x=>x[0].includes('藥局裡的燈閃了一下')).length,1);
 const clock=g.run('G.clock');await g.run(`groundGo(P('p1'))`);
 assert.equal(g.run('G.node'),'J2s');assert.equal(g.run('G.phase'),'node');assert.equal(g.run('G.clock'),clock);
 assert.equal(logs(g).filter(x=>x[0].includes('藥局裡的燈閃了一下')).length,1);
 assert.equal(await g.run(`groundWait(G.node,true)`),false,'留在原地不新增閱讀停點');
 g.run(`startFight=async()=>{G.fight={};G.phase='fight'}`);
 await g.run(`applyRes({go:'J4'},{t:'感染者衝了過來。',fight:{n:1}},P('p1'),false)`);
 assert.equal(g.run('G.phase'),'fight','立即危險不插入閱讀確認');
 // 舊版抵達休息點會因疲勞睡著；閱讀確認不能略過這個檢查或重扣行動時間。
 const path=require('node:path'),old=setup(path.join(__dirname,'baselines/replay/archive/v0.76.1/index.html')),now=setup();
 for(const x of [old,now]){x.run(`G.node='Z0';G.lv='Z';P('p1').fat=8;RNG=()=>0`);await x.run(`doChoice(choices().findIndex(c=>(c.go||(c.ok&&c.ok.go))==='T0'),P('p1'))`)}
 assert.equal(now.run('G.phase'),'gw');assert.equal(now.run('G.gw.doze'),1);
 await now.run(`groundGo(P('p1'))`);
 for(const field of ['G.clock',"P('p1').fat",'G.node'])assert.equal(now.run(field),old.run(field),field+' 必須與舊版完全相同');
 assert.equal(now.run("P('p1').fat"),4,'原本的四小時小睡仍有執行');
});

test('閱讀與撿物品只用同一個等待，多人都準備好才走，撿完最後一件仍能前進',async()=>{
 const g=setup();g.run(`G.players.push({...JSON.parse(JSON.stringify(P('p1'))),pid:'p2',name:'乙'});ROLE='host';push=()=>{};G.ground.push({k:'bandage',q:1})`);
 assert.equal(await g.run(`groundWait('J2s',true)`),true);
 assert.equal(logs(g).filter(x=>x[0].includes('地上還有東西。')).length,1);
 await g.run(`pickGround(P('p1'),0)`);assert.equal(g.run('G.ground.length'),0);
 await g.run(`groundGo(P('p1'))`);assert.equal(g.run('G.node'),'J2');
 await g.run(`groundGo(P('p1'))`);assert.equal(g.run('G.node'),'J2','重複確認不算另一位玩家');
 await g.run(`groundGo(P('p2'))`);assert.equal(g.run('G.node'),'J2s');assert.equal(g.run('G.phase'),'node');
 assert.equal(logs(g).filter(x=>x[0].includes('準備好了，再按')).length,0,'不新增第二個等待');
 assert.equal(g.run(`P('p1').items.bandage`)>0,true);
});

test('一般場景、重訪與隨機事件都有既有名稱；腳步後先等移動再輸出標題',async()=>{
 const g=setup();g.run(`globalThis.TRACE=[];const oldOut=out;out=(...a)=>{TRACE.push(a[0]);oldOut(...a)};snd=k=>TRACE.push('聲音:'+k);movementBeat=async()=>{TRACE.push('移動開始');await Promise.resolve();TRACE.push('移動結束')}`);
 await g.run(`enterNode('J2s')`);
 assert.ok(logs(g).some(x=>x[0]==='【街角的報攤】'&&x[1]==='hd'));
 const trace=JSON.parse(g.run('JSON.stringify(TRACE)'));
 assert.ok(trace.indexOf('聲音:step')<trace.indexOf('移動開始'));
 assert.ok(trace.indexOf('移動結束')<trace.indexOf('【街角的報攤】'));
 await g.run(`enterNode('J2s')`);assert.equal(logs(g).filter(x=>x[0]==='【街角的報攤】').length,2);
 await g.run(`enterNode('J3')`);
 assert.ok(g.run('G.ev')!=null,'實際抽到街道事件');
 assert.ok(logs(g).some(x=>x[0]===g.run(`'【'+LV.J.n+'】'`)),'無節點名稱的事件沿用所在地點名稱');
 assert.ok(!logs(g).some(x=>/undefined|NaN/.test(x[0])));
});
