/* ================= 麥琪・雷爾戈：格鬥節奏、破綻判讀（原本能反制）、專武與照片（v0.73.0 劇情角色完整重製範本） ================= */
/* 規格：docs/MAGGIE_SPEC.md。節奏只存在於戰鬥中的麥琪身上（p.rhy，0～3）；這個檔案集中處理它的取得、流失、清除與顯示，
   其他模組只在固定幾個位置呼叫：hitBonus／dmgOf（加成）、attack（技能消耗與結算）、strike（反制）、hurt／hurtP／roundEnd（流失）、startFight／endFight（清除）。 */
const RHY_MAX=3;
const RHY_NAME=['尚未進入節奏','找到節奏','掌握節奏','格鬥優勢'];
const RHY_GET=['','找到了節奏','掌握了節奏','進入格鬥優勢'];
const isMaggie=p=>!!p&&p.kind==='maggie';
/* 只有戰鬥中、能行動的麥琪才算有節奏；倒地、死亡、失控、撤離、脫隊一律當作 0（狀態另外在 rhyClear 清掉） */
const rhyLive=p=>!!(G&&G.fight&&isMaggie(p)&&!p.dead&&!p.down&&!p.mad&&!p.away&&teamHere(p));
const rhyOf=p=>rhyLive(p)?clamp(p.rhy|0,0,RHY_MAX):0;
/* 纏鬥：1 層命中 +1、2 層命中 +2、3 層命中 +2 且傷害 +1；只給近戰與徒手（用空彈槍當棍子、遠程、投擲、噴火器都不算） */
function rhyBonus(p,w){if(!w||w.kind!=='melee'||w.bash)return {hit:0,dmg:0};const r=rhyOf(p);return {hit:r>=2?2:r,dmg:r>=3?1:0}}
/* 一次攻擊行動開始時拍下的快照（趁勝追擊（原連環重拳）各下共用，不因第一下受傷而重算）；沒有快照就看當下的節奏 */
const rhyDmgOf=(p,w)=>p&&p.rbSnap?p.rbSnap.dmg:rhyBonus(p,w).dmg;
function rhyNote(p,from,to){const d=to-from;outMe([p],`節奏 ${d>0?'+':'−'}${Math.abs(d)}`,d>0?'good':'dmg')}/* v0.74.4 只給本人看的短字（隊友不用看到） */
function rhyAdd(p,n,why){if(!rhyLive(p)||!n)return 0;const b=clamp(p.rhy|0,0,RHY_MAX),a=clamp(b+n,0,RHY_MAX);p.rhy=a;if(a!==b&&why!=='cost'){rhyNote(p,b,a);if(a===RHY_MAX&&b<RHY_MAX)maggieSay(p,'full')}return a-b}
function rhyClear(p){if(!p)return;p.rhy=0;p.counter=0;p.rhyKey=null;p.rhyAcc=null;p.rbSnap=null;p.cFist=0;p.corn=0}
/* 實際受傷：節奏 −1。同一個敵方行動（多段、連續命中）只扣一次；戰內持續傷害（流血、燃燒）、反傷與危險檢定各自算獨立事件 */
function rhyHurt(p){const F=G&&G.fight;if(!F||!rhyLive(p))return;
  const key=F.rhyKey||('x'+(F.rhyN=(F.rhyN||0)+1));if(p.rhyKey===key)return;p.rhyKey=key;
  if(p.hp<=0){rhyClear(p);return}
  if(clamp(p.rhy|0,0,RHY_MAX)>0)rhyAdd(p,-1);
  if(p.hp<=p.max*.4)maggieSay(p,'low');else maggieSay(p,'hurt');
  if(corneredOn(p)&&!p.corn){p.corn=1;out(`【困獸之鬥】${nm(p)}被逼到絕境，擋下的傷害變多了；破綻判讀成功時，還能借力喘口氣。`,'good',true)}}/* v0.74.1 啟動提示：每場戰鬥一次，緊接在低血量台詞之後 */
