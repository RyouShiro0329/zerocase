const BITE=['牠撲上來，一口咬在前臂上。牙齒陷進肉裡的感覺，比痛更早到。','牠的指甲抓過臉頰，留下三道火辣辣的傷口。','牠把人撞到牆上，牙齒擦過肩膀，扯下一塊布和一塊皮。','牠抓住手腕往嘴邊拉。掙脫了，但手背上已經多了一排齒痕。'];
const cdOk=(f,m)=>!(f.cd&&G.fight&&f.cd[m.n]>G.fight.round);
function setCd(f,m){if(m&&m.cd){f.cd=f.cd||{};f.cd[m.n]=G.fight.round+m.cd}}
function pickMove(f,list){const bl=able().some(p=>p.bleed>0);const L0=list||MOVES[f.type]||[{n:'攻擊',w:1}];
  const L=L0.filter(m=>cdOk(f,m)&&(m.need!=='bleed'||bl)&&(!m.near||!f.away));const U=L.length?L:L0.filter(m=>!m.cd&&!m.need&&!m.near);const A=U.length?U:L0;
  let s=A.reduce((a,m)=>a+m.w,0)*RNG();for(const m of A){s-=m.w;if(s<=0)return m}return A[0]}
function foeTarget(f,mv,pool){let ts=pool||able();if(!ts.length)return null;const F=G.fight;
  if(mv&&mv.need==='bleed'){const b=ts.filter(p=>p.bleed>0);if(b.length)ts=b}
  if(mv&&mv.snipe){const lo=Math.min(...ts.map(p=>p.hp/p.max));return pick(ts.filter(p=>p.hp/p.max===lo))}
  if(affIs(f,'blind')){const n=F&&F.noise&&ts.find(p=>p.pid===F.noise);if(n){f.lock=n.pid;return n}const ng=ts.filter(p=>!p.stance);if(ng.length)ts=ng}
  if(f.heard){const h=ts.find(p=>p.pid===f.heard);f.heard=null;if(h&&RNG()<.5){out(`${f.n}猛地轉頭，朝槍聲的方向撲過去。`,'bad',true);return h}}
  // v0.26.0：穿黑色制服的人看到誰拿著他們的槍，七成先打那個人（狙擊手照原本挑狀態最差的）
  if(FT(f).fac==='acru'){const h=ts.filter(hotP);if(h.length&&h.length<ts.length&&RNG()<.7)return pick(h)}
  if(affIs(f,'veteran'))return ts.reduce((a,b)=>b.hp<a.hp?b:a);
  if((mv&&mv.pref==='bleed')||affIs(f,'hungry')){const b=ts.filter(p=>p.bleed>0);if(b.length)return pick(b)}
  return pick(ts)}
const pn=f=>FT(f).human?'他':'牠';
function releaseHold(q){q.held=0}
/* v0.20.0 設計包：軍方出手名額——每完整回合主動傷害行動最多 min(P+1,4) 次；同一名玩家一回合最多被軍方打 2 次；
   狙擊／精準結算的那一回合，軍方不再對同一名玩家做其他主動傷害（高傷錯峰）。預告時就預留下一回合的名額；當回合已到的預留取消不退回。 */
const acruCap=()=>Math.min(((G.fight&&G.fight.P)||1)+1,4);
const slotFree=r=>(G.fight.sl[r]||0)<acruCap();
function slotOkFor(r,pid,big){const F=G.fight;const h=(F.hb[r]||{})[pid]||0;if(h>=2||(F.bg[r]||{})[pid])return false;return !(big&&h>0)}
function slotTake(r,pids,big){const F=G.fight;F.sl[r]=(F.sl[r]||0)+1;const h=F.hb[r]=F.hb[r]||{};for(const pid of pids){h[pid]=(h[pid]||0)+1;if(big)(F.bg[r]=F.bg[r]||{})[pid]=1}}
const FLANK=['換了位置，壓低身子找下一個射擊角度。','貼著牆往側面移動，槍口沒有離開你們。','退到掩體後面，等同伴的射擊空檔。'];
function flank(f){out(`${f.n}${pick(FLANK)}`,'sys');push();draw()}
// 爆擊倍率（v0.30.0 起「重擊」改叫「爆擊」）：感染者 ×2；人類槍擊 ×1.5、近戰 ×2；狙擊 ×1；QTE 不會爆擊
// v0.30.0（主人 2026-11-17）：敵人傷害改擲骰，平均值和原本的固定數字相同（[顆數,面數,加值]）
const FDD={1:[0,0,1],2:[1,3,0],3:[1,4,1],4:[1,6,1],5:[2,4,0],6:[2,4,1],7:[2,6,0],8:[2,6,1],9:[2,8,0],10:[2,8,1],12:[2,10,1],14:[2,12,1],22:[4,10,0]};
const fddOf=v=>FDD[v]||[0,0,v];
const fddTxt=v=>{const [n,s,b]=fddOf(v);return n?`${n}d${s}${b?'+'+b:''}`:String(b)};
async function foeDmg(f,mv,label,cm){const v=mv.d??FT(f).dmg;const [n,s,b]=fddOf(v);if(!n)return b;return await dmgRoll([[n,s]],b,label||`${f.n}・${mv.n}`,true,cm)}
const critX=(f,mv)=>FT(f).fac==='inf'?2:mv.snipe?1:(mv.gun||mv.shot)?1.5:2;
// v0.47.0：受擊後只抵抗控制效果，不重判傷害或 QTE；力量抵抗可受有效格擋加成。
async function foeControlSave(f,mv,t,label){if(!mv.save)return false;
  const S=mv.save,bonus=(S.st==='STR'&&stanceOf(t,f,mv).half&&t.stance==='block'?2:0)+((label==='抓住'||label==='失衡')&&tr(t,'boxer')?2:0)+(t.guardSelf||0);
  const c=await resistCheck(t,RESIST_EFFECTS.control,{st:S.st,dc:S.dc,label:'抵抗'+label,bonus});
  if(c.ok)out(`${nm(t)}${label==='抓住'?'扯開了伸來的手':label==='失衡'?'撐住身體，沒有倒下':'穩住意識，仍能行動'}。傷害仍然承受。`,'good',true);
  return c.ok}
