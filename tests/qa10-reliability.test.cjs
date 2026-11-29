// QA-10 模擬器可信度查證與改善聚焦測試（階段 A：統計分母、重現契約、環形軌跡、內容雜湊快取與非法參數攔截）
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const {simulate,aggregate,TRACE_RING_MAX}=require('./helpers/deep-sim.cjs');
const {load,ROOT}=require('./helpers/game-vm.cjs');
const balance=require('./balance.cjs');

function stripVolatile(row){
 const copy=JSON.parse(JSON.stringify(row));
 delete copy.seconds;
 delete copy.reproduce;
 delete copy.provenance;
 return copy;
}

test('階段 A-1（GPT 5 組反向統計案例）：attempted／valid／invalid 分母一致、終局互斥且未識別結果必判 FAIL',()=>{
 // 1. 混合有效與失敗局：deathRate、CI95 與 averageSurvivalActions 皆只以 valid 為分母
 const mixed=aggregate([
  {seed:1,status:'PASS',result:'death',actions:20,death:{area:'A',node:'A2'},metrics:{days:1,kills:1,damageTaken:17,rounds:4,woundsTotal:0,allAlive:false}},
  {seed:2,status:'PASS',result:'death',actions:40,death:{area:'A',node:'A4'},metrics:{days:1,kills:2,damageTaken:17,rounds:6,woundsTotal:1,allAlive:false}},
  {seed:3,status:'PASS',result:'action-cap',actions:60,metrics:{days:2,kills:3,damageTaken:10,rounds:8,woundsTotal:0,allAlive:true}},
  {seed:4,status:'PASS',result:'arena-victory',actions:12,metrics:{days:1,kills:2,damageTaken:5,rounds:3,woundsTotal:0,allAlive:true}},
  {seed:5,status:'FAIL',result:'stuck',stuck:1,actions:500,errors:[]},
  {seed:6,status:'FAIL',result:'error',stuck:0,actions:3,errors:['boom']}
 ]);
 assert.equal(mixed.schema,3);
 assert.equal(mixed.status,'FAIL');
 assert.deepEqual(mixed.counts,{attempted:6,valid:4,invalid:2});
 assert.equal(mixed.deathRate,0.5,'2 死／4 有效＝0.5，不能除以全部 6 局');
 assert.ok(mixed.deathRate>=mixed.deathRateCI95[0]&&mixed.deathRate<=mixed.deathRateCI95[1],'比率必落在同分母信賴區間內');
 assert.equal(mixed.averageSurvivalActions,mixed.distributions.actions.mean,'平均步數與分布平均使用同一有效分母');
 assert.equal(mixed.averageSurvivalActions,33);
 assert.deepEqual(mixed.failedSeeds,[5,6]);

 // 2. 全部無效局：所有比率、平均與區間皆回傳 null，不可偽造 0% 死亡率
 const allInvalid=aggregate([
  {seed:10,status:'FAIL',result:'stuck',stuck:1,actions:12,errors:[]},
  {seed:11,status:'FAIL',result:'error',stuck:0,actions:1,errors:['err']}
 ]);
 assert.equal(allInvalid.status,'FAIL');
 assert.deepEqual(allInvalid.counts,{attempted:2,valid:0,invalid:2});
 assert.equal(allInvalid.deathRate,null);
 assert.deepEqual(allInvalid.deathRateCI95,[null,null]);
 assert.equal(allInvalid.nonDeathRate,null);
 assert.equal(allInvalid.victoryOrClearRate,null);
 assert.equal(allInvalid.evacuatedRate,null);
 assert.equal(allInvalid.allAliveRate,null);
 assert.equal(allInvalid.averageSurvivalActions,null);
 assert.equal(allInvalid.distributions.actions.mean,null);

 // 3. goal-reached 屬於達成階段目標，不得算進勝率／通關結局率
 const goals=aggregate([
  {seed:21,status:'PASS',result:'goal-reached',actions:25,metrics:{allAlive:true}},
  {seed:22,status:'PASS',result:'goal-reached',actions:30,metrics:{allAlive:true}}
 ]);
 assert.equal(goals.status,'PASS');
 assert.equal(goals.outcomes['goal-reached'],2);
 assert.equal(goals.nonDeathRate,1);
 assert.equal(goals.victoryOrClearRate,0,'goal-reached 不可混入 victoryOrClearRate');

 // 4. 負面結局與撤離不得算進勝利；只有 arena-victory 與正式通關結局計入
 const endings=aggregate([
  {seed:31,status:'PASS',result:'arena-victory',actions:10,metrics:{allAlive:true}},
  {seed:32,status:'PASS',result:'ending:END_evac',endingClear:true,actions:90,metrics:{allAlive:true}},
  {seed:33,status:'PASS',result:'ending:END_bad',endingClear:false,actions:80,metrics:{allAlive:false}},
  {seed:34,status:'PASS',result:'evacuated',actions:8,metrics:{allAlive:true}}
 ]);
 assert.equal(endings.status,'PASS');
 assert.equal(endings.nonDeathRate,1);
 assert.equal(endings.victoryOrClearRate,0.5,'4 局中僅 arena-victory 與 END_evac 算勝利');
 assert.equal(endings.evacuatedRate,0.25);

 // 5. 未識別結果標為 unknown，不計入 valid 且整批必顯示 FAIL
 const unknownBatch=aggregate([
  {seed:41,status:'PASS',result:'death',actions:15,death:{area:'A',node:'A1'}},
  {seed:42,status:'PASS',result:'totally-made-up',actions:10}
 ]);
 assert.equal(unknownBatch.status,'FAIL');
 assert.equal(unknownBatch.unknown,1);
 assert.equal(unknownBatch.outcomes.unknown,1);
 assert.deepEqual(unknownBatch.counts,{attempted:2,valid:1,invalid:1});
 assert.deepEqual(unknownBatch.failedSeeds,[42]);
 assert.equal(unknownBatch.deathRate,1);
});

