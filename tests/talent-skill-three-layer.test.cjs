// 三層角色能力體系、通用天賦（21 項）與主動技能（17 項）及七位劇情角色專屬能力聚焦測試
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {load}=require('./helpers/game-vm.cjs');

function boot(builds,diff='normal',mode='solo'){
  const g=load();
  g.run(`UI.snd=0;UI.bgm=0;UI.spd=.3;MYPID='p1';ROLE=${JSON.stringify(mode==='mp'?'host':'solo')};draw=()=>{};push=()=>{};flush=async()=>{};showDice=async()=>{};encounter=async()=>{};sndW=async()=>0;
    newRun(${JSON.stringify(builds)},{diff:${JSON.stringify(diff)},cd:'off'},${JSON.stringify(mode)});G.lv='A';G.node='A4';G.phase='node';G.busy=0;`);
  return g;
}

test('三層架構與七位劇情角色正式全名：自由度、專業性、特殊性歸屬嚴格隔離',()=>{
  const g=boot([{kind:'custom',pid:'p1',name:'自訂甲',st:{STR:3,AGI:2,CON:2,PER:1,INT:0,CHA:0},tal:'heavy',sk:'quick'}]);
  assert.equal(g.run('Object.keys(TALENT).length'),21);
  assert.equal(g.run('Object.keys(CSKILL).length'),17);
  assert.equal(g.run('TALENT.heavy.n'),'蠻力');
  assert.equal(g.run('CSKILL.quick.n'),'連斬');
  assert.equal(g.run('CSKILL.legsweep.n'),'破勢');
  assert.equal(g.run('Object.values(CSKILL).some(x=>x.auto)'),false,'主動技能池不得殘留自動被動');

  const names=JSON.parse(g.run(`JSON.stringify({
    maggie:[PRESETS.maggie.n,PRESETS.maggie.role],
    liao:[PRESETS.liao.n,PRESETS.liao.role],
    nurse:[JOBS.nurse.n,JOBS.nurse.role],
    guard:[JOBS.guard.n,JOBS.guard.role],
    cook:[JOBS.cook.n,JOBS.cook.role],
    veteran:[JOBS.veteran.n,JOBS.veteran.role],
    chem:[JOBS.chem.n,JOBS.chem.role]
  })`));
  assert.deepEqual(names,{
    maggie:['麥琪・雷爾戈','律師'],
    liao:['奈勒爾・克勞德','事件調查員'],
    nurse:['艾琳・貝內特','急診護理師'],
    guard:['漢克・霍爾','夜班保全'],
    cook:['盧卡・貝里尼','廚師'],
    veteran:['艾德加・貝克','退伍軍人'],
    chem:['文森特・韋伯','高中化學老師']
  });

  // 防止自訂角色透過封包跨層選取職業專屬天賦與技能
  const g2=boot([{kind:'custom',pid:'p1',name:'越權測試',st:{STR:2,AGI:2,CON:2,PER:1,INT:1,CHA:0},tal:'j_nurse',sk:'j_triage'}]);
  assert.equal(g2.run('Boolean(TALENT[G.players[0].traits[0]])'),true,'非法天賦必須回退至通用池');
  assert.equal(g2.run('Boolean(CSKILL[G.players[0].skill])'),true,'非法技能必須回退至通用池');

  // 第三層訪客妲爾保持原設定與配點上限
  const gDar=boot([{kind:'dar',pid:'p1'}]);
  assert.equal(gDar.run('G.players[0].name'),'妲爾');
  assert.equal(gDar.run("stCap(G.players[0],'STR')"),3);
});

