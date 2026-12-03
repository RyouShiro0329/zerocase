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

function pairedBootstrapCI(diffs,{samples=2000,seed=20261129,digits=4}={}){
 const a=diffs.filter(Number.isFinite);
 const n=a.length;
 if(!n)return {n:0,mean:null,ci95:[null,null],p10:null,p50:null,p90:null};
 const q=quantiles(a);
 const mean=+(a.reduce((s,x)=>s+x,0)/n).toFixed(digits);
 if(n===1)return {n,mean,ci95:[mean,mean],p10:q.p10,p50:q.p50,p90:q.p90};
 const r=rng(seed>>>0);
 const means=new Float64Array(samples);
 for(let b=0;b<samples;b++){
  let sum=0;
  for(let i=0;i<n;i++)sum+=a[Math.floor(r()*n)];
  means[b]=sum/n;
 }
 means.sort();
 const pickP=p=>{const idx=(samples-1)*p,lo=Math.floor(idx),hi=Math.ceil(idx);return +(means[lo]+(means[hi]-means[lo])*(idx-lo)).toFixed(digits)};
 return {n,mean,ci95:[pickP(0.025),pickP(0.975)],p10:q.p10,p50:q.p50,p90:q.p90};
}

const POLICY_VERSION='qa10-policy-v3';
const TRACE_RING_MAX=40;
const VALID_STATIC_OUTCOMES=new Set(['arena-victory','evacuated','death','goal-reached','action-cap']);
const INVALID_STATIC_OUTCOMES=new Set(['stuck','error','unknown']);
const CLEAR_ENDINGS=new Set(['ending:END_evac','ending:END_evac_split','ending:END_heli']);
const SIM_ALLOWED_OPTS=new Set([
 'maxActions','faultSeed','policy','rngMode','builds','diff','mode',
 'startNode','goalDay','goalNode','arenaLv','arenaNode','arenaSpec','arenaSetup',
 'reactionRate','qteKeyP','lockGear','initialWear','includeTrace',
 'htmlPath','onStep'/* 技術債第 3 步重播比對：指定 index.html、每個動作後回呼（不影響模擬本身） */,
 'onReady'/* 技術債第 4 步量測：開局後、進起點前回呼一次（裝記錄用的鉤子，不影響模擬本身） */
]);

function normalizeBuilds(builds){
 if(builds==null)return [{kind:'maggie',pid:'p1',name:'種子模擬'}];
 if(!Array.isArray(builds))throw Error('builds 必須是陣列');
 if(builds.length<1||builds.length>8)throw Error('隊伍人數必須在 1～8 人之間（收到 '+builds.length+' 人）');
 const seenPids=new Set();
 return builds.map((b,i)=>{
  if(typeof b!=='string'&&(!b||typeof b!=='object'||Array.isArray(b)))throw Error('隊員設定格式錯誤（索引 '+i+'）');
  const item=typeof b==='string'?{kind:b}:{...b};
  const kind=typeof item.kind==='string'?item.kind.trim():'';
  if(!kind)throw Error('隊員設定缺少角色類型 kind（索引 '+i+'）');
  const pid=String(item.pid||('p'+(i+1))).trim();
  if(!pid||seenPids.has(pid))throw Error('隊員 pid 重複或無效：'+pid);
  seenPids.add(pid);
  return {
   ...item,
   kind,
   pid,
   name:item.name||('隊員'+(i+1))
  };
 });
}

function classifyOutcome(r){
 const raw=r&&typeof r.result==='string'?r.result:'';
 const known=VALID_STATIC_OUTCOMES.has(raw)||INVALID_STATIC_OUTCOMES.has(raw)||/^ending:[A-Za-z0-9_]+$/.test(raw);
 if(!known)return 'unknown';
 if((!r||r.status!=='PASS')&&!INVALID_STATIC_OUTCOMES.has(raw))return 'unknown';
 return raw;
}