test('階段 A-2（3 組 CLI --config 往返重現）：2 隻同種敵人、自訂 arenaSetup 與 full 目標模式 100% 重現',async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-qa10-repro-'));
 try{
  const cases=[
   {
    name:'two-same-foes',
    seed:6,
    opt:{
     count:1,start:6,maxActions:50,policy:'tactical',mode:'arena',
     builds:[{kind:'dar'}],arenaLv:'A',arenaNode:'A4',
     arenaSpec:{n:2,types:['infected']}
    },
    verify(row){
     assert.equal(row.result,'arena-victory');
     assert.equal(row.metrics.kills,2,'{n:2,types:[\"infected\"]} 重現時必須維持 2 隻敵人，不可退化成 1 隻');
    }
   },
   {
    name:'custom-arena-setup',
    seed:9,
    opt:{
     count:1,start:9,maxActions:50,policy:'tactical',mode:'arena',
     builds:[{kind:'liao'}],arenaLv:'O',arenaNode:'OE11',
     arenaSpec:{n:1,types:['infected']},
     arenaSetup:{emptyGuns:true,items:{ammo9:10,bandage:1},wear:['jacket']}
    },
    verify(row){
     assert.equal(row.node,'OE11');
     assert.ok(row.trace.some(t=>t.action.includes('reload')));
    }
   },
   {
    name:'full-with-goal',
    seed:4,
    opt:{
     count:1,start:4,maxActions:80,policy:'tactical',mode:'full',
     builds:[{kind:'dar'}],startNode:'J1',goalDay:1
    },
    verify(row){
     assert.equal(row.result,'goal-reached');
     assert.equal(row.node,'J1');
    }
   }
  ];

  for(const c of cases){
   const dirOrig=path.join(tmp,c.name+'-orig');
   const dirRepro=path.join(tmp,c.name+'-repro');
   const orig=await balance.run({...c.opt,out:dirOrig,quiet:true});
   assert.equal(orig.status,'PASS',c.name);
   assert.ok(orig.provenance.toolCommit&&orig.provenance.gameSha256&&orig.provenance.nodeVersion);
   c.verify(orig.runs[0]);

   const cfgPath=path.join(dirOrig,'repro-config.json');
   execFileSync(process.execPath,[
    path.join(ROOT,'tests/balance.cjs'),
    '--config',cfgPath,
    '--start',String(c.seed),
    '--count','1',
    '--out',dirRepro
   ],{cwd:ROOT,stdio:'pipe'});

   const reproReport=JSON.parse(fs.readFileSync(path.join(dirRepro,'balance.json'),'utf8'));
   assert.equal(reproReport.status,'PASS');
   assert.deepEqual(stripVolatile(reproReport.runs[0]),stripVolatile(orig.runs[0]),`${c.name} 重現結果不一致`);
  }
 }finally{
  fs.rmSync(tmp,{recursive:true,force:true});
 }
});