test('第一層通用天賦：蠻力不疊加雙條件且排除專武、鐵肩格擋減傷與護具省耐久、耐受體質與醫學背景傷勢接軌',async()=>{
  const g=boot([{kind:'custom',pid:'p1',name:'力量甲',st:{STR:4,AGI:1,CON:2,PER:1,INT:0,CHA:0},tal:'heavy',sk:'smash'}]);
  // 蠻力（STR 4+1=5 → 力量÷2 = +2）：球棒（雙手鈍器）只加 1 次蠻力 = +3，冠軍指虎專武不吃蠻力 = +2，空手不吃蠻力 = +2
  assert.equal(g.run("dmgOf(G.players[0],WEAP.bat,null)"),3,'雙手鈍器不得雙重觸發蠻力');
  assert.equal(g.run("dmgOf(G.players[0],WEAP.knuckles,null)"),2,'專武不得吃到蠻力加成');
  assert.equal(g.run("dmgOf(G.players[0],WEAP.fist,null)"),2,'空手不得吃到蠻力加成');

  // 鐵肩：有效格擋額外減傷 1，穿戴護具 35% 不扣耐久
  const gBas=boot([{kind:'custom',pid:'p1',name:'鐵肩甲',st:{STR:2,AGI:1,CON:3,PER:1,INT:1,CHA:0},tal:'bastion',sk:'aid'}]);
  assert.equal(gBas.run("G.players[0].stance='block';stanceOf(G.players[0],null,{dt:'blunt'}).cut"),1);
  gBas.run("G.players[0].eq.arm={k:'bracer',dur:6};RNG=()=>0.2;wearHit(G.players[0],false)");
  assert.equal(gBas.run("G.players[0].eq.arm.dur"),6,'鐵肩在 35% 內不消耗護具耐久');

  // 耐受體質：流血回合 3 -> 2，CON 抵抗 +2；醫學背景：處理部位傷勢清零惡化負荷並推進 60 分鐘休養
  const gMed=boot([
    {kind:'custom',pid:'p1',name:'醫師',st:{STR:0,AGI:1,CON:2,PER:1,INT:4,CHA:0},tal:'medic',sk:'aid'},
    {kind:'custom',pid:'p2',name:'硬漢',st:{STR:2,AGI:1,CON:4,PER:1,INT:0,CHA:0},tal:'hardy',sk:'grit'}
  ],'normal','mp');
  gMed.run("giveBleed(G.players[1],1)");
  assert.equal(gMed.run("G.players[1].bleedN"),2,'耐受體質流血持續回合減為 2');
  await gMed.run(`(async()=>{
    const t=G.players[1];
    woundAdd(t,'arm',1,true);
    t.wounds.arm.load=5;
    addIForce(G.players[0],'bandage',1);
    await useItem(G.players[0],'bandage','p2','arm');
  })()`);
  assert.equal(gMed.run("G.players[1].wounds.arm.stable"),true);
  assert.equal(gMed.run("G.players[1].wounds.arm.load"),0,'醫學背景應清除惡化負荷');
  assert.equal(gMed.run("G.players[1].wounds.arm.rest"),60,'醫學背景應推進 60 分鐘休養');
});

