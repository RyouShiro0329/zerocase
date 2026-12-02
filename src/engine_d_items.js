/* ================= 物品 ================= */
function doEquip(p,a){const before=handSnapshot(p);
  if(a.u==null){if(a.h){const u=p.hand[a.h];if(u!=null){if(p.hand.R===u)p.hand.R=null;if(p.hand.L===u)p.hand.L=null}}reportHands(p,before);return true}
  const g=gearOf(p,a.u);if(!g||g.drop)return false;equip(p,a.u,a.h==='L'?'L':'R',a.one);reportHands(p,before);return true}
// 使用物品；to 有值時是「替隊友使用」：效果給隊友，醫護加成看使用的人
async function useItem(p,k,to,part){
  const it=ITEMS[k];if(!it||!hasI(p,k))return false;
  const T=to&&to!==p.pid?P(to):p;if(!teamHere(p)||!T||T.dead||T.down||T.away||!teamHere(T))return false;const other=T!==p;
  const eligible=woundTreatParts(T,k);if(part&&part!=='none'&&!eligible.includes(part))return false;const selected=part==='none'?null:part||(eligible.length===1?eligible[0]:null);
  if(it.revive){out('這個要用在倒地的隊友身上。','sys');return false}
  if(it.calm){const t=other&&T.mad?T:!other?able().find(q=>q!==p&&q.mad):null;if(t){takeI(p,k);await sndW(it.snd||'pill',1,900,.6);t.mad=0;setFear(t,70);out(`${nm(p)}按住${nm(t)}，把鎮定劑扎進他的手臂。過了一會兒，笑聲停了。${nm(t)}恢復了意識，但還在「${fstgN(t)}」。`,'good');return true}}
  if(it.t==='wear'){if(other)return false;return wearItem(p,k)}
  if(!['med','food','misc'].includes(it.t))return false;
  if(other&&(k==='photo'||it.t==='misc'))return false;
  if(it.needs&&!itemReady(p,it.needs)){out(hasI(p,it.needs)?`要先把${ITEMS[it.needs].n}裝在特殊欄位。`:`需要${ITEMS[it.needs].n}。`,'sys');return false}
    const who=MP()?nm(p):'你',tw=other?nm(T):who;const pre=other?`${who}替${nm(T)}`:who;
  if(k==='photo'){if(p.photoLv===G.levels){out(`${who}看著照片。這次沒能讓心情好一點。`,'sys');return false}p.photoLv=G.levels}
  else takeI(p,k);
  if(it.t==='food'||it.t==='misc'){await sndW(it.thi>0&&!it.hun?'gulp':'eat',1,800,.8);const ckBonus=it.hun>0&&tr(T,'j_cook')?1:0;T.hun=clamp(T.hun+(it.hun||0)+ckBonus,0,10);T.thi=clamp(T.thi+(it.thi||0),0,10);if(it.fat&&(T.fat||0)>0){T.fat=Math.max(0,T.fat+it.fat);out(`${MP()?nm(T)+'：':''}精神好一點了。`,'good',true)}if(it.leaves)addI(p,it.leaves);if(it.inf){const b0=T.inf;addInf(T,it.inf);if(T.inf>b0)out(`${MP()?nm(T)+'：':''}水裡有一股河泥的腥味。感染 +${T.inf-b0}。`,'dmg',true)}
    out(`${other?`${who}把${it.n}給${nm(T)}，${nm(T)}`:who}${it.verb||(it.thi>0&&!it.hun?'喝了':'吃了')}${other?'':it.n}。${it.hun?`飢餓 ${it.hun+ckBonus>0?'+':''}${it.hun+ckBonus}　`:''}${it.thi?`口渴 ${it.thi>0?'+':''}${it.thi}　`:''}${it.leaves?`　留下一個${ITEMS[it.leaves].n}。`:''}`,'good');if(it.san)relax(T,S2F(it.san));if(ckBonus)relax(T,4,true)}
  else{
    const fa=hasFirstaid(p),k2=fa?1.5:1,k3=tr(p,'medic')&&(k==='surgkit'||k==='antibiotic')?1.5:1,jn=tr(p,'j_nurse');
    if(it.suture){const sure=tr(p,'medic');const c=sure?{ok:true}:await check(p,'INT',11,'縫合傷口');await sndW('heal',1,900,.7);if(c.ok){woundTreat(T,k,selected,p);T.bleed=0;const iv=Math.round(15*k2)+(jn?4:0),hv=4+(other&&fa?2:0);addInf(T,-iv);T.hp=Math.min(T.max,T.hp+hv);out(`${pre}${other?'縫合傷口':'咬著布條，一針一針把傷口縫起來'}。止血，感染 −${iv}，生命 +${hv}。`,'good')}else{addInf(T,-5);T.hp-=1;out(`${who}的手抖得太厲害，針一次次刺歪。${other?nm(T):''}感染 −5，生命 −1。`,'dmg')}}
    else{await sndW(it.snd||'heal',1,1800,.8);const parts=[];
      if(it.stop&&T.bleed){T.bleed=0;parts.push('止住流血')}
      if(it.hp){const v=Math.round(it.hp*k2*k3)+(other&&fa?2:0);p.heal=(p.heal||0)+Math.min(v,T.max-T.hp);T.hp=Math.min(T.max,T.hp+v);parts.push(`生命 +${v}`)}
      if(it.inf||(it.stop&&jn)){const v=Math.round((it.inf||0)*k2*k3)+(it.stop&&jn?4:0);if(v>0){addInf(T,-v);parts.push(`感染 −${v}`);if(it.inf&&T.humus){T.humus=0;parts.push('腐殖物清掉了')}}}
      if(it.san){relax(T,it.calm?30:S2F(it.san),true);parts.push('心裡踏實了一點')}
      if(it.pk){T.pk=it.pk;if(T.frac)parts.push('骨折的痛暫時壓下去了')}
      if(it.frac&&T.frac&&selected!=='arm'){T.frac=0;const w=woundState(T).leg;if(w){w.fixed=true;w.stable=!w.open||w.dressed;w.rest=0}parts.push('骨折固定好了')}
      woundTreat(T,k,selected,p);
      out(`${pre}使用了${it.n}。${other?nm(T)+'：':''}${parts.join('，')||'沒有明顯效果'}。`,'good')}
  }
  await deathCheck();return true;
}
// v0.27.0 道具欄（v0.29.0 特殊欄位）：a.s＝第幾格，a.k＝要裝的道具（沒有 k 就是拿下來）；戰鬥中換要花一回合（走 fightAct）
function toolSet(p,a){if(!Array.isArray(p.tl))autoTools(p);const s=+a.s;if(!(s>=0&&s<TOOLN))return false;
  if(!a.k){const k=p.tl[s];if(!k)return false;p.tl[s]=null;if(used(p)>cap(p)){takeI(p,k);toGround({k,q:1},`${nm(p)}收起${ITEMS[k].n}，但背包放不下`);return true}out(`${MP()?nm(p):'你'}把${ITEMS[k].n}收回背包。`,'sys',true);return true}
  if(!TOOLK.includes(a.k)||!hasI(p,a.k))return false;const j=p.tl.indexOf(a.k);if(j===s)return false;if(j>=0)p.tl[j]=null;const old=p.tl[s];p.tl[s]=a.k;
  out(`${MP()?nm(p):'你'}把${ITEMS[a.k].n}裝在特殊欄位${old&&hasI(p,old)?`，${ITEMS[old].n}收回背包`:''}。`,'sys',true);if(old&&hasI(p,old)&&used(p)>cap(p)){takeI(p,old);toGround({k:old,q:1},`${nm(p)}的背包放不下`)}return true}
