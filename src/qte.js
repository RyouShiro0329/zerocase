/* ================= QTE：突然發生的事，沒反應過來就會受傷 =================
   畫面左右兩側會跳出有編號的格子，一次出現兩格（例如 1、2），照順序點完才出現下一組。
   全部格子要在固定的總時間內點完；點歪、順序點錯、總時間到了還沒點完，都算失敗。電腦用 WASD：A 左、D 右、W 上、S 下。
   房主決定誰要反應、要點幾格；反應時間在被點名那個人自己的裝置上計算，結果再送回房主，
   所以網路延遲不會吃掉反應時間。 */
const QTE_WAIT={};let QSEQ=0;
// 每格時間×格數為整組總時限；從第一個提示出現起持續倒數，成功後才顯示下一個，不重置。
// v0.49.0 主人核准稍快預覽：固定每格527ms；普通、困難同為3～4格，真實保留4～6格。
const QTE_D={normal:{per:527,n:[3,4]},hard:{per:527,n:[3,4]},real:{per:527,n:[4,6]}};
function qtePer(p){return 527} // 主人定案：所有角色統一稍快節奏，不受能力、傷勢或天賦影響。
const QZ={A:{x:[.05,.3],y:[.3,.82]},D:{x:[.7,.95],y:[.3,.82]},W:{x:[.36,.64],y:[.2,.36]},S:{x:[.36,.64],y:[.7,.86]}};
// v0.24.2 電腦版可在設定選 WASD 或方向鍵（UI.qkey，只存在本機）；手機、平板只用點的
// 箭頭自己畫（字型裡的箭頭太細，左右和上下又不一樣大）
const QARW=Object.fromEntries([['W',0],['D',90],['S',180],['A',270]].map(([z,r])=>[z,`<svg class="qa" viewBox="0 0 24 24" style="transform:rotate(${r}deg)" aria-label="${{W:'上',D:'右',S:'下',A:'左'}[z]}"><path d="M12 2.5 21 12.5h-5.6V21.5H8.6V12.5H3z" fill="currentColor"/></svg>`]));
const qteTouch=()=>matchMedia('(pointer:coarse)').matches&&!matchMedia('(hover:hover)').matches;
function qteSeq(n,words){const seq=[];let last=null;
  for(let i=0;i<n;i++){const pool=i%2===1?['A','D','W','S'].filter(z=>z!==last):['A','D','A','D','W','S'];
    // 大部分在左右兩側；同一組裡的兩格一定在不同位置，鍵盤才不會混淆
    let z=upick(pool);if(i%2===1&&Math.random()<.75)z=last==='A'?'D':last==='D'?'A':upick(['A','D']);
    seq.push({z,w:words[i%words.length],rx:Math.random(),ry:Math.random()});last=z}
  return seq}
