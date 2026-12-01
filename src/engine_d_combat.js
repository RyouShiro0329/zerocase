/* ================= 戰鬥 ================= */
/* 敵人名稱：只用類型名稱（詞綴只放在卡片標籤），同類型有多隻時加羅馬數字（感染者 I、感染者 II） */
const ROMAN=['I','II','III','IV','V','VI','VII','VIII','IX','X'];
function nameFoes(fs){const c={},k={};for(const f of fs)c[f.type]=(c[f.type]||0)+1;for(const f of fs){const b=FOE_SHORT[f.type]||'感染者';if(c[f.type]>1){k[f.type]=(k[f.type]||0)+1;f.n=b+' '+(ROMAN[k[f.type]-1]||k[f.type])}else f.n=b;if(lurkHid(f))f.n='不明的動靜'}}
// v0.25.0 獵食者：還沒被找到之前不顯示名字、立繪、血量與弱點（不洩漏身分）
const lurkHid=f=>!!(f&&f.hid&&FOES[f.type]&&FOES[f.type].lurk)
// 舊存檔：類型換成新名字，舊的變異詞條拿掉
const OLDTYPE={thin:'infected',dog:'infected',bloated:'incubator',riot:'devourer',looter:'cutter'};
function migrateG(g){if(!g)return g;if(g.stg)delete g.stg;
  // 技術債整理第 2 步（主人 2026-12-01 定案：遊戲還沒公開，不做轉換）：舊格式用位置記的「做過了」、快速翻、搜索點紀錄直接清掉，不讓它對到錯的選項
  {const old=k=>/\|\d+$/.test(k);for(const t of [g.used,g.sq])if(t)for(const k of Object.keys(t))if(old(k))delete t[k];
   if(g.rs)for(const s of Object.values(g.rs))if(s&&s.u)for(const k of Object.keys(s.u))if(/^\d+$/.test(k))delete s.u[k]}
  if(g.fight)for(const f of g.fight.foes||[])if(f.fdmgTotal==null)f.fdmgTotal=0;
  // v0.58.0 種子：舊存檔沒有就新給一個，從讀進來的這張卡開始照新規則
  if(!g.dk)g.dk={on:{},seen:[],cc:{},ret:null};/* v0.59.0 牌庫、抽牌格（路況在進地點時照種子補） */
  if(g.dk.on&&g.dk.on.A&&g.dk.on.A.length<10)delete g.dk.on.A;/* v0.60.0 三樓改成 10 個選路格，v0.59.0 開的 4～5 格重算 */
  {const m=/^AK(\d+)$/.exec(g.node||''),r=/^AK(\d+)$/.exec(g.dk.ret||'');/* v0.62.0 三樓改成走廊行動卡：停在選路格或接回選路格的舊存檔，改回走廊，進度照格子估 */
   const P=[0,1,2,3,4,5,5,7,9,10,11];if(m||r){g.ex=g.ex||{p:Math.max(0,(P[+(m||r)[1]]||1)-1),fresh:1,nx:null,quiet:0};if(m)g.node='AH';if(r)g.dk.ret='AH';g.dk.fk=null}}
  if(g.lv==='A'&&g.ex&&!g.xp){g.xp={k:0,seg:null,ne:0,seen:(g.dk.seen||[]).slice(),rooms:{},cc:0,mig:Math.max(1,g.ex.p||0)};if(/^A[SX][wme]$/.test(g.dk.ret||'')||g.dk.ret==='AH')g.dk.ret=null}/* v0.63.0 三樓改成情境探索：v0.62.0 的走廊進度轉成路線表上的段落 */
  if(g.node==='A1r')g.node='A1z';/* v0.63.1 301 改成情境：停在舊的房間第 2 張，接到準備出去 */
  if(g.sd==null){g.sd=newSeed();g.stp=0}RSTATE=seedKey(g.sd,g.stp||0,'idle');
  for(const p of g.players||[])woundMigrate(p);
  for(const p of g.players||[]){const e=p.resistExposure&&p.resistExposure.chlorine;if(e){e.entered=!!e.entered;e.minutes=clamp(Number(e.minutes)||0,0,29)}}
  // v0.57.0 旅館四層：廚房 F、洗衣房 H 併進一樓 E，停車場 P 併進地下 G
  {const M={F:'E',H:'E',P:'G'};if(M[g.lv])g.lv=M[g.lv];for(const k of ['route','lvSeen'])if(Array.isArray(g[k]))g[k]=[...new Set(g[k].map(L=>M[L]||L))];if(g.zal)for(const L of Object.keys(M))delete g.zal[L]}
  // v0.56.0 醫院拆成三層：舊存檔停在四樓（O2）或地下室（O3）的，地點改成新的那一層
  if((g.node==='O2'||g.node==='O3')&&g.lv==='O')g.lv=N[g.node].L;
  // v0.46.1 主人取消獨立閃躲：清除舊姿態與待執行指令，不改其他防守或回合進度
  for(const p of g.players||[])if(p.stance==='dodge')p.stance=null;
  // v0.66.0 舊的「全隊偷襲一輪」：已經打過的不退、還沒打的不補，清掉偷襲輪，讀檔後照常擲先攻開始
  if(g.fight&&g.fight.sneak&&(!g.fight.sneakBy||g.fight.sneak===2)){const F=g.fight,old=!F.sneakBy;F.sneak=0;F.sneakBy=null;F.group=null;F.pend={};F.resolving=0;F.cur=null;F.turn=0;F.first=false;F.round=Math.max(1,F.round||0);if(old)F.order=[]}
  if(g.fight&&g.fight.pend)for(const pid of Object.keys(g.fight.pend))if(g.fight.pend[pid]&&g.fight.pend[pid].a==='dodge')delete g.fight.pend[pid];
  // v0.49.0 舊存檔已預告的招式補上分類、抵抗與防守標記，保留既有目標與冷卻。
  for(const f of g.fight&&g.fight.foes||[]){const m=f.charge&&f.charge.m,cur=m&&(MOVES[OLDTYPE[f.type]||f.type]||[]).find(x=>x.n===m.n);if(cur)for(const k of ['dt','exposure','save','qguard']){if(cur[k]===undefined)delete m[k];else m[k]=cur[k]}}
  // v0.27.0 防毒面具改戴在「臉」；道具欄：舊存檔把身上的道具依序放進兩格。v0.29.0 特殊欄位：舊的道具欄資料只留手電筒、滅火器
  for(const p of g.players||[]){p.eq=p.eq||{};if(!('face' in p.eq))p.eq.face=null;if(p.eq.head&&p.eq.head.k==='gasmask'){p.eq.face=p.eq.head;p.eq.head=null}if(Array.isArray(p.tl))p.tl=p.tl.slice(0,TOOLN).map(k=>TOOLK.includes(k)?k:null);autoTools(p);
    /* v0.32.0 雙手武器只能雙手拿：舊存檔單手拿著的，改成雙手拿 */
    for(const gg of p.gear||[]){if(WEAP[gg.id]&&WEAP[gg.id].hands===2&&(gg.one||((p.hand||{}).R===gg.u)!==((p.hand||{}).L===gg.u))){gg.one=0;if(p.hand.R===gg.u||p.hand.L===gg.u){p.hand.R=gg.u;p.hand.L=gg.u}}}}
if(g.fight&&g.fight.foes){const F=g.fight;F.sl=F.sl||{};F.hb=F.hb||{};F.bg=F.bg||{};F.P=F.P||Math.max(1,(g.players||[]).length);for(const f of g.fight.foes){if(OLDTYPE[f.type])f.type=OLDTYPE[f.type];if(!FOES[f.type])f.type='infected';delete f.mut;if(FOES[f.type].shell&&f.shell==null)f.shell=0}nameFoes(g.fight.foes)}
  if(g.know)for(const k of Object.keys(g.know))if(!FOES[k])delete g.know[k];
  // v0.3.0 基礎規則：生命、經驗門檻、職業加成分開記、迷失改成發瘋
  if(!g.rules3&&g.players){const G0=G;G=g;try{for(const p of g.players){
    if(!p.bon){p.bon={};if(p.kind==='custom'&&OLD_BGST[p.bg])for(const [s,v] of Object.entries(OLD_BGST[p.bg]))p.bon[s]=v}
    p.lv=p.lv||1;p.xp=Math.max(p.xp||0,p.lv>1?XPT[p.lv-2]||0:0);
    if(p.lost){p.lost=0;p.dead=0;p.down=0;p.mad=g.mode==='mp'?1:0;p.fe=p.mad?100:90;p.hp=Math.max(1,Math.ceil((p.max||20)/2))}
    p.mad=p.mad||0;delete p.guard;p.stance=null;
    const r=p.max>0?p.hp/p.max:1;p.max=maxHp(p);if(p.hp>0)p.hp=Math.max(1,Math.min(p.max,Math.round(r*p.max)));}}finally{G=G0}g.rules3=1}
  // v0.8.1 理智改成恐懼值：fear＝(1−理智／舊上限)×100
  if(g.players){const G0=G;G=g;try{for(const p of g.players)if(p.fe==null){const ms=Math.max(1,msan(p));p.fe=p.mad?100:clamp(Math.round((1-clamp(p.san==null?ms:p.san,0,ms)/ms)*100),0,99);delete p.san}}finally{G=G0}}
  // v0.4.0 裝備欄：原本只有一格「穿著」，改成頭、身體、手臂、腿；身上帶美金
  if(g.players)for(const p of g.players){if(!p.eq){p.eq={head:null,body:null,arm:null,leg:null};let k=p.wear;if(k==='motogear')k='motoarm';if(k&&ITEMS[k])p.eq[ITEMS[k].slot||'body']={k,dur:p.wearDur||ITEMS[k].dur||0}}delete p.wear;delete p.wearDur;p.usd=p.usd||0;p.skUsed=p.skUsed||{}}
  // v0.5.0 天賦與技能：舊的職業背景與帶入能力換成一個天賦；舊角色沒有角色技能
  if(!g.rules5&&g.players){for(const p of g.players){if(p.kind==='custom'){const o=(p.traits||[]).find(t=>OLD_TAL[t])||p.bg;p.traits=[OLD_TAL[o]||(TALENT[o]?o:'keen')]}else p.traits=[];p.skill=p.skill||null;p.skArea=null;p.covering=0;p.grit=0;delete p.bg}g.rules5=1}
  if(g.fight&&g.fight.site===undefined)g.fight.site=null;
  // v0.8.0 時間：舊存檔從第 1 天清晨開始算
  if(g.clock==null)g.clock=0;
  if(g.codex)codexState(g);
  // v0.24.0 地圖重構：旅館改成區域＋點位。舊存檔在旅館裡的話，讀檔時放回旅館的入口（三樓走廊）；走過的區域直接算走過
  if(!g.zv){g.zv=1;g.zd=g.zd||{};g.zal=g.zal||{};const F=g.flags=g.flags||{};
    for(const [z,Z] of Object.entries(ZONES))if(Z.join.some(j=>F['v_'+j])){g.zd[z]=1;F['zd_'+z]=1}
    if(g.lv&&g.zal)g.zal[g.lv]={v:g.alarm||0};
    if(!g.over&&g.node&&ZN[g.node]&&ZN[g.node].role!=='hub')g.zmove='Ah'}
  // v0.39.0 旅館改成單向路線：舊存檔停在區域畫面的，換回那一區原本的出口節點；走過的地點記成路線
  {const OLDHUB={Ah:'A4',Bh:'B2',Ch:'C4',Dh:'D4',Eh:'E2',Fh:'F4',Gh:'G4',Hh:'H4',Ih:'I2',Ph:'P4',Rh:'R4'};
    for(const k of ['node','after','zmove','gnode'])if(OLDHUB[g[k]])g[k]=OLDHUB[g[k]];g.zevGo=null;g.rs=g.rs||{};
    if(g.flags&&g.flags.c2341){g.flags.csafe=(g.flags.csafe||0)+g.flags.c2341;delete g.flags.c2341}
    if(g.zal&&!g.zal.hotel){const fl=Object.keys(g.zal).filter(k=>ROUTE[k]);if(fl.length){const H=g.zal.hotel={};for(const k of fl){const z=g.zal[k];if(k===g.lv||(z.v||0)>(H.v||0))Object.assign(H,z);delete g.zal[k]}}}
    if(!g.route)g.route=(g.lvSeen||[]).filter(L=>ROUTE[L]);if(g.lv&&ROUTE[g.lv]&&!g.route.includes(g.lv))g.route.push(g.lv)}
  // v0.73.0 麥琪完整重製：節奏欄位、照片區域紀錄、冠軍指虎耐久上限 40（舊值超過就限制到上限，不補發、不免費恢復）
  maggieMigrate(g);
  // v0.72.0 三層角色能力體系與劇情角色正式全名無損遷移（保留既有能力值與已用冷卻）
  for(const p of g.players||[]){
    if(p.kind==='maggie'&&p.name==='麥琪')p.name=PRESETS.maggie.n;
    else if(p.kind==='liao'&&p.name==='了白')p.name=PRESETS.liao.n;
    const jm=OLD_JOB_MAP[p.kind],J=jm&&JOBS[p.kind];
    if(J){
      if(p.name===jm.oldN)p.name=J.n;
      if(Array.isArray(p.traits)&&p.traits.includes(jm.oldTal))p.traits=[J.tal];
      else if(!Array.isArray(p.traits)||!p.traits.length)p.traits=[J.tal];
      if(p.skill===jm.oldSk||!p.skill){
        if(p.skUsed&&p.skUsed['c:'+jm.oldSk]){p.skUsed['c:'+J.sk]=p.skUsed['c:'+jm.oldSk];delete p.skUsed['c:'+jm.oldSk]}
        if(typeof p.skArea==='string'&&p.skArea.startsWith(jm.oldSk+'@'))p.skArea=J.sk+p.skArea.slice(jm.oldSk.length);
        p.skill=J.sk;
      }
    }
  }
  return g}
const OLD_JOB_MAP={
  nurse:{oldN:'急診護理師',oldTal:'firstaid',oldSk:'soothe'},
  guard:{oldN:'夜班保全',oldTal:'nightowl',oldSk:'guardian'},
  cook:{oldN:'廚師',oldTal:'blade',oldSk:'quick'},
  veteran:{oldN:'退伍軍人',oldTal:'archer',oldSk:'vital'},
  chem:{oldN:'高中化學老師',oldTal:'handy',oldSk:'brew'}
};
// 讀檔後把舊存檔的人放回地點入口（戰鬥中就等打完再過去）
function zRelocate(){if(!G||!G.zmove)return;const to=G.zmove;delete G.zmove;if(G.over)return;
  if(G.fight){G.after=to;return}
  G.ev=null;G.phase='busy';run(async()=>{out('地圖改版了：大家回到旅館的三樓走廊，從這裡接著走。之前走過的地方都還記得。','sys',true);await enterNode(to)})}
