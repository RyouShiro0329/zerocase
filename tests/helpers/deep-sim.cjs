// QA-10 種子模擬與平衡研究核心：使用正式遊戲引擎、無無敵；略過畫面／聲音等待。
// 支援：單人與 1～8 人離線小隊、預設／職業／自訂配點、baseline／tactical／conservative 策略、整局探索（full）與固定遭遇戰（arena）。
const vm=require('node:vm');
const {load}=require('./game-vm.cjs');

function rng(seed){
 let a=seed>>>0;
 return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296};
}

function wilsonCI(k,n,z=1.959964){
 if(!(n>0))return [null,null];
 const p=k/n,z2=z*z,den=1+z2/n;
 const mid=(p+z2/(2*n))/den;
 const half=z*Math.sqrt((p*(1-p))/n+z2/(4*n*n))/den;
 return [+(Math.max(0,mid-half)).toFixed(4),+(Math.min(1,mid+half)).toFixed(4)];
}

function quantiles(vals){
 const a=vals.filter(Number.isFinite).slice().sort((x,y)=>x-y);
 if(!a.length)return {mean:null,p10:null,p50:null,p90:null};
 const pickQ=q=>{const idx=(a.length-1)*q,lo=Math.floor(idx),hi=Math.ceil(idx);return +(a[lo]+(a[hi]-a[lo])*(idx-lo)).toFixed(2)};
 const mean=+(a.reduce((s,x)=>s+x,0)/a.length).toFixed(2);
 return {mean,p10:pickQ(.1),p50:pickQ(.5),p90:pickQ(.9)};
}

function normalizeBuilds(builds){
 if(!Array.isArray(builds)||!builds.length)return [{kind:'maggie',pid:'p1',name:'種子模擬'}];
 return builds.slice(0,8).map((b,i)=>{
  const item=typeof b==='string'?{kind:b}:{...b};
  return {
   ...item,
   kind:item.kind||'maggie',
   pid:item.pid||('p'+(i+1)),
   name:item.name||('隊員'+(i+1))
  };
 });
}

async function deadline(p,ms=2000){
 let id;
 try{return await Promise.race([p,new Promise((_,reject)=>{id=setTimeout(()=>reject(Object.assign(Error('動作超過工具看門狗期限'),{stuck:true})),ms)})])}
 finally{clearTimeout(id)}
}