test('第一層通用主動技能：單雙人雙模（警戒架勢、穩定心神）、緊急處置穩傷口、緊急撤退帶抓脫身與主動偵察搜刮',async()=>{
  // 單人警戒架勢、穩定心神、緊急處置、凝神察看、翻箱倒櫃
  const g=boot([{kind:'custom',pid:'p1',name:'獨行者',st:{STR:2,AGI:2,CON:2,PER:1,INT:1,CHA:0},tal:'keen',sk:'guardian'}]);
  await g.run(`(async()=>{
    const f=newFoe(0,'infected',1,false);f.n='感染者';
    G.phase='fight';G.fight={foes:[f],order:[{k:'p',id:'p1',init:15},{k:'f',id:0,init:8}],turn:0,round:1,pend:{},group:['p1'],gStart:0,gEnd:1,cur:null,tUsed:{},sl:{},hb:{},bg:{},P:1,loot:[],site:null,first:false};
    await charSkill(G.players[0],{id:'guardian'},0);
  })()`);
  assert.equal(g.run("G.players[0].stance"),'block','單人可使用警戒架勢進入死守格擋');
  assert.ok(g.run("G.players[0].guardSelf>=2"),'單人警戒架勢給予控制抵抗與反震標記');

  // 單人穩定心神對自己使用、緊急處置穩定開放傷
  const g2=boot([{kind:'custom',pid:'p1',name:'自救者',st:{STR:1,AGI:2,CON:2,PER:1,INT:2,CHA:0},tal:'calm',sk:'soothe'}]);
  await g2.run(`(async()=>{G.players[0].fe=60;await soothe(G.players[0],G.players[0])})()`);
  assert.equal(g2.run("G.players[0].fe"),40,'單人穩定心神可降低自身壓力 20');

  const gAid=boot([{kind:'custom',pid:'p1',name:'急救員',st:{STR:1,AGI:2,CON:2,PER:1,INT:2,CHA:0},tal:'firstaid',sk:'aid'}]);
  await gAid.run(`(async()=>{
    const p=G.players[0];p.hp=6;p.bleed=1;woundAdd(p,'torso',2,true);
    const f=newFoe(0,'infected',1,false);G.phase='fight';G.fight={foes:[f],order:[],turn:0,round:1,pend:{},tUsed:{},sl:{},hb:{},bg:{},P:1};
    await charSkill(p,{id:'aid',to:'p1'},0);
  })()`);
  assert.equal(gAid.run("G.players[0].bleed"),0);
  assert.equal(gAid.run("G.players[0].wounds.torso.stable"),true,'緊急處置應自動包紮穩定一處開放傷');

  // 緊急撤退：被抓住時仍可強行掙脫撤離，且免扣撤離壓力
  const gRet=boot([{kind:'custom',pid:'p1',name:'脫逃者',st:{STR:1,AGI:4,CON:1,PER:1,INT:1,CHA:0},tal:'legs',sk:'retreat'}]);
  await gRet.run(`(async()=>{
    const p=G.players[0];p.held=1;p.fe=10;
    const f=newFoe(0,'infected',1,false);G.phase='fight';G.fight={foes:[f],order:[{k:'p',id:'p1',init:15}],turn:0,round:1,pend:{},tUsed:{},sl:{},hb:{},bg:{},P:1};
    r2=()=>({a:15,s:15});
    await execAct(p,{a:'flee',csk:'retreat'});
  })()`);
  assert.equal(gRet.run("G.fight"),null,'被抓住時緊急撤退成功應結束單人戰鬥撤離');
  assert.equal(gRet.run("G.players[0].fe"),10,'緊急撤退成功不增加撤離壓力');

  // 翻箱倒櫃與凝神察看（主動探索技能）
  const gExp=boot([
    {kind:'custom',pid:'p1',name:'偵察兵',st:{STR:1,AGI:2,CON:2,PER:2,INT:1,CHA:0},tal:'keen',sk:'sense'},
    {kind:'custom',pid:'p2',name:'搜刮兵',st:{STR:2,AGI:2,CON:2,PER:1,INT:1,CHA:0},tal:'scav',sk:'search'}
  ],'normal','mp');
  await gExp.run(`(async()=>{
    G.alarm=3;
    exploreSense(G.players[0]);
    await exploreSearch(G.players[1]);
  })()`);
  assert.equal(gExp.run("G.alarm"),2,'凝神察看應降低 1 點警戒');
  assert.equal(gExp.run("G.senseLv===G.levels"),true,'凝神察看應標記本區下一場先制');
  assert.equal(gExp.run("skLeft(G.players[1],'search')"),false,'翻箱倒櫃使用後消耗本區次數');
  assert.ok(gExp.run("Object.keys(G.players[1].items).length>0 || (G.players[1].usd||0)>0"),'翻箱倒櫃應主動取得物資或零錢');
});