const OLD_BGST={office:{INT:1},guard:{STR:1},nurse:{INT:1},cook:{AGI:1},student:{PER:1},courier:{CON:1},sales:{CHA:1},veteran:{STR:1,PER:1},doctor:{INT:2}};
// 對策是場地事件：條件符合的地方，大約一半的戰鬥會出現一個，一場最多一個、用一次
const TACT_ENV={trip:'走廊上倒著推車和椅子，可以拿來絆牠。',door:'旁邊有一扇開著的房門，門板很重。',corner:'背後就是牆角，撲過來的東西會直接撞上牆。',distance:'這裡空間夠大，可以跟牠拉開距離。',seam:'光線剛好照到牠背上硬化組織之間的接縫。',extmask:'牠每次吼叫，嘴都張得很大。',cart:'一台堆滿碗盤的餐車停在走廊中間。',gas:'空氣裡有一股瓦斯味，爐台那邊在漏氣。',feed:'那隻一直盯著你們背包的方向，鼻子抽個不停。',shock:'地上的積水一路連到牆邊的電閘。'};
function siteOk(tid){const T=TACT[tid];if(T.lv&&!T.lv.includes(G.lv))return false;if(T.flag&&!G.flags[T.flag])return false;if(T.flagNot&&G.flags[T.flagNot])return false;
  if(T.foes&&!aliveF().some(f=>T.foes.includes(f.type)))return false;if(T.aff&&!aliveF().some(f=>affIs(f,T.aff)))return false;return true}
const aliveF=()=>G.fight?G.fight.foes.filter(f=>f.hp>0&&!f.dead&&!f.hid):[];
const liveF=()=>G.fight?G.fight.foes.filter(f=>f.hp>0&&!f.dead):[];
const FT=f=>FOES[f.type];
function typeOfName(n){for(const [re,t] of FOE_BY_NAME)if(re.test(n))return t;return 'infected'}
const fDef=(f,rng)=>Math.max(5,FT(f).def-(f.defDown||0)+(f.cov?2:0)-(f.open?2:0)+(rng&&f.hcov?2:0));
const affIs=(f,k)=>!!f&&f.aff===k;
const numbF=f=>affIs(f,'numb')||affIs(f,'drugged');
const foeHitMod=f=>(affIs(f,'hungry')?2:0)+(affIs(f,'veteran')?1:0)-(affIs(f,'drugged')?1:0)-(f.dazzle||0)-(f.legW?2:0)+(f.atkB&&G.fight&&G.fight.round<=f.atkB?2:0)+(G.fight&&G.fight.foes.some(x=>x!==f&&!x.dead&&(affIs(x,'squad')||FT(x).lead)&&FT(f).fac==='acru')?1:0);
// v0.25.0 主人選 B：單人基礎值不變；每多一名玩家，感染者陣營與首領 +基礎值 30%，一般劫匪／軍方 +10%（人多時敵人數量本來就會變多），無條件進位，最多 8 人
const HPK=t=>(FOES[t].fac==='inf'||FOES[t].boss)?.3:.1;
function foeHp(t,np){const F=FOES[t];np=clamp(np||1,1,8);return Math.ceil(F.hp*(1+HPK(t)*(np-1))-1e-9)}
function newFoe(id,t,np,wet){const F=FOES[t];const hp=foeHp(t,np);return {id,type:t,n:'',hp,max:hp,fdmgTotal:0,mag:F.mag||0,hid:F.hide?1:0,near:0,cool:0,streak:0,burn:0,stun:0,bleed:0,weak:0,prone:0,defDown:0,nosplash:0,dazzle:0,legW:0,wet:wet?1:0,shell:F.shell||0,hcov:F.hcov?1:0,loaded:t==='collector'?1:0,img:FOE_IMG[t]?pick(FOE_IMG[t]):''}}
function giveAff(f,k){if(!k)return;f.aff=k;const d=k==='fresh'?-2:k==='wounded'?-4:k==='drugged'?3:0;if(d){f.hp=Math.max(3,f.hp+d);f.max=Math.max(3,f.max+d)}if(k==='shaken')f.shaken=1}
// v0.9.0 隨機遭遇的敵人跟著天數變：劫匪出現前沒有人類陣營；劫匪期街上多割喉者、索命客；影子期起多巨噬者
function dayPool(){let p=[...(LV_POOL[G.lv]||['infected'])];const F=G.flags||{};
  if(!F.raiders)p=p.filter(t=>FOES[t].fac!=='hum');else if(!F.acru&&(LV[G.lv]||{}).ch===2)p.push('cutter','collector');
  if(F.shadow)p.push('devourer');
  // v0.25.0 三陣營第一批（主人 2026-11-16 同意的時機與地點；旅館與研究所不放）
  const L=G.lv,ch2=(LV[L]||{}).ch===2,d=dayN();
  if(ch2&&d>=5&&NEWPOOL.predator.includes(L))p.push('predator');
  if(ch2&&wStage(d)>=3&&(F.shadow||NEWPOOL.harvester.includes(L)))p.push('harvester');
  if(F.raiders&&(!F.acru||['K','M','V'].includes(L))){for(const t of ['quickdraw','arsonist'])if(NEWPOOL[t].includes(L))p.push(t);
    if(NEWPOOL.oldhunter.includes(L)&&G.sch&&G.clock>=G.sch.raid+1440)p.push('oldhunter')}
  return p.length?p:['infected']}
const NEWPOOL={predator:['K','U','CA','WP','Q'],harvester:['O','U','PP','WP'],quickdraw:['M','V','N','S'],arsonist:['J','K','V'],oldhunter:['CA','V','W','Q']};
// 劫匪槍手上限（索命客、快槍手、老獵人）：1～8 人依序 1,1,2,2,3,3,4,4；縱火客單人一場最多一名。只換掉隨機補上的，劇情指定的不動
const GUNCAP=[1,1,2,2,3,3,4,4],HUMGUN=['collector','quickdraw','oldhunter'];
function capGunmen(types,names,P0){let g=0,a=0;const cap=GUNCAP[clamp(P0,1,8)-1];for(let i=0;i<types.length;i++){const t=types[i];
  if(HUMGUN.includes(t)){if(++g>cap&&!names[i])types[i]='cutter'}if(t==='arsonist'){if(++a>1&&P0<=1&&!names[i])types[i]='cutter'}}}
// v0.18.0 主人：不同陣營偶爾會撞在一起（小機率），撞在一起時會互打。只發生在完全隨機的遭遇
const MIXP=.1;
function fillFoes(types,names,n,squad){const pool=dayPool();let fac=types.length?FOES[types[0]].fac:null;
  const facs=[...new Set(pool.map(t=>FOES[t].fac))];
  if(!squad&&!types.length&&n>=2&&facs.length>=2&&RNG()<MIXP){const [a,b]=[...facs].sort(()=>RNG()-.5);
    for(let i=0;i<n;i++){const fc=i%2?b:a;types.push(pick(pool.filter(x=>FOES[x].fac===fc)));names.push('')}return}
  while(types.length<n){let t;if(squad)t='acru_trooper';else{const pp=fac?pool.filter(x=>FOES[x].fac===fac):pool;t=pp.length?pick(pp):(fac==='inf'?'infected':pick(pool))}if(!fac)fac=FOES[t].fac;types.push(t);names.push('')}}
async function rollInit(mode){
  const ps=able().map(p=>({p,r:rnd(1,20),m:statMod(p,'AGI')+(tr(p,'reflex')?3:0)}));
  const fs=liveF().map(f=>({f,r:rnd(1,20),m:FT(f).init+(isNight()&&FT(f).fac==='inf'?2:0)+(affIs(f,'lame')?-4:0)+(affIs(f,'veteran')?2:0)-(affIs(f,'heavy')?2:0)}));
  if(!fs.length)return;
  await dice({label:'擲先攻',sub:'敏捷 d20',quick:true,
    dice:[...ps.map(x=>({sides:20,val:x.r,cap:esc(x.p.name).slice(0,4),cls:'ok'})),...fs.map(x=>({sides:20,val:x.r,foe:1,cap:x.f.n}))],
    result:[...ps.map(x=>[esc(x.p.name),x]),...fs.map(x=>[x.f.n,x])].map(([n,x])=>`<small class="ln">${n}　${x.r} ${sgS(x.m)} = ${x.r+x.m}</small>`).join('')});
  // v0.30.0（主人 2026-11-17）：同分時玩家先於敵人；玩家之間同分先比敏捷，再隨機（不再永遠房主先）
  const order=[...ps.map(x=>({k:'p',id:x.p.pid,init:x.r+x.m,ag:x.m,tb:RNG()})),...fs.map(x=>({k:'f',id:fInitOf(x),init:x.r+x.m,ag:0,tb:RNG()}))].sort((a,b)=>b.init-a.init||(a.k==='p'?0:1)-(b.k==='p'?0:1)||(a.k==='p'?b.ag-a.ag:0)||a.tb-b.tb).map(({ag,tb,...o})=>o);
  // v0.21.3：玩家與敵人按先攻總值交錯，平手時玩家優先；連續玩家仍可同時選行動
  // v0.25.0 獵食者第一輪保護：先攻排在所有玩家前面時，第一輪移到第一組玩家之後（讓玩家至少有一次機會搜尋）
  if(G.fight.round<=1){const fp=order.findIndex(o=>o.k==='p');if(fp>=0){let e=fp;while(e<order.length&&order[e].k==='p')e++;
    const mv=order.slice(0,fp).filter(o=>o.k==='f'&&FT(G.fight.foes[o.id]).lurk);for(const o of mv){order.splice(order.indexOf(o),1);e--}order.splice(e,0,...mv)}}
  G.fight.order=order;G.fight.turn=0;
  out(`擲骰｜先攻　${order.map(o=>`${o.k==='p'?esc(P(o.id).name):G.fight.foes[o.id].n} <b>${o.init}</b>`).join('　')}`,'roll',true);
}
const fInitOf=x=>x.f.id;
async function startFight(spec){
  // 一場戰鬥算「很快」：20 分鐘
  if(await passTime(20))return;
  const act=able();const P0=act.length;
  const sensed=G.senseLv!=null&&G.senseLv===G.levels;if(sensed)G.senseLv=null;
  const openMode=sensed&&(!spec.mode||spec.mode==='normal')?'first':(spec.mode||'normal');
  const names=[...(spec.names||[])];const types=names.map(typeOfName);
  // v0.24.0 警戒引來的敵人直接指定種類（那個區域的陣營）
  if(spec.types)for(const t of spec.types){types.push(t);names.push('')}
  // v0.20.0 設計包：感染者遭遇照人數決定常態隻數與硬上限；其他陣營維持原本的人數放大
  const PI=clamp(P0,1,8)-1;const infOnly=types.length?types.every(t=>FOES[t].fac==='inf'):dayPool().every(t=>FOES[t].fac==='inf');
  let n=infOnly?Math.min(Math.max(spec.n,rnd(INF_N[PI][0],INF_N[PI][1])),Math.max(INF_CAP[PI],types.length)):Math.min(6,Math.max(spec.n,Math.round(spec.n*(1+(P0-1)*.3))));
  const squad=types.length&&types.every(t=>FOES[t].fac==='acru');
  // v0.17.0 主人：不同陣營不會一起出現。補位的敵人跟第一隻同陣營（沒有指定名字時，先抽一隻決定陣營）
  fillFoes(types,names,n,squad);capGunmen(types,names,P0);
  {const cap=spec.noElite?0:(wStage()>=4?2:1);let e=0;for(let i=0;i<types.length;i++)if(ELITE.includes(types[i])&&!names[i]&&++e>cap)types[i]='infected'}
  const wet=['U','G'].includes(G.lv);
  const foes=types.map((t,i)=>newFoe(i,t,act.length,wet));
  if(sensed)for(const f of foes)if(f.hid)f.hid=0;
  const mixed=new Set(types.map(t=>FOES[t].fac)).size>1;
  // 詞綴：每隻最多一個，照陣營抽；第一章少見、越後面越常見
  const mch=0; // v0.20.0 設計包：本輪詞綴生成率 0
  for(const f of foes){if(spec.noMut||FT(f).fac==='acru'||RNG()>=mch)continue;giveAff(f,pick(Object.keys(AFF).filter(k=>AFF[k].fac===FT(f).fac)))}
  nameFoes(foes);
  if(openMode==='ambush'&&foes[0]){if(spec.amb==='all'){for(const f of foes)if(FT(f).fac===FT(foes[0]).fac)f.amb=1}else foes[0].amb=1}/* v0.66.0 突襲者 */
  if(spec.prone0&&foes[0]){foes[0].prone=1;foes[0].stun=1}/* v0.59.0 */
  for(const p of G.players){if(!teamHere(p))continue;p.combo=0;p.counter=0;p.rhy=0;p.rhyKey=null;p.rhyAcc=null;p.rbSnap=null;p.cFist=0;p.brace=0;p.actUsed=0;p.defPen=0;p.aimed=0;p.stance=null;p.held=0;if(!p.evacWounds){p.dazed=0;p.humus=0}p.calmUsed=0;p.skUsed={};p.tlUsed={};p.covering=0;p.grit=0;p.reflexUsed=0;p.fastCockUsed=0;p.gritWound=0;p.senseHit=0;p.guardCut=0;p.guardSelf=0;p.guardRip=0}
  for(const p of G.players)if(teamHere(p))darStart(p);
  G.fight={foes,musicStarted:!!G.pendingBurn,musicIntense:G.alarmFt===2,P:Math.max(1,P0),sl:{},hb:{},bg:{},noise:null,order:[],turn:0,round:1,arrows:{},opening:openMode,first:openMode==='first',cur:null,escaped:[],noflee:G.lv==='D',nocover:['D','R'].includes(G.lv),tUsed:{}};
  if(!MP()&&typeof Image==='function')await zcAssetPrepareFight(foes);
  G.phase='fight';const stgId=stgOpen('enc',G.fight.musicIntense?'intense':'battle',{mode:openMode,foes:foes.filter(f=>!lurkHid(f)).map(f=>({n:f.n,img:f.img||''}))},!G.pendingBurn);
  beginEncounterBgm();await flush();snd(encounterStep(foes));push();draw();
  if((LV[G.lv].fx||{}).fightAlarm)addAlarm(1,null);
  if(sensed)out('先前凝神察看過四周動靜：埋伏的身影無所遁形，你們搶到了先機。','good',true);
  if(n>spec.n)out(`不只一個。陰影裡還有${n-spec.n===1?'另一個':'更多'}。`,'bad',true);
  for(const q of G.players)if(isMaggie(q)&&teamHere(q))maggieSay(q,'open');
  await encounter(foes,openMode);stgClose(stgId);
  for(const f of foes)if(f.aff)out(`<b>${f.n}</b>：${AFF[f.aff].d}`,'bad',true);
  if(mixed)out('他們不是一夥的。兩邊也互相看到了對方：他們會打你們，也會打彼此。想打誰，由你們自己挑。','rule',true);
  if(foes.some(f=>FT(f).fac==='acru')){radioLine('radio02');out('其中一人的對講機傳出：「Hostiles inbound.（敵方正在接近。）」紅色的鏡片同時轉向你們，槍口跟著對了過來。','bad');if(foes.some(f=>f.hid))out('遠處的高樓上，好像有什麼東西反了一下光。','sys');out(`他們是受過訓練的部隊：每一回合最多 ${acruCap()} 次射擊，同一個人一回合最多被打兩次；其他人會包抄、換位置。看到預告就要準備。`,'rule',true)}
  {const cand=Object.keys(TACT).filter(siteOk),tp=act.some(p=>tr(p,'tactician'))?.75:.5;G.fight.site=cand.length&&RNG()<tp?pick(cand):null;if(G.fight.site)out(`${TACT_ENV[G.fight.site]}（對策：${TACT[G.fight.site].n}）`,'rule',true)}
  if(wet)out('地上全是積水，牠們身上都濕透了：電擊傷害加倍，火焰減半。','sys',true);
  if(isNight()&&foes.some(f=>FT(f).fac==='inf'))out('入夜之後，牠們比白天更躁動：感染者陣營先攻 +2。','sys',true);
  // 恐懼檢定
  await fright(foes.filter(f=>!lurkHid(f)),act);
  if(await deathCheck())return;
  if(G.pendingBurn){beginBattleBgmOnce();G.pendingBurn=0;const fb=act.some(p=>tr(p,'j_chem'))?3:act.some(p=>tr(p,'tactician'))?2:0;const d=await dmgRoll([[2,6]],fb,'燃燒瓶');for(const f of foes){applyDmg(f,d,['fire'],null);f.burn=3}push();draw();for(const f of foes)if(f.hp<=0)await kill(f,null)}
  await openStart();
}
// v0.66.0（主人 2026-11-25 04:23 改定）：搶到先機的那一方，在第 1 回合前先動一次，之後照擲好的先攻開始。
// 我方先制＝敏捷最高的一個人做一次完整行動；敵方突襲＝突襲者照牠平常的方式出手一次（照常擲命中，不必中、沒有 +4）。換房主時還沒擲先攻也走這裡。
async function openStart(){const F=G.fight;if(!F)return;const mode=F.opening;
  await rollInit(mode);if(!G.fight||!G.fight.order.length){await endFight();return}
  if(mode==='first'&&sneakOpen()){const t=F.bnr;F.bnr=null;if(t){const id=stgOpen('end','explore',{t});if(id){await stgWait(id);stgClose(id)}}return}
  if(mode==='ambush'&&await ambushAct())return;
  await advance()}