async function foeApplyControl(f,mv,t,shared=null){
  if(mv.grab&&!t.held&&!(shared==null?await foeControlSave(f,mv,t,'抓住'):shared)){t.held=f.id+1;f.grip=1;out(`${nm(t)}被${f.n}抓住了：防禦 −2、不能逃跑。花一次行動就能掙脫，隊友打中牠也會鬆開。`,'dmg',true)}
  if(mv.unbal&&!(shared==null?await foeControlSave(f,mv,t,'失衡'):shared)){t.unbal=1;out(`${nm(t)}被撲倒在地，失去平衡：到下次行動前防禦 −2。`,'dmg',true)}
  if(mv.stun&&!(shared==null?await foeControlSave(f,mv,t,'暈眩'):shared)){t.dazed=1;t.skip=1;out(`${nm(t)}頭暈目眩，下一次行動會被跳過。`,'dmg',true)}
}
async function hitFx(f,mv,t,d,crit,wx,part){const T=FT(f);const sh=t.shdHit;t.shdHit=null;/* v0.33.0 妲爾的護盾：還有護盾時不吃狀態；整個擋下時不感染 */
  if(mv.inf&&T.fac==='inf'&&!(sh&&sh.full)){const b0=t.inf,n0=mv.inf*(affIs(f,'carrier')?2:1);addInf(t,part?Math.ceil(n0/2):n0);if(t.inf>b0)out(`傷口沾到了牠的體液。感染 +${t.inf-b0}。`,'dmg',true)}
  // v0.24.1 主人：一般命中不加恐懼，只有爆擊或一下打掉三成以上生命才加（原本每次命中一半機率加，累積太快）
  if(T.san&&(crit||d>=Math.ceil((t.max||20)*.3)))loseSan(t,T.san);
  if(!sh){
  if(mv.bleed&&RNG()<mv.bleed){giveBleed(t,mv.hbleed?2:1);out('傷口開始流血。','dmg',true)}
  if(mv.humus){t.humus=Math.max(t.humus||0,mv.humus);t.humusV=1;out(`${nm(t)}身上沾滿腐殖物：接下來 ${mv.humus} 回合，每回合感染 +1。用優碘、酒精、消毒繃帶或抗生素可以清掉。`,'dmg',true)}
  if(wx)wx.control=true;else await foeApplyControl(f,mv,t);
  if(mv.flame&&!part){giveBurn(t);out(`${nm(t)}身上著火了：接下來 3 回合，每回合生命 −2。花一次行動可以拍熄。`,'dmg',true)}}
  else if(mv.bleed||mv.humus||mv.grab||mv.unbal||mv.stun||mv.flame)out('「箱中靈」擋在前面，這一下沒有留下其他後果。','sys',true);
  if(mv.heal&&f.hp<f.max&&!f.burn&&!f.bleed){const v=Math.min(mv.heal,f.max-f.hp,(mv.healMax||99)-(f.healed||0));if(v>0){f.hp+=v;f.healed=(f.healed||0)+v;out(`${f.n}嚥下那塊肉，身上的傷口收了一點。生命 +${v}。`,'bad',true)}}}
/* v0.80.0（主人 2026-12-06 定案）：縱火客燃燒瓶、噴火兵噴火這類範圍火焰，爆炸聲 mimpact 只在結果出來、至少一個目標真的被打中時播，一次攻擊只播一次（不管幾個目標、包括單人＋麥琪）。全部躲開就只有各自的閃避聲。 */
let FLAME_BOOM=null;
function flameBoomStart(f,mv){const prev=FLAME_BOOM;FLAME_BOOM=mv&&mv.flame?{done:false,v:f&&f.type==='arsonist'?1:.9}:null;return prev}
function flameBoomEnd(prev){FLAME_BOOM=prev}
function flameBoom(){const B=FLAME_BOOM;if(B&&B.done)return 0;if(B)B.done=true;return snd('mimpact',B?B.v:.9,1500)||0}
function hurt(t,d,txt){t.shdHit=null;
  if(shdOn(t)){const ab=Math.min(t.shd,d);t.shd-=ab;d-=ab;t.shdHit={full:d<=0};
    out(`${MP()?nm(t)+'：':''}${txt}「箱中靈」替${esc(t.name)}承受了傷害！（擋下 ${ab}）`,'sys');
    out(t.shd>0?`${esc(t.name)}：「……謝謝你……」`:`「箱中靈」的護盾被打破了。${esc(t.name)}：「……辛苦你了……」`,t.shd>0?'sys':'dmg',true);
    if(d<=0)return;txt='';}
  t.hp-=d;t.taken=(t.taken||0)+d;out(`${MP()?nm(t)+'：':''}${txt}生命 −${d}，剩 ${Math.max(0,t.hp)}。`,'dmg');rhyHurt(t)}
// 傷害型 QTE：成功 0 傷害、不擲命中骰；失敗擲傷害骰受傷（不會爆擊）
// v0.66.0（主人 2026-11-25 第 3.3 節）：只剩感染者撲倒、獵食者飛撲。攻擊敘述和 QTE 同時出現：敘述直接顯示（不逐字打），前面還在打的字一起補完，不吃掉反應時間
async function qteHit(f,mv,t){
  if(mv.cue)out(`<b>${f.n}</b>${mv.cue}`,'bad',true);
  const ok=await qte(t,{t:`${f.n}：${mv.n}——${MP()?esc(t.name):'你'}`,w:mv.qw,now:1});
  if(ok){out(`${MP()?nm(t):'你'}${mv.flame?'及時撲倒，火舌從頭頂掃了過去。':mv.cover?'撲進掩體後面，子彈打在水泥上。':'及時反應，躲開了這一下。'}`,'good');return false}
  if(mv.cover)return true; // 硬掩體沒躲到：照一般狙擊擲 d20
  return await bigHit(f,mv,t,0)}
// 特殊攻擊完整命中（part＝部分命中：生命傷害、感染增量各減半，向上取整；不新增燃燒）
async function bigHit(f,mv,t,part){
  const raw=await foeDmg(f,mv,`${f.n}・${mv.n}　→　${esc(t.name)}`),SB=mv.qguard===t.stance?stanceOf(t,f,mv):{half:0,cut:0,txt:''};const ar=mv.ap?0:armorOf(t),bk=!mv.rng&&!mv.flame?strBlock(t):0;let e=Math.floor(raw*DF().dmg/(SB.half?2:1)+1e-9);if(part)e=Math.ceil(e/2);let d=Math.max(1,e-SB.cut-ar-bk);if(t.grit)d=Math.max(1,d-3);if(ar)wearHit(t,FT(f).human);
  const before=t.hp,wx={damage:0,crit:false,shield:false,control:false};
  const ms=mv.flame?flameBoom():snd(mv.hs||'claw',.9,1500);hurt(t,d,`${part?HZPART[mv.n]||'':''}${mv.t||pick(BITE)}${SB.half?SB.txt:''}${bk?`（格擋卸掉 ${bk}）`:''}${ar?`（護甲擋掉 ${ar}）`:''}`);wx.damage=Math.max(0,before-t.hp);wx.shield=!!t.shdHit;if(SB.half&&t.stance==='block'&&!wx.shield&&wx.damage>0)wx.block=true;await hitFx(f,mv,t,d,false,wx,part);await woundImpact(f,mv,t,wx);
  push();draw();await flush();if(ms)await wait(ms*.8*Math.max(.4,UI.spd));return false}