/* 一次行動（普通攻擊、技能、雙持）的節奏帳：attack 只記錄，整次行動做完才由 execAct 結算一次 */
function rhyAcc(p,add){const A=p.rhyAcc=p.rhyAcc||{exec:0,hit:0,dealt:0,cost:0,miss:1};A.exec+=add.exec||0;A.hit+=add.hit||0;A.dealt+=add.dealt||0;if(add.cost){A.cost=1;A.miss=Math.max(A.miss||1,add.miss||1)}}
function rhySettle(p,counter){const A=p&&p.rhyAcc;if(p)p.rhyAcc=null;if(!A||!A.exec||!rhyLive(p))return;
  if(A.cost){if(!A.hit)rhyAdd(p,-A.miss);return}/* 消耗節奏的專武技能：不增加節奏，完全落空再多扣 */
  if(counter){if(!A.hit)rhyAdd(p,-1);return}/* 破綻判讀的反擊：不恢復節奏，完全落空仍照近戰落空扣一層 */
  if(A.dealt)rhyAdd(p,1);else if(!A.hit)rhyAdd(p,-1)}
/* ---- 台詞（主人 2026-11-30 定稿）：短句、不洗版；每場戰鬥同一句有次數上限，機率用 RNG（只有出現機率 <1 的句子才會用到亂數） ---- */
const MAGGIE_SAY={open:['我醜話說在前，我並不想動手，但這是你逼我的。',1],atk:['這一下，是你自找的。',2,.2],flurry:['別眨眼。',9],break:['站不穩了吧。',9],counter:['太慢了。',9],full:['我找到節奏了。',2],
  hurt:['……痛。但還沒完。',2,.35],low:['這只是一點擦傷罷了。',1],kill:['我已經給過你機會了。',2,.5],ally:['撐住！我過去！',2],loot:['有用，收好。',99,.3],rest:['先說重點，我們還活著，這就夠了。',99]};
function maggieSay(p,k){if(!isMaggie(p)||p.dead||p.down||p.mad||p.away)return;const d=MAGGIE_SAY[k];if(!d)return;
  const F=G&&G.fight;const bag=F?(F.say=F.say||{}):null;if(bag){if((bag[k]||0)>=d[1])return}
  if(d[2]!=null&&RNG()>=d[2])return;if(bag)bag[k]=(bag[k]||0)+1;
  out(`${nm(p)}：「${d[0]}」`,'sys',true)}
const maggieAllySay=down=>{for(const q of (G.players||[]))if(q!==down&&isMaggie(q))maggieSay(q,'ally')};
/* ---- 困獸之鬥（v0.74.0，破綻判讀的低血量延伸）：戰鬥中生命在上限 40% 以下，多擋 1 點傷害（像護甲，穿透護甲的攻擊擋不掉），破綻判讀成功時再恢復 2 點生命 ---- */
const corneredOn=p=>!!(p&&G&&G.fight&&isMaggie(p)&&p.hp>0&&p.hp<=p.max*.4);
/* ---- 破綻判讀（原本能反制） ---- */
const counterCan=p=>rhyLive(p)&&!p.skip&&!p.dazed;
/* 符合條件的敵方攻擊：單體、普通、近戰。排除槍擊、弓弩、投擲、火焰、範圍、蓄力預告、QTE、危險檢定 */
function counterElig(f,mv){if(!mv)return false;if(mv.tele||mv.all||mv.sweep||mv.qte||mv.cover||mv.rng||mv.gun||mv.shot||mv.flame||mv.snipe||mv.pounce||mv.qguard||mv.exposure)return false;
  if(typeof hzOf==='function'&&hzOf(f,mv))return false;return true}
function counterArm(p){const F=G.fight;if(!F||!isMaggie(p)||!rhyLive(p))return false;
  if(p.counter){out(`${nm(p)}已經擺好反制架勢了。`,'sys');return false}
  if(rhyOf(p)<1){out(`${MP()?nm(p)+'的':'你的'}格鬥節奏還不夠，擺不出反制架勢。`,'sys');return false}
  rhyAdd(p,-1,'cost');p.counter=1;
  out(`${nm(p)}放低重心，盯著牠們的肩膀。到下次行動前，被單體近戰攻擊時有七成機會閃開並反擊。`,'sys');return true}