function isVictoryOutcome(r,oc=classifyOutcome(r)){
 if(oc==='arena-victory')return true;
 if(oc.startsWith('ending:'))return typeof r?.endingClear==='boolean'?r.endingClear:CLEAR_ENDINGS.has(oc);
 return false;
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
  const soother=active.find(p=>p!==madOne&&(skLeft(p,'j_triage')||skLeft(p,'soothe')));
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
  // 4. 自動穿戴較好防具（lockGear 開啟時鎖定不自動換防具）與裝備較好武器、補齊特殊欄
  if(!globalThis.__qaLockGear){
   for(const k of Object.keys(p.items)){
    const it=ITEMS[k];
    if(!it||it.t!=='wear'||!(p.items[k]>0))continue;
    const s=it.slot||'body',cur=p.eq&&p.eq[s]?ITEMS[p.eq[s].k]:null;
    if(!cur||(it.armor||0)>(cur.armor||0)){return {kind:'use',pid:p.pid,k}}
   }
  }
  autoTools(p);
  if(!handW(p,'R').g&&p.gear.some(g=>!g.drop)){
   const best=p.gear.filter(g=>!g.drop).sort((a,b)=>((WEAP[b.id].dd||[1,2])[1]-(WEAP[a.id].dd||[1,2])[1]))[0];
   if(best)equip(p,best.u,'R');
  }
  // 5. 處理開放傷勢或骨折（含臨床處置）
  const wParts=woundEntries(p);
  if(skLeft(p,'j_triage')&&(p.bleed>0||wParts.some(([,w])=>w.open&&!w.dressed)||p.fe>=55)){
   return {kind:'soothe',pid:p.pid,to:p.pid};
  }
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
  if(p.fe>=55&&skLeft(p,'soothe'))return {kind:'soothe',pid:p.pid,to:p.pid};
  if(p.fe>=50){const k=have(['photo','sedative','cigarette','whiskey','coffee']);if(k&&(!ITEMS[k].needs||itemReady(p,ITEMS[k].needs)))return {kind:'use',pid:p.pid,k}}
  if(p.inf>=38){const k=have(['antibiotic','iodine','alcohol']);if(k)return {kind:'use',pid:p.pid,k}}
  if(p.thi<=4){const k=have(['water','cola','coffee','mre']);if(k)return {kind:'use',pid:p.pid,k}}
  if(p.hun<=4){const k=have(['mre','noodle','bar','cookie','chips','nuts']);if(k)return {kind:'use',pid:p.pid,k}}
  // 7. 修理快壞的主武器或卡彈槍械、調配與探索主動技能
  const rg=handW(p,'R').g;
  if(rg){
   const rw=WEAP[rg.id];
   if(rw.kind==='gun'&&rg.jam&&hasI(p,'gunoil'))return {kind:'repair',pid:p.pid,k:'gunoil',u:rg.u};
   if(rw.kind==='melee'&&rg.dur!=null&&rg.dur<=Math.ceil(rw.dur*.35)){
    const fk=['repairkit','whetstone','superglue'].find(k=>hasI(p,k)&&fixOk(ITEMS[k],rw,rg));
    if(fk)return {kind:'repair',pid:p.pid,k:fk,u:rg.u};
   }
  }
  const bsk=skLeft(p,'j_synth')?'j_synth':skLeft(p,'brew')?'brew':null;
  if(bsk){
   if(bsk==='j_synth'&&p.hp<p.max*.78&&hasI(p,'bandage')&&['iodine','painkiller'].some(k=>hasI(p,k)))return {kind:'brew',pid:p.pid,mode:'med'};
   if(hasI(p,'lighter')&&['fuel','alcohol','whiskey'].some(k=>hasI(p,k)))return {kind:'brew',pid:p.pid,mode:'molotov'};
   if((p.hp<p.max*.85||p.bleed>0||p.inf>=25)&&['alcohol','whiskey'].some(k=>hasI(p,k)))return {kind:'brew',pid:p.pid,mode:'sbandage'};
  }
  if(G.phase==='node'&&G.ev==null){
   if(skLeft(p,'sense')&&((G.alarm||0)>=2||G.senseLv!==G.levels))return {kind:'esense',pid:p.pid};
   if(skLeft(p,'search')&&p.hun>=4&&p.thi>=4&&(p.fat||0)<=5&&used(p)<cap(p))return {kind:'esearch',pid:p.pid};
  }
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
 if(p.kind==='maggie'&&rhyOf(p)>=3&&!p.counter&&aliveF().length)await fightAct(p.pid,{a:'counter'});/* 麥琪：三層才架反制，兩層留給連環重拳 */
 if(p.kind==='liao'&&!p.actUsed&&!p.brace){const A=handAtk(p,'R');if(A.w.kind==='gun'&&!A.bash)await fightAct(p.pid,{a:'brace'})}
 if(skLeft(p,'grit')&&(p.hp<=p.max-3||woundEntries(p).length>0))await fightAct(p.pid,{a:'csk',id:'grit'});
 if(skLeft(p,'patch')){
  const g=['R','L'].map(h=>handW(p,h).g).find(x=>x&&x.dur!=null&&x.dur<=Math.ceil(WEAP[x.id].dur*.5));
  const arm=EQS.some(sl=>p.eq&&p.eq[sl]&&ITEMS[p.eq[sl].k].dur&&p.eq[sl].dur<=Math.ceil(ITEMS[p.eq[sl].k].dur*.5));
  if(g||arm)await fightAct(p.pid,{a:'csk',id:'patch'});
 }
 if(skLeft(p,'sense'))await fightAct(p.pid,{a:'csk',id:'sense'});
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
 const madAlly=able().find(q=>q!==p&&q.mad);
 if(madAlly&&(skLeft(p,'j_triage')||skLeft(p,'soothe')))return {a:'csk',id:skLeft(p,'j_triage')?'j_triage':'soothe',to:madAlly.pid};
 if(p.hp<=p.max*(policy==='conservative'?.45:.3)){
  const hk=['med','surgkit','sbandage','bandage'].find(k=>hasI(p,k));
  if(hk)return {a:'use',k:hk};
  if(skLeft(p,'aid'))return {a:'csk',id:'aid',to:p.pid};
 }
 // 2. 保守策略撤離判斷（急退即使被抓住仍可發動）
 if(policy==='conservative'&&!F.noflee&&(p.hp<=p.max*.32||(aliveF().length>=ctl().length+3&&p.hp<=p.max*.55))){
  if(!p.held&&skLeft(p,'evacroute'))return {a:'flee',csk:'evacroute'};
  if(skLeft(p,'retreat'))return {a:'flee',csk:'retreat'};
  if(!p.held)return {a:'flee'};
 }
 if(p.held&&p.hp<=p.max*.6)return {a:'free'};
 // 3. 若場上只剩隱藏敵人（獵食者／狙擊手），先搜尋
 if(!aliveF().length&&F.foes.some(f=>f.hid&&f.hp>0&&!f.dead))return {a:'spot'};
 // 4. 針對可見蓄力預告（f.charge）採掩蔽／格擋／戒備架勢
 const incoming=aliveF().find(f=>f.charge&&(f.charge.all||f.charge.to===p.pid||(f.charge.ts||[]).includes(p.pid))&&f.hp>4);
 if(incoming&&p.hp<=p.max*(policy==='conservative'?.8:.55)){
  const mv=incoming.charge.m||{};
  if((mv.rng||mv.gun||mv.cover||mv.n==='丟擲囊泡')&&!F.nocover)return {a:'cover'};
  if(!mv.rng&&!mv.flame)return (p.skill==='j_patrol'||p.skill==='guardian')?{a:'csk',id:p.skill}:{a:'block'};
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
 // 7. 醫療／掩護／安撫／控制類角色技能
 const hurtAlly=ctl().find(q=>(q.bleed>0&&q.hp<q.max*.7)||q.hp<q.max*.5);
 if(hurtAlly&&skLeft(p,'aid'))return {a:'csk',id:'aid',to:hurtAlly.pid};
 if(skLeft(p,'j_triage')){
  const tAlly=ctl().find(q=>(q.bleed>0&&q.hp<q.max*.8)||q.fe>=65);
  if(tAlly)return {a:'csk',id:'j_triage',to:tAlly.pid};
 }
 if(skLeft(p,'soothe')){
  const sAlly=ctl().find(q=>q.fe>=75);
  if(sAlly)return {a:'csk',id:'soothe',to:sAlly.pid};
 }
 if(p.skill==='j_patrol'||p.skill==='guardian'){
  const frailAlly=able().find(q=>q!==p&&!q.mad&&q.covering!==p.pid&&q.hp<=q.max*.55&&p.hp>=p.max*.5&&aliveF().some(f=>f.charge&&!f.charge.all&&!(f.charge.m&&f.charge.m.snipe)&&(f.charge.to===q.pid||(f.charge.ts||[]).includes(q.pid))));
  if(frailAlly)return {a:'csk',id:p.skill,to:frailAlly.pid};
 }
 if(skLeft(p,'awe')&&ti!=null&&!numbF(F.foes[ti])&&!F.foes[ti].stun&&F.foes[ti].hp>8)return {a:'csk',id:'awe',t:ti};
 // 8. 選擇最佳攻擊手別與角色／武器攻擊技能
 const rA=handAtk(p,'R'),lA=handAtk(p,'L');
 const pickHand=(!rA.bash||lA.bash||!lA.g)?'R':'L';
 const A=pickHand==='R'?rA:lA;
 if(p.kind==='maggie'&&A.g&&A.g.id==='knuckles'&&ti!=null){
  const inc=aliveF().find(f=>f.charge&&(f.charge.all||f.charge.to===p.pid||(f.charge.ts||[]).includes(p.pid)));
  if(rhyOf(p)>=2&&A.g.dur>=2&&F.foes[ti].hp>=7)return {a:'atk',h:pickHand,sk:'m_flurry',t:ti};
  if(inc&&rhyOf(p)>=2&&A.g.dur>=1)return {a:'atk',h:pickHand,sk:'m_break',t:inc.id};
 }
 const C=p.skill&&cskDef(p.skill);
 if(C&&C.atk&&skLeft(p,p.skill)&&cskOk(C,A)){
  const n0=C.shots||1;
  const ammoOk=A.base.kind==='gun'?(A.g.mag||0)>=n0:A.base.kind==='ranged'?(p.items[A.w.ammo]||0)>=n0&&(!A.base.cock||A.g.cocked):true;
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

const ENGINE_HOOKS_SCRIPT=`
const __qaTerm={fightsEnded:0,evacuations:0,lastFightExit:null,gameOvers:0,fireEndings:0,endings:[],overReason:null};
const __qaTel={
 rawFoeDamage:0,combatHpLost:0,combatOverkill:0,shieldAbsorbed:0,
 envDamage:0,envHpLost:0,envOverkill:0,armorWearHits:0,armorBroken:0,
 qte:{attempts:0,keys:0,passed:0,failed:0},
 byPid:{}
};
function __qaEnsurePid(pid){
 if(!__qaTel.byPid[pid])__qaTel.byPid[pid]={rawFoeDamage:0,combatHpLost:0,combatOverkill:0,shieldAbsorbed:0,envDamage:0,envHpLost:0,envOverkill:0,armorWearHits:0,armorBroken:0};
 return __qaTel.byPid[pid];
}
globalThis.__qaTerm=__qaTerm;
globalThis.__qaTel=__qaTel;
globalThis.__qaLockGear=false;
{
 let __curTargetPid=null;
 const _ef=endFight,_fe=finishEvacuation,_go=gameOver,_fire=fireEnding,_end=ending;
 endFight=async function(...a){__qaTerm.fightsEnded++;__qaTerm.lastFightExit='endFight';return await _ef.apply(this,a)};
 finishEvacuation=async function(actor,route,...rest){__qaTerm.evacuations++;__qaTerm.lastFightExit=route?'evacuate-route':'evacuate-flee';return await _fe.call(this,actor,route,...rest)};
 gameOver=async function(...a){const had=!!G.over;const r=await _go.apply(this,a);if(!had&&G.over){__qaTerm.gameOvers++;__qaTerm.overReason='gameOver'}return r};
 fireEnding=async function(...a){const had=!!G.over;const r=await _fire.apply(this,a);if(!had&&G.over){__qaTerm.fireEndings++;__qaTerm.overReason='fireEnding'}return r};
 ending=async function(key,...rest){const e=END[key];const tr=!!(e&&e.next&&N[e.next]);const r=await _end.call(this,key,...rest);if(!tr&&G.over&&!G.over.dead){__qaTerm.endings.push(key);__qaTerm.overReason='ending:'+key}return r};

 const _fh=foeHit,_bh=bigHit,_fd=foeDmg,_hurt=hurt,_hurtP=hurtP,_wh=wearHit,_wi=wearItem;
 foeHit=async function(f,mv,t,hits,...rest){const prev=__curTargetPid;__curTargetPid=t&&t.pid||null;try{return await _fh.call(this,f,mv,t,hits,...rest)}finally{__curTargetPid=prev}};
 bigHit=async function(f,mv,t,part,...rest){const prev=__curTargetPid;__curTargetPid=t&&t.pid||null;try{return await _bh.call(this,f,mv,t,part,...rest)}finally{__curTargetPid=prev}};
 foeDmg=async function(...a){
  const raw=await _fd.apply(this,a);
  if(Number.isFinite(raw)){
   __qaTel.rawFoeDamage+=raw;
   if(__curTargetPid)__qaEnsurePid(__curTargetPid).rawFoeDamage+=raw;
  }
  return raw;
 };
 hurt=function(t,d,txt,...rest){
  const hp0=Math.max(0,(t&&t.hp)||0);
  const sh0=(t&&shdOn(t))?(t.shd||0):0;
  const res=_hurt.call(this,t,d,txt,...rest);
  if(t&&t.pid&&Number.isFinite(d)&&d>0){
   const sh1=t.shd||0;
   const shAb=Math.max(0,sh0-sh1);
   const rem=Math.max(0,d-shAb);
   const hp1=Math.max(0,t.hp||0);
   const actual=Math.max(0,hp0-hp1);
   const over=Math.max(0,rem-actual);
   const rec=__qaEnsurePid(t.pid);
   __qaTel.shieldAbsorbed+=shAb;rec.shieldAbsorbed+=shAb;
   __qaTel.combatHpLost+=actual;rec.combatHpLost+=actual;
   __qaTel.combatOverkill+=over;rec.combatOverkill+=over;
  }
  return res;
 };
 hurtP=function(p,d,why,...rest){
  const hp0=Math.max(0,(p&&p.hp)||0);
  const res=_hurtP.call(this,p,d,why,...rest);
  if(p&&p.pid&&Number.isFinite(d)&&d>0){
   const hp1=Math.max(0,p.hp||0);
   const actual=Math.max(0,hp0-hp1);
   const over=Math.max(0,d-actual);
   const rec=__qaEnsurePid(p.pid);
   __qaTel.envDamage+=d;rec.envDamage+=d;
   __qaTel.envHpLost+=actual;rec.envHpLost+=actual;
   __qaTel.envOverkill+=over;rec.envOverkill+=over;
  }
  return res;
 };
 wearHit=function(t,human,...rest){
  const eq0=t?Object.values(p_eq(t)).filter(e=>e&&ITEMS[e.k]&&ITEMS[e.k].dur):[];
  const dur0=eq0.reduce((s,e)=>s+(e.dur||0),0),cnt0=eq0.length;
  const res=_wh.call(this,t,human,...rest);
  if(t&&t.pid){
   const eq1=Object.values(p_eq(t)).filter(e=>e&&ITEMS[e.k]&&ITEMS[e.k].dur);
   const dur1=eq1.reduce((s,e)=>s+(e.dur||0),0),cnt1=eq1.length;
   if(dur0>dur1||cnt0>cnt1){
    const rec=__qaEnsurePid(t.pid);
    __qaTel.armorWearHits++;rec.armorWearHits++;
    if(cnt0>cnt1){const br=cnt0-cnt1;__qaTel.armorBroken+=br;rec.armorBroken+=br}
   }
  }
  return res;
 };
 wearItem=async function(p,k,...rest){
  if(globalThis.__qaLockGear)return false;
  return await _wi.call(this,p,k,...rest);
 };
}
/* v0.73.0 麥琪遙測：節奏增減、架勢與反制、專武技能與指虎耐久（只記錄，不改結算） */
globalThis.__qaMag={rhyGain:0,rhyLoss:0,full:0,armed:0,tries:0,ok:0,flurry:0,brk:0,r0:0,r1:0,r2:0,r3:0,knDur0:null};
{
 const _ra=rhyAdd,_ca=counterArm,_ct=counterTry,_at=attack;
 rhyAdd=function(p,n,why){const r=_ra.call(this,p,n,why);if(why!=='cost'){if(r>0){__qaMag.rhyGain+=r;if(p.rhy>=3)__qaMag.full++}else if(r<0)__qaMag.rhyLoss-=r}return r};
 counterArm=function(p){const r=_ca.call(this,p);if(r)__qaMag.armed++;return r};
 counterTry=async function(f,mv,t){const had=!!t.counter;const hp=f.hp;const r=await _ct.call(this,f,mv,t);if(had&&counterElig(f,mv)){__qaMag.tries++;if(r)__qaMag.ok++}return r};
 attack=async function(p,h,sk,...rest){if(isMaggie(p)&&rest[1]!==true)__qaMag['r'+rhyOf(p)]++;if(sk==='m_flurry')__qaMag.flurry++;if(sk==='m_break')__qaMag.brk++;return await _at.call(this,p,h,sk,...rest)};
}
`;

function validateSimOptions(rawOpts){
 if(!rawOpts||typeof rawOpts!=='object'||Array.isArray(rawOpts))throw Error('模擬設定必須是物件');
 for(const k of Object.keys(rawOpts)){
  if(!SIM_ALLOWED_OPTS.has(k))throw Error('未知的模擬參數：'+k);
 }
 if(rawOpts.qteKeyP!=null&&rawOpts.reactionRate!==undefined){
  throw Error('不可同時指定 qteKeyP 與 reactionRate');
 }
 const {
  maxActions=500,
  policy='baseline',
  rngMode='engine',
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
  qteKeyP=null,
  lockGear=false,
  initialWear=null
 }=rawOpts;
 if(!Number.isInteger(maxActions)||maxActions<20||maxActions>10000)throw Error('maxActions 超出允許範圍');
 if(!['baseline','tactical','conservative'].includes(policy))throw Error('未知的 policy：'+policy);
 if(!['engine','legacy'].includes(rngMode))throw Error('未知的 rngMode：'+rngMode);
 if(!['normal','hard','real'].includes(diff))throw Error('未知的難度：'+diff);
 if(!['full','arena'].includes(mode))throw Error('未知的模擬模式：'+mode);
 if(!(Number.isFinite(reactionRate)&&reactionRate>=0&&reactionRate<=1))throw Error('reactionRate 超出 0～1 範圍');
 if(qteKeyP!=null&&!(Number.isFinite(qteKeyP)&&qteKeyP>=0&&qteKeyP<=1))throw Error('qteKeyP 超出 0～1 範圍');
 if(typeof lockGear!=='boolean')throw Error('lockGear 必須為布林值');
 if(initialWear!=null&&(!Array.isArray(initialWear)||initialWear.some(x=>typeof x!=='string'||!x.trim())))throw Error('initialWear 必須為字串陣列');
 if(goalDay!=null&&(!Number.isInteger(goalDay)||goalDay<1||goalDay>365))throw Error('goalDay 必須為正整數');
 if(mode==='full'&&(arenaSpec!=null||arenaSetup!=null||rawOpts.arenaLv!==undefined||rawOpts.arenaNode!==undefined)){
  throw Error('full 模式不可搭配 arena 專屬參數（arenaLv／arenaNode／arenaSpec／arenaSetup）');
 }
 if(mode==='arena'&&(goalDay!=null||goalNode!=null||rawOpts.startNode!==undefined)){
  throw Error('arena 模式不可搭配 full 專屬參數（startNode／goalDay／goalNode）');
 }
 return {maxActions,policy,rngMode,diff,mode,startNode,goalDay,goalNode,arenaLv,arenaNode,arenaSpec,arenaSetup,reactionRate,qteKeyP,lockGear,initialWear};
}

function validateAgainstEngine(c,{party,mode,startNode,goalNode,arenaLv,arenaNode,arenaSpec,arenaSetup,initialWear}){
 const msg=vm.runInContext(`(()=>{
  const party=${JSON.stringify(party)};
  for(const b of party){
   if(b.kind!=='custom'&&!PRESETS[b.kind]&&!GUESTS[b.kind]&&!JOBS[b.kind])return '未知的角色類型：'+b.kind;
   if(b.tal!=null&&!TALENT[b.tal])return '未知的天賦：'+b.tal;
   if(b.sk!=null&&!CSKILL[b.sk])return '未知的角色技能：'+b.sk;
   if(b.st!=null){
    if(typeof b.st!=='object'||Array.isArray(b.st))return '自訂屬性 st 格式錯誤';
    for(const [sk,sv] of Object.entries(b.st))if(!STN[sk]||!Number.isFinite(sv)||sv<0||sv>STAT_MAX)return '非法屬性設定：'+sk;
   }
   if(b.load!=null){
    if(typeof b.load!=='object'||Array.isArray(b.load))return '配裝 load 格式錯誤';
    for(const lk of Object.keys(b.load))if(!LOADOUT[lk])return '未知的初始配裝項目：'+lk;
   }
  }
  for(const wk of ${JSON.stringify(initialWear||[])})if(!ITEMS[wk]||ITEMS[wk].t!=='wear')return 'initialWear 未知防具：'+wk;
  if(${JSON.stringify(mode)}==='full'){
   if(!N[${JSON.stringify(startNode)}])return '未知的起始節點：'+${JSON.stringify(startNode)};
   if(${JSON.stringify(goalNode)}!=null&&!N[${JSON.stringify(goalNode)}])return '未知的目標節點：'+${JSON.stringify(goalNode)};
  }else{
   if(!LV[${JSON.stringify(arenaLv)}])return '未知的區域代號：'+${JSON.stringify(arenaLv)};
   if(!N[${JSON.stringify(arenaNode)}])return '未知的遭遇戰節點：'+${JSON.stringify(arenaNode)};
   const spec=${JSON.stringify(arenaSpec||{n:2,types:['infected']})};
   if(!spec||typeof spec!=='object')return 'arenaSpec 格式錯誤';
   if(spec.n!=null&&(!Number.isInteger(spec.n)||spec.n<1||spec.n>20))return 'arenaSpec.n 超出範圍';
   if(spec.types!=null){
    if(!Array.isArray(spec.types)||!spec.types.length)return 'arenaSpec.types 不可為空';
    for(const fk of spec.types)if(!FOES[fk])return '未知的敵人代號：'+fk;
   }
   const setup=${JSON.stringify(arenaSetup)};
   if(setup!=null){
    if(typeof setup!=='object'||Array.isArray(setup))return 'arenaSetup 格式錯誤';
    for(const ik of Object.keys(setup.items||{}))if(!ITEMS[ik])return 'arenaSetup 未知道具：'+ik;
    for(const gk of (setup.gear||[]))if(!WEAP[gk])return 'arenaSetup 未知武器：'+gk;
    for(const wk of (setup.wear||[]))if(!ITEMS[wk]||ITEMS[wk].t!=='wear')return 'arenaSetup 未知防具：'+wk;
   }
  }
  return '';
 })()`,c);
 if(msg)throw Error(msg);
}

async function simulate(seed,rawOpts={}){
 if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error('種子超出允許範圍：'+seed);
 const {
  maxActions,policy,rngMode,diff,mode,startNode,goalDay,goalNode,arenaLv,arenaNode,arenaSpec,arenaSetup,reactionRate,qteKeyP,lockGear,initialWear
 }=validateSimOptions(rawOpts);
 const faultSeed=rawOpts.faultSeed??null;
 const includeTrace=rawOpts.includeTrace!==undefined?!!rawOpts.includeTrace:true;
 const party=normalizeBuilds(rawOpts.builds);
 const isMp=party.length>1;
 const start=performance.now(),errors=[];
 const choose=rng(seed^0x9e3779b9),reaction=rng(seed^0x51ed270b),legacyRandom=rng(seed),cosmetic=rng(seed^0x243f6a88);
 const htmlPath=rawOpts.htmlPath??undefined,onStep=typeof rawOpts.onStep==='function'?rawOpts.onStep:null;
 const onReady=typeof rawOpts.onReady==='function'?rawOpts.onReady:null;
 const g=load(htmlPath,{
  ...(rngMode==='engine'?{
   beforeRun(c){
    c.Math=Object.create(Math);
    c.Math.random=cosmetic;
   }
  }:{}),
  afterCompile(c){
   vm.runInContext(ENGINE_HOOKS_SCRIPT,c);
  }
 });
 validateAgainstEngine(g.c,{party,mode,startNode,goalNode,arenaLv,arenaNode,arenaSpec,arenaSetup,initialWear});
 if(rngMode!=='engine'){
  g.c.Math=Object.create(Math);
  g.c.Math.random=legacyRandom;
 }
 g.c.crypto={getRandomValues:a=>{for(let i=0;i<a.length;i++)a[i]=seed>>>0;return a}};
 g.c.Date=class extends Date{constructor(...a){super(...(a.length?a:[1795737600000]))}static now(){return 1795737600000}};
 g.c.console={log(){},warn(){},error:(...a)=>errors.push(a.map(String).join(' '))};
 g.c.__qaReaction=()=>reaction()<reactionRate;
 g.c.__qaKeyRoll=()=>reaction()<qteKeyP;
 g.c.__qaChoose=()=>choose();
 g.c.setTimeout=()=>0;g.c.clearTimeout=()=>{};

 const run=src=>deadline(vm.runInContext(src,g.c,{timeout:1500}));
 const row={seed,gameSeed:null,status:'PASS',actions:0,result:null,node:null,area:null,death:null,stuck:0,errors:[], ...(includeTrace?{trace:[]}:{})};
 const ring=new Array(TRACE_RING_MAX);
 let ringTotal=0;
 let same=0,last='',fightsEntered=0,roundsTotal=0,inFightPrev=false,lastRoundSeen=0;

 const resolveOver=async over=>{
  if(over.dead){
   row.result='death';
   row.death={
    node:row.node,area:row.area,nodeName:row.nodeName,areaName:row.areaName,
    fire:!!over.fire,
    mad:!!(await run('G.players.every(q=>q.mad||q.dead)&&G.players.some(q=>q.mad)')),
    infected:!!(await run('G.players.some(q=>q.inf>=100)')),
    text:over.text
   };
   return;
  }
  row.death=null;
  if(typeof over.end==='string'&&over.end){
   row.result='ending:'+over.end;
   row.endingClear=!!(await run(`Boolean(END[${JSON.stringify(over.end)}]&&END[${JSON.stringify(over.end)}].final&&!END[${JSON.stringify(over.end)}].bad)`));
  }else{
   row.status='FAIL';
   row.result='unknown';
   row.errors.push('非死亡終局缺少結局代號');
  }
 };

 const resolveArenaExit=async()=>{
  const exitKind=await run('__qaTerm.lastFightExit');
  if(exitKind==='endFight'){row.result='arena-victory';return}
  if(exitKind==='evacuate-route'||exitKind==='evacuate-flee'){row.result='evacuated';return}
  row.status='FAIL';
  row.result='unknown';
  row.errors.push('固定遭遇戰結束但未經過 endFight／finishEvacuation／gameOver');
 };

 try{
  vm.runInContext(HELPER_SCRIPT,g.c);
  const qteInit=qteKeyP!=null
   ?`qteLocal=async spec=>{const n=(spec&&spec.seq&&spec.seq.length)||3;__qaTel.qte.attempts++;__qaTel.qte.keys+=n;let ok=true;for(let k=0;k<n;k++)if(!__qaKeyRoll()){ok=false;break}if(ok)__qaTel.qte.passed++;else __qaTel.qte.failed++;return ok?'ok':'ng'};E=(ev,payload)=>{if(ev==='q'&&payload&&payload.id)Promise.resolve(qteLocal(payload)).then(r=>qteAns(payload.to,{id:payload.id,r}))};`
   :`E=()=>{};qte=async()=>{__qaTel.qte.attempts++;const ok=__qaReaction();if(ok)__qaTel.qte.passed++;else __qaTel.qte.failed++;return ok};`;
  await run(`UI.snd=0;UI.bgm=0;UI.spd=.3;MYPID='p1';ROLE=${JSON.stringify(isMp?'host':'solo')};draw=()=>{};push=()=>{};flush=async()=>{};out=(t,k)=>LOG.push([String(t),k||'']);showDice=async()=>{};showChapter=async()=>{};encounter=async()=>{};sndW=async()=>0;askCode=async()=>'';${qteInit}
   newRun(${JSON.stringify(party)},{diff:${JSON.stringify(diff)},cd:'off'},${JSON.stringify(isMp?'mp':'solo')});`);
  row.gameSeed=await run('G.sd');
  if(onReady)await onReady(run);

  if(Array.isArray(initialWear)&&initialWear.length){
   await run(`(async()=>{for(const p of G.players)for(const wk of ${JSON.stringify(initialWear)}){addIForce(p,wk,1);await wearItem(p,wk)}for(const p of G.players)autoTools(p)})()`);
  }

  if(mode==='arena'){
   const spec=arenaSpec||{n:2,types:['infected']};
   await run(`G.lv=${JSON.stringify(arenaLv)};G.node=${JSON.stringify(arenaNode)};G.phase='busy';`);
   if(arenaSetup&&typeof arenaSetup==='object'){
    await run(`(()=>{const cfg=${JSON.stringify(arenaSetup)};if(cfg.flags)Object.assign(G.flags,cfg.flags);for(const p of G.players){if(cfg.emptyGuns)for(const g of p.gear)if(g.mag!=null)g.mag=0;for(const [k,q] of Object.entries(cfg.items||{}))addIForce(p,k,q);for(const gid of (cfg.dropGear||[]))for(const g of p.gear.filter(x=>x.id===gid))rmGear(p,g.u);for(const gid of (cfg.gear||[])){const g=newGear(gid,cfg.emptyGuns?0:(WEAP[gid].mag||0));p.gear.push(g);autoEquip(p,g)}for(const wk of (cfg.wear||[]))if(ITEMS[wk]){addIForce(p,wk,1)}}})()`);
    await run(`(async()=>{for(const p of G.players)for(const wk of ${JSON.stringify((arenaSetup&&arenaSetup.wear)||[])})if(hasI(p,wk))await wearItem(p,wk);for(const p of G.players)autoTools(p)})()`);
   }
   if(lockGear)g.c.__qaLockGear=true;
   await run(`run(()=>startFight(${JSON.stringify(spec)}))`);
  }else{
   if(lockGear)g.c.__qaLockGear=true;
   await run(`run(()=>enterNode(${JSON.stringify(startNode)}))`);
  }

  if(faultSeed===seed)await run("doChoice=async()=>{G.phase='node'};fightAct=async()=>{};shopLeave=()=>{};shopReady=async()=>{};advance=async()=>{};");

  // 純閱讀確認是同一個行動的收尾：仍逐步記錄、驗證，但不吃掉原本的行動覆蓋額度。
  // 一個行動最多新增一次確認；保留兩倍硬上限與原本的卡死偵測。
  for(let i=0,usedActions=0;i<maxActions*2;i++){
   const st=JSON.parse(await run(`JSON.stringify({
    node:G.node,area:G.lv,nodeName:(curNode()||{}).n||G.node,areaName:(LV[G.lv]||{}).n||G.lv,
    phase:G.phase,over:G.over,clock:G.clock,day:dayN(),stp:G.stp,pc:G.pc,
    fight:G.fight&&{round:G.fight.round,turn:G.fight.turn,sneak:G.fight.sneak,sneakBy:G.fight.sneakBy,group:G.fight.group,foes:G.fight.foes.map(x=>[x.hp,x.hid,!!x.charge])},
    players:G.players.map(p=>({pid:p.pid,hp:p.hp,fe:p.fe,inf:p.inf,hun:p.hun,thi:p.thi,down:p.down,dead:p.dead,mad:p.mad,escaped:evacWaiting(p)}))
   })`));
   const reading=st.phase==='gw'&&!!(await run('G.gw&&G.gw.reading'));
   if(usedActions>=maxActions&&!reading)break;
   row.node=st.node;row.area=st.area;row.nodeName=st.nodeName;row.areaName=st.areaName;

   if(st.fight){
    if(!inFightPrev){fightsEntered++;inFightPrev=true;lastRoundSeen=st.fight.round||1;roundsTotal+=1}
    else if((st.fight.round||1)>lastRoundSeen){roundsTotal+=(st.fight.round-lastRoundSeen);lastRoundSeen=st.fight.round}
   }else{inFightPrev=false;lastRoundSeen=0}

   if(st.over){
    await resolveOver(st.over);
    break;
   }
   if(mode==='arena'&&!st.fight){
    await resolveArenaExit();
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
    const prep=reading?null:JSON.parse(await run(`JSON.stringify(__qaPrepOut(${JSON.stringify(policy)}))`));
    if(prep){
     action=`整備 ${prep.pid}:${prep.kind}${prep.k?' '+prep.k:prep.mode?' '+prep.mode:''}`;
     await run(`run(async()=>{
      const p=P(${JSON.stringify(prep.pid)});
      if(${JSON.stringify(prep.kind)}==='use')await useItem(p,${JSON.stringify(prep.k||null)},${JSON.stringify(prep.to||null)},${JSON.stringify(prep.part||null)});
      else if(${JSON.stringify(prep.kind)}==='revive')await revive(p,${JSON.stringify(prep.to||null)},${JSON.stringify(prep.k||null)});
      else if(${JSON.stringify(prep.kind)}==='soothe')await soothe(p,P(${JSON.stringify(prep.to||null)}));
      else if(${JSON.stringify(prep.kind)}==='repair')await repair(p,${JSON.stringify(prep.k||null)},${JSON.stringify(prep.u)});
      else if(${JSON.stringify(prep.kind)}==='brew')brew(p,${JSON.stringify(prep.mode||'molotov')});
      else if(${JSON.stringify(prep.kind)}==='esense')exploreSense(p);
      else if(${JSON.stringify(prep.kind)}==='esearch')await exploreSearch(p);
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
   if(!reading)usedActions++;
   const stepEntry={i,node:st.node,phase:st.phase,action,...(reading?{reading:true}:{})};
   ring[ringTotal%TRACE_RING_MAX]=stepEntry;
   ringTotal++;
   if(includeTrace)row.trace.push(stepEntry);
   if(onStep)await onStep(i,stepEntry,run);
   if(errors.length)throw Error('引擎回報錯誤：'+errors[0]);
  }

  if(!row.result){
   const final=JSON.parse(await run('JSON.stringify({over:G.over,fight:!!G.fight,node:G.node,area:G.lv,nodeName:(curNode()||{}).n||G.node,areaName:(LV[G.lv]||{}).n||G.lv})'));
   row.node=final.node;row.area=final.area;row.nodeName=final.nodeName;row.areaName=final.areaName;
   if(final.over){
    await resolveOver(final.over);
   }else if(mode==='arena'&&!final.fight){
    await resolveArenaExit();
   }else row.result='action-cap';
  }
  row.metrics=JSON.parse(await run(`(()=>{
   const ps=G.players.map(p=>{
    const rec=__qaTel.byPid[p.pid]||{rawFoeDamage:0,combatHpLost:0,combatOverkill:0,shieldAbsorbed:0,envDamage:0,envHpLost:0,envOverkill:0,armorWearHits:0,armorBroken:0};
    return {
     pid:p.pid,kind:p.kind,name:p.name,alive:!p.dead,down:!!p.down,mad:!!p.mad,
     hp:p.hp,max:p.max,fe:p.fe||0,inf:p.inf||0,lv:p.lv||1,kills:p.kills||0,taken:p.taken||0,
     armor:armorOf(p),wounds:woundEntries(p).length,
     kn:(()=>{const g=p.gear.find(x=>x.id==='knuckles');return g?g.dur:p.kind==='maggie'?0:null})(),
     telemetry:{
      ...rec,
      actualHpLost:rec.combatHpLost+rec.envHpLost,
      overkill:rec.combatOverkill+rec.envOverkill
     }
    };
   });
   const aliveCount=ps.filter(x=>x.alive).length;
   const t=__qaTel;
   return JSON.stringify({
    days:dayN(),clock:G.clock||0,levelsVisited:(G.lvSeen||[]).length,
    fights:${fightsEntered},rounds:${roundsTotal},kills:G.kills||0,
    damageTaken:ps.reduce((s,x)=>s+x.taken,0),
    woundsTotal:ps.reduce((s,x)=>s+x.wounds,0),
    aliveCount,partySize:ps.length,allAlive:aliveCount===ps.length,anyAlive:aliveCount>0,
    telemetry:{
     rawFoeDamage:t.rawFoeDamage,
     combatHpLost:t.combatHpLost,
     combatOverkill:t.combatOverkill,
     shieldAbsorbed:t.shieldAbsorbed,
     envDamage:t.envDamage,
     envHpLost:t.envHpLost,
     envOverkill:t.envOverkill,
     actualHpLost:t.combatHpLost+t.envHpLost,
     overkill:t.combatOverkill+t.envOverkill,
     armorWearHits:t.armorWearHits,
     armorBroken:t.armorBroken,
     qte:t.qte
    },
    maggie:globalThis.__qaMag,
    players:ps
   });
  })()`));
  row.metrics.deathCause=row.death?(row.death.fire?'fire':row.death.infected?'infected':row.death.mad?'mad':'hp'):null;
 }catch(e){
  row.status='FAIL';row.result=e.stuck?'stuck':'error';row.stuck=e.stuck?1:0;row.failure=e.stack||String(e);
  if(!e.stuck&&!errors.length)row.errors.push(row.failure);
 }
 if(!includeTrace&&row.status!=='PASS'){
  row.trace=ringTotal<=TRACE_RING_MAX?ring.slice(0,ringTotal):Array.from({length:TRACE_RING_MAX},(_,k)=>ring[(ringTotal-TRACE_RING_MAX+k)%TRACE_RING_MAX]);
  if(ringTotal>TRACE_RING_MAX)row.traceTruncated=true;
 }
 row.errors.push(...errors);
 row.seconds=+((performance.now()-start)/1000).toFixed(4);
 return row;
}

function aggregate(runs){
 if(!Array.isArray(runs))throw Error('runs 必須是陣列');
 const attempted=runs.length;
 const outcomes={},locations={},deathCauses={};
 const validRuns=[],invalidRuns=[];
 for(const r of runs){
  const oc=classifyOutcome(r);
  outcomes[oc]=(outcomes[oc]||0)+1;
  if(r&&r.status==='PASS'&&!INVALID_STATIC_OUTCOMES.has(oc))validRuns.push({r,oc});
  else invalidRuns.push({r,oc});
 }
 const vn=validRuns.length,inv=invalidRuns.length;
 const deaths=validRuns.filter(x=>x.oc==='death').map(x=>x.r);
 for(const r of deaths){
  const k=r.death?(r.death.area+'/'+r.death.node):((r.area||'?')+'/'+(r.node||'?'));
  locations[k]=(locations[k]||0)+1;
  const c=(r.metrics&&r.metrics.deathCause)||(r.death?(r.death.fire?'fire':r.death.infected?'infected':r.death.mad?'mad':'hp'):'hp');
  deathCauses[c]=(deathCauses[c]||0)+1;
 }
 const nonDeaths=vn-deaths.length;
 const victories=validRuns.filter(x=>isVictoryOutcome(x.r,x.oc)).length;
 const evacuated=validRuns.filter(x=>x.oc==='evacuated').length;
 const goalReached=validRuns.filter(x=>x.oc==='goal-reached').length;
 const capped=validRuns.filter(x=>x.oc==='action-cap').length;
 const allAliveN=validRuns.filter(x=>x.r.metrics&&x.r.metrics.allAlive).length;
 const unknown=outcomes.unknown||0;
 const vRows=validRuns.map(x=>x.r);

 return {
  schema:3,
  status:attempted>0&&inv===0&&unknown===0?'PASS':'FAIL',
  counts:{attempted,valid:vn,invalid:inv},
  seeds:attempted,
  validSeeds:vn,
  invalidSeeds:inv,
  unknown,
  deaths:deaths.length,
  deathRate:vn?+(deaths.length/vn).toFixed(4):null,
  deathRateCI95:wilsonCI(deaths.length,vn),
  nonDeathRate:vn?+(nonDeaths/vn).toFixed(4):null,
  nonDeathRateCI95:wilsonCI(nonDeaths,vn),
  victoryOrClearRate:vn?+(victories/vn).toFixed(4):null,
  victoryOrClearCI95:wilsonCI(victories,vn),
  evacuated,
  evacuatedRate:vn?+(evacuated/vn).toFixed(4):null,
  evacuatedCI95:wilsonCI(evacuated,vn),
  goalReached,
  allAliveRate:vn?+(allAliveN/vn).toFixed(4):null,
  averageSurvivalActions:vn?+(vRows.reduce((s,r)=>s+(r.actions||0),0)/vn).toFixed(2):null,
  capped,
  outcomes,
  deathCauses,
  deathLocations:locations,
  distributions:{
   actions:quantiles(vRows.map(r=>r.actions)),
   days:quantiles(vRows.map(r=>r.metrics&&r.metrics.days)),
   kills:quantiles(vRows.map(r=>r.metrics&&r.metrics.kills)),
   damageTaken:quantiles(vRows.map(r=>r.metrics&&r.metrics.damageTaken)),
   actualHpLost:quantiles(vRows.map(r=>r.metrics&&r.metrics.telemetry&&r.metrics.telemetry.actualHpLost)),
   rawFoeDamage:quantiles(vRows.map(r=>r.metrics&&r.metrics.telemetry&&r.metrics.telemetry.rawFoeDamage)),
   shieldAbsorbed:quantiles(vRows.map(r=>r.metrics&&r.metrics.telemetry&&r.metrics.telemetry.shieldAbsorbed)),
   armorWearHits:quantiles(vRows.map(r=>r.metrics&&r.metrics.telemetry&&r.metrics.telemetry.armorWearHits)),
   envHpLost:quantiles(vRows.map(r=>r.metrics&&r.metrics.telemetry&&r.metrics.telemetry.envHpLost)),
   overkill:quantiles(vRows.map(r=>r.metrics&&r.metrics.telemetry&&r.metrics.telemetry.overkill)),
   rounds:quantiles(vRows.map(r=>r.metrics&&r.metrics.rounds)),
   woundsTotal:quantiles(vRows.map(r=>r.metrics&&r.metrics.woundsTotal))
  },
  stuck:runs.reduce((s,r)=>s+(r&&r.stuck?r.stuck:0),0),
  errors:runs.reduce((s,r)=>s+(r&&Array.isArray(r.errors)?r.errors.length:0),0),
  failedSeeds:invalidRuns.map(x=>x.r&&x.r.seed)
 };
}

module.exports={
 simulate,aggregate,rng,wilsonCI,quantiles,pairedBootstrapCI,normalizeBuilds,
 classifyOutcome,isVictoryOutcome,POLICY_VERSION,CLEAR_ENDINGS,TRACE_RING_MAX
};