// 穿上防具：放進對應的欄位，原本那件收回背包
async function wearItem(p,k){const it=ITEMS[k];if(!it||it.t!=='wear'||!hasI(p,k)||itemLocked(k,p))return false;const s=it.slot||'body';
  takeI(p,k);const old=p.eq[s];if(old)addIForce(p,old.k);p.eq[s]={k,dur:it.dur||0};
  if(k==='gasmask'&&!(p.mf>0)&&hasI(p,'filter')){takeI(p,'filter');p.mf=FILTER_MIN}
  G.flags.disg=acruDisg();G.flags.disgw=G.flags.warn&&G.flags.disg?1:0;
  await sndW('zipper',.8,900,.5);out(`${MP()?nm(p):'你'}${k==='gasmask'?'戴上了':'穿上了'}${it.n}（${SLOTN[s]}）。${it.armor?`受到的傷害 −${it.armor}`:it.wd||''}${k==='gasmask'?`，${mfTxt(p)}`:''}${old?`；換下${ITEMS[old.k].n}`:''}。`,'good');return true}
function unwear(p,s){const e=p.eq[s];if(!e)return false;p.eq[s]=null;const left=addI(p,e.k);G.flags.disg=acruDisg();G.flags.disgw=G.flags.warn&&G.flags.disg?1:0;out(`${nm(p)}從${SLOTN[s]}取下${esc(ITEMS[e.k].n)}，${left?'背包放不下，留在地上':'收回背包'}。`,'sys',true);return true}
// 被打中時，有耐久的防具隨機一件 −1，歸零就壞掉
function wearHit(t,human){const ws=Object.keys(p_eq(t)).filter(s=>t.eq[s]&&ITEMS[t.eq[s].k].dur);if(!ws.length||(tr(t,'bastion')&&RNG()<.35))return;const s=pick(ws);t.eq[s].dur--;if(t.eq[s].dur<=0){out(`${ITEMS[t.eq[s].k].n}被${human?'打':'咬'}爛了。`,'dmg',true);t.eq[s]=null}}
const p_eq=t=>t.eq||{};
// 修理用品能不能修這把武器（背包的「要修哪一把」清單和實際修理共用）。專武照自己的類別修：手提箱、指虎是鈍器，軍刀是刃器
function fixOk(it,w,g){if(!it||!it.fixFor||!w||!g)return false;if(it.fixFor==='gun')return w.kind==='gun';if(w.kind!=='melee'||g.dur==null)return false;
  return it.fixFor==='any'||it.fixFor==='melee'?true:it.fixFor==='blade'?!!w.blade:it.fixFor==='pole'?(!!w.pole||w.dt.includes('blunt')):false}
async function repair(p,k,u){const it=ITEMS[k],g=gearOf(p,u);if(!it||!g||!hasI(p,k)||!it.fixFor)return false;const w=WEAP[g.id];
  const ok=fixOk(it,w,g);
  if(!ok){msgTo(p,`${it.n}不能修${w.n}。`);return false}
  takeI(p,k);
  if(it.fixFor==='gun'){g.jam=0;p.jamGuard=3;out(`${MP()?nm(p):'你'}把${w.n}拆開上油。接下來 3 場戰鬥大失敗不會卡彈。`,'good')}
  else{g.dur=Math.min(w.dur,g.dur+Math.round(it.fix*(tr(p,'handy')?1.5:1)));out(`${MP()?nm(p):'你'}用${it.n}修好了${w.n}。耐久 ${g.dur}／${w.dur}。`,'good')}
  snd('rummage',.6,1200);return true}