// 敵方突襲：突襲者先動一次（F.ambDone 先記好，換房主不會再動一次）
async function ambushAct(){const F=G.fight;if(!F||F.ambDone)return false;F.ambDone=1;
  for(const f of liveF().filter(x=>x.amb)){if(!G.fight||G.over)return true;out(`${f.n}搶在你們反應過來之前先動了。`,'bad',true);await foeAct(f);f.weak=0;f.defDown=0;f.dazzle=0;if(f.nextWeak){f.weak=f.nextWeak;f.nextWeak=0}if(G.over||await deathCheck())return true}
  if(!G.fight||G.over)return true;if(!liveF().length){await endFight();return true}return false}
/* ---- v0.66.0 我方先制：全隊只多一次行動（主人 2026-11-25 第 6.2 節選 B；04:23 改成不限普通攻擊、不必中） ----
   敏捷最高的人執行（同敏捷比這場的先攻總值，再照隊伍順序）；任何戰鬥行動都可以，照常擲骰（會落空、會爆擊）。
   不用掉他自己的回合，其他人沒有額外行動。F.sneak：1＝等執行者選、2＝結算中；F.sneakBy＝執行者。 */
const sneakCan=p=>!p.mad;
function sneakOpen(){const F=G.fight;F.first=false;
  const ps=able().filter(sneakCan);if(!ps.length){out('你們先發現了對方，可是現在沒有人能搶先行動。','rule',true);return false}
  const io=pid=>(F.order.find(o=>o.k==='p'&&o.id===pid)||{init:-99}).init,ix=pid=>G.players.findIndex(q=>q.pid===pid);
  const p=[...ps].sort((a,b)=>statMod(b,'AGI')-statMod(a,'AGI')||io(b.pid)-io(a.pid)||ix(a.pid)-ix(b.pid))[0];
  F.sneak=1;F.sneakBy=p.pid;F.group=[p.pid];F.pend={};F.cur=null;F.resolving=0;F.turn=0;
  F.bnr=`敵人還沒發現你們，${MP()?nm(p):'你'}可以優先行動一次。`;/* v0.74.4 改成畫面中央橫幅，記錄不留 */
  G.phase='fight';stopCd();if(MP()&&G.opts.cd==='force')startTurnCd();push();draw();return true}
// 房主換人、讀檔：還在等人選就重新開放；已經在結算、或執行者不在了就不補（不能多送一次傷害）
function sneakResume(){const F=G.fight;if(!F||!F.sneak)return false;const p=P(F.sneakBy);
  if(F.sneak===1&&p&&able().includes(p)&&sneakCan(p)){F.group=[p.pid];F.pend={};F.resolving=0;F.cur=null;push();draw();return true}
  sneakDrop(F);return false}
function sneakDrop(F){F.sneak=0;F.sneakBy=null;F.group=null;F.pend={};F.resolving=0;F.cur=null;F.turn=0;F.round=Math.max(1,F.round||0);F.first=false}
async function sneakRun(){const F=G.fight;if(!F||F.sneak!==1)return;stopCd();F.sneak=2;F.resolving=1;
  const p=P(F.sneakBy),a=F.pend[F.sneakBy]||{a:'atk',h:'R'};F.cur=F.sneakBy;push();draw();
  if(p&&able().includes(p)){const used=await execAct(p,a);if(!G.fight||G.over)return;if(!used)await execAct(p,{a:'atk',h:'R'})}/* 和一般回合一樣：行動不成立就改普通攻擊 */
  if(!G.fight||G.over)return;
  sneakDrop(F);push();draw();if(!liveF().length){await endFight();return}await advance()}
async function fright(fs,act){if(!fs.length)return;act=act||able();if(!act.length)return;
  const tdc=Math.max(...fs.map(f=>FT(f).tdc)),ter=Math.max(...fs.map(f=>FT(f).ter));
  const ts=act.map(p=>{const sb=p.sootheLv===G.levels?(p.sootheLv=null,2):0;const R=r2(),m=statMod(p,'CHA')+(tr(p,'calm')?3:0)+(tr(p,'j_veteran')?2:0)+sb+checkBonus(p,'CHA');const j=judge(R,R.s+m,tdc+(fstg(p)>=2?2:0));return {p,R,m,j,ok:j==='ok'||j==='crit'}});
  /* v0.66.0 驚嚇是被動的心理抵抗：背景擲（難度、統帥、冷靜 +3、緊繃 +2 難度、成功減半照舊），不跳骰子畫面 */reportEffects();
  for(const x of ts){out(bgTag(x.p,'CHA','抵抗',x.j),'roll',true);const ok=x.ok;if(!ok)out(`${MP()?nm(x.p)+'：':''}${pick(['看到牠的臉，胃裡一陣翻攪。','腦袋一片空白，有好幾秒想不起自己在哪裡。','腿軟了一下，差點站不住。'])}`,'bad',true);else if(ter>0)out(`${nm(x.p)}穩住呼吸，這次的驚嚇減輕了。`,'good',true);const n=resistValue(RESIST_EFFECTS.fright,ok,S2F(ter));if(n>0)scare(x.p,n)}}
// 獵食者現身或被找到：顯示名字與立繪，補一次驚嚇檢定
async function revealLurk(f,say){f.hid=0;nameFoes(G.fight.foes);if(say)say();push();draw();if(FT(f).ter)await fright([f])}
async function advance(){
  const F=G.fight;if(!F)return;
  for(let guard=0;guard<60;guard++){
    if(G.over||!G.fight)return;
    if(!liveF().length){await endFight();return}
    if(!F.order.length){await rollInit('normal');if(!G.fight||G.over)return;if(!F.order.length){await endFight();return}F.turn=0}/* v0.66.0 舊存檔的偷襲輪轉換後補擲先攻 */
    const o=F.order[F.turn];
    if(o.k==='p'){
      // 發瘋的人自己亂打
      {const p0=P(o.id);if(p0&&p0.mad&&!p0.dead&&!p0.down&&!p0.away&&teamHere(p0)){p0.stance=null;await madAct(p0);if(G.over||!G.fight)return;await nextTurn();continue}}
      // 連續的玩家同時選行動，再依順序結算
      const grp=[];let i=F.turn;
      while(i<F.order.length&&F.order[i].k==='p'){const p=P(F.order[i].id);if(p&&p.mad&&teamHere(p))break;if(p&&p.skip&&!p.dead&&!p.down&&teamHere(p)){p.skip=0;p.unbal=0;out(`${MP()?nm(p):'你'}還暈得站不穩，這一次沒辦法行動。`,'sys')}else if(p&&!p.dead&&!p.down&&!p.away&&teamHere(p))grp.push(F.order[i].id);i++}
      if(grp.length){F.group=grp;F.gStart=F.turn;F.gEnd=i;F.pend={};F.cur=null;F.resolving=0;for(const pid of grp){const q=P(pid);q.counter=0;q.defPen=0;q.stance=null;q.covering=0;q.grit=0;q.gritWound=0;q.senseHit=0;q.guardCut=0;q.guardSelf=0;q.guardRip=0;q.unbal=0}G.phase='fight';stopCd();if(MP()&&G.opts.cd==='force')startTurnCd();push();draw();return}
      F.turn=i-1;
    }else{const f=F.foes[o.id];if(f.hp>0&&!f.dead){await foeAct(f);f.weak=0;f.defDown=0;f.dazzle=0;if(f.nextWeak){f.weak=f.nextWeak;f.nextWeak=0}}if(G.over)return}
    await nextTurn();
  }
}
async function nextTurn(){
  const F=G.fight;if(!F)return;F.turn++;F.cur=null;
  if(F.turn>=F.order.length){await roundEnd();F.turn=0;F.round++;await alarmJoin()}
}
// v0.55.0 警戒滿了的最後一波亂入：預告的下一輪開始時加入戰局（先攻重排、羅馬數字編號、配樂切激戰段）
async function alarmJoin(){const F=G.fight;const R=F&&F.reinf;if(!R||R.in||F.round<=R.r||G.over)return;R.in=1;
  const spec=bigWave(),wet=['U','G'].includes(G.lv),np=Math.max(1,able().length),base=F.foes.length;
  const nf=spec.types.map((t,i)=>newFoe(base+i,t,np,wet));F.foes.push(...nf);nameFoes(F.foes);
  const was=BGM_MIX.mode==='intense'||!!F.musicIntense;G.alarmFt=2;Object.assign(ALV(),{big:1,w3:1,w6:1});F.musicIntense=true;
  const vis=nf.filter(f=>!lurkHid(f));if(!MP()&&typeof Image==='function')await zcAssetPrepareFight(vis);const stgId=stgOpen('raid','intense',{foes:vis.map(f=>({n:f.n,img:f.img||''}))},!was);syncBgmState();/* v0.65.0 亂入：先切激戰段、亮出新敵人，演完才重排先攻 */
  snd('zstep');snd('groan');out(ZBIG[R.f]||ZBIG.inf,'bad');
  if(new Set(liveF().map(x=>FT(x).fac)).size>1&&!F.mixNote){F.mixNote=1;out('新來的和原本的不是一夥的。牠們會打你們，也會打彼此。想打誰，由你們自己挑。','rule',true)}
  const ins=nf.map(f=>({k:'f',id:f.id,init:rnd(1,20)+FT(f).init+(isNight()&&FT(f).fac==='inf'?2:0)}));
  F.order=[...F.order,...ins].sort((a,b)=>b.init-a.init||(a.k==='p'?0:1)-(b.k==='p'?0:1));F.turn=0;/* 先排好（房主中途斷線時接手的人照樣有新的順序），演完才公布 */
  push();draw();await encounter(vis,'raid');stgClose(stgId);if(G.over||!G.fight)return;
  out(`擲骰｜先攻　${F.order.map(o=>`${o.k==='p'?esc(P(o.id).name):F.foes[o.id].n} <b>${o.init}</b>`).join('　')}`,'roll',true);
  push();draw();
  await fright(vis);await deathCheck()}
// v0.20.0 設計包：流血／燃燒每完整回合結算一次（回合結束時），三次後結束；同類取較高並刷新，不疊加
function giveBleed(x,v){x.bleed=Math.max(x.bleed||0,v);x.bleedN=Array.isArray(x.traits)&&tr(x,'hardy')?2:3}
function giveBurn(x){x.burn=3}
async function roundEnd(){const F=G.fight;if(!F)return;
  for(const p of able()){
    if(p.burn>0){p.hp-=2;p.taken=(p.taken||0)+2;p.burn--;out(`${MP()?nm(p)+'身上的':'身上的'}火還沒滅。生命 −2${p.burn?'':'。火總算熄了'}。`,'dmg')}/* 燃燒跳傷害：現有檔沒有合適的持續燃燒聲（mimpact 是爆炸），先保持安靜 */
    if(p.bleed>0){const v=p.bleed;p.hp-=v;if(p.bleedN==null)p.bleedN=3;p.bleedN--;out(`${MP()?nm(p)+'的':'你的'}傷口還在流血。生命 −${v}${p.bleedN<=0?'。血總算慢慢止住了':''}。`,'dmg');if(p.bleedN<=0){p.bleed=0;p.bleedN=null}}
    if(p.humus>0){const v=p.humusV||2;addInf(p,v);p.humus--;snd('splat',.55);out(`${MP()?nm(p)+'身上的':''}腐殖物還在往皮膚裡滲。感染 +${v}${p.humus?'':'。總算乾掉了'}。`,'dmg',true)}}
  for(const f of liveF()){
    if(f.burn>0){const d=applyDmg(f,2,['fire'],null,true);f.burn--;out(`${f.n}身上的火還在燒。−${d}。`,'good',true)}
    if(f.bleed>0&&f.hp>0){const b=f.bleed+(affIs(f,'numb')?1:0);f.hp-=b;foeDmgMark(f,b);if(f.bleedN==null)f.bleedN=3;f.bleedN--;out(`${f.n}的傷口還在流血。−${b}。`,'good',true);if(f.bleedN<=0){f.bleed=0;f.bleedN=null}}
    if(f.hp<=0&&!f.dead){if(f.burn||f.lastDt==='fire')f.lastDt='fire';out(`${f.n}倒下了。`,'good');await kill(f,null)}}
  push();draw();await deathCheck()}

/* 敵人浮字用的可見傷害累計：只在實際扣血時記錄，不由血條反推。 */
function foeDmgMark(f,d){if(!lurkHid(f)&&Number.isFinite(d)&&d>0)f.fdmgTotal=(f.fdmgTotal||0)+d}
const EFF={weak:'效果出類拔萃！',norm:'有效果。',res:'效果不好……牠好像不太怕這個。'};
// 套用傷害類型倍率；回傳實際傷害
// v0.20.0 設計包：原始傷害 → ×承傷倍率 → −減傷 → 取整（命中至少 1）。v0.30.0 起倍率見 applyDmg（×0.75／×1.25）。貫穿／穿甲（ignoreRes）把抗性 0.5 拉回 1；
// 巨噬者硬化層：非火焰取 min(0.5, 倍率) 一次、不再相乘；火焰不吃硬化，還會燒掉一層
function dmgCoef(f,dt,ignoreRes){const F=FT(f);let c=(F.rd&&F.rd[dt]!=null)?F.rd[dt]:(F.weak.includes(dt)?1.5:F.res.includes(dt)?.5:1);
  if((f.ares||[]).includes(dt))c=Math.min(c,.5);if(ignoreRes&&c<1)c=1;return c}
