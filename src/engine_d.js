/* ================= 戰鬥 ================= */
/* 敵人名稱：只用類型名稱（詞綴只放在卡片標籤），同類型有多隻時加羅馬數字（感染者 I、感染者 II） */
const ROMAN=['I','II','III','IV','V','VI','VII','VIII','IX','X'];
function nameFoes(fs){const c={},k={};for(const f of fs)c[f.type]=(c[f.type]||0)+1;for(const f of fs){const b=FOE_SHORT[f.type]||'感染者';if(c[f.type]>1){k[f.type]=(k[f.type]||0)+1;f.n=b+' '+(ROMAN[k[f.type]-1]||k[f.type])}else f.n=b;if(lurkHid(f))f.n='不明的動靜'}}
// v0.25.0 獵食者：還沒被找到之前不顯示名字、立繪、血量與弱點（不洩漏身分）
const lurkHid=f=>!!(f&&f.hid&&FOES[f.type]&&FOES[f.type].lurk)
// 舊存檔：類型換成新名字，舊的變異詞條拿掉
const OLDTYPE={thin:'infected',dog:'infected',bloated:'incubator',riot:'devourer',looter:'cutter'};
function migrateG(g){if(!g)return g;if(g.stg)delete g.stg;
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
  return g}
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
  const ps=able().map(p=>({p,r:rnd(1,20),m:statMod(p,'AGI')+0}));
  const fs=liveF().map(f=>({f,r:rnd(1,20),m:FT(f).init+(isNight()&&FT(f).fac==='inf'?2:0)+(affIs(f,'lame')?-4:0)+(affIs(f,'veteran')?2:0)-(affIs(f,'heavy')?2:0)}));
  if(!fs.length)return;
  await dice({label:'擲先攻',sub:'敏捷 d20',quick:true,
    dice:[...ps.map(x=>({sides:20,val:x.r,cap:esc(x.p.name).slice(0,4),cls:'ok'})),...fs.map(x=>({sides:20,val:x.r,foe:1,cap:x.f.n}))],
    result:[...ps.map(x=>[esc(x.p.name),x]),...fs.map(x=>[x.f.n,x])].map(([n,x])=>`<small class="ln">${n}　${x.r} ${sgS(x.m)} = ${x.r+x.m}</small>`).join('')});
  // v0.30.0（主人 2026-11-17）：同分時玩家先於敵人；玩家之間同分先比敏捷，再隨機（不再永遠房主先）
  const order=[...ps.map(x=>({k:'p',id:x.p.pid,init:x.r+x.m,ag:x.m,tb:RNG()})),...fs.map(x=>({k:'f',id:x.f.id,init:x.r+x.m,ag:0,tb:RNG()}))].sort((a,b)=>b.init-a.init||(a.k==='p'?0:1)-(b.k==='p'?0:1)||(a.k==='p'?b.ag-a.ag:0)||a.tb-b.tb).map(({ag,tb,...o})=>o);
  // v0.21.3：玩家與敵人按先攻總值交錯，平手時玩家優先；連續玩家仍可同時選行動
  // v0.25.0 獵食者第一輪保護：先攻排在所有玩家前面時，第一輪移到第一組玩家之後（讓玩家至少有一次機會搜尋）
  if(G.fight.round<=1){const fp=order.findIndex(o=>o.k==='p');if(fp>=0){let e=fp;while(e<order.length&&order[e].k==='p')e++;
    const mv=order.slice(0,fp).filter(o=>o.k==='f'&&FT(G.fight.foes[o.id]).lurk);for(const o of mv){order.splice(order.indexOf(o),1);e--}order.splice(e,0,...mv)}}
  G.fight.order=order;G.fight.turn=0;
  out(`擲骰｜先攻　${order.map(o=>`${o.k==='p'?esc(P(o.id).name):G.fight.foes[o.id].n} <b>${o.init}</b>`).join('　')}`,'roll',true);
}
async function startFight(spec){
  // 一場戰鬥算「很快」：20 分鐘
  if(await passTime(20))return;
  const act=able();const P0=act.length;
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
  const mixed=new Set(types.map(t=>FOES[t].fac)).size>1;
  // 詞綴：每隻最多一個，照陣營抽；第一章少見、越後面越常見
  const mch=0; // v0.20.0 設計包：本輪詞綴生成率 0
  for(const f of foes){if(spec.noMut||FT(f).fac==='acru'||RNG()>=mch)continue;giveAff(f,pick(Object.keys(AFF).filter(k=>AFF[k].fac===FT(f).fac)))}
  nameFoes(foes);
  if(spec.mode==='ambush'&&foes[0]){if(spec.amb==='all'){for(const f of foes)if(FT(f).fac===FT(foes[0]).fac)f.amb=1}else foes[0].amb=1}/* v0.66.0 突襲者 */
  if(spec.prone0&&foes[0]){foes[0].prone=1;foes[0].stun=1}/* v0.59.0 */
  for(const p of G.players){if(!teamHere(p))continue;p.combo=0;p.counter=0;p.brace=0;p.actUsed=0;p.defPen=0;p.aimed=0;p.stance=null;p.held=0;if(!p.evacWounds){p.dazed=0;p.humus=0}p.calmUsed=0;p.skUsed={};p.tlUsed={};p.covering=0;p.grit=0}
  for(const p of G.players)if(teamHere(p))darStart(p);
  G.fight={foes,musicStarted:!!G.pendingBurn,musicIntense:G.alarmFt===2,P:Math.max(1,P0),sl:{},hb:{},bg:{},noise:null,order:[],turn:0,round:1,arrows:{},opening:spec.mode||'normal',first:spec.mode==='first',cur:null,escaped:[],noflee:G.lv==='D',nocover:['D','R'].includes(G.lv),tUsed:{}};
  if(!MP()&&typeof Image==='function')await zcAssetPrepareFight(foes);
  G.phase='fight';const stgId=stgOpen('enc',G.fight.musicIntense?'intense':'battle',{mode:spec.mode||'normal',foes:foes.filter(f=>!lurkHid(f)).map(f=>({n:f.n,img:f.img||''}))},!G.pendingBurn);
  beginEncounterBgm();await flush();snd(encounterStep(foes));push();draw();
  if((LV[G.lv].fx||{}).fightAlarm)addAlarm(1,null);
  if(n>spec.n)out(`不只一個。陰影裡還有${n-spec.n===1?'另一個':'更多'}。`,'bad',true);
  await encounter(foes,spec.mode);stgClose(stgId);
  for(const f of foes)if(f.aff)out(`<b>${f.n}</b>：${AFF[f.aff].d}`,'bad',true);
  if(mixed)out('他們不是一夥的。兩邊也互相看到了對方：他們會打你們，也會打彼此。想打誰，由你們自己挑。','rule',true);
  if(foes.some(f=>FT(f).fac==='acru')){radioLine('radio02');out('其中一人的對講機傳出：「Hostiles inbound.（敵方正在接近。）」紅色的鏡片同時轉向你們，槍口跟著對了過來。','bad');if(foes.some(f=>f.hid))out('遠處的高樓上，好像有什麼東西反了一下光。','sys');out(`他們是受過訓練的部隊：每一回合最多 ${acruCap()} 次射擊，同一個人一回合最多被打兩次；其他人會包抄、換位置。看到預告就要準備。`,'rule',true)}
  {const cand=Object.keys(TACT).filter(siteOk);G.fight.site=cand.length&&RNG()<.5?pick(cand):null;if(G.fight.site)out(`${TACT_ENV[G.fight.site]}（對策：${TACT[G.fight.site].n}）`,'rule',true)}
  if(wet)out('地上全是積水，牠們身上都濕透了：電擊傷害加倍，火焰減半。','sys',true);
  if(isNight()&&foes.some(f=>FT(f).fac==='inf'))out('入夜之後，牠們比白天更躁動：感染者陣營先攻 +2。','sys',true);
  // 恐懼檢定
  await fright(foes.filter(f=>!lurkHid(f)),act);
  if(await deathCheck())return;
  if(G.pendingBurn){beginBattleBgmOnce();G.pendingBurn=0;const d=await dmgRoll([[2,6]],0,'燃燒瓶');for(const f of foes){applyDmg(f,d,['fire'],null);f.burn=3}push();draw();for(const f of foes)if(f.hp<=0)await kill(f,null)}
  await openStart();
}
// v0.66.0（主人 2026-11-25 04:23 改定）：搶到先機的那一方，在第 1 回合前先動一次，之後照擲好的先攻開始。
// 我方先制＝敏捷最高的一個人做一次完整行動；敵方突襲＝突襲者照牠平常的方式出手一次（照常擲命中，不必中、沒有 +4）。換房主時還沒擲先攻也走這裡。
async function openStart(){const F=G.fight;if(!F)return;const mode=F.opening;
  await rollInit(mode);if(!G.fight||!G.fight.order.length){await endFight();return}
  if(mode==='first'&&sneakOpen())return;
  if(mode==='ambush'&&await ambushAct())return;
  await advance()}
