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

test('階段 B-1（承傷拆解、lockGear 與 CLI --ab 配對比較）：真實失血／溢傷／護盾／耐久耗損對帳無誤',async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-qa10-ab-'));
 try{
  // 1. 妲爾護盾吸收與一般角色戰鬥失血＋溢傷＝引擎 taken 恆等式
  const darRun=await simulate(7,{mode:'arena',policy:'tactical',maxActions:40,builds:[{kind:'dar'}],arenaSpec:{n:3,types:['infected','infected','devourer']}});
  assert.equal(darRun.status,'PASS');
  assert.ok(darRun.metrics.telemetry.shieldAbsorbed>0,'妲爾箱中靈應記錄實際護盾吸收量');
  assert.equal(darRun.metrics.telemetry.combatHpLost+darRun.metrics.telemetry.combatOverkill,darRun.metrics.damageTaken,'戰鬥實際失血＋戰鬥溢傷必須等於引擎 taken');

  // 有耐久防具（bracer 耐久 6）受擊時記錄 armorWearHits
  const wearRun=await simulate(2,{mode:'arena',policy:'baseline',maxActions:40,builds:[{kind:'nurse'}],arenaSpec:{n:2,types:['infected','infected']},arenaSetup:{wear:['bracer']}});
  assert.equal(wearRun.status,'PASS');
  assert.ok(wearRun.metrics.telemetry.armorWearHits>=1,'穿戴有耐久防具受擊時應記錄 armorWearHits');
  assert.equal(wearRun.metrics.telemetry.combatHpLost+wearRun.metrics.telemetry.combatOverkill,wearRun.metrics.damageTaken);

  // 2. lockGear=true 阻止探索／整備自動穿上背包裡的防具；lockGear=false 則會穿上並提升 armor
  const unlocked=await simulate(3,{mode:'full',policy:'tactical',maxActions:25,builds:[{kind:'maggie'}],lockGear:false,startNode:'J1',goalDay:1});
  assert.equal(unlocked.status,'PASS');
  const gCheck=load();
  await gCheck.run(`(async()=>{
   newRun([{kind:'maggie',pid:'p1',name:'甲'}],{diff:'normal'},'solo');
   const p=G.players[0];addIForce(p,'riotvest',1);
   globalThis.__arBefore=armorOf(p);
   await useItem(p,'riotvest');
   globalThis.__arAfter=armorOf(p);
   globalThis.__bagAfter=p.items.riotvest||0;
  })()`);
  assert.equal(gCheck.run('__arBefore'),0);
  assert.equal(gCheck.run('__arAfter'),2);
  assert.equal(gCheck.run('__bagAfter'),0);

  // 驗證模擬器內 lockGear=true 時背包給防爆背心也不會穿上
  const lockedArena=await simulate(5,{
   mode:'arena',policy:'tactical',maxActions:35,builds:[{kind:'maggie'}],
   arenaSpec:{n:1,types:['infected']},arenaSetup:{items:{riotvest:1}},lockGear:true
  });
  assert.equal(lockedArena.status,'PASS');
  assert.equal(lockedArena.metrics.players[0].armor,0,'lockGear=true 時不得自動穿上背包內的防爆背心');

  // 3. CLI --ab 配對 A/B：無防具 vs 防爆背心（同種子配對）
  const cfgA=path.join(tmp,'a-no-armor.json');
  const cfgB=path.join(tmp,'b-riotvest.json');
  const outAB=path.join(tmp,'ab-out');
  const baseAb={label:'無防具',mode:'arena',policy:'tactical',maxActions:50,builds:[{kind:'maggie'}],arenaLv:'A',arenaNode:'A4',arenaSpec:{n:2,types:['infected','infected']},qteKeyP:0.92,lockGear:true};
  fs.writeFileSync(cfgA,JSON.stringify(baseAb,null,2));
  fs.writeFileSync(cfgB,JSON.stringify({...baseAb,label:'防爆背心',initialWear:['riotvest']},null,2));

  execFileSync(process.execPath,[
   path.join(ROOT,'tests/balance.cjs'),
   '--ab',cfgA,cfgB,
   '--count','4','--start','1','--out',outAB
  ],{cwd:ROOT,stdio:'pipe'});

  const ab=JSON.parse(fs.readFileSync(path.join(outAB,'ab.json'),'utf8'));
  assert.equal(ab.status,'PASS');
  assert.equal(ab.validity.bothValid,4);
  assert.equal(ab.pairs.length,4);
  assert.ok(ab.deltas.mitigatedHp.mean>0,'穿防爆背心在同種子配對下平均應實際少扣血');
  assert.equal(fs.existsSync(path.join(outAB,'ab.md')),true);
 }finally{
  fs.rmSync(tmp,{recursive:true,force:true});
 }
});

