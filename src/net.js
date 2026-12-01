/* ================= 連線 =================
   在 claude.ai 用 artifact 的 room 功能；在自己的網站（GitHub Pages）改用 Firebase 即時資料庫，介面相同（fbRoomApi）。房主 join('zc-房號')。
   房主 → 所有人：emit('ev') 送演出事件與狀態（過大就切塊）。
   隊友 → 房主：寫在自己的 presence.acts（最近 10 個指令，附流水號），房主依流水號處理。 */
const NET={late:{},hgT:null,room:null,r:null,code:null,hostPeer:null,acts:[],aseq:0,seen:{},need:{},buf:{},mid:0,lobby:[],started:0,offs:[],ready:false,build:null,needN:0};
let netReady=(async()=>{try{if(window.claude&&claude.use){NET.room=await claude.use('room');if(NET.room)NET.kind='claude'}}catch(e){NET.room=null}
  if(!NET.room&&/^https?:$/.test(location.protocol)){try{NET.F=await loadFb();NET.room=fbRoomApi(NET.F);NET.kind='fb'}catch(e){console.error(e);NET.room=null;NET.fbErr=1}}
  if(typeof onNetReady==='function')onNetReady();if(typeof acctInit==='function')acctInit();if(typeof gateAcct==='function')gateAcct()})();
/* ---- 自己的網站：Firebase 即時資料庫當房間 ----
   rooms/zc-房號/peers/<peer> = {p: presence 的 JSON, t}（斷線自動刪掉）
   rooms/zc-房號/ev/<push id> = {f: 送出的人, m, i, n, s: 切塊內容, t}（送出 60 秒後自己刪掉） */
const FB_CFG={apiKey:"AIzaSyAxQLM4vXURmfT8NPEit3p79EWyd17CJ0k",authDomain:"zerocase.firebaseapp.com",databaseURL:"https://zerocase-default-rtdb.asia-southeast1.firebasedatabase.app",projectId:"zerocase",appId:"1:383147688801:web:4de2a828aba58c6e433b20"};
async function loadFb(){if(window.__FBFAKE)return window.__FBFAKE;const B='https://www.gstatic.com/firebasejs/10.12.2/';
  const [a,d]=await Promise.all([import(B+'firebase-app.js'),import(B+'firebase-database.js')]);const app=a.initializeApp(FB_CFG);return Object.assign({db:d.getDatabase(app),app},d)}
function fbRoomApi(F){return {join:async name=>{
  const db=F.db,base='rooms/'+name,me='f'+Math.random().toString(36).slice(2,10);
  const pRef=F.ref(db,base+'/peers/'+me),eRef=F.ref(db,base+'/ev');
  let pres={},known=new Map(),closed=false;const evL={},peerL=[],offs=[];
  const fire=ch=>{for(const f of peerL)try{f(ch)}catch(e){console.error(e)}};
  await F.onDisconnect(pRef).remove();
  await F.set(pRef,{p:'{}',t:F.serverTimestamp()});
  const start=F.push(eRef).key;
  offs.push(F.onChildAdded(F.query(eRef,F.orderByKey(),F.startAfter(start)),snap=>{const v=snap.val();if(!v||closed||typeof v.s!=='string')return;const own=v.f===me;
    const msg={topic:'ev',data:{m:v.m,i:v.i,n:v.n,s:v.s},peer:v.f,isMe:own,sameTab:own};for(const f of evL.ev||[])try{f(msg)}catch(e){console.error(e)}}));
  offs.push(F.onValue(F.ref(db,base+'/peers'),snap=>{if(closed)return;const v=snap.val()||{};const now=new Map();
    for(const [id,x] of Object.entries(v)){let pr={};try{pr=JSON.parse(x.p)}catch(e){}now.set(id,{peer:id,isMe:id===me,sameTab:id===me,presence:pr})}
    const joined=[...now.keys()].filter(k=>!known.has(k)).map(k=>now.get(k)),left=[...known.keys()].filter(k=>!now.has(k)).map(k=>known.get(k));known=now;
    fire({peers:[...now.values()],joined,left,updated:[]})}));
  return {name,
    emit:async(topic,data)=>{const r=F.push(eRef);await F.set(r,{f:me,m:data.m,i:data.i,n:data.n,s:String(data.s),t:F.serverTimestamp()});setTimeout(()=>{F.remove(r).catch(()=>{})},60000)},
    on:(t,f)=>{(evL[t]=evL[t]||[]).push(f);return()=>{evL[t]=evL[t].filter(x=>x!==f)}},
    presence:async patch=>{pres=Object.assign({},pres,patch);await F.set(pRef,{p:JSON.stringify(pres),t:F.serverTimestamp()})},
    onPeers:f=>{peerL.push(f);setTimeout(()=>{if(known.size)f({peers:[...known.values()],joined:[...known.values()],left:[],updated:[]})},0);return()=>{const i=peerL.indexOf(f);if(i>=0)peerL.splice(i,1)}},
    leave:async()=>{closed=true;for(const o of offs)try{o()}catch(e){}await F.remove(pRef).catch(()=>{});await F.onDisconnect(pRef).cancel().catch(()=>{})}}}}}
/* ---- v0.28.0 帳號（主人 2026-11-17）：幽靈帳號＝存在這台裝置（原本的做法）；綁定 Google＝同一份存檔同步到 Firebase 的 saves/<uid>，換手機登入就能接著玩。
   只在自己的網站（NET.kind==='fb'）出現；Claude 連結版照舊只存在這台裝置。之後的帳號等級、解鎖都記在 zc5-meta，一起同步。
   本機 LS.set 這幾個鍵時標記 dirty，兩秒後上傳；沒網路時 dirty 留著，下次開遊戲再傳。 */
const SYNCK=['zc7-save','zc7-mpsave','zc5-meta','zc5-ui','zc9-build','zc8-avatar','zc5-pid'];
const ACCT={st:LS.get('zc-acct',{mode:'ghost'}),user:null,busy:0,ready:0,timer:null,ask:null,err:''};
const acctOn=()=>NET.kind==='fb'&&!!NET.F;
const acctSaveSt=()=>LS.set('zc-acct',ACCT.st);
function acctLocal(){const o={};for(const k of SYNCK){const v=localStorage.getItem(k);if(v!=null)o[k]=v}return o}
function acctSum(o){const g=k=>{try{return JSON.parse(o[k]||'null')}catch(e){return null}};const m=g('zc5-meta')||{},s=g('zc7-save');
  return `遊玩 ${m.runs||0} 次・通關 ${m.clears||0} 次・碎片 ${m.shards||0}${s&&s.G&&!s.G.over?`・單人存檔：${esc((s.G.players[0]||{}).name||'')}`:'・沒有單人存檔'}`}
