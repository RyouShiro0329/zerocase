/* ================= v0.24.0 地圖重構：區域＋點位（資料在 story4.js 的 ZONES） =================
   ZN[節點]：{z 區域, role}。role：hub 區域畫面／join 原本的清單或出口節點（一律換成 hub）／room 可重回的房間／
   ev 隨機事件／pass 往別的區域的通道（東側樓梯）／story 第一次進來時的劇情（區域走過之後再進來就直接到 hub）。
   G.zd[區域]＝已經走到過區域畫面；G.zc[區域]＝在區域畫面做過幾件事（隨機事件在做過一件事之後才發生）。 */
const DEPN=['外圍','內部','深處','最深處'];
const ZN={};
function zTo(d,z){if(!d||END[d]||!N[d])return null;const L=N[d].L;if(L===z){const nx=N[d].next;return nx&&N[nx]&&N[nx].L!==z?N[nx].L:null}return ZONES[L]?L:null}
function buildZones(){
  for(const [z,Z] of Object.entries(ZONES)){
    if(N[Z.hub])throw new Error('區域畫面代號重複：'+Z.hub);
    for(const [id,nd] of Object.entries(N))if(nd.L===z)ZN[id]={z,role:nd.ev?'ev':'story'};
    for(const r of Z.rooms||[])ZN[r]={z,role:'room'};
    for(const j of Z.join)ZN[j]={z,role:'join'};
    for(const [k,v] of Object.entries(Z.lock||{})){const [nid,l]=k.split('|');const c=(N[nid].c||[]).find(x=>x.l===l);if(!c)throw new Error('找不到上鎖選項：'+k);c.lock=v.why;c.lockT=v.t;c.door=1;if(v.nomemo)c.nomemo=1}
    for(const k of Z.door||[]){const [nid,l]=k.split('|');const c=(N[nid].c||[]).find(x=>x.l===l);if(!c)throw new Error('找不到門的選項：'+k);c.door=1}
    // 區域畫面的文字＝原本清單、出口節點的文字；拿掉「只能挑一個」這類跟新規則矛盾的句子（原本的節點不動）
    const hub={L:z,n:Z.n,t:(Z.tj||Z.join).map(j=>N[j].t).join('\n\n').replace(/你只來得及進一個地方。|黑暗裡，你只能挑一扇門。/g,'').replace(/[ 　]*\n\n[ 　]*\n\n/g,'\n\n').trim(),hub:z,c:[]};
    const ons=Z.join.map(j=>N[j].onEnter).filter(Boolean);if(ons.length)hub.onEnter=function(){for(const f of ons)f.call(this)};
    const rooms=Z.rooms||[],dest=c=>c.go||(c.ok&&c.ok.go);
    const add=(c,zp)=>{hub.c.push({...c,zp,_searchBase:hub.c.length})};
    const js=[];for(const j of Z.join)for(const c of N[j].c||[])js.push(c);
    const refd=new Set(js.map(dest).filter(d=>rooms.includes(d)));
    for(const r of rooms)if(!refd.has(r))add({l:N[r].n,go:r,t:'mv',kind:'移動',id:'>'+r},{k:'room',room:r});
    for(const c of js){const d=dest(c);if(d&&rooms.includes(d))add({...c,kind:'移動'},{k:'room',room:d,first:1})}
    for(const c of js)if(!dest(c))add({...c,once:1,keep:1,kind:'搜尋'},{k:'search'});
    for(const c of js){const d=dest(c);if(d&&!rooms.includes(d)){const k=c.l,j0=Z.join.find(j=>(N[j].c||[]).includes(c)),key=j0+'|'+k,o={...c};
      const of=(Z.opens||{})[key];if(of){o.opens=of;o.ok={...c.ok,r:{...((c.ok||{}).r||{}),flag:of}}}
      if((Z.each||[]).includes(key)){o.each=1;const ow=Object.values(Z.opens||{});if(ow.length)o.hide=ow[0];o.ok={...c.ok,p:{...((c.ok||{}).p||{}),alarm:((c.ok||{}).p||{}).alarm||1}}}
      add(o,{k:'exit',to:zTo(d,z)})}}
    for(const [nid,l] of Z.ex||[]){const c=N[nid].c.find(x=>x.l===l);if(!c)throw new Error('找不到出口：'+nid+'|'+l);add({...c},{k:'exit',to:zTo(dest(c),z)})}
    for(const [to,l] of Z.bk||[])add({l,go:ZONES[to].hub,need:'zd_'+to,kind:'移動',id:'<'+to},{k:'back',to});
    N[Z.hub]=hub;ZN[Z.hub]={z,role:'hub'};
  }
  for(const Z of Object.values(ZONES))for(const c of N[Z.hub].c){const d=c.go||(c.ok&&c.ok.go);if(d&&ZN[d]&&ZN[d].z===N[Z.hub].L&&ZN[d].role==='story')ZN[d].role='pass'}
}
buildZones();
const RN={};
function buildRoute(){
  for(const [L,R] of Object.entries(ROUTE)){
    R.seq.forEach((id,i)=>{const nd=N[id];if(!nd)throw new Error('路線找不到節點：'+id);if(nd.L!==L)throw new Error('路線節點不在這個地點：'+id);RN[id]=L;if(R.seq[i+1])nd.next=R.seq[i+1]});
    for(const [sid,rooms] of Object.entries(R.search||{})){const nd=N[sid];if(!RN[sid])throw new Error('搜索點不在路線上：'+sid);nd.sr=1;
      for(const r of rooms){if(!N[r]||N[r].L!==L)throw new Error('找不到搜索點的房間：'+r);N[r].next=sid;RN[r]=L;
        if(!nd.c.some(c=>(c.go||(c.ok&&c.ok.go))===r))nd.c.push({l:N[r].n,go:r,t:'mv',id:'>'+r})}}
    for(const [k,v] of Object.entries(R.lock||{})){const [nid,l]=k.split('|');const c=(N[nid].c||[]).find(x=>x.l===l);if(!c)throw new Error('找不到上鎖選項：'+k);c.lock=v.why;c.lockT=v.t;c.door=1;if(v.nomemo)c.nomemo=1}
  }
}
buildRoute();
// 旅館走廊只能挑一件事做（主人 2026-11-20：拿了消防斧就不能再進房間）
const srMax=id=>((ROUTE[(N[id]||{}).L]||{}).sn)||1;
const srSt=id=>{G.rs=G.rs||{};return G.rs[id]||(G.rs[id]={n:0,u:{}})};
// 搜索點還有沒有能做的事（次數還沒用完，而且有沒選過、現在選得了的選項）
function srLeft(id){const st=(G.rs||{})[id]||{n:0,u:{}};return searchChoices(N[id]).some(c=>c._deepOf==null&&!st.u[chId(c)]&&visible(c)&&choiceOk(c))}
const srDeep=id=>{const st=(G.rs||{})[id];if(!st)return false;return searchChoices(N[id]).some(c=>c._deepOf!=null&&st.u[c._deepId]&&!st.u[chId(c)]&&choiceOk(c))};
const srMore=id=>((G.rs||{})[id]||{n:0}).n<srMax(id)&&srLeft(id)||srDeep(id);
// 這張卡要不要跳過：沒有合適隨機事件的地方、條件不符合的卡、已經翻完的搜索點
function rtSkip(id){const nd=N[id];if(!nd||!nd.next)return false;if(nd.slot)return !dkOn(id);if(nd.ev)return !evCands(nd).length;if(nd.cond&&!flagOk(nd.cond))return true;return !!(nd.sr&&G.flags['v_'+id]&&!srMore(id))}
// 單向路線的選項：走過的地點從出口消失；搜索點選過的消失，最後加「不再找了」
function rtView(cs){if(!G||G.ev!=null)return cs;const nd=N[G.node];if(!nd||!(RN[G.node]||XPL[nd.L]))return cs;/* v0.64.0 情境探索的地點：每一張卡都算在路線上 */
  const gone=new Set((G.route||[]).filter(L=>L!==nd.L)),dest=c=>c.go||(c.ok&&c.ok.go);
  const st=nd.sr?(G.rs||{})[G.node]||{n:0,u:{}}:null;
  if(!st&&!cs.some(c=>{const d=dest(c);return d&&N[d]&&gone.has(N[d].L)}))return cs;
  const full=st&&st.n>=srMax(G.node);
  const o=cs.map((c,i)=>{const b=c._searchBase!=null?c._searchBase:i,d=dest(c),x={...c,_searchBase:b};if((d&&N[d]&&gone.has(N[d].L))||(st&&st.u[chId(c)])||(full&&c._deepOf==null))x._hid=1;return x});
  if(st&&nd.next)o.push({l:'不再找了，往前走',go:nd.next,t:'mv',kind:'移動',_searchBase:900,srOut:1,id:'$out'});
  return o}
