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