// 回傳 true＝反應過來了
async function qte(p,o){
  if(o.now)skipType=true;/* v0.66.0 戰鬥瞬間 QTE：還在逐字打的字直接補完，QTE 立刻開始 */await flush();
  const D=QTE_D[G.opts.diff]||QTE_D.hard;const n=clamp((o.n||urnd(D.n[0],D.n[1])),3,D.n[1]);
  const words=o.w&&o.w.length?o.w:['閃避','後退','站穩','閃避'];
  const id=G.rid+'-'+(++QSEQ);const spec={id,to:p.pid,per:qtePer(p),t:o.t,seq:qteSeq(n,words)};
  let r;
  if(!MP()||p.pid===MYPID)r=await qteLocal(spec);
  else{E('q',spec);r=await new Promise(res=>{QTE_WAIT[id]=res;setTimeout(()=>{if(QTE_WAIT[id]){delete QTE_WAIT[id];res('late')}},spec.per*n+12000)})}
  if(r==='late')out(`${nm(p)}沒有反應。（連線逾時）`,'sys',true);
  if(r==='ok')snd('whoosh',.9);/* v0.71.2 閃避成功只在這裡播一次（同步給隊友） */
  return r==='ok';
}
function qteAns(pid,a){const f=QTE_WAIT[a.id];if(!f)return;delete QTE_WAIT[a.id];f(String(a.r==null?'':a.r).slice(0,12))}
// 在自己的畫面上跳出 QTE
function qteLocal(s){
  return new Promise(done=>{
    const st=$('#stage');const el=document.createElement('div');el.id='qte';
    const touch=qteTouch(),arw=UI.qkey==='arrow';
    el.innerHTML=`<div class="qhd"><div class="qt">${s.t}</div><div class="qbar"><u></u></div></div>`;
    st.appendChild(el);
    const bar=el.querySelector('.qbar u');let live=false,fin=false,tm=null,cur=0;let boxes=[];
    const end=r=>{if(fin)return;fin=true;clearTimeout(tm);document.removeEventListener('keydown',kd,true);
      el.classList.add(r==='ok'?'okk':'bad');/* v0.71.2 成功破風聲改由 qte() 用 snd 播一次，避免與 qteHit 重複；失敗仍不另外播（v0.13.3 主人選） */
      setTimeout(()=>{el.remove();done(r)},r==='ok'?420:620)};
    const total=s.per*s.seq.length;let started=false;
    const timer=()=>{if(started)return;started=true;bar.style.transition='none';bar.style.width='100%';void bar.offsetWidth;bar.style.transition=`width ${total}ms linear`;bar.style.width='0%';tm=setTimeout(()=>end('ng'),total)};
    // 逐個顯示：成功輸入後才建立下一個提示
    const showPair=()=>{for(const b of boxes)b.remove();boxes=[];const W=el.clientWidth,H=el.clientHeight;const hd=el.querySelector('.qhd'),T0=hd?hd.offsetTop+hd.offsetHeight+6:8;/* v0.24.2 格子不壓到上方的描述和倒數條 */
      for(let i=cur;i<Math.min(cur+1,s.seq.length);i++){const q=s.seq[i],Z=QZ[q.z];const b=document.createElement('div');b.className='qbx';b.dataset.i=i;
        if(touch)b.classList.add('tch');b.innerHTML=`<em>${i+1}</em>${touch?'':`<kbd data-z="${q.z}">${arw?QARW[q.z]:q.z}</kbd>`}<b>${q.w}</b>`;el.appendChild(b);
        const bw=b.offsetWidth,bh=b.offsetHeight;const x=Z.x[0]*W+q.rx*Math.max(0,(Z.x[1]-Z.x[0])*W-bw),y=Z.y[0]*H+q.ry*Math.max(0,(Z.y[1]-Z.y[0])*H-bh);
        b.style.left=Math.round(clamp(x,8,W-bw-8))+'px';b.style.top=Math.round(clamp(y,Math.min(T0,H-bh-8),H-bh-8))+'px';boxes.push(b)}
      boxes[0].classList.add('now');timer()};
    const hit=i=>{if(i!==cur){end('ng');return}
      const b=boxes.find(x=>+x.dataset.i===i);if(b){b.classList.add('done')}sfx('click',.7);cur++;
      if(cur>=s.seq.length){end('ok');return}
      live=false;queueMicrotask(()=>{if(fin)return;showPair();live=true})};
    const kd=e=>{e.preventDefault();e.stopPropagation();if(!live||e.repeat)return;const KC=arw?{ArrowUp:'W',ArrowLeft:'A',ArrowDown:'S',ArrowRight:'D'}:{KeyW:'W',KeyA:'A',KeyS:'S',KeyD:'D'};const k=KC[e.code]||'?';
      if(['Shift','Control','Alt','Meta','CapsLock','Process','Unidentified'].includes(e.key)&&!KC[e.code])return;
      if(!'WASD'.includes(k)||k.length!==1){end('ng');return}
      hit(s.seq[cur].z===k?cur:-1)};
    document.addEventListener('keydown',kd,true);
    el.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();if(!live)return;const b=e.target.closest('.qbx');if(!b||b.classList.contains('done')){end('ng');return}hit(+b.dataset.i)});
    // 先出現描述，停一下再跳出格子（停頓的長度不固定，不能先按）
    setTimeout(()=>{if(fin)return;showPair();live=true},urnd(500,1000));
  })}