const zDone=z=>!!(G&&G.zd&&G.zd[z]);
function zRoute(id){const r=ZN[id];if(!r)return id;const Z=ZONES[r.z];
  if(r.role==='join'||(r.role==='story'&&zDone(r.z)))id=Z.hub;
  // v0.24.1 主人選 C：區域裡的隨機事件，每做一件事有機率發生（回到區域畫面也算），離開前還沒發生就在離開時發生
  if(id===Z.hub&&zDone(r.z)&&zEvPending(r.z)&&!G.guided&&RNG()<ZEVP)return Z.ev;
  return id}
const ZEVP=.3;
const zEvPending=z=>{const Z=ZONES[z];return !!(Z&&Z.ev&&!G.flags['v_'+Z.ev])};
// 離開區域時，還沒發生的隨機事件先發生，結束後再往原本要去的地方
function zLeave(id){const cr=G.ev==null&&ZN[G.node];if(!cr||!zDone(cr.z)||!zEvPending(cr.z))return id;
  const tl=END[id]?null:N[id]&&N[id].L;if(tl===cr.z)return id;G.zevGo={z:cr.z,to:id};return ZONES[cr.z].ev}
// 目前是不是「留在原地」的區域畫面：hub，或是區域走過之後的房間
function zStay(){if(!G||G.ev!=null)return false;const r=ZN[G.node];return !!r&&(r.role==='hub'||(r.role==='room'&&zDone(r.z)))}
const zNoop=c=>!c.k&&!c.req&&!c.need&&!c.go&&!c.stay&&!c.t&&!c.hide&&(!c.ok||(!c.ok.r&&!c.ok.p&&!c.ok.go&&!c.ok.fight&&!c.ok.qte&&!c.ok.hz&&!c.ok.code&&!c.ok.stay));
function zEff(c){const zp=c.zp;if(!zp)return c;
  if(zp.k==='room'&&zp.first&&G.flags['v_'+zp.room])return {...c,l:N[zp.room].n,k:null,d:null,ok:{go:zp.room},ng:null,req:null,need:null,lock:null,door:0,s:'',sign:null,t:'q'};
  if(zp.k==='exit'&&zp.to&&!c.each&&(c.opens?flagOk(c.opens):zDone(zp.to)))return {...c,k:null,d:null,ok:{go:ZONES[zp.to].hub},ng:null,req:null,reqAny:null,need:null,hide:null,lock:null,door:0,s:'',sign:null,t:null};
  return c}
function zView(cs){if(!G||G.ev!=null)return cs;const r=ZN[G.node];if(!r)return cs;
  if(r.role==='hub'){const seen=new Set();return cs.map(c=>{const o=zEff(c);if(o!==c&&o.zp&&o.zp.k==='exit'){const k=o.ok.go;if(seen.has(k))return {...o,_dup:1};seen.add(k)}return o})}
  if(r.role!=='room'||!zDone(r.z))return cs;
  const Z=ZONES[r.z],hide=(Z.hideL||{})[G.node]||[];
  const o=cs.map((c,i)=>{const x={...c,_searchBase:c._searchBase!=null?c._searchBase:i};if(hide.includes(c.l)||zNoop(c))x._hid=1;else if(!c.stay&&!c.hide){x.once=1;x.keep=1}return x});
  o.push({l:'回到'+(/^\w/.test(N[Z.hub].n)?' ':'')+N[Z.hub].n,go:Z.hub,t:'mv',kind:'移動',zback:1,_searchBase:999,id:'$back'});
  return o}
// 房間裡選過的選項都記下來（第一次照劇情走過去時也記），回來時標成「已搜過」
const zMark=c=>{const r=ZN[G.node];return G.ev==null&&!!r&&(r.role==='room'||r.role==='hub')&&!c.stay&&!c.hide&&!c.zback&&!c.go&&!(c.ok&&c.ok.go)}
const zUsed=c=>!!(c.once&&c.keep&&G.used&&G.used[usedKey(c)]);
function zNote(c){if(!G||G.ev!=null)return '';const r=ZN[G.node];if(!r)return '';
  if(zUsed(c))return choiceKind(c)==='搜尋'?'已搜過':'做過了';const zp=c.zp;if(!zp)return '';
  if(zp.k==='room')return G.flags['v_'+zp.room]?'去過':'還沒進去';
  if(zp.k==='exit')return zp.to?(zDone(zp.to)?`出口・往${LV[zp.to].n}`:'出口'):`出口・離開${ZONES[r.z].loc}`;
  if(zp.k==='back')return `往${LV[zp.to].n}`;return ''}