// 發瘋的人亂打：敵人和隊友完全隨機
async function madAct(p){const F=G.fight;F.cur='p'+p.pid;push();draw();
  const pool=[...aliveF().map(f=>({f})),...able().filter(q=>q!==p).map(q=>({q}))];
  if(!pool.length){F.cur=null;return}
  const x=pick(pool);out(`${nm(p)}${pick(['笑著','嘴裡念著聽不懂的話，','眼神空洞地'])}撲向${x.f?x.f.n:nm(x.q)}。`,'bad');
  if(x.f){const ok=await attack(p,'R',null,x.f.id);if(!ok)out(`${nm(p)}對著手上的東西發呆，什麼也沒做。`,'sys')}else await hitAlly(p,x.q,'');
  if(G.fight)G.fight.cur=null;push();draw();await deathCheck()}
// 打隊友（發瘋亂打，或把發瘋的人制伏）
async function hitAlly(p,t,lab){beginBattleBgmOnce();const A=handAtk(p,'R');const {g,w}=A;const st=bestSt(p,w.st);const sm=statMod(p,st)+hitBonus(p,'R',w,null);
  const rng=w.kind!=='melee',S0=stanceOf(t,null,{rng});const R=r2(),tot=R.s+sm,def=baseDef(t)+S0.def;const j=judge(R,tot,def);const hit=j==='ok'||j==='crit';
  if(w.kind==='gun'&&g&&!A.bash){g.mag--;addAlarm(w.noise||2,p);snd(w.snd,1,1600)}else if(w.kind==='ranged'&&!A.bash)takeI(p,w.ammo);
  await dice({label:`${lab||''}${esc(p.name)}・${w.n}　→　${esc(t.name)}`,sub:`${STN[st]}　d20 ${sgn(sm)}${DF().num?`　防禦 ${def}`:''}`,dice:[dieOf(R,sm,tot,hit?'ng':'ok',j==='crit'?'爆擊':hit?'命中':'落空','',1)],quick:true,result:`${eqS(R.a,sm,tot)}<span class="${hit?'f':'s'}">${j==='crit'?'爆擊':hit?'命中':'落空'}</span>`,cls:hit?'ng':'ok'});
  out(`擲骰｜${esc(p.name)}・${w.n} d20(<b>${R.a}</b>)${sm>=0?'+':'−'}${Math.abs(sm)}＝<b>${tot}</b>　<span class="${hit?'f':'s'}">${j==='crit'?'爆擊':hit?'命中':'落空'}</span>`,'roll',true);
  if(isBow(w)&&!A.bash)await bowAttackAudio(hit,w.ammo==='bolt'?'crossbow':'bow');
  if(g&&g.dur!=null&&w.kind==='melee'&&!A.bash){g.dur--;if(g.dur<=0){out(`<b>${WEAP[g.id].n}</b>壞了。`,'dmg',true);rmGear(p,g.u)}}
  if(!hit){if(!isBow(w))snd('whoosh');out(`${nm(t)}${S0.miss||'往旁邊一閃，躲開了。'}`,'sys');return true}
  const RD=rollDmg(p,w,null);let d=RD.d;if(j==='crit')d*=2;if(S0.half)d=Math.floor(d/2);d=Math.max(1,d-S0.cut-armorOf(t));
  if(!isBow(w))snd(rng?'whoosh':'fist',.9,900);t.hp-=d;t.taken=(t.taken||0)+d;out(`${nm(t)}被打中了。${S0.half?S0.txt:''}生命 −${d}，剩 ${Math.max(0,t.hp)}。`,'dmg');rhyHurt(t);push();draw();return true}
// 制伏：把發瘋的隊友打倒，救起來之後恐懼回到 90（崩潰邊緣）
async function subdue(p,t){out(`${nm(p)}：<b>制伏</b>${nm(t)}`,'act',true);await hitAlly(p,t,'制伏・');await deathCheck();return true}
async function revive(p,to,k){
  const t=P(to);if(!teamHere(p)||!t||!t.down||t.dead||!teamHere(t)||!hasI(p,k)||!ITEMS[k].revive)return false;
  takeI(p,k);await sndW(ITEMS[k].snd||'heal',1,1500,.8);
  const v=ITEMS[k].revive;p.revives=(p.revives||0)+1;
  const cm=t.mad?(t.mad=0,setFear(t,90),1):0;if(cm)out(`${nm(t)}醒過來的時候不再笑了，只是一直發抖。還在「${fstgN(t)}」。`,'good',true);
  t.down=0;t.evacCarry=0;t.hp=v<1?Math.ceil(t.max*v):v;
  out(k==='aed'?`${nm(p)}撕開${nm(t)}的衣服貼上電極片。「分析心律中，請勿碰觸患者。」電擊。${nm(t)}猛地吸進一口氣。生命回到 ${t.hp}。`:`${nm(p)}把注射筆用力扎進${nm(t)}的大腿。幾秒之後，${nm(t)}瞪大眼睛坐了起來。生命回到 ${t.hp}。`,'good');
  return true}