function applyDmg(f,base,dts,p,quiet,ignoreRes){
  const F=FT(f);let best=null;const peek=quiet==='peek';/* v0.24.3 peek：只算會扣多少，不改任何狀態（用來先決定命中文字） */
  for(const dt of dts){let c=dmgCoef(f,dt,ignoreRes);let sh=0;if(f.shell>0&&dt!=='fire'){c=Math.min(.5,c);sh=1}
    // v0.30.0（主人 2026-11-17）：抗性 ×0.75、弱點 ×1.25；倍率全部乘完才四捨五入一次；抗性至少少 1、弱點至少多 1；最後最少 1
    let d=base*(c<1?.75:c>1?1.25:1);if(f.wet&&dt==='shock')d*=2;if(f.wet&&dt==='fire')d=d/2;d=Math.round(d+1e-9);
    if(c<1)d=Math.min(d,base-1);if(c>1)d=Math.max(d,base+1);if(affIs(f,'hard')&&dt!=='blunt'&&!ignoreRes)d-=2;
    d=Math.max(1,d);const e=c>1?'weak':c<1?'res':'norm';if(!best||d>best.d)best={d,e,dt,sh,c}}
  if(peek)return affIs(f,'heavy')?Math.max(1,best.d-2):best.d;
  if(f.shell>0&&(best.sh||best.dt==='fire')){f.shell--;if(!quiet)out(best.dt==='fire'?(f.shell?`火燒穿了一層硬化組織。硬化層剩 ${f.shell}。`:'火把最後一層硬化組織燒裂了。'):(f.shell?`打在硬化組織上，力道被吃掉一半。硬化層剩 ${f.shell}。`:'最後一層硬化組織裂開了。'),'sys',true)}
  if(affIs(f,'hard')&&best.dt==='blunt'){f.cracks=(f.cracks||0)+1;if(f.cracks>=3){f.aff=null;nameFoes(G.fight.foes);if(!quiet)out(`${f.n}身上的硬殼整片碎開，掉在地上。`,'good',true)}}
  if(affIs(f,'heavy'))best.d=Math.max(1,best.d-2);
  f.hp-=best.d;foeDmgMark(f,best.d);f.lastDt=best.dt;
  const K=G.know[f.type]=G.know[f.type]||{w:[],r:[]};
  if(best.e==='weak'&&!K.w.includes(best.dt))K.w.push(best.dt);
  if(best.e==='res'&&F.res.includes(best.dt)&&!K.r.includes(best.dt))K.r.push(best.dt);
  if(!quiet)out(`${EFF[best.e]}　−${best.d}`,best.e==='res'?'sys':'good',true);
  return best.d}
// v0.51.0 四部位共用生命值：只記傷勢與處理進度，不建立部位血量。
const WOUND_PARTS={head:'頭部',torso:'軀幹',arm:'手臂',leg:'腿部'};
const WOUND_MOVES={'撲倒':'torso','飛撲':'leg','震盪重擊':'torso','割喉':'head','收割':'torso'};
function woundState(p){if(!p.wounds||typeof p.wounds!=='object'||Array.isArray(p.wounds))p.wounds={};if(p.frac&&!p.wounds.leg)p.wounds.leg={sev:2,open:false,stable:false,age:0,load:0,next:120,rest:0,quiet:0,restLoad:0,fracture:true,fixed:false,dressed:false};if(p.frac&&p.wounds.leg){p.wounds.leg.sev=2;p.wounds.leg.fracture=true;p.wounds.leg.fixed=false;p.wounds.leg.stable=false}return p.wounds}
function woundMigrate(p){const ws=woundState(p);for(const k of Object.keys(ws)){const w=ws[k];if(!WOUND_PARTS[k]||!w||typeof w!=='object'||![1,2].includes(w.sev)){delete ws[k];continue}for(const n of ['age','load','rest','quiet','restLoad'])w[n]=Math.max(0,Number(w[n])||0);w.next=Math.max(120,Number(w.next)||120);for(const n of ['open','stable','fracture','fixed','dressed'])w[n]=!!w[n]}return ws}
function woundName(k,w){return WOUND_PARTS[k]+(w.sev===2?'重傷':'輕傷')+(w.fracture?'・'+(w.fixed?'已固定':'骨折'):w.stable?'・已穩定':'・未處理')}
function woundEntries(p){return Object.entries(woundState(p)).filter(([k,w])=>WOUND_PARTS[k]&&w&&w.sev)}
function woundPartsFor(st,label){if(/^抵抗|驚嚇/.test(label||''))return [];if(st==='AGI'&&/逃|撤|爬|攀|跳|平衡|站穩|跨|翻滾|落地|纜繩|滑/.test(label||''))return ['leg'];if(st==='PER')return ['head'];if(/鎖|撬|修|縫|拆|接線|機關|包紮|裝填|開門面板/.test(label||''))return ['head','arm'];return []}
function woundPenalty(p,parts,st){if(p&&p.gritWound)return 0;const ws=woundState(p),n=Math.max(0,...parts.map(k=>ws[k]?Math.max(0,ws[k].sev-(p.pk>0?1:0)):0)),old=p.frac&&!p.pk&&st==='AGI'?3:0;return n>old?old-n:0}
function woundAttackPenalty(p,w){return woundPenalty(p,w.kind==='melee'?['arm']:['head','arm'],bestSt(p,w.st||['STR']))}
function woundFatInterval(p,fi){const w=woundState(p).torso;return w?Math.min(fi,w.sev===2?120:150):fi}
function woundUse(p,parts,n=1){if(!p||p.dead||p.down||p.leftBehind||!teamHere(p))return;for(const k of new Set(parts)){const w=woundState(p)[k];if(w&&!w.stable&&w.sev===1)w.load=Math.min(100,w.load+n)}}
function woundAdd(p,k,sev,open){if(!WOUND_PARTS[k]||p.dead||p.down||p.hp<=0)return;const ws=woundState(p),old=ws[k];ws[k]={sev:Math.min(2,old?Math.max(sev,old.sev===1?2:old.sev):sev),open:!!open||!!(old&&old.open),stable:false,age:0,load:0,next:120,rest:0,quiet:0,restLoad:0,fracture:!!p.frac&&k==='leg',fixed:false,dressed:false};out(`${nm(p)}的${woundName(k,ws[k])}。`,'dmg',true)}
function woundTick(p,min,resting){for(const [k,w] of woundEntries(p)){w.age+=min;if(!resting){w.quiet=0;continue}w.restLoad=(w.restLoad||0)+min;w.load=Math.max(0,w.load-Math.floor(w.restLoad/60));w.restLoad%=60;let heal=min;
  if(!w.stable){heal=0;if(!w.open&&!w.fracture){const before=w.quiet||0;w.quiet=before+min;if(w.quiet>=120){w.stable=true;heal=Math.max(0,min-Math.max(0,120-before));out(`${nm(p)}的${WOUND_PARTS[k]}傷勢穩定下來了。`,'good',true)}}}
  if(!w.stable)continue;if(tr(p,'tough'))heal=Math.round(heal*1.5);w.rest+=heal;
  if(w.sev===2&&w.rest>=480){w.rest-=480;w.sev=1;w.fracture=false;out(`${nm(p)}的${WOUND_PARTS[k]}重傷減輕了，仍需要休養。`,'good',true)}
  if(w.sev===1&&w.rest>=240){delete p.wounds[k];out(`${nm(p)}的${WOUND_PARTS[k]}傷勢恢復了。`,'good',true)}}}
async function woundDeteriorate(p){if(!p||p.dead||p.down||p.leftBehind||!teamHere(p)||SLPING||(G.fight&&evacWaiting(p)))return;const pending=woundEntries(p).filter(([k,w])=>w.sev===1&&!w.stable&&w.age>=w.next&&w.load>=6);if(!pending.length)return;
  out(`${nm(p)}的傷處開始加劇，需要停下來處理。`,'bad',true);const c=await resistCheck(p,{st:'CON',dc:12,mode:'delay',label:'抵抗傷勢惡化'});for(const [k,w] of pending){w.load=0;w.next=w.age+120;if(c.ok)out(`${nm(p)}暫時撐住了${WOUND_PARTS[k]}的傷勢。`,'good',true);else{w.sev=2;w.rest=0;w.quiet=0;out(`${nm(p)}的${WOUND_PARTS[k]}傷勢惡化了。`,'dmg',true)}}}
function woundRisk(p,mv,x){if(!x||x.shield||p.dead||p.down||p.hp<=0||!['blunt','slash','pierce','ballistic'].includes(mv.dt))return 0;const frac=x.damage/Math.max(1,p.max);return frac>=.4?2:frac>=.25&&(WOUND_MOVES[mv.n]||x.crit)?1:0}
function woundLocation(mv){if(WOUND_MOVES[mv.n])return WOUND_MOVES[mv.n];const r=RNG();return r<.5?'torso':r<.7?'arm':r<.9?'leg':'head'}
async function woundJointSave(f,mv,p,dc){const R=r2(),S=mv.save,b=(S.st==='STR'&&p.stance==='block'&&stanceOf(p,f,mv).half?2:0)+((mv.grab||mv.unbal)&&tr(p,'boxer')?2:0)+(p.guardSelf||0),cm=statMod(p,S.st)+checkBonus(p,S.st)+b,wm=statMod(p,'CON')+checkBonus(p,'CON')+(tr(p,'hardy')?2:0),cj=judge(R,R.s+cm,S.dc),wj=judge(R,R.s+wm,dc),ok=j=>j==='ok'||j==='crit';
  /* v0.66.0 背景：同一顆骰各自判定控制與傷勢，不跳骰子畫面 */reportEffects();out(bgTag(p,S.st,'抵抗',cj)+bgTag(p,'CON','抵抗',wj),'roll',true);return {control:ok(cj),injury:ok(wj)}}
async function woundImpact(f,mv,p,x){if(x.block)woundUse(p,['arm','torso']);const sev=woundRisk(p,mv,x),dc=sev===2?14:12;let control=null,ok=false;
  if(sev&&x.control&&mv.save){const c=await woundJointSave(f,mv,p,dc);control=c.control;ok=c.injury}else if(sev){const c=await resistCheck(p,{st:'CON',dc,mode:'avoid',label:'抵抗傷勢'});ok=c.ok}
  if(x.control)await foeApplyControl(f,mv,p,control);
  if(sev){const n=ok?sev-1:sev;if(n)woundAdd(p,woundLocation(mv),n,['slash','pierce','ballistic'].includes(mv.dt));else out(`${nm(p)}承受住了這次衝擊，沒有留下部位傷勢。`,'good',true)}}
function woundTreatParts(p,k){const it=ITEMS[k];return woundEntries(p).filter(([part,w])=>!w.stable&&((it.stop||it.suture)&&w.open&&!w.dressed||it.frac&&['arm','leg'].includes(part)&&!w.fixed)).map(([part])=>part)}
function woundTreat(p,k,part,actor){if(!part)return;const w=woundState(p)[part],it=ITEMS[k];if(!w||!it)return;if(it.stop||it.suture)w.dressed=true;if(it.frac){w.fixed=true;if(part==='leg')p.frac=0}w.stable=(!w.open||w.dressed)&&(!w.fracture||w.fixed);w.rest=0;w.quiet=0;
  if(actor&&(tr(actor,'j_nurse')||tr(actor,'medic')))w.load=0;
  if(actor&&tr(actor,'medic')&&w.stable){w.rest=60;if(w.sev===2&&w.rest>=480){w.rest-=480;w.sev=1;w.fracture=false}if(w.sev===1&&w.rest>=240){delete p.wounds[part];out(`${nm(p)}的${WOUND_PARTS[part]}傷勢經專業處置已恢復。`,'good',true);return}}
  out(`${nm(p)}的${WOUND_PARTS[part]}${w.stable?'傷勢已穩定，仍需要休養':'已完成這次處理，仍有傷勢需要照顧'}。`,'good',true)}
function stabilizeOneOpenWound(t,actor){
  const cand=woundEntries(t).filter(([,w])=>w.open&&!w.dressed).sort((a,b)=>b[1].sev-a[1].sev);
  if(!cand.length)return null;
  const [part,w]=cand[0];w.dressed=true;if(actor&&tr(actor,'j_nurse'))w.load=0;
  w.stable=(!w.open||w.dressed)&&(!w.fracture||w.fixed);w.rest=0;w.quiet=0;
  return WOUND_PARTS[part]}
function woundPanel(p){const es=woundEntries(p);if(!es.length)return '';const text={head:'觀察、瞄準與精細操作較吃力',torso:'持續行動更容易疲勞',arm:'攻擊、格擋與手部操作較吃力',leg:'逃跑、攀爬與維持平衡較吃力'};return `<details><summary>部位傷勢</summary>${es.map(([k,w])=>`<p class="note"><b>${woundName(k,w)}</b><br>${text[k]}。${w.stable?'已穩定，休息可逐步恢復':w.fracture&&!w.fixed?'需要夾板固定':w.open&&!w.dressed?'需要處理傷口':'安靜休息可以穩定傷勢'}。</p>`).join('')}</details>`}
function woundPick(k,to){const p=me(),t=to?P(to):p;if(!t)return false;const parts=woundTreatParts(t,k);if(!parts.length)return false;OVK='wound';openOv(`<div style="display:flex;align-items:center;justify-content:space-between;gap:12px"><h2>處理部位傷勢</h2><button class="btn" data-close>關閉</button></div><p class="note">${esc(t.name)}：${ITEMS[k].n}。一次處理一個部位，原本效果保留。</p><div class="acts">${parts.map(part=>`<button class="btn" style="min-height:40px" data-wounduse="${k}" data-to="${t.pid}" data-part="${part}">${woundName(part,woundState(t)[part])}</button>`).join('')}<button class="btn" style="min-height:40px" data-wounduse="${k}" data-to="${t.pid}" data-part="none">只使用原本效果</button></div>`);return true}

// v0.50.0 抵抗：指定效果各自決定避免、減輕或延後；不更動QTE或已承受傷害。
const RESIST_EFFECTS={
 control:{mode:'avoid'},fright:{st:'CHA',mode:'reduce'},storyFear:{st:'CHA',dc:12,mode:'reduce',label:'抵抗驚嚇'},
 chlorine:{st:'CON',dc:12,mode:'reduce',label:'抵抗刺激氣體'},chlorineLong:{st:'CON',dc:12,mode:'delay',unit:3,label:'抵抗持續暴露'},
 exhaust:{st:'CON',dc:12,mode:'reduce',label:'抵抗廢氣'}
};
function resistValue(rule,ok,amount){const n=Math.max(0,Number(amount)||0);if(!ok)return n;if(rule.mode==='avoid')return 0;if(rule.mode==='reduce')return Math.ceil(n/2);if(rule.mode==='delay')return Math.max(0,n-(rule.unit||n));return n}
async function resistCheck(p,rule,o={}){const st=o.st||rule.st,tb=(st==='CON'&&tr(p,'hardy')?2:0)+((rule===RESIST_EFFECTS.chlorine||rule===RESIST_EFFECTS.chlorineLong||rule===RESIST_EFFECTS.exhaust)&&tr(p,'j_chem')?3:0);const prior=LASTJ;try{const c=await check(p,st,o.dc??rule.dc,o.label||rule.label,(o.bonus||0)+tb,{bg:'抵抗'});return {...c,amount:resistValue(rule,c.ok,o.amount||0)}}finally{LASTJ=prior}}
async function resistFear(p,n,rule=RESIST_EFFECTS.storyFear){if(!(n>0)||p.dead||p.mad)return;const c=await resistCheck(p,rule,{amount:n,bonus:(tr(p,'calm')?3:0)+(tr(p,'j_veteran')?2:0)});if(c.ok)out(`${nm(p)}穩住呼吸，這次的驚嚇減輕了。`,'good',true);scare(p,c.amount);return c}
function bashW(w){return {n:w.n+'（敲擊）',hands:w.hands,dt:['blunt'],st:['STR'],hit:-1,dd:[1,2],ds:'STR',kind:'melee',bash:1,sk:[]}}
// 防守動作：格擋（近戰傷害減半、防禦 +2；長柄／鐵肩／警戒架勢額外減傷）、掩蔽（遠程防禦 +5、傷害減半，對近戰無效）。盲目的敵人無視防守動作
function stanceOf(t,f,mv){const o={def:0,half:0,cut:0,txt:'',miss:''};const s=t.stance;if(!s||(f&&affIs(f,'blind')))return o;const rng=!!(mv&&mv.rng);
  if(s==='block'&&!rng&&!(mv&&mv.flame)){o.def=2;o.half=1;o.cut=(handW(t,'R').w.pole||handW(t,'L').w.pole?1:0)+(tr(t,'bastion')?1:0)+(t.guardCut||0);o.txt='格擋住了一大半。';o.miss='架開了這一下。'}
  else if(s==='cover'&&rng){o.def=5;o.half=1;o.txt='掩體擋掉了一大半。';o.miss='縮在掩體後面，打在掩體上。'}
  return o}
