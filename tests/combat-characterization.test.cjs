// 戰鬥、敵人 AI、部位傷勢與抵抗歸位前後等價特徵測試（鎖定固定種子軌跡、亂數順序與模組邊界）
const {test}=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const {simulate}=require('./helpers/deep-sim.cjs');
const {load}=require('./helpers/game-vm.cjs');
const {analyzeRepo}=require('../tools/audit_deps.cjs');

// v0.73.0 麥琪重製：含麥琪的 4 組基準因規則改變而更新（dar、liao＋guard 不含麥琪，保持原值）
const GOLDEN={
  'full-maggie-s3':{status:'PASS',actions:44,result:'death',node:'Q2s',clock:503,kills:8,taken:25,wounds:0,rounds:18,traceSha:'e7f8da97cfb4c73f'},/* 技術債第 4 步刪除 PR（二）（主人 2026-12-02 選 A）：事件的子種子改用事件代號，這一局在事件裡擲骰的結果跟著變；用對照組（子種子換回 v0.75.7 的第幾張）跑仍和舊基準 LEGACY_SEED_GOLDEN 完全相同，見下面第二個測試。其他 5 組沒有在事件裡做選擇，不變 */
  'full-dar-s5':{status:'PASS',actions:57,result:'death',node:'ED3',clock:642,kills:5,taken:16,wounds:0,rounds:13,traceSha:'596816ef065af05c'},
  'full-trio-s2':{status:'PASS',actions:23,result:'death',node:'A3',clock:141,kills:5,taken:66,wounds:1,rounds:11,traceSha:'ac8f9a1d4135611c'},
  'arena-inf-mix-s7':{status:'PASS',actions:13,result:'arena-victory',node:'A4',clock:20,kills:3,taken:11,wounds:1,rounds:7,traceSha:'07ce284b0507379f'},
  'arena-v025-s9':{status:'PASS',actions:12,result:'arena-victory',node:'OE11',clock:20,kills:6,taken:39,wounds:1,rounds:12,traceSha:'1ef31a98f059d9d2'},
  'arena-acru-hum-s11':{status:'PASS',actions:10,result:'arena-victory',node:'CA1',clock:20,kills:5,taken:28,wounds:1,rounds:5,traceSha:'ddea9808034364c9'}/* v0.73.1：含麥琪，趁勝追擊改四下 */
};

// v0.75.7 的基準（事件子種子還用「第幾張」）。對照組（tools/legacy-ev-seed.cjs，只在測試機器裡把子種子換回第幾張）必須和它完全相同，
// 證明 full-maggie-s3 的改變只來自事件子種子，其他行為都沒變。原本那一行（v0.73.1～v0.75.7）：
// 'full-maggie-s3':{status:'PASS',actions:120,result:'action-cap',node:'Z3',clock:3408,kills:10,taken:31,wounds:1,rounds:30,traceSha:'d2b0c658b94af721'},/* v0.73.1 趁勝追擊改四下、v0.74.0 困獸之鬥：含麥琪的整局軌跡因此改變；其他角色、其他情境基準不變 */
const LEGACY_SEED_GOLDEN={'full-maggie-s3':{status:'PASS',actions:120,result:'action-cap',node:'Z3',clock:3408,kills:10,taken:31,wounds:1,rounds:30,traceSha:'d2b0c658b94af721'}};

const CASES=[
  {id:'full-maggie-s3',seed:3,opt:{maxActions:120,policy:'tactical',builds:[{kind:'maggie'}]}},
  {id:'full-dar-s5',seed:5,opt:{maxActions:120,policy:'tactical',builds:[{kind:'dar'}]}},
  {id:'full-trio-s2',seed:2,opt:{maxActions:120,policy:'tactical',builds:[{kind:'maggie'},{kind:'liao'},{kind:'nurse'}]}},
  {id:'arena-inf-mix-s7',seed:7,opt:{maxActions:50,mode:'arena',policy:'tactical',builds:[{kind:'maggie'},{kind:'cook'}],arenaLv:'A',arenaNode:'A4',arenaSpec:{n:3,types:['infected','incubator','devourer']}}},
  {id:'arena-v025-s9',seed:9,opt:{maxActions:60,mode:'arena',policy:'tactical',builds:[{kind:'liao'},{kind:'guard'}],arenaLv:'O',arenaNode:'OE11',arenaSpec:{n:3,types:['predator','harvester','quickdraw']},arenaSetup:{items:{ammo9:15,med:2}}}},
  {id:'arena-acru-hum-s11',seed:11,opt:{maxActions:60,mode:'arena',policy:'tactical',builds:[{kind:'maggie'},{kind:'veteran'},{kind:'chem'}],arenaLv:'CA',arenaNode:'CA1',arenaSpec:{n:4,types:['acru_captain','acru_flamer','acru_sniper','arsonist']},arenaSetup:{items:{bolt:12,med:2}}}}
];