/* ---- 隨機意外：到了一個地方之後，偶爾會有東西突然砸下來 ---- */
/* v0.80.0 音效欄位：okA＝躲開時播的聲音；hs＝被打中時播的撞擊／受傷聲；audio 只在 hs 是空字串時當被打中的聲音（窗外流彈）。擲骰前一律不播。 */
const HAZ={
 1:[
  {id:'tube',env:'tube',audio:'glassbreak',okA:'whoosh',hs:'thud',t:'頭頂傳來「啪」的一聲。早就鬆脫的吊架撐不住了，天花板的燈管連著支架，整排垂了下來——',w:['閃避','翻滾','起身','後退'],hp:3,bleed:.4,ok:'你往旁邊一撲。燈管砸在剛剛站的地方，碎玻璃濺了一地。',ng:'燈管砸在肩膀上，碎玻璃劃開了皮膚。'},
  {id:'cart',env:'cart',audio:'thud',okA:'whoosh',hs:'thud',t:'走廊另一端傳來撞擊聲。一名感染者撞上停在牆邊的推車，推車失去平衡，朝你的方向滑了過來——',w:['閃避','貼牆','站穩','後退'],hp:3,ok:'你貼著牆讓開。推車撞上牆角翻倒，車上的東西散了一地。撞到推車的那個身影晃了晃，拖著腳往另一頭走開了。',ng:'推車撞在腿上，你整個人被掀倒在地。'},
  {id:'floor',env:'floor',audio:'woodimpact',okA:'whoosh',hs:'thud',t:'腳下的地板突然往下一陷。泡了水的木板底下早就爛了——',w:['跳開','抓住','撐起','爬開'],hp:3,frac:.2,ok:'你在地板塌下去之前跳開了。洞底黑漆漆的，聽得到水聲。',ng:'一條腿陷了進去，斷掉的木板刮過小腿。'},
  {id:'vent',env:'vent',audio:'woodimpact',okA:'whoosh',hs:'claw',t:'牆上那個大型通風口的鐵網「哐」地被撞開。有東西順著風管爬了過來，一隻灰白的手伸出來，往你的脖子抓——',w:['後仰','格擋','推開','後退'],hp:2,inf:5,ok:'你往後一仰，指甲擦過下巴。那隻手在空中抓了幾下，縮了回去。',ng:'那隻手抓住了你的衣領，指甲陷進脖子。你用力掙脫，留下幾道血痕。'},
  {id:'window',env:'window',audio:'farshotsglass',okA:'whoosh',hs:'',t:'外面傳來幾聲槍響，一發流彈打穿旁邊的窗戶，整片玻璃爆開——',w:['護臉','轉身','蹲下','後退'],hp:2,bleed:.6,ok:'你及時用手臂擋住臉。玻璃碎片打在袖子上，沙沙作響。',ng:'碎玻璃打在臉上和手上，到處都是細小的傷口。'}],
 2:[
  {id:'sign',env:'sign',audio:'thud',okA:'whoosh',hs:'thud',t:'頭頂傳來金屬斷裂的聲音。一塊招牌的固定架鏽斷了，招牌從三樓脫落，直直砸下來——',w:['閃避','撲倒','翻滾','起身'],hp:4,ok:'你往前一撲。招牌砸在背後，碎片彈到小腿上。',ng:'招牌的邊角擦過頭頂，你眼前一黑，跪倒在地上。'},
  {id:'truck',env:'truck',okA:'glassbreak',hs:'thud',t:'引擎的怒吼從轉角傳來。一台貨車失控衝上人行道，駕駛趴在方向盤上一動也不動——',w:['跳開','翻滾','爬開','起身'],hp:5,frac:.25,ok:'你往旁邊的公車候車亭一跳。貨車撞進路邊店面的玻璃門，警報器響個不停。',ng:'後照鏡掃過你的身體，你被撞飛出去，摔在柏油路上。',alarm:1},
  {id:'ac',env:'ac',audio:'woodimpact',okA:'whoosh',hs:'thud',t:'樓上一台窗型冷氣連著鏽掉的支架，從窗框裡滑了出來，直直往下掉——',w:['閃避','後退','站穩','閃避'],hp:4,ok:'冷氣砸在腳邊，外殼碎成兩半。你的心跳好一陣子才慢下來。',ng:'冷氣的邊角砸中了你的手臂，整條手臂都麻了。'},
  {id:'pipe',env:'pipe',audio:'thud',okA:'whoosh',hs:'thud',t:'旁邊臨時搭的鷹架被風吹得一直搖晃，上面沒綁牢的鋼管一根接一根滑落——',w:['閃避','掩護','翻滾','爬開'],hp:3,bleed:.3,ok:'你縮到一台車後面。鋼管砸在引擎蓋上，叮叮噹噹滾了一地。',ng:'一根鋼管彈起來，打在你的背上。'},
  {id:'crow',env:'crow',audio:'whoosh',okA:'whoosh',hs:'claw',t:'一隻眼睛發白的烏鴉從電線上俯衝下來，直撲你的臉——',w:['揮開','護臉','格擋','後退'],hp:2,inf:4,ok:'你一揮手，牠撞在路燈上，掉進水溝裡不動了。',ng:'牠的爪子抓破了你的臉頰，嘴裡有股腐爛的味道。'}]
};
// 只標記既有物理意外；不把污染、火焰或持續扣血變成部位傷勢。
for(const [ch,types] of [[1,['blunt','blunt','blunt','slash','slash']],[2,['blunt','blunt','blunt','blunt','pierce']]])HAZ[ch].forEach((h,i)=>h.woundDt=types[i]);
/* v0.66.0（主人 2026-11-25 第 4.2 節，選 B）：十種隨機意外改成背景敏捷豁免（不再是 QTE）。通風口的手還沒抓到人，是躲開的事：敏捷。
   出現機率、挑人、傷害、感染、流血、傷勢、警戒、音效、冷卻都照舊。 */
