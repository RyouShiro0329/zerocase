// v0.87.5 開戰前先讀完文字（主人 2026-12-11 定案，docs/DESIGN.md「開戰前先讀完文字」）：
// 選項結果帶戰鬥、警戒升高引來敵人（6、10 兩波）時，文字照常打完，出現「繼續」，按了才開戰；連線時全員都按了才開戰。
const test=require('node:test'),assert=require('node:assert/strict');
const {load}=require('./helpers/game-vm.cjs');
const ST='{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2}';
function setup(two){const g=load();
 g.run(`newRun([{kind:'custom',pid:'p1',name:'甲',st:${ST},load:{}}${two?`,{kind:'custom',pid:'p2',name:'乙',st:${ST},load:{}}`:''}],{diff:'normal'},'${two?'host':'solo'}');G.node='A3';G.lv='A';G.ev=null;delete G.xp;LOG=[];FAST=1;card=async()=>{};chapterCard=async()=>{};hazard=async()=>false;startCd=()=>{};reportGround=()=>{};tickAll=async()=>true;woundDeteriorate=async()=>{};
  globalThis.FLOG9=[];globalThis.RE=0;reportEffects=()=>{RE++};startFight=async s=>{FLOG9.push({spec:s,after:G.after,winR:G.winR,ft:G.alarmFt,votes:JSON.stringify(G.votes)});G.fight={foes:[]};G.phase='fight'}`);
 if(two)g.run(`ROLE='host';push=()=>{}`);
 return g}
const log=g=>g.run("LOG.map(x=>x[0]).join('\\n')");
const pick=(g,id,pid='p1')=>g.run(`run(()=>doChoice(choices().findIndex(c=>c.id===${JSON.stringify(id)}),P('${pid}')))`);
const settle=async g=>{for(let i=0;i<20;i++)await g.run('Promise.resolve()');await g.run('flush()')};

test('選項結果帶戰鬥：文字先打完，停在「繼續」；按下去才開戰，去向與戰鬥內容不變',async()=>{
 const g=setup();g.run("G.votes={p1:1}");
 await pick(g,'A3.1');await settle(g);
 assert.equal(g.run('G.phase'),'gw');assert.equal(g.run('!!G.fight'),false,'還沒開戰');assert.equal(g.run('FLOG9.length'),0);
 assert.match(log(g),/朝你撲了過來。/,'結果文字已經打出來');
 assert.deepEqual(JSON.parse(g.run('JSON.stringify(G.gw.fight.spec.names)')),['穿制服的感染者']);
 assert.equal(g.run('G.gw.reading'),1);assert.equal(g.run('G.gw.go'),undefined,'不是「準備往前走」');
 assert.ok(!/繼續往前/.test(log(g)),'不加提示句');
 assert.equal(g.run('RE'),0,'狀態變化的回報延到開戰之後，順序和以前一樣');
 const clock=g.run('G.clock');
 await g.run(`run(()=>groundGo(P('p1')))`);await settle(g);
 assert.equal(g.run('G.phase'),'fight');assert.equal(g.run('FLOG9.length'),1,'只開戰一次');assert.equal(g.run('G.gw'),null);
 assert.equal(g.run('G.clock'),clock,'等待不花時間');assert.equal(g.run('RE'),1);
 const f=JSON.parse(g.run('JSON.stringify(FLOG9[0])'));assert.deepEqual(f.spec.names,['穿制服的感染者']);assert.equal(f.spec.mode,'normal');assert.equal(f.winR,null);assert.ok(f.after,'打完的去向在開戰時已經定好');
});