async function acctAuthMod(){return window.__FBFAKE?window.__FBFAKE.A:await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js')}
async function acctAuth(){const A=await acctAuthMod();if(!ACCT.auth)ACCT.auth=A.getAuth(NET.F.app);return {A,auth:ACCT.auth}}
// 開遊戲時：連得上 Firebase 才有帳號功能；登入狀態由 Firebase 記住
async function acctInit(){if(!acctOn()||ACCT.ready)return;ACCT.ready=1;try{const {A,auth}=await acctAuth();
  A.onAuthStateChanged(auth,async u=>{ACCT.user=u||null;if(u){ACCT.st.mode='google';ACCT.st.uid=u.uid;ACCT.st.name=u.displayName||u.email||'Google 帳號';acctSaveSt();await acctPull(false)}else if(ACCT.st.mode==='google'){ACCT.st.mode='ghost';acctSaveSt()}acctRefresh()})}catch(e){console.error(e);ACCT.err='連不上登入服務。'}}
function acctRefresh(){if(typeof gateAcct==='function')gateAcct();if(typeof SCR!=='undefined'){if(SCR==='menu')showMenu();else if(SCR==='acct')showAcct()}}
// 本機有變動：記下來，兩秒後上傳
function acctDirty(k){if(!SYNCK.includes(k))return;if(ACCT.st.mode!=='google')return;ACCT.st.dirty=1;acctSaveSt();clearTimeout(ACCT.timer);ACCT.timer=setTimeout(()=>{acctPush().catch(e=>console.error(e))},2000)}
{const s0=LS.set,d0=LS.del;LS.set=function(k,v){s0.call(LS,k,v);if(k!=='zc-acct')acctDirty(k)};LS.del=function(k){d0.call(LS,k);acctDirty(k)}}
async function acctPush(){if(!ACCT.user||!acctOn())return false;const F=NET.F,t=Date.now();
  await F.set(F.ref(F.db,'saves/'+ACCT.user.uid),{k:acctLocal(),t});ACCT.st.dirty=0;ACCT.st.at=t;acctSaveSt();return true}
function acctApply(cloud){for(const k of SYNCK){const v=cloud.k&&cloud.k[k];if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v)}ACCT.st.dirty=0;ACCT.st.at=cloud.t||Date.now();acctSaveSt()}
// 拿雲端的：雲端比較新而且這台裝置沒有新的變動 → 直接換成雲端的（重新整理）；兩邊都有變動 → 問玩家
async function acctPull(fromLogin){if(!ACCT.user||!acctOn())return;const F=NET.F;let cloud=null;
  try{const snap=await F.get(F.ref(F.db,'saves/'+ACCT.user.uid));cloud=snap.exists()?snap.val():null}catch(e){console.error(e);ACCT.err='讀不到雲端存檔，先用這台裝置的。';return}
  const loc=acctLocal(),has=o=>!!(o&&(o['zc7-save']||o['zc7-mpsave']||(o['zc5-meta']&&(JSON.parse(o['zc5-meta']).runs||0)>0)));
  if(!cloud||!cloud.k){await acctPush();if(fromLogin)toast('已綁定 Google：這台裝置的進度上傳到雲端了。');return}
  const flat=o=>JSON.stringify(Object.keys(o||{}).sort().map(k=>[k,o[k]]));const same=flat(cloud.k)===flat(loc);
  if(same){ACCT.st.at=cloud.t;ACCT.st.dirty=0;acctSaveSt();return}
  if(!has(loc)||(!fromLogin&&!ACCT.st.dirty&&(cloud.t||0)>(ACCT.st.at||0))){acctApply(cloud);location.reload();return}
  if(!fromLogin&&ACCT.st.dirty&&(cloud.t||0)<=(ACCT.st.at||0)){await acctPush();return}
  ACCT.ask={cloud,loc};if(typeof gateAcct==='function')gateAcct();if(typeof showAcct==='function'&&typeof BOOTED!=='undefined'&&BOOTED)showAcct()}
async function acctLogin(){if(!acctOn()||ACCT.busy)return;ACCT.busy=1;ACCT.err='';acctRefresh();try{const {A,auth}=await acctAuth();const pv=new A.GoogleAuthProvider();
  try{await A.signInWithPopup(auth,pv)}catch(e){if(e&&/popup-blocked|operation-not-supported/.test(e.code||''))await A.signInWithRedirect(auth,pv);else throw e}
  ACCT.user=auth.currentUser;if(ACCT.user){ACCT.st={mode:'google',uid:ACCT.user.uid,name:ACCT.user.displayName||ACCT.user.email||'Google 帳號',at:ACCT.st.at||0,dirty:ACCT.st.dirty||0};acctSaveSt();await acctPull(true)}}
  catch(e){console.error(e);ACCT.err=e&&/popup-closed|cancelled/.test(e.code||'')?'登入視窗被關掉了。':'登入沒有成功，請再試一次。'}ACCT.busy=0;acctRefresh()}
async function acctLogout(){try{const {A,auth}=await acctAuth();await A.signOut(auth)}catch(e){console.error(e)}ACCT.user=null;ACCT.st={mode:'ghost'};acctSaveSt();toast('已登出。存檔留在這台裝置，之後登入同一個 Google 帳號就會接回來。');acctRefresh()}
async function acctChoose(w){const a=ACCT.ask;ACCT.ask=null;if(!a)return;if(w==='cloud'){acctApply(a.cloud);location.reload();return}await acctPush();toast('已用這台裝置的進度蓋過雲端。');acctRefresh()}
function E(t,d){if(ROLE!=='host'||!NET.r)return;const o={t,d};if(t==='s'&&G&&!d[3])o.assetScope={rid:G.rid,node:G.node,visit:G.audioVisit||0,clock:G.clock||0,fid:G.fight&&G.fight.musicId||''};send(o)}
function send(obj){
  const s=JSON.stringify(obj);const id=++NET.mid;const L=1000;const n=Math.ceil(s.length/L)||1;
  for(let i=0;i<n;i++)NET.r.emit('ev',{m:id,i,n,s:s.slice(i*L,(i+1)*L)}).catch(()=>{});
}
let pushT=null;
function push(){
  if(G&&ROLE!=='client')syncCodex();
  if(ROLE!=='host')return;if(pushT)return;pushT=setTimeout(()=>{pushT=null;if(G)E('st',snap())},80)}
function snap(){if(G&&ROLE!=='client')syncCodex();const s=JSON.parse(JSON.stringify(G));if(s.cd)s.cd.left=Math.max(0,s.cd.end-Date.now());if(s.stg){s.stg.left=Math.max(0,s.stg.dur-stgEl(G.stg));delete s.stg.at;s.stg.el=s.stg.dur-s.stg.left;s.stg.hs=Date.now()}return s}
function fullSync(){if(ROLE==='host'&&G){send({t:'full',d:{G:snap(),log:LOG.slice(-40)}});sendAllAv()}}
// 本機或隊友送出指令
function act(a){
  if(a&&a.a!=='qte'&&stgOn())return;/* v0.65.0 演出期間的點按直接作廢，不排到演出結束後 */
  if(ROLE==='client'){NET.acts.push(Object.assign({n:++NET.aseq},a));NET.acts=NET.acts.slice(-10);setPres();return}
  handle(MYPID,a);
}
function setPres(extra){if(!NET.r)return;const pr={pid:MYPID,name:NET.build?bName(NET.build):'',acts:NET.acts,need:NET.needN};
  if(ROLE==='host')Object.assign(pr,{host:1,code:NET.code,started:NET.started,opts:LOBBY.opts,savePids:LOBBY.load?LOBBY.load.G.players.map(p=>p.pid):null});else Object.assign(pr,{ready:NET.ready?1:0,build:NET.build||null});
  Object.assign(pr,extra||{});NET.r.presence(pr).catch(()=>{})}
// v0.21.0 朋友回饋：晚到的人在隊伍下次換區域時跟上
function lateJoin(){if(ROLE==='solo'||!NET.late)return;for(const [pid,b] of Object.entries(NET.late)){if(G.players.some(p=>p.pid===pid)){delete NET.late[pid];continue}if(G.players.length>=MAXP)break;
  const lv=Math.max(1,Math.min(...G.players.filter(p=>!p.dead).map(p=>p.lv||1)));const np=makePlayer(Object.assign({},b,{pid}),G.players.length);np.lv=1;while(np.lv<lv){np.lv++;np.pts=(np.pts||0)+1}np.max=maxHp(np);np.hp=np.max;np.xp=lv>1?XPT[lv-2]:0;
  delete NET.late[pid];out(`【連線通知】<b>${nm(np)}</b>已加入隊伍，從目前區域開始參與。`,'good')}}
// v0.21.0 朋友回饋：房主斷線時，由還在線上、pid 最小的隊友接手當房主
function hostLost(peers){if(!G||G.over){if(typeof hostGone==='function')hostGone();return}
  const here=new Set(peers.filter(x=>x.presence&&x.presence.pid&&!x.presence.host).map(x=>x.presence.pid));here.add(MYPID);
  const cand=G.players.filter(p=>!p.dead&&here.has(p.pid)).map(p=>p.pid).sort();
  if(cand[0]===MYPID){becomeHost(peers);return}
  clearTimeout(NET.hgT);NET.hgT=setTimeout(()=>{if(!NET.hostPeer&&ROLE==='client'&&typeof hostGone==='function')hostGone()},10000);toast('房主連線中斷，正在等待其他玩家接任……')}