// 敵方突襲：突襲者先動一次（F.ambDone 先記好，換房主不會再動一次）
async function ambushAct(){const F=G.fight;if(!F||F.ambDone)return false;F.ambDone=1;
  for(const f of liveF().filter(x=>x.amb)){if(!G.fight||G.over)return true;out(`${f.n}搶在你們反應過來之前先動了。`,'bad',true);await foeAct(f);f.weak=0;f.defDown=0;f.dazzle=0;if(G.over||await deathCheck())return true}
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
  out(`你們先發現了對方。趁還沒被察覺，${MP()?nm(p)+'（全隊動作最快）':'你'}可以搶先行動一次，之後照擲好的先攻開始。`,'rule',true);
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
  const ts=act.map(p=>{const R=r2(),m=statMod(p,'CHA')+(tr(p,'calm')?3:0)+checkBonus(p,'CHA');const j=judge(R,R.s+m,tdc+(fstg(p)>=2?2:0));return {p,R,m,j,ok:j==='ok'||j==='crit'}});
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
      if(grp.length){F.group=grp;F.gStart=F.turn;F.gEnd=i;F.pend={};F.cur=null;F.resolving=0;for(const pid of grp){const q=P(pid);q.defPen=0;q.stance=null;q.covering=0;q.grit=0;q.unbal=0}G.phase='fight';stopCd();if(MP()&&G.opts.cd==='force')startTurnCd();push();draw();return}
      F.turn=i-1;
    }else{const f=F.foes[o.id];if(f.hp>0&&!f.dead){await foeAct(f);f.weak=0;f.defDown=0;f.dazzle=0}if(G.over)return}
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
function giveBleed(x,v){x.bleed=Math.max(x.bleed||0,v);x.bleedN=3}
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
  const S=mv.save,bonus=S.st==='STR'&&stanceOf(t,f,mv).half&&t.stance==='block'?2:0;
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
function hurt(t,d,txt){t.shdHit=null;
  if(shdOn(t)){const ab=Math.min(t.shd,d);t.shd-=ab;d-=ab;t.shdHit={full:d<=0};
    out(`${MP()?nm(t)+'：':''}${txt}「箱中靈」替${esc(t.name)}承受了傷害！（擋下 ${ab}）`,'sys');
    out(t.shd>0?`${esc(t.name)}：「……謝謝你……」`:`「箱中靈」的護盾被打破了。${esc(t.name)}：「……辛苦你了……」`,t.shd>0?'sys':'dmg',true);
    if(d<=0)return;txt='';}
  t.hp-=d;t.taken=(t.taken||0)+d;out(`${MP()?nm(t)+'：':''}${txt}生命 −${d}，剩 ${Math.max(0,t.hp)}。`,'dmg')}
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
  const ms=mv.flame?0:snd(mv.hs||'claw',.9,1500);hurt(t,d,`${part?HZPART[mv.n]||'':''}${mv.t||pick(BITE)}${SB.half?SB.txt:''}${bk?`（格擋卸掉 ${bk}）`:''}${ar?`（護甲擋掉 ${ar}）`:''}`);wx.damage=Math.max(0,before-t.hp);wx.shield=!!t.shdHit;if(SB.half&&t.stance==='block'&&!wx.shield&&wx.damage>0)wx.block=true;await hitFx(f,mv,t,d,false,wx,part);await woundImpact(f,mv,t,wx);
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
  try{c=await check(t,st,H.dc,`${gd?(H.g==='block'?'格擋':'掩蔽'):st==='STR'?'抵住':'躲開'}${mv.n}`,gd?2:0,{bg:'豁免'})}finally{LASTJ=prior}
  return c.ok?H.k:'hit'}
async function hzHit(f,mv,t,H){const r=await hzRoll(f,mv,t,H);if(!G.fight||t.dead||t.down)return false;
  if(r==='dodge'){const gd=hzGuard(t,f,mv,H);snd('whoosh');out(`${MP()?nm(t):'你'}${mv.flame?HZOK.fire:mv.snipe?(gd?HZOK.snipeCover:HZOK.snipe):gd&&H.g==='cover'?HZOK.cover:HZOK[gd?H.bs:H.st]}`,'good');return false}
  if(mv.cover)return true; // 狙擊：沒躲開照原本擲命中（穿甲、掩蔽防禦照舊），不是必中
  return await bigHit(f,mv,t,r==='part'?1:0)}
// 一次攻擊打一個目標：hits 發，每發各自判定（d20）
async function foeHit(f,mv,t,hits){const F=G.fight,T=FT(f);if(!F||!t||t.dead||t.down||t.hp<=0||hits<=0)return;beginBattleBgmOnce();let firstHit=1;const wx={damage:0,crit:false,shield:false,control:false};
  if(mv.qte||mv.cover){const H=hzOf(f,mv);if(!(await (H?hzHit(f,mv,t,H):qteHit(f,mv,t))))return}
  for(let k=0;k<hits;k++){if(t.dead||t.down||t.hp<=0)break;
  const far=f.type==='incubator'&&f.away?3:0;
  const R=r2(),m=(mv.h??T.hit)+foeHitMod(f)-far-(f.weak||0)-(f.contact&&(mv.gun||mv.shot)&&f.type!=='quickdraw'?2:0)+(f.type==='harvester'&&t.bleed>0?1:0)+DF().hit,tot=R.s+m,SB=stanceOf(t,f,mv),def=baseDef(t)+SB.def-(t.unbal?2:0)-(t.held?2:0);const j=judge(R,tot,def);const hit=j==='ok'||j==='crit';f.weak=0;
  if(mv.gun&&mv.snd&&(k===0||mv.each))snd(mv.snd,1,1400);
  await dice({label:`${f.n}・${mv.n}${hits>1?`（${k+1}／${hits}）`:''}　→　${esc(t.name)}`,sub:`命中 d20 ${sgn(m)}${DF().num?`　防禦 ${def}`:''}`,dice:pairDice(R,'',1),quick:true,
    result:`${eqS(R.a,m,tot)}<span class="${hit?'f':'s'}">${j==='crit'?'爆擊':hit?'命中':'落空'}</span>`,cls:hit?'ng':'ok'});
  out(`擲骰｜${f.n}・${mv.n} d20(<b>${R.a}</b>)${m>=0?'+':'−'}${Math.abs(m)}＝<b>${tot}</b>　<span class="${hit?'f':'s'}">${j==='crit'?'爆擊':hit?'命中':'落空'}</span>`,'roll',true);
  if(mv.shot){snd('shotgun',1,1600);addAlarm(2,null)}
  if(hit){const raw=await foeDmg(f,mv,`${f.n}・${mv.n}　→　${esc(t.name)}`,j==='crit'?critX(f,mv):1);let d=raw*DF().dmg*(j==='crit'?critX(f,mv):1);if(SB.half)d=d/2;const ar=mv.ap?0:armorOf(t);const bk=!mv.rng&&!mv.flame?strBlock(t):0;d=Math.max(1,Math.floor(d+1e-9)-SB.cut-ar-bk);if(t.grit)d=Math.max(1,d-3);
    if(ar)wearHit(t,T.human);
    const ms=(mv.gun||mv.shot)?(firstHit?snd('bhit',.8,600):0):snd(mv.hs||'claw',.9,1500);firstHit=0;
    const before=t.hp;hurt(t,d,`${mv.t||pick(BITE)}${SB.half?SB.txt:''}${bk?`（格擋卸掉 ${bk}）`:''}${ar?`（護甲擋掉 ${ar}）`:''}${mv.ap&&armorOf(t)?'（穿透了護甲）':''}`);
    const dh=Math.max(0,before-t.hp),sh=!!t.shdHit;wx.damage+=dh;wx.crit=wx.crit||j==='crit';wx.shield=wx.shield||sh;if(SB.half&&t.stance==='block'&&!sh&&dh>0)wx.block=true;await hitFx(f,mv,t,d,j==='crit',wx);
    push();draw();await flush();if(ms)await wait(ms*.8*Math.max(.4,UI.spd));
  }else{snd('whoosh');out(SB.def?`${MP()?nm(t):'你'}${SB.miss}`:mv.shot?'彈丸打在牆上，碎屑噴了一臉。':mv.gun?'子彈打在旁邊的牆上，碎屑濺了一臉。':pick([`${MP()?nm(t):'你'}側身閃開，${pn(f)}撲了個空，撞在牆上。`,`${pn(f)}抓住了袖口，${MP()?nm(t):'你'}用力一甩，掙脫了。`,`${MP()?nm(t):'你'}往後一縮，在面前落了空。`]),'sys')}
  }await woundImpact(f,mv,t,wx);push();draw()}