/* 敵人要攻擊麥琪時呼叫；回傳 true＝這一擊被閃開、已經反擊完 */
async function counterTry(f,mv,t){if(!t.counter)return false;
  if(!counterCan(t)){t.counter=0;return false}
  if(!counterElig(f,mv))return false;
  t.counter=0;/* 第一次符合條件的攻擊就用掉架勢，成功或失敗都一樣 */
  if(RNG()<.7){snd('whoosh');out(`${f.n}撲向${nm(t)}——身體比腦袋先動，側身讓開，順勢反擊。`,'good');maggieSay(t,'counter');
    if(corneredOn(t)){const b=t.hp;t.hp=Math.min(t.max,t.hp+2);if(t.hp>b)out(`借力反擊——${nm(t)}撐著最後一口氣，生命 +${t.hp-b}。`,'good')}/* 困獸之鬥 */
    await counterHit(t,f);return true}
  out(`${nm(t)}想要反制，但慢了半拍。`,'sys',true);return false}
/* 反擊用手上能用的近戰武器；右手、左手都沒有近戰武器就改用空手，不會自動開槍 */
async function counterHit(p,f){const F=G.fight;F.actTok=(F.actTok||0)+1;p.rhyAcc=null;
  let h=null;for(const x of ['R','L']){const {g,w}=handW(p,x);if(!h&&g&&w.kind==='melee')h=x}
  p.cFist=h?0:1;
  try{await attack(p,h||'R',null,f.id,true)}finally{p.cFist=0}
  rhySettle(p,true)}
/* ---- 冠軍指虎、照片 ---- */
/* 冠軍指虎只有麥琪能拿；脫手後仍可以由隊友踢回、撿起來交還麥琪，但別的角色不能裝備、拿走或據為己有 */
const gearLocked=(g,p)=>!!g&&g.id==='knuckles'&&!isMaggie(p);
/* 耐久文字狀態（用實際比例比較，沒有未定義區間） */
function durState(cur,max){if(!(max>0))return '';if(cur<=0)return '永久損毀';const r=cur/max;return r>.8?'完好':r>.6?'輕微磨損':r>.4?'明顯磨損':r>.2?'嚴重損傷':'瀕臨損毀'}
/* ---- 探索專長：交涉與談判 ----
   選項有 neg:1（明確的人際交涉事件標記，不靠選項文字判斷）、檢定的是魅力、不在戰鬥中、而且擲骰的就是麥琪本人，魅力檢定 +2。
   預設擲骰者的選擇、檢定的實際加值共用這一個函式，所以預覽與結果一致；不給隊友加成。 */
const maggieNeg=(p,c)=>!!(c&&c.neg&&c.k==='CHA')&&isMaggie(p)&&!(G&&G.fight);
const negBonus=(p,c)=>maggieNeg(p,c)?4:0;
/* 外套與律師證只有麥琪能拿、能穿 */
const itemLocked=(k,p)=>(k==='lawid'||k==='mcoat')&&!isMaggie(p);
/* 據理力爭：帶著律師證，每個區域第一次交涉檢定失敗時重擲一次（記在角色身上，讀檔、重連、回到同一區都不會重置） */
const argueCan=(p,c)=>maggieNeg(p,c)&&hasI(p,'lawid')&&!(p.argZ||[]).includes(String(G.lv));
function argueUse(p){p.argZ=p.argZ||[];p.argZ.push(String(G.lv))}
/* ---- 介面 ---- */
/* 三格節奏指示：用文字與小格呈現，不顯示 0／3 這種數字 */
function rhyMarkup(p){if(!isMaggie(p)||!G||!G.fight)return '';const r=rhyOf(p);
  return `<div class="rhy" data-rhy="${r}" aria-label="格鬥節奏：${RHY_NAME[r]}"><small>節奏</small><span class="rhc">${[1,2,3].map(i=>`<i class="${i<=r?'on':''}"></i>`).join('')}</span><b>${RHY_NAME[r]}</b>${p.counter?'<em>反制架勢</em>':''}${corneredOn(p)?'<em>困獸之鬥</em>':''}</div>`}