for(const [ch,dcs] of [[1,[11,11,12,12,12]],[2,[12,13,12,12,11]]])HAZ[ch].forEach((h,i)=>{h.st='AGI';h.dc=dcs[i]});
/* v0.67.0 隨機意外的場所條件（主人實玩回饋 SPEC_POLISH_AFTER_v0.66.0 第五節）：
   每一筆 HAZ 的 env 要在這個地方的環境標記裡才會抽到；標記照節點（HZN）→ 地點（HZL）的順序查，沒寫就是沒有。
   tube 天花板有燈管、cart 有推車的走廊或工作區、floor 泡水爛掉的木頭地板、vent 大型通風口或風管、window 靠窗（窗外有槍聲）、
   sign 有店家招牌的街道、truck 有車會開過來的路邊、ac 樓上有窗型冷氣、pipe 臨時搭的鷹架、crow 戶外。
   301 出生客房（還在房裡的開場）一律不出通用意外（HZBAN）。同一個地方同一種意外只發生一次（G.hzDone，舊存檔沒有就當作空的）。
   機率、冷卻、DC、傷害都沒動；抽人、抽意外照舊走 RNG（種子）。 */
const HZBAN=['A1','A2','A1w','A1m','A1d','A1z','AO2','AO3','AO4','AO5'];
const HZL={A:['cart'],B:['cart'],C:[],D:['ac','crow','window'],E:['tube','cart'],G:['tube','vent'],I:['cart'],R:['crow'],Y:['cart'],
 J:['sign','truck','ac','crow'],K:['ac','crow'],M:['tube'],Q:['crow','pipe'],BQ:['crow','pipe'],U:['tube','vent'],V:['sign','truck','ac','crow'],Z:['sign','truck','ac','crow'],X:['crow'],
 T:['tube'],O:['tube','cart'],OF:['tube','cart'],OB:['tube','cart','vent'],L:['tube'],S:['tube','cart'],N:['tube'],CA:['crow','pipe'],BA:['crow'],PP:['tube'],WP:['crow'],W:['crow'],BM:['crow'],
 SA:['tube','vent'],SB:['tube','vent'],SC:['tube','vent']};
const HZN={
 /* 三樓：客房、樓梯、小隔間沒有推車；靠窗的地方才有窗 */
 A3x:[],A4b:[],A4c:[],A4h:[],AUe:[],AUs:[],A6e:[],AT3:[],AQ:[],
 AT2:['window'],A6b:['window','cart'],AD1:['tube','floor','cart'],
 /* 二樓：窗邊的槍擊都是寫好的劇情，不再疊隨機的窗戶 */
 B2p:[],B2m:[],B2b:[],BD3:[],BD5:[],BXQ:[],
 /* 一樓後場 */
 E2o:['tube'],E2s:['tube'],E1s:[],E5:['tube'],E6:['tube'],ED1:['tube'],H5:['tube'],EXQ:[],
 /* 地下：停車場只有燈管；排風口、設備層才有大型風管 */
 P1:['tube'],P2:['tube'],P4:['tube'],P1k:['tube'],P2b:['tube'],PD1:['tube'],PD2:['tube'],PD3:['tube'],PD4:['tube'],P2c:['tube','vent'],G2:['tube'],G2g:['tube'],G1c:['tube'],GD4:['tube'],GXQ:[],
 CXQ:[],DXQ:[],RXQ:[],K4:['crow'],
 M1:['tube','window'],M4:['crow'],MD3:['crow'],MD4:['crow'],MD5:['crow'],/* 街區 PR 2：便利商店外面的三張牌在戶外，不會掉燈管 */M3s:['tube','crow'],M5:['sign','truck','crow'],
 J2:['tube'],T2:['crow'],O0:['crow'],Orv:['crow'],OBy:['crow'],OE6:['tube'],OB2:['tube','vent'],L0:['crow'],S0:['cart'],S1:['tube','cart','window'],S3:['tube','vent'],
 BA2:['tube'],BA3:['tube'],BA4:['tube'],PP0:['crow'],PP5:['crow'],PP5t:['crow'],PP5w:['crow'],PP6:['crow'],WP3:['tube'],WP4:['tube'],WP5:['tube'],WP5b:['tube'],
 CA3:[],CA4:[],CA5:[],Q2:[],Q4:['crow'],QD1:[],QD3:['crow'],QD4:['crow'],/* 街區 PR 3：帳篷裡沒有鷹架；通風井、工具間沒有燈管 */UD3:['vent'],UD5:['vent']};