test('歸位等價鎖定：單人、小隊、三陣營與新敵人固定種子軌跡、回合、傷勢及時間與基準 100% 相同',async()=>{
  for(const c of CASES){
    const r=await simulate(c.seed,c.opt);
    const traceSha=crypto.createHash('sha256').update(JSON.stringify(r.trace)).digest('hex').slice(0,16);
    const snap={
      status:r.status,actions:r.actions,result:r.result,node:r.node,
      clock:r.metrics.clock,kills:r.metrics.kills,taken:r.metrics.damageTaken,
      wounds:r.metrics.woundsTotal,rounds:r.metrics.rounds,traceSha
    };
    assert.deepEqual(snap,GOLDEN[c.id],`情境 ${c.id} 行為偏離基準`);
  }
});

test('事件子種子對照組：子種子換回 v0.75.7 的第幾張，full-maggie-s3 和 v0.75.7 的基準完全相同',async()=>{
  const LE=require('../tools/legacy-ev-seed.cjs');
  for(const [id,want] of Object.entries(LEGACY_SEED_GOLDEN)){const c=CASES.find(x=>x.id===id);
    const r=await simulate(c.seed,Object.assign({},c.opt,{onReady:LE.onReadyFor(LE.legacyOrder())}));
    const traceSha=crypto.createHash('sha256').update(JSON.stringify(r.trace)).digest('hex').slice(0,16);
    assert.deepEqual({status:r.status,actions:r.actions,result:r.result,node:r.node,clock:r.metrics.clock,kills:r.metrics.kills,taken:r.metrics.damageTaken,wounds:r.metrics.woundsTotal,rounds:r.metrics.rounds,traceSha},want,`對照組 ${id} 和 v0.75.7 的基準不同`)}
});

test('環境抵抗與訊息轉送：醫院地下室廢氣 RESIST_EFFECTS.exhaust、加氯室與 msgTo 行為完整保留',async()=>{
  const g=load();
  await g.run(`(async()=>{
    newRun([{kind:'maggie',pid:'p1',name:'甲'}],{diff:'normal'},'solo');
    G.lv='OB';G.node='OB1';G.flags={hgen:1,blackout:1};
    r2=()=>({a:5,s:5});
    await hspAir(30);
  })()`);
  assert.equal(g.run('RESIST_EFFECTS.exhaust.dc'),12);
  assert.equal(g.run('G.players[0].hp < G.players[0].max'),true,'廢氣抵抗失敗應正常扣血');

  await g.run(`(async()=>{
    G.lv='WP';G.node='WP3';G.flags={};
    const hp0=G.players[0].hp;
    r2=()=>({a:18,s:18});
    await chlorineExposure(30);
    globalThis.__dhp=hp0-G.players[0].hp;
  })()`);
  assert.ok(g.run('globalThis.__dhp >= 1'),'加氯室暴露與減輕判定正常運作');
});

test('模組職責對齊與零重複宣告：戰鬥與傷勢歸屬 engine_d_combat、敵人歸屬 engine_d_foes、全庫無重複頂層宣告',()=>{
  const a=analyzeRepo();
  const redeclared=[...a.symbolOwner.values()].filter(s=>s.redeclared.length);
  assert.deepEqual(redeclared,[],'不應再有任何重複頂層函式宣告');

  for(const sym of ['woundState','woundImpact','resistCheck','RESIST_EFFECTS','attack','tactic','charSkill','fightAct','execAct','evacuatePlayer','finishEvacuation','endFight']){
    assert.equal(a.symbolOwner.get(sym)?.file,'engine_d_combat.js',`${sym} 應位於 engine_d_combat.js`);
  }
  for(const sym of ['foeHit','foeAct','strike','qteHit','hzHit','HZMV','predAct','harvAct','qdAct','arsAct','ohAct','collectorAct','acruAct','command','foeVsFoe','kill','foeLoot']){
    assert.equal(a.symbolOwner.get(sym)?.file,'engine_d_foes.js',`${sym} 應位於 engine_d_foes.js`);
  }
  assert.equal(a.symbolOwner.get('woundState')?.file!=='engine_b.js',true);
});