function giveUsd(p,to,n){const t=P(to);n=Math.floor(+n||0);if(!teamHere(p)||!t||!teamHere(t)||t.dead||t===p||n<=0||(p.usd||0)<n)return false;p.usd-=n;t.usd=(t.usd||0)+n;out(`${nm(p)}給了${nm(t)} $${n}。`,'sys',true);return true}
function give(p,to,k,u){const t=P(to);if(!teamHere(p)||!t||!teamHere(t)||t.dead||t===p)return false;
  if(k&&itemLocked(k,t))return false;/* 麥琪的外套與律師證只有她能拿 */
  if(u!=null){const g=gearOf(p,u);if(!g||g.drop||gearLocked(g,t))return false;const pos=gearPlace(p,g),before=handSnapshot(t);rmGear(p,u);t.gear.push(g);autoEquip(t,g);if(used(t)>cap(t)){rmGear(t,g.u);toGround({g},`${nm(p)}把原本${pos}的武器交給${nm(t)}，但對方的背包放不下`)}else out(`${nm(p)}把原本${pos}的${WEAP[g.id].n}交給${nm(t)}，${nm(t)}放在${gearPlace(t,g)}。`,'sys',true);reportHands(t,before,g.u);return true}
  if(!hasI(p,k))return false;takeI(p,k);const left=addI(t,k);out(`${nm(p)}把${ITEMS[k].n} ×1 交給${nm(t)}，${left?'對方背包放不下，留在地上':'收進對方的背包'}。`,'sys',true);return true}
function pickGround(p,i){const x=G.ground[i];if(!x)return false;
  if(x.g){if(gearLocked(x.g,p)){msgTo(p,'這是麥琪的冠軍指虎，只有她能拿。');return false}const before=handSnapshot(p),need=WEAP[x.g.id].hands===2?2:1;const handFree=p.hand.R==null;if(!handFree&&cap(p)-used(p)<need){msgTo(p,'背包放不下。');return false}G.ground.splice(i,1);x.g.drop=null;p.gear.push(x.g);autoEquip(p,x.g);reportHands(p,before,x.g.u);snd('pickup',.6);out(`${nm(p)}從地上撿起${groundName(x)}，放在${gearPlace(p,x.g)}。`,'sys',true);return true}
  if(itemLocked(x.k,p)){msgTo(p,'這是麥琪的東西，只有她能拿。');return false}
  const fit=Math.min(x.q,roomFor(p,x.k));if(!fit){msgTo(p,'背包放不下。');return false}maggieSay(p,'loot');p.items[x.k]=(p.items[x.k]||0)+fit;x.q-=fit;if(!x.q)G.ground.splice(i,1);snd('pickup',.6);out(`${nm(p)}從地上撿起${esc(ITEMS[x.k].n)} ×${fit}，放入背包。${x.q?`地上還剩 ${esc(ITEMS[x.k].n)} ×${x.q}。`:''}`,'sys',true);return true}
// 每 +1 的花費：0～4 是 1 點、5～9 是 2 點、10～14 是 3 點，依此類推；沒有上限（只算自己配的點數，職業加成另計）
function levelUp(p,st){if(!STN[st])return false;if(stBase(p,st)>=stCap(p,st)){msgTo(p,`${STN[st]}自己配的點數最多 ${stCap(p,st)}。`);return false}const c=lvCost(p,st);if((p.pts||0)<c)return false;p.pts-=c;p.st[st]++;if(st==='CON'){p.max=maxHp(p);p.hp+=3}out(`${MP()?nm(p)+'的':'你的'}${STN[st]}提升到 ${p.st[st]}${c>1?`（花了 ${c} 點）`:''}。`,'good',true);return true}
/* ================= 合成 ================= */
function matchRecipe(keys){
  keys=[...keys].sort();
  for(const r of RECIPES){
    if(r.special==='repair'){if(keys.length===2&&keys.includes('tape')){const gk=keys.find(x=>x.startsWith('g:'));if(gk&&WEAP[gk.slice(2)].kind!=='gun')return r}continue}
    if(r.special==='gunclean'){if(keys.length===3&&keys.includes('cloth')&&keys.includes('g:screwdriver')){const gk=keys.find(x=>x.startsWith('g:')&&x!=='g:screwdriver');if(gk&&WEAP[gk.slice(2)].kind==='gun')return r}continue}
    const need=[...r.in,...(r.tools||[])].sort();
    if(need.length===keys.length&&need.every((x,i)=>x===keys[i]))return r;
  }
  return null}