/* 角色頁與選角頁共用的完整能力說明（核心機制、天賦、主動技能、專屬武器與專武技能、專屬道具、探索專長） */
function maggieAbilityRows(pr){const rows=[`<b>核心機制・${pr.core}</b>　${pr.cored}`,`<b>天賦・${pr.p}</b>　${pr.pd}`,`<b>主動技能・${pr.actn}</b>　${pr.actd}`,...(pr.cnn?[`<b>被動・${pr.cnn}</b>　${pr.cnnd}`]:[])];
  for(const [id] of pr.gear||[]){const w=WEAP[id];if(!w||!w.sig)continue;rows.push(`<b>專屬武器・${w.n}</b>　${pr.wd||w.d}（耐久上限 ${w.dur}）`);for(const k of w.sk)if(SKILL[k]&&SKILL[k].rhy)rows.push(`<b>專武技能・${SKILL[k].n}</b>　${SKILL[k].d}`)}
  rows.push(`<b>專屬道具・${ITEMS.lawid.n}、${ITEMS.mcoat.n}</b>　${pr.idesc}`,`<b>探索專長・${pr.ex}</b>　${pr.exd}`);return rows}
/* 技能為什麼不能用（回傳空字串＝可以用） */
function rhyBlock(p,S){if(!S||!S.rhy)return '';return rhyOf(p)<S.rhy?'格鬥節奏還不夠':''}
/* ---- 存檔遷移（冪等） ---- */
function maggieMigrate(g){const mx=WEAP.knuckles.dur;
  for(const p of g.players||[]){
    if(isMaggie(p)){
      p.actUsed=0;p.combo=0;p.argZ=Array.isArray(p.argZ)?p.argZ:[];
      if(!g.fight||!g.fight.foes){p.rhy=0;p.counter=0}else{p.rhy=clamp(p.rhy|0,0,RHY_MAX);p.counter=p.counter?1:0}
    }
    for(const x of p.gear||[])if(x&&x.id==='knuckles'&&x.dur!=null&&x.dur>mx)x.dur=mx;
  }
  for(const q of g.ground||[])if(q&&q.g&&q.g.id==='knuckles'&&q.g.dur!=null&&q.g.dur>mx)q.g.dur=mx}
/* ---- 趁勝追擊的連打演出（主人 2026-12-11 定案，見 docs/DESIGN.md「趁勝追擊的連打節奏」）----
   四下的骰子在 attackCore 一次擲完，這裡只管播放：每一下固定隔 FLURRY.beat 毫秒出拳，命中、沒中都一樣；
   左拳（原圖）、右拳（左右鏡射）交替；沒中只播揮拳弧線（鈍擊圖前 4 格）往前帶過去淡出，不播撞擊、敵人卡不晃，配原本的揮空聲。
   命中的拳擊聲、圖、血條更新時間點沿用鈍擊特效（BLUNT_TIMING.impact）。前一拳的碎散還沒播完就出下一拳，所以同時畫好幾個。
   連線：房主每一下送一個 flurry 事件；隊友收到第一下後延後 FLURRY.buffer 毫秒起拍，之後照自己的時鐘每 beat 毫秒播一下，網路快慢不影響間隔。
   這裡不擲骰、不用亂數、不改任何數值。 */
const FLURRY={beat:320,get impact(){return BLUNT_TIMING.impact},whiff:300,swing:135,missAt:100,buffer:120,fx:[],raf:0,seq:null,rseq:null};
/* 進戰鬥就把鈍擊特效圖載好（隊伍裡有人帶冠軍指虎時）：單人原本就會等它，連線的房主和隊友原本不會先載，第一次用招可能多等 */
function flurryPreload(){const F=G&&G.fight;if(!F||typeof Image!=='function')return;const key=F.musicId||F;if(FLURRY.pre===key)return;/* 同一場戰鬥只叫一次（隊友端每次收到狀態都會進來） */
  if((G.players||[]).some(p=>(p.gear||[]).some(x=>x&&x.id==='knuckles'))){FLURRY.pre=key;loadBluntVfx().catch(()=>{})}}