// 雙持：左右手各拿一把單手武器
function canDual(p){const R=handW(p,'R'),L=handW(p,'L');return !!(R.g&&L.g&&R.g.u!==L.g.u&&R.w.hands===1&&L.w.hands===1)}
// 這隻手現在實際能用的攻擊方式
function handAtk(p,h){if(p.cFist)return {g:null,w:WEAP.fist,base:WEAP.fist};const {g,w}=handW(p,h);
  if(w.kind==='gun'&&g&&!g.mag)return {g,w:bashW(w),base:w,bash:1};
  if(w.kind==='ranged'&&!hasI(p,w.ammo))return {g,w:bashW(w),base:w,bash:1};
  return {g,w,base:w}}
const isBow=w=>w.kind==='ranged'&&(w.ammo==='arrow'||w.ammo==='bolt');
// 角色技能能不能配這把武器
function cskOk(C,A){const w=A.w;if(!C.need)return true;if(C.need==='melee')return w.kind==='melee';if(C.need==='blunt')return w.kind==='melee'&&w!==WEAP.fist&&!A.bash&&w.dt.includes('blunt');if(C.need==='gun')return A.base.kind==='gun'&&!A.bash;if(C.need==='bow')return isBow(w)&&!A.bash;if(C.need==='blade')return !!w.blade;return false}
/* v0.30.1 等級命中：每 2 級 +1（Lv2 +1、Lv4 +2…Lv10 +5），傷害不隨等級 */
const lvHit=p=>Math.floor((p.lv||1)/2);
function hitBonus(p,h,w,sk,target){
  const S=sk?SKILL[sk]:{};let b=(w.hit||0)+(S.hit||0)+lvHit(p);
  if(p.dual)b-=1;else if(h==='L'&&w.hands===1&&!hasBlade(p))b-=2;
  if(G.fight&&G.fight.first)b+=2;
  b+=rhyBonus(p,w).hit;
  if(p.senseHit)b+=p.senseHit;
  if(p.dazed)b-=3;
  if(p.held)b-=2;
  if(w.heavy&&p.st.STR<=w.heavy)b-=2;
  if(isBow(w)&&hasArcher(p))b+=2;
  if(w.kind==='melee'&&w.hands===1&&w!==WEAP.fist&&!w.bash&&w.dt.includes('blunt')&&tr(p,'j_guard'))b+=1;
  if(w.blade&&tr(p,'j_cook')&&target&&target.bleed>0)b+=2;
  if(w.kind!=='melee'&&fstg(p)>=1)b-=1;
  b+=woundAttackPenalty(p,w);
  if(w.kind==='gun'){if(p.kind==='liao')b+=2;if(tr(p,'gunner'))b+=1;if(p.brace)b+=2;if(p.aimed)b+=p.aimed}
  return b}
// 傷害＝武器傷害骰＋（該能力÷2）＋技能加成；v0.30.1 起等級不加傷害；dmgOf 回傳固定加值
const ddTxt=(p,w,sk)=>{const [n,s]=(sk&&SKILL[sk]&&SKILL[sk].dd)||w.dd||[1,2],b=dmgOf(p,w,sk);return `${n}d${s}${b?(b>0?'+':'−')+Math.abs(b):''}`};
function rollDmg(p,w,sk){const [n,s]=(sk&&SKILL[sk]&&SKILL[sk].dd)||w.dd||[1,2];const rs=[];for(let i=0;i<n;i++)rs.push(rnd(1,s));const r=rs.reduce((a,b)=>a+b,0);return {r,rs,d:Math.max(1,r+dmgOf(p,w,sk))}}
/* v0.31.2 玩家的傷害也跳骰子（主人 2026-11-18 02:29）：骰出 ＋ 加值（能力÷2 等）＝ 總和，爆擊 ×2；抗性、弱點、護甲另外算，實際扣多少看敵人卡浮字 */
function dmgOf(p,w,sk){const S=sk?SKILL[sk]:{};let d=(w===WEAP.fist&&tr(p,'boxer')?2:0)+(w.ds?Math.floor(Math.max(0,statMod(p,w.ds))/2):0)+(S.dmg||0)-(p.dual?1:0)+rhyDmgOf(p,w);
  if(w.blade&&hasBlade(p))d+=1;
  if(isBow(w)&&hasArcher(p))d+=1;
  if(w.kind==='melee'&&w!==WEAP.fist&&!w.bash&&!w.sig&&(w.dt.includes('blunt')||w.hands===2)&&tr(p,'heavy'))d+=1;
  if(w.kind==='spray'){if(tr(p,'tactician'))d+=2;if(tr(p,'j_chem'))d+=3}
  if(w.kind==='gun'&&p.kind==='liao')d+=1;return d}/* v0.30.0 固定加值不再保底 1（可以是 0 或負數），最後的傷害在 rollDmg 保底 1 */