// 為什麼不能選（上鎖的點位、已搜過的點位點下去時說明）
function zWhy(c){if(zUsed(c))return choiceKind(c)==='搜尋'?'這裡已經翻過了。':'這件事已經做過了。';if(c.lock&&c.need&&!flagOk(c.need))return c.lock;
  if(reqList(c).length&&!reqHolders(c).length)return reqWhy(c)+'。';
  if(c.reqN&&Object.entries(c.reqN).some(([k,q])=>teamCount(k)<q))return '需要'+Object.entries(c.reqN).map(([k,q])=>ITEMS[k].n+' ×'+q).join('、')+'。';
  if(c.usd&&teamUsd()<c.usd)return `需要 $${c.usd}。`;if(c.karma)return '他們還不夠信任你們。';return '現在還不能這麼做。'}
// 點了上鎖的點位：自己這邊播聲音、跳提示；有備忘價值的請房主記進備忘錄
let ZLOCKT=0;
function zLockClick(i){const c=G&&choices()[i];if(!c||!visible(c))return;const used=zUsed(c);
  const memo=!used&&c.lock&&!c.nomemo&&c.need&&!flagOk(c.need),fresh=memo&&!(G.codex&&G.codex.notes['lock:'+c.lockT]);
  sfx(!used&&c.door?'doorlocked':'click',.8);toast((c.lockT&&!used?c.lockT+'：':'')+zWhy(c)+(fresh?'（記進備忘錄）':''));
  // 備忘錄更新的通知不要蓋掉「缺什麼」的提示
  if(memo){ZLOCKT=Date.now();act({a:'lock',i})}}
const zPlace=()=>{const r=ZN[G.node];if(r)return ZONES[r.z].loc+'・'+LV[r.z].n;const R=ROUTE[G.lv];return R?R.loc+'・'+LV[G.lv].n:''};
function zLockNote(i){const c=choices()[i];if(!c||!c.lock||c.nomemo||!c.need||flagOk(c.need))return;const pl=zPlace();if(!pl)return;
  codexNote(G,'lock:'+c.lockT,c.lockT,pl,'locked',c.lock);push();draw()}
function zCount(){const r=ZN[G.node];if(!r)return;G.zc=G.zc||{};G.zc[r.z]=(G.zc[r.z]||0)+1}
async function zEvent(){if(!zStay())return false;const r=ZN[G.node],Z=ZONES[r.z];if(!zEvPending(r.z)||RNG()>=ZEVP)return false;await enterNode(Z.ev);return true}
/* ---- 警戒（PROPOSAL_MAP 第十節，主人 2026-11-16 04:29 同意）：每個區域各自計算 0～10。
   3 有動靜（只有提示）／6 被盯上（下一個動作來一小波：那個區域陣營 1～2 隻普通敵人）／10 驚動（菁英一隻＋依人數加隨從）。
   強敵打完警戒回到 3，這次停留標成「已驚動」不再累積；離開兩小時以上才重新累積。離開區域時記下數字，回來時 −2，每離開一小時再 −1。 */
// v0.40.0 警戒跟著整個區域走：首次旅館的每一層樓都算同一個區域，換樓層不會清掉（主人 2026-11-20）
const alZ=L=>ROUTE[L]?(ROUTE[L].az||L):L;
function ALV(){G.zal=G.zal||{};const k=alZ(G.lv);return G.zal[k]||(G.zal[k]={})}
const zDepth=()=>{const Z=G&&(ZONES[G.lv]||ROUTE[G.lv]);return Z?Z.d:0};
function zSwap(a,b){a=alZ(a);b=alZ(b);if(a===b)return;G.zal=G.zal||{};const A=G.zal[a]||(G.zal[a]={});A.v=G.alarm||0;A.t=G.clock||0;
  const B=G.zal[b]||(G.zal[b]={});let v=B.v||0;if(B.t!=null){const away=(G.clock||0)-B.t;v=Math.max(0,v-2-Math.floor(away/60));if(away>=120){B.roused=0;B.big=0;B.rn=0;B.w6=0;B.qh=0}}
  if(v<3)B.w3=0;G.alarm=v}
// 最後一波打完或逃走：警戒清成 0，這一帶可以重新累積（6 的小波一個區域一次，不重來）
function alarmClear(){G.alarm=0;Object.assign(ALV(),{big:0,w3:0,w6:1,roused:0})}
function zFac(){const c={};for(const t of dayPool())c[FOES[t].fac]=(c[FOES[t].fac]||0)+1;return Object.keys(c).sort((a,b)=>c[b]-c[a])[0]||'inf'}
const ZELITE={inf:'devourer',hum:'collector',acru:'acru_captain'};
function zFoes(f){const el=ZELITE[f];const pp=dayPool().filter(t=>FOES[t].fac===f&&t!==el&&!ELITE.includes(t));return pp.length?pp:[f==='acru'?'acru_trooper':f==='hum'?'cutter':'infected']}
function smallWave(){const f=zFac(),pp=zFoes(f),n=rnd(1,2);return {n,mode:'ambush',noElite:1,types:Array.from({length:n},()=>pick(pp))}}
// v0.25.0：感染者區域的強敵從當時已開放的巨噬者／獵食者／收割者抽一隻（旅館等第一章區域只出巨噬者）
function zBoss(f){if(f!=='inf')return ZELITE[f];const c=['devourer'];if((LV[G.lv]||{}).ch===2){if(dayN()>=5)c.push('predator');if(wStage()>=3)c.push('harvester')}return pick(c)}
function bigWave(){const f=zFac(),pp=zFoes(f),k=Math.ceil(Math.max(1,able().length)/2);return {n:1+k,mode:'ambush',types:[zBoss(f),...Array.from({length:k},()=>pick(pp))]}}
const ZWARN=['遠處傳來東西被撞倒的聲音，然後又安靜了。聲音已經傳出去了。','附近有腳步聲停了下來，好像在聽。','某個地方有東西在動，越來越近，又停住了。'];
const ZSMALL={inf:'拖行聲越來越快。有東西循著聲音找過來了。',hum:'壓低的說話聲和腳步聲靠了過來。有人聽見你們了。',acru:'轉角傳來對講機的雜訊，接著是靴子踩在地上的聲音。'};
const ZBIG={inf:'四面八方都是拖行聲和喘氣聲。你們把這一帶整個驚動了。',hum:'有人吹了一聲口哨，接著是好幾個人的腳步聲。他們是衝著你們來的。',acru:'好幾支手電筒同時照了過來。有人在對講機裡報了你們的位置。'};

/* ================= v0.33.0 訪客妲爾：察覺的說法、靈界的橋樑 =================
   主人 2026-11-18：察覺只換說法；靈界的橋樑擲感知 12，成功時「祂」指出這個地點裡去過的休息點，
   選項多一個「跟著『祂』的指引走」：時間減半、不抽隨機事件與意外、不檢查警戒；走到才算用掉，冷卻兩天（遊戲時間）。
   失敗不算用掉，到下一步（下一次進節點）才能再試；首領的地方（LV.boss）不能用。
   只帶去「去過的」休息點：直接帶到沒去過的地方會跳過那段劇情和門鎖檢定。 */