function flurryBegin(n){FLURRY.seq={t0:0,n,end:0,live:1,battle:G.fight};if(typeof Image==='function')loadBluntVfx().catch(()=>{});return 1}
/* 連打播放中：打死敵人不停下來等倒地演出，剩下的拳照拍子補在牠身上（kill 用） */
function flurryLive(){const Q=FLURRY.seq;return !!(Q&&Q.live&&G&&G.fight===Q.battle)}
/* 隊友端連打播放中：文字不等逐字顯示，免得拖慢下一拳（pump 用） */
function flurryRemoteLive(){const Q=FLURRY.rseq;return !!(Q&&performance.now()<Q.t0+Q.n*Q.beat+FLURRY.impact)}
function flurryClear(){document.querySelectorAll('#foes .zc-flurry-fx').forEach(e=>e.remove());document.querySelectorAll('#foes .foe.zc-blunt-react').forEach(e=>{e.classList.remove('zc-blunt-react');e.style.removeProperty('--zc-blunt-x')})}
/* 畫一拳：ms 是這一拳開始後過了幾毫秒；回傳敵人卡要晃的位移 */
function flurryDraw(ctx,fx,ms,cx,cy,k,w,reduced){const S=BLUNT_SHEET,dir=fx.right?-1:1;let f,a=1,dx=0,dy=0,shake=0;
  if(fx.hit){f=reduced?5:bluntFrame(ms);if(reduced)a=Math.min(1,ms/120)*Math.max(0,1-ms/BLUNT_TIMING.total);else{const h=ms-FLURRY.impact;if(h>=0)shake=dir*Math.sin(h*.1)*Math.exp(-h/65)*Math.min(5,w*.025)}}
  else{const q=Math.max(0,(ms-FLURRY.swing)/(FLURRY.whiff-FLURRY.swing));f=reduced?3:Math.min(3,bluntFrame(ms));a=reduced?Math.max(0,1-ms/FLURRY.whiff):1-q;dx=(.5+q*.5)*S.cw*.16*k;dy=-(.5+q*.5)*S.ch*.1*k}
  if(f>=0&&a>0){ctx.save();ctx.globalAlpha=a;ctx.translate(cx,cy);ctx.scale(dir,1);ctx.drawImage(BLUNT_VFX.image,f%4*S.cw,Math.floor(f/4)*S.ch,S.cw,S.ch,dx-S.hx*k,dy-S.hy*k,S.cw*k,S.ch*k);ctx.restore()}
  return shake}
function flurryRender(){FLURRY.raf=0;const now=performance.now();
  FLURRY.fx=FLURRY.fx.filter(x=>now-x.t<(x.hit?BLUNT_TIMING.total:FLURRY.whiff)&&!document.hidden&&G&&!G.over&&G.rid===x.rid&&G.fight&&G.fight.musicId===x.mid);
  if(!FLURRY.fx.length||!BLUNT_VFX.image){flurryClear();if(FLURRY.fx.length)FLURRY.raf=requestAnimationFrame(flurryRender);return}
  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
  for(const id of new Set(FLURRY.fx.map(x=>x.id))){const card=document.querySelector('#foes .foe[data-id="'+id+'"]');if(!card)continue;
    let canvas=card.querySelector('.zc-flurry-fx');if(!canvas){canvas=document.createElement('canvas');canvas.className='zc-flurry-fx';canvas.setAttribute('aria-hidden','true');card.appendChild(canvas)}
    const w=card.clientWidth,h=card.clientHeight,d=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
    const ctx=canvas.getContext('2d');if(!ctx)continue;ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
    const fin=card.querySelector('.fin'),hp=card.querySelector('.fhp .hpb');
    let cx=w*.6,cy=h*.35;if(hp){cx=hp.offsetWidth/2;cy=hp.offsetHeight/2;for(let e=hp;e&&e!==card;e=e.offsetParent){cx+=e.offsetLeft;cy+=e.offsetTop}}
    if(fin){ctx.beginPath();ctx.rect(fin.offsetLeft,0,fin.clientWidth,h);ctx.clip()}
    const k=Math.min(w*.73,h*2.15)/432;let shake=0;
    for(const fx of FLURRY.fx)if(fx.id===id)shake+=flurryDraw(ctx,fx,now-fx.t,cx,cy,k,w,reduced);
    if(!reduced){card.classList.add('zc-blunt-react');card.style.setProperty('--zc-blunt-x',shake+'px')}}
  FLURRY.raf=requestAnimationFrame(flurryRender)}