const hzBanned=id=>HZBAN.includes(id);
function hzEnvOf(id,L){return HZN[id]||HZL[L]||[]}
function hzCands(id,L){const env=hzEnvOf(id,L),done=(G.hzDone&&G.hzDone[id])||[];return [...HAZ[1],...HAZ[2]].filter(h=>env.includes(h.env)&&!done.includes(h.id))}
function hzMark(id,H){if(!id)return;G.hzDone=G.hzDone||{};(G.hzDone[id]=G.hzDone[id]||[]).push(H.id)}
async function hazard(nd){
  if(G.over||G.fight||!nd||nd.noHaz||nd.trade||nd.rest)return false;
  if(hzBanned(G.node))return false;/* v0.67.0 301 出生客房（還在房裡的開場）不出通用意外，冷卻也不動 */
  if(G.hazCd>0){G.hazCd--;return false}
  const cs=hzCands(G.node,G.lv);if(!cs.length)return false;/* v0.67.0 這裡沒有合理的意外就略過，不設冷卻 */
  if(RNG()>=DF().haz)return false;
  const ts=able();if(!ts.length)return false;
  G.hazCd=3;const p=pick(ts);const H=pick(cs);hzMark(G.node,H);
  out(MP()?`${nm(p)}——${H.t}`:H.t,'bad');push();draw();/* v0.80.0（主人 2026-12-06 定案）：擲閃避之前不播任何聲音，結果出來才播（見 applyHaz） */
  const prior=LASTJ;let c;try{c=await check(p,H.st,H.dc,'躲開意外',H.st==='AGI'&&tr(p,'legs')?2:0,{bg:'豁免'})}finally{LASTJ=prior}
  await applyHaz(p,H,c.ok);return !!G.over}
async function applyHaz(p,H,ok){
  if(ok){if(H.okA)snd(H.okA,1);out(H.ok,'good');await deathCheck();return}
  out(`${MP()?nm(p)+'：':''}${H.ng}`,'dmg');
  /* v0.80.0：被打中只播一次撞擊聲：標好的 hs；hs 是空字串（事件聲本身就是傷害來源，例如窗外流彈）才播 audio。躲開只播 okA。 */
  const d=Math.max(1,Math.round(H.hp*DF().dmg));const hitA=H.hs||H.audio;if(hitA)snd(hitA,H.hs?.7:1);hurtP(p,d);/* v0.67.0 受傷聲照每一筆標好的 hs，不看文字 */p.taken=(p.taken||0)+d;
  if(H.inf){const b=p.inf;addInf(p,H.inf);if(p.inf>b)out(`感染 +${p.inf-b}。`,'dmg',true)}
  if(H.bleed&&RNG()<H.bleed){p.bleed=Math.min(2,p.bleed+1);out('傷口開始流血。','dmg',true)}
  if(false&&H.frac){p.frac=1;out(`<b>骨折</b>：${MP()?nm(p)+'的':''}腿使不上力。有效敏捷 −3，連帶影響相關攻防、先攻；用夾板固定或止痛藥生效期間解除。`,'dmg',true)}
  await woundImpact(null,{n:'環境撞擊',dt:H.woundDt||null},p,{damage:d,crit:false,shield:false,control:false});
  if(H.alarm)addAlarm(H.alarm,p);
  loseSan(p,1);push();draw();await deathCheck()}
/* v0.66.0 偷襲開場的 QTE（ambushQte）拿掉了：敵方突襲只給突襲者先攻 +4，不扣血、不反應（主人 2026-11-25 第 6.3 節選 C） */
/* ---- 劇情裡寫好的 QTE：結果裡放 qte:{t,lab,ok:{...},ng:{...}} ---- */
async function storyQte(res,actor){
  const q=res.qte;const p=actor&&!actor.dead&&!actor.down?actor:able()[0];if(!p)return null;
  const ok=await qte(p,{t:q.t,w:q.w,n:q.n});const sub=ok?q.ok:q.ng;
  if(sub){resultAudio(sub);if(sub.t)out(sub.t,ok?'good':'bad');await outcome(sub,p)}
  return sub}