test('第二層五位職業角色專屬機制與舊存檔 migrateG 無損冪等遷移',async()=>{
  // 1. 艾琳・貝內特（急診護理師）：臨床處置降壓＋止血＋穩開放傷
  const gNurse=boot([{kind:'nurse',pid:'p1'}]);
  await gNurse.run(`(async()=>{
    const p=G.players[0];p.fe=55;p.bleed=2;woundAdd(p,'leg',1,true);
    await soothe(p,p);
  })()`);
  assert.equal(gNurse.run("G.players[0].fe"),35);
  assert.equal(gNurse.run("G.players[0].bleed"),0);
  assert.equal(gNurse.run("G.players[0].wounds.leg.stable"),true);

  // 2. 漢克・霍爾（夜班保全）：滿足 nightowl 藍色選項、強光照射附加失衡
  const gGuard=boot([{kind:'guard',pid:'p1'}]);
  gGuard.run("G.lv='A';G.node='AD2';G.players[0].items={}");
  assert.equal(gGuard.run("choices().some(c=>c.l==='看清楚那個東西在哪裡'&&visible(c)&&choiceOk(c))"),true,'夜巡老手應滿足夜視藍色選項');

  // 3. 艾德加・貝克（退伍軍人）：手弩首發自動快速上弦＋斷筋射擊造成流血與腿傷
  const gVet=boot([{kind:'veteran',pid:'p1'}]);
  await gVet.run(`(async()=>{
    const p=G.players[0];
    const f=newFoe(0,'devourer',1,false);f.hp=40;f.max=40;f.shell=0;
    G.phase='fight';G.fight={foes:[f],order:[{k:'p',id:'p1',init:15}],turn:0,round:1,pend:{},tUsed:{},sl:{},hb:{},bg:{},P:1};
    r2=()=>({a:18,s:18});
    await attack(p,'R',null,0,false,'j_hamstring');
  })()`);
  assert.equal(gVet.run("G.players[0].gear[0].cocked"),1,'老兵本色首發射擊後應自動完成快速上弦');
  assert.equal(gVet.run("G.fight.foes[0].legW"),1,'斷筋射擊應造成腿傷');
  assert.ok(gVet.run("G.fight.foes[0].bleed>=1"),'斷筋射擊應造成流血');

  // 4. 文森特・韋伯（高中化學老師）：化學調配三選一（含繃帶＋優碘 → 急救敷料包）
  const gChem=boot([{kind:'chem',pid:'p1'}]);
  gChem.run("addIForce(G.players[0],'bandage',1);addIForce(G.players[0],'iodine',1);brew(G.players[0],'med')");
  assert.equal(gChem.run("G.players[0].items.med"),1,'化學調配可合成急救敷料包');

  // 5. 舊存檔遷移：舊名（了白、麥琪、急診護理師）與舊通用代號無損遷移且冪等
  const oldState=JSON.parse(gChem.run(`(()=>{
    const s=JSON.parse(JSON.stringify(G));
    s.players=[
      {pid:'p1',kind:'liao',name:'了白',st:{STR:1,AGI:1,CON:1,PER:4,INT:1,CHA:0},bon:{},traits:[],hp:13,max:13,fe:0,inf:0,hun:8,thi:8,items:{},gear:[],hand:{R:null,L:null},eq:{head:null,face:null,body:null,arm:null,leg:null},tl:[null,null],skUsed:{}},
      {pid:'p2',kind:'nurse',name:'急診護理師',st:{STR:0,AGI:1,CON:1,PER:1,INT:4,CHA:2},bon:{INT:1},traits:['firstaid'],skill:'soothe',skArea:'soothe@2',hp:13,max:13,fe:10,inf:0,hun:8,thi:8,items:{med:2},gear:[],hand:{R:null,L:null},eq:{head:null,face:null,body:null,arm:null,leg:null},tl:[null,null],skUsed:{}}
    ];
    const m1=JSON.parse(JSON.stringify(migrateG(s)));
    const m2=JSON.parse(JSON.stringify(migrateG(s)));
    return JSON.stringify({m1,m2});
  })()`));
  assert.deepEqual(oldState.m1,oldState.m2,'migrateG 重複執行必須完全冪等');
  assert.equal(oldState.m1.players[0].name,'奈勒爾・克勞德');
  assert.equal(oldState.m1.players[1].name,'艾琳・貝內特');
  assert.deepEqual(oldState.m1.players[1].traits,['j_nurse']);
  assert.equal(oldState.m1.players[1].skill,'j_triage');
  assert.equal(oldState.m1.players[1].skArea,'j_triage@2','已使用的每區域冷卻應一併遷移');
  assert.equal(oldState.m1.players[1].st.INT,4,'既有能力值不得因遷移重複加點或扣點');
});
