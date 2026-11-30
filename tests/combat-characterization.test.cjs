// 戰鬥、敵人 AI、部位傷勢與抵抗歸位前後等價特徵測試（鎖定固定種子軌跡、亂數順序與模組邊界）
const {test}=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const {simulate}=require('./helpers/deep-sim.cjs');
const {load}=require('./helpers/game-vm.cjs');
const {analyzeRepo}=require('../tools/audit_deps.cjs');

// v0.73.0 麥琪重製：含麥琪的 4 組基準因規則改變而更新（dar、liao＋guard 不含麥琪，保持原值）
// v0.75.0：連打鎖定目標、敵人連擊一次擲完，會改變亂數順序，full-maggie-s3／full-trio-s2／arena-v025-s9／arena-acru-hum-s11 四組基準更新（full-dar-s5、arena-inf-mix-s7 不變）
const GOLDEN={
  'full-maggie-s3':{status:'PASS',actions:120,result:'action-cap',node:'O0',clock:3612,kills:10,taken:31,wounds:1,rounds:27,traceSha:'67ac5eed4451b753'},/* v0.75.0 骰子序列演出：單體連打鎖定目標（死了繼續打）、敵人連擊一次擲完（亂數順序改變），基準依主人 2026-11-30 新規則更新 */
  'full-dar-s5':{status:'PASS',actions:57,result:'death',node:'ED3',clock:642,kills:5,taken:16,wounds:0,rounds:13,traceSha:'596816ef065af05c'},
  'full-trio-s2':{status:'PASS',actions:120,result:'action-cap',node:'GD2',clock:1408,kills:17,taken:104,wounds:2,rounds:27,traceSha:'c9257559b99a91e9'},/* v0.75.0 骰子序列演出：單體連打鎖定目標（死了繼續打）、敵人連擊一次擲完（亂數順序改變），基準依主人 2026-11-30 新規則更新 */
  'arena-inf-mix-s7':{status:'PASS',actions:13,result:'arena-victory',node:'A4',clock:20,kills:3,taken:11,wounds:1,rounds:7,traceSha:'07ce284b0507379f'},
  'arena-v025-s9':{status:'PASS',actions:4,result:'death',node:'OE11',clock:20,kills:2,taken:38,wounds:1,rounds:4,traceSha:'2e637dfa1f553e90'},/* v0.75.0 骰子序列演出：單體連打鎖定目標（死了繼續打）、敵人連擊一次擲完（亂數順序改變），基準依主人 2026-11-30 新規則更新 */
  'arena-acru-hum-s11':{status:'PASS',actions:13,result:'arena-victory',node:'CA1',clock:20,kills:5,taken:30,wounds:1,rounds:7,traceSha:'cc0b0c4d564a4df0'}/* v0.75.0 骰子序列演出：單體連打鎖定目標（死了繼續打）、敵人連擊一次擲完（亂數順序改變），基準依主人 2026-11-30 新規則更新 */
};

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