function becomeHost(peers){const old=G.host;ROLE='host';NET.started=1;NET.late={};G.host=MYPID;LOBBY.opts=Object.assign({},LOBBY.opts,G.opts||{});
  for(const x of peers){const pr=x.presence;if(!pr||!pr.pid)continue;if(Array.isArray(pr.acts))NET.seen[pr.pid]=Math.max(0,...pr.acts.map(a=>a.n||0));NET.need[pr.pid]=pr.need||0}
  const op=G.players.find(p=>p.pid===old);if(op&&!op.away){op.away=1;out(`【連線通知】${nm(op)}連線中斷，暫停參與行動。`,'sys',true)}
  out(`【連線通知】原房主連線中斷，已由<b>${nm(me())}</b>接任房主。`,'rule',true);setPres();
  // 修復交接時正在進行的流程
  busy=false;RQ.length=0;G.busy=0;
  if(G.stg){const s=G.stg;s.el=Math.min(s.dur,stgPast(s));s.at=Date.now();run(async()=>{await stgWait(s.id);stgClose(s.id)})}
  if(G.fight){const F=G.fight;F.resolving=0;F.cur=null;F.group=null;F.pend={};if(F.sneak&&sneakResume()){}/* v0.66.0 偷襲還在等人選：重新開放，不補、不重送 */else if(F.order&&F.order.length)run(advance);else run(openStart)}/* v0.65.0 開場演出中換房主：還沒擲先攻就補擲 */
  else if(G.phase==='node'&&voters().length&&voters().every(p=>G.votes[p.pid]!=null))resolveVote();
  push();draw();setTimeout(fullSync,300)}
const LOBBY={opts:{cd:'off',sec:20,diff:'normal'}};
async function openRoom(asHost,code){
  if(!NET.room)throw new Error('noroom');
  if(NET.r)await leaveRoom();
  NET.code=code;NET.r=await NET.room.join('zc-'+code);
  NET.acts=[];NET.aseq=0;NET.seen={};NET.need={};NET.buf={};NET.hostPeer=null;NET.started=0;NET.ready=false;NET.avSent=0;
  ROLE=asHost?'host':'client';
  NET.offs.push(NET.r.on('ev',onEv));
  NET.offs.push(NET.r.onPeers(onPeers));
  setPres();
}
async function leaveRoom(){for(const f of NET.offs)try{f()}catch(e){}NET.offs=[];if(NET.r)try{await NET.r.leave()}catch(e){}NET.r=null;ROLE='solo';NET.hostPeer=null}
function onPeers(ch){
  const peers=ch.peers;
  if(ROLE==='host'){
    NET.lobby=peers.filter(x=>!x.sameTab&&x.presence&&x.presence.pid&&!x.presence.host);
    for(const x of peers){if(x.sameTab||!x.presence||!x.presence.pid)continue;const pr=x.presence,pid=pr.pid;
      if(Array.isArray(pr.acts)&&G&&NET.started){const last=NET.seen[pid]||0;for(const a of pr.acts){if(typeof a.n==='number'&&a.n>last){NET.seen[pid]=a.n;if(G.players.some(p=>p.pid===pid))handle(pid,a)}}}
      else if(Array.isArray(pr.acts)){for(const a of pr.acts)if(a.n>(NET.seen[pid]||0))NET.seen[pid]=a.n}
      if((pr.need||0)>(NET.need[pid]||0)){NET.need[pid]=pr.need;if(NET.started)setTimeout(fullSync,150)}
      if(G&&NET.started&&!G.over&&pr.ready&&pr.build&&pr.build.kind!=='saved'&&!G.players.some(p=>p.pid===pid)&&!NET.late[pid]){NET.late[pid]=pr.build;out(`【連線通知】${esc(bName(pr.build))}已連上房間，等待隊伍下次切換區域後加入。`,'sys',true);push();draw()}}
    if(G&&NET.started&&!G.over){let ch2=false;
      const here=new Set(peers.filter(x=>x.presence&&x.presence.pid).map(x=>x.presence.pid));here.add(MYPID);
      for(const p of G.players){if(p.dead)continue;
        if(p.away&&here.has(p.pid)){p.away=0;ch2=true;out(`【連線通知】${nm(p)}已重新連線，恢復參與行動。`,'good',true)}
        else if(!p.away&&!here.has(p.pid)){p.away=1;ch2=true;out(`【連線通知】${nm(p)}連線中斷，暫停參與行動。`,'sys',true)}}
      if(ch2){push();draw();setTimeout(fullSync,300);
        if(!busy&&G.phase==='node'&&voters().length&&voters().every(p=>G.votes[p.pid]!=null))resolveVote();
        if(!busy&&G.phase==='roller'&&voters().length&&voters().every(p=>G.rv[p.pid]!=null))resolveRoller();
        if(G.fight&&G.fight.group&&!G.fight.resolving&&G.fight.group.every(x=>G.fight.pend[x]||!able().some(q=>q.pid===x)))run(resolveGroup)}}
    if(ch.joined.some(x=>!x.sameTab)&&NET.started)setTimeout(fullSync,600);
    if(typeof drawLobby==='function')drawLobby();
  }else if(ROLE==='client'){
    const h=peers.find(x=>x.presence&&x.presence.host&&x.presence.code===NET.code);
    const was=NET.hostPeer;NET.hostPeer=h?h.peer:null;NET.hostPres=h?h.presence:null;
    NET.lobby=peers.filter(x=>x.presence&&x.presence.pid);
    if(was&&!h)hostLost(peers);else if(h)clearTimeout(NET.hgT);
    if(typeof drawLobby==='function')drawLobby();
  }
}
function onEv(msg){
  const d=msg.data;if(!d||typeof d.s!=='string')return;
  // 房主：只收隊友送來的頭像
  if(ROLE==='host'){if(msg.sameTab||msg.isMe)return;const key=msg.peer+':'+d.m;let b=NET.buf[key];if(!b){if(d.n>30)return;b=NET.buf[key]={n:d.n,p:[],c:0};const ks=Object.keys(NET.buf);if(ks.length>40)delete NET.buf[ks[0]]}
    if(b.p[d.i]==null){b.p[d.i]=d.s;b.c++}
    if(b.c===b.n){delete NET.buf[key];let o;try{o=JSON.parse(b.p.join(''))}catch(e){return}
      if(o&&o.t==='av'&&o.d&&typeof o.d.pid==='string'&&(avOk(o.d.d)||o.d.d===null)){if(o.d.d)AVS[o.d.pid]=o.d.d;else delete AVS[o.d.pid];if(NET.r)send({t:'av',d:o.d});if(G)draw();if(typeof drawLobby==='function')drawLobby()}}
    return}
  if(ROLE!=='client'||!NET.hostPeer||msg.peer!==NET.hostPeer)return;
  let b=NET.buf[d.m];if(!b){b=NET.buf[d.m]={n:d.n,p:[],c:0};const ks=Object.keys(NET.buf);if(ks.length>40)delete NET.buf[ks[0]]}
  if(b.p[d.i]==null){b.p[d.i]=d.s;b.c++}
  if(b.c===b.n){delete NET.buf[d.m];let o;try{o=JSON.parse(b.p.join(''))}catch(e){return}
    o.seq=d.m;o.peer=msg.peer;enqueue(o)}
}
// 頭像：隊友送給房主，房主再轉給所有人；房主整包同步時把所有頭像也送一次
function sendAv(){if(!NET.r)return;const d=LS.get('zc8-avatar',null);send({t:'av',d:{pid:MYPID,d:avOk(d)?d:null}})}
function sendAllAv(){if(ROLE!=='host'||!NET.r)return;for(const [pid,d] of Object.entries(AVS))if(avOk(d))send({t:'av',d:{pid,d}})}
/* 隊友端：依序播放房主送來的事件 */
const Q=[];let qRun=false;
function enqueue(o){ZC_ASSET_LOADER.receive(o);Q.push(o);if(!qRun)pump()}
async function pump(){qRun=true;
  while(Q.length){const o=Q.shift();FAST=Q.length>5?1:0;
    if(o.peer&&SLASH_VFX.peer!==o.peer){SLASH_VFX.peer=o.peer;SLASH_VFX.stateSeq=0}
    try{
      if(o.t==='o'){L_out(o.d[0],o.d[1],o.d[2]);if(!FAST)await typing}
      else if(o.t==='bgm'){if(G&&G.fight&&o.d.rid===G.rid&&o.d.id===G.fight.musicId){if(G.fight.musicIntense==null&&typeof o.d.intense==='boolean')G.fight.musicIntense=o.d.intense;G.fight.musicStarted=true;syncBgmState()}}
      else if(o.t==='d'){await showDice(o.d)}
      else if(o.t==='s'){if(o.d[3]&&o.d[3].arrow)await playArrowShot(o.d[3],true,o.seq);else{if(!ZC_ASSET_LOADER.allowReceived(o)){const s=o.assetScope;if(o.d[0]==='pumpstop'&&s&&G&&s.rid===G.rid&&s.node===G.node&&s.visit===(G.audioVisit||0))sfx('pumpstop',0);continue}const ms=sfx(o.d[0],o.d[1],o.d[2]||undefined);if(['bowhit','bowmiss','arrowhit','arrowmiss','xbowhit','xbowmiss'].includes(o.d[0]))await wait(ms||1500)}}
      else if(o.t==='slash'){await playSlashHit(o.d,true,o.seq)}
      else if(o.t==='blunt'){await playBluntHit(o.d,true,o.seq)}
      else if(o.t==='pierce'){await playPierceHit(o.d,true,o.seq)}
      else if(o.t==='gun'){await playGunShot(o.d,true,o.seq)}
      else if(o.t==='c'){await flush();await levelCard(o.d)}
      else if(o.t==='enc'){await flush();await showEnc(o.d)}
      else if(o.t==='cc'){await flush();await showChapter(o.d)}
      else if(o.t==='tc'){/* 相容舊房主：忽略舊版時間過場，時間依 full 狀態重繪。 */}
      else if(o.t==='st'){SLASH_VFX.stateSeq=Math.max(SLASH_VFX.stateSeq,o.seq||0);setG(o.d)}
      else if(o.t==='full'){SLASH_VFX.stateSeq=Math.max(SLASH_VFX.stateSeq,o.seq||0);LOG=o.d.log||[];setG(o.d.G);renderLog();if(typeof showGame==='function')showGame();if(!NET.avSent){NET.avSent=1;sendAv()}}
      else if(o.t==='q'){if(o.d.to===MYPID)(o.d.kind==='code'?codeLocal(o.d):qteLocal(o.d)).then(r=>act({a:'qte',id:o.d.id,r}))}
      else if(o.t==='m'){if(o.d.to===MYPID)craftMsg(o.d.t,o.d.ok)}
      else if(o.t==='pv'){if(o.d.to===MYPID){L_out(o.d.h,o.d.c);LOG.pop()}}
      else if(o.t==='av'){if(o.d&&typeof o.d.pid==='string'&&o.d.pid!==MYPID){if(avOk(o.d.d))AVS[o.d.pid]=o.d.d;else if(o.d.d===null)delete AVS[o.d.pid]}if(G)draw();if(typeof drawLobby==='function')drawLobby()}
    }catch(e){console.error(e)}
  }
  FAST=0;qRun=false}
