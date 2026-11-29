// QA-10 平衡模擬器保真度、可重現性、配點／小隊／固定遭遇戰聚焦測試
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {simulate,aggregate,wilsonCI}=require('./helpers/deep-sim.cjs');
const balance=require('./balance.cjs');

test('固定種子重現與紀錄零干擾：同種子同策略兩次結果完全一致，開關 trace 不影響亂數與結局',async()=>{
  const a=await simulate(7,{maxActions:80,policy:'tactical',builds:[{kind:'liao'}]});
  const b=await simulate(7,{maxActions:80,policy:'tactical',builds:[{kind:'liao'}]});
  const noTrace=await simulate(7,{maxActions:80,policy:'tactical',builds:[{kind:'liao'}],includeTrace:false});
  delete a.seconds;delete b.seconds;delete noTrace.seconds;
  assert.deepEqual(a,b);
  assert.equal(a.status,'PASS');
  assert.equal(a.gameSeed,7);
  const {trace:_omit,...aCore}=a;
  assert.deepEqual(aCore,noTrace);
});

test('固定遭遇戰（Arena）與戰術策略：槍手空匣自動裝填、自訂倖存者配點技能可完整結算戰鬥',async()=>{
  // 了白開場給空彈匣但有備彈：戰術策略應自動裝填並打贏單隻感染者
  const gunRun=await simulate(11,{
    mode:'arena',
    policy:'tactical',
    maxActions:40,
    builds:[{kind:'liao'}],
    arenaLv:'A',
    arenaNode:'A4',
    arenaSpec:{n:1,types:['infected']},
    arenaSetup:{emptyGuns:true,items:{ammo9:8}}
  });
  assert.equal(gunRun.status,'PASS',gunRun.failure||'');
  assert.equal(gunRun.result,'arena-victory');
  assert.ok(gunRun.trace.some(t=>t.action.includes('reload')),'空彈匣有備彈時應自動裝填');
  assert.ok(gunRun.metrics.kills>=1);

  // 自訂配點（刀工＋快刀＋菜刀）對決兩隻感染者
  const customBuild={
    kind:'custom',
    name:'測試刀客',
    st:{STR:3,AGI:3,CON:2,PER:0,INT:0,CHA:0},
    tal:'blade',
    sk:'quick',
    load:{'g:kitchenknife':1,med:2,bandage:1}
  };
  const customRun=await simulate(12,{
    mode:'arena',
    policy:'tactical',
    maxActions:40,
    builds:[customBuild],
    arenaSpec:{n:2,types:['infected']}
  });
  assert.equal(customRun.status,'PASS',customRun.failure||'');
  assert.equal(customRun.result,'arena-victory');
  assert.ok(customRun.trace.some(t=>t.action.includes('atk/quick')),'應實際施放自訂角色技能 quick');

  // 化學老師面對兩隻感染者應自動投擲身上的燃燒瓶
  const chemRun=await simulate(1,{
    mode:'arena',
    policy:'tactical',
    maxActions:40,
    builds:[{kind:'chem'}],
    arenaSpec:{n:2,types:['infected']}
  });
  assert.equal(chemRun.status,'PASS',chemRun.failure||'');
  assert.ok(chemRun.trace.some(t=>t.action.includes('molotov')),'持有燃燒瓶與打火機且非瓦斯區時應投擲燃燒瓶');
});

test('多人離線小隊模擬：雙人與三人隊伍可正常通過檢定推派（roller）、分頭探索與多成員戰鬥回合',async()=>{
  for(const seed of [1,2,3]){
    const r=await simulate(seed,{
      maxActions:100,
      policy:'tactical',
      builds:[{kind:'maggie'},{kind:'nurse'},{kind:'veteran'}]
    });
    assert.equal(r.status,'PASS',`seed ${seed} 失敗：${r.failure||r.errors.join(';')}`);
    assert.equal(r.stuck,0);
    assert.equal(r.errors.length,0);
    assert.equal(r.metrics.partySize,3);
  }
});

test('統計對帳與故障隔離：互斥結果總和對帳、信賴區間合理，注入卡死故障必回報 FAIL',async()=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-bal-test-'));
  try{
    const okRep=await balance.run({count:4,start:10,maxActions:60,policy:'tactical',saveSeeds:'fail',out:tmp,quiet:true});
    assert.equal(okRep.status,'PASS');
    const sumOutcomes=Object.values(okRep.outcomes).reduce((a,b)=>a+b,0);
    assert.equal(sumOutcomes,okRep.seeds);
    const [lo,hi]=wilsonCI(2,4);
    assert.ok(lo>=0&&lo<0.5&&hi>0.5&&hi<=1);
    assert.equal(fs.existsSync(path.join(tmp,'balance.md')),true);
    assert.equal(fs.existsSync(path.join(tmp,'seed-10.json')),false,'saveSeeds=fail 時正常局不寫單局 JSON');

    const badRep=await balance.run({count:2,start:20,maxActions:40,faultSeed:21,saveSeeds:'fail',out:tmp,quiet:true});
    assert.equal(badRep.status,'FAIL');
    assert.deepEqual(badRep.failedSeeds,[21]);
    assert.equal(fs.existsSync(path.join(tmp,'seed-21.json')),true,'saveSeeds=fail 時失敗局必須保留重現 JSON');
  }finally{
    fs.rmSync(tmp,{recursive:true,force:true});
  }
});