/* 播一下。d={id 敵人,s 第幾下(0 起),hit,n 總下數,beat,state}；等到這一下的撞擊點（更新血條、跳「未命中」）才回來 */
async function playFlurryBeat(d,remote=false,seq=0){
  if(!d||!G||!d.state||G.rid!==d.state.rid||G.node!==d.state.node||G.clock!==d.state.clock||!G.fight||remote&&(!Number.isSafeInteger(seq)||seq<=SLASH_VFX.stateSeq))return;
  const battle=G.fight,mid=battle.musicId,valid=()=>G&&!G.over&&G.rid===d.state.rid&&G.node===d.state.node&&G.fight&&(remote?G.fight.musicId===mid:G.fight===battle);
  const impact=()=>{if(!valid())return;if(remote){if(seq<=SLASH_VFX.stateSeq)return;SLASH_VFX.stateSeq=seq;setG(d.state)}else{push();draw()}};
  const quick=()=>{d.hit?sfx('fist',.9,900):sfx('miss');impact()};
  if(typeof requestAnimationFrame!=='function'||document.hidden){quick();return}/* 沒有畫面（背景分頁、測試環境）：只播聲音、更新狀態，不等 */
  const now=()=>performance.now(),beat=remote?Math.max(120,Math.min(600,Number(d.beat)||FLURRY.beat)):FLURRY.beat;let Q;
  if(remote){Q=FLURRY.rseq;if(!Q||Q.mid!==mid||d.s===0||now()>Q.t0+(d.s+1)*Q.beat+1000)Q=FLURRY.rseq={t0:now()+FLURRY.buffer-d.s*beat,n:d.n||4,beat,mid}}
  else{Q=FLURRY.seq;if(!Q||Q.battle!==battle)Q=FLURRY.seq={t0:0,n:d.n||4,end:0,live:1,battle};if(!Q.t0)Q.t0=now()-d.s*beat}
  const start=Q.t0+d.s*beat,late=now()-start;
  if(FAST&&late>beat){quick();return}/* 隊友端事件積太多、已經落後一拍以上：直接補上 */
  if(late<0)await wait(-late);
  if(!valid())return;
  const fx={id:d.id,hit:!!d.hit,right:d.s%2,t:now(),rid:G.rid,mid};FLURRY.fx.push(fx);Q.end=fx.t+(fx.hit?BLUNT_TIMING.total:FLURRY.whiff);
  if(fx.hit)sfx('fist',.9,900);else ZC_ASSET_LOADER.later(()=>sfx('miss'),FLURRY.missAt);
  if(!FLURRY.raf)FLURRY.raf=requestAnimationFrame(flurryRender);
  await wait(Math.max(0,FLURRY.impact-(now()-fx.t)));impact()}
async function flurryBeat(f,s,hit){const Q=FLURRY.seq,d={id:f.id,s,hit:hit?1:0,n:Q?Q.n:4,beat:FLURRY.beat,state:snap()};E('flurry',d);await playFlurryBeat(d)}
/* 整招收尾：等最後一拳的圖播完 */
async function flurryEnd(){const Q=FLURRY.seq;if(!Q)return;Q.live=0;if(typeof requestAnimationFrame==='function'&&!document.hidden){const rest=Q.end-performance.now();if(rest>0)await wait(rest)}if(FLURRY.seq===Q)FLURRY.seq=null}