let cdAt=0;
function setG(g){AUDIO_MOVING=false;const first=!G||G.rid!==g.rid;stgSyncIn(g);G=g;syncAmbience();cdAt=Date.now();if(first&&typeof showGame==='function')showGame();if(G.over)creditShards();draw()}
function requestSync(){NET.needN++;setPres()}
/* ================= v0.22.0 探索紀錄：只記錄隊伍已知資訊 ================= */
// 每個地點畫面裡「移動」的選項（用選項代號 id；選項文字改了也不會失效）。註解是寫這份清單時的選項文字，只供閱讀。
// 用途：choiceKind 把這些選項標成「移動」；syncCodex 把它們的去處記進地圖（未探索的出口）。技術債整理（2026-12-01）前原本是用選項文字比對。
const CODEX_ROUTES={
 "A6":["A6.0","A6.1","A6.3","A6.4"], // 東側樓梯／撬開電梯門，爬電梯井／從 301 的窗戶爬到消防梯
 "S1":["S1.3","S1.4","S1.5"], // 上二樓美食街／下維修區／回入口
 "B4":["B4.0","B4.1","B4.2"], // 西側樓梯／員工專用門／走員工通道
 "C4":["C4.0"], // 推開維修門
 "D2":["D2.1"], // 從開著的窗戶進二樓
 "D4":["D4.1"], // 跳下去，進廚房後門
 "E2":["E2.0"], // 辦公室
 "E4":["E4.0","E4.1","E4.2"], // 接待大廳／地下室樓梯／往地下停車場
 "F4":["F4.0","F4.1"], // 雙開門，去大廳／後門，從後巷離開
 "G4":["G4.0","G4.1","G4.2"], // 搭貨梯上去／看看那扇鐵門／從車道連通門到停車場
 "I2":["I2.0","I2.2"], // 看一眼入住簿再走／推開大門
 "R4":["R4.1"], // 撬開機房，走維修樓梯
 "H4":["H4.0","H4.1"], // 往大廳／往停車場
 "P4":["P4.3"], // 丟東西引開牠們
 "J5":["J5.0","J5.1"], // 走進後巷／去便利商店
 "K5":["K5.0","K5.1"], // 往封鎖線走／走進地鐵站
 "M5":["M5.0","M5.1"], // 往封鎖線走／走進地鐵站
 "Q5":["Q5.0"], // 走向十字路口
 "U5":["U5.0"], // 走上去
 "V3":["V3.0"], // 在街區找個落腳的地方
 "Z0":["Z0.1","Z0.2","Z0.3","Z0.4","Z0.5","Z0.6","Z0.7","Z0.8","Z0.9","Z0.10","Z0.11","Z0.12","Z0.13","Z0.14","Z0.15","Z0.19"], // 去消防局／去醫院／抄近路到醫院／去配電站／去警察局／去購物中心／去卡特槍械／到北口檢查站／去便利商店找傑西／回紅磚公寓／去城北的舊貨運場／去北郊的陸軍後備中心／去南岸的火力發電廠／去東岸的淨水廠／回旅館
 "Z2":["Z2.6"], // 回街上
 "Z3":["Z3.1"], // 先回街區
 "Z3b":["Z3b.4"], // 一起留下來
 "Z4":["Z4.5"], // 回街上
 "Y0":["Y0.0","Y0.9","Y0.10"], // 上樓搜一搜客房／下到地下室那扇鐵門／回街區
 "T0":["T0.4","T0.5","T0.8","T0.12"], // 去裝備室／上屋頂的瞭望台／走到購物中心／回街區
 "T1":["T1.4"], // 回車庫
 "T2":["T2.0"], // 回車庫
 "O0":["O0.3","O0.4","O0.5"], // 繞到後面，從救護車後門進地下室／走到隔壁的警察局／回街區
 "OE13":["OE13.0","OE13.1","OE13.2","OE13.3"], // 上四樓／搭電梯上四樓／下地下室／放棄，從救護車道回街區
 "OF9":["OF9.0","OF9.1"], // 下地下室／從另一頭的逃生梯下樓，回街區
 "OBa":["OBa.1"], // 不進去了，回街區
 "OB7":["OB7.0","OB7.1","OB7.2","OB7.3","OB7.4","OB7.5"], // 從鐵捲門底下鑽出去／按按鈕把鐵捲門打開／拉手動鏈條／用赫克特的鑰匙開邊門／撞開邊門／從樓梯上四樓
 "Orv":["Orv.0","Orv.1","Orv.2"], // 繞到後面，從救護車後門進地下室／走到隔壁的警察局／回街區
 "W0":["W0.0","W0.3","W0.4"], // 用工具撬開鐵門／從撬開的鐵門進去／回街區
 "W1":["W1.5"], // 回街區
 "W2":["W2.0"], // 回街區
 "L0":["L0.0","L0.1","L0.4","L0.5"], // 舉起手走過去／用工具剪開鐵鍊／走到醫院／回街區
 "L1":["L1.3","L1.9"], // 去紀錄室／回門口
 "L2":["L2.2","L2.3","L2.4","L2.6","L2.7"], // 刷門禁卡進證物室／用破拆工具撐開證物室的門／打開門禁面板的維修模式／回大廳／從後門出去
 "L3":["L3.3"], // 回紀錄室
 "S0":["S0.0","S0.1","S0.3","S0.6","S0.7","S0.8"], // 從縫裡鑽進去／從燒穿的大門走進去／繳過路費／從地下停車場的鐵捲門進去／走到消防局／回街區
 "S2":["S2.11"], // 回一樓
 "S3":["S3.2","S3.3"], // 回一樓／從停車場出去
 "N0":["N0.0","N0.2","N0.3","N0.4"], // 用店主的鑰匙開側門／用破拆工具撐開捲門／從撞開的地方鑽進去／回街區
 "N1":["N1.2","N1.3"], // 進工作區／回店門
 "N2":["N2.6"], // 回店面
 "CA0":["CA0.6","CA0.7"], // 從開著的門走進去／回街區
 "CA1":["CA1.3","CA1.4","CA1.5","CA1.6","CA1.7"], // 去煙囪那邊／去掛紅十字的帳篷／去天線最多的帳篷／去最大的那頂帳篷／從原路溜出去
 "CA2":["CA2.1"], // 回隔離區
 "CA3":["CA3.3"], // 回隔離區
 "CA4":["CA4.2"], // 回隔離區
 "CA5":["CA5.1","CA5.3"], // 退出去／回隔離區
 "BA0":["BA0.0","BA0.7","BA0.8"], // 刷隊長的門禁卡／趁亂走進去／回街區
 "BA1":["BA1.0","BA1.2","BA1.4","BA1.5","BA1.6"], // 進軍械庫／進指揮大樓／去營舍後面的拘留區／去停機坪／離開基地
 "BA2":["BA2.5"], // 回車道
 "BA3":["BA3.3"], // 回車道
 "BA4":["BA4.3"], // 回車道
 "BA5":["BA5.5"], // 回車道
 "PP0":["PP0.3","PP0.4"], // 去油槽那邊／回街區
 "PP1":["PP1.4","PP1.5","PP1.6","PP1.7","PP1.8"], // 去主控室／去柴油發電機房／去鍋爐間／去開關場／回大門
 "PP2":["PP2.6"], // 回汽機廠房
 "PP3":["PP3.3","PP3.4"], // 去油槽看看／回汽機廠房
 "PP4":["PP4.2"], // 先回去整備
 "PP4b":["PP4b.1"], // 回去重新點火
 "PP4c":["PP4c.0","PP4c.1"], // 去開關場／回去重新點火
 "PP5":["PP5.4"], // 回汽機廠房
 "PP5t":["PP5t.0"], // 回廠房
 "PP5w":["PP5w.0","PP5w.1"], // 回廠房／回街區
 "PP6":["PP6.4"], // 回大門
 "WP0":["WP0.0","WP0.2","WP0.6"], // 從大門走進去／付錢進去／回街區
 "WP1":["WP1.2","WP1.3","WP1.4","WP1.5"], // 去取水站／去加氯室／去中央控制室／回大門
 "WP2":["WP2.1"], // 回沉澱池區
 "WP3":["WP3.1"], // 退出去
 "WP4":["WP4.5"], // 回沉澱池區
 "WP5b":["WP5b.0","WP5b.1","WP5b.2"], // 回控制室／回沉澱池區／回街區
 "Y2":["Y2.1","Y2.2"], // 感應 S 區門禁卡／回大廳
 "SA0":["SA0.0","SA0.2"], // 照指示除汙／回旅館地下室
 "SA0d":["SA0d.0"], // 走進去
 "SA1":["SA1.4","SA1.5"], // 搭貨梯下研究層／回除汙閘門
 "SB0":["SB0.2","SB0.3","SB0.4","SB0.5","SB0.6"], // 進實驗室／進主任辦公室／進會議室／下到收容層／搭貨梯回 S1
 "SB1":["SB1.2"], // 回走廊
 "SB2":["SB2.4"], // 回走廊
 "SB3":["SB3.1"], // 回走廊
 "SC0":["SC0.0","SC0.1","SC0.2","SC0.3"], // B-118：有人在敲窗戶的那間／B-121：一直在撞門的那間／走到核心的門前／回研究層
 "SC1":["SC1.2"], // 離開
 "SC2":["SC2.1"], // 離開這扇門
 "SC3":["SC3.1"] // 回環形走廊
};
// v0.24.0：區域畫面（hub）的出口也登記成移動路線
for(const Z of Object.values(ZONES))CODEX_ROUTES[Z.hub]=N[Z.hub].c.filter(c=>c.zp&&(c.zp.k==='exit'||c.zp.k==='back')).map(chId);
const CODEX_MOVE=new Set(Object.values(CODEX_ROUTES).flat());
// 只登記既有劇情中，玩家明確承接的 NPC 請託；不從世界旗標推定任務。
const CODEX_QUESTS={
 owenRescue:{title:'協助消防隊救人',npc:'歐文',place:'消防局・車庫',conditions:['跟隨消防隊前往兩條街外冒煙的公寓救人。','協助消防隊應付樓梯間的危險。']},
 maraTankers:{title:'協助灌滿油罐車',npc:'瑪拉',place:'南岸電廠・油槽',conditions:['協助灌滿三台油罐車。','油槽剩下的柴油歸隊伍。']},
 bmFal:{title:'帶紅帽子的那把',npc:'黑市商人',place:'地鐵站・維修通道',conditions:['從戴紅色貝雷帽的帶隊者身上拿到他那把 FN FAL。','把槍帶回維修通道交給他。']},
 bmBox:{title:'封鎖線底下的箱子',npc:'黑市商人',place:'地鐵站・維修通道',conditions:['到封鎖線的探照燈塔底下，把他藏的箱子拿回來。','塔下有穿黑色制服的人巡邏，塔上可能有狙擊手。']},
 bmLedger:{title:'德克的帳本',npc:'黑市商人',place:'地鐵站・維修通道',conditions:['到河景廣場二樓的劫匪據點，拿到德克的帳本。','拿到之後，德克不會再跟你們做生意。']}
};
// 技術債第 3a 步：消防局救人（T0）、電廠油槽（PP6）的任務標記 quest／questDone 直接寫在選項裡（story_city.js、story_infra.js）
function acceptCodexQuest(g,id){const q=CODEX_QUESTS[id];if(!q||!g)return;const C=codexState(g);if(C.tasks[id])return;
 C.tasks[id]={...q,conditions:[...q.conditions],source:'npc',accepted:true,status:'進行中',acceptedAt:codexStamp(g),rev:++C.rev};
}
function finishCodexQuest(g,id,status='已完成'){const C=codexState(g),t=C&&C.tasks[id];if(!t||t.source!=='npc'||!t.accepted||!CODEX_QUESTS[id]||t.status!=='進行中')return;t.status=status;t.finishedAt=codexStamp(g);t.rev=++C.rev}
function isCodexMemoId(id){return id==='hotelDoor'||id==='blackmarket'||/^lock:/.test(id)||CODEX_GATES.some(x=>'gate:'+x.id===id)}
function choiceKind(c){
  if(c.kind)return c.kind;
  const l=c.l||'',r=c.ok&&c.ok.r||{};
  if(c.t==='sleep'||c.t==='nap'||r.rest||r.sleep||r.nap||/歇一下|休息|過夜|睡到/.test(l))return '休息';
  if(c.quest&&CODEX_QUESTS[c.quest])return '任務';
  if(/^(跟.+(?:談|說話)|問|詢問|告訴|隔著小窗說話|說服|請他)/.test(l))return '對話';
  if(/^(看|讀|檢查|調查|把.+(?:看清楚|看完))/.test(l))return '調查';
  if(c._searchMode||/^(仔細搜查|簡單尋找|翻(?!過)|搜|找備|拿|取|開彈藥箱|在附近的街上找)/.test(l))return '搜尋';
  if(CODEX_MOVE.has(chId(c)))return '移動';
  if(/^(去|回|先回|到|下到|上樓|走到|走進|走樓梯|進(?:急診|軍械|指揮)|搭|離開|退出|從.+(?:進去|離開)|沿著.+爬進去)/.test(l)||/^(接待大廳|員工廚房|地下室樓梯)$/.test(l))return '移動';
  return '事件';
}
const CODEX_READ=LS.get('zc22-codex-read',{}),CODEX_NOTICES={};
/* 舊存檔（沒有地圖紀錄）補已去過的地點時的固定順序（主人 2026-12-01 選 B）：先照地點、再照樓層（下面兩張清單），同一層照節點代號（數字照大小）。
   不再照 N 的載入順序（3a、3b 分檔後旅館樓層的排列曾經因此改變）。只影響這種舊存檔；正常的局仍照「這一局先去過哪裡」排，目前所在地點放最上面。
   清單裡沒有的地點、樓層排在最後，照名稱（tests/codex-order.test.cjs 會要求補進清單）。旅館的「客房區」是回訪旅館上樓的隨機事件 Y1，排在旅館最後。地圖的固定排列（不管造訪順序）等之後討論地圖方向時再決定。tests/codex-order.test.cjs 檢查。 */