/* v0.65.0 危險檢定（主人 2026-11-24 定案：ZEROCASE_QTE_BGM_REWORK_SPEC 第 3 節逐招表）
   鍵＝敵人種類／招式名稱（招式沒有另外的代號；舊存檔蓄力中的招式也照這張表）。
   st：沒有有效防守時用的能力；bs：有效防守（g＝格擋 block／掩蔽 cover）時改用的能力並 +2，沒寫＝沒有防守加成；
   k：dodge＝成功完全避開，part＝成功部分命中。DC 普通、困難、真實相同。 */
const HZMV={
 'incubator/丟擲囊泡':{st:'AGI',g:'cover',bs:'AGI',dc:12,k:'dodge'},
 'incubator/噴吐':{st:'AGI',dc:12,k:'part'},
 'devourer/震盪重擊':{st:'AGI',g:'block',bs:'STR',dc:13,k:'dodge'},
 'cutter/割喉':{st:'AGI',g:'block',bs:'STR',dc:14,k:'dodge'},
 'harvester/收割':{st:'AGI',g:'block',bs:'STR',dc:15,k:'dodge'},
 'arsonist/投擲燃燒瓶':{st:'AGI',dc:12,k:'dodge'},
 'acru_flamer/噴火':{st:'AGI',dc:14,k:'part'},
 'acru_sniper/狙擊':{st:'AGI',g:'cover',bs:'AGI',dc:15,k:'dodge'}};/* v0.66.0（主人 2026-11-25 第 3 節）：撲倒改回瞬間 QTE；狙擊改敏捷豁免，有效掩蔽 +2，失敗照原本擲命中 */
const hzOf=(f,mv)=>f&&mv&&HZMV[f.type+'/'+mv.n]||null;
// 有效防守：本回合選了對應的防守，而且這一招吃得到（盲目的敵人、遠近不合都不算）；力量高或拿盾牌不會自動算
const hzGuard=(t,f,mv,H)=>!!(H&&H.g&&H.bs&&t.stance===H.g&&stanceOf(t,f,mv).half);
const HZPART={'噴吐':'沒有被正面噴中，只濺到一部分。','噴火':'撲向一旁，火舌只掃到邊緣。'};
const HZOK={STR:'硬是頂住了這一下，沒讓對方得手。',AGI:'及時閃開，躲過了這一下。',fire:'及時撲倒，火舌從頭頂掃了過去。',cover:'縮在掩體後面，囊泡砸在掩體上破開。',snipe:'看到紅點的瞬間整個人趴了下去，子彈從頭頂擦了過去。',snipeCover:'縮進掩體後面，子彈打在水泥上。'};
// 擲一次危險檢定：回傳 dodge／part／hit；沿用一般檢定（自然 1 失敗、20 成功），不影響劇情主檢定的 LASTJ
async function hzRoll(f,mv,t,H){const gd=hzGuard(t,f,mv,H),st=gd?H.bs:H.st;const prior=LASTJ;let c;
  const ex=(gd?2:0)+(st==='AGI'&&tr(t,'legs')?2:0);
  try{c=await check(t,st,H.dc,`${gd?(H.g==='block'?'格擋':'掩蔽'):st==='STR'?'抵住':'躲開'}${mv.n}`,ex,{bg:'豁免'})}finally{LASTJ=prior}
  return c.ok?H.k:'hit'}
async function hzHit(f,mv,t,H){const r=await hzRoll(f,mv,t,H);if(!G.fight||t.dead||t.down)return false;
  if(r==='dodge'){const gd=hzGuard(t,f,mv,H);snd('whoosh');out(`${MP()?nm(t):'你'}${mv.flame?HZOK.fire:mv.snipe?(gd?HZOK.snipeCover:HZOK.snipe):gd&&H.g==='cover'?HZOK.cover:HZOK[gd?H.bs:H.st]}`,'good');return false}
  if(mv.cover)return true; // 狙擊：沒躲開照原本擲命中（穿甲、掩蔽防禦照舊），不是必中
  return await bigHit(f,mv,t,r==='part'?1:0)}