// 注入測試環境的可見資訊輔助策略（不讀 c.ok/c.ng 隱藏結果、不讀隱藏牌庫 G.xp.q、不消耗遊戲 RNG()）
const HELPER_SCRIPT=`
function __qaPrimaryStat(p){
 const order=['STR','AGI','PER','INT','CON','CHA'];
 return order.slice().sort((a,b)=>(p.st[b]||0)-(p.st[a]||0))[0]||'CON';
}
function __qaPrepOut(policy){
 if(policy==='baseline'){
  for(const p of ctl()){
   const have=a=>a.find(k=>p.items[k]&&(k!=='photo'||p.photoLv!==G.levels));
   if(p.hp<p.max*.5){const k=have(['surgkit','med','sbandage','bandage']);if(k)return {kind:'use',pid:p.pid,k}}
   if(p.fe>=50){const k=have(['sedative','photo','whiskey','coffee']);if(k)return {kind:'use',pid:p.pid,k}}
   if(p.inf>45){const k=have(['antibiotic','iodine','alcohol']);if(k)return {kind:'use',pid:p.pid,k}}
   if(p.thi<=3){const k=have(['water','cola','coffee']);if(k)return {kind:'use',pid:p.pid,k}}
   if(p.hun<=3){const k=have(['bar','noodle','cookie','chips','nuts']);if(k)return {kind:'use',pid:p.pid,k}}
  }
  return null;
 }
 // tactical / conservative：完整隊伍整備
 const active=ctl();
 // 1. 救起倒地隊友
 const downed=G.players.find(q=>!q.dead&&q.down&&teamHere(q));
 if(downed){
  const medic=active.find(p=>hasI(p,'aed')||hasI(p,'adrenaline'));
  if(medic){const k=hasI(medic,'aed')?'aed':'adrenaline';return {kind:'revive',pid:medic.pid,to:downed.pid,k}}
 }
 // 2. 安撫或鎮定失控隊友
 const madOne=G.players.find(q=>!q.dead&&!q.down&&q.mad&&teamHere(q));
 if(madOne){
  const soother=active.find(p=>p!==madOne&&skLeft(p,'soothe'));
  if(soother)return {kind:'soothe',pid:soother.pid,to:madOne.pid};
  const sed=active.find(p=>hasI(p,'sedative'));
  if(sed)return {kind:'use',pid:sed.pid,k:'sedative',to:madOne.pid};
 }
 for(const p of active){
  // 3. 升級配點（不耗行動時間，直接分配後繼續）
  while((p.pts||0)>0){
   const cands=['CON',__qaPrimaryStat(p),'AGI','PER','STR','INT','CHA'].filter((s,idx,arr)=>arr.indexOf(s)===idx&&stBase(p,s)<stCap(p,s)&&lvCost(p,s)<=p.pts);
   if(!cands.length)break;
   levelUp(p,cands[0]);
  }
  // 4. 自動穿戴較好防具與裝備較好武器、補齊特殊欄
  for(const k of Object.keys(p.items)){
   const it=ITEMS[k];
   if(!it||it.t!=='wear'||!(p.items[k]>0))continue;
   const s=it.slot||'body',cur=p.eq&&p.eq[s]?ITEMS[p.eq[s].k]:null;
   if(!cur||(it.armor||0)>(cur.armor||0)){return {kind:'use',pid:p.pid,k}}
  }
  autoTools(p);
  if(!handW(p,'R').g&&p.gear.some(g=>!g.drop)){
   const best=p.gear.filter(g=>!g.drop).sort((a,b)=>((WEAP[b.id].dd||[1,2])[1]-(WEAP[a.id].dd||[1,2])[1]))[0];
   if(best)equip(p,best.u,'R');
  }
  // 5. 處理開放傷勢或骨折
  const wParts=woundEntries(p);
  if(wParts.some(([,w])=>w.fracture&&!w.fixed)&&hasI(p,'splint')){
   const pt=woundTreatParts(p,'splint')[0];if(pt)return {kind:'use',pid:p.pid,k:'splint',part:pt};
  }
  for(const mk of ['suture','sbandage','bandage']){
   if(hasI(p,mk)){const pt=woundTreatParts(p,mk)[0];if(pt)return {kind:'use',pid:p.pid,k:mk,part:pt}}
  }
  // 6. 血量／流血／壓力／感染／飢渴照護
  const hpRatio=policy==='conservative'?.72:.6;
  const have=a=>a.find(k=>p.items[k]&&(k!=='photo'||p.photoLv!==G.levels));
  if(p.bleed>0){const k=have(['sbandage','bandage','surgkit']);if(k)return {kind:'use',pid:p.pid,k}}
  if(p.hp<p.max*hpRatio){const k=have(['surgkit','med','sbandage','bandage']);if(k)return {kind:'use',pid:p.pid,k}}
  if(p.fe>=50){const k=have(['photo','sedative','cigarette','whiskey','coffee']);if(k&&(!ITEMS[k].needs||itemReady(p,ITEMS[k].needs)))return {kind:'use',pid:p.pid,k}}
  if(p.inf>=38){const k=have(['antibiotic','iodine','alcohol']);if(k)return {kind:'use',pid:p.pid,k}}
  if(p.thi<=4){const k=have(['water','cola','coffee','mre']);if(k)return {kind:'use',pid:p.pid,k}}
  if(p.hun<=4){const k=have(['mre','noodle','bar','cookie','chips','nuts']);if(k)return {kind:'use',pid:p.pid,k}}
  // 7. 修理快壞的主武器或卡彈槍械、臨時調配燃燒瓶
  const rg=handW(p,'R').g;
  if(rg){
   const rw=WEAP[rg.id];
   if(rw.kind==='gun'&&rg.jam&&hasI(p,'gunoil'))return {kind:'repair',pid:p.pid,k:'gunoil',u:rg.u};
   if(rw.kind==='melee'&&rg.dur!=null&&rg.dur<=Math.ceil(rw.dur*.35)){
    const fk=['repairkit','whetstone','superglue'].find(k=>hasI(p,k)&&fixOk(ITEMS[k],rw,rg));
    if(fk)return {kind:'repair',pid:p.pid,k:fk,u:rg.u};
   }
  }
  if(skLeft(p,'brew')&&hasI(p,'lighter')&&['fuel','alcohol'].some(k=>hasI(p,k)))return {kind:'brew',pid:p.pid};
 }
 return null;
}

function __qaChooseNodeIndex(cs,policy){
 const valid=cs.map((c,i)=>({c,i})).filter(x=>visible(x.c)&&choiceOk(x.c));
 if(!valid.length)return -1;
 if(policy==='baseline')return valid[Math.floor(__qaChoose()*valid.length)].i;
 // 只根據選項表面可見資訊評分（標籤、檢定能力與難度、時間種類、安靜躲藏）
 const weights=valid.map(({c})=>{
  let w=1;
  if(c.quiet&&(G.alarm||0)>=6)w+=4;
  if((c.t==='nap'||c.t==='sleep')&&ctl().some(p=>p.hp<p.max*.65||(p.fat||0)>=5))w+=3;
  if(c.k&&STN[c.k]){
   const el=rollEl(c),best=el.length?Math.max(...el.map(p=>pct(p,c.k,c.d||12,0))):50;
   w*=best>=70?1.5:best<35?(policy==='conservative'?.45:.7):1;
  }
  if(c._searchMode==='quick')w*=1.25;
  return Math.max(.1,w);
 });
 let r=__qaChoose()*weights.reduce((a,b)=>a+b,0);
 for(let idx=0;idx<valid.length;idx++){r-=weights[idx];if(r<=0)return valid[idx].i}
 return valid[valid.length-1].i;
}

function __qaBestTarget(){
 const fs=aliveF();
 if(!fs.length)return undefined;
 // 優先打正在蓄力預告（f.charge）或殘血可收頭的敵人
 return fs.slice().sort((a,b)=>(b.charge?1:0)-(a.charge?1:0)||a.hp-b.hp)[0].id;
}

async function __qaCombatFreeActs(p,policy){
 if(policy==='baseline')return;
 if(p.kind==='maggie'&&!p.actUsed&&!p.counter)await fightAct(p.pid,{a:'counter'});
 if(p.kind==='liao'&&!p.actUsed&&!p.brace){const A=handAtk(p,'R');if(A.w.kind==='gun'&&!A.bash)await fightAct(p.pid,{a:'brace'})}
 if(skLeft(p,'grit')&&p.hp<=p.max-3)await fightAct(p.pid,{a:'csk',id:'grit'});
 if(skLeft(p,'patch')){
  const g=['R','L'].map(h=>handW(p,h).g).find(x=>x&&x.dur!=null&&x.dur<=Math.ceil(WEAP[x.id].dur*.5));
  if(g)await fightAct(p.pid,{a:'csk',id:'patch'});
 }
}

function __qaCombatDecision(p,policy){
 const F=G.fight,ti=__qaBestTarget();
 if(policy==='baseline'){
  const have=a=>a.find(k=>p.items[k]&&(k!=='photo'||p.photoLv!==G.levels));
  if(p.hp<p.max*.5){const k=have(['surgkit','med','sbandage','bandage']);if(k)return {a:'use',k}}
  if(p.fe>=50){const k=have(['sedative','photo','whiskey','coffee']);if(k)return {a:'use',k}}
  return {a:'atk',h:'R',t:ti};
 }
 // 1. 瀕危處置與救隊友
 if(p.burn>0&&p.hp<=Math.max(8,p.max*.45))return {a:'pat'};
 const downed=G.players.find(q=>!q.dead&&q.down&&teamHere(q));
 if(downed&&(hasI(p,'aed')||hasI(p,'adrenaline')))return {a:'revive',to:downed.pid,k:hasI(p,'aed')?'aed':'adrenaline'};
 if(p.hp<=p.max*(policy==='conservative'?.45:.3)){
  const hk=['med','surgkit','sbandage','bandage'].find(k=>hasI(p,k));
  if(hk)return {a:'use',k:hk};
  if(skLeft(p,'aid'))return {a:'csk',id:'aid',to:p.pid};
 }
 // 2. 保守策略撤離判斷
 if(policy==='conservative'&&!F.noflee&&!p.held&&(p.hp<=p.max*.32||(aliveF().length>=ctl().length+3&&p.hp<=p.max*.55))){
  if(skLeft(p,'evacroute'))return {a:'flee',csk:'evacroute'};
  if(skLeft(p,'retreat'))return {a:'flee',csk:'retreat'};
  return {a:'flee'};
 }
 if(p.held&&p.hp<=p.max*.6)return {a:'free'};
 // 3. 若場上只剩隱藏敵人（獵食者／狙擊手），先搜尋
 if(!aliveF().length&&F.foes.some(f=>f.hid&&f.hp>0&&!f.dead))return {a:'spot'};
 // 4. 針對可見蓄力預告（f.charge）採掩蔽／格擋
 const incoming=aliveF().find(f=>f.charge&&(f.charge.all||f.charge.to===p.pid||(f.charge.ts||[]).includes(p.pid))&&f.hp>4);
 if(incoming&&p.hp<=p.max*(policy==='conservative'?.8:.55)){
  const mv=incoming.charge.m||{};
  if((mv.rng||mv.gun||mv.cover||mv.n==='丟擲囊泡')&&!F.nocover)return {a:'cover'};
  if(!mv.rng&&!mv.flame)return {a:'block'};
 }
 // 5. 撿起腳邊主武器、排除卡彈、裝填彈藥、上弦
 const dropped=p.gear.find(g=>g.drop==='feet');
 if(dropped&&!handW(p,'R').g)return {a:'pickup',u:dropped.u};
 for(const h of ['R','L']){
  const {g,w}=handW(p,h);
  if(!g)continue;
  if(w.kind==='gun'&&g.jam)return {a:'unjam',h};
  if(w.kind==='gun'&&g.mag<=0&&(p.items[w.ammo]||0)>0)return {a:'reload',h};
  if(w.kind==='ranged'&&w.cock&&!g.cocked&&(p.items[w.ammo]||0)>0)return {a:'cock',h};
 }
 // 6. 場地對策、燃燒瓶與特殊欄位輔助道具
 if(F.site&&tactAvail(F.site,p))return {a:'tact',id:F.site,t:ti};
 if(hasI(p,'molotov')&&hasI(p,'lighter')&&!gasZone()&&(aliveF().length>=2||(!handW(p,'R').g&&aliveF().some(f=>f.hp>=6)&&!aliveF().every(f=>f.burn>0))))return {a:'molotov'};
 if(toolOn(p,'extinguisher')&&!(p.tlUsed&&p.tlUsed.ext)&&aliveF().length>=2)return {a:'ext'};
 if(toolOn(p,'flashlight')&&!(p.tlUsed&&p.tlUsed.flash)&&ti!=null&&!F.foes[ti].dazzle&&aliveF()[0].hp>5)return {a:'flash',t:ti};
 // 7. 醫療／控制類角色技能
 const hurtAlly=ctl().find(q=>(q.bleed>0&&q.hp<q.max*.7)||q.hp<q.max*.5);
 if(hurtAlly&&skLeft(p,'aid'))return {a:'csk',id:'aid',to:hurtAlly.pid};
 if(skLeft(p,'awe')&&ti!=null&&!numbF(F.foes[ti])&&!F.foes[ti].stun&&F.foes[ti].hp>8)return {a:'csk',id:'awe',t:ti};
 // 8. 選擇最佳攻擊手別與角色／武器攻擊技能
 const rA=handAtk(p,'R'),lA=handAtk(p,'L');
 const pickHand=(!rA.bash||lA.bash||!lA.g)?'R':'L';
 const A=pickHand==='R'?rA:lA;
 if(p.skill&&CSKILL[p.skill]&&CSKILL[p.skill].atk&&skLeft(p,p.skill)&&cskOk(CSKILL[p.skill],A)){
  const n0=CSKILL[p.skill].shots||1;
  const ammoOk=A.base.kind==='gun'?(A.g.mag||0)>=n0:A.base.kind==='ranged'?(p.items[A.w.ammo]||0)>=n0:true;
  if(ammoOk)return {a:'atk',h:pickHand,csk:p.skill,t:ti};
 }
 const skOrder=aliveF().length>=2?['sweep','cleave','swing','scatter','pierce','burst','double','rapid','dbite','heavy','crush','down','knock','throat','chop','thrust']:['dbite','burst','double','rapid','heavy','crush','throat','down','knock','chop','thrust','pierce'];
 for(const sk of skOrder){
  if(!(A.w.sk||[]).includes(sk))continue;
  const S=SKILL[sk];if(!S||S.prep)continue;
  if(S.per==='fight'&&((p.skUsed&&p.skUsed[sk])||0)>=(S.uses||1))continue;
  const n0=S.shots||1;
  if(A.base.kind==='gun'&&(A.g.mag||0)<n0)continue;
  if(A.base.kind==='ranged'&&(p.items[A.w.ammo]||0)<n0)continue;
  return {a:'atk',h:pickHand,sk,t:ti};
 }
 if(canDual(p)&&!rA.bash&&!lA.bash)return {a:'dual',t:ti};
 return {a:'atk',h:pickHand,t:ti};
}
`;