const CODEX_AREA_ORDER=['旅館','前街','後巷','便利商店','封鎖線','地鐵站','十字路口','街區','北口檢查站','聖瑪莉醫院','警察局','河景廣場','武器店','消防局','配電站','舊貨運場','陸軍後備中心','火力發電廠','淨水廠','地下研究所'];
const CODEX_FLOOR_ORDER={'旅館':['頂樓','三樓','二樓','一樓','員工區','地下設備層','地下二樓','電梯井','外牆消防梯','客房區'],'聖瑪莉醫院':['一樓・急診','四樓','地下室'],'河景廣場':['一樓','二樓','地下維修區'],'地下研究所':['S1・除汙閘門','S2・研究層','S3・收容層'],'封鎖線':['探照燈','探照燈塔'],'地鐵站':['積水','維修通道'],'街區':['中段','已知地點']};
function codexFixedOrder(ids){
  const pos=(list,x)=>{const i=list.indexOf(x);return i<0?list.length:i},str=(a,b)=>a<b?-1:a>b?1:0;
  const nat=(a,b)=>{const A=a.match(/\d+|\D+/g)||[],B=b.match(/\d+|\D+/g)||[];for(let i=0;i<Math.min(A.length,B.length);i++){const x=A[i],y=B[i];if(x===y)continue;return /^\d/.test(x)&&/^\d/.test(y)?(+x-+y)||str(x,y):str(x,y)}return A.length-B.length};
  const key=id=>{const [a,f]=codexGroup(id);return [pos(CODEX_AREA_ORDER,a),a,pos(CODEX_FLOOR_ORDER[a]||[],f),f]};
  return ids.map(id=>[id,key(id)]).sort(([x,a],[y,b])=>a[0]-b[0]||str(a[1],b[1])||a[2]-b[2]||str(a[3],b[3])||nat(x,y)).map(x=>x[0])}