function partial(keys){if(keys.length<2)return false;return RECIPES.some(r=>{if(r.special)return false;const pool=[...r.in,...(r.tools||[])];return keys.every(k=>{const i=pool.indexOf(k);if(i<0)return false;pool.splice(i,1);return true})})}
const CRAFT_BASE_MATS=['cloth','tape','rope','nails','chopsticks','magazine'];
// slots：[{k}|{u}]
async function craft(p,slots){
  const keys=[];const cnt={};
  for(const s of slots.slice(0,CRAFT_SLOTS)){if(s.u!=null){const g=gearOf(p,s.u);if(!g)return msgTo(p,'材料不見了。');keys.push('g:'+g.id)}else{cnt[s.k]=(cnt[s.k]||0)+1;if((p.items[s.k]||0)<cnt[s.k])return msgTo(p,'材料不夠。');keys.push(s.k)}}
  const r=matchRecipe(keys);
  if(!r){sfx('ng');return msgTo(p,partial(keys)?'好像差一點。也許還缺了什麼。':'這幾樣東西湊不在一起。')}
  let m;
  if(r.special==='repair'){const s=slots.find(x=>x.u!=null);const g=gearOf(p,s.u),w=WEAP[g.id];g.dur=Math.min(w.dur,g.dur+Math.round(Math.ceil(w.dur/2)*(tr(p,'handy')?1.5:1)));takeI(p,'tape');m=`${w.n}耐久恢復到 ${g.dur}／${w.dur}。`}
  else if(r.special==='gunclean'){const s=slots.find(x=>x.u!=null&&WEAP[gearOf(p,x.u).id].kind==='gun');const g=gearOf(p,s.u),w=WEAP[g.id];g.dur=Math.min(w.dur,g.dur+20);g.jam=0;takeI(p,'cloth');m=`${w.n}耐久恢復到 ${g.dur}／${w.dur}。`}
  else{
    const tools=[...(r.tools||[])];
    for(const s of slots){const k=s.u!=null?'g:'+gearOf(p,s.u).id:s.k;const ti=tools.indexOf(k);if(ti>=0){tools.splice(ti,1);continue}if(s.u!=null)rmGear(p,s.u);else takeI(p,s.k)}
    const got=[];for(const [k,q] of Object.entries(r.out)){if(k==='gear'){addGear(p,q);got.push(WEAP[q].n)}else{addI(p,k,q);got.push(ITEMS[k].n+(q>1?' ×'+q:''))}}
    let sav='';if(r.in.length>=2&&(tr(p,'handy')||tr(p,'j_chem'))){const bm=r.in.filter(x=>CRAFT_BASE_MATS.includes(x));if(bm.length&&RNG()<(tr(p,'j_chem')?.35:.25)){const sk=pick(bm);addI(p,sk,1);sav=`（省下一個${ITEMS[sk].n}）`}}
    m=`做出了 ${got.join('、')}。${r.why}${sav}`}
  if(!G.known.includes(r.id))G.known.push(r.id);
  snd('rummage',.7,1500);snd('craft');out(`${MP()?nm(p):''}${m}`,'good');
  msgTo(p,m,1);
}
function msgTo(p,t,ok){if(p.pid===MYPID)craftMsg(t,ok);else E('m',{to:p.pid,t,ok:ok?1:0})}
function recipeOut(r){return Object.entries(r.out).map(([k,q])=>k==='gear'?WEAP[q].n:ITEMS[k].n+(q>1?' ×'+q:'')).join('、')}
function recipeText(r){return r.in.map(nameOf).join('＋')+(r.tools?'＋'+r.tools.map(t=>nameOf(t)+'（工具）').join('＋'):'')+' → '+recipeOut(r)}
/* ================= 房主處理所有人的指令 ================= */
function handle(pid,a){
  if(!G||!a)return;const p=P(pid);if(p&&!teamHere(p))return;
  if(a.a==='qte')return qteAns(pid,a);
  if(stgOn())return;/* v0.65.0 演出期間：會改變遊戲的指令一律作廢、不排隊 */
  if(a.a==='vote'){if(a.s!=null&&G.stp!=null&&a.s!==G.stp)return;/* v0.63.0 舊畫面的按鈕（上一張卡）不算 */return vote(pid,a.k!=null?chIdx(a.k):a.i)}/* 技術債第 2 步：送出的是選項代號 k，房主換成自己畫面上的位置 */
  if(a.a==='rv')return rvote(pid,a.t);
  if(a.a==='cdgo'){if(pid===G.host&&G.opts.cd==='host'&&(G.phase==='node'||G.phase==='roller')&&!G.cd){startCd(true);push();draw()}return}
  if(!p||p.dead)return;
  if(G.over)return;
  if(a.a==='lvl')return run(async()=>{levelUp(p,a.st)});
  if(a.a==='tell')return run(async()=>{tell(p,a.i)});
  if(a.a==='lock')return run(async()=>{zLockNote(a.i)});
  if(G.phase==='shop'&&G.shop&&!p.down&&!p.mad){if(a.a==='buy')return run(async()=>{shopBuy(p,a.i)});if(a.a==='sell')return run(async()=>{shopSell(p,a.k)});if(a.a==='sellg')return run(async()=>{shopSellG(p,a.u)});if(a.a==='shopdone')return run(()=>shopReady(p))}
  if(G.phase==='gw'&&a.a==='gwgo'&&!p.down&&!p.mad)return run(()=>groundGo(p));
  if(G.fight&&['atk','tact','reload','unjam','cock','pickup','kick','counter','brace','molotov','ext','flash','flee','use','revive','equip','guard','free','block','cover','dual','calm','subdue','csk','spot','pat','tool'].includes(a.a))return run(()=>fightAct(pid,a));
  if(G.fight)return;
  if(p.down)return;
  if(a.a==='use')return run(async()=>{await useItem(p,a.k,a.to,a.part)});
  if(a.a==='repair')return run(async()=>{await repair(p,a.k,a.u)});
  if(a.a==='brew')return run(async()=>{brew(p,a.mode||'molotov')});
  if(a.a==='bridge')return run(async()=>{await darBridge(p)});
  if(a.a==='soothe')return run(async()=>{await soothe(p,a.to?P(a.to):p)});
  if(a.a==='esense')return run(()=>{exploreSense(p)});
  if(a.a==='esearch')return run(async()=>{await exploreSearch(p)});
  if(a.a==='revive')return run(async()=>{await revive(p,a.to,a.k)});
  if(a.a==='equip')return run(async()=>{if(doEquip(p,a))snd('equip',.8)});
  if(a.a==='tool')return run(async()=>{if(toolSet(p,a))snd('equip',.8)});
  if(a.a==='unwear')return run(async()=>{unwear(p,a.s)});
  if(a.a==='giveusd')return run(async()=>{giveUsd(p,a.to,a.n)});
  if(a.a==='give')return run(async()=>{give(p,a.to,a.k,a.u)});
  if(a.a==='pick')return run(async()=>{pickGround(p,a.i)});
  if(a.a==='drop')return run(async()=>{dropItem(p,a)});
  if(a.a==='craft')return run(()=>craft(p,a.slots||[]));
}

