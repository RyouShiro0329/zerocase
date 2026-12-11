// D-008（主人 2026-12-11 選 A）：地下盡頭的貨梯要有電才會動；沒電時選項照樣在、按了才知道，之後只剩車道連通門
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');
const ST={STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2};
function setup(node,flags){const g=game();
 g.run(`newRun([{kind:'custom',pid:'p1',name:'甲',st:ST=${JSON.stringify(ST)},load:{}}],{diff:'normal'},'solo');LOG=[];globalThis.OL=[];const _o=out;out=(t,k,x)=>{OL.push(String(t));return _o(t,k,x)};card=async()=>{};chapterCard=async()=>{};hazard=async()=>false;startCd=()=>{};deathCheck=async()=>false;dice=async()=>{};groundWait=async()=>false;alarmCheck=async()=>false;FAST=1;G.lv='G';G.sd=5;delete G.xp;xpSt();G.xp.k=G.xp.q.indexOf('G4')+1;G.xp.seg='g';Object.assign(G.flags,${JSON.stringify(flags||{})});G.node='${node}';G.ev=null;G.phase='node';if(N['${node}'].onEnter)N['${node}'].onEnter()`);return g}
const vis=g=>JSON.parse(g.run("JSON.stringify(choices().filter(visible).map(c=>[c.id,c.l,c.s||'',!!choiceOk(c)]))"));
const press=(g,id)=>g.run(`doChoice(choices().findIndex(c=>c.id==='${id}'),G.players[0])`);

test('沒發電：貨梯選項照樣在、按得下去，畫面上的選項和有電時一模一樣（只差鐵門的鎖）',()=>{
 const a=vis(setup('G4')),b=vis(setup('G4',{power:1}));
 assert.deepEqual(a.map(x=>x.slice(0,3)),[['G4.0','搭貨梯上去',''],['G4.1','看看那扇鐵門','讀卡機要有電'],['G4.2','從車道連通門到停車場',''],['G4.3','摸門框上的標記','']]);
 assert.deepEqual(a.map(x=>x.slice(0,3)),b.map(x=>x.slice(0,3)));assert.equal(a[0][3],true,'沒電也按得下去');
});
test('沒發電按貨梯：寫出原因、花時間，換到鐵門前（一張卡選過就關閉），貨梯選項消失，連通門照樣通停車場（不會卡死）',async()=>{
 const g=setup('G4');g.run('globalThis.C0=G.clock;OL.length=0');await press(g,'G4.0');
 assert.equal(g.run('G.node'),'G4z');assert.equal(g.run('G.flags.liftdead'),1);assert.ok(g.run('G.clock-C0')>0,'按了要花時間');
 const t=g.run("OL.join('\\n')");assert.match(t,/沒有電/);assert.match(t,/燈沒有亮/);assert.doesNotMatch(t,/往上升/);
 assert.match(g.run('N.G4z.t'),/貨梯哪裡都去不了/);assert.doesNotMatch(g.run('N.G4z.t'),/往上通到一樓|把手在褲子上擦/);
 assert.deepEqual(vis(g),[['G4.2','從車道連通門到停車場','',true]],'只剩連通門、選得了');
 await press(g,'G4.2');assert.equal(g.run('G.node'),'P1','從連通門到停車場');
});
test('有電才真的上去：地下室發電機或市電都算',async()=>{
 for(const f of [{power:1},{citypower:1}]){const g=setup('G4',f);assert.equal(g.run("choices().find(c=>c.id==='G4.0').ok.go"),'I1',JSON.stringify(f));
  g.run('OL.length=0');await press(g,'G4.0');assert.equal(g.run('G.node'),'I1');assert.match(g.run("OL.join('\\n')"),/往上升/);assert.equal(g.run('G.flags.liftdead'),undefined)}
});
test('鐵門前（摸過標記之後）沒電按貨梯：不留在同一張卡，寫出原因後直接從連通門走到停車場',async()=>{
 const g=setup('G4z');assert.match(g.run('N.G4z.t'),/往上通到一樓大廳的後面/);assert.deepEqual(vis(g).map(x=>x[0]),['G4.0','G4.2']);
 g.run('OL.length=0');await press(g,'G4.0');assert.equal(g.run('G.node'),'P1');assert.equal(g.run('G.flags.liftdead'),1);
 const t=g.run("OL.join('\\n')");assert.match(t,/沒有電/);assert.match(t,/車道連通門/);
});
test('遊戲進行中沒有改到共用劇情資料：按過以後換一局，貨梯選項和結果都回到原樣',async()=>{
 const g=setup('G4');await press(g,'G4.0');g.run("G.flags={power:1};G.node='G4'");
 assert.equal(g.run("choices().find(c=>c.id==='G4.0').ok.go"),'I1');assert.ok(vis(g).some(x=>x[0]==='G4.0'));
});