function codexState(g=G){
  if(!g)return null;
  if(!g.codex){g.codex={v:3,rev:0,notes:{},tasks:{},places:{}};const F=g.flags||{};
    for(const id of codexFixedOrder(Object.keys(N).filter(id=>F['v_'+id])))g.codex.places[id]={visited:true};
  }
  const C=g.codex;
  if(C.v<2){C.notes=Object.fromEntries(Object.entries(C.notes||{}).filter(([id])=>isCodexMemoId(id)));C.tasks=Object.fromEntries(Object.entries(C.tasks||{}).filter(([id,t])=>CODEX_QUESTS[id]&&t.source==='npc'&&t.accepted===true));for(const n of Object.values(C.notes))for(const h of n.history||[])h.text=h.text.replace('目前版本尚未開放門後路線。','').trim();C.v=2;C.rev=(C.rev||0)+1}
  // v0.23.2：舊存檔的備忘、任務時間寫成時段（原本寫幾點幾分）
  if(C.v<3){const fix=t=>typeof t==='string'?t.replace(/第 (\d+) 天 (\d{2}):\d{2}/,(x,d,h)=>`第 ${d} 天・${PERN[periodOf(+h)]}`):t;for(const n of Object.values(C.notes||{}))for(const h of n.history||[])h.time=fix(h.time);for(const t of Object.values(C.tasks||{})){t.acceptedAt=fix(t.acceptedAt);t.finishedAt=fix(t.finishedAt)}C.v=3}
  return C;
}
// 主人規則：時間只顯示天數與時段，不寫幾點幾分。
function codexStamp(g){const m=(g.t0==null?T0:g.t0)+(g.clock||0),h=Math.floor(m/60)%24;return `第 ${Math.floor((m-300)/1440)+1} 天・${PERN[periodOf(h)]}`}
function codexNote(g,id,title,place,key,text){if(!isCodexMemoId(id))return;const C=codexState(g);let n=C.notes[id];
  if(!n)n=C.notes[id]={title,place,history:[],rev:0};
  if(n.history.some(x=>x.key===key))return;
  n.history.push({key,text,time:codexStamp(g)});n.rev=++C.rev;
}
function recordCodexChoice(c,res,bad){
  if(!G||bad||!res)return;
  if(c.quest&&CODEX_QUESTS[c.quest])acceptCodexQuest(G,c.quest);
  // v0.24.0：上鎖點位後來通過了，同一筆備忘補一行
  if(c.lockT&&G.codex&&G.codex.notes['lock:'+c.lockT]){codexNote(G,'lock:'+c.lockT,c.lockT,zPlace(),'passed','已經找到辦法通過了。');G.codex.notes['lock:'+c.lockT].status='已通過'}
  if((G.node==='G4'||G.node==='Gh')&&chId(c)==='G4.1')/* 看看那扇鐵門（用選項代號，原本比對選項文字） */codexNote(G,'hotelDoor','地下室的厚重鐵門','旅館・地下設備層','reader-card','讀卡器亮起，顯示「S 區　請感應授權卡」。供電並不足以直接開門。');
}
let CODEX_PANEL_KEY='';
function codexPanelKey(k){return JSON.stringify([k,G&&G.rid,G&&G.node,G&&G.used&&Object.keys(G.used).length,G&&G.zd,G&&G.ev,G&&G.codex&&G.codex.rev,G&&G.codex&&G.codex.places,G&&G.flags&&[G.flags.citypower,G.flags.citywater,G.flags.labcard,G.flags.acru,G.flags.ylabclr]])}
function codexDestination(c){const id=c.go||(c.ok&&c.ok.go);return END[id]&&END[id].next?END[id].next:id}
const CODEX_GATES=[
 {id:'elevatorDoor',at:['A6','Ah'],to:'C1',title:'電梯門',text:'電梯門需要撬開才能進入電梯井。',requirements:['鐵撬或消防斧可用來撬門；也能嘗試徒手扳開。']},
 {id:'roofMachineDoor',at:['R4','Rh'],to:'H1',title:'頂樓機房的門',text:'機房的門擋住了維修樓梯入口。',requirements:['可用鐵撬、消防斧或鐵鎚撬開，也能嘗試撞門。']},
 {id:'pdEvidence',at:'L2',to:'L3',title:'證物室的電子鎖',text:'紀錄室最裡面的證物室門標示「限授權人員」，旁邊設有讀卡機。'},
 {id:'gunShutter',at:'N0',to:'N1',title:'武器店的鐵捲門',text:'卡特槍械的鐵捲門拉到底，尚需找到進入的方法。'},
 {id:'substationGate',at:'W0',to:'W1',title:'配電站的鐵門',text:'配電站鐵門被鐵鍊鎖住，可留意其他入口或能開門的工具。'},
 {id:'baseArmory',at:'BA1',to:'BA2',title:'軍械庫的門',text:'基地車道旁有軍械庫，入口受門禁限制。'},
 {id:'baseCommand',at:'BA1',to:'BA3',title:'指揮大樓的門禁',text:'基地指揮大樓入口設有門禁，需要找到通行方法。'},
 {id:'coreGate',at:'SC3',to:null,title:'S4 核心之門',text:'核心之門被搏動的纖維撐住，面板顯示鎮靜劑注入中斷。'}
];
function syncCodexGates(g,visit){const C=codexState(g),F=g.flags||{};
  for(const gate0 of CODEX_GATES){
    // v0.24.0：門可能在原本的節點，也可能在區域畫面（hub）；以隊伍實際所在或到過的那一個為準
    const ats=[].concat(gate0.at),at=ats.find(x=>g.node===x)||ats.find(x=>F['v_'+x])||ats[0],gate={...gate0,at};
    if(!F['v_'+gate.at]&&g.node!==gate.at&&!C.notes['gate:'+gate.id])continue;
    const id='gate:'+gate.id;C.places[id]={gate:gate.id,from:gate.at};
    codexNote(g,id,gate.title,(N[gate.at]||{}).n||'已發現入口','found',gate.text);
    C.notes[id].requirements=gate.requirements||[];
    if(visit&&g.node===gate.at&&g===G){const options=(N[gate.at].c||[]).filter(c=>codexDestination(c)===gate.to&&visible(c)&&c.req);const needs=options.map(c=>reqList(c).map(nameOf).join(c.reqAny?'或':'、'));if(needs.length)codexNote(g,id,gate.title,N[gate.at].n,'tools-'+needs.join('|'),'可嘗試使用：'+[...new Set(needs)].join('；')+'。');}
    C.notes[id].status=gate.to&&F['v_'+gate.to]?'已通過':'尚未通行';
    if(visit&&g.node===gate.at&&gate.id==='pdEvidence')codexNote(g,id,gate.title,N[gate.at].n,g===G&&pwNow()?'powered':'no-power',g===G&&pwNow()?'門旁已經有電，仍需確認授權或其他開門方法。':'電子鎖面板沒有亮，目前沒有電。恢復供電後或許能再試。');
    if(F.citypower&&C.notes[id].history.some(x=>x.key==='no-power'))codexNote(g,id,gate.title,N[gate.at].n,'power-restored','北區市電已恢復，或許值得回去查看入口。');
    if(gate.to&&F['v_'+gate.to])codexNote(g,id,gate.title,N[gate.at].n,'passed','隊伍已找到通行方法，並探索入口後方。');
  }
}