// 一次攻擊打一個目標：hits 發，每發各自判定（d20）
async function foeHit(f,mv,t,hits){const F=G.fight,T=FT(f);if(!F||!t||t.dead||t.down||t.hp<=0||hits<=0)return;beginBattleBgmOnce();let firstHit=1;const wx={damage:0,crit:false,shield:false,control:false};
  if(mv.qte||mv.cover){const H=hzOf(f,mv);if(!(await (H?hzHit(f,mv,t,H):qteHit(f,mv,t))))return}
  const isMel=!mv.rng&&!mv.gun&&!mv.shot&&!mv.flame;
  /* v0.75.0 敵人連擊：hits 發的骰一次擲完、放在同一個面板由左到右揭曉，之後才依序結算每一發（玩家倒下就停，後面的骰不再結算） */
  const RD=[];{let ws=f.weak||0,rf=!!t.reflexUsed;
    for(let k=0;k<hits;k++){const far=f.type==='incubator'&&f.away?3:0,rb=isMel&&tr(t,'reflex')&&!rf?(rf=true,2):0;
      const R=r2(),m=(mv.h??T.hit)+foeHitMod(f)-far-ws-(f.contact&&(mv.gun||mv.shot)&&f.type!=='quickdraw'?2:0)+(f.type==='harvester'&&t.bleed>0?1:0)+DF().hit;ws=0;
      const tot=R.s+m,SB=stanceOf(t,f,mv),def=baseDef(t)+SB.def+rb-(t.unbal?2:0)-(t.held?2:0),j=judge(R,tot,def);RD.push({R,m,tot,def,j,hit:j==='ok'||j==='crit',rb})}}
  {const nH=RD.filter(x=>x.hit).length,jwF=x=>x.j==='crit'?'爆擊':x.hit?'命中':'落空';
    if(mv.gun&&mv.snd)snd(mv.snd,1,1400);
    await dice({label:`${f.n}・${mv.n}${hits>1?`（${hits} 連擊）`:''}　→　${esc(t.name)}`,sub:`命中 d20 ${sgn(RD[0].m)}${DF().num?`　防禦 ${RD[0].def}`:''}`,quick:true,
      dice:RD.map((x,k)=>dieOf(x.R,x.m,x.tot,x.hit?'ng':'ok',jwF(x),hits>1?`第${k+1}擊`:'',1)),
      result:hits>1?`<span class="${nH?'f':'s'}">${nH?`命中 ${nH}／${hits}`:'落空'}</span>`:`${eqS(RD[0].R.a,RD[0].m,RD[0].tot)}<span class="${nH?'f':'s'}">${jwF(RD[0])}</span>`,cls:nH?'ng':'ok'})}
  for(let k=0;k<hits;k++){if(t.dead||t.down||t.hp<=0)break;
  const {R,m,tot,def,j,hit,rb}=RD[k];if(rb)t.reflexUsed=1;const SB=stanceOf(t,f,mv);f.weak=0;
  if(mv.gun&&mv.snd&&k>0&&mv.each)snd(mv.snd,1,1400);
  out(`擲骰｜${f.n}・${mv.n} d20(<b>${R.a}</b>)${m>=0?'+':'−'}${Math.abs(m)}＝<b>${tot}</b>　<span class="${hit?'f':'s'}">${j==='crit'?'爆擊':hit?'命中':'落空'}</span>`,'roll',true);
  if(mv.shot){snd('shotgun',1,1600);addAlarm(2,null)}
  if(hit){const raw=await foeDmg(f,mv,`${f.n}・${mv.n}　→　${esc(t.name)}`,j==='crit'?critX(f,mv):1);let d=raw*DF().dmg*(j==='crit'?critX(f,mv):1);if(SB.half)d=d/2;const ar=mv.ap?0:armorOf(t);const bk=!mv.rng&&!mv.flame?strBlock(t):0;d=Math.max(1,Math.floor(d+1e-9)-SB.cut-ar-bk);if(t.grit)d=Math.max(1,d-3);
    if(ar)wearHit(t,T.human);
    const ms=(mv.gun||mv.shot)?(firstHit?snd('bhit',.8,600):0):snd(mv.hs||'claw',.9,1500);firstHit=0;
    const before=t.hp;hurt(t,d,`${mv.t||pick(BITE)}${SB.half?SB.txt:''}${bk?`（格擋卸掉 ${bk}）`:''}${ar?`（護甲擋掉 ${ar}）`:''}${mv.ap&&armorOf(t)?'（穿透了護甲）':''}`);
    const dh=Math.max(0,before-t.hp),sh=!!t.shdHit;wx.damage+=dh;wx.crit=wx.crit||j==='crit';wx.shield=wx.shield||sh;if(SB.half&&t.stance==='block'&&!sh&&dh>0)wx.block=true;await hitFx(f,mv,t,d,j==='crit',wx);
    push();draw();await flush();if(ms)await wait(ms*.8*Math.max(.4,UI.spd));
  }else{snd('whoosh');out(SB.def?`${MP()?nm(t):'你'}${SB.miss}`:mv.shot?'彈丸打在牆上，碎屑噴了一臉。':mv.gun?'子彈打在旁邊的牆上，碎屑濺了一臉。':pick([`${MP()?nm(t):'你'}側身閃開，${pn(f)}撲了個空，撞在牆上。`,`${pn(f)}抓住了袖口，${MP()?nm(t):'你'}用力一甩，掙脫了。`,`${MP()?nm(t):'你'}往後一縮，在面前落了空。`]),'sys')}
  if(isMel&&!t.guardRip&&(t.guardSelf===3||(hit&&t.guardSelf===2))){t.guardRip=1;const wv=t.guardSelf;f.nextWeak=Math.max(f.nextWeak||0,wv);out(`${nm(t)}順勢封擋頂開了${f.n}，壓得${pn(f)}下次攻擊命中 −${wv}。`,'good',true)}
  }await woundImpact(f,mv,t,wx);push();draw()}
// 出手：單體／多目標／全體
async function strike(f,mv,ts){const F=G.fight,T=FT(f);if(!G.fight)return;
  ts=ts.filter(q=>q&&!q.dead&&!q.down&&!q.away&&teamHere(q)&&q.hp>0);if(!ts.length)return;
  if(ts.length===1&&!mv.all){const cv=able().find(q=>q!==ts[0]&&!q.mad&&q.covering===ts[0].pid&&ts[0].covering!==q.pid);if(cv&&!mv.snipe){out(`${nm(cv)}擋到${nm(ts[0])}前面，替${MP()?'他':'隊友'}接下這一擊。`,'sys',true);ts=[cv]}}
  F.cur='f'+f.id;push();draw();
  if(mv.gun||mv.flame)addAlarm(mv.flame?1:2,null);
  if(mv.all||ts.length>1)out(`${f.n}：<b>${mv.n}</b>`,'act',true);/* v0.80.0：火焰招式的爆炸聲改到結果出來、真的有人被燒到才播（flameBoom），不在擲閃避前播 */
  if((!mv.gun||!T.mag||f.mag>0))beginBattleBgmOnce();
  if(mv.pre)await sndW(mv.pre,.9,1800,.65);
  const boom=flameBoomStart(f,mv);try{
  for(const t of ts){if(!G.fight||G.over)break;
    if(t.counter&&await counterTry(f,mv,t))continue;/* v0.73.0 破綻判讀（原本能反制）：只反制單體普通近戰，細節在 engine_d_maggie.js */
    let h=mv.hits||1;if(mv.gun&&T.mag){h=Math.min(h,f.mag);f.mag-=h;if(h<=0){out(`${f.n}的彈匣打空了。`,'sys',true);break}}
    F.rhyKey=f.id+'@'+(F.rhyN=(F.rhyN||0)+1);try{await foeHit(f,mv,t,h)}finally{F.rhyKey=null}}/* 同一個敵方行動多段命中只算一次受傷 */
  }finally{flameBoomEnd(boom)}
  if(mv.after==='open'){f.open=1;out(`${f.n}這一下貼得太近，自己也露出了破綻：到${pn(f)}下次行動前防禦 −2。`,'good',true)}
  F.cur=null;push();draw();await deathCheck()}