const DAR_PRE=['……這個孩子跟我說……','……這位先生跟我說……','……這位女士跟我說……'];
const darSay=t=>pick(DAR_PRE)+String(t).replace(/。$/,'')+'……';
const DAR_CD=2*1440;
const isRestNode=id=>{const nd=N[id];return !!nd&&!nd.ev&&(!!nd.rest||(nd.c||[]).some(c=>{const r=c.ok&&c.ok.r;return !!r&&!!(r.rest||r.sleep)}))};
let RESTN=null;
const restNodes=()=>RESTN||(RESTN=Object.keys(N).filter(isRestNode));
// v0.39.0 單向路線：只指同一段路上去過的休息點（不帶回走過的地點）
const darLoc=L=>ZONES[L]?'z:'+ZONES[L].loc:'l:'+L;
// v0.40.0 惡值太高：需要信任的選項多一關統帥檢定（本來就要檢定的難度 +3）。複本要固定，usedKey 才找得到
const TRUSTC=new WeakMap();
function trustCh(cs){if(!G||!evilTeam())return cs;return cs.map(c=>{if(!c.trust)return c;let x=TRUSTC.get(c);if(x)return x;
  x=c.k?Object.assign({},c,{d:c.d+3}):Object.assign({},c,{k:'CHA',neg:1,d:14,s:'統帥檢定',ng:{t:'對方看了你們很久，最後搖了搖頭。「我聽說過你們。」',stay:1}});
  TRUSTC.set(c,x);return x})}
function darCh(cs){if(!G||!G.dar||G.dar.node!==G.node||G.ev!=null||!N[G.dar.to])return cs;
  return cs.concat([{l:'跟著「祂」的指引走',s:`……往${N[G.dar.to].n}……`,go:G.dar.to,t:'q',tf:()=>rnd(30,60),kind:'移動',darGo:1,id:'$dar'}])}
async function darBridge(p){
  if(!p||p.kind!=='dar'||G.fight||G.over||G.phase!=='node'||G.ev!=null||p.down||p.dead||p.mad)return false;
  const say=t=>out(`${esc(p.name)}：「${t}」`,'sys');
  if(G.dar&&G.dar.node===G.node){say('……路……已經指給你們了……');return false}
  if((p.darCd||0)>(G.clock||0)){say('……『祂』還沒有回應……');return false}
  if(p.darFail&&p.darFail===G.audioVisit){say('……現在……聽不見……');return false}
  if((LV[G.lv]||{}).boss){say('……這裡……『祂』不肯過來……');return false}
  if(isRestNode(G.node)){say('……這裡……已經很安全了……');return false}
  out(`${esc(p.name)}閉上眼睛，像是在聽什麼人說話。`,'sys');
  const r=await check(p,'PER',12,'靈界的橋樑');
  if(!r.ok){p.darFail=G.audioVisit;say('……太吵了……聽不清楚……');push();draw();return true}
  const loc=darLoc(G.lv),all=restNodes().filter(id=>id!==G.node&&darLoc(N[id].L)===loc);
  const been=all.filter(id=>G.flags['v_'+id]);
  if(!all.length){say('……這附近……沒有……');push();draw();return true}
  if(!been.length){say('……有一個地方……可是……現在還過不去……');push();draw();return true}
  const to=been.find(id=>N[id].L===G.lv)||been[0];
  G.dar={pid:p.pid,node:G.node,to};
  say('……『祂』……在看著我們……');out(`「祂」指的方向，是${N[to].n}。`,'good');
  push();draw();return true}
function darArrive(id){const d=G.dar;G.dar=null;if(!d||d.to!==id)return;const p=P(d.pid);if(!p)return;
  p.darCd=(G.clock||0)+DAR_CD;out(`一路上什麼都沒有遇到，安靜得不太自然。${esc(p.name)}輕輕說了一聲：「……謝謝……」`,'good')}

/* ================= v0.59.0 選擇卡引擎（主人 2026-11-24 定案，Claude 專案 zerocase/PLAN_CHOICE_CARDS.md 第一、二節） =================
   只套用在 ROUTE 上標 v2:1 的地點（目前只有旅館三樓 A）；還沒轉換的地點照舊。
   tb：選項的結果表 [{g:'good'|'mid'|'bad',w:權重,t,r,p,go,fight,win…}]，格式和 ok 一樣，取代 ok／ng。
   blu：藍色選項 {job,tr,item,need,any}，同一個人要全部符合；不符合看不到；多人只讓符合的人擲。
   sign.w：有人告知這個徵兆時，結果表權重照它調整（例 {bad:.5}）。luck:1＝純看運氣（測試檢查每層最多 2 個）。
   抽牌格：ROUTE.seq 裡 slot:1 的節點；ROUTE.slots:[最少,最多] 這一局開幾格（種子決定，G.dk.on）。
   牌庫：節點寫 deck:'A'（本層）或 deck:'hotel'（通用）、w 權重（可以是函式）、dcond 條件 {need,hide,d0,d1,stg,fn}、cc:1＝條件牌。
   路況：ROUTE.road:[{id,p}]，進這個地點時照種子寫成旗標 rd_<id>（1／0）。LV.x.tbMul：地點或世界狀態的權重修正。 */
const isV2=L=>!!(L&&ROUTE[L]&&ROUTE[L].v2);
const CKIND={cross:'十字路口',nightmare:'惡夢',clue:'線索',rest:'喘息'};
function bluWho(b){if(!b||!G)return [];if(Array.isArray(b))return [...new Set(b.flatMap(bluWho))];/* 陣列＝任一組條件 */if(b.need&&!flagOk(b.need))return [];
  const js=b.job?[].concat(b.job):null,ts=b.tr?[].concat(b.tr):null,its=b.item?[].concat(b.item):null;
  return able().filter(p=>(!js||js.includes(p.kind))&&(!ts||ts.some(t=>tr(p,t)||(t==='nightowl'&&hasNightowl(p))))&&(!its||(b.any?its.some(k=>hasI(p,k)):its.every(k=>hasI(p,k)))))}
const TBG=['good','mid','bad'];
function tbW(c,i){const m=(LV[G.lv]||{}).tbMul;const mul=(typeof m==='function'?m():m)||{};
  const told=i!=null&&G.told&&G.told[i]&&c.sign&&c.sign.w||{};
  return c.tb.map(r=>(r.need&&!flagOk(r.need))||(r.hide&&flagOk(r.hide))?0:(r.w==null?1:r.w)*(mul[r.g]==null?1:mul[r.g])*(told[r.g]==null?1:told[r.g]))}