function syncCodex(g=G,visit=false){
  if(!g)return;const C=codexState(g),F=g.flags||{};
  if(g.node&&N[g.node]){C.places[g.node]={visited:true};
    // 只讀眼前可見的移動選項；不遍歷成功／失敗支線，也不預先抽取隨機事件。
    if(g===G&&g.ev==null)for(const c of choices()){
      if(!(CODEX_ROUTES[g.node]||[]).includes(chId(c))||!visible(c)||!choiceOk(c)||c.k||c.ok&&c.ok.qte||c.ok&&c.ok.hz||c.ok&&c.ok.code)continue;
      const id=codexDestination(c);if(!N[id])continue;
      if(!C.places[id])C.places[id]={visited:false,label:c.l,from:g.node};
    }
  }
  syncCodexGates(g,visit);
  const door=F.v_G4||F.v_Y2||F.opslog||F.labhint||F.fzhint||F.v_SA0||C.notes.hotelDoor;
  if(door){
    C.places.hotelDoor={visited:!!(F.v_G4||F.v_Y2)};
    if(F.v_G4||F.v_Y2)codexNote(g,'hotelDoor','地下室的厚重鐵門','旅館・地下設備層','found',visit&&g.node==='Y2'&&F.citypower?'發現一道厚重鐵門，旁邊有讀卡器。門後是往下的白色樓梯。':'門無法開啟，讀卡器沒有正常運作。恢復供電後，或許能再試試。');
    if(F.opslog)codexNote(g,'hotelDoor','地下室的厚重鐵門','旅館・地下設備層','opslog','作戰紀錄指出：旅館地下是 S 區入口之一，維生系統依賴市電與市水，開啟還需要 S 區門禁。');
    if(F.labhint)codexNote(g,'hotelDoor','地下室的厚重鐵門','旅館・地下設備層','labhint','拘留室的線索指向旅館地下的入口，值得回去查看。');
    if(F.fzhint)codexNote(g,'hotelDoor','地下室的厚重鐵門','旅館・地下設備層','fzhint','冷藏室裡的蘿莎說，經理每天晚上等門診的人巡完房，就拿著門卡下地下室那扇白色的門。');
    if((F.power||F.citypower)&&!F.v_SA0)codexNote(g,'hotelDoor','地下室的厚重鐵門','旅館・地下設備層',F.citypower?'power-city':'power-local',F.citypower?'北區供電已恢復，或許值得回去查看鐵門。':'地下設備層的備用供電已恢復，或許值得回去查看讀卡器。');
    if(visit&&g.node==='Y2'){
      const key=F.acru&&!F.ylabclr?'guard':!F.citypower?'city':!F.citywater?'water':!F.labcard?'card':'ready';
      const t={guard:'兩名穿黑色制服的人守在門前，目前無法安全接近。',city:'讀卡器顯示維生系統供電不足；地下室備用發電機的電力似乎不夠。',water:'讀卡器顯示「維生系統供水壓力不足　閘門鎖定」。還需要處理供水問題。',card:'讀卡器顯示「S 區　請感應授權卡」。仍需取得相應授權。',ready:'讀卡器顯示維生系統正常；可以嘗試感應 S 區門禁卡。'};
      if(key==='city'){const first=C.notes.hotelDoor.history.find(x=>x.key==='found');if(first&&first.text==='門無法開啟，讀卡器沒有正常運作。恢復供電後，或許能再試試。'){first.text='讀卡器顯示維生系統供電不足，鐵門無法開啟。恢復供電後，或許能再試試。';C.notes.hotelDoor.rev=++C.rev}}
      if(key!=='city'||!C.notes.hotelDoor.history.some(x=>x.key==='found'&&x.text.includes('恢復供電後')))codexNote(g,'hotelDoor','地下室的厚重鐵門','旅館・地下設備層','screen-'+key,t[key]);
    }
    if(F.citywater&&C.notes.hotelDoor.history.some(x=>x.key==='screen-water'||x.key==='opslog'))codexNote(g,'hotelDoor','地下室的厚重鐵門','旅館・地下設備層','water-restored','城市供水已恢復，或許能再回去確認門上的訊息。');
    if(F.labcard)codexNote(g,'hotelDoor','地下室的厚重鐵門','旅館・地下設備層','card-got','已取得 S 區門禁卡，或許能用在這扇門上。');
    if(F.v_SA0)codexNote(g,'hotelDoor','地下室的厚重鐵門','旅館・地下設備層','opened','已感應門禁並通過鐵門，門後是通往 S 區的樓梯與除汙閘門。');
    C.notes.hotelDoor.status=F.v_SA0?'已開啟':'尚未通行';
  }

}
function codexGroup(id){
  if(id==='hotelDoor')return ['旅館','地下設備層'];
  const n=N[id]||{},l=n.L,lv=LV[l]||{};
  if(['A','B','C','D','E','F','G','I','R','H','P','Y'].includes(l)){
    const floors={A:'三樓',B:'二樓',C:'電梯井',D:'外牆消防梯',E:'一樓',F:'一樓',G:'地下設備層',I:'一樓',R:'頂樓',H:'員工區',P:'地下二樓'};
    // v0.57.0 停車場、洗衣房併進地下、一樓之後，地圖上照節點代號分
    return ['旅館',l==='Y'?(id==='Y2'?'地下設備層':id==='Y1'?'客房區':'一樓'):id[0]==='P'?'地下二樓':id[0]==='H'?'員工區':floors[l]];
  }
  if(['SA','SB','SC'].includes(l))return ['地下研究所',lv.sub];
  if(l==='O'||l==='OF'||l==='OB')return ['聖瑪莉醫院',l==='OF'?'四樓':l==='OB'?'地下室':'一樓・急診'];
  if(l==='S')return ['河景廣場',id==='S2'?'二樓':id==='S3'?'地下維修區':'一樓'];
  return [lv.n||'街區',lv.sub||'已知地點'];
}
function mapTree(g=G){
  const C=g&&g.codex;if(!C)return '<p class="note">尚未記錄地點。</p>';
  const groups=new Map(),F=g.flags||{};
  for(const [id,p] of Object.entries(C.places)){
    if(!N[id]&&id!=='hotelDoor'&&!p.gate)continue;
    const [area,floor]=codexGroup(p.from&&!p.visited?p.from:id),group=groups.get(area)||new Map();if(!groups.has(area))groups.set(area,group);
    const rows=group.get(floor)||[];if(!group.has(floor))group.set(floor,rows);
    const now=id===g.node,door=id==='hotelDoor',opened=!!F.v_SA0,gate=p.gate&&CODEX_GATES.find(x=>x.id===p.gate);
    const pass=F.citypower&&F.citywater&&F.labcard&&(!F.acru||F.ylabclr);
    const label=gate?gate.title:door?'地下室的厚重鐵門':p.visited?(N[id].n||p.label||'探索途中'):(p.label||N[id].n||'眼前的通道');
    const state=gate?(gate.to&&F['v_'+gate.to]?'已通過':'暫時無法通行'):door?(opened?'已開啟':pass?'可嘗試通行':'暫時無法通行'):now?'目前位置':p.visited?'已探索':'未探索';
    const row={label,now,html:`<li class="${now?'map-now':''}"><span>${esc(label)}</span><small>${state}</small></li>`};const same=rows.findIndex(x=>x.label===label);if(same<0)rows.push(row);else if(now||!rows[same].now)rows[same]=row;
  }
  const current=codexGroup(g.node);
  const tree=[...groups].sort(([a],[b])=>(b===current[0])-(a===current[0])).map(([a,floors])=>`<details ${a===current[0]?'open':''}><summary>${esc(a)}</summary>${[...floors].map(([f,rows])=>`<details ${a===current[0]&&f===current[1]?'open':''}><summary>${esc(f)}</summary><ul>${rows.map(x=>x.html).join('')}</ul></details>`).join('')}</details>`).join('');
  return `<p class="note">只供查看。標示已探索地點與已發現出口；移動請使用原本的行動選項。</p>${zMapHtml(g)}<div class="map-tree">${zMapHtml(g)?'<p class="note">城市與各地點</p>':''}${tree||'<p>尚未記錄地點。</p>'}</div>`;
}
// v0.24.0 清單地圖：第一層是目前所在的區域（每個點位一行），第二層是這個地點的所有區域，第三層是城市（上面原本的地圖）
function zMapHtml(g=G){if(!g||g!==G||!g.node)return '';const r=ZN[g.node];if(!r||!zDone(r.z))return '';const Z=ZONES[r.z],F=g.flags||{};
  const here=g.ev!=null?'事件中':esc(N[g.node].n||LV[r.z].n);
  let rows='';
  {const used=c=>!!(c.once&&c.keep&&g.used&&g.used[Z.hub+'|'+chId(c)]),seen=new Set();
    for(const c0 of N[Z.hub].c){const c=zEff(c0);if(c.hide&&flagOk(c.hide))continue;if(c.need&&!flagOk(c.need)&&!c.req&&!c.lock)continue;if(c.night&&!isNight())continue;
      const zp=c.zp;let st='';
      if(used(c))st=choiceKind(c)==='搜尋'?'已搜過':'做過了';else if(c.lock&&c.need&&!flagOk(c.need))st='上鎖：'+c.lock;
      else if(reqList(c).length&&!reqHolders(c).length)st='上鎖：'+reqWhy(c);
      if(!st)st=zp.k==='room'?(F['v_'+zp.room]?'去過':'未探索'):zp.k==='search'?'未搜':zp.k==='exit'?(zp.to?(zDone(zp.to)?'出口→'+LV[zp.to].n:'出口'):'出口→離開'+Z.loc):zp.k==='back'?'出口→'+LV[zp.to].n:'';
      const lab=zp.k==='room'&&F['v_'+zp.room]?N[zp.room].n:c.l;if(seen.has(lab))continue;seen.add(lab);
      if(zp.k==='room'&&zp.room===g.node)continue;
      rows+=`<li><span>${esc(lab)}</span><small>${esc(st)}</small></li>`}}
  const areas=[];
  for(const [z,Y] of Object.entries(ZONES)){if(Y.loc!==Z.loc)continue;const lvs=g.lvSeen||[];
    if(z===r.z)areas.push(`<li class="map-now"><span>${esc(LV[z].n)}</span><small>${DEPN[Y.d]}・目前位置</small></li>`);
    else if(zDone(z)||lvs.includes(z))areas.push(`<li><span>${esc(LV[z].n)}</span><small>${DEPN[Y.d]}・去過</small></li>`)}
  // 去過的區域畫面裡看得到、但還沒去過的出口
  const known=new Set();for(const [z,Y] of Object.entries(ZONES)){if(Y.loc!==Z.loc||!zDone(z))continue;for(const c of N[Y.hub].c)if(c.zp&&c.zp.k==='exit'&&c.zp.to&&!zDone(c.zp.to)&&!(g.lvSeen||[]).includes(c.zp.to)&&!(c.need&&!flagOk(c.need)&&!c.lock)&&!(c.hide&&flagOk(c.hide))&&!known.has(c.zp.to)){known.add(c.zp.to);areas.push(`<li><span>${esc(c.l)}</span><small>還沒去過</small></li>`)}}
  return `<div class="map-tree zmap"><details open><summary>你在這裡：${esc(Z.loc)}・${esc(LV[r.z].n)}（${DEPN[Z.d]}）</summary><ul><li class="map-now"><b>${here}</b><small>目前位置</small></li>${rows}</ul></details><details open><summary>${esc(Z.loc)}的區域</summary><ul>${areas.join('')}</ul></details></div>`}