function warnTele(f,mv,ts){snd(mv.ws||foeStep(f),mv.ws?.5:.7);out(`<b>${f.n}</b>${mv.warn}${mv.all&&(!ts.length||ts.length===able().length)?'你們所有人':ts.map(nm).join('、')}。<span class="f">${pn(f)}在準備什麼${(mv.qte||mv.cover)&&!hzOf(f,mv)?'——下一回合要反應':''}。</span>`,'bad');push();draw()}
// 帶隊指令（隊長）：先指令、後武器；掩護（有人半血以下）＞集火＞攻勢，各冷卻 3
async function command(f){const F=G.fight;const al=aliveF().filter(x=>x!==f&&FT(x).fac==='acru');if(!al.length)return;f.ccd=f.ccd||{};const ok=k=>!(f.ccd[k]>F.round);
  if(ok('cov')&&al.some(x=>x.hp<=x.max/2)){const xs=[...al].sort((a,b)=>a.hp/a.max-b.hp/b.max).slice(0,2);for(const x of xs)x.cov=f.id+1;f.ccd.cov=F.round+3;radioLine('radio23');
    out(`<b>${f.n}</b>：<b>掩護</b>　比了個手勢，${xs.map(x=>x.n).join('、')}立刻退到掩體後面，對講機接著傳出：「Hold your position.（保持原位。）」<span class="f">到${f.n}下次行動前，他們防禦 +2。</span>`,'bad');push();draw();return}
  if(ok('foc')){const tr=al.find(x=>x.type==='acru_trooper'&&x.mag>0&&!x.charge&&x.resp!==F.round&&!x.hid);const pool=able().filter(p=>slotOkFor(F.round,p.pid));
    if(tr&&pool.length&&slotFree(F.round)){const t=foeTarget(tr,null,pool);f.ccd.foc=F.round+3;tr.resp=F.round;slotTake(F.round,[t.pid]);radioLine('radio24');
      out(`<b>${f.n}</b>：<b>集火</b>　對講機：「Fire at will.（自由開火。）」手直直指向${nm(t)}。${tr.n}的槍口立刻轉了過去。`,'bad');await foeHit(tr,{n:'集火',dt:'ballistic',d:4,h:6,gun:1,rng:1,snd:'mp5',t:'一發子彈從側面打了過來。'},t,1);tr.mag=Math.max(0,tr.mag-1);await deathCheck();return}}
  if(ok('atk')){const xs=al.filter(x=>!x.hid).slice(0,2);if(!xs.length)return;for(const x of xs)x.atkB=F.round+2;f.ccd.atk=F.round+3;radioLine('radio24');
    out(`<b>${f.n}</b>：<b>攻勢</b>　對講機：「Fire at will.（自由開火。）」低聲下令，${xs.map(x=>x.n).join('、')}同時往前壓。<span class="f">他們下一次攻擊命中 +2。</span>`,'bad');push();draw()}}
// 索命客：瞄準（預告）→ 開火 → 裝填；被貼身時改用槍托或退開
async function collectorAct(f){const F=G.fight;
  if(f.charge){const mv=f.charge.m;let t=P(f.charge.to);f.charge=null;if(!t||t.dead||t.down||t.away||!teamHere(t))t=foeTarget(f,mv);f.loaded=0;if(t)await strike(f,mv,[t]);return}
  if(!f.loaded){f.loaded=1;await sndW('sgopen',.7,800,.55);await sndW('sgshellbr',.8,800,.7);await sndW('sgclose',.7,800,.55);out(`${f.n}折開槍管，退出冒煙的彈殼，塞進一發新的。`,'sys');push();draw();return}
  if(f.contact){if(RNG()<.6){const t=foeTarget(f,BUTT);if(t)await strike(f,BUTT,[t])}else{f.contact=0;out(`${f.n}往後退了好幾步，拉開距離。`,'sys');push();draw()}return}
  const mv=MOVES.collector[0],t=foeTarget(f,mv);if(!t)return;f.charge={m:mv,to:t.pid};warnTele(f,mv,[t])}
// 軍方：名額、彈匣、噴火兵、狙擊手
async function acruAct(f){const F=G.fight,T=FT(f),R=F.round;
  if(f.charge){const c=f.charge;f.charge=null;const mv=c.m;let ts=(mv.all&&!c.ts?able().map(p=>p.pid):(c.ts||[c.to])).map(P).filter(q=>q&&!q.dead&&!q.down&&!q.away&&teamHere(q));
    if(!ts.length&&!mv.all){const t=foeTarget(f,mv,able().filter(p=>slotOkFor(R,p.pid,mv.big)));if(!t){flank(f);return}ts=[t]}
    if(mv.flame){f.near=2;f.streak=1}
    if(mv.snipe)f.bolt=1;await strike(f,mv,ts);if(mv.snipe&&f.hid){f.hid=0;out(`槍口的火光暴露了${f.n}的位置。他現在可以被攻擊了。`,'good',true)}return}
  if(f.bolt){f.bolt=0;snd(T.rl||'bolt',.7,900);out(`${f.n}拉動槍栓，退出彈殼，換了個位置重新趴好。`,'sys');push();draw();return}
  if(T.mag&&f.mag<=0){f.mag=f.type==='acru_sniper'?1:T.mag;snd(T.rl||'berettaReload',.8,1200);out(`${f.n}${f.type==='acru_sniper'?'壓進一發子彈。':'退下空彈匣，俐落地換上新的。'}`,'sys');push();draw();return}
  if(T.flame){
    if(f.contact&&RNG()<.6){const t=foeTarget(f,SHOVE);if(t&&slotFree(R)&&slotOkFor(R,t.pid)){slotTake(R,[t.pid]);await strike(f,SHOVE,[t])}else{f.contact=0;f.near=0;out(`${f.n}往後退開，重新拉出噴火的距離。`,'sys');push();draw()}return}
    if(f.contact){f.contact=0;f.near=0;out(`${f.n}往後退開，重新拉出噴火的距離。`,'sys');push();draw();return}
    if(f.press){f.press=0;f.streak=0;out(`${f.n}的噴火器發出一陣嘶嘶聲，正在重新加壓。`,'sys');push();draw();return}
    const mv=MOVES.acru_flamer[0];
    if(f.near===2){if(!slotFree(R)){flank(f);return}const ts=able();slotTake(R,ts.map(p=>p.pid));f.streak=(f.streak||0)+1;if(f.streak>=2)f.press=1;await strike(f,mv,ts);return}
    if(!slotFree(R+1)){flank(f);return}const ts=able();slotTake(R+1,ts.map(p=>p.pid));f.charge={m:mv,all:1};snd('step',.8);
    out(`<b>${f.n}</b>壓低身子，頂著噴嘴往前逼近。藍色的引火在噴嘴前發抖。<span class="f">他下一次行動就會噴火。</span>`,'bad');push();draw();return}
  if(f.contact&&!f.hid){if(RNG()<.6){const bt=f.type==='acru_captain'?BUTT4:BUTT;const pool=able().filter(p=>slotOkFor(R,p.pid));if(pool.length&&slotFree(R)){const t=foeTarget(f,bt,pool);slotTake(R,[t.pid]);await strike(f,bt,[t]);return}}
    f.contact=0;out(`${f.n}往後退開，槍口重新對了過來。`,'sys');push();draw();return}
  const mv=pickMove(f);
  if(!slotFree(R+1)){flank(f);return}
  const pool=able().filter(p=>slotOkFor(R+1,p.pid,mv.big));if(!pool.length){flank(f);return}
  let ts;if(mv.all){ts=[...pool].sort(()=>RNG()-.5).slice(0,mv.tmax||pool.length)}else ts=[foeTarget(f,mv,pool)];
  slotTake(R+1,ts.map(p=>p.pid),mv.big);setCd(f,mv);f.charge={m:mv,to:ts[0].pid,ts:ts.map(p=>p.pid)};warnTele(f,mv,ts)}