function pickRes(c,j,i){const tb=c.tb,w=tbW(c,i);const ids=tb.map((r,k)=>k).filter(k=>w[k]>0);if(!ids.length)return tb[0];
  const has=g=>ids.some(k=>tb[k].g===g),top=g=>ids.filter(k=>tb[k].g===g).reduce((a,b)=>w[b]>w[a]?b:a);
  if(j==='crit')return tb[top(TBG.find(has))];
  if(j==='fumble')return tb[top([...TBG].reverse().find(has))];
  let pool=ids;
  if(j==='ok'){pool=ids.filter(k=>tb[k].g!=='bad');if(!pool.length)pool=ids}
  else if(j==='fail'){pool=ids.filter(k=>tb[k].g!=='good');if(!pool.length)pool=ids}
  let x=pool.reduce((a,k)=>a+w[k],0)*RNG();for(const k of pool){x-=w[k];if(x<0)return tb[k]}return tb[pool[pool.length-1]]}
// 開局種子決定的東西（開哪幾格、路況）用另一條亂數，跟按選項的順序無關
function subRng(s){s=s>>>0;return ()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}}
function dkSt(){const D=G.dk||(G.dk={});D.on=D.on||{};D.seen=D.seen||[];D.cc=D.cc||{};if(D.ret===undefined)D.ret=null;return D}
function dkPrep(L){const R=L&&ROUTE[L];if(!G||!R||(!R.slots&&!R.road))return;const D=dkSt();if(D.on[L])return;
  const rg=subRng(seedKey(G.sd||0,'prep',L));const sl=R.seq.filter(id=>N[id]&&N[id].slot);let on=sl.slice();
  if(R.slots){const [a,b]=R.slots;const k=Math.min(sl.length,a+Math.floor(rg()*(b-a+1)));while(on.length>k)on.splice(Math.floor(rg()*on.length),1)}
  D.on[L]=on;for(const x of R.road||[])if(G.flags['rd_'+x.id]==null)G.flags['rd_'+x.id]=rg()<x.p?1:0}
function dkOn(id){const nd=N[id];if(!nd||!nd.slot||!G)return false;dkPrep(nd.L);return (dkSt().on[nd.L]||[]).includes(id)}
let DKL=null;const dkList=k=>((DKL||(DKL=Object.keys(N).reduce((o,id)=>{const d=N[id].deck;if(d)(o[d]=o[d]||[]).push(id);return o},{})))[k]||[]);
function dkOk(n){const c=n.dcond;if(!c)return true;if(c.need&&!flagOk(c.need))return false;if(c.hide&&flagOk(c.hide))return false;
  if(c.d0&&dayN()<c.d0)return false;if(c.d1&&dayN()>c.d1)return false;if(c.stg&&!c.stg.includes(hotelStage()))return false;if(c.fn&&!c.fn())return false;return true}
const dkW=id=>{const w=N[id].w;const v=typeof w==='function'?w():w;return v==null?(N[id].cc?3:1):v};
// 抽法：本層「條件成立、這一局沒出過」的先抽，本層一般牌抽乾才從通用補；條件牌成立才插進來，一層最多 2 張
function dkDraw(sid){const L=N[sid].L,D=dkSt();const R=ROUTE[L]||{};
  const ok=id=>!D.seen.includes(id)&&dkOk(N[id]);
  const loc=dkList(L).filter(ok),norm=loc.filter(id=>!N[id].cc),cond=(D.cc[L]||0)<2?loc.filter(id=>N[id].cc):[];
  let pool=norm.concat(cond);if(!norm.length&&R.deck)pool=dkList(R.deck).filter(id=>ok(id)&&!N[id].cc).concat(cond);
  if(!pool.length)return null;
  const ws=pool.map(dkW),tot=ws.reduce((a,b)=>a+b,0);let x=tot*RNG(),id=pool[pool.length-1];for(let k=0;k<pool.length;k++){x-=ws[k];if(x<0){id=pool[k];break}}
  D.seen.push(id);if(N[id].cc)D.cc[L]=(D.cc[L]||0)+1;N[id].L=L;/* 通用牌跟著抽到它的地點 */return id}
function exploreSense(p){
  if(!p||!teamHere(p)||p.dead||p.down||p.mad||G.fight||G.over||!skLeft(p,'sense'))return false;
  skUse(p,'sense');const b=G.alarm||0;if(b>0){G.alarm=b-1;if(G.alarm<3)ALV().w3=0}
  G.senseLv=G.levels;makeHints();snd('step',.5);
  out(`${MP()?nm(p):'你'}：<b>凝神察看</b>　屏住呼吸，細聽四周的腳步與刮擦聲。${b>0?`警戒降到 ${G.alarm}／10；`:''}這一帶的動靜已經摸清，下一場一般遭遇將能搶先出手。`,'good',true);
  push();draw();return true}
async function exploreSearch(p){
  if(!p||!teamHere(p)||p.dead||p.down||p.mad||G.fight||G.over||!skLeft(p,'search'))return false;
  skUse(p,'search');if(await passTime(10))return true;
  const mats=Object.keys(ITEMS).filter(k=>ITEMS[k].t==='mat'&&!['deadlight','sewing','fuse'].includes(k));
  const got=[],k1=RNG()<.35?'bandage':pick(mats);addI(p,k1,1);got.push(itemTag(ITEMS[k1].n));
  if(RNG()<.55){if(RNG()<.5){const v=rnd(2,4);p.usd=(p.usd||0)+v;got.push(itemTag(`$${v}`))}else{const k2=pick(mats);addI(p,k2,1);got.push(itemTag(ITEMS[k2].n))}}
  snd('rummage',.7,1100);out(`${MP()?nm(p):'你'}：<b>翻箱倒櫃</b>　翻開角落的雜物與夾層，找出了　${got.join('')}。`,'good',true);
  push();draw();return true}
/* ---- v0.60.0 選路翻牌（主人 2026-11-24 選 A，Claude 專案 zerocase/PROPOSAL_FORK_CARDS.md 第二節） ----
   抽牌格標 fork:1：先翻 2～5 張牌庫卡給玩家選路（線索＝卡的 peek，感知夠多看到 peek2），選了才進那張卡。
   張數：基本 3～4（這一格的子種子）；有手電筒、夜貓子或被動感知 14 以上 +1；警戒 6 以上 −1。
   分段：格子和牌庫卡標 seg（w／m／e），只翻同一段的卡，沒標的通用卡哪一段都能出現。
   沒被選的放回牌庫，下一格不出現（G.dk.skip）；條件牌一格最多 1 張、一層最多出現 2 張；翻出來的記在 G.dk.fk，讀檔回來一樣。 */
/* v0.61.0（主人 2026-11-24 05:15 選 A：分支再收束）：只有路口（fork:1）讓玩家選，2～3 條路；其他格子照順序自動抽一張（同一段），不用選 */
function dkForkN(){let k=2+Math.floor(subRng(seedKey(G.sd||0,'forkn',G.dk&&G.dk.fkn||0))()*2);
  if(able().some(p=>hasI(p,'flashlight')||hasNightowl(p)||passPer(p)>=14))k++;if((G.alarm||0)>=6)k--;return Math.max(2,Math.min(3,k))}