/* v0.24.3 打倒的那一下用不同的文字（原本會先寫「頭又慢慢轉了回來」再寫倒下）；KBTXT 是打倒人類敵人（劫匪、滅菌部隊）的那一下，用「他」（v0.25.1 起劫匪也是直接死亡，不會逃走） */
const KILLTXT={blunt:['這一下砸碎了牠的頭骨，悶響在四周迴盪。','正中太陽穴，牠的頭猛地歪向一邊，眼睛失去了焦點。','一記重擊轟在牠的下顎上，牠整個人往後仰。'],slash:['刀刃深深劃開牠的脖子，血一下子噴了出來。','砍進肩頸之間，卡在骨頭上。牠的手垂了下來。'],pierce:['刺進胸口，正中要害。','尖端從肋骨的縫隙直直鑽進去，牠全身一僵。'],ballistic:['子彈打進牠的胸口正中央，牠整個人往後一頓。','子彈打穿牠的頸部，血霧噴在後面的牆上。'],fire:['火舌捲上牠的全身，牠發出一聲嘶啞的叫聲。']};
const KBTXT={blunt:['這一下正中他的太陽穴，他的頭猛地一偏，整個人軟了下去。','一記重擊砸在他的後腦，他往前撲倒在地上。'],slash:['刀刃劃開他的脖子，血一下子噴了出來。','砍進他的肩頸之間，他的手垂了下來。'],pierce:['刺進他的胸口，正中要害。','尖端從肋骨的縫隙鑽進去，他全身一僵。'],ballistic:['子彈打進他的胸口正中央，他整個人往後一頓。','子彈打穿他的頸部，他捂著脖子倒了下去。'],fire:['火舌捲上他的全身，他慘叫著倒在地上，很快就沒了聲音。']};
const HITTXT={blunt:['一下砸在牠的顴骨上，骨頭碎裂的聲音清清楚楚。','打中牠的太陽穴，牠的頭歪向一邊，又慢慢轉了回來。','一記重擊轟在牠的下顎上。'],slash:['刀刃劃開牠的脖子側面，血噴得滿手都是。','砍進牠的肩膀，卡在骨頭上，用力才拔出來。'],pierce:['刺進牠的腹部，再用力拔出來。','尖端從肋骨的縫隙鑽了進去。'],ballistic:['子彈打進牠的胸口。牠晃了一下，又繼續往前。','子彈打穿牠的肩膀，血噴在後面的牆上。'],fire:['火舌捲上牠的身體，焦臭味瞬間填滿走廊。']};
// 回傳 true 代表用掉了回合
async function attack(p,h,sk,ti,counter,csk){try{return await attackCore(p,h,sk,ti,counter,csk)}finally{if(p)p.rbSnap=null}}
async function attackCore(p,h,sk,ti,counter,csk){
  const F=G.fight;const A=handAtk(p,h);let {g,w}=A;const base=A.base;
  if(A.bash)sk=null;
  const C=csk&&cskDef(csk)&&cskDef(csk).atk?cskDef(csk):null;if(csk&&(!C||!skLeft(p,csk)||!cskOk(C,A)))return false;if(C)sk=null;
  if(base.kind==='gun'&&g.jam&&!A.bash){out('槍還卡著，得先排除卡彈。','sys');return false}
  if(base.kind==='ranged'&&base.cock&&!g.cocked&&!A.bash){out('還沒上弦。','sys');return false}
  const S=sk?SKILL[sk]:null;if(sk&&!w.sk.includes(sk))return false;
  // v0.30.0：多段攻擊選之前先確認彈藥夠全部段數（不會打到一半才說沒子彈）
  {const n0=C&&C.shots||S&&S.shots||1;if(n0>1&&!A.bash){if(base.kind==='gun'&&(g.mag||0)<n0){out(`彈匣裡的子彈不夠開 ${n0} 槍。`,'sys');return false}
    if(base.kind==='ranged'&&(p.items[w.ammo]||0)<n0){out(`身上的${ITEMS[w.ammo]?ITEMS[w.ammo].n:'彈藥'}不夠射 ${n0} 次。`,'sys');return false}}}
  if(S&&S.per==='fight'){p.skUsed=p.skUsed||{};if((p.skUsed[sk]||0)>=(S.uses||1)){out(`${S.n}這場戰鬥已經用完了。`,'sys');return false}p.skUsed[sk]=(p.skUsed[sk]||0)+1}
  const wdt=S&&S.dt||w.dt;
  if(S&&S.rhy){if(!isMaggie(p)||g!==null&&g.id!=='knuckles')return false;if(!aliveF().length)return false;const bl=rhyBlock(p,S);if(bl){out(`${bl}，這一招使不出來。`,'sys');return false}rhyAdd(p,-S.rhy,'cost');maggieSay(p,sk==='m_flurry'?'flurry':'break')}/* 專武技能先付節奏，天賦加成依剩下的層數算（兩下共用快照） */
  const rhyMelee=isMaggie(p)&&w.kind==='melee'&&!A.bash;p.rbSnap=rhyBonus(p,w);let rhyHit=0,rhyDealt=0,rhyExec=0;
  if(C)skUse(p,csk);
  if(S&&S.prep){woundUse(p,['head']);p.aimed=5;out(`${nm(p)}把呼吸放慢，準星壓在牠的額頭上。下一槍命中 +5。`,'sys');return true}
  if(!p.dual)woundUse(p,['arm','torso'],w.heavy?2:1);
  let t=F.foes[ti];
  const tInit=(!t||t.dead||t.hp<=0)?aliveF()[0]:t;
  const shots=C&&C.shots||S&&S.shots||1;const hb=hitBonus(p,h,w,sk,tInit)+(C&&C.hit||0),hbNoCook=hb-(w.blade&&tr(p,'j_cook')&&tInit&&tInit.bleed>0?2:0);const melee=w.kind==='melee';
  const brace=w.kind==='gun'&&p.brace;if(brace)p.brace=0;
  const aimed=p.aimed;if(w.kind==='gun')p.aimed=0;
  F.first=false;p.combo=0;p.senseHit=0;
  if(S)out(`${nm(p)}：<b>${S.n}</b>`,'act',true);
  if(S&&S.dar)out(`${esc(p.name)}：「……『箱中靈』……拜託你了……」`,'sys',true);
  if(!S&&!C&&!counter&&g&&g.id==='darcase'&&(!p.darSaid||RNG()<.25)){p.darSaid=1;out(`${esc(p.name)}：「……安息吧……無辜的靈魂……」`,'sys',true)}
  if(C)out(`${nm(p)}：<b>${C.n}</b>`,'act',true);
  if(w.kind==='gun'){addAlarm((w.noise||2)+(G.lv==='B'?2:0)+(S&&S.noise||0),p);F.noise=p.pid;for(const x of aliveF())if(FT(x).hear)x.heard=p.pid}
  const st=bestSt(p,w.st);const sm=statMod(p,st);
  const spread=(S&&S.all)||w.kind==='spray';
  if((t&&!t.dead&&t.hp>0||aliveF().length)&&!(w.kind==='gun'&&!g.mag)&&!(w.kind==='ranged'&&!hasI(p,w.ammo)))beginBattleBgmOnce();
  /* 槍擊（v0.48.0）：槍械連射只擲一次骰面板、合併成一行紀錄；每一發的命中與傷害仍照原規則分開判定（骰值事先依序擲好）。 */
  const gunBurst=w.kind==='gun'&&shots>1&&!spread&&!A.bash&&g&&GUN_VFX_CFG[g.id];let preR=null;
  if(gunBurst){preR=[];for(let i=0;i<shots;i++)preR.push(r2());
    const t0=(!t||t.dead||t.hp<=0)?aliveF()[0]:t;
    if(t0){const def=fDef(t0,true),pm=sm+hb;let pr=!!t0.prone;
      const J=preR.map(R=>{const tot=R.s+pm,j=judge(R,tot,def),hit=j==='crit'||(j!=='fumble'&&(pr||tot>=def));if(hit)pr=false;return {R,tot,j,hit}});
      const jwJ=x=>x.j==='crit'?'爆擊':x.j==='fumble'?'大失敗':x.hit?'命中':'落空',nH=J.filter(x=>x.hit).length,anyC=J.some(x=>x.j==='crit');
      await dice({label:`${counter?'反擊・':''}${w.n}（${shots} 連發）　→　${t0.n}`,sub:`${STN[st]}　d20 ${sgn(pm)}`,
        dice:J.map((x,i)=>({sides:20,val:x.R.a,cap:`第${i+1}發`})),
        result:`<span class="${nH?'s':'f'}">${nH?`命中 ${nH}／${shots}${anyC?'・爆擊':''}`:'落空'}</span>${J.map((x,i)=>`<small class="ln">第${i+1}發　${x.R.a} ${sgS(pm)} = ${x.tot}　${jwJ(x)}</small>`).join('')}`,cls:anyC?'crit':nH?'ok':'ng'});
      out(`擲骰｜${MP()?esc(p.name)+' ':''}${w.n}（${shots} 連發） ${J.map((x,i)=>`第${i+1}發 d20(<b>${x.R.a}</b>)${pm>=0?'+':'−'}${Math.abs(pm)}＝<b>${x.tot}</b> <span class="${x.hit?'s':'f'}">${jwJ(x)}</span>`).join('；')}`,'roll',true)}}
  for(let s=0;s<shots;s++){
    if(!t||t.dead||t.hp<=0)t=aliveF()[0];if(!t)break;
    if(w.kind==='gun'&&!g.mag){snd('dryfire',1,350);out('扳機扣下去，只剩空響。彈匣空了。','sys');break}
    if(w.kind==='ranged'&&!hasI(p,w.ammo))break;
    const targets=spread?aliveF():[t];
    const rgA=w.kind!=='melee';
    const hbS=hbNoCook+(w.blade&&tr(p,'j_cook')&&t&&t.bleed>0?2:0);
    // v0.30.0（主人 2026-11-17）：橫掃、噴火器對每個目標各擲一次命中，各自算爆擊、大失敗（脫手最多一次）
    const lines=targets.map(x=>{const R=preR?preR[s]:r2(),tot=R.s+sm+hbS,j=judge(R,tot,fDef(x,rgA));return {x,R,tot,crit:j==='crit',fum:j==='fumble',hit:j==='crit'||(j!=='fumble'&&(!!x.prone||tot>=fDef(x,rgA)))}});
    const anyH=lines.some(l=>l.hit),fum=lines.some(l=>l.fum),anyC=lines.some(l=>l.crit),L0=lines[0],nH=lines.filter(l=>l.hit).length;
    const jw=l=>l.crit?'爆擊':l.fum?'大失敗':l.hit?'命中':'落空',multi=lines.length>1;
    rhyExec++;if(anyH)rhyHit++;
    for(const l of lines)if(!l.hit)l.x.mc=(l.x.mc||0)+1; // v0.30.0 敵人卡浮字：未命中
    if(!preR){await dice({label:`${counter?'反擊・':''}${w.n}${shots>1?`（${s+1}／${shots}）`:''}　→　${spread?'所有敵人':t.n}`,sub:`${STN[st]}　d20 ${sgn(sm+hbS)}`,
      dice:multi?lines.map(l=>({sides:20,val:l.R.a,cap:l.x.n})):pairDice(L0.R,MP()?esc(p.name):''),
      result:multi?`<span class="${anyH?'s':'f'}">${nH?`命中 ${nH}／${lines.length}${anyC?'・爆擊':''}`:fum?'大失敗':'落空'}</span>${lines.map(l=>`<small class="ln">${l.x.n}　${l.R.a} ${sgS(sm+hbS)} = ${l.tot}　${jw(l)}</small>`).join('')}`:`${eqS(L0.R.a,sm+hbS,L0.tot)}<span class="${anyH?'s':'f'}">${jw(L0)}</span>`,cls:anyC?'crit':(!anyH&&fum)?'fumble':anyH?'ok':'ng'});
    out(`擲骰｜${MP()?esc(p.name)+' ':''}${w.n} ${lines.map(l=>`${multi?l.x.n+' ':''}d20(<b>${l.R.a}</b>)${sm+hbS>=0?'+':'−'}${Math.abs(sm+hbS)}＝<b>${l.tot}</b>　<span class="${l.hit?'s':'f'}">${jw(l)}</span>`).join('；')}`,'roll',true)}
    const useGunVfx=w.kind==='gun'&&g&&GUN_VFX_CFG[g.id]&&!A.bash;
    if(w.kind==='gun'){g.mag--;if(gasZone()){await explode();if(G.over||!G.fight)return true}
      if(!useGunVfx){const ms=snd(w.snd,1,1600);await wait(Math.min(ms||300,420));if(w.cs)ZC_ASSET_LOADER.later(()=>snd('casing',.5),300);if(w.cy)ZC_ASSET_LOADER.later(()=>snd(w.cy,.55),w.cyt||650)}
      else if(!anyH){await gunAttack(t,w,{id:g.id,miss:1,shot:s,shots});if(G.over||!G.fight)return true}}
    else if(w.kind==='ranged'){takeI(p,w.ammo);if(isBow(w)){if(!anyH)await arrowAttack(t,w.ammo==='bolt'?'crossbow':'bow',false)}else snd('whoosh');
      if(w.cock){if(tr(p,'j_veteran')&&!p.fastCockUsed){p.fastCockUsed=1;g.cocked=1;out(`${nm(p)}順著後座力一拉，俐落地把下一支弩箭扣回弦上。`,'good',true)}else g.cocked=0}}
    else if(w.kind==='spray'){g.dur--;snd('mimpact',.6,900)}
    if(fum&&!anyH){
      if(w.kind==='gun'){if(!w.nojam&&!(p.jamGuard>0)&&!(tr(p,'gunner')&&RNG()<.5)){g.jam=1;out('槍響之後，滑套卡在半途。卡彈了。','dmg')}else out('擊錘落下，只聽到一聲空響。是啞彈。','sys')}
      else if(melee&&g&&!w.bash&&RNG()<.3){const far=RNG()<.4;g.drop=far?'far':'feet';if(p.hand.R===g.u)p.hand.R=null;if(p.hand.L===g.u)p.hand.L=null;snd('fumble');
        out(far?`${nm(p)}的${w.n}脫手飛了出去，撞在走廊另一頭。只能等打完再去撿。`:`${nm(p)}的${w.n}從${h==='L'?'左手':'右手'}滑了出去，掉在腳邊。`,'dmg')}
      else{if(!isBow(w))snd('miss');out('揮空了，整個人被自己的力道帶得失去平衡。','sys')}
      if(g&&g.dur!=null&&melee)g.dur-=csk==='j_cleave'?(s===0?1:0):2;
    }else{
      let anyHit=false;
      for(const L of lines){const x=L.x,crit=L.crit;if(!L.hit){continue}anyHit=true;
        const wasVuln=csk==='flank'&&!!(x.prone||x.stun||x.defDown||x.dazzle||x.open||x.legW);
        x.prone=0;
        if(sk==='shove'){snd('fist',.7,900);x.weak=4;out(`一把把${x.n}推開，牠撞上牆，晃了好一下。牠的下一次攻擊 −4。`,'good');continue}
        if(melee&&affIs(x,'spiked')){hurtP(p,1,'骨刺扎進手裡：')}
        const cDmg=C?(wasVuln?4:(C.dmg||0)):0;
        const RD=rollDmg(p,w,sk);let d=RD.d+cDmg+(brace?2:0);if(crit)d*=2;
        out(`擲骰｜${esc(p.name)}・${w.n}　→　${x.n}　傷害 ${ddTxt(p,w,sk)}(<b>${RD.r}</b>)${cDmg?'+'+cDmg:''}${brace?'+2':''}${crit?'×2':''}＝<b>${d}</b>`,'roll',true);
        const headHit=headshotHit(w,aimed,crit,s,spread,x,t);
        if(headHit&&!useGunVfx)snd('headshot',.6,900);
        const igRes=!!((S&&sk==='pierce')||(C&&C.ap)||w.ap);
        const lethal=x.hp-applyDmg(x,d,wdt,p,'peek',igRes)<=0,humK=FT(x).human;
        const TX=lethal?(humK?KBTXT:KILLTXT):HITTXT;
        out(headHit?`子彈正中${x.n}的額頭。`:pick(TX[wdt[0]]||TX.blunt)+(crit?'抓準了破綻，這一下特別重。':''),'');
        const dd=applyDmg(x,d,wdt,p,false,igRes);if(dd>0)rhyDealt++;
        if(isBow(w))await arrowAttack(x,w.ammo==='bolt'?'crossbow':'bow');else if(x.lastDt==='blunt')await bluntAttack(x);else if(useGunVfx)await gunAttack(x,w,{id:g.id,head:headHit,shot:s,shots});else if(melee){if(x.lastDt==='slash')await slashAttack(x);else if(x.lastDt==='pierce')await pierceAttack(x);else snd('knife',.9,900)}
        if(melee&&FT(x).human){x.contact=1;if(x.type==='oldhunter')x.hcov=0;if(x.charge&&['collector','oldhunter','quickdraw','arsonist'].includes(x.type)){x.charge=null;out(x.type==='arsonist'?`${x.n}被貼身打中，點著的瓶子摔在地上燒成一灘，這一瓶廢了。`:`${x.n}被貼身打中，瞄準被打斷了。`,'good',true)}}
        if(sk==='scatter'){const o=aliveF().find(y=>y!==x);if(o){applyDmg(o,Math.ceil(d/2),wdt,p,true);out(`散開的彈丸也打中了${o.n}。`,'good',true);if(o.hp<=0)await kill(o,p)}}
        if(sk==='pierce'&&(w.kind==='gun'||w.kind==='ranged')){const o=aliveF().find(y=>y!==x);if(o){applyDmg(o,d,wdt,p,true,true);out(`貫穿過去，連後面的${o.n}也一起打中。`,'good',true);if(isBow(w))await arrowAttack(o,w.ammo==='bolt'?'crossbow':'bow',true,true);if(o.hp<=0)await kill(o,p)}}
        if(x.hp>0){
          if(sk==='throat'){giveBleed(x,2);out(`${x.n}的喉嚨被劃開，血大量湧出。`,'good',true)}
          else if(sk==='chop'||(wdt.includes('slash')&&RNG()<.3)){giveBleed(x,1);out(`${x.n}的傷口血流不止。`,'good',true)}
          if(['knock','down','hook'].includes(sk)){x.stun=1;out(`${x.n}${sk==='knock'?'被敲得眼神渙散':'被打倒在地'}，一時動不了。`,'good',true)}
          if(csk==='legsweep'){if(FT(x).big)out(`${x.n}太重了，下盤穩如鐵柱，動也不動。`,'bad',true);else{x.stun=1;x.prone=1;out(`${x.n}重心被破，摔倒在地一時爬不起來。`,'good',true)}}
          if(csk==='vital'){giveBleed(x,1);out(`箭頭扎進要害，${x.n}的血止不住。`,'good',true)}
          if(csk==='steady'){x.weak=Math.max(x.weak||0,2);out(`這一槍壓得${x.n}動作一滯，下一次攻擊命中 −2。`,'good',true)}
          if(csk==='smash'){x.defDown=Math.max(x.defDown||0,2);x.weak=Math.max(x.weak||0,2);if(x.shell>0){x.shell--;out(`重擊震裂了一層硬化組織。硬化層剩 ${x.shell}。`,'good',true)}out(`${x.n}被砸得架勢散亂：防禦 −2、下一次攻擊命中 −2。`,'good',true)}
          if(csk==='j_cleave'){giveBleed(x,1);out(`刀鋒順著肌理切開，${x.n}的傷口血流不止。`,'good',true)}
          if(csk==='j_hamstring'){giveBleed(x,1);x.legW=1;out(`弩箭貫入腿筋，${x.n}血流不止、站都站不穩。`,'good',true)}
          if(!x.legW&&(sk==='down'||sk==='hook'||(crit&&wdt[0]==='blunt'))){x.legW=1;out(`${x.n}的腿被打傷了，站都站不太穩。`,'good',true)}
          if(crit&&wdt[0]==='blunt'&&x.shell>0){x.shell--;out(`這一下把硬化組織敲裂了一層。硬化層剩 ${x.shell}。`,'good',true)}
          if(sk==='keep')x.weak=3;
          if(sk==='m_break'){x.weak=Math.max(x.weak||0,S.weak);out(`${x.n}被這一拳打亂了出手的節奏：下一次攻擊命中 −${S.weak}。`,'good',true)}
          if(sk==='crush'){x.defDown=3;out(`${x.n}身上有什麼東西碎了。牠的防禦 −3，到牠下一次行動結束。`,'good',true)}
          if(wdt[0]==='blunt'&&!sk&&!csk&&RNG()<.15){x.weak=2;out(`${x.n}被打得失去平衡。`,'good',true)}
        }
        if(spread&&melee&&g&&g.dur!=null)g.dur-=1;
        for(const q of G.players)if(q.held===x.id+1&&(q!==p||x.hp<=0)){releaseHold(q);out(`${x.n}被打中，鬆開了${nm(q)}。`,'good',true)}
        if(x.hp<=0)await kill(x,p,melee);if(x.hp<=0&&sk==='dbite')darBite(p);
      }
      if(anyHit){if(sk==='cleave'||sk==='swing')p.defPen=2}
      else{if(w.kind!=='gun'&&!isBow(w))snd('miss');out(w.kind==='gun'?'子彈擦過牠的耳邊，打進後面的牆裡。':w.kind==='ranged'?'射偏了，釘在牆上。':'牠偏了一下頭，打了個空。','sys')}
      if(fum&&melee&&g&&!w.bash&&!g.drop&&RNG()<.3){const far=RNG()<.4;g.drop=far?'far':'feet';if(p.hand.R===g.u)p.hand.R=null;if(p.hand.L===g.u)p.hand.L=null;snd('fumble');
        out(far?`掃到一半，${nm(p)}的${w.n}脫手飛了出去，撞在走廊另一頭。只能等打完再去撿。`:`掃到一半，${nm(p)}的${w.n}從手裡滑了出去，掉在腳邊。`,'dmg')}
      if(g&&g.dur!=null&&melee&&!w.bash){const baseWear=csk==='j_cleave'?(s===0?1:0):(tr(p,'heavy')&&RNG()<.35?0:1);g.dur-=baseWear+(S&&S.dur||0)}
    }
    if(g&&g.dur!=null&&g.dur<=0){out(`<b>${WEAP[g.id].n}</b>壞了。`,'dmg',true);rmGear(p,g.u);snd('fumble');break}
    if(g&&g.drop)break;
    push();draw();
  }
  if(rhyMelee&&rhyExec)rhyAcc(p,{exec:rhyExec,hit:rhyHit,dealt:rhyDealt,cost:S&&S.rhy?1:0,miss:S&&S.rhyMiss||1});
  if(rhyMelee&&rhyDealt>0&&!(S&&S.rhy))maggieSay(p,'atk');
  if(!p.dual){p.gritWound=0;await woundDeteriorate(p)}
  return true;
}
function tactAvail(tid,p){const T=TACT[tid],F=G.fight;if(!F||F.tUsed[tid]||F.site!==tid)return false;
  if(T.lv&&!T.lv.includes(G.lv))return false;if(T.flag&&!G.flags[T.flag])return false;if(T.flagNot&&G.flags[T.flagNot])return false;
  if(T.foes&&!aliveF().some(f=>T.foes.includes(f.type)))return false;if(T.aff&&!aliveF().some(f=>affIs(f,T.aff)))return false;if(T.itemAny&&!T.itemAny.some(k=>hasI(p,k)))return false;return true}