// 出手：單體／多目標／全體
async function strike(f,mv,ts){const F=G.fight,T=FT(f);if(!G.fight)return;
  ts=ts.filter(q=>q&&!q.dead&&!q.down&&!q.away&&teamHere(q)&&q.hp>0);if(!ts.length)return;
  if(ts.length===1&&!mv.all){const cv=able().find(q=>q!==ts[0]&&!q.mad&&q.covering===ts[0].pid);if(cv&&!mv.snipe){out(`${nm(cv)}擋到${nm(ts[0])}前面，替${MP()?'他':'隊友'}接下這一擊。`,'sys',true);ts=[cv]}}
  F.cur='f'+f.id;push();draw();
  if(mv.gun||mv.flame)addAlarm(mv.flame?1:2,null);
  if(mv.all||ts.length>1){out(`${f.n}：<b>${mv.n}</b>`,'act',true);if(mv.flame)snd('mimpact',.9,1500)}
  if((!mv.gun||!T.mag||f.mag>0))beginBattleBgmOnce();
  if(mv.pre)await sndW(mv.pre,.9,1800,.65);
  for(const t of ts){if(!G.fight||G.over)break;
    if(t.counter&&!mv.tele&&!mv.all){t.counter=0;if(RNG()<.7){snd('whoosh');out(`${f.n}撲向${nm(t)}——身體比腦袋先動，側身讓開，順勢反擊。`,'good');await attack(t,'R',null,f.id,true);continue}out(`${nm(t)}想要反制，但慢了半拍。`,'sys',true)}
    let h=mv.hits||1;if(mv.gun&&T.mag){h=Math.min(h,f.mag);f.mag-=h;if(h<=0){out(`${f.n}的彈匣打空了。`,'sys',true);break}}
    await foeHit(f,mv,t,h)}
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
  if(f.charge){const c=f.charge;f.charge=null;beginBattleBgmOnce();snd('mthrow');await wait(450);snd('mimpact',1,1500);
    if(c.rv){const xs=aliveF().filter(x=>x!==f&&FT(x).fac!==FT(f).fac).sort(()=>RNG()-.5).slice(0,mv.tmax);for(const x of xs)await foeVsFoe(f,mv,x);await deathCheck();return}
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
  await dice({label:`${f.n}・${mv.n}　→　${x.n}`,sub:`命中 d20 ${sgn(m)}${DF().num?`　防禦 ${def}`:''}`,dice:pairDice(R,'',1),quick:true,result:`${eqS(R.a,m,tot)}<span class="${hit?'s':'f'}">${j==='crit'?'爆擊':hit?'命中':'落空'}</span>`,cls:hit?'ok':'ng'});
  out(`擲骰｜${f.n}・${mv.n}　→　${x.n}　d20(<b>${R.a}</b>)${m>=0?'+':'−'}${Math.abs(m)}＝<b>${tot}</b>　${j==='crit'?'爆擊':hit?'命中':'落空'}`,'roll',true);
  if(hit){const raw=await foeDmg(f,mv,`${f.n}・${mv.n}　→　${x.n}`,j==='crit'?critX(f,mv):1);let d=Math.max(1,Math.floor(raw*(j==='crit'?critX(f,mv):1)));snd(mv.gun||mv.shot?'bhit':(mv.hs||'claw'),.9,1500);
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
  f.dead=1;f.hp=0;f.charge=null;G.kills++;
  if(p)p.kills++;
  if(!nox)teamXP(FT(f).xp||1);
  /* v0.24.3 先把畫面畫出來（血條降到底、卡片變灰），死亡音效照播但不等它播完 */
  await flush();push();draw();snd('death',.9,2600);
  await wait(Math.round(650*Math.max(.4,UI.spd)));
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
function bashW(w){return {n:w.n+'（敲擊）',hands:w.hands,dt:['blunt'],st:['STR'],hit:-1,dd:[1,2],ds:'STR',kind:'melee',bash:1,sk:[]}}
// 防守動作：格擋（近戰傷害減半、防禦 +2；長柄再減 1）、掩蔽（遠程防禦 +5、傷害減半，對近戰無效）。盲目的敵人無視防守動作
function stanceOf(t,f,mv){const o={def:0,half:0,cut:0,txt:'',miss:''};const s=t.stance;if(!s||(f&&affIs(f,'blind')))return o;const rng=!!(mv&&mv.rng);
  if(s==='block'&&!rng&&!(mv&&mv.flame)){o.def=2;o.half=1;o.cut=handW(t,'R').w.pole||handW(t,'L').w.pole?1:0;o.txt='格擋住了一大半。';o.miss='架開了這一下。'}
  else if(s==='cover'&&rng){o.def=5;o.half=1;o.txt='掩體擋掉了一大半。';o.miss='縮在掩體後面，打在掩體上。'}
  return o}
// 雙持：左右手各拿一把單手武器
function canDual(p){const R=handW(p,'R'),L=handW(p,'L');return !!(R.g&&L.g&&R.g.u!==L.g.u&&R.w.hands===1&&L.w.hands===1)}
// 這隻手現在實際能用的攻擊方式
function handAtk(p,h){const {g,w}=handW(p,h);
  if(w.kind==='gun'&&g&&!g.mag)return {g,w:bashW(w),base:w,bash:1};
  if(w.kind==='ranged'&&!hasI(p,w.ammo))return {g,w:bashW(w),base:w,bash:1};
  return {g,w,base:w}}
const isBow=w=>w.kind==='ranged'&&(w.ammo==='arrow'||w.ammo==='bolt');
// 角色技能能不能配這把武器
function cskOk(C,A){const w=A.w;if(!C.need)return true;if(C.need==='melee')return w.kind==='melee';if(C.need==='gun')return A.base.kind==='gun'&&!A.bash;if(C.need==='bow')return isBow(w)&&!A.bash;if(C.need==='blade')return !!w.blade;return false}
/* v0.30.1 等級命中：每 2 級 +1（Lv2 +1、Lv4 +2…Lv10 +5），傷害不隨等級 */
const lvHit=p=>Math.floor((p.lv||1)/2);
function hitBonus(p,h,w,sk){
  const S=sk?SKILL[sk]:{};let b=(w.hit||0)+(S.hit||0)+lvHit(p);
  if(p.dual)b-=1;else if(h==='L'&&w.hands===1&&!tr(p,'blade'))b-=2;
  if(G.fight&&G.fight.first)b+=2;
  if(p.combo)b+=2;
  if(p.dazed)b-=3;
  if(p.held)b-=2;
  if(w.heavy&&p.st.STR<=w.heavy)b-=2;
  if(isBow(w)&&tr(p,'archer'))b+=2;
  if(w.kind!=='melee'&&fstg(p)>=1)b-=1;
  b+=woundAttackPenalty(p,w);
  if(w.kind==='gun'){if(p.kind==='liao')b+=2;if(tr(p,'gunner'))b+=1;if(p.brace)b+=2;if(p.aimed)b+=p.aimed}
  return b}
// 傷害＝武器傷害骰＋（該能力÷2）＋技能加成；v0.30.1 起等級不加傷害；dmgOf 回傳固定加值
const ddTxt=(p,w,sk)=>{const [n,s]=(sk&&SKILL[sk]&&SKILL[sk].dd)||w.dd||[1,2],b=dmgOf(p,w,sk);return `${n}d${s}${b?(b>0?'+':'−')+Math.abs(b):''}`};
function rollDmg(p,w,sk){const [n,s]=(sk&&SKILL[sk]&&SKILL[sk].dd)||w.dd||[1,2];const rs=[];for(let i=0;i<n;i++)rs.push(rnd(1,s));const r=rs.reduce((a,b)=>a+b,0);return {r,rs,d:Math.max(1,r+dmgOf(p,w,sk))}}
/* v0.31.2 玩家的傷害也跳骰子（主人 2026-11-18 02:29）：骰出 ＋ 加值（能力÷2 等）＝ 總和，爆擊 ×2；抗性、弱點、護甲另外算，實際扣多少看敵人卡浮字 */
function dmgOf(p,w,sk){const S=sk?SKILL[sk]:{};let d=(w===WEAP.fist&&tr(p,'boxer')?2:0)+(w.ds?Math.floor(Math.max(0,statMod(p,w.ds))/2):0)+(S.dmg||0)-(p.dual?1:0);if(w.blade&&tr(p,'blade'))d+=1;if(isBow(w)&&tr(p,'archer'))d+=1;if(w.kind==='gun'&&p.kind==='liao')d+=1;return d}/* v0.30.0 固定加值不再保底 1（可以是 0 或負數），最後的傷害在 rollDmg 保底 1 */
/* v0.24.3 打倒的那一下用不同的文字（原本會先寫「頭又慢慢轉了回來」再寫倒下）；KBTXT 是打倒人類敵人（劫匪、滅菌部隊）的那一下，用「他」（v0.25.1 起劫匪也是直接死亡，不會逃走） */
const KILLTXT={blunt:['這一下砸碎了牠的頭骨，悶響在四周迴盪。','正中太陽穴，牠的頭猛地歪向一邊，眼睛失去了焦點。','一記重擊轟在牠的下顎上，牠整個人往後仰。'],slash:['刀刃深深劃開牠的脖子，血一下子噴了出來。','砍進肩頸之間，卡在骨頭上。牠的手垂了下來。'],pierce:['刺進胸口，正中要害。','尖端從肋骨的縫隙直直鑽進去，牠全身一僵。'],ballistic:['子彈打進牠的胸口正中央，牠整個人往後一頓。','子彈打穿牠的頸部，血霧噴在後面的牆上。'],fire:['火舌捲上牠的全身，牠發出一聲嘶啞的叫聲。']};
const KBTXT={blunt:['這一下正中他的太陽穴，他的頭猛地一偏，整個人軟了下去。','一記重擊砸在他的後腦，他往前撲倒在地上。'],slash:['刀刃劃開他的脖子，血一下子噴了出來。','砍進他的肩頸之間，他的手垂了下來。'],pierce:['刺進他的胸口，正中要害。','尖端從肋骨的縫隙鑽進去，他全身一僵。'],ballistic:['子彈打進他的胸口正中央，他整個人往後一頓。','子彈打穿他的頸部，他捂著脖子倒了下去。'],fire:['火舌捲上他的全身，他慘叫著倒在地上，很快就沒了聲音。']};
const HITTXT={blunt:['一下砸在牠的顴骨上，骨頭碎裂的聲音清清楚楚。','打中牠的太陽穴，牠的頭歪向一邊，又慢慢轉了回來。','一記重擊轟在牠的下顎上。'],slash:['刀刃劃開牠的脖子側面，血噴得滿手都是。','砍進牠的肩膀，卡在骨頭上，用力才拔出來。'],pierce:['刺進牠的腹部，再用力拔出來。','尖端從肋骨的縫隙鑽了進去。'],ballistic:['子彈打進牠的胸口。牠晃了一下，又繼續往前。','子彈打穿牠的肩膀，血噴在後面的牆上。'],fire:['火舌捲上牠的身體，焦臭味瞬間填滿走廊。']};
// 回傳 true 代表用掉了回合
async function attack(p,h,sk,ti,counter,csk){
  const F=G.fight;const A=handAtk(p,h);let {g,w}=A;const base=A.base;
  if(A.bash)sk=null;
  const C=csk&&CSKILL[csk]&&CSKILL[csk].atk?CSKILL[csk]:null;if(csk&&(!C||!skLeft(p,csk)||!cskOk(C,A)))return false;if(C)sk=null;
  if(base.kind==='gun'&&g.jam&&!A.bash){out('槍還卡著，得先排除卡彈。','sys');return false}
  if(base.kind==='ranged'&&base.cock&&!g.cocked&&!A.bash){out('還沒上弦。','sys');return false}
  const S=sk?SKILL[sk]:null;if(sk&&!w.sk.includes(sk))return false;
  // v0.30.0：多段攻擊選之前先確認彈藥夠全部段數（不會打到一半才說沒子彈）
  {const n0=C&&C.shots||S&&S.shots||1;if(n0>1&&!A.bash){if(base.kind==='gun'&&(g.mag||0)<n0){out(`彈匣裡的子彈不夠開 ${n0} 槍。`,'sys');return false}
    if(base.kind==='ranged'&&(p.items[w.ammo]||0)<n0){out(`身上的${ITEMS[w.ammo]?ITEMS[w.ammo].n:'彈藥'}不夠射 ${n0} 次。`,'sys');return false}}}
  if(S&&S.per==='fight'){p.skUsed=p.skUsed||{};if((p.skUsed[sk]||0)>=(S.uses||1)){out(`${S.n}這場戰鬥已經用完了。`,'sys');return false}p.skUsed[sk]=(p.skUsed[sk]||0)+1}
  const wdt=S&&S.dt||w.dt;
  if(C)skUse(p,csk);
  if(S&&S.prep){woundUse(p,['head']);p.aimed=5;out(`${nm(p)}把呼吸放慢，準星壓在牠的額頭上。下一槍命中 +5。`,'sys');return true}
  if(!p.dual)woundUse(p,['arm','torso'],w.heavy?2:1);
  const shots=C&&C.shots||S&&S.shots||1;const hb=hitBonus(p,h,w,sk)+(C&&C.hit||0);const melee=w.kind==='melee';
  const brace=w.kind==='gun'&&p.brace;if(brace)p.brace=0;
  const aimed=p.aimed;if(w.kind==='gun')p.aimed=0;
  F.first=false;p.combo=0;
  if(S)out(`${nm(p)}：<b>${S.n}</b>`,'act',true);
  if(S&&S.dar)out(`${esc(p.name)}：「……『箱中靈』……拜託你了……」`,'sys',true);
  if(!S&&!C&&!counter&&g&&g.id==='darcase'&&(!p.darSaid||RNG()<.25)){p.darSaid=1;out(`${esc(p.name)}：「……安息吧……無辜的靈魂……」`,'sys',true)}
  if(C)out(`${nm(p)}：<b>${C.n}</b>`,'act',true);
  if(w.kind==='gun'){addAlarm((w.noise||2)+(G.lv==='B'?2:0)+(S&&S.noise||0),p);F.noise=p.pid;for(const x of aliveF())if(FT(x).hear)x.heard=p.pid}
  const st=bestSt(p,w.st);const sm=statMod(p,st);
  const spread=(S&&S.all)||w.kind==='spray';
  let t=F.foes[ti];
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
    // v0.30.0（主人 2026-11-17）：橫掃、噴火器對每個目標各擲一次命中，各自算爆擊、大失敗（脫手最多一次）
    const lines=targets.map(x=>{const R=preR?preR[s]:r2(),tot=R.s+sm+hb,j=judge(R,tot,fDef(x,rgA));return {x,R,tot,crit:j==='crit',fum:j==='fumble',hit:j==='crit'||(j!=='fumble'&&(!!x.prone||tot>=fDef(x,rgA)))}});
    const anyH=lines.some(l=>l.hit),fum=lines.some(l=>l.fum),anyC=lines.some(l=>l.crit),L0=lines[0],nH=lines.filter(l=>l.hit).length;
    const jw=l=>l.crit?'爆擊':l.fum?'大失敗':l.hit?'命中':'落空',multi=lines.length>1;
    for(const l of lines)if(!l.hit)l.x.mc=(l.x.mc||0)+1; // v0.30.0 敵人卡浮字：未命中
    if(!preR){await dice({label:`${counter?'反擊・':''}${w.n}${shots>1?`（${s+1}／${shots}）`:''}　→　${spread?'所有敵人':t.n}`,sub:`${STN[st]}　d20 ${sgn(sm+hb)}`,
      dice:multi?lines.map(l=>({sides:20,val:l.R.a,cap:l.x.n})):pairDice(L0.R,MP()?esc(p.name):''),
      result:multi?`<span class="${anyH?'s':'f'}">${nH?`命中 ${nH}／${lines.length}${anyC?'・爆擊':''}`:fum?'大失敗':'落空'}</span>${lines.map(l=>`<small class="ln">${l.x.n}　${l.R.a} ${sgS(sm+hb)} = ${l.tot}　${jw(l)}</small>`).join('')}`:`${eqS(L0.R.a,sm+hb,L0.tot)}<span class="${anyH?'s':'f'}">${jw(L0)}</span>`,cls:anyC?'crit':(!anyH&&fum)?'fumble':anyH?'ok':'ng'});
    out(`擲骰｜${MP()?esc(p.name)+' ':''}${w.n} ${lines.map(l=>`${multi?l.x.n+' ':''}d20(<b>${l.R.a}</b>)${sm+hb>=0?'+':'−'}${Math.abs(sm+hb)}＝<b>${l.tot}</b>　<span class="${l.hit?'s':'f'}">${jw(l)}</span>`).join('；')}`,'roll',true)}
    const useGunVfx=w.kind==='gun'&&g&&GUN_VFX_CFG[g.id]&&!A.bash;
    if(w.kind==='gun'){g.mag--;if(gasZone()){await explode();if(G.over||!G.fight)return true}
      if(!useGunVfx){const ms=snd(w.snd,1,1600);await wait(Math.min(ms||300,420));if(w.cs)ZC_ASSET_LOADER.later(()=>snd('casing',.5),300);if(w.cy)ZC_ASSET_LOADER.later(()=>snd(w.cy,.55),w.cyt||650)}
      else if(!anyH){await gunAttack(t,w,{id:g.id,miss:1,shot:s,shots});if(G.over||!G.fight)return true}}
    else if(w.kind==='ranged'){takeI(p,w.ammo);if(isBow(w)){if(!anyH)await arrowAttack(t,w.ammo==='bolt'?'crossbow':'bow',false)}else snd('whoosh');if(w.cock)g.cocked=0}
    else if(w.kind==='spray'){g.dur--;snd('mimpact',.6,900)}
    if(fum&&!anyH){
      if(w.kind==='gun'){if(!w.nojam&&!(p.jamGuard>0)&&!(tr(p,'gunner')&&RNG()<.5)){g.jam=1;out('槍響之後，滑套卡在半途。卡彈了。','dmg')}else out('擊錘落下，只聽到一聲空響。是啞彈。','sys')}
      else if(melee&&g&&!w.bash&&RNG()<.3){const far=RNG()<.4;g.drop=far?'far':'feet';if(p.hand.R===g.u)p.hand.R=null;if(p.hand.L===g.u)p.hand.L=null;snd('fumble');
        out(far?`${nm(p)}的${w.n}脫手飛了出去，撞在走廊另一頭。只能等打完再去撿。`:`${nm(p)}的${w.n}從${h==='L'?'左手':'右手'}滑了出去，掉在腳邊。`,'dmg')}
      else{if(!isBow(w))snd('miss');out('揮空了，整個人被自己的力道帶得失去平衡。','sys')}
      if(g&&g.dur!=null&&melee)g.dur-=2;
    }else{
      let anyHit=false;
      for(const L of lines){const x=L.x,crit=L.crit;if(!L.hit){continue}anyHit=true;x.prone=0;
        if(sk==='shove'){snd('fist',.7,900);x.weak=4;out(`一把把${x.n}推開，牠撞上牆，晃了好一下。牠的下一次攻擊 −4。`,'good');continue}
        if(melee&&affIs(x,'spiked')){hurtP(p,1,'骨刺扎進手裡：')}
        const RD=rollDmg(p,w,sk);let d=RD.d+(C&&C.dmg||0)+(brace?2:0);if(crit)d*=2;
        out(`擲骰｜${esc(p.name)}・${w.n}　→　${x.n}　傷害 ${ddTxt(p,w,sk)}(<b>${RD.r}</b>)${C&&C.dmg?'+'+C.dmg:''}${brace?'+2':''}${crit?'×2':''}＝<b>${d}</b>`,'roll',true);
        const headHit=headshotHit(w,aimed,crit,s,spread,x,t);
        if(headHit&&!useGunVfx)snd('headshot',.6,900);
        const lethal=x.hp-applyDmg(x,d,wdt,p,'peek',(S&&sk==='pierce')||w.ap)<=0,humK=FT(x).human;
        const TX=lethal?(humK?KBTXT:KILLTXT):HITTXT;
        out(headHit?`子彈正中${x.n}的額頭。`:pick(TX[wdt[0]]||TX.blunt)+(crit?'抓準了破綻，這一下特別重。':''),'');
        const dd=applyDmg(x,d,wdt,p,false,(S&&sk==='pierce')||w.ap);
        if(isBow(w))await arrowAttack(x,w.ammo==='bolt'?'crossbow':'bow');else if(x.lastDt==='blunt')await bluntAttack(x);else if(useGunVfx)await gunAttack(x,w,{id:g.id,head:headHit,shot:s,shots});else if(melee){if(x.lastDt==='slash')await slashAttack(x);else if(x.lastDt==='pierce')await pierceAttack(x);else snd('knife',.9,900)}
        if(melee&&FT(x).human){x.contact=1;if(x.type==='oldhunter')x.hcov=0;if(x.charge&&['collector','oldhunter','quickdraw','arsonist'].includes(x.type)){x.charge=null;out(x.type==='arsonist'?`${x.n}被貼身打中，點著的瓶子摔在地上燒成一灘，這一瓶廢了。`:`${x.n}被貼身打中，瞄準被打斷了。`,'good',true)}}
        if(sk==='scatter'){const o=aliveF().find(y=>y!==x);if(o){applyDmg(o,Math.ceil(d/2),wdt,p,true);out(`散開的彈丸也打中了${o.n}。`,'good',true);if(o.hp<=0)await kill(o,p)}}
        if(sk==='pierce'&&(w.kind==='gun'||w.kind==='ranged')){const o=aliveF().find(y=>y!==x);if(o){applyDmg(o,d,wdt,p,true,true);out(`貫穿過去，連後面的${o.n}也一起打中。`,'good',true);if(isBow(w))await arrowAttack(o,w.ammo==='bolt'?'crossbow':'bow',true,true);if(o.hp<=0)await kill(o,p)}}
        if(x.hp>0){
          if(sk==='throat'){giveBleed(x,2);out(`${x.n}的喉嚨被劃開，血大量湧出。`,'good',true)}
          else if(sk==='chop'||(wdt.includes('slash')&&RNG()<.3)){giveBleed(x,1);out(`${x.n}的傷口血流不止。`,'good',true)}
          if(['knock','down','hook'].includes(sk)){x.stun=1;out(`${x.n}${sk==='knock'?'被敲得眼神渙散':'被打倒在地'}，一時動不了。`,'good',true)}
          if(csk==='legsweep'){if(FT(x).big)out(`${x.n}太重了，腿掃上去像踢到柱子，動也不動。`,'bad',true);else{x.stun=1;x.prone=1;out(`${x.n}被掃倒在地，一時爬不起來。`,'good',true)}}
          if(csk==='vital'){x.bleed=Math.max(x.bleed,1);out(`箭頭扎進要害，${x.n}的血止不住。`,'good',true)}
          if(!x.legW&&(sk==='down'||sk==='hook'||(crit&&wdt[0]==='blunt'))){x.legW=1;out(`${x.n}的腿被打傷了，站都站不太穩。`,'good',true)}
          if(crit&&wdt[0]==='blunt'&&x.shell>0){x.shell--;out(`這一下把硬化組織敲裂了一層。硬化層剩 ${x.shell}。`,'good',true)}
          if(sk==='keep')x.weak=3;
          if(sk==='crush'){x.defDown=3;out(`${x.n}身上有什麼東西碎了。牠的防禦 −3，到牠下一次行動結束。`,'good',true)}
          if(wdt[0]==='blunt'&&!sk&&RNG()<.15){x.weak=2;out(`${x.n}被打得失去平衡。`,'good',true)}
        }
        if(spread&&melee&&g&&g.dur!=null)g.dur-=1;
        for(const q of G.players)if(q.held===x.id+1&&(q!==p||x.hp<=0)){releaseHold(q);out(`${x.n}被打中，鬆開了${nm(q)}。`,'good',true)}
        if(x.hp<=0)await kill(x,p,melee);if(x.hp<=0&&sk==='dbite')darBite(p);
      }
      if(anyHit){if(sk==='cleave'||sk==='swing')p.defPen=2;if(melee&&p.kind==='maggie')p.combo=1}
      else{if(w.kind!=='gun'&&!isBow(w))snd('miss');out(w.kind==='gun'?'子彈擦過牠的耳邊，打進後面的牆裡。':w.kind==='ranged'?'射偏了，釘在牆上。':'牠偏了一下頭，打了個空。','sys')}
      if(fum&&melee&&g&&!w.bash&&!g.drop&&RNG()<.3){const far=RNG()<.4;g.drop=far?'far':'feet';if(p.hand.R===g.u)p.hand.R=null;if(p.hand.L===g.u)p.hand.L=null;snd('fumble');
        out(far?`掃到一半，${nm(p)}的${w.n}脫手飛了出去，撞在走廊另一頭。只能等打完再去撿。`:`掃到一半，${nm(p)}的${w.n}從手裡滑了出去，掉在腳邊。`,'dmg')}
    }
    if(g&&g.dur!=null&&melee&&!w.bash)g.dur-=1+(S&&S.dur||0);
    if(g&&g.dur!=null&&g.dur<=0){out(`<b>${WEAP[g.id].n}</b>壞了。`,'dmg',true);rmGear(p,g.u);snd('fumble');break}
    if(g&&g.drop)break;
    push();draw();
  }
  if(!p.dual)await woundDeteriorate(p);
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
  const c=tid==='feed'?{ok:true}:await check(p,T.st,dc,T.n);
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
async function charSkill(p,a,ti){const k=a.id,C=CSKILL[k],F=G.fight;if(!C||!skLeft(p,k)||C.atk||C.auto||k==='brew')return false;
  if(k==='aid'){const t=a.to?P(a.to):p;if(!t||t.dead||t.down||t.away||!teamHere(t))return false;skUse(p,k);const v=4+Math.floor(Math.max(0,statMod(p,'INT'))/2);await sndW('heal',1,1200,.7);t.bleed=0;t.hp=Math.min(t.max,t.hp+v);out(`${nm(p)}：<b>${C.n}</b>　${t===p?'':'替'+nm(t)}壓住傷口、綁緊止血。止血，生命 +${v}。`,'good');return true}
  if(k==='guardian'){const t=P(a.to);if(!t||t===p||t.dead||t.down||!teamHere(t))return false;p.covering=t.pid;p.stance='block';out(`${nm(p)}：<b>${C.n}</b>　擋到${nm(t)}前面。到${MP()?nm(p):'你'}下次行動前，打向${nm(t)}的攻擊都會改打${MP()?nm(p):'你'}。`,'sys');return true}
  if(k==='grit'){if(p.hp>=p.max){out('生命是滿的，不需要。','sys');return false}skUse(p,k);const v=Math.min(4,2+Math.floor(Math.max(0,statMod(p,'CON'))/2));p.hp=Math.min(p.max,p.hp+v);out(`${nm(p)}：<b>${C.n}</b>　咬緊牙關，硬撐著站穩。生命 +${v}。`,'good');return 'free'}
  if(k==='patch'){const g=['R','L'].map(h=>handW(p,h).g).find(g=>g&&g.dur!=null&&g.dur<WEAP[g.id].dur);if(!g){out('手上沒有需要修補的武器。','sys');return false}skUse(p,k);g.dur=Math.min(WEAP[g.id].dur,g.dur+5);out(`${nm(p)}：<b>${C.n}</b>　用膠帶和布條把${WEAP[g.id].n}纏緊。耐久 ${g.dur}／${WEAP[g.id].dur}。`,'sys');return 'free'}
  if(k==='awe'){const f=F.foes[ti];if(!f||f.dead)return false;skUse(p,k);out(`${nm(p)}：<b>${C.n}</b>`,'act',true);
    if(numbF(f)){out(`${nm(p)}對著${f.n}大吼，${pn(f)}的眼神連動都沒動一下。`,'bad');return true}
    const c=await check(p,'CHA',13,'震懾');if(c.ok){f.stun=1;out(`${nm(p)}猛地往前一步大吼。${f.n}愣住了，下一次沒能行動。`,'good')}else out(`${f.n}只停了半秒，又繼續逼近。`,'dmg');return true}
  if(k==='soothe'){const t=P(a.to);if(!t||t.dead||t.down||!teamHere(t))return false;return await soothe(p,t)}
  return false}
async function soothe(p,t){if(!teamHere(p)||!skLeft(p,'soothe')||!t||t.dead||t.down||t===p||!teamHere(t))return false;skUse(p,'soothe');
  const was=t.mad;if(was){t.mad=0;setFear(t,75)}else relax(t,22,true);
  out(`${nm(p)}：<b>冷靜下來</b>　${was?`按住${nm(t)}的肩膀，一直叫他的名字，直到笑聲停下來。${nm(t)}恢復了意識，`:`陪${nm(t)}慢慢把呼吸放緩。`}${nm(t)}現在「${fstgN(t)}」。`,'good');return true}
// 臨時調配：外用酒精、威士忌或燃料做成燃燒瓶（每區域一次）
function brew(p){if(!skLeft(p,'brew')||G.fight)return false;const k=['fuel','alcohol','whiskey'].find(x=>hasI(p,x));if(!k){msgTo(p,'需要外用酒精、威士忌或燃料。');return false}
  skUse(p,'brew');takeI(p,k);addIForce(p,'molotov',1);snd('rummage',.6,1000);out(`${MP()?nm(p):'你'}：<b>臨時調配</b>　把${ITEMS[k].n}灌進瓶子裡、塞上布條。做好一個燃燒瓶。`,'good');return true}
async function fightAct(pid,a){
  if(a.a==='dodge')return; // 拒絕舊客戶端指令，不提交或消耗行動
  const F=G.fight;if(!F||G.over||!F.group||F.resolving||!F.group.includes(pid))return;
  const p=P(pid);if(!p||p.dead||p.down||!teamHere(p))return;
  if(F.sneak&&(F.sneak!==1||pid!==F.sneakBy))return;/* v0.66.0 我方先制：只收執行者的指令 */
  if(a.a==='counter'||a.a==='brace'||(a.a==='csk'&&CSKILL[a.id]&&CSKILL[a.id].free)){await execAct(p,a);push();draw();return}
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
  if(fstg(p)===3&&/^(atk|csk|tact|use|flee|kick|molotov|reload|revive|soothe|subdue|calm|unjam)$/.test(a.a)&&RNG()<.15){out(`${nm(p)}${pick(['僵在原地，手抖得握不住武器。','腦袋一片空白，整整愣了好幾秒。','盯著眼前的東西，忘了自己要做什麼。'])}<b>（崩潰邊緣：失去這一回合）</b>`,'bad');return true}
  const ti=a.t!=null&&F.foes[a.t]&&!F.foes[a.t].dead&&!F.foes[a.t].hid?a.t:(aliveF()[0]||{}).id;
  if(a.a==='atk'){used=await attack(p,a.h==='L'?'L':'R',a.sk||null,ti,false,a.csk||null)}
  else if(a.a==='csk'){used=await charSkill(p,a,ti);if(used==='free')return false}
  else if(a.a==='tact'){used=await tactic(p,a.id,ti)}
  else if(a.a==='reload'){const {g,w}=handW(p,a.h);if(!g||w.kind!=='gun')return false;const n=Math.min(w.mag-g.mag,p.items[w.ammo]||0,w.load||99);if(!n){out('沒有可以裝的子彈。','sys');used=false}else{g.mag+=n;takeI(p,w.ammo,n);if(w.bo)await sndW(w.bo,1,800,.55);if(w.ej)await sndW(w.ej,1,2000,.6);if(w.rlEach){for(let i=0;i<n;i++)await sndW(w.rl,1,800,.7)}else await sndW(w.rl,1,1600,.6);if(w.bc)await sndW(w.bc,1,800,.55);out(`${nm(p)}裝填了 ${n} 發。`,'sys')}}
  else if(a.a==='unjam'){const {g,w}=handW(p,a.h);if(!g||!g.jam)return false;g.jam=0;await sndW(w.uj||'berettaReload',.7,1200,.5);out(`${nm(p)}${w.uj==='sgpump'?'拉動泵動套筒，把卡住的彈殼退出來。':w.bo?'折開槍管，把卡住的彈殼退出來。':'拉動滑套，把卡住的彈殼退出來。'}`,'sys')}
  else if(a.a==='cock'){const {g,w}=handW(p,a.h);if(!g||!w.cock||g.cocked)return false;g.cocked=1;await sndW('revolverCock',.7,900,.5);out(`${nm(p)}踩住弩身，用力把弦拉上。`,'sys')}
  else if(a.a==='pickup'){const g=gearOf(p,a.u);if(!g||g.drop!=='feet')return false;const before=handSnapshot(p);g.drop=null;autoEquip(p,g);if(p.hand.R!==g.u&&p.hand.L!==g.u)equip(p,g.u,'R');snd('pickup',.6);out(`${nm(p)}彎腰撿起${WEAP[g.id].n}。`,'sys');reportHands(p,before)}
  else if(a.a==='kick'){const t=P(a.to);const g=t&&gearOf(t,a.u);if(!g||g.drop!=='feet')return false;const before=handSnapshot(t);g.drop=null;autoEquip(t,g);if(t.hand.R!==g.u&&t.hand.L!==g.u)equip(t,g.u,'R');out(`${nm(p)}把${WEAP[g.id].n}踢回${nm(t)}的腳邊，${nm(t)}一把抄起來。`,'sys');reportHands(t,before)}
  else if(a.a==='counter'){if(p.kind!=='maggie'||p.actUsed)return false;p.actUsed=1;p.counter=1;out(`${nm(p)}放低重心，盯著牠們的肩膀。下一次被攻擊時，有七成機會閃開並反擊。`,'sys');used=false}
  else if(a.a==='brace'){if(p.kind!=='liao'||p.actUsed)return false;p.actUsed=1;p.brace=1;out(`${nm(p)}把槍架穩，呼吸放慢。下一槍命中 +2、傷害 +2。`,'sys');used=false}
  else if(a.a==='molotov'){if(!hasI(p,'molotov'))return false;if(!hasI(p,'lighter')){out(`${MP()?nm(p)+'身上':'身上'}沒有打火機，點不著燃燒瓶。`,'sys');return false}
    beginBattleBgmOnce();takeI(p,'molotov');snd('mthrow');await wait(450);snd('mimpact',1,1500);
    if(gasZone()){await explode()}
    if(G.fight){out('瓶子在牠們腳邊炸開，火舌一下竄了上來。','good');const d=await dmgRoll([[2,6]],0,'燃燒瓶');for(const f of aliveF()){applyDmg(f,d,['fire'],p,true);f.burn=3}for(const f of G.fight.foes)if(f.hp<=0&&!f.dead)await kill(f,p)}}
  else if(a.a==='ext'){p.tlUsed=p.tlUsed||{};if(!toolOn(p,'extinguisher')||p.tlUsed.ext)return false;p.tlUsed.ext=1;takeI(p,'extinguisher');snd('ext');for(const f of aliveF())f.dazzle=Math.max(f.dazzle||0,2);out(`${MP()?nm(p)+'拔掉插銷':'你拔掉插銷'}，對著前面掃了一圈。乾粉噴成一大片白霧，牠們全都嗆得睜不開眼。所有敵人下一次攻擊命中 −2。`,'good')}
  else if(a.a==='flash'){p.tlUsed=p.tlUsed||{};if(!toolOn(p,'flashlight')||p.tlUsed.flash)return false;const t=F.foes[ti];if(!t)return false;p.tlUsed.flash=1;snd('click',.6);t.dazzle=Math.max(t.dazzle||0,4);out(`${MP()?nm(p):'你'}把手電筒對準${t.n}的眼睛，一按到底。強光打在${pn(t)}臉上，${pn(t)}抬手擋著，什麼也看不清。下一次攻擊命中 −4。`,'good')}
  else if(a.a==='flee'){
    if(F.noflee){out('懸在外牆上，無處可逃。','sys');return false}
    const route=a.csk==='evacroute',rt=a.csk==='retreat';
    if(a.csk&&(!['evacroute','retreat'].includes(a.csk)||!skLeft(p,a.csk)))return false;
    const held=route?G.players.filter(q=>!q.dead&&!q.away&&teamHere(q)&&q.held):(p.held?[p]:[]);
    if(held.length){out(`${held.map(nm).join('、')}被抓住了，現在跑不掉。`,'sys');return false}
    if(a.csk){skUse(p,a.csk);out(`${nm(p)}：<b>${CSKILL[a.csk].n}</b>`,'act',true)}
    const bonus=route?0:(rt?5:0)+(tr(p,'legs')?4:0)+(aliveF().every(f=>affIs(f,'lame')||f.legW)?4:0);
    const c=await check(p,route?'CHA':'AGI',12,route?'撤離路線':'逃跑',bonus);
    if(c.ok){
      woundUse(p,['leg','torso'],2);
      if(route){out(`${nm(p)}指出一條撤離路線，大家趁著空隙一起退了出去，連站不起來的隊友也被帶到安全處。`,'good');await finishEvacuation(p,true)}
      else{evacuatePlayer(p);out(`${nm(p)}甩開了追來的敵人，先退到安全區等待。還沒逃出去的人仍留在戰場。`,'good');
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
  else if(a.a==='dual'){if(!canDual(p))return false;p.dual=1;out(`${nm(p)}：<b>雙持攻擊</b>`,'act',true);try{await attack(p,'R',null,ti);if(G.fight&&!G.over&&aliveF().length&&canDual(p)){const t2=F.foes[ti]&&!F.foes[ti].dead?ti:(aliveF()[0]||{}).id;await attack(p,'L',null,t2)}}finally{p.dual=0}}
  else if(a.a==='calm'){const t=P(a.to);if(!t||!t.mad||t.dead||t.down||p.calmUsed)return false;p.calmUsed=1;const c=await check(p,'CHA',14,'安撫');if(c.ok){t.mad=0;setFear(t,75);out(`${nm(p)}抓住${nm(t)}的肩膀，一直叫他的名字。笑聲慢慢停了下來。${nm(t)}恢復了意識，但還在「${fstgN(t)}」。`,'good')}else out(`${nm(t)}一把推開${nm(p)}，又開始笑了。`,'dmg')}
  else if(a.a==='subdue'){const t=P(a.to);if(!t||!t.mad||t.dead||t.down)return false;used=await subdue(p,t)}
  else if(a.a==='use'){used=await useItem(p,a.k,a.to,a.part)}
  else if(a.a==='revive'){used=await revive(p,a.to,a.k)}
  else if(a.a==='equip'){if(!doEquip(p,a))return false;await sndW('equip',.8,900,.5)}
  else if(a.a==='tool'){if(!toolSet(p,a))return false;await sndW('equip',.8,900,.5)}
  else return false;
  if(used){p.dazed=0;if(a.a==='dual')woundUse(p,['arm','torso']);else if(['reload','unjam','cock','tact','molotov','ext','free','subdue'].includes(a.a))woundUse(p,['arm','torso'],a.a==='tact'?2:1);else if(a.a==='flee')woundUse(p,['leg','torso'],2);await woundDeteriorate(p)}
  return used;
}
function startTurnCd(){const ms=Math.round((G.opts.sec||20)*1500);G.cd={end:Date.now()+ms,ms};clearTimeout(cdT);cdT=setTimeout(cdExpire,ms)}
function autoTurn(){const F=G.fight;if(!F||!F.group||F.resolving)return;for(const x of F.group)if(!F.pend[x]){F.pend[x]={a:'atk',h:'R'};out(`${nm(P(x))}愣住了，身體自己動了起來。`,'sys',true)}run(resolveGroup)}
// 戰鬥結束：脫手的武器撿回來，背包滿了就留在地上
function recoverDrops(fled,players=G.players.filter(teamHere)){for(const p of players)for(const g of [...p.gear])if(g.drop){
  if(fled&&g.drop==='far'){rmGear(p,g.u);g.drop=null;toGround({g},`${nm(p)}逃跑時來不及撿回，武器留在原地`);continue}
  const before=handSnapshot(p);g.drop=null;autoEquip(p,g);if(used(p)>cap(p)){rmGear(p,g.u);toGround({g},`${nm(p)}撿回武器，但背包放不下`)}else out(`${nm(p)}把${WEAP[g.id].n}撿了回來，放在${gearPlace(p,g)}。`,'sys',true);reportHands(p,before,g.u)}}
// v0.35.0：只處理已撤離者的裝備；不讓安全區的人繼續掩護、受擊或取得戰鬥經驗。
function evacuatePlayer(p){const F=G.fight;if(!F||evacWaiting(p)||p.dead||p.leftBehind)return;
  recoverDrops(true,[p]);F.escaped=F.escaped||[];F.escaped.push(p.pid);p.evacWounds=1;if(p.down)p.evacCarry=1;
  p.stance=null;p.covering=0;p.aimed=0;p.shd=0;
  for(const q of G.players)if(q.covering===p.pid)q.covering=0;
  if(!p.down)loseSan(p,1,true);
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
  for(const p of G.players){if(p.leftBehind)continue;p.aimed=0;p.held=0;if(!p.evacWounds){p.humus=0;p.burn=0}p.shd=0;if(p.jamGuard>0)p.jamGuard--}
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
  if(it.t==='food'||it.t==='misc'){await sndW(it.thi>0&&!it.hun?'gulp':'eat',1,800,.8);{const bs=tr(T,'bigstomach')?1.5:1;T.hun=clamp(T.hun+Math.ceil((it.hun||0)*(it.hun>0?bs:1)),0,10);T.thi=clamp(T.thi+Math.ceil((it.thi||0)*(it.thi>0?bs:1)),0,10)}if(it.fat&&(T.fat||0)>0){T.fat=Math.max(0,T.fat+it.fat);out(`${MP()?nm(T)+'：':''}精神好一點了。`,'good',true)}if(it.leaves)addI(p,it.leaves);if(it.inf){const b0=T.inf;addInf(T,it.inf);if(T.inf>b0)out(`${MP()?nm(T)+'：':''}水裡有一股河泥的腥味。感染 +${T.inf-b0}。`,'dmg',true)}
    out(`${other?`${who}把${it.n}給${nm(T)}，${nm(T)}`:who}${it.verb||(it.thi>0&&!it.hun?'喝了':'吃了')}${other?'':it.n}。${it.hun?`飢餓 ${it.hun>0?'+':''}${it.hun}　`:''}${it.thi?`口渴 ${it.thi>0?'+':''}${it.thi}　`:''}${it.leaves?`　留下一個${ITEMS[it.leaves].n}。`:''}`,'good');if(it.san)relax(T,S2F(it.san))}
  else{
    const k2=tr(p,'firstaid')?1.5:1,k3=tr(p,'medic')&&(k==='surgkit'||k==='antibiotic')?1.5:1;
    if(it.suture){const sure=tr(p,'medic');const c=sure?{ok:true}:await check(p,'INT',11,'縫合傷口');await sndW('heal',1,900,.7);if(c.ok){woundTreat(T,k,selected);T.bleed=0;addInf(T,-Math.round(15*k2));T.hp=Math.min(T.max,T.hp+4);out(`${pre}${other?'縫合傷口':'咬著布條，一針一針把傷口縫起來'}。止血，感染 −${Math.round(15*k2)}，生命 +4。`,'good')}else{addInf(T,-5);T.hp-=1;out(`${who}的手抖得太厲害，針一次次刺歪。${other?nm(T):''}感染 −5，生命 −1。`,'dmg')}}
    else{await sndW(it.snd||'heal',1,1800,.8);const parts=[];
      if(it.stop&&T.bleed){T.bleed=0;parts.push('止住流血')}
      if(it.hp){const v=Math.round(it.hp*k2*k3)+(other&&tr(p,'firstaid')?2:0);p.heal=(p.heal||0)+Math.min(v,T.max-T.hp);T.hp=Math.min(T.max,T.hp+v);parts.push(`生命 +${v}`)}
      if(it.inf){const v=Math.round(it.inf*k2*k3);addInf(T,-v);parts.push(`感染 −${v}`);if(T.humus){T.humus=0;parts.push('腐殖物清掉了')}}
      if(it.san){relax(T,it.calm?30:S2F(it.san),true);parts.push('心裡踏實了一點')}
      if(it.pk){T.pk=it.pk;if(T.frac)parts.push('骨折的痛暫時壓下去了')}
      if(it.frac&&T.frac&&selected!=='arm'){T.frac=0;const w=woundState(T).leg;if(w){w.fixed=true;w.stable=!w.open||w.dressed;w.rest=0}parts.push('骨折固定好了')}
      woundTreat(T,k,selected);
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
async function wearItem(p,k){const it=ITEMS[k];if(!it||it.t!=='wear'||!hasI(p,k))return false;const s=it.slot||'body';
  takeI(p,k);const old=p.eq[s];if(old)addIForce(p,old.k);p.eq[s]={k,dur:it.dur||0};
  if(k==='gasmask'&&!(p.mf>0)&&hasI(p,'filter')){takeI(p,'filter');p.mf=FILTER_MIN}
  G.flags.disg=acruDisg();G.flags.disgw=G.flags.warn&&G.flags.disg?1:0;
  await sndW('zipper',.8,900,.5);out(`${MP()?nm(p):'你'}${k==='gasmask'?'戴上了':'穿上了'}${it.n}（${SLOTN[s]}）。${it.armor?`受到的傷害 −${it.armor}`:it.wd||''}${k==='gasmask'?`，${mfTxt(p)}`:''}${old?`；換下${ITEMS[old.k].n}`:''}。`,'good');return true}
function unwear(p,s){const e=p.eq[s];if(!e)return false;p.eq[s]=null;const left=addI(p,e.k);G.flags.disg=acruDisg();G.flags.disgw=G.flags.warn&&G.flags.disg?1:0;out(`${nm(p)}從${SLOTN[s]}取下${esc(ITEMS[e.k].n)}，${left?'背包放不下，留在地上':'收回背包'}。`,'sys',true);return true}
// 被打中時，有耐久的防具隨機一件 −1，歸零就壞掉
function wearHit(t,human){const ws=Object.keys(p_eq(t)).filter(s=>t.eq[s]&&ITEMS[t.eq[s].k].dur);if(!ws.length)return;const s=pick(ws);t.eq[s].dur--;if(t.eq[s].dur<=0){out(`${ITEMS[t.eq[s].k].n}被${human?'打':'咬'}爛了。`,'dmg',true);t.eq[s]=null}}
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
  await dice({label:`${lab||''}${esc(p.name)}・${w.n}　→　${esc(t.name)}`,sub:`${STN[st]}　d20 ${sgn(sm)}${DF().num?`　防禦 ${def}`:''}`,dice:pairDice(R,'',1),quick:true,result:`${eqS(R.a,sm,tot)}<span class="${hit?'f':'s'}">${j==='crit'?'爆擊':hit?'命中':'落空'}</span>`,cls:hit?'ng':'ok'});
  out(`擲骰｜${esc(p.name)}・${w.n} d20(<b>${R.a}</b>)${sm>=0?'+':'−'}${Math.abs(sm)}＝<b>${tot}</b>　<span class="${hit?'f':'s'}">${j==='crit'?'爆擊':hit?'命中':'落空'}</span>`,'roll',true);
  if(isBow(w)&&!A.bash)await bowAttackAudio(hit,w.ammo==='bolt'?'crossbow':'bow');
  if(g&&g.dur!=null&&w.kind==='melee'&&!A.bash){g.dur--;if(g.dur<=0){out(`<b>${WEAP[g.id].n}</b>壞了。`,'dmg',true);rmGear(p,g.u)}}
  if(!hit){if(!isBow(w))snd('whoosh');out(`${nm(t)}${S0.miss||'往旁邊一閃，躲開了。'}`,'sys');return true}
  const RD=rollDmg(p,w,null);let d=RD.d;if(j==='crit')d*=2;if(S0.half)d=Math.floor(d/2);d=Math.max(1,d-S0.cut-armorOf(t));
  if(!isBow(w))snd(rng?'whoosh':'fist',.9,900);t.hp-=d;t.taken=(t.taken||0)+d;out(`${nm(t)}被打中了。${S0.half?S0.txt:''}生命 −${d}，剩 ${Math.max(0,t.hp)}。`,'dmg');push();draw();return true}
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
  if(u!=null){const g=gearOf(p,u);if(!g||g.drop)return false;const pos=gearPlace(p,g),before=handSnapshot(t);rmGear(p,u);t.gear.push(g);autoEquip(t,g);if(used(t)>cap(t)){rmGear(t,g.u);toGround({g},`${nm(p)}把原本${pos}的武器交給${nm(t)}，但對方的背包放不下`)}else out(`${nm(p)}把原本${pos}的${WEAP[g.id].n}交給${nm(t)}，${nm(t)}放在${gearPlace(t,g)}。`,'sys',true);reportHands(t,before,g.u);return true}
  if(!hasI(p,k))return false;takeI(p,k);const left=addI(t,k);out(`${nm(p)}把${ITEMS[k].n} ×1 交給${nm(t)}，${left?'對方背包放不下，留在地上':'收進對方的背包'}。`,'sys',true);return true}
function pickGround(p,i){const x=G.ground[i];if(!x)return false;
  if(x.g){const before=handSnapshot(p),need=WEAP[x.g.id].hands===2?2:1;const handFree=p.hand.R==null;if(!handFree&&cap(p)-used(p)<need){msgTo(p,'背包放不下。');return false}G.ground.splice(i,1);x.g.drop=null;p.gear.push(x.g);autoEquip(p,x.g);reportHands(p,before,x.g.u);snd('pickup',.6);out(`${nm(p)}從地上撿起${groundName(x)}，放在${gearPlace(p,x.g)}。`,'sys',true);return true}
  const fit=Math.min(x.q,roomFor(p,x.k));if(!fit){msgTo(p,'背包放不下。');return false}p.items[x.k]=(p.items[x.k]||0)+fit;x.q-=fit;if(!x.q)G.ground.splice(i,1);snd('pickup',.6);out(`${nm(p)}從地上撿起${esc(ITEMS[x.k].n)} ×${fit}，放入背包。${x.q?`地上還剩 ${esc(ITEMS[x.k].n)} ×${x.q}。`:''}`,'sys',true);return true}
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
// slots：[{k}|{u}]
async function craft(p,slots){
  const keys=[];const cnt={};
  for(const s of slots.slice(0,CRAFT_SLOTS)){if(s.u!=null){const g=gearOf(p,s.u);if(!g)return msgTo(p,'材料不見了。');keys.push('g:'+g.id)}else{cnt[s.k]=(cnt[s.k]||0)+1;if((p.items[s.k]||0)<cnt[s.k])return msgTo(p,'材料不夠。');keys.push(s.k)}}
  const r=matchRecipe(keys);
  if(!r){sfx('ng');return msgTo(p,partial(keys)?'好像差一點。也許還缺了什麼。':'這幾樣東西湊不在一起。')}
  let m;
  if(r.special==='repair'){const s=slots.find(x=>x.u!=null);const g=gearOf(p,s.u),w=WEAP[g.id];g.dur=Math.min(w.dur,g.dur+Math.ceil(w.dur/2));takeI(p,'tape');m=`${w.n}耐久恢復到 ${g.dur}／${w.dur}。`}
  else if(r.special==='gunclean'){const s=slots.find(x=>x.u!=null&&WEAP[gearOf(p,x.u).id].kind==='gun');const g=gearOf(p,s.u),w=WEAP[g.id];g.dur=Math.min(w.dur,g.dur+20);g.jam=0;takeI(p,'cloth');m=`${w.n}耐久恢復到 ${g.dur}／${w.dur}。`}
  else{
    const tools=[...(r.tools||[])];
    for(const s of slots){const k=s.u!=null?'g:'+gearOf(p,s.u).id:s.k;const ti=tools.indexOf(k);if(ti>=0){tools.splice(ti,1);continue}if(s.u!=null)rmGear(p,s.u);else takeI(p,s.k)}
    const got=[];for(const [k,q] of Object.entries(r.out)){if(k==='gear'){addGear(p,q);got.push(WEAP[q].n)}else{addI(p,k,q);got.push(ITEMS[k].n+(q>1?' ×'+q:''))}}
    m=`做出了 ${got.join('、')}。${r.why}`}
  if(!G.known.includes(r.id))G.known.push(r.id);
  snd('rummage',.7,1500);snd('craft');out(`${MP()?nm(p):''}${m}`,'good');
  msgTo(p,m,1);
}
function msgTo(p,t,ok){if(p.pid===MYPID)craftMsg(t,ok);else E('m',{to:p.pid,t,ok:ok?1:0})}
function msgTo(p,t,ok){if(p.pid===MYPID)craftMsg(t,ok);else E('m',{to:p.pid,t,ok:ok?1:0})}
function recipeOut(r){return Object.entries(r.out).map(([k,q])=>k==='gear'?WEAP[q].n:ITEMS[k].n+(q>1?' ×'+q:'')).join('、')}
function recipeText(r){return r.in.map(nameOf).join('＋')+(r.tools?'＋'+r.tools.map(t=>nameOf(t)+'（工具）').join('＋'):'')+' → '+recipeOut(r)}
/* ================= 房主處理所有人的指令 ================= */
function handle(pid,a){
  if(!G||!a)return;const p=P(pid);if(p&&!teamHere(p))return;
  if(a.a==='qte')return qteAns(pid,a);
  if(stgOn())return;/* v0.65.0 演出期間：會改變遊戲的指令一律作廢、不排隊 */
  if(a.a==='vote'){if(a.s!=null&&G.stp!=null&&a.s!==G.stp)return;/* v0.63.0 舊畫面的按鈕（上一張卡）不算 */return vote(pid,a.i)}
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
  if(a.a==='brew')return run(async()=>{brew(p)});
  if(a.a==='bridge')return run(async()=>{await darBridge(p)});
  if(a.a==='soothe')return run(async()=>{await soothe(p,P(a.to))});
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