async function foeAct(f){
  const F=G.fight,T=FT(f);
  f.open=0;for(const x of F.foes)if(x.cov===f.id+1)x.cov=0;
  if(affIs(f,'regen')&&f.hp<f.max&&!f.burn&&!f.bleed&&(f.regd||0)<Math.ceil(f.max/2)){const v=Math.min(2,f.max-f.hp,Math.ceil(f.max/2)-(f.regd||0));f.hp+=v;f.regd=(f.regd||0)+v;out(`${f.n}的傷口又合起來了一點。生命 +${v}。`,'bad',true)}
  if(numbF(f)&&(f.stun||f.prone||f.weak)){f.stun=0;f.prone=0;f.weak=0;out(`${f.n}好像感覺不到痛，馬上又站穩了。`,'bad',true)}
  // 控制：跳過一次行動並取消預告；下一次自然行動免疫再次跳過
  if(f.prone||f.stun){f.prone=0;f.stun=0;
    if(f.ctlImm){f.ctlImm=0;out(`${f.n}硬撐著穩住身體，這次沒有被打斷。`,'bad',true)}
    else{f.ctlImm=1;if(f.charge){f.charge=null;out(`${f.n}被打斷了，準備好的那一下沒有出手。`,'good',true)}
      // v0.25.0：雙動的敵人只吃掉一個名額（獵食者第二輪起、收割者有破綻可趁時），另一個照樣行動
      if((T.duo&&(f.acted||G.fight.round>1))||(T.reap&&able().some(negOk))){f.lost1=1;out(`${f.n}踉蹌了一下，但很快又撲了回來。`,'sys');push();draw()}
      else{out(`${f.n}踉蹌著，這一次沒能行動。`,'sys');push();draw();return}}}
  else f.ctlImm=0;
  if(f.grip){f.grip=0;for(const q of G.players)if(q.held===f.id+1)releaseHold(q)}
  // 劫匪：罕見撤退 5%（慌張 10%）；軍方不逃
  // v0.25.1 主人（PROPOSAL_MAP 第十一節）：劫匪不再每次行動 5% 撤退；只有輪到他時生命在三成以下才檢查一次，三成機率逃走（沒逃成就照常行動，不浪費回合）；逃走的人帶走身上的東西，沒有掉落（主人 20:57）
  // 主人 21:01：滅菌部隊比照辦理，但寫成「撤退」
  if(T.human&&!f.fchk&&f.hp>0&&f.hp<=Math.ceil(f.max*.3)){f.fchk=1;if(RNG()<(f.shaken?.6:.3)+.03*leadSt()*leadK()){f.dead=1;f.hp=0;f.fled=1;f.charge=null;teamXP(T.xp||1);
    out(T.fac==='acru'?`${f.n}按住傷口，壓低身子一步步往後退，撤出了戰鬥，身上的裝備也一起帶走了。`:`${f.n}捂著傷口罵了一聲，轉身逃進黑暗裡，身上的東西也一起帶走了。`,'good');push();draw();return}}
  if(affIs(f,'fresh')&&!f.charge&&RNG()<.3){out(`${f.n}突然停住，看著自己的手，像是想起了什麼。這一回合沒有動。`,'sys');return}
  if(T.lead){await command(f);if(!G.fight||G.over||f.dead)return}
  if(T.lurk){await predAct(f);return}
  if(T.reap){await harvAct(f);return}
  if(f.type==='quickdraw'){await qdAct(f);return}
  if(f.type==='arsonist'){await arsAct(f);return}
  if(f.type==='oldhunter'){await ohAct(f);return}
  if(f.type==='collector'){await collectorAct(f);return}
  if(T.fac==='acru'){await acruAct(f);return}
  let mv,t;
  if(f.charge){mv=f.charge.m;t=mv.all?null:P(f.charge.to);f.charge=null;
    if(f.type==='cutter'&&mv.need==='bleed'&&(!t||t.dead||t.down||t.away||!teamHere(t)||!(t.bleed>0))){beginBattleBgmOnce();f.open=1;out(`${f.n}失去了下手的機會，刀鋒劃過空處，自己也露出了破綻。`,'good');push();draw();return}
    if(!mv.all&&(!t||t.dead||t.down||t.away||!teamHere(t)))t=foeTarget(f,mv);
    if(mv.all){await strike(f,mv,able());return}if(!t)return;await strike(f,mv,[t]);return}
  mv=pickMove(f);t=foeTarget(f,mv);if(!t)return;
  // v0.18.0 不同陣營互打：別的陣營的敵人和玩家一樣是目標
  {const rv=aliveF().filter(x=>x!==f&&FT(x).fac!==T.fac);if(rv.length&&!mv.all&&!mv.tele&&RNG()<rv.length/(rv.length+able().length)){setCd(f,mv);await foeVsFoe(f,mv,pick(rv));await deathCheck();return}}
  setCd(f,mv);
  if(mv.tele){f.charge={m:mv,to:t.pid};warnTele(f,mv,mv.all?[]:[t]);return}
  await strike(f,mv,mv.all?able():[t]);
}
/* ===== v0.25.0 三陣營第一批：五種新敵人的行動（交錯先攻：都在自己那一格行動） ===== */
// 有別的陣營在場時，照原本的比例改打對方（不打預告招式）
async function hitOrRival(f,mv,t){const T=FT(f);const rv=aliveF().filter(x=>x!==f&&FT(x).fac!==T.fac);
  if(rv.length&&!mv.all&&!mv.tele&&!mv.sweep&&RNG()<rv.length/(rv.length+able().length)){await foeVsFoe(f,mv,pick(rv));await deathCheck();return}
  await strike(f,mv,[t])}
const ldb=()=>wait(Math.round(450*Math.max(.4,UI.spd)));
// 獵食者：第一次輪到牠只撲一下（沒被找到就現身）；之後每回合連續兩動
async function predAct(f){
  const first=!f.acted&&G.fight.round<=1;f.acted=1;
  if(f.hid)await revealLurk(f,()=>{snd('zstep',.8);out(`暗處有東西竄了出來——<b>${f.n}</b>，四肢著地，貼著地面撲過來。`,'bad')});
  if(first){const mv=MOVES.predator[0],t=foeTarget(f,mv);if(t)await hitOrRival(f,mv,t);return}
  const n=f.lost1?1:2;f.lost1=0;
  for(let i=0;i<n;i++){if(!G.fight||G.over||f.dead||f.hp<=0||!able().length)break;if(i)await ldb();
    const mv=pickMove(f),t=foeTarget(f,mv);if(!t)break;setCd(f,mv);
    await hitOrRival(f,mv,t)}}/* v0.66.0 飛撲的敘述改在 qteHit 和 QTE 同時出現 */