async function tactic(p,tid,ti){
  const T=TACT[tid],F=G.fight;if(!tactAvail(tid,p))return false;
  if(T.item&&!itemReady(p,T.item)){out(hasI(p,T.item)?`要先把${ITEMS[T.item].n}裝在特殊欄位。`:`需要${ITEMS[T.item].n}。`,'sys');return false}
  let t=F.foes[ti];if(T.one&&(!t||t.dead||!T.foes.includes(t.type)))t=aliveF().find(f=>T.foes.includes(f.type));
  F.tUsed[tid]=1;out(`${nm(p)}：<b>${T.n}</b>`,'act',true);
  if(tid==='extmask')takeI(p,'extinguisher');
  if(T.itemAny){const k=T.itemAny.find(x=>hasI(p,x));if(k)takeI(p,k)}
  const dc=T.dc-(tid==='feed'?99:0);
  const c=tid==='feed'?{ok:true}:await check(p,T.st,dc,T.n,tr(p,'tactician')?3:0);
  if(!c.ok){out(pick(['沒能成功。牠的注意力全轉到了這邊。','差了一點。時機不對。']),'bad');if(tid==='gas'){beginBattleBgmOnce();hurtP(p,4,'火焰回捲過來：')}await deathCheck();return true}
  if(tid==='trip'){beginBattleBgmOnce();t.prone=1;out(`${t.n}被絆倒在地，正掙扎著要爬起來。下一擊一定打得中。`,'good')}
  else if(tid==='door'){beginBattleBgmOnce();t.stun=1;snd('doorclose');out(`門板狠狠夾住${t.n}的手臂，牠卡在門縫裡動彈不得。`,'good')}
  else if(tid==='corner'){beginBattleBgmOnce();t.stun=1;applyDmg(t,3,['blunt'],p,true);out(`${t.n}撲了個空，一頭撞在牆上。`,'good');if(t.hp<=0)await kill(t,p)}
  else if(tid==='distance'){t.nosplash=1;t.away=1;out(`你們拉開距離。就算牠爆開，也噴不到任何人；牠下一次丟過來的囊泡也比較難打中。`,'good')}
  else if(tid==='seam'){beginBattleBgmOnce();t.shell=Math.max(0,(t.shell||0)-2);out(`你找到兩層硬化組織之間的縫，狠狠撬下去。一大片硬殼剝落。硬化層剩 ${t.shell}。`,'good')}
  else if(tid==='extmask'){beginBattleBgmOnce();t.dazzle=Math.max(t.dazzle||0,4);snd('ext');out(`乾粉灌進${t.n}張開的嘴裡，牠嗆得眼睛睜不開。牠的下一次攻擊命中 −4。`,'good')}
  else if(tid==='cart'){for(const f of aliveF())f.weak=5;snd('fumble');out('餐車翻倒，碗盤碎了一地，把走廊擋住了一半。','good')}
  else if(tid==='gas'){beginBattleBgmOnce();G.flags.gasoff=1;await sndW('mimpact',1,1500,.4);out('你把打火機丟向瓦斯外洩的爐台，往後撲倒。火球在牠們中間炸開。','good');for(const f of aliveF()){applyDmg(f,8,['fire'],p,true);f.burn=3}for(const f of G.fight.foes)if(f.hp<=0&&!f.dead)await kill(f,p)}
  else if(tid==='feed'){const h=aliveF().find(f=>affIs(f,'hungry'));if(h)h.weak=5;out(`你把吃的遠遠丟出去。${h?h.n:'飢餓的那隻'}一直回頭去看，心思全在那包東西上。牠的下一次攻擊 −5。`,'good')}
  else if(tid==='shock'){beginBattleBgmOnce();snd('mimpact',.8,1200);out('電閘拉下的瞬間，積水裡爆出一串藍白色的火花。','good');for(const f of aliveF()){applyDmg(f,6,['shock'],p,true);f.stun=1}for(const f of G.fight.foes)if(f.hp<=0&&!f.dead)await kill(f,p)}
  return true}
// 角色技能（不是攻擊的那些）；回傳 'free' 代表不用掉回合
async function charSkill(p,a,ti){const k=a.id,C=cskDef(k),F=G.fight;if(!C||!skLeft(p,k)||C.atk||['brew','j_synth','search'].includes(k))return false;
  if(k==='aid'){const t=a.to?P(a.to):p;if(!t||t.dead||t.down||t.away||!teamHere(t))return false;skUse(p,k);const v=4+Math.floor(Math.max(0,statMod(p,'INT'))/2);await sndW('heal',1,1200,.7);t.bleed=0;t.hp=Math.min(t.max,t.hp+v);const wp=stabilizeOneOpenWound(t,p);out(`${nm(p)}：<b>${C.n}</b>　${t===p?'':'替'+nm(t)}壓住傷口、綁緊止血。止血，生命 +${v}${wp?`，${wp}開放傷勢已穩定`:''}。`,'good');return true}
  if(k==='guardian'||k==='j_patrol'){const self=!a.to||a.to===p.pid;
    if(self){p.covering=0;p.stance='block';p.guardCut=1;p.guardSelf=k==='j_patrol'?3:2;p.guardRip=0;out(`${nm(p)}：<b>${C.n}</b>　壓低重心、架穩防線，準備硬接並封擋逼近的攻擊。`,'sys');return true}
    const t=P(a.to);if(!t||t===p||t.dead||t.down||!teamHere(t)||t.covering===p.pid)return false;p.covering=t.pid;p.stance='block';p.guardCut=1;out(`${nm(p)}：<b>${C.n}</b>　擋到${nm(t)}前面。到${MP()?nm(p):'你'}下次行動前，打向${nm(t)}的單體攻擊都會改打${MP()?nm(p):'你'}。`,'sys');return true}
  if(k==='grit'){if(p.hp>=p.max&&!woundEntries(p).length){out('生命是滿的，身上也沒有部位傷勢。','sys');return false}skUse(p,k);const v=Math.min(4,2+Math.floor(Math.max(0,statMod(p,'CON'))/2)),h0=p.hp;p.hp=Math.min(p.max,p.hp+v);p.gritWound=1;out(`${nm(p)}：<b>${C.n}</b>　咬緊牙關，硬把疼痛壓下去。${p.hp>h0?`生命 +${p.hp-h0}；`:''}這回合暫時不受部位傷勢影響。`,'good');return 'free'}
  if(k==='patch'){const g=['R','L'].map(h=>handW(p,h).g).find(g=>g&&g.dur!=null&&g.dur<WEAP[g.id].dur);
    if(g){skUse(p,k);g.dur=Math.min(WEAP[g.id].dur,g.dur+5);out(`${nm(p)}：<b>${C.n}</b>　用膠帶和布條把${WEAP[g.id].n}纏緊。耐久 ${g.dur}／${WEAP[g.id].dur}。`,'sys');return 'free'}
    const s=EQS.find(sl=>p.eq&&p.eq[sl]&&ITEMS[p.eq[sl].k].dur&&p.eq[sl].dur<ITEMS[p.eq[sl].k].dur);
    if(s){skUse(p,k);const it=ITEMS[p.eq[s].k];p.eq[s].dur=Math.min(it.dur,p.eq[s].dur+3);out(`${nm(p)}：<b>${C.n}</b>　把鬆開的${it.n}重新綁緊。耐久 ${p.eq[s].dur}／${it.dur}。`,'sys');return 'free'}
    out('手上武器與身上護具都沒有受損。','sys');return false}
  if(k==='sense'){skUse(p,k);p.senseHit=2;const hs=F.foes.filter(f=>f.hid&&f.hp>0&&!f.dead);
    for(const h of hs){if(FT(h).lurk)await revealLurk(h,()=>out(`${nm(p)}眼神一凝，直接鎖定了暗處貼地爬行的輪廓——<b>${h.n}</b>現身了。`,'good'));else{h.hid=0;out(`${nm(p)}順著反光一眼抓出遠處掩體後的位置——<b>${h.n}</b>現在可以被攻擊了。`,'good')}}
    out(`${nm(p)}：<b>${C.n}</b>　看穿了對方的動作軌跡，本回合攻擊命中 +2。`,'good',true);return 'free'}
  if(k==='awe'){const f=F.foes[ti];if(!f||f.dead)return false;skUse(p,k);out(`${nm(p)}：<b>${C.n}</b>`,'act',true);
    if(numbF(f)){f.weak=Math.max(f.weak||0,2);out(`${nm(p)}對著${f.n}怒喝，${pn(f)}沒有停下，但動作仍頓了半拍（下次攻擊命中 −2）。`,'sys');return true}
    const c=await check(p,'CHA',13,'震懾');if(c.ok){f.stun=1;out(`${nm(p)}猛地往前一步大吼。${f.n}愣住了，下一次沒能行動。`,'good')}else{f.weak=Math.max(f.weak||0,2);out(`${f.n}只停了半秒又繼續逼近，但氣勢已被壓住了一點（下次攻擊命中 −2）。`,'dmg')}return true}
  if(k==='soothe'||k==='j_triage'){const t=a.to?P(a.to):p;if(!t||t.dead||t.down||!teamHere(t)||(t===p&&p.mad))return false;return await soothe(p,t)}
  return false}
async function soothe(p,t){t=t||p;const sk=hasSk(p,'j_triage')?'j_triage':hasSk(p,'soothe')?'soothe':null;
  if(!sk||!teamHere(p)||!skLeft(p,sk)||!t||t.dead||t.down||(t===p&&p.mad)||!teamHere(t))return false;skUse(p,sk);
  const C=cskDef(sk),was=t.mad;if(was){t.mad=0;setFear(t,75)}else relax(t,20,true);
  if(sk==='soothe'&&!was)t.sootheLv=G.levels;
  let medTxt='';if(sk==='j_triage'){const hadB=t.bleed>0;t.bleed=0;const wp=stabilizeOneOpenWound(t,p);if(hadB||wp)medTxt=`同時${hadB?'壓住出血點止血':''}${hadB&&wp?'，並':''}${wp?`穩定了${wp}開放傷勢`:''}。`}
  out(`${nm(p)}：<b>${C.n}</b>　${was?`按住${nm(t)}的肩膀，一直叫他的名字，直到笑聲停下來。${nm(t)}恢復了意識，`:t===p?'閉上眼深吸一口氣，把發抖的手慢慢按穩。':`陪${nm(t)}慢慢把呼吸放緩。`}${t===p?'你':nm(t)}現在「${fstgN(t)}」。${medTxt}`,'good');return true}
// 臨場調配／化學調配（每區域一次，非戰鬥使用）
function brew(p,mode='molotov'){const sk=hasSk(p,'j_synth')?'j_synth':hasSk(p,'brew')?'brew':null;
  if(!sk||!skLeft(p,sk)||G.fight)return false;const C=cskDef(sk);
  if(mode==='sbandage'){const k=['alcohol','whiskey'].find(x=>hasI(p,x));if(!k){msgTo(p,'需要外用酒精或威士忌。');return false}
    skUse(p,sk);takeI(p,k);addI(p,'sbandage',2);snd('rummage',.6,1000);out(`${MP()?nm(p):'你'}：<b>${C.n}</b>　用${ITEMS[k].n}快速處理隨身布條，做好了消毒繃帶 ×2。`,'good');msgTo(p,'做好了消毒繃帶 ×2。',1);return true}
  if(mode==='med'){if(sk!=='j_synth')return false;const k2=['iodine','painkiller'].find(x=>hasI(p,x));if(!hasI(p,'bandage')||!k2){msgTo(p,'需要繃帶與優碘（或止痛藥）。');return false}
    skUse(p,sk);takeI(p,'bandage');takeI(p,k2);addI(p,'med',1);snd('rummage',.6,1000);out(`${MP()?nm(p):'你'}：<b>${C.n}</b>　將繃帶與${ITEMS[k2].n}重新配比封好，做成一包急救敷料包。`,'good');msgTo(p,'做好了急救敷料包 ×1。',1);return true}
  const k=['fuel','alcohol','whiskey'].find(x=>hasI(p,x));if(!k){msgTo(p,'需要外用酒精、威士忌或燃料。');return false}
  skUse(p,sk);takeI(p,k);addIForce(p,'molotov',1);snd('rummage',.6,1000);out(`${MP()?nm(p):'你'}：<b>${C.n}</b>　把${ITEMS[k].n}灌進瓶子裡、塞上布條。做好一個燃燒瓶。`,'good');msgTo(p,'做好了一個燃燒瓶。',1);return true}