function dkFork(sid,n,salt){const S=N[sid],L=S.L,D=dkSt(),R=ROUTE[L]||{};D.skip=D.skip||[];D.fc=D.fc||{};
  const rg=subRng(seedKey(G.sd||0,'fork',sid+(salt||'')));D.fkn=sid;const k=n||dkForkN();
  const ok=id=>!D.seen.includes(id)&&!D.skip.includes(id)&&(!N[id].seg||N[id].seg===S.seg)&&dkOk(N[id]);
  const pick=(pool,n)=>{pool=pool.slice();const o=[];while(o.length<n&&pool.length){const ws=pool.map(dkW),tot=ws.reduce((a,b)=>a+b,0);let x=tot*rg(),j=pool.length-1;for(let q=0;q<pool.length;q++){x-=ws[q];if(x<0){j=q;break}}o.push(pool.splice(j,1)[0])}return o};
  const loc=dkList(L).filter(ok),cond=(D.cc[L]||0)<2?loc.filter(id=>N[id].cc):[];
  if(n===1){const o=pick(loc.filter(id=>!N[id].cc).concat(cond),1);const p2=o.length?o:R.deck?pick(dkList(R.deck).filter(id=>ok(id)&&!N[id].cc),1):[];if(p2[0]&&N[p2[0]].cc)D.cc[L]=(D.cc[L]||0)+1;D.fc[L]=(D.fc[L]||0)+1;return p2}/* 照順序自動抽：一般牌、條件牌一起照權重抽一張 */
  let cc=[];if(cond.length){const c=pick(cond,1)[0];if(rg()<Math.min(1,dkW(c)/3))cc=[c]}
  let got=pick(loc.filter(id=>!N[id].cc),k-cc.length);
  if(got.length+cc.length<k&&R.deck)got=got.concat(pick(dkList(R.deck).filter(id=>ok(id)&&!N[id].cc&&!got.includes(id)),k-cc.length-got.length));
  if(cc.length){got.splice(Math.floor(rg()*(got.length+1)),0,cc[0]);D.cc[L]=(D.cc[L]||0)+1}
  D.fc[L]=(D.fc[L]||0)+1;if(!n)D.fk=got.length?{id:sid,o:got}:null;return got}
// 選路卡的選項：每條路一個，【選路】，時間算移動；同一組翻牌回傳同一個陣列（「做過了」、投票靠索引）
const FKC={};
function forkCs(sid){const F=G&&G.dk&&G.dk.fk;if(!F||F.id!==sid)return [];const key=sid+'|'+F.o.join();if(FKC[key])return FKC[key];
  return FKC[key]=F.o.map(id=>{const n=N[id],pk=typeof n.peek==='function'?n.peek():n.peek;const c={t:'mv',kind:'選路',l:pk||n.n,go:id,fork:1,id:'>'+id};if(n.peek2)c.sign={t:n.peek2.t,dc:n.peek2.dc||12};return c})}
function forkTake(sid,id,others){const D=dkSt();D.seen.push(id);D.skip=others||[];D.ret=N[sid].next;N[id].L=N[sid].L;D.fk=null}
function forkPick(c){const F=dkSt().fk;forkTake(G.node,c.go,F?F.o.filter(x=>x!==c.go):[])}
/* ---- v0.60.0 開場不固定（PROPOSAL_FORK_CARDS 第八節）：301 房間卡最多 3 張，開場事件什麼時候來、來哪一張照種子 ----
   房間卡（op:1）的動作標 opk，做完記 op_<opk>、換下一張房間卡；開門出去（opout）從第 2 張起才看得到；第 3 件做完一定出去。
   G.op＝{n 做了幾件, ev 第幾件之後來（0＝不來）, k 哪一張, done}；開場事件卡標 opev:1，做完回房間（或出門）。 */
/* ---- v0.62.0 四個基本行動（主人 2026-11-24 11:29「開始做」；參考狐霖的後室 RPG；Claude 專案 zerocase/PROPOSAL_BASIC_ACTIONS.md） ----
   三樓走廊是一張常駐的行動卡（hub:1）：往前走／觀察四周／搜索這裡／找空房休息。只有往前走會推進（G.ex.p，玩家看不到數字）。
   往前走：從這一段的牌庫抽一張事件（有時一段很安靜）；p＝6 是 310 老夫妻、8 是轉角的馬可、12 是出口。事件、錨點做完回到走廊。
   觀察四周（感知 11，手電筒或夜貓子不用擲）：先看到下一張的線索；看到了可以「繞開，從另一邊走」，換一張不知道的。
   觀察、搜索、休息每個位置各一次，往前走之後重來；都會花時間。 */
const EXS=p=>p<=3?'w':p<=7?'m':'e',EXANC={6:'A4f',8:'A6d',12:'A6'};
function exSt(){if(!G.ex)G.ex={p:0,fresh:1,nx:null,quiet:0};return G.ex}
function exDraw(seg){const X=exSt();return dkFork('AX'+seg,1,'#'+X.p+'.'+(X.d||0))[0]||null}
function exNext(c,res){const X=exSt(),D=dkSt(),a=c.exa,okd=!c.k||res===c.ok;
  if(a==='look'){G.flags.ex_look=1;X.fresh=0;if(okd){if(EXANC[X.p+1])G.flags.ex_anc=1;else{X.nx=X.nx||exDraw(EXS(X.p+1));if(X.nx)G.flags.ex_seen=1}}return 'AH'}
  if(a==='search'){G.flags.ex_srch=1;X.fresh=0;return 'AS'+EXS(X.p)}
  if(a==='rest'){G.flags.ex_rest=1;X.fresh=0;return 'AH'}
  let skip=[];if(a==='detour'&&X.nx){skip=[X.nx];X.nx=null;X.d=(X.d||0)+1}
  for(const k of ['ex_look','ex_seen','ex_srch','ex_rest','ex_anc'])delete G.flags[k];
  X.p++;X.fresh=1;X.quiet=0;if(EXANC[X.p]){X.nx=null;return EXANC[X.p]}
  let id=X.nx;X.nx=null;
  if(!id){if(X.p>1&&!skip.length&&subRng(seedKey(G.sd||0,'quiet',X.p))()<.2){X.quiet=1;return 'AH'}D.skip=skip;id=exDraw(EXS(X.p))}
  if(!id){X.quiet=1;return 'AH'}
  forkTake('AX'+EXS(X.p),id,skip);D.ret='AH';return id}
const OPEV=['A2','AO2','AO3','AO4','AO5'];
function opSt(){if(!G.op){const rg=subRng(seedKey(G.sd||0,'open','A'));const a=rg(),b=rg();G.op={n:0,ev:a<.3?1:a<.65?2:a<.85?3:0,k:Math.min(4,Math.floor(b*5)),done:0}}return G.op}
/* v0.63.1（主人 2026-11-24 17:46）：301 也改成情境探索。房間是一串會變的情境：醒來（A1）→ 窗邊（A1w）／書桌旁（A1m）／門邊（A1d）→ 準備出去（A1z）；
   選項標 opgo＝下一個情境，選了就換卡，不回到剩下的動作清單。開場事件照種子插在第 1 個（ev 1）或第 2 個選擇（ev 2、3）之後，打斷原本要去的情境，結束後接回去（G.op.nx）。 */