/* ---- v0.65.0 劇情裡的危險檢定：結果裡放 hz:{st,dc,l,t,ok:{...},ng:{...}}（主人 2026-11-24 定案：身體對抗、身體承受改用能力檢定，不在 QTE 裡加骰子）
   由實際做這件事的人擲；mask＋mk：戴著有濾罐的防毒面具就直接走 mk，不擲。檢定沿用一般檢定，不覆蓋劇情主檢定的 LASTJ。 */
async function storyHz(res,actor){
  const q=res.hz;const p=actor&&!actor.dead&&!actor.down?actor:able()[0];if(!p)return null;
  if(q.t)out(MP()?`${nm(p)}——${q.t}`:q.t,'bad');if(q.audio)resultAudio(q);/* v0.67.0 已經發生的事（槍響、玻璃碎）先響，成敗都聽得到 */
  let sub,good=true;
  if(q.mask&&q.mk&&maskWorn(p)&&p.mf>0)sub=q.mk;
  else{const prior=LASTJ;let c;try{c=await check(p,q.st,q.dc,q.l||STN[q.st]+'檢定',0,q.vis?null:{bg:q.bk||'豁免'})}finally{LASTJ=prior}sub=c.ok?q.ok:q.ng;good=c.ok}/* v0.66.0 被動的危險在背景擲；vis＝玩家自己選了要做的事，照樣跳骰子 */
  if(sub){resultAudio(sub);if(sub.t)out(sub.t,good?'good':'bad');await outcome(sub,p)}
  return sub}

/* ---- 輸入密碼：由選這個選項的人自己輸入（不會替玩家記住任何東西） ---- */
async function askCode(p,t){
  await flush();const id=G.rid+'-c'+(++QSEQ);const spec={id,to:p.pid,kind:'code',t};
  if(!MP()||p.pid===MYPID)return await codeLocal(spec);
  if(MP())out(`${nm(p)}蹲在保險箱前面轉著轉盤……`,'sys',true);
  E('q',spec);return await new Promise(res=>{QTE_WAIT[id]=res;setTimeout(()=>{if(QTE_WAIT[id]){delete QTE_WAIT[id];res('')}},60000)})}
function codeLocal(s){return new Promise(done=>{
  const st=$('#stage');const el=document.createElement('div');el.id='qcode';let v='';
  const draw=()=>{el.innerHTML=`<div class="box"><p class="note">${s.t||'四位數。'}</p><div class="code">${(v+'____').slice(0,4).split('').join(' ')}</div><div class="keys">${[1,2,3,4,5,6,7,8,9,0].map(n=>`<button class="btn" data-k="${n}">${n}</button>`).join('')}</div><div class="seg" style="justify-content:center"><button class="btn" data-k="del">刪除</button><button class="btn" data-k="go" ${v.length===4?'':'disabled'}>轉好了</button><button class="btn" data-k="no">算了</button></div></div>`};
  const fin=r=>{document.removeEventListener('keydown',kd,true);el.remove();done(r)};
  const press=k=>{if(k==='del')v=v.slice(0,-1);else if(k==='go'){if(v.length===4)return fin(v)}else if(k==='no')return fin('');else if(v.length<4)v+=k;sfx('click',.5);draw()};
  const kd=e=>{if(/^[0-9]$/.test(e.key))press(e.key);else if(e.key==='Backspace')press('del');else if(e.key==='Enter')press('go');else if(e.key==='Escape')press('no');else return;e.preventDefault();e.stopPropagation()};
  el.addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b){e.stopPropagation();press(b.dataset.k)}});
  document.addEventListener('keydown',kd,true);draw();st.appendChild(el)})}
async function storyCode(res,actor){
  const q=res.code;const p=actor&&!actor.dead&&!actor.down?actor:able()[0];if(!p)return null;
  const v=await askCode(p,q.t);const ok=v===q.ans;
  out(v?`轉盤：${v.split('').join('，')}。`:'你放開了轉盤。','sys',true);
  const sub=v?(ok?q.ok:q.ng):null;if(sub){resultAudio(sub);if(sub.t)out(sub.t,ok?'good':'bad');await outcome(sub,p)}
  return sub}