async function fightAct(pid,a){
  if(a.a==='dodge')return; // 拒絕舊客戶端指令，不提交或消耗行動
  const F=G.fight;if(!F||G.over||!F.group||F.resolving||!F.group.includes(pid))return;
  const p=P(pid);if(!p||p.dead||p.down||!teamHere(p))return;
  if(F.sneak&&(F.sneak!==1||pid!==F.sneakBy))return;/* v0.66.0 我方先制：只收執行者的指令 */
  if(a.a==='counter'||a.a==='brace'||(a.a==='csk'&&cskDef(a.id)&&cskDef(a.id).free)){await execAct(p,a);push();draw();return}
  F.pend[pid]=a;push();draw();
  if(F.group.every(x=>F.pend[x]||!able().some(q=>q.pid===x)))await resolveGroup();
}
async function resolveGroup(){
  const F=G.fight;if(!F||!F.group)return;if(F.sneak){await sneakRun();return}stopCd();F.resolving=1;
  for(let i=F.gStart;i<F.gEnd;i++){
    if(!G.fight||G.over)return;
    const o=F.order[i];const p=P(o.id);if(!F.group.includes(o.id)||!p||p.dead||p.down||p.away||!teamHere(p))continue;
    F.turn=i;F.cur=o.id;push();draw();
    let used=await execAct(p,F.pend[o.id]||{a:'atk',h:'R'});
    if(!G.fight||G.over)return;
    if(!used)await execAct(p,{a:'atk',h:'R'});
    if(!G.fight||G.over)return;
    if(!liveF().length){F.group=null;await endFight();return}
  }
  F.resolving=0;F.group=null;F.pend={};F.turn=F.gEnd-1;F.cur=null;push();
  await nextTurn();if(G.over)return;await advance();
}
// 執行一個行動；回傳 true 代表用掉了回合
async function execAct(p,a){
  const F=G.fight;if(!F||!p||p.dead||p.down||p.away||!teamHere(p))return false;let used=true;const pid=p.pid;
  const anch=ctl().some(q=>tr(q,'anchor'));
  if(fstg(p)===3&&/^(atk|csk|tact|use|flee|kick|molotov|reload|revive|soothe|subdue|calm|unjam)$/.test(a.a)&&RNG()<(anch?.075:.15)){out(`${nm(p)}${pick(['僵在原地，手抖得握不住武器。','腦袋一片空白，整整愣了好幾秒。','盯著眼前的東西，忘了自己要做什麼。'])}<b>（崩潰邊緣：失去這一回合）</b>`,'bad');return true}
  const ti=a.t!=null&&F.foes[a.t]&&!F.foes[a.t].dead&&!F.foes[a.t].hid?a.t:(aliveF()[0]||{}).id;
  F.actTok=(F.actTok||0)+1;p.rhyAcc=null;
  if(a.a==='atk'){used=await attack(p,a.h==='L'?'L':'R',a.sk||null,ti,false,a.csk||null);rhySettle(p)}
  else if(a.a==='csk'){used=await charSkill(p,a,ti);if(used==='free')return false}
  else if(a.a==='tact'){used=await tactic(p,a.id,ti)}
  else if(a.a==='reload'){const {g,w}=handW(p,a.h);if(!g||w.kind!=='gun')return false;const n=Math.min(w.mag-g.mag,p.items[w.ammo]||0,w.load||99);if(!n){out('沒有可以裝的子彈。','sys');used=false}else{g.mag+=n;takeI(p,w.ammo,n);if(w.bo)await sndW(w.bo,1,800,.55);if(w.ej)await sndW(w.ej,1,2000,.6);if(w.rlEach){for(let i=0;i<n;i++)await sndW(w.rl,1,800,.7)}else await sndW(w.rl,1,1600,.6);if(w.bc)await sndW(w.bc,1,800,.55);out(`${nm(p)}裝填了 ${n} 發。`,'sys')}}
  else if(a.a==='unjam'){const {g,w}=handW(p,a.h);if(!g||!g.jam)return false;g.jam=0;await sndW(w.uj||'berettaReload',.7,1200,.5);out(`${nm(p)}${w.uj==='sgpump'?'拉動泵動套筒，把卡住的彈殼退出來。':w.bo?'折開槍管，把卡住的彈殼退出來。':'拉動滑套，把卡住的彈殼退出來。'}`,'sys')}
  else if(a.a==='cock'){const {g,w}=handW(p,a.h);if(!g||!w.cock||g.cocked)return false;g.cocked=1;await sndW('revolverCock',.7,900,.5);out(`${nm(p)}踩住弩身，用力把弦拉上。`,'sys')}
  else if(a.a==='pickup'){const g=gearOf(p,a.u);if(!g||g.drop!=='feet')return false;const before=handSnapshot(p);g.drop=null;autoEquip(p,g);if(p.hand.R!==g.u&&p.hand.L!==g.u)equip(p,g.u,'R');snd('pickup',.6);out(`${nm(p)}彎腰撿起${WEAP[g.id].n}。`,'sys');reportHands(p,before)}
  else if(a.a==='kick'){const t=P(a.to);const g=t&&gearOf(t,a.u);if(!g||g.drop!=='feet'||gearLocked(g,t))return false;const before=handSnapshot(t);g.drop=null;autoEquip(t,g);if(t.hand.R!==g.u&&t.hand.L!==g.u)equip(t,g.u,'R');out(`${nm(p)}把${WEAP[g.id].n}踢回${nm(t)}的腳邊，${nm(t)}一把抄起來。`,'sys');reportHands(t,before)}
  else if(a.a==='counter'){if(!counterArm(p))return false;used=false}
  else if(a.a==='brace'){if(p.kind!=='liao'||p.actUsed)return false;p.actUsed=1;p.brace=1;out(`${nm(p)}把槍架穩，呼吸放慢。下一槍命中 +2、傷害 +2。`,'sys');used=false}
  else if(a.a==='molotov'){if(!hasI(p,'molotov'))return false;if(!hasI(p,'lighter')){out(`${MP()?nm(p)+'身上':'身上'}沒有打火機，點不著燃燒瓶。`,'sys');return false}
    beginBattleBgmOnce();takeI(p,'molotov');snd('mthrow');await wait(450);snd('mimpact',1,1500);
    if(gasZone()){await explode()}
    if(G.fight){out('瓶子在牠們腳邊炸開，火舌一下竄了上來。','good');const mPlus=(tr(p,'j_chem')?3:0)+(tr(p,'tactician')?2:0);const d=await dmgRoll([[2,6]],mPlus,'燃燒瓶');for(const f of aliveF()){applyDmg(f,d,['fire'],p,true);f.burn=3}for(const f of G.fight.foes)if(f.hp<=0&&!f.dead)await kill(f,p)}}
  else if(a.a==='ext'){p.tlUsed=p.tlUsed||{};if(!toolOn(p,'extinguisher')||p.tlUsed.ext)return false;p.tlUsed.ext=1;takeI(p,'extinguisher');snd('ext');for(const f of aliveF())f.dazzle=Math.max(f.dazzle||0,2);out(`${MP()?nm(p)+'拔掉插銷':'你拔掉插銷'}，對著前面掃了一圈。乾粉噴成一大片白霧，牠們全都嗆得睜不開眼。所有敵人下一次攻擊命中 −2。`,'good')}
  else if(a.a==='flash'){p.tlUsed=p.tlUsed||{};if(!toolOn(p,'flashlight')||p.tlUsed.flash)return false;const t=F.foes[ti];if(!t)return false;p.tlUsed.flash=1;snd('click',.6);t.dazzle=Math.max(t.dazzle||0,4);const gOff=tr(p,'j_guard');if(gOff)t.defDown=Math.max(t.defDown||0,2);out(`${MP()?nm(p):'你'}把手電筒對準${t.n}的眼睛，一按到底。強光打在${pn(t)}臉上，${pn(t)}抬手擋著，什麼也看不清。下一次攻擊命中 −4${gOff?'、防禦 −2':''}。`,'good')}
  else if(a.a==='flee'){
    if(F.noflee){out('懸在外牆上，無處可逃。','sys');return false}
    const route=a.csk==='evacroute',rt=a.csk==='retreat';
    if(a.csk&&(!['evacroute','retreat'].includes(a.csk)||!skLeft(p,a.csk)))return false;
    const wasHeld=!!p.held,held=route?G.players.filter(q=>!q.dead&&!q.away&&teamHere(q)&&q.held):(p.held&&!rt?[p]:[]);
    if(held.length){out(`${held.map(nm).join('、')}被抓住了，現在跑不掉。`,'sys');return false}
    if(a.csk){skUse(p,a.csk);out(`${nm(p)}：<b>${cskDef(a.csk).n}</b>`,'act',true)}
    const bonus=route?0:(rt?(wasHeld?2:5):0)+(tr(p,'legs')?4:0)+(aliveF().every(f=>affIs(f,'lame')||f.legW)?4:0);
    const c=await check(p,route?'CHA':'AGI',12,route?'撤離路線':'逃跑',bonus);
    if(c.ok){
      p.gritWound=0;p.senseHit=0;
      if(wasHeld&&rt)releaseHold(p);
      woundUse(p,['leg','torso'],2);
      if(route){out(`${nm(p)}指出一條撤離路線，大家趁著空隙一起退了出去，連站不起來的隊友也被帶到安全處。`,'good');await finishEvacuation(p,true)}
      else{evacuatePlayer(p,rt);out(`${nm(p)}${wasHeld?'猛地掙開糾纏、':''}甩開了追來的敵人，先退到安全區等待。還沒逃出去的人仍留在戰場。`,'good');
        if(!ctl().length)await finishEvacuation(p,false)}
      return true;
    }
    out(route?'敵人堵住了撤離的空隙，全隊只好留在原地。這場戰鬥已無法再使用你的撤離路線。':'想跑，但敵人擋住了去路。你仍留在戰場，之後的行動可以再試。','dmg')}
  else if(a.a==='free'){if(!p.held)return false;releaseHold(p);out(`${nm(p)}用力一扭，掙脫了。`,'good')}
  else if(a.a==='pat'){if(!(p.burn>0))return false;p.burn=0;snd('whoosh');out(`${nm(p)}在地上打滾，拍熄了身上的火。`,'good')}
  else if(a.a==='guard'||a.a==='block'){p.stance='block';out(`${nm(p)}舉起手上的東西擋在身前，準備硬接下一擊。`,'sys')}
  else if(a.a==='cover'){if(F.nocover){out('這裡沒有可以躲的地方。','sys');return false}p.stance='cover';out(`${nm(p)}縮到掩體後面，只露出半張臉。`,'sys')}
  else if(a.a==='spot'){const h=G.fight.foes.find(f=>f.hid&&f.hp>0&&!f.dead);if(!h)return false;const c=await check(p,'PER',12,'搜尋');
    if(c.ok&&FT(h).lurk){snd('step',.7);await revealLurk(h,()=>out(`${nm(p)}循著那陣窸窣聲看過去：一個四肢著地的東西貼在暗處，正盯著你們。<b>${h.n}</b>現在可以被攻擊了。`,'good'))}
    else if(c.ok){h.hid=0;snd('step',.7);out(`${nm(p)}盯著遠處那點反光，終於看清楚了：對面樓頂的水塔旁邊，有個披著披肩的人影趴在那裡。<b>${h.n}</b>現在可以被攻擊了。`,'good')}
    else out(FT(h).lurk?`${nm(p)}盯著暗處看了很久，只聽得到喘氣聲，看不出是從哪裡來的。`:`${nm(p)}掃過一扇扇窗戶和樓頂，還是找不到那點紅光是從哪裡來的。`,'sys')}
  else if(a.a==='dual'){if(!canDual(p))return false;p.dual=1;out(`${nm(p)}：<b>左右開弓</b>`,'act',true);try{await attack(p,'R',null,ti);rhySettle(p);/* v0.74.4 兩下各算一次節奏 */if(G.fight&&!G.over&&aliveF().length&&canDual(p)){const t2=F.foes[ti]&&!F.foes[ti].dead?ti:(aliveF()[0]||{}).id;await attack(p,'L',null,t2);rhySettle(p)}}finally{p.dual=0;rhySettle(p)}}
  else if(a.a==='calm'){const t=P(a.to);if(!t||!t.mad||t.dead||t.down||p.calmUsed)return false;p.calmUsed=1;const c=await check(p,'CHA',14,'安撫',tr(p,'anchor')?3:0);if(c.ok){t.mad=0;setFear(t,75);out(`${nm(p)}抓住${nm(t)}的肩膀，一直叫他的名字。笑聲慢慢停了下來。${nm(t)}恢復了意識，但還在「${fstgN(t)}」。`,'good')}else out(`${nm(t)}一把推開${nm(p)}，又開始笑了。`,'dmg')}
  else if(a.a==='subdue'){const t=P(a.to);if(!t||!t.mad||t.dead||t.down)return false;used=await subdue(p,t)}
  else if(a.a==='use'){used=await useItem(p,a.k,a.to,a.part)}
  else if(a.a==='revive'){used=await revive(p,a.to,a.k)}
  else if(a.a==='equip'){if(!doEquip(p,a))return false;await sndW('equip',.8,900,.5)}
  else if(a.a==='tool'){if(!toolSet(p,a))return false;await sndW('equip',.8,900,.5)}
  else return false;
  if(used){p.dazed=0;p.gritWound=0;p.senseHit=0;if(a.a==='dual')woundUse(p,['arm','torso']);else if(['reload','unjam','cock','tact','molotov','ext','free','subdue'].includes(a.a))woundUse(p,['arm','torso'],a.a==='tact'?2:1);else if(a.a==='flee')woundUse(p,['leg','torso'],2);await woundDeteriorate(p)}
  return used;
}
function startTurnCd(){const ms=Math.round((G.opts.sec||20)*1500);G.cd={end:Date.now()+ms,ms};clearTimeout(cdT);cdT=setTimeout(cdExpire,ms)}
function autoTurn(){const F=G.fight;if(!F||!F.group||F.resolving)return;for(const x of F.group)if(!F.pend[x]){F.pend[x]={a:'atk',h:'R'};out(`${nm(P(x))}愣住了，身體自己動了起來。`,'sys',true)}run(resolveGroup)}
// 戰鬥結束：脫手的武器撿回來，背包滿了就留在地上
function recoverDrops(fled,players=G.players.filter(teamHere)){for(const p of players)for(const g of [...p.gear])if(g.drop){
  if(fled&&g.drop==='far'){rmGear(p,g.u);g.drop=null;toGround({g},`${nm(p)}逃跑時來不及撿回，武器留在原地`);continue}
  const before=handSnapshot(p);g.drop=null;autoEquip(p,g);if(used(p)>cap(p)){rmGear(p,g.u);toGround({g},`${nm(p)}撿回武器，但背包放不下`)}else out(`${nm(p)}把${WEAP[g.id].n}撿了回來，放在${gearPlace(p,g)}。`,'sys',true);reportHands(p,before,g.u)}}
// v0.35.0：只處理已撤離者的裝備；不讓安全區的人繼續掩護、受擊或取得戰鬥經驗。
function evacuatePlayer(p,noSan){const F=G.fight;if(!F||evacWaiting(p)||p.dead||p.leftBehind)return;rhyClear(p);
  recoverDrops(true,[p]);F.escaped=F.escaped||[];F.escaped.push(p.pid);p.evacWounds=1;if(p.down)p.evacCarry=1;
  p.stance=null;p.covering=0;p.guardCut=0;p.guardSelf=0;p.aimed=0;p.shd=0;
  for(const q of G.players)if(q.covering===p.pid)q.covering=0;
  if(!p.down&&!noSan)loseSan(p,1,true);
}
async function finishEvacuation(actor,route){const F=G.fight;if(!F)return;
  stopCd();
  if(route){for(const p of G.players)if(!p.dead&&!p.leftBehind)evacuatePlayer(p)}
  else for(const p of G.players)if(!p.dead&&!evacWaiting(p)&&!p.leftBehind&&(p.down||p.mad)){
    p.leftBehind=G.lv;p.evacWounds=1;p.held=0;p.covering=0;p.stance=null;
    out(`${nm(p)}還留在原處。撤離的人引開了敵人；等隊伍離開這個區域，才有機會逃出來會合。`,'bad',true);
  }
  if(G.winR&&G.winR.r&&G.winR.r.questDone)finishCodexQuest(G,G.winR.r.questDone,'已中止');
  G.fight=null;restoreExploreBgm();G.winR=null;PEND=null;FTAB=null;snd('doorclose');const stgId=G.over?null:stgOpen('end','explore',{t:'撤離的人在安全處會合。'});
  // v0.55.0：最後一波（或還在路上的那一波）時逃走，警戒清成 0
  {const big=G.alarmFt===2||(F.reinf&&!F.reinf.in);G.alarmFt=0;if(big){alarmClear();out('你們甩掉了循聲而來的東西。這一帶暫時安靜下來。警戒 0／10','rule',true)}else addAlarm(1,actor)}out('撤離的人在安全處會合。傷勢與負面狀態仍在，需要自行修整。','sys',true);
  if(stgId){push();draw();await stgWait(stgId);stgClose(stgId)}
  const go=G.after;G.after=null;
  if(!go){G.phase='node';startCd();autoSave();push();draw();return}
  G.phase='busy';if(await groundWait(go))return;if(await alarmCheck(go))return;await enterNode(go);
}
function rejoinStranded(nextLv){for(const p of G.players){
  if(!p.leftBehind||p.leftBehind===nextLv||p.dead)continue;
  p.leftBehind=null;p.down=0;p.evacCarry=0;p.hp=1;p.evacWounds=1;
  out(`${nm(p)}趁敵人被引開，勉強逃了出來，在離開原區域後追上隊伍。身上的傷讓他幾乎站不住；負面狀態沒有解除，需要自行治療。`,'bad',true);
}}
async function endFight(){
  const F=G.fight;
  recoverDrops(false);
  for(const p of G.players){rhyClear(p);if(p.leftBehind)continue;p.aimed=0;p.held=0;if(!p.evacWounds){p.humus=0;p.burn=0}p.shd=0;if(p.jamGuard>0)p.jamGuard--}
  if(F&&F.foes.some(f=>f.hid&&f.hp>0&&!f.dead&&!FT(f).lurk))out('遠處那點紅光熄掉了。狙擊手換了位置，沒有再開槍。','sys');
  if(F&&F.foes.some(f=>f.hid&&f.hp>0&&!f.dead&&FT(f).lurk))out('暗處那陣窸窣聲遠去了。不管那是什麼，牠沒有追上來。','sys');
  G.fight=null;restoreExploreBgm();stopCd();const stgId=G.over?null:stgOpen('end','explore',{t:'四周安靜下來，只剩粗重的喘氣聲。'});out('四周安靜下來，只剩粗重的喘氣聲。','sys');if(F&&F.escaped&&F.escaped.length)out('先撤離的人確認四周安全，與打完戰鬥的隊友會合。傷勢沒有因此恢復。','sys',true);
  // 被警戒引來的那一場打完：這附近暫時沒有東西了，警戒歸零（不再連續引怪）
  // v0.24.0：被警戒引來的那一場打完。小波：警戒不降，這次升到 6 不再引第二波；強敵：警戒回到 3，這一帶標成已驚動
  // v0.55.0：最後一波打完，警戒清成 0
  if(G.alarmFt){const k=G.alarmFt;G.alarmFt=0;if(k===2){alarmClear();out('循聲而來的東西都解決了。這一帶暫時安靜下來。警戒 0／10','rule',true)}else out('找上門的東西解決了。可是聲音還在，附近的東西還在聽。','rule',true)}
  const raidLate=!!(F&&F.reinf&&!F.reinf.in);
  G.phase='busy';push();draw();
  if(stgId){await stgWait(stgId);stgClose(stgId)}/* v0.65.0 演完才給戰利品、開放後續選項 */
  if(F&&F.loot&&F.loot.length&&!G.over)foeLoot(F.loot);
  if(G.winR){const w=G.winR;G.winR=null;if(!G.over&&able().length){if(w.t)out(w.t,'good');await outcome(w,able()[0]);push();draw()}}
  const go=G.after;G.after=null;
  // 預告過的最後一波還沒趕到戰鬥就打完了：牠們照樣找上門
  if(raidLate&&!G.over&&await alarmCheck(go,!go))return;
  if(!go){G.phase='node';startCd();autoSave();return}
  if(await groundWait(go))return;
  if(await alarmCheck(go))return;
  await enterNode(go);
}