function opNext(c){const nd=N[G.node];if(!G.op&&nd.opev)G.op={n:3,ev:0,k:0,done:1};/* 舊存檔停在撞門那張：做完直接出門 */const o=opSt(),out=N.A1.next;
  if(c.opout)return out;
  if(nd.opev){const nx=o.nx||(o.n>=3?'OUT':'A1z');o.nx=null;return nx==='OUT'?out:nx}
  const nx=c.opgo||'OUT';o.n++;G.flags.op_any=1;
  if(!o.done&&o.ev&&Math.min(2,o.ev)===o.n&&nx!=='OUT'){o.done=1;o.nx=nx;return OPEV[o.k]}
  return nx==='OUT'?out:nx}
/* ---- v0.63.0 情境探索（主人 2026-11-24 與 GPT 討論定案，ZEROCASE_HOTEL_EXPLORATION_SPEC；第一階段只有首次旅館三樓） ----
   取消 v0.62.0 的常駐四個基本行動（AH）。每次有效選擇結算後，原卡所有選項關閉，直接進下一個情境。
   地理固定：301 → 西段（301～306）→ 轉角（305 前）→ 中段（307～310）→ 防火門 → 東段 → 走廊盡頭的出口（A6）。
   每局不同：每一段裡的隨機情境張數、順序、哪幾張、未知客房（AU）裡有什麼，都照種子；固定房號的劇情只在自己那一段。
   G.xp＝{q 這一層的路線表, k 走到第幾格, seg 現在哪一段, ne 東段走過幾張, seen 這一局出過的, rm 現在這扇門, rooms, dq 搜索深挖, cc 條件牌張數}
   路線表的格子：卡片代號（固定）、'R'（從這一段的牌庫抽一張）、'?代號'（條件成立才出現）、'@段'（換段，印一段走路的描寫）。
   下一張在真的走進去（enterNode('AN')）時才決定：戰鬥、警戒波次打完，照當下的狀態重新判斷。 */
/* v0.64.0（主人 2026-11-24 20:52）：三樓專屬的地理、節點、出口條件、牌庫設定搬進 XPL.A，其他樓層和之後的地點共用同一套引擎。
   XPL[地點]＝{mark 記號節點, aq 繼續翻的節點, ex 出口卡（不套情境探索）, skip 不套的卡, last 走到底的那張, cnt 計數的段落,
     plan(rg,X) 路線表, cond(id,rg,X) 條件卡成立嗎, draw(seg,rg,X) 抽一張（沒寫就照 deck 抽）, deck 牌庫, segIn(X,t) 換段的描寫, ch(X) 依地理多出來的選項, run 不再停留跳到哪一張}
   三樓的設定原樣搬過來，同一個種子走出來的路線、遇到的卡都和 v0.63.1 一樣（tests/explore.test.cjs、tests/hotel-xp.test.cjs）。 */
/* 地點設定 XPL 寫在 story4.js（三樓在「v0.64.0 共用情境探索：三樓設定」）；這裡只有共用的引擎 */
const xpL=()=>G&&XPL[G.lv]?G.lv:null;
const xpOn=()=>{const L=xpL(),C=L&&XPL[L];return !!(C&&G.ev==null&&N[G.node]&&!N[G.node].op&&!C.ex.includes(G.node)&&!(C.skip||[]).includes(G.node))};
function xpSt(L){L=L||G.lv;const C=XPL[L];if(!C)return G.xp;
  if(!G.xp||(G.xp.L||'A')!==L){G.xp={k:0,seg:null,ne:0,seen:[],rooms:{},cc:0};if(L!=='A')G.xp.L=L}/* 三樓的狀態和 v0.63.1 一樣（不加 L）；換到別的樓層才重新開一份 */
  const X=G.xp;if(!X.q){X.q=xpPlan(X);if(L!=='A')xpResume(X)}
  return X}
// 剛走進這一層，或是讀進舊存檔（v0.63.1 以前停在二樓以下）：路線表上已經走過的卡（v_ 旗標）算看過，接在最後走過的那一張後面
function xpResume(X){let p=-1;X.q.forEach((t,i)=>{const id=t[0]==='?'?t.slice(1):t;if(N[id]&&G.flags['v_'+id]){p=i;if(!X.seen.includes(id))X.seen.push(id)}});
  if(p>=0){X.k=p+1;for(let i=p;i>=0;i--)if(X.q[i][0]==='@'){X.seg=X.q[i].slice(1);break}}
  return X}
function xpPlan(X){const L=X.L||'A';return XPL[L].plan(subRng(seedKey(G.sd||0,'xplan',L)),X)}
function xpCond(id){const X=G.xp,C=XPL[X.L||'A'];const rg=subRng(seedKey(G.sd||0,'xpc',id));
  if(X.seen.includes(id))return false;return C.cond?C.cond(id,rg,X):true}
function xpDraw(seg){const X=G.xp,L=X.L||'A',C=XPL[L],rg=subRng(seedKey(G.sd||0,'xpd',L==='A'?X.k:L+X.k));
  if(C.draw)return C.draw(seg,rg,X);
  const ok=id=>!X.seen.includes(id)&&(!N[id].seg||[].concat(N[id].seg).includes(seg))&&dkOk(N[id])&&(!N[id].cc||X.cc<2);
  const pool=dkList(C.deck).filter(ok);if(!pool.length)return null;
  const ws=pool.map(dkW),tot=ws.reduce((a,b)=>a+b,0);let x=tot*rg(),id=pool[pool.length-1];for(let i=0;i<pool.length;i++){x-=ws[i];if(x<0){id=pool[i];break}}
  X.seen.push(id);if(N[id].cc)X.cc++;return id}
// 走進下一個情境：路線表往前走到第一張成立的卡；沒有合格的情境就照地理走到下一段，最後一定到出口
function xpGen(L){const X=xpSt(L),C=XPL[X.L||'A'];
  for(let n=0;n<60&&X.k<X.q.length;n++){const t=X.q[X.k++];
   if(t[0]==='@'){X.seg=t.slice(1);const s=C.segIn?C.segIn(X,t):C.segt&&C.segt[X.seg];if(s)out(s,'',true);continue}
   if(t==='R'){const d=xpDraw(X.seg);if(d){if(X.seg===C.cnt)X.ne++;return d}continue}
   if(t[0]==='#'){if(C.gate&&!C.gate(t.slice(1),X)){while(X.k<X.q.length&&X.q[X.k]!=='/')X.k++;X.k++}continue}/* 「#名稱」到「/」是一段只在條件成立時才走的路（例：從員工樓梯下來的人，才從員工通道繞到前場） */
   if(t==='/')continue;
   const id=t[0]==='?'?t.slice(1):t;if(t[0]==='?'&&!xpCond(id))continue;if(X.seen.includes(id))continue;if(N[id].cond&&!flagOk(N[id].cond))continue;
   X.seen.push(id);if(X.seg===C.cnt&&id!==C.last)X.ne++;return id}
  return C.last}