async function simulate(seed,{
 maxActions=500,
 faultSeed=null,
 policy='baseline',
 rngMode='engine',
 builds=null,
 diff='normal',
 mode='full',
 startNode='A1',
 goalDay=null,
 goalNode=null,
 arenaLv='A',
 arenaNode='A4',
 arenaSpec=null,
 arenaSetup=null,
 reactionRate=0.7,
 includeTrace=true
}={}){
 const start=performance.now(),errors=[];
 const party=normalizeBuilds(builds);
 const isMp=party.length>1;
 const choose=rng(seed^0x9e3779b9),reaction=rng(seed^0x51ed270b),legacyRandom=rng(seed),cosmetic=rng(seed^0x243f6a88);
 const g=load(undefined,rngMode==='engine'?{
  beforeRun(c){
   c.Math=Object.create(Math);
   c.Math.random=cosmetic;
  }
 }:{});
 if(rngMode!=='engine'){
  g.c.Math=Object.create(Math);
  g.c.Math.random=legacyRandom;
 }
 g.c.crypto={getRandomValues:a=>{for(let i=0;i<a.length;i++)a[i]=seed>>>0;return a}};
 g.c.Date=class extends Date{constructor(...a){super(...(a.length?a:[1795737600000]))}static now(){return 1795737600000}};
 g.c.console={log(){},warn(){},error:(...a)=>errors.push(a.map(String).join(' '))};
 g.c.__qaReaction=()=>reaction()<reactionRate;
 g.c.__qaChoose=()=>choose();
 g.c.setTimeout=()=>0;g.c.clearTimeout=()=>{};

 const run=src=>deadline(vm.runInContext(src,g.c,{timeout:1500}));
 const row={seed,gameSeed:null,status:'PASS',actions:0,result:null,node:null,area:null,death:null,stuck:0,errors:[], ...(includeTrace?{trace:[]}:{})};
 let same=0,last='',fightsEntered=0,roundsTotal=0,inFightPrev=false,lastRoundSeen=0;

 try{
  vm.runInContext(HELPER_SCRIPT,g.c);
  await run(`UI.snd=0;UI.bgm=0;UI.spd=.3;MYPID='p1';ROLE=${JSON.stringify(isMp?'host':'solo')};draw=()=>{};push=()=>{};flush=async()=>{};E=()=>{};out=(t,k)=>LOG.push([String(t),k||'']);showDice=async()=>{};showChapter=async()=>{};encounter=async()=>{};sndW=async()=>0;qte=async()=>__qaReaction();askCode=async()=>'';
   newRun(${JSON.stringify(party)},{diff:${JSON.stringify(diff)},cd:'off'},${JSON.stringify(isMp?'mp':'solo')});`);
  row.gameSeed=await run('G.sd');

  if(mode==='arena'){
   const spec=arenaSpec||{n:2,types:['infected']};
   await run(`G.lv=${JSON.stringify(arenaLv)};G.node=${JSON.stringify(arenaNode)};G.phase='busy';`);
   if(arenaSetup&&typeof arenaSetup==='object'){
    await run(`(()=>{const cfg=${JSON.stringify(arenaSetup)};if(cfg.flags)Object.assign(G.flags,cfg.flags);for(const p of G.players){if(cfg.emptyGuns)for(const g of p.gear)if(g.mag!=null)g.mag=0;for(const [k,q] of Object.entries(cfg.items||{}))addIForce(p,k,q);for(const gid of (cfg.gear||[])){const g=newGear(gid,cfg.emptyGuns?0:(WEAP[gid].mag||0));p.gear.push(g);autoEquip(p,g)}for(const wk of (cfg.wear||[]))if(ITEMS[wk]){addIForce(p,wk,1)}}})()`);
    await run(`(async()=>{for(const p of G.players)for(const wk of ${JSON.stringify((arenaSetup&&arenaSetup.wear)||[])})if(hasI(p,wk))await wearItem(p,wk);for(const p of G.players)autoTools(p)})()`);
   }
   await run(`run(()=>startFight(${JSON.stringify(spec)}))`);
  }else{
   await run(`run(()=>enterNode(${JSON.stringify(startNode)}))`);
  }

  if(faultSeed===seed)await run("doChoice=async()=>{G.phase='node'};fightAct=async()=>{};shopLeave=()=>{};shopReady=async()=>{};advance=async()=>{};");

  for(let i=0;i<maxActions;i++){
   const st=JSON.parse(await run(`JSON.stringify({
    node:G.node,area:G.lv,nodeName:(curNode()||{}).n||G.node,areaName:(LV[G.lv]||{}).n||G.lv,
    phase:G.phase,over:G.over,clock:G.clock,day:dayN(),stp:G.stp,pc:G.pc,
    fight:G.fight&&{round:G.fight.round,turn:G.fight.turn,sneak:G.fight.sneak,sneakBy:G.fight.sneakBy,group:G.fight.group,foes:G.fight.foes.map(x=>[x.hp,x.hid,!!x.charge])},
    players:G.players.map(p=>({pid:p.pid,hp:p.hp,fe:p.fe,inf:p.inf,hun:p.hun,thi:p.thi,down:p.down,dead:p.dead,mad:p.mad,escaped:evacWaiting(p)}))
   })`));
   row.node=st.node;row.area=st.area;row.nodeName=st.nodeName;row.areaName=st.areaName;

   if(st.fight){
    if(!inFightPrev){fightsEntered++;inFightPrev=true;lastRoundSeen=st.fight.round||1;roundsTotal+=1}
    else if((st.fight.round||1)>lastRoundSeen){roundsTotal+=(st.fight.round-lastRoundSeen);lastRoundSeen=st.fight.round}
   }else{inFightPrev=false;lastRoundSeen=0}

   if(st.over){
    row.result=st.over.dead?'death':st.over.end;
    row.death=st.over.dead?{node:st.node,area:st.area,nodeName:st.nodeName,areaName:st.areaName,fire:!!st.over.fire,mad:st.players.every(q=>q.mad||q.dead)&&st.players.some(q=>q.mad),infected:st.players.some(q=>q.inf>=100),text:st.over.text}:null;
    break;
   }
   if(mode==='arena'&&!st.fight){
    const anyEsc=await run('G.players.some(p=>p.evacWounds)');
    row.result=anyEsc?'evacuated':'victory';
    break;
   }
   if(mode==='full'&&!st.fight&&((goalDay!=null&&st.day>=goalDay)||(goalNode!=null&&st.node===goalNode))){
    row.result='goal-reached';
    break;
   }

   const sig=JSON.stringify(st);same=sig===last?same+1:0;last=sig;
   if(same>=12)throw Object.assign(Error('連續 12 個動作狀態沒有變'),{stuck:true});

   let action='';
   if(st.phase==='fight'){
    const actRes=JSON.parse(await run(`(async()=>{
     if(!G.fight)return JSON.stringify({desc:'戰鬥已結束'});
     if(!G.fight.group){await advance();if(!G.fight||G.over||!G.fight.group)return JSON.stringify({desc:'推進敵方回合'})}
     const acts=[];
     const targets=G.fight.sneak===1&&G.fight.sneakBy?[G.fight.sneakBy]:[...G.fight.group];
     for(const pid of targets){
      if(!G.fight||G.over||!G.fight.group||!G.fight.group.includes(pid))break;
      const p=P(pid);if(!p||p.dead||p.down||!teamHere(p))continue;
      await __qaCombatFreeActs(p,${JSON.stringify(policy)});
      if(!G.fight||G.over||!G.fight.group||!G.fight.group.includes(pid))break;
      const mv=__qaCombatDecision(p,${JSON.stringify(policy)});
      acts.push(pid+':'+mv.a+(mv.sk?'/'+mv.sk:mv.csk?'/'+mv.csk:mv.k?'/'+mv.k:''));
      await fightAct(pid,mv);
     }
     return JSON.stringify({desc:acts.join(', ')||'等待戰鬥推進'});
    })()`));
    action='戰鬥 '+actRes.desc;
   }else{
    const prep=JSON.parse(await run(`JSON.stringify(__qaPrepOut(${JSON.stringify(policy)}))`));
    if(prep){
     action=`整備 ${prep.pid}:${prep.kind}${prep.k?' '+prep.k:''}`;
     await run(`run(async()=>{
      const p=P(${JSON.stringify(prep.pid)});
      if(${JSON.stringify(prep.kind)}==='use')await useItem(p,${JSON.stringify(prep.k||null)},${JSON.stringify(prep.to||null)},${JSON.stringify(prep.part||null)});
      else if(${JSON.stringify(prep.kind)}==='revive')await revive(p,${JSON.stringify(prep.to||null)},${JSON.stringify(prep.k||null)});
      else if(${JSON.stringify(prep.kind)}==='soothe')await soothe(p,P(${JSON.stringify(prep.to||null)}));
      else if(${JSON.stringify(prep.kind)}==='repair')await repair(p,${JSON.stringify(prep.k||null)},${JSON.stringify(prep.u)});
      else if(${JSON.stringify(prep.kind)}==='brew')brew(p);
     })`);
    }else if(st.phase==='node'){
     const picked=JSON.parse(await run(`(async()=>{
      const cs=choices();
      if(${JSON.stringify(policy)}!=='baseline'&&xpSplit()&&cs.some(c=>c.solo&&visible(c)&&choiceOk(c))){
       G.votes={};
       for(const v of voters()){
        const idx=cs.findIndex((c,ii)=>c.solo&&visible(c)&&choiceOk(c)&&xpSoloOk(v.pid,ii));
        if(idx>=0)G.votes[v.pid]=idx;
       }
       if(Object.keys(G.votes).length){
        const summary=Object.entries(G.votes).map(([pid,ii])=>pid+'->'+cs[ii].l).join('；');
        G.phase='busy';await run(()=>xpSplitResolve());
        return JSON.stringify({ok:true,action:'分頭 '+summary});
       }
      }
      const idx=__qaChooseNodeIndex(cs,${JSON.stringify(policy)});
      if(idx<0)return JSON.stringify({ok:false});
      const label=cs[idx].l;
      G.phase='busy';await run(()=>doChoice(idx,ctl()[0]));
      return JSON.stringify({ok:true,action:'選項 '+idx+' '+label});
     })()`));
     if(!picked.ok)throw Object.assign(Error('沒有可執行的選項'),{stuck:true});
     action=picked.action;
    }else if(st.phase==='roller'){
     action=await run(`(async()=>{
      const idx=G.pc,c=choices()[idx];
      const el=rollEl(c),pool=el.length?el:ctl();
      const roller=c&&c.k?pool.reduce((a,b)=>(statMod(b,c.k)+checkBonus(b,c.k))>(statMod(a,c.k)+checkBonus(a,c.k))?b:a):pool[0];
      G.phase='busy';
      await run(()=>c.k?doCheck(idx,roller):doPlain(idx,roller));
      return '推派 '+roller.pid+' 檢定 '+(c&&c.l||'');
     })()`);
    }else if(st.phase==='shop'){
     action=await run(`(async()=>{
      if(${JSON.stringify(policy)}!=='baseline'&&G.shop){
       for(const p of ctl()){
        const want=['med','sbandage','bandage','antibiotic','water','bar','ammo9','ammo38','shell','bolt','arrow'];
        for(let si=0;si<G.shop.items.length;si++){
         const it=G.shop.items[si];
         if(it.q>0&&want.includes(it.k)&&(p.items[it.k]||0)<2&&(p.usd||0)>=buyPrice(p,it)&&roomFor(p,it.k)>=1)shopBuy(p,si);
        }
       }
      }
      if(!MP())await run(()=>shopLeave(G.shop&&G.shop.go));
      else for(const q of [...ctl()])if(G.phase==='shop')await run(()=>shopReady(q));
      return '離開商店';
     })()`);
    }else if(st.phase==='gw'){
     action=await run(`(async()=>{
      if(${JSON.stringify(policy)}!=='baseline'&&G.ground&&G.ground.length){
       for(const p of ctl()){
        for(let gi=G.ground.length-1;gi>=0;gi--){
         const x=G.ground[gi];
         if(x&&(x.g?used(p)+2<=cap(p):roomFor(p,x.k)>=1))pickGround(p,gi);
        }
       }
      }
      for(const q of [...ctl()])if(G.phase==='gw')await run(()=>groundGo(q));
      return '離開掉落物';
     })()`);
    }else throw Object.assign(Error('沒有驅動方式的階段：'+st.phase),{stuck:true});
   }

   row.actions++;
   if(includeTrace)row.trace.push({i,node:st.node,phase:st.phase,action});
   if(errors.length)throw Error('引擎回報錯誤：'+errors[0]);
  }

  if(!row.result){
   const final=JSON.parse(await run('JSON.stringify({over:G.over,fight:!!G.fight,evac:G.players.some(p=>p.evacWounds),node:G.node,area:G.lv,nodeName:(curNode()||{}).n||G.node,areaName:(LV[G.lv]||{}).n||G.lv})'));
   row.node=final.node;row.area=final.area;row.nodeName=final.nodeName;row.areaName=final.areaName;
   if(final.over){
    row.result=final.over.dead?'death':final.over.end;
    row.death=final.over.dead?{node:row.node,area:row.area,nodeName:row.nodeName,areaName:row.areaName,fire:!!final.over.fire,mad:!!(await run('G.players.every(q=>q.mad||q.dead)&&G.players.some(q=>q.mad)')),infected:!!(await run('G.players.some(q=>q.inf>=100)')),text:final.over.text}:null;
   }else if(mode==='arena'&&!final.fight){
    row.result=final.evac?'evacuated':'victory';
   }else row.result='action-cap';
  }
  row.metrics=JSON.parse(await run(`(()=>{
   const ps=G.players.map(p=>({pid:p.pid,kind:p.kind,name:p.name,alive:!p.dead,down:!!p.down,mad:!!p.mad,hp:p.hp,max:p.max,fe:p.fe||0,inf:p.inf||0,lv:p.lv||1,kills:p.kills||0,taken:p.taken||0,wounds:woundEntries(p).length}));
   const aliveCount=ps.filter(x=>x.alive).length;
   return JSON.stringify({
    days:dayN(),clock:G.clock||0,levelsVisited:(G.lvSeen||[]).length,
    fights:${fightsEntered},rounds:${roundsTotal},kills:G.kills||0,
    damageTaken:ps.reduce((s,x)=>s+x.taken,0),
    woundsTotal:ps.reduce((s,x)=>s+x.wounds,0),
    aliveCount,partySize:ps.length,allAlive:aliveCount===ps.length,anyAlive:aliveCount>0,
    players:ps
   });
  })()`));
  row.metrics.deathCause=row.death?(row.death.fire?'fire':row.death.infected?'infected':row.death.mad?'mad':'hp'):null;
 }catch(e){
  row.status='FAIL';row.result=e.stuck?'stuck':'error';row.stuck=e.stuck?1:0;row.failure=e.stack||String(e);
  if(!e.stuck&&!errors.length)row.errors.push(row.failure);
 }
 row.errors.push(...errors);
 row.seconds=+((performance.now()-start)/1000).toFixed(4);
 return row;
}

