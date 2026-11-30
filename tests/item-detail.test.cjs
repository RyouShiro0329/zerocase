// v0.75.0 詳情視窗：列表只放短說明，完整說明在詳情；戰鬥中也能看；不消耗行動。
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {game}=require('./helpers/audio-game.cjs');
const src=f=>fs.readFileSync(path.join(__dirname,'..','src',f),'utf8');

function setup(kind='maggie'){const g=game();
  g.run(`newRun([{kind:'${kind}',pid:'p1',name:'甲',load:{}}],{diff:'normal',cd:'off'},'solo');globalThis.p=G.players[0];push=()=>{}`);return g}

test('長說明都有短說明（s 欄位），且短說明比完整說明短、不超過 32 字',()=>{
  const g=setup();
  const bad=JSON.parse(g.run(`JSON.stringify([...Object.entries(SKILL),...Object.entries(CSKILL),...Object.entries(ITEMS)].filter(([k,v])=>v.d&&v.d.length>40&&(!v.s||v.s.length>=v.d.length||v.s.length>32)).map(x=>x[0]))`));
  assert.deepEqual(bad,[],'超過 40 字的說明必須有 ≤32 字的短說明');
  assert.ok(g.run('PRESETS.maggie.acts.length')<=32);assert.ok(g.run('PRESETS.maggie.actd.length')>40);
});
test('麥琪破綻判讀完整說明沒有過時的「掉兩層」',()=>{
  const g=setup();assert.ok(!g.run('PRESETS.maggie.actd').includes('掉兩層'));assert.match(g.run('PRESETS.maggie.actd'),/−1 層/);
});
test('詳情：武器顯示完整說明、數值與每個武器技能的完整文字',()=>{
  const g=setup();const u=g.run("p.gear.find(x=>x.id==='knuckles').u");
  const h=g.run(`dtBody(p,'w|${u}')`);
  assert.match(h,/冠軍指虎/);assert.match(h,/趁勝追擊/);assert.match(h,/破勢重擊/);
  assert.ok(h.includes(g.run('SKILL.m_flurry.d')),'要有趁勝追擊完整說明');assert.ok(h.includes(g.run('SKILL.m_break.d')));
  assert.match(h,/耐久 50／50/);
});
test('詳情：道具與穿著的防具（含耐久）',()=>{
  const g=setup();
  const i=g.run("dtBody(p,'i|lawid')");assert.ok(i.includes(g.run('ITEMS.lawid.d')));
  const e=g.run("dtBody(p,'e|body')");assert.match(e,/麥琪的外套/);assert.match(e,/減傷 1/);
  assert.equal(g.run("dtBody(p,'i|不存在')"),'');
});
test('詳情：手上武器＋角色技能完整說明（戰鬥中用）',()=>{
  const g=setup();const h=g.run("dtBody(p,'hw')");
  assert.ok(h.includes(g.run('PRESETS.maggie.actd')));assert.match(h,/被動・困獸之鬥/);assert.match(h,/趁勝追擊/);
  const n=setup('nurse');assert.match(n.run("dtBody(p,'hw')"),/角色技能/);
});
test('列表用短說明：背包道具與戰鬥技能不再塞完整文字',()=>{
  const g=setup();
  g.run("p.items.lawid=1;SEL=null;SELM=null");const bag=g.run('itemCol(p,false,true)');
  assert.ok(bag.includes(g.run('ITEMS.lawid.s')));assert.ok(!bag.includes(g.run('ITEMS.lawid.d')));assert.match(bag,/data-dt="i\|lawid"/);
  const eq=g.run('eqCol(p,false,true)');assert.match(eq,/data-dt="w\|/);assert.match(eq,/data-dt="e\|body"/);
  const ui=src('ui.js');assert.ok(ui.includes('shT(S)')&&ui.includes('pr.acts||pr.actd'));
});
test('開關：showDetail 會開詳情頁、返回回到原面板；戰鬥中看詳情不消耗行動',async()=>{
  const g=setup();
  g.run("G.fight={foes:[],first:false,order:[],round:1,pend:{}};panel('gear')");
  assert.equal(g.run('OVK'),'gear');
  const u=g.run("p.gear.find(x=>x.id==='knuckles').u");
  g.run(`showDetail('w|${u}')`);assert.equal(g.run('OVK'),'dt');assert.equal(g.run('DT_BACK'),'gear');
  g.run('dtBack()');assert.equal(g.run('OVK'),'gear');
  g.run('closeOv();OVK=null');const before=g.run('JSON.stringify([p.actUsed,G.fight.pend,p.hp])');
  g.run("showDetail('hw')");assert.equal(g.run('OVK'),'dt');g.run('dtBack()');
  assert.equal(g.run('OVK'),null,'從戰鬥選單開的，返回就是關閉');assert.equal(g.run('JSON.stringify([p.actUsed,G.fight.pend,p.hp])'),before);
});