/* ---- 遭遇：戰鬥開始時亮出敵人的立繪 ---- */
function encounterMarkup(d,mode){const title=mode==='first'?'我方先制':mode==='ambush'?'敵方突襲':'遭遇戰';const note=mode==='first'?'動作最快的人先行動一次':mode==='ambush'?'突襲的敵人會先出手一次':'行動順序由先攻決定';
  return `<div class="enc-state">${title}<small>${note}</small></div><div class="row">${d.map(x=>`<figure>${x.img?`<img data-zc-src="img/${esc(x.img)}.webp" alt="${esc(x.n)}">`:'<i></i>'}<figcaption>${esc(x.n)}</figcaption></figure>`).join('')}</div>`}
function battleState(){const F=G&&G.fight;if(!F)return '';if(F.sneak)return '我方先制';if(F.round>1)return '戰鬥中';if(F.order&&F.order.length)return F.order[0].k==='f'?'敵人先制':'我方先制';return F.opening==='first'?'我方先制':F.opening==='ambush'?'敵方突襲':'遭遇戰'}
async function encounter(foes,mode){if(G&&G.stg&&G.stg.k!=='end'){await stgWait(G.stg.id);return}const d=foes.filter(f=>!lurkHid(f)).map(f=>({n:f.n,img:f.img||'',mode:mode||'normal'}));if(!d.some(x=>x.img))return;await flush();E('enc',d);await showEnc(d)}
async function showEnc(data){const c=$('#enc');if(!c)return;const d=Array.isArray(data)?data:data.foes,mode=Array.isArray(data)?(data[0]&&data[0].mode||'normal'):data.mode;
  c.innerHTML=encounterMarkup(d,mode);c.hidden=false;encFit(c);c.classList.remove('go');void c.offsetWidth;c.classList.add('go');
  await Promise.race([wait((FAST?700:1700)*Math.max(.5,UI.spd)),new Promise(r=>{c.onclick=r})]);c.hidden=true}

/* ================= v0.65.0 戰鬥演出（主人 2026-11-24 定案：ZEROCASE_QTE_BGM_REWORK_SPEC 第 7、8 節） =================
   一般遭遇（enc）、警戒亂入（raid）、戰鬥結束（end）三種演出：時間不長，但不能點掉、不能用任何操作提前略過。
   時間點來自實際分析現有音檔（docs/BGM_STAGE_v0.65.0.md）：一般段、激戰段開頭的重拍出立繪、名字、展開戰鬥介面；
   結束接原本 900ms 淡回探索曲（戰鬥曲可能停在任何一個循環位置，不假設固定的曲尾）。
   房主（單人就是自己）是權威：G.stg 記演出種類、識別、總長、已經過的時間；隊友照房主送來的剩餘時間接上，不等每個人回報，
   晚到的人從目前進度接著看、不從頭重播。沒有音樂、音檔載入失敗、瀏覽器不讓播時，照同一條時間軸演完、正常解鎖。
   演出期間不接受會改變遊戲的指令（房主收到也作廢、不排隊）；只能開關音樂、音效。單人切到背景會暫停，回來把剩下的演完；多人不暫停。 */
const STGL={
 'enc/battle':{v:1,dur:2531,m:{img:882,name:1695,ui:2113}},
 'enc/intense':{v:1,dur:2972,m:{img:1463,name:1858,ui:2601}},
 'raid/intense':{v:1,dur:2972,m:{img:1463,name:1858,ui:2601}},
 'end/explore':{v:1,dur:1400,m:{txt:200,ui:900}}};
const STGV={id:null,anchor:0,shown:null,sync:null,end:0,st:0,ev:null,evAt:0};let STGN=0;
const stgT=s=>STGL[s.k+'/'+s.seg]||STGL['enc/battle'];
// 房主端：這場演出實際經過了多久（暫停中的不算）
function stgEl(s,now=Date.now()){return s?Math.min(s.dur,(s.el||0)+(s.at?Math.max(0,now-s.at):0)):0}
// 鎖：演出還在（房主還沒解除）。演完後超過 8 秒還沒解除，視為異常放行，不會永遠卡住
function stgOn(){const s=G&&!G.over&&G.stg;if(!s)return false;const el=ROLE==='client'?Date.now()-STGV.anchor:stgEl(s);return el<s.dur+8000}
function stgOpen(k,seg,d,ms){if(ROLE==='client'||!G)return null;const T=STGL[k+'/'+seg]?STGL[k+'/'+seg]:STGL[k==='end'?'end/explore':k+'/intense']||STGL['enc/battle'];
  G.stg={id:G.rid+':'+k+':'+Date.now().toString(36)+':'+(++STGN),k,seg,v:T.v,dur:T.dur,el:0,at:Date.now(),ms:ms?1:0,fid:G.fight&&G.fight.musicId||null,d:d||{}};
  STGV.end=0;push();stgDraw();return G.stg.id}