// 收割者：有效負面狀態（流血、燃燒、骨折、失衡、被抓住）
const negOk=q=>!!q&&(q.bleed>0||q.burn>0||(q.frac&&!q.pk)||q.unbal||q.held);
async function harvAct(f){const base=!f.lost1;f.lost1=0;
  if(base)await harvOne(f,false);
  if(!G.fight||G.over||f.dead||f.hp<=0)return;
  if(able().some(negOk)){await ldb();out(`${f.n}的長臂一甩，趁著破綻又撲了上來。`,'bad',true);await harvOne(f,true)}}
async function harvOne(f,second){const F=G.fight;
  if(f.charge){const c=f.charge;if(c.r<F.round){f.charge=null;const t=P(c.to);setCd(f,c.m);
      if(!t||t.dead||t.down||t.away||!teamHere(t)){out(`${f.n}的目標不見了，舉起的手臂慢慢垂了下來。`,'sys');push();draw();return}
      if(!(t.bleed>0)){beginBattleBgmOnce();out(`${nm(t)}的傷口已經止住了。${f.n}那一下落了空，硬化的指骨砸進地板。`,'good');f.open=1;out(`${f.n}收不回力道：到牠下次行動前防禦 −2。`,'good',true);push();draw();return}
      await strike(f,c.m,[t]);return}}
  const ok=m=>!(m.sweep&&able().length<2)&&!(m.tele&&f.charge);
  const L=(MOVES.harvester||[]).filter(ok);const mv=pickMove(f,L.length?L:[MOVES.harvester[0]]);
  let pool=able();if(second){const ng=pool.filter(negOk);if(ng.length)pool=ng}
  if(mv.sweep){const ts=[...able()].sort(()=>RNG()-.5).slice(0,mv.tmax||2);setCd(f,mv);await strike(f,mv,ts);return}
  const t=foeTarget(f,mv,pool);if(!t)return;
  if(mv.tele){f.charge={m:mv,to:t.pid,r:F.round};warnTele(f,mv,[t]);return}
  setCd(f,mv);await hitOrRival(f,mv,t)}
// 快槍手：第一次固定快射；雙響、穩槍先預告；打空六發要裝填；貼身時可能用槍柄
async function qdAct(f){const F=G.fight,M=MOVES.quickdraw;
  if(f.charge){const c=f.charge;f.charge=null;const t=P(c.to);if(!t||t.dead||t.down||t.away||!teamHere(t)){out(`${f.n}的目標不見了，槍口轉開。`,'sys');push();draw();return}
    await strike(f,c.m,[t]);return}
  if(f.mag<=0){f.mag=FT(f).mag;await sndW('revopen',1,800,.55);await sndW('reveject',1,2000,.6);for(let i=0;i<FT(f).mag;i++)await sndW('revshell',1,800,.7);await sndW('revclose',1,800,.55);out(`${f.n}甩開彈巢，倒出彈殼，一顆一顆把子彈壓進去。`,'sys');push();draw();return}
  if(f.contact&&RNG()<.6){const t=foeTarget(f,GRIP);if(t){await strike(f,GRIP,[t]);return}}
  let mv;if(!f.shot1){f.shot1=1;mv=M[0]}else{const L=M.filter(m=>!(m.need2&&f.mag<2));mv=pickMove(f,L)}
  const t=foeTarget(f,mv);if(!t)return;
  if(mv.tele){f.cd=f.cd||{};f.cd[mv.n]=F.round+1+mv.cd;f.charge={m:mv,to:t.pid};warnTele(f,mv,[t]);return}
  await hitOrRival(f,mv,t)}
// 縱火客：點燃（預告，鎖定一個陣營）→ 下一次投瓶，最多兩人各自 QTE；貼身時揮打或退開
async function arsAct(f){const mv=MOVES.arsonist[0];
  if(f.charge){const c=f.charge;f.charge=null;beginBattleBgmOnce();snd('mthrow');await wait(450);/* v0.80.0：丟出去先播 mthrow；爆炸聲等結果出來、有人被燒到才播一次（flameBoom） */
    if(c.rv){const xs=aliveF().filter(x=>x!==f&&FT(x).fac!==FT(f).fac).sort(()=>RNG()-.5).slice(0,mv.tmax);const boom=flameBoomStart(f,mv);try{for(const x of xs)await foeVsFoe(f,mv,x)}finally{flameBoomEnd(boom)}await deathCheck();return}
    const ts=[...able()].sort(()=>RNG()-.5).slice(0,mv.tmax);if(!ts.length)return;await strike(f,mv,ts);return}
  if(f.contact){if(RNG()<.6){const t=foeTarget(f,SWAT);if(t){await strike(f,SWAT,[t]);return}}f.contact=0;out(`${f.n}往後退了好幾步，拉開距離。`,'sys');push();draw();return}
  const rv=aliveF().filter(x=>x!==f&&FT(x).fac!==FT(f).fac);const toRv=rv.length&&RNG()<rv.length/(rv.length+able().length);
  f.charge={m:mv,rv:toRv?1:0};snd('click',.6);
  out(`<b>${f.n}</b>${mv.warn}${toRv?rv.map(x=>x.n).join('、'):'你們'}。<span class="f">他下一次行動就會丟出去。</span>`,'bad');push();draw()}
// 老獵人：瞄準 → 射擊（失去掩體）→ 裝填（沒被貼身就回到掩體）；貼身時獵刀或退回掩體
async function ohAct(f){const mv=MOVES.oldhunter[0];
  if(f.charge){const c=f.charge;f.charge=null;const t=P(c.to);if(!t||t.dead||t.down||t.away||!teamHere(t)){out(`${f.n}的目標不見了，槍口慢慢移開。`,'sys');push();draw();return}
    f.hcov=0;await strike(f,mv,[t]);if(f.hp>0&&!f.dead)out(`${f.n}開槍時整個人露了出來：裝好下一發之前，遠程打他不再吃掩體的好處。`,'good',true);return}
  if(f.mag<=0){f.mag=1;await sndW('bolt',.7,900,.5);if(!f.contact){f.hcov=1;out(`${f.n}拉動槍栓，退回掩體後面裝上下一發。`,'sys')}else out(`${f.n}一邊提防著貼在身邊的人，一邊把下一發壓進槍膛。`,'sys');push();draw();return}
  if(f.contact){if(RNG()<.6){const t=foeTarget(f,HKNIFE);if(t){await strike(f,HKNIFE,[t]);return}}f.contact=0;f.hcov=1;out(`${f.n}往後一退，又縮回了掩體後面。`,'sys');push();draw();return}
  const t=foeTarget(f,mv);if(!t)return;f.charge={m:mv,to:t.pid};warnTele(f,mv,[t])}