test('階段 A-3：saveSeeds=fail 一般失敗局保留最後 40 步環形軌跡、內容雜湊快取防舊檔、超額隊伍與衝突參數報錯',async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-qa10-guard-'));
 try{
  // 1. 非 faultSeed 的一般引擎錯誤（模擬第 45 步後爆出 console.error）在 includeTrace=false 下仍保留最後 40 步軌跡
  const origLoad=require('./helpers/game-vm.cjs');
  assert.ok(origLoad.ROOT);
  const failRun=await simulate(3,{maxActions:25,policy:'baseline',faultSeed:3,includeTrace:false});
  assert.equal(failRun.status,'FAIL');
  assert.equal(failRun.result,'stuck');
  assert.ok(Array.isArray(failRun.trace)&&failRun.trace.length>0&&failRun.trace.length<=TRACE_RING_MAX,'includeTrace=false 時失敗局仍須輸出環形緩衝軌跡');

  // 經由 balance.run(saveSeeds:'fail') 驗證失敗局寫出的 seed JSON 確實帶有 trace 與完整 config/provenance
  const rep=await balance.run({count:2,start:30,maxActions:30,faultSeed:31,saveSeeds:'fail',out:tmp,quiet:true});
  assert.equal(rep.status,'FAIL');
  const savedFail=JSON.parse(fs.readFileSync(path.join(tmp,'seed-31.json'),'utf8'));
  assert.ok(Array.isArray(savedFail.trace)&&savedFail.trace.length>0,'saveSeeds=fail 寫出的失敗局必須含軌跡');
  assert.ok(savedFail.config&&savedFail.provenance,'失敗局必須含完整設定與來源資訊');

  // 2. 編譯快取鍵改用內容雜湊：相同路徑、相同大小、相同 mtime 但內容改變時，必須拿到新內容而非舊快取
  const fakeHtml=path.join(tmp,'same-stat.html');
  const stub='let UI={},ROLE="",MYPID="",G=null,draw=()=>{},flush=async()=>{};function layout(){}';
  fs.writeFileSync(fakeHtml,`<!doctype html><script>${stub};const ZC_CACHE_PROBE="AAAA";</script>`);
  const fixedTime=new Date('2026-11-29T00:00:00Z');
  fs.utimesSync(fakeHtml,fixedTime,fixedTime);
  const vmA=load(fakeHtml);
  assert.equal(vmA.run('ZC_CACHE_PROBE'),'AAAA');

  fs.writeFileSync(fakeHtml,`<!doctype html><script>${stub};const ZC_CACHE_PROBE="BBBB";</script>`);
  fs.utimesSync(fakeHtml,fixedTime,fixedTime);
  const vmB=load(fakeHtml);
  assert.equal(vmB.run('ZC_CACHE_PROBE'),'BBBB','相同路徑＋大小＋修改時間下改內容仍須重新編譯');
  assert.notEqual(vmA.sha256,vmB.sha256);

  // 3. 超過 8 人、空隊伍、未知角色、未知或互相衝突的參數一律直接報錯
  const nine=Array.from({length:9},(_,i)=>({kind:'maggie',pid:'p'+(i+1)}));
  await assert.rejects(()=>simulate(1,{builds:nine}),/1～8 人/);
  await assert.rejects(()=>simulate(1,{builds:[]}),/1～8 人/);
  await assert.rejects(()=>simulate(1,{builds:[{kind:'alien_boss'}]}),/未知的角色類型/);
  await assert.rejects(()=>simulate(1,{unknownOption:123}),/未知的模擬參數/);
  await assert.rejects(()=>simulate(1,{mode:'full',arenaLv:'O'}),/full 模式不可搭配/);
  await assert.rejects(()=>simulate(1,{mode:'arena',goalDay:2}),/arena 模式不可搭配/);
  assert.throws(()=>balance.parseCliArgs(['--mode','full','--foes','infected']),/full 模式不可搭配/);
  assert.throws(()=>balance.parseCliArgs(['--party','maggie','--preset','liao']),/不可同時指定多個隊伍參數/);
  assert.throws(()=>balance.parseCliArgs(['--config',path.join(tmp,'repro-config.json'),'--policy','baseline']),/--config 重現模式不可混用/);
 }finally{
  fs.rmSync(tmp,{recursive:true,force:true});
 }
});