function codexReadKey(g=G){return `${g.rid}:${MYPID}`}
function codexUnread(k,g=G){if(!g||!g.codex)return false;const read=CODEX_READ[codexReadKey(g)]||{},list=k==='tasks'?g.codex.tasks:g.codex.notes;return Object.values(list).some(x=>x.rev>(read[k]||0))}
function markCodexRead(k){if(!G||!G.codex||!['memo','tasks'].includes(k))return;const key=codexReadKey();CODEX_READ[key]={...(CODEX_READ[key]||{}),[k]:G.codex.rev};const keys=Object.keys(CODEX_READ);for(const key of keys.slice(0,Math.max(0,keys.length-40)))delete CODEX_READ[key];LS.set('zc22-codex-read',CODEX_READ)}
function codexMarkup(k,g=G){
  if(k==='map')return mapTree(g);const C=g&&g.codex;if(!C)return '<p class="note">尚無紀錄。</p>';
  const entries=Object.entries(k==='tasks'?C.tasks:C.notes).filter(([id,n])=>k==='tasks'?CODEX_QUESTS[id]&&n.source==='npc'&&n.accepted:isCodexMemoId(id)).map(([,n])=>n).sort((a,b)=>b.rev-a.rev);
  if(!entries.length)return `<p class="note">${k==='tasks'?'尚未接取任務。':'尚無備忘。'}</p>`;
  return `<div class="codex-list">${entries.map(n=>{
    const summary=`<summary><b>${esc(n.title)}</b>${n.status?`<small>${esc(n.status)}</small>`:''}</summary>`;
    const detail=k==='tasks'?`<p class="codex-place">委託人：${esc(n.npc)}　｜　${esc(n.place)}</p><ul>${n.conditions.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><p class="codex-place">接取：${esc(n.acceptedAt)}${n.finishedAt?'　｜　'+esc(n.status)+'：'+esc(n.finishedAt):''}</p>`:
      `<p class="codex-place">位置：${esc(n.place)}</p><p>${esc(n.history.at(-1).text)}</p>${n.requirements&&n.requirements.length?`<ul>${n.requirements.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}${n.history.length>1?`<details class="codex-history"><summary>先前紀錄（${n.history.length-1}）</summary><ol>${n.history.slice(0,-1).map(x=>`<li><small>${esc(x.time)}</small><p>${esc(x.text)}</p></li>`).join('')}</ol></details>`:''}`;
    return `<details class="codex-entry">${summary}<div class="codex-detail">${detail}</div></details>`;
  }).join('')}</div>`;
}
function codexButtons(){for(const [k,id,label] of [['tasks','tTasks','任務'],['memo','tMemo','備忘錄']]){const e=$('#'+id);if(e){const unread=codexUnread(k);e.classList.toggle('has-update',unread);e.setAttribute?.('aria-label',label+(unread?'，有未讀更新':''))}}}
function codexDraw(){
  if(!G)return;if(ROLE!=='client')syncCodex();
  if(G.codex){const key=codexReadKey(),prior=CODEX_NOTICES[key],rev=G.codex.rev;CODEX_NOTICES[key]=rev;
    if(prior!=null&&rev>prior){const task=Object.values(G.codex.tasks).some(x=>x.rev>prior),note=Object.values(G.codex.notes).some(x=>x.rev>prior);if((task||note)&&Date.now()-ZLOCKT>3000)toast([task?'任務已更新':'',note?'備忘錄已更新':''].filter(Boolean).join('・'))}
  }
  if(['map','tasks','memo'].includes(OVK)&&!$('#ov').hidden&&CODEX_PANEL_KEY!==codexPanelKey(OVK))panel(OVK)
  codexButtons();
}