async function stgWait(id){let acc=0;/* acc：實際等過的時間（跟時鐘取大的那個；測試把 wait 換成立即完成時也會走完） */
  while(G&&G.stg&&G.stg.id===id&&!G.over&&ROLE!=='client'){const s=G.stg;
    if(!MP()&&document.hidden){if(s.at){s.el=stgEl(s);s.at=null}await wait(200);continue}
    if(!s.at)s.at=Date.now();
    const left=s.dur-Math.max(stgEl(s),acc);if(left<=0)break;const t=Math.min(left,250);await wait(t);acc+=t}}
function stgClose(id){if(ROLE==='client'||!G||!G.stg||(id&&G.stg.id!==id))return;G.stg=null;STGV.end=Date.now();push();stgDraw()}
// 隊友端：房主送來的狀態裡有演出，照剩餘時間對上自己的時鐘（差太多才重對，不會一直跳）
// 收到的快照裡，這場演出已經過了多久：房主送出時的進度＋路上花掉的時間（裝置時鐘差太多就不算路上的時間，只當參考、不拿來解鎖）
function stgPast(s){const lat=s.hs?Date.now()-s.hs:0;return (s.dur-Math.max(0,Math.min(s.dur,s.left==null?s.dur:s.left)))+(lat>0&&lat<5000?lat:0)}
function stgSyncIn(g){const s=g&&g.stg;if(!s){if(STGV.id){STGV.id=null;STGV.end=Date.now()}return}
  const anchor=Date.now()-stgPast(s);
  if(STGV.id!==s.id){STGV.id=s.id;STGV.anchor=anchor}else if(Math.abs(anchor-STGV.anchor)>300)STGV.anchor=anchor}
// 畫面用的進度：有在播這一段戰鬥曲、而且是這場演出開始時切進來的，就跟著音樂實際的播放位置走
function stgView(){const s=G&&G.stg;if(!s)return null;let el=ROLE==='client'?Math.max(0,Date.now()-STGV.anchor):stgEl(s);
  const a=s.seg&&s.seg!=='explore'&&BGM_MIX.tracks[s.seg];
  if(a&&STGV.sync===s.id&&BGM_MIX.mode===s.seg&&!a.paused){const ae=a.currentTime*1000;if(Math.abs(ae-el)<400)el=ae}
  return {s,el:Math.min(el,s.dur)}}
function stgFirst(s){STGV.sync=null;const a=s.seg&&s.seg!=='explore'&&BGM_MIX.tracks[s.seg];if(!a||!s.ms)return;
  let n=0;const tryIt=()=>{const v=stgView();if(!v||v.s.id!==s.id)return;if(BGM_MIX.mode!==s.seg||a.paused){if(++n<8)setTimeout(tryIt,120);return}/* 音樂還沒真的開始播：先照時鐘，再試幾次 */
    const d=v.el-a.currentTime*1000;if(d>300&&v.el<v.s.dur-200)try{a.currentTime=v.el/1000}catch(e){}/* 晚收到的人：音樂從目前進度接上，只校正這一次 */
    STGV.sync=s.id};setTimeout(tryIt,150)}
function stgMarkup(s){const d=s.d||{};
  const ui=`<div class="stg-ui"><button class="btn" data-stgui="bgm">音樂：${UI.bgm?'開':'關'}</button><button class="btn" data-stgui="snd">音效：${UI.snd?'開':'關'}</button></div>`;
  if(s.k==='end')return `<div class="stg-end"><p>${esc(d.t||'')}</p></div>${ui}`;
  if(s.k==='raid')return `<div class="enc-state">敵人亂入<small>新來的敵人加入戰局，行動順序重新排列</small></div><div class="row">${(d.foes||[]).map(x=>`<figure>${x.img?`<img data-zc-src="img/${esc(x.img)}.webp" alt="${esc(x.n)}">`:'<i></i>'}<figcaption>${esc(x.n)}</figcaption></figure>`).join('')}</div>${ui}`;
  return encounterMarkup(d.foes||[],d.mode||'normal')+ui}
const stgRaf=f=>typeof requestAnimationFrame==='function'?requestAnimationFrame(f):setTimeout(f,50);
/* v0.66.0 主人 2026-11-25：遭遇立繪一樣高（全部 560 高，照寬度總和一起縮，不會有一張被擠小），而且不壓到最上面的標題 */
function encFit(root){const row=root&&root.querySelector('.row');if(!row)return;const ims=[...row.querySelectorAll('img')];
  const go=()=>{if(!row.isConnected)return;const cs=getComputedStyle(row),n=row.children.length,gap=parseFloat(cs.columnGap)||0;
    const W=row.clientWidth-(parseFloat(cs.paddingLeft)||0)-(parseFloat(cs.paddingRight)||0)-gap*Math.max(0,n-1);
    const cap=row.querySelector('figcaption'),ch=cap?cap.offsetHeight:34,Hmax=Math.min(560,row.clientHeight-ch-4);
    const asp=ims.reduce((a,im)=>a+(im.naturalWidth&&im.naturalHeight?im.naturalWidth/im.naturalHeight:.6),0),fix=row.querySelectorAll('figure > i').length*60;
    const H=Math.max(40,Math.floor(Math.min(Hmax,asp?(W-fix)/asp:Hmax)));row.style.setProperty('--eh',H+'px')};
  go();for(const im of ims)if(!im.complete)im.addEventListener('load',go,{once:true})}