function aggregate(runs){
 const n=runs.length;
 const validRuns=runs.filter(r=>r.status==='PASS');
 const deaths=runs.filter(x=>x.result==='death');
 const locations={},outcomes={},deathCauses={};
 for(const r of runs)outcomes[r.result||'unknown']=(outcomes[r.result||'unknown']||0)+1;
 for(const r of deaths){
  const k=r.death.area+'/'+r.death.node;
  locations[k]=(locations[k]||0)+1;
  const c=(r.metrics&&r.metrics.deathCause)||(r.death.fire?'fire':r.death.infected?'infected':r.death.mad?'mad':'hp');
  deathCauses[c]=(deathCauses[c]||0)+1;
 }
 const vn=validRuns.length;
 const nonDeaths=validRuns.filter(r=>r.result!=='death').length;
 const victories=validRuns.filter(r=>r.result==='victory'||(r.result&&!['death','action-cap','evacuated','stuck','error'].includes(r.result))).length;
 const allAliveN=validRuns.filter(r=>r.metrics&&r.metrics.allAlive).length;

 return {
  seeds:n,
  validSeeds:vn,
  deaths:deaths.length,
  deathRate:n?+(deaths.length/n).toFixed(4):null,
  deathRateCI95:wilsonCI(deaths.length,vn||n),
  nonDeathRate:vn?+(nonDeaths/vn).toFixed(4):null,
  nonDeathRateCI95:wilsonCI(nonDeaths,vn),
  victoryOrClearRate:vn?+(victories/vn).toFixed(4):null,
  victoryOrClearCI95:wilsonCI(victories,vn),
  allAliveRate:vn?+(allAliveN/vn).toFixed(4):null,
  averageSurvivalActions:n?+(runs.reduce((s,r)=>s+r.actions,0)/n).toFixed(2):null,
  capped:runs.filter(r=>r.result==='action-cap').length,
  outcomes,
  deathCauses,
  deathLocations:locations,
  distributions:{
   actions:quantiles(validRuns.map(r=>r.actions)),
   days:quantiles(validRuns.map(r=>r.metrics&&r.metrics.days)),
   kills:quantiles(validRuns.map(r=>r.metrics&&r.metrics.kills)),
   damageTaken:quantiles(validRuns.map(r=>r.metrics&&r.metrics.damageTaken)),
   rounds:quantiles(validRuns.map(r=>r.metrics&&r.metrics.rounds)),
   woundsTotal:quantiles(validRuns.map(r=>r.metrics&&r.metrics.woundsTotal))
  },
  stuck:runs.reduce((s,r)=>s+r.stuck,0),
  errors:runs.reduce((s,r)=>s+r.errors.length,0),
  failedSeeds:runs.filter(r=>r.status!=='PASS').map(r=>r.seed)
 };
}

module.exports={simulate,aggregate,rng,wilsonCI,quantiles,normalizeBuilds};