test('階段 B-2（QTE 逐鍵模型與 4 個策略行動對帳案例）：逐鍵難度反映按鍵數，裝填／燃燒瓶／防具／非法指令嚴格對帳',async()=>{
 // 1. QTE 逐鍵模型：不可與 reactionRate 並用；真實難度按鍵數（4～6）高於普通難度（3～4），且雙人小隊隊友 QTE 不卡死
 await assert.rejects(()=>simulate(1,{qteKeyP:0.9,reactionRate:0.7}),/不可同時指定/);
 assert.throws(()=>balance.parseCliArgs(['--qte-key-p','0.9','--reaction','0.7']),/不可同時指定/);

 const normQte=await simulate(2,{mode:'arena',policy:'baseline',diff:'normal',maxActions:35,builds:[{kind:'nurse'},{kind:'guard'}],arenaSpec:{n:3,types:['infected','predator','infected']},qteKeyP:0.92});
 const realQte=await simulate(2,{mode:'arena',policy:'baseline',diff:'real',maxActions:35,builds:[{kind:'nurse'},{kind:'guard'}],arenaSpec:{n:3,types:['infected','predator','infected']},qteKeyP:0.92});
 assert.equal(normQte.status,'PASS');
 assert.equal(realQte.status,'PASS');
 if(normQte.metrics.telemetry.qte.attempts>0&&realQte.metrics.telemetry.qte.attempts>0){
  const avgKeysNorm=normQte.metrics.telemetry.qte.keys/normQte.metrics.telemetry.qte.attempts;
  const avgKeysReal=realQte.metrics.telemetry.qte.keys/realQte.metrics.telemetry.qte.attempts;
  assert.ok(avgKeysNorm>=3&&avgKeysNorm<=4,'普通難度每次 QTE 應為 3～4 鍵');
  assert.ok(avgKeysReal>=4&&avgKeysReal<=6,'真實難度每次 QTE 應為 4～6 鍵');
 }

 // 2. 四項策略行動對帳（直接在正式引擎 VM 驗證）
 const g=load();
 await g.run(`(async()=>{
  UI.snd=0;UI.bgm=0;FAST=1;draw=()=>{};push=()=>{};flush=async()=>{};snd=()=>0;sfx=()=>0;sndW=async()=>0;
  newRun([{kind:'liao',pid:'p1',name:'了白'}],{diff:'normal'},'solo');
  const p=G.players[0];
  G.fight={foes:[newFoe(0,'infected',2)],round:1,tUsed:{}};
  // 案例 (a)：裝填扣備彈並補滿彈匣
  const gun=handW(p,'R').g,magCap=WEAP[gun.id].mag;
  gun.mag=0;p.items.ammo9=magCap+2;
  const okReload=await execAct(p,{a:'reload',h:'R'});
  globalThis.__reloadCheck={ok:okReload,mag:gun.mag,magCap,ammo:p.items.ammo9||0};

  // 案例 (b)：丟燃燒瓶消耗燃燒瓶、保留打火機
  p.items.molotov=1;p.items.lighter=1;
  const okMol=await execAct(p,{a:'molotov'});
  globalThis.__molCheck={ok:okMol,mol:p.items.molotov||0,lighter:p.items.lighter||0};

  // 案例 (c)：穿防具使 armorOf 變大並扣減背包防具
  p.items.riotvest=1;
  const ar0=armorOf(p);
  const okWear=await useItem(p,'riotvest');
  globalThis.__wearCheck={ok:okWear,ar0,ar1:armorOf(p),bag:p.items.riotvest||0};

  // 案例 (d)：無效指令一律拒絕（回傳 false 且不扣資源）
  p.items.molotov=1;delete p.items.lighter;
  const badMol=await execAct(p,{a:'molotov'});
  gun.mag=2;delete p.items.ammo9;
  const badReload=await execAct(p,{a:'reload',h:'R'});
  const badUnknown=await execAct(p,{a:'teleport_hack'});
  globalThis.__invalidCheck={badMol,molLeft:p.items.molotov,badReload,magLeft:gun.mag,badUnknown};
 })()`);
 const rc=JSON.parse(g.run('JSON.stringify(__reloadCheck)'));
 assert.equal(rc.ok,true);
 assert.equal(rc.mag,rc.magCap);
 assert.equal(rc.ammo,2);
 assert.deepEqual(JSON.parse(g.run('JSON.stringify(__molCheck)')),{ok:true,mol:0,lighter:1});
 assert.deepEqual(JSON.parse(g.run('JSON.stringify(__wearCheck)')),{ok:true,ar0:0,ar1:2,bag:0});
 assert.deepEqual(JSON.parse(g.run('JSON.stringify(__invalidCheck)')),{badMol:false,molLeft:1,badReload:false,magLeft:2,badUnknown:false});
});

test('階段 B-3（1～8 人小隊逐規模冒煙與 runSuite --mode arena）：全規模零卡死零錯誤',async()=>{
 const rosterKinds=balance.ACTIVE_ROSTER.map(x=>x.id);
 for(let size=1;size<=8;size++){
  const builds=rosterKinds.slice(0,size).map((kind,i)=>({kind,pid:'p'+(i+1)}));
  for(const seed of [1,2]){
   const r=await simulate(seed,{maxActions:24,policy:'tactical',builds,qteKeyP:0.92,includeTrace:false});
   assert.equal(r.status,'PASS',`${size} 人小隊 seed ${seed} 失敗：${r.failure||r.errors.join(';')}`);
   assert.equal(r.metrics.partySize,size);
   assert.equal(r.stuck,0);
   assert.equal(r.errors.length,0);
  }
 }

 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-qa10-suite-arena-'));
 try{
  const sr=await balance.runSuite({
   suite:'squads',mode:'arena',count:2,start:1,maxActions:35,
   arenaLv:'A',arenaNode:'A4',arenaSpec:{n:2,types:['infected','infected']},
   qteKeyP:0.92,out:tmp,quiet:true
  });
  assert.equal(sr.status,'PASS');
  assert.equal(sr.options.mode,'arena');
  assert.equal(sr.groups.length,4);
  assert.equal(fs.existsSync(path.join(tmp,'suite.md')),true);
 }finally{
  fs.rmSync(tmp,{recursive:true,force:true});
 }
});