test('警戒 6 小波、10 最後一波：那段文字打完先等「繼續」，按了才開戰',async()=>{
 const g=setup();
 g.run("G.alarm=6");assert.equal(await g.run("alarmCheck('A4')"),true);
 assert.equal(g.run('G.phase'),'gw');assert.equal(g.run('FLOG9.length'),0);assert.equal(g.run('ALV().w6'),1);
 assert.ok(g.run("LOG.some(x=>x[0]===(ZSMALL[zFac()]||ZSMALL.inf))"),'小波的文字已經打出來');
 assert.equal(g.run('G.alarmFt||0'),0,'還沒開戰');
 await g.run(`groundGo(P('p1'))`);
 let f=JSON.parse(g.run('JSON.stringify(FLOG9[0])'));assert.equal(f.ft,1);assert.equal(f.after,'A4');assert.ok(f.spec.types.length>=1);
 g.run("G.fight=null;G.phase='node';G.alarmFt=0;G.alarm=10");assert.equal(await g.run("alarmCheck(null,true)"),true);
 assert.equal(g.run('G.phase'),'gw');assert.equal(g.run('FLOG9.length'),1);
 assert.ok(g.run("LOG.some(x=>x[0]===(ZBIG[zFac()]||ZBIG.inf))"));
 await g.run(`groundGo(P('p1'))`);
 f=JSON.parse(g.run('JSON.stringify(FLOG9[1])'));assert.equal(f.ft,2);assert.equal(f.after,null);assert.equal(g.run('G.phase'),'fight');
});

test('連線：全員都按了「繼續」才開戰；投票暫存在開戰時還原',async()=>{
 const g=setup(true);g.run("G.votes={p1:1,p2:1};G.rv={x:1}");
 await g.run(`applyRes(choices().find(c=>c.id==='A3.1'),choices().find(c=>c.id==='A3.1').ok,P('p1'),false)`);
 assert.equal(g.run('G.phase'),'gw');assert.equal(g.run('JSON.stringify(G.votes)'),'{}');
 await g.run(`groundGo(P('p1'))`);
 assert.equal(g.run('G.phase'),'gw','只有一個人按：還不開戰');assert.equal(g.run('FLOG9.length'),0);assert.equal(g.run('G.gw.ready.p1'),1);
 await g.run(`groundGo(P('p1'))`);assert.equal(g.run('FLOG9.length'),0,'同一個人再按也沒用');
 await g.run(`groundGo(P('p2'))`);
 assert.equal(g.run('G.phase'),'fight');assert.equal(g.run('FLOG9.length'),1);
 assert.equal(g.run('FLOG9[0].votes'),'{"p1":1,"p2":1}');assert.equal(g.run('JSON.stringify(G.rv)'),'{"x":1}');
});

test('等「繼續」的時候存檔再讀回來，按下去照樣開同一場戰鬥',async()=>{
 const g=setup();
 await g.run(`applyRes(choices().find(c=>c.id==='A3.1'),choices().find(c=>c.id==='A3.1').ok,P('p1'),false)`);
 const want=g.run('JSON.stringify(G.gw.fight)');
 g.run('G=migrateG(JSON.parse(JSON.stringify(G)))');
 assert.equal(g.run('G.phase'),'gw');assert.equal(g.run('JSON.stringify(G.gw.fight)'),want);
 await g.run(`groundGo(P('p1'))`);
 assert.equal(g.run('FLOG9.length'),1);assert.equal(g.run('JSON.stringify({spec:FLOG9[0].spec,after:FLOG9[0].after,winR:FLOG9[0].winR})'),want);
});

test('沒有人能按（全員倒地）就不等，直接開戰；原本的「準備往前走」不受影響',async()=>{
 const g=setup();g.run("P('p1').down=1");
 await g.run(`fightStart({n:1,names:['穿制服的感染者']},{after:'A4',winR:null})`);
 assert.equal(g.run('FLOG9.length'),1);assert.equal(g.run('G.phase'),'fight');
 const h=setup();h.run("G.node='J2';G.lv='J'");
 assert.equal(await h.run(`groundWait('J2s',true)`),true);assert.equal(h.run('G.gw.go'),'J2s');assert.equal(h.run('G.gw.fight'),undefined);
 await h.run(`groundGo(P('p1'))`);assert.equal(h.run('FLOG9.length'),0);assert.equal(h.run('G.node'),'J2s');
});
