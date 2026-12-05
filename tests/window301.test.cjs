// 主人定案：查看窗外才發現消防梯；固定卡窗；破窗 STR12，傷害5／7，警戒固定+3。
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');
function setup(two=false){const g=game();g.run(`newRun(${JSON.stringify(Array.from({length:two?2:1},(_,i)=>({kind:'custom',pid:'p'+(i+1),name:'測試'+i,st:{STR:2,CON:2,AGI:1,PER:1,INT:1,CHA:1},load:{}})))},{diff:'normal'},'${two?'mp':'solo'}');G.node='A1';G.lv='A';G.phase='node';G.op={n:0,ev:0,k:0,done:1};card=async()=>{};chapterCard=async()=>{};hazard=async()=>false;globalThis.diceLog=[];dice=async spec=>diceLog.push(spec);startCd=()=>{};groundWait=async()=>false;FAST=1;`);return g}
const j=(g,e)=>JSON.parse(g.run('JSON.stringify('+e+')'));
async function select(g,id){return g.run(`(async()=>{const i=choices().findIndex(c=>c.id===${JSON.stringify(id)});if(i<0||!visible(choices()[i])||!choiceOk(choices()[i]))throw Error('選項不能用：'+${JSON.stringify(id)});await doChoice(i,G.players[0])})()`)}
test('只有實際查看窗外才知道消防梯；看圖不解鎖，舊卡窗旗標不提供免費出口',async()=>{
 for(const id of ['A1m.1','A1d.0']){const g=setup();g.run(`G.node='${id.split('.')[0]}'`);await select(g,id);assert.equal(g.run('!!G.flags.sawfireescape'),false);assert.equal(g.run('G.flags.map'),1);g.run("G.node='A6';G.flags.rd_rwin=0");assert.deepEqual(j(g,'choices().filter(c=>visible(c)&&c.vis===\'sawfireescape\').map(c=>c.id)'),[])}
 const g=setup();await select(g,'A1.0');assert.equal(g.run('G.node'),'A1w');assert.equal(g.run('G.flags.sawfireescape'),1);assert.match(g.run('N.A1.c[0].ok.t'),/消防梯.*試著.*卡住/s);assert.match(g.run('N.A1w.t'),/碎玻璃/);assert.equal(g.run("choiceOk(N.A1w.c.find(c=>c.id==='A1w.2'))"),false);
 for(const seed of [1,99,1234]){const h=setup();h.run(`G.sd=${seed};G.dk=null;dkPrep('A')`);assert.equal(h.run('G.flags.rd_rwin'),1)}
 g.run("G.node='A4';xpSt();G.xp.seg='w';G.xp.k=4");assert.deepEqual(j(g,"choices().filter(c=>c.xpx&&visible(c)).map(c=>c.id)"),['$win2','$win']);g.run("G.xp.seg='m'");assert.equal(g.run('choices().some(c=>c.xpx&&/退回 301/.test(c.l))'),false);
});
test('開場、折返、出口的破窗都真正擲力量骰：成功扣5、失敗扣7、警戒固定+3，無流血',async()=>{
 for(const [node,id] of [['A1w','A1w.3'],['A4','$win'],['A6','A6.3']])for(const [die,damage] of [[20,5],[1,7]]){
 const g=setup(true);g.run(`G.node='${node}';G.flags.sawfireescape=1;xpSt();G.xp.seg='w';G.xp.k=4;G.players[0].traits=['nightowl'];globalThis.oldHp=G.players[0].hp;globalThis.otherHp=G.players[1].hp;r2=()=>({a:${die},s:${die}});`);
 // 多人會先選擲骰者；這裡直接走正式 doCheck，確認只有擲骰者受傷。
 const i=g.run(`choices().findIndex(c=>c.id==='${id}')`);assert.equal(g.run(`choices()[${i}].d`),12);assert.equal(g.run(`choices()[${i}].red`),1);
 await g.run(`doCheck(${i},G.players[0])`);
 assert.equal(g.run('oldHp-G.players[0].hp'),damage,node);assert.equal(g.run('G.alarm'),3,node+' 不受夜貓子減音影響');assert.equal(g.run('G.players[0].bleed'),0);assert.equal(g.run('G.players[1].hp'),g.run('otherHp'));assert.equal(g.run('G.node'),'D1');assert.equal(g.run('diceLog.length'),1);assert.ok(g.events.some(e=>e.t==='s'&&e.d[0]==='glassbreak'));
 }
});
test('各入口工具擇一即可撬窗；無傷、不加警戒，原本一般聲響仍保留天賦減免',async()=>{
 for(const [node,id] of [['A1w','A1w.2'],['A4','$win2'],['A6','A6.4']])for(const tool of ['crowbar','fireaxe']){const g=setup();g.run(`G.node='${node}';G.flags.sawfireescape=1;xpSt();G.xp.seg='w';G.xp.k=4;G.players[0].gear.push(newGear('${tool}'));globalThis.oldHp=G.players[0].hp;`);await select(g,id);assert.equal(g.run('G.players[0].hp'),g.run('oldHp'));assert.equal(g.run('G.alarm'),0);assert.equal(g.run('G.node'),'D1');assert.equal(g.run('diceLog.length'),0)}
 const g=setup();g.run("G.players[0].traits=['nightowl'];addAlarm(3,G.players[0])");assert.equal(g.run('G.alarm'),2);
});