// 從別的地方直接走進路線表上的卡（樓梯、窗戶、選項的 go）：接在那張卡後面，前面沒走過的跳過
function xpSync(id,load){const nd=N[id],C=nd&&XPL[nd.L];if(!C||C.ex.includes(id)&&!load)return;const X=load?G.xp:xpSt(nd.L);if(!X||!X.q)return;
  const at=t=>t===id||t==='?'+id;if(X.k>0&&at(X.q[X.k-1]))return;/* 剛才就是照路線表走進來的 */
  let p=-1;for(let i=X.k;i<X.q.length;i++)if(at(X.q[i])){p=i;break}if(p<0)return;
  X.k=p+1;for(let i=p;i>=0;i--)if(X.q[i][0]==='@'){X.seg=X.q[i].slice(1);break}if(!X.seen.includes(id))X.seen.push(id)}
// 搜索深挖：快速翻完，這張卡如果還有仔細翻的地方，換一張新的卡（繼續深入／帶著所得離開），原卡不再出現
const xpDeepSrc=id=>(N[id]&&N[id].c||[]).filter(c=>c.t==='sd'&&!c._hid&&visible(c));
function xpTook(res){const r=(res&&res.r)||{};return {items:Object.assign({},r.items||{}),gear:r.gear||null,usd:r.usd||0}}
function xpDeepRes(res){const T=G.xp&&G.xp.dq&&G.xp.dq.took;if(!T||!res||!res.r)return res;const r=Object.assign({},res.r);let cut=0;
  if(r.items){const it=Object.assign({},r.items);for(const [k,q] of Object.entries(T.items))if(it[k]){const x=Math.min(q,it[k]);it[k]-=x;cut+=x;if(it[k]<=0)delete it[k]}if(Object.keys(it).length)r.items=it;else delete r.items}
  if(T.gear&&r.gear===T.gear){delete r.gear;delete r.mag;cut++}if(T.usd&&r.usd){r.usd=Math.max(0,r.usd-T.usd);if(!r.usd)delete r.usd;cut++}
  return Object.assign({},res,{r,t:res.t+(cut?'\n\n剛才已經拿走的，這次沒有再算進去。':'')})}
function xpNext(c,res){const X=xpSt();const C=XPL[X.L||'A'];const a=c.xpa;if(c.xpx==='run'||c===XP_RUN)xpRun();
  if(a==='listen'){X.rm.heard=res===c.ok?2:1;return 'AUl'}
  if(a==='in'){if(X.rm.lk&&X.rm.k==='empty')G.flags.xp_lk=1;else delete G.flags.xp_lk;return X.rm.k==='surv'?'AUs':'AUe'}
  if(c.t==='sq'&&res&&!res.fight&&!res.go&&res.g!=='bad'&&!XP_SOLO){const d=xpDeepSrc(G.node);if(d.length){X.dq={from:G.node,took:xpTook(res)};return C.aq}}
  if(G.node===C.aq)X.dq=null;
  return C.mark}
function xpCh(cs){if(!xpOn()||!G.xp||!G.xp.q||(G.xp.L||'A')!==G.lv||N[G.node].hub)return cs;const C=XPL[G.lv];const o=C.ch?C.ch(G.xp):[];
  return o.length?cs.concat(o):cs}
function xpRun(){const X=xpSt(),C=XPL[X.L||'A'];const to=C.run||C.last;const i=X.q.indexOf(to);if(i>=0)X.k=i}
/* ---- 多人：同一個場景裡分頭做（spec 第 9 節）。卡片標 split:1，選項標 solo:1（各自做）與 spot（同一個地方只能一個人）。
   沒標 solo 的選項（離開、躲起來）照全隊投票。全員送出後：各自做的依隊伍順序結算，時間只算最長的那一件；
   有人選了全隊的選項就照多數決，沒有的話一起往下一個情境。中途打起來，還沒輪到的人不算做過。 */
let XP_SOLO=0;
const xpSplit=()=>!!(MP()&&G&&G.ev==null&&N[G.node]&&N[G.node].split);
function xpSoloOk(pid,i){const cs=choices(),c=cs[i];if(!c||!c.solo)return true;const p=P(pid);if(c.blu||reqList(c).length){if(!rollEl(c).includes(p))return false}
  for(const [q,j] of Object.entries(G.votes||{}))if(q!==pid&&cs[j]&&cs[j].solo&&cs[j].spot===c.spot)return false;return true}
async function xpSplitResolve(){const cs=choices();const vs=voters().filter(p=>G.votes[p.pid]!=null);
  const solo=G.players.filter(p=>vs.includes(p)&&cs[G.votes[p.pid]].solo&&!p.down);const grp={};for(const p of vs)if(!cs[G.votes[p.pid]].solo)grp[p.pid]=G.votes[p.pid];
  const mx=Math.max(0,...solo.map(p=>tMin(cs[G.votes[p.pid]])));
  if(solo.length){out(`大家分頭動手：${solo.map(p=>`${nm(p)}${cs[G.votes[p.pid]].l}`).join('；')}。`,'sys',true);if(await passTime(mx))return}
  XP_SOLO=1;try{for(const p of solo){const i=G.votes[p.pid],c=cs[i];reseed(G.stp||0,G.node,'',i,p.pid);out(`<span class="me">▸ ${c.l}</span><small class="who">　${esc(p.name)}</small>`,'act',true);
    const r=c.k?await check(p,c.k,c.d,c.l,0):null;let res=c.tb?pickRes(c,r?(r.crit?'crit':r.fumble?'fumble':r.ok?'ok':'fail'):null,i):r?(r.ok?c.ok:c.ng):c.ok;const bad=c.tb?res.g==='bad':r?!r.ok:false;
    if(!res)continue;resultAudio(res);if(res.t)out(res.t,bad?'bad':'');await outcome(res,p);if(G.over)return;
    if(res.fight){XP_SOLO=0;G.after=xpNext(c,res);G.winR=res.win||null;await startFight(moreFoes(res.fight));return}}}finally{XP_SOLO=0}
  const g=Object.keys(grp).length?+tally(grp,[]):null;
  if(g!=null){const actor=vs.find(p=>grp[p.pid]===g)||ctl()[0];return doChoice(g,actor)}
  const nx=XPL[G.lv]?XPL[G.lv].mark:'AN';if(await alarmCheck(nx))return;return enterNode(nx)}