async function foeVsFoe(f,mv,x){const F=G.fight,T=FT(f),X=FT(x);beginBattleBgmOnce();F.cur='f'+f.id;push();draw();
  if(mv.gun&&mv.snd)snd(mv.snd,1,1400);if(mv.shot){snd('shotgun',1,1600)}if(mv.pre)await sndW(mv.pre,.9,1800,.65);
  const R=r2(),m=(mv.h??T.hit)+(mv.qte?0:0),tot=R.s+m,def=fDef(x,mv.gun||mv.rng);const j=judge(R,tot,def);const hit=j==='ok'||j==='crit';
  await dice({label:`${f.n}・${mv.n}　→　${x.n}`,sub:`命中 d20 ${sgn(m)}${DF().num?`　防禦 ${def}`:''}`,dice:[dieOf(R,m,tot,hit?'ok':'ng',j==='crit'?'爆擊':hit?'命中':'落空','',1)],quick:true,result:`${eqS(R.a,m,tot)}<span class="${hit?'s':'f'}">${j==='crit'?'爆擊':hit?'命中':'落空'}</span>`,cls:hit?'ok':'ng'});
  out(`擲骰｜${f.n}・${mv.n}　→　${x.n}　d20(<b>${R.a}</b>)${m>=0?'+':'−'}${Math.abs(m)}＝<b>${tot}</b>　${j==='crit'?'爆擊':hit?'命中':'落空'}`,'roll',true);
  if(hit){const raw=await foeDmg(f,mv,`${f.n}・${mv.n}　→　${x.n}`,j==='crit'?critX(f,mv):1);let d=Math.max(1,Math.floor(raw*(j==='crit'?critX(f,mv):1)));if(mv.flame)flameBoom();else snd(mv.gun||mv.shot?'bhit':(mv.hs||'claw'),.9,1500);
    const dd=applyDmg(x,d,[mv.dt||(mv.flame?'fire':mv.gun||mv.shot?'ballistic':T.human?'slash':'blunt')],null,true);
    out(`${f.n}${T.human?'轉向':'撲向'}${x.n}。${x.n}生命 −${dd}，剩 ${Math.max(0,x.hp)}。`,'sys');if(x.hp<=0)await kill(x,null,false,1)}
  else{x.mc=(x.mc||0)+1;out(`${f.n}${T.human?'朝':'撲向'}${x.n}，沒有打中。`,'sys',true)}
  F.cur=null;push();draw()}
// 掉落時槍裡剩幾發：索命客看有沒有上膛，其他看彈匣
const lootMag=f=>f.type==='collector'?(f.loaded?1:0):Math.max(0,f.mag||0);
function foeLoot(L){const got=[];
  for(const x of L){const T=FOES[x.t],D=T&&T.loot;if(!D)continue;let q=x.by!=null&&P(x.by);if(!q||q.dead||q.down||!teamHere(q))q=able()[0];if(!q)return;
    if(D.gear){const W=WEAP[D.gear],m=W.kind==='gun'?Math.min(W.mag,Math.max(0,x.mag||0)):0;addGear(q,D.gear,m,T.fac==='acru'?{hot:x.t}:null);got.push(`${MP()?esc(q.name)+'：':''}${W.n}${W.kind==='gun'?`（${m}／${W.mag}）`:''}`)}
    for(const [k,v] of Object.entries(D.items||{})){const n=Array.isArray(v)?rnd(v[0],v[1]):v;if(n>0){addI(q,k,n);got.push(`${MP()?esc(q.name)+'：':''}${ITEMS[k].n}${n>1?' ×'+n:''}`)}}}
  if(got.length){snd('pickup',.8);out(`從他們身上搜到：${got.map(itemTag).join('、')}`,'good')}}
async function kill(f,p,melee,nox){if(f.dead)return;
  for(const q of G.players)if(q.held===f.id+1)releaseHold(q);
  f.dead=1;f.hp=Math.min(0,f.hp);f.charge=null;G.kills++;/* v0.75.0 超過的傷害照實留成負血量（敵人卡顯示 −N），連打補在屍體上的傷害也繼續累積 */
  if(p)p.kills++;
  if(p&&melee)maggieSay(p,'kill');
  if(!nox)teamXP(FT(f).xp||1);
  /* v0.24.3 先把畫面畫出來（血條降到底、卡片變灰），死亡音效照播但不等它播完 */
  const fl=flurryLive();/* 趁勝追擊連打中：不停下來等倒地，剩下的拳照拍子打完 */
  if(!fl)await flush();push();draw();snd('death',.9,2600);
  if(!fl)await wait(Math.round(650*Math.max(.4,UI.spd)));
  // v0.25.1 主人：劫匪和滅菌部隊一樣，生命歸零就是倒下（可以搜身），不會逃走
  out(`${f.n}倒了下去，不再動彈。`,'good');
  // v0.25.1 主人取消戰鬥零掉落（PROPOSAL_MAP 第十一節）：人類敵人的武器與零星子彈，戰鬥結束時交給打倒他的人（沒有的話給第一個還站著的人）；A.C.R.U. 不會因為誰倒下而動搖
  if(FT(f).loot&&!f.fled){G.fight.loot=G.fight.loot||[];G.fight.loot.push({t:f.type,mag:lootMag(f),by:p?p.pid:null})}
  // 噴火兵被槍打死：背上的燃料罐爆炸，炸傷其他所有敵人
  if(FT(f).flame&&f.lastDt==='ballistic'&&G.fight){snd('mimpact',1,1500);out(`子彈打穿了${f.n}背上的燃料罐。一團火球在他身上炸開，把旁邊的隊友一起捲了進去。`,'good');
    for(const x of aliveF().filter(x=>FT(x).fac==='acru')){const dd=applyDmg(x,6,['fire'],null,true);out(`${x.n}被爆炸波及。−${dd}，剩 ${Math.max(0,x.hp)}。`,'good',true)}
    for(const x of G.fight.foes)if(x.hp<=0&&!x.dead)await kill(x,p)}
  const sp=FT(f).splash||(affIs(f,'carrier')?6:0);
  if(sp&&melee&&p&&!f.nosplash){addInf(p,sp);out(`牠的身體在${MP()?nm(p)+'的':'你的'}面前爆開，腥臭的液體噴得滿臉都是。感染 +${sp}。`,'dmg')}
  push();draw()}