if(typeof addEventListener==='function')addEventListener('resize',()=>{for(const id of ['stg','enc']){const e=$('#'+id);if(e&&!e.hidden)encFit(e)}});
function stgDraw(){const el=$('#stg');if(!el)return;const s=G&&!G.over&&G.stg;
  if(!s){if(STGV.shown&&STGV.shown!=='evac'){STGV.shown=null;el.hidden=true;el.innerHTML='';el.className=''}stgEvac(el);return}
  if(STGV.shown!==s.id){STGV.shown=s.id;STGV.st=Date.now();el.className='k-'+s.k;el.innerHTML=stgMarkup(s);el.hidden=false;encFit(el);stgFirst(s);stgRaf(stgTick)}}
function stgTick(){const el=$('#stg');if(!el||el.hidden)return;
  if(STGV.shown==='evac'){const t=Date.now()-STGV.evAt;el.classList.toggle('m-txt',t>=200);el.classList.toggle('m-ui',t>=900);if(t>=1400){STGV.shown=null;el.hidden=true;el.innerHTML='';el.className='';return}stgRaf(stgTick);return}
  const v=stgView();if(!v||v.s.id!==STGV.shown)return;const T=stgT(v.s);
  for(const [k,t] of Object.entries(T.m))el.classList.toggle('m-'+k,v.el>=t);
  el.classList.toggle('done',v.el>=v.s.dur);stgRaf(stgTick)}
// 多人時自己一個人先撤離：只在自己的畫面演一次結束（不鎖、不影響還在打的隊友）
function stgEvac(el){const F=G&&!G.over&&G.fight;if(!F||!MP()||!Array.isArray(F.escaped)||!F.escaped.includes(MYPID)||STGV.ev===F.musicId)return;
  STGV.ev=F.musicId;STGV.evAt=Date.now();STGV.shown='evac';el.className='k-end';el.innerHTML=`<div class="stg-end"><p>你甩開了追來的敵人，先退到安全區等待。</p></div>`;el.hidden=false;stgRaf(stgTick)}
// 演出期間：點按、長按、鍵盤都不會推進遊戲；觸控從演出中開始、演完才放開的那一下也不算
{let pd=0,kd=0;const st=$('#stg');
  if(st&&st.addEventListener){
    st.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-stgui]');e.preventDefault();e.stopPropagation();if(!b)return;
      const k=b.dataset.stgui;UI[k]=UI[k]?0:1;saveUI();if(k==='snd')setSoundEnabled(UI.snd);if(k==='bgm'){if(UI.bgm){ZC_ASSET_LOADER.recoverMedia(true);startBgm()}else stopBgm()}b.textContent=(k==='bgm'?'音樂：':'音效：')+(UI[k]?'開':'關')});
    st.addEventListener('contextmenu',e=>e.preventDefault())}
  if(typeof document!=='undefined'&&document.addEventListener){
    document.addEventListener('pointerdown',()=>{pd=Date.now()},true);
    document.addEventListener('visibilitychange',()=>{const s=G&&G.stg;if(!s||MP()||ROLE==='client')return;if(document.hidden){if(s.at){s.el=stgEl(s);s.at=null}}else if(!s.at)s.at=Date.now()});/* 單人切到背景：演出時間停住，回來接著演 */
    document.addEventListener('click',e=>{if(STGV.end&&STGV.st&&pd>=STGV.st&&pd<STGV.end&&Date.now()-STGV.end<2000&&!(e.target.closest&&e.target.closest('#stg'))){e.preventDefault();e.stopPropagation()}},true);
    window.addEventListener('keydown',e=>{if(!e.repeat)kd=Date.now();const tg=e.target;if(tg&&(tg.tagName==='INPUT'||tg.tagName==='TEXTAREA'))return;if(document.getElementById('qte'))return;
      if(stgOn()||(e.repeat&&STGV.end&&kd<STGV.end)){e.preventDefault();e.stopPropagation()}},true)}}

/* ================= v0.33.0 訪客妲爾：箱中靈護盾 =================
   開戰時手上拿著手提箱：護盾＝感知×2（每場重給）；敵人傷害照順序算完後先扣護盾（hurt），扣不完的才扣生命；
   護盾還在時不吃狀態，整個擋下不感染（hitFx 看 t.shdHit）；手提箱不在手上時護盾暫停；撕咬打倒敵人時回復。 */
const holdsCase=p=>['R','L'].some(h=>{const u=p.hand&&p.hand[h];const g=u!=null&&p.gear.find(x=>x.u===u);return !!g&&g.id==='darcase'&&!g.drop});
const shdOn=p=>!!p&&p.kind==='dar'&&(p.shd||0)>0&&holdsCase(p);
const stCap=(p,s)=>p.kind==='dar'&&['STR','AGI','CON'].includes(s)?3:Infinity;
function darStart(p){if(p.kind!=='dar')return;p.darSaid=0;p.shdMax=Math.max(0,(p.st.PER||0)*2);p.shd=holdsCase(p)&&!p.dead?p.shdMax:0;p.shdHit=null}
function darBite(p){if(!p||p.kind!=='dar'||!p.shdMax)return;const b=(p.shd||0)>0;const v=b?Math.min(p.shdMax-p.shd,Math.ceil(p.shdMax*.5)):Math.min(p.shdMax,Math.max(0,p.st.PER||0));
  if(v<=0)return;p.shd=(p.shd||0)+v;out(`「箱中靈」把牠吞了下去，${b?'護盾回復了一些':`重新守在${esc(p.name)}身邊`}。（護盾 +${v}）`,'good',true)}
