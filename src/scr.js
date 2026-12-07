/* ================= 選單、建立角色、房間 ================= */
let SCR=null,CMODE='solo',CTAB='who',JOIN='';
// 建角預設：屬性全部 0、什麼都沒帶（v0.5.1 起換新的儲存位置，舊的預設值不沿用）
let CB=normalizeBuild(LS.get('zc9-build',null))||{kind:'custom',name:'',st:{STR:0,AGI:0,CON:0,PER:0,INT:0,CHA:0},tal:null,sk:null,load:{}};
let SCR_LAST=null;
function scr(h){const s=$('#scr');const keep=SCR_LAST===SCR+'|'+(typeof CTAB!=='undefined'?CTAB:'');const b=s.querySelector('.sbody');const st=b?b.scrollTop:0;s.innerHTML=h;s.hidden=false;const nb=s.querySelector('.sbody');if(keep&&nb)nb.scrollTop=st;SCR_LAST=SCR+'|'+(typeof CTAB!=='undefined'?CTAB:'')}
function onNetReady(){if(SCR==='menu')showMenu()}
function roomNote(){return NET.room?'':NET.fbErr?'<p class="note">連不上連線服務。請確認網路，重新整理頁面再試一次。</p>':'<p class="note">連線功能要在 claude.ai 上開啟這個頁面才能用：房主需要登入，並把這個頁面分享給隊友（同組織成員或受邀訪客）。用公開連結進來的人連不上房間。</p>'}
// 主頁：先選角色種類（倖存者／劇情角色／訪客），選好角色才選單人或連線
const CATS=[['custom','倖存者','自己決定名字、屬性、天賦、技能和帶什麼東西。'],['story','劇情角色','固定的職業與人物。在某些地方，會有只屬於他們的劇情和選項。'],['guest','訪客','故事外的獨立角色，有專屬的天賦與技能。']];
function showMenu(){
  SCR='menu';ZC_ASSET_LOADER.memory();const saved=LS.get('zc7-save',null);
  scr(`<div class="home"><div class="hhead"><div class="ttl"><span class="k">ZeroCase · 2038</span><h1>零號病例</h1></div><div class="hinfo"><span class="shard">碎片 ${META.shards}</span><span class="note">遊玩 ${META.runs} 次　通關 ${META.clears} 次</span><span class="note ver">v${ZC_VER.v}・Build ${ZC_VER.b}</span></div></div>
  <div class="hcats">${CATS.map(([k,n,d])=>`<button class="hcat" data-cat="${k}"><span class="hico" data-icon="${k}"></span><b>${n}</b><small>${d}</small></button>`).join('')}</div>
  <div class="hfoot"><span class="avrow">${avH(MYPID,'玩家','#c8ad70','')}<span class="avbt"><button class="btn" data-m="avpick">頭像</button>${avOk(AVS[MYPID])?'<button class="btn" data-m="avdel">移除</button>':''}</span><input type="file" id="avfile" accept="image/*" hidden></span><div class="hmain">
  ${saved&&saved.G&&!saved.G.over?(saved.G.v9&&saved.G.dl===DAYS&&!saveGone(saved.G)?`<button class="btn" data-m="resume">讀取存檔<small>${esc(saved.G.players[0].name)}・${LV[saved.G.lv]?LV[saved.G.lv].n:''}</small></button>`:`<button class="btn" disabled>讀取存檔<small>舊版本的存檔，請重新開一局</small></button>`):''}<button class="btn" data-m="host" ${NET.room?'':'disabled'}>開房間<small>用上次的角色，大廳裡可以改</small></button><button class="btn" data-m="join" ${NET.room?'':'disabled'}>加入房間<small>輸入房號</small></button><button class="btn" data-m="unlock">收藏與解鎖</button><button class="btn" data-m="settings">設定</button></div></div></div>`);
  {const hm=$('.hmain');if(hm)hm.style.setProperty('--n',hm.children.length)}
  bindAvatar()}
// v0.29.0（主人 2026-11-17 02:48）：帳號放在開始畫面，進遊戲前就登入、拿到雲端進度，讀存檔才不會讀到舊的；設定裡也可以打開帳號頁
function gateAcct(){const el=$('#gacct');if(!el)return;if(!acctOn()||BOOTED){el.hidden=true;return}const A=ACCT,g=!!A.user;el.hidden=false;
  if(A.ask){el.innerHTML=`<b>雲端和這台裝置的進度不一樣，要用哪一份？</b><span>雲端：${acctSum(A.ask.cloud.k||{})}</span><span>這台裝置：${acctSum(A.ask.loc||acctLocal())}</span><div class="row"><button class="btn" data-ga="acctcloud">用雲端的</button><button class="btn" data-ga="acctlocal">用這台裝置的</button></div>`;return}
  el.innerHTML=`<b>帳號：${g?'Google・'+esc(A.st.name||''):'幽靈帳號（進度只存在這台裝置）'}</b><div class="row">${g?'<button class="btn" data-ga="acctout">登出</button>':`<button class="btn" data-ga="acctgo" ${A.busy?'disabled':''}>${A.busy?'登入中…':'綁定 Google（雲端同步）'}</button>`}</div>${A.err?`<span class="bad">${esc(A.err)}</span>`:''}`}
$('#gacct').addEventListener('click',e=>{const b=e.target.closest('[data-ga]');if(!b||b.disabled)return;const m=b.dataset.ga;
  if(m==='acctgo')acctLogin();else if(m==='acctout')acctLogout();else if(m==='acctcloud')acctChoose('cloud');else if(m==='acctlocal')acctChoose('local')});
function bindAvatar(){const af=$('#avfile');if(af)af.addEventListener('change',()=>{const f=af.files&&af.files[0];if(f)loadAvatar(f)})}
// 劇情角色、訪客的選角頁
let RCAT='story';
function rosterOf(cat){return cat==='guest'?Object.entries(GUESTS).map(([k,g])=>({k,n:g.n,role:g.role,d:g.d,cost:GUEST_COST})):[...selectableJobs().map(([k,j])=>({k,n:j.n,role:j.role,d:j.d,cost:JOB_COST})),...Object.entries(PRESETS).map(([k,p])=>({k,n:p.n,role:p.role,d:p.d,cost:p.lock}))]}
function charDetail(k){const J=JOBS[k],pr=PRESETS[k]||GUESTS[k];const st=J?Object.assign({},J.st):pr.st;const td=J?talDef(J.tal):null,skd=J?cskDef(J.sk):null,tb=td?td.st:(pr.bon||{});
  const R=rulerR(Object.keys(STN).map(s=>st[s]+(tb[s]||0)));const rows=Object.keys(STN).map(s=>`<div class="cstat"><b>${STN[s]}</b>${ruler(st[s],tb[s]||0,R)}<span>${st[s]}${tb[s]?` +${tb[s]}＝${st[s]+tb[s]}`:''}</span></div>`).join('');
  const gear=(J?J.gear:pr.gear).map(([id])=>WEAP[id].n),items=Object.entries((J?J.items:pr.items)||{}).map(([i,q])=>ITEMS[i].n+(q>1?'×'+q:''));
  const ab=J?`<b>天賦・${td.n}</b>：${td.d}<br><b>技能・${skd.n}</b>：${skd.d}`:pr.core?maggieAbilityRows(pr).join('<br>'):`<b>${pr.p}</b>：${pr.pd}<br><b>${pr.actn}</b>：${pr.actd}`;
  // v0.33.0 訪客：專武技能、代價、立繪
  const wsk=!J&&pr.img&&GUESTS[k]?(pr.gear||[]).flatMap(([id])=>WEAP[id].sk.map(x=>`<br><b>${SKILL[x].n}</b>：${SKILL[x].d}`)).join('')+(pr.xd?`<br>${pr.xd}`:''):'';
  const tx=`<b>${J?J.n+'・'+J.role:pr.n+'・'+pr.role}</b><small>${J?J.d:pr.d}</small>${rows}<small>${ab}${wsk}<br>初始物品：${[...gear,...items].join('、')||'無'}${(J||pr).usd?`；現金 $${(J||pr).usd}`:''}。另外可以帶 ${FIXED_LOAD+packs()} 點物品。</small>`;
  return !J&&pr.img?`<div class="det gdet"><img class="gimg" data-zc-src="img/${pr.img}.webp" alt=""><div class="gtx">${tx}</div></div>`:`<div class="det">${tx}</div>`}
function showRoster(cat){SCR='roster';RCAT=cat;const L=rosterOf(cat);let sel=L.find(x=>x.k===CB.kind)?CB.kind:(L[0]||{}).k;
  if(sel)CB.kind=sel;
  const body=L.length?`<div class="cards">${L.map(x=>{const own=unlocked(lockId(x.k));return `<button class="card ${sel===x.k?'on':''}" data-rsel="${x.k}"><b>${x.n}</b><em>${x.role}${own?'':`　${x.cost} 碎片`}</em><small>${x.d}</small></button>`}).join('')}</div>`+(sel?charDetail(sel):''):`<p class="note">還沒有訪客角色。朋友用角色設定表填好角色之後，會加到這裡，每個 ${GUEST_COST} 碎片解鎖。</p>`;
  const own=sel&&unlocked(lockId(sel));const cost=sel?(rosterOf(cat).find(x=>x.k===sel)||{}).cost:0;
  scr(`<div class="sh"><h2>${cat==='guest'?'訪客':'劇情角色'}</h2><span class="shard">碎片 ${META.shards}</span><button class="btn" data-m="menu">返回</button></div><div class="sbody">${body}</div>
   <div class="cfoot">${sel?(own?`<span>已解鎖</span><button class="btn" data-m="rpick">選這個角色</button>`:`<span>需要 ${cost} 碎片</span><button class="btn" data-ubuy="${lockId(sel)}" ${META.shards>=cost?'':'disabled'}>解鎖</button>`):''}</div>`)}
// 選好角色之後：單人或連線
function showPlay(){SCR='play';const who=CB.kind==='custom'?(CB.name||'倖存者'):JOBS[CB.kind]?`${JOBS[CB.kind].n}・${JOBS[CB.kind].role}`:(PRESETS[CB.kind]||GUESTS[CB.kind]).n;
  scr(`<div class="sh"><h2>要怎麼玩？</h2><span class="shard">${esc(who)}</span><button class="btn" data-m="backc">返回</button></div><div class="sbody"><div class="mlist">
  <button class="btn" data-m="solo"><b>單人遊戲</b><small>從 301 號房醒來</small></button>
  <button class="btn" data-m="host" ${NET.room?'':'disabled'}><b>開房間</b><small>產生房號，最多 ${MAXP} 人一起玩</small></button>
  <button class="btn" data-m="join" ${NET.room?'':'disabled'}><b>加入房間</b><small>輸入房主給你的房號</small></button>
  ${roomNote()}</div></div>`)}
function showUnlock(){
  SCR='unlock';
  scr(`<div class="sh"><h2>收藏與解鎖</h2><span class="shard">碎片 ${META.shards}</span><button class="btn" data-m="menu">返回</button></div><div class="sbody"><div class="ulist">${UNLOCKS.map(u=>{const have=unlocked(u.id);const blocked=u.need&&!unlocked(u.need);return `<div class="urow"><b>${u.n}</b><small class="shard">${have?'已解鎖':u.cost+' 碎片'}</small>${have?'':`<button class="btn" data-buy="${u.id}" ${META.shards>=u.cost&&!blocked?'':'disabled'}>解鎖</button>`}</div>`}).join('')}</div>
  <p class="note">死亡也會拿到碎片：通過的區域越多、擊倒越多，拿得越多。走到結局拿得最多，不同結局給的碎片不同。</p></div>`)}
// v0.28.0 帳號頁：幽靈帳號／綁定 Google（只在自己的網站）
function showAcct(){SCR='acct';const A=ACCT,g=!!A.user,loc=acctLocal();
  let body;
  if(A.ask){body=`<p>雲端和這台裝置的進度不一樣，要用哪一份？沒選的那一份會被蓋掉。</p><div class="ulist"><div class="urow"><b>雲端的進度</b><small>${acctSum(A.ask.cloud.k||{})}</small><button class="btn" data-m="acctcloud">用雲端的</button></div><div class="urow"><b>這台裝置的進度</b><small>${acctSum(loc)}</small><button class="btn" data-m="acctlocal">用這台裝置的</button></div></div>`}
  else body=`<div class="ulist"><div class="urow"><b>${g?'Google 帳號':'幽靈帳號'}</b><small>${g?esc(A.st.name||'')+'・進度會同步到雲端，換手機或換電腦登入同一個帳號就能接著玩':'進度只存在這台裝置；換手機、換電腦或清除瀏覽器資料就會不見'}</small>${g?'<button class="btn" data-m="acctout">登出</button>':`<button class="btn" data-m="acctgo" ${A.busy?'disabled':''}>${A.busy?'登入中…':'綁定 Google'}</button>`}</div>
    <div class="urow"><b>目前的進度</b><small>${acctSum(loc)}</small>${g?'<button class="btn" data-m="acctsync">現在同步</button>':''}</div></div>
    <p class="note">${g?'登出之後存檔還留在這台裝置，玩家可以繼續用幽靈帳號玩。':'綁定之後，這台裝置目前的進度會上傳成這個 Google 帳號的存檔。只會用到 Google 帳號的編號和名字，不會拿到密碼。'}${A.err?'<br><span class="bad">'+esc(A.err)+'</span>':''}</p>`;
  scr(`<div class="sh"><h2>帳號</h2><button class="btn" data-m="menu">返回</button></div><div class="sbody">${body}</div>`)}
/* ---- 建立角色 ---- */
const statUsed=()=>Object.values(CB.st).reduce((a,b)=>a+b,0);
const packs=()=>(unlocked('pack1')?1:0)+(unlocked('pack2')?1:0);
const loadPts=()=>loadMax()-Object.entries(CB.load).reduce((a,[k,q])=>a+(LOADOUT[k]?LOADOUT[k].c*q:0),0);
const loadMax=()=>(CB.kind==='custom'?LOADOUT_PTS:FIXED_LOAD)+packs();
function startCreate(mode){CMODE=mode;CTAB='who';if(CB.kind!=='custom'&&(!lockId(CB.kind)||!unlocked(lockId(CB.kind))))CB.kind='custom';if(!CB.st||CB.st.WIL!=null||CB.st.CON==null||Object.values(CB.st).reduce((a,b)=>a+(+b||0),0)>STAT_PTS)CB.st={STR:0,AGI:0,CON:0,PER:0,INT:0,CHA:0};if(!CB.load)CB.load={};for(const k of Object.keys(CB.load||{}))if(!LOADOUT[k])delete CB.load[k];if(!TALENT[CB.tal])CB.tal=null;if(!CSKILL[CB.sk])CB.sk=null;delete CB.ab;delete CB.bg;while(loadPts()<0){const k=Object.keys(CB.load)[0];if(!k)break;delete CB.load[k]}showCreate()}
function showCreate(){
  SCR='create';const pr=PRESETS[CB.kind]||GUESTS[CB.kind]||JOBS[CB.kind];const J=JOBS[CB.kind];
  const tabs=pr?[['who','角色'],['ld','物品']]:[['who','角色'],['st','屬性'],['tal','天賦'],['sk','技能'],['ld','物品']];
  let body='';
  if(CTAB==='who'){
    if(pr)body=charDetail(CB.kind);
    else body=`<p class="note">名字</p><input class="inp" id="cname" maxlength="10" placeholder="輸入角色名字" value="${esc(CB.name)}"><p class="note">接下來依序分配屬性、選一個天賦、選一個技能、挑選帶進旅館的物品。</p>`;
  }else if(CTAB==='st'){
    const bg=TALENT[CB.tal]||{st:{}};
    body=`<p class="note">分配 ${STAT_PTS} 點，每項 0～${STAT_MAX}（天賦加成另計）。生命＝10＋體質×3，防禦＝10＋敏捷÷2，背包＝8＋力量格；力量每 3 點讓近戰被打中時減傷 1；隊上統帥最高的人讓全隊壓力累積變慢（單人加倍）。每把武器的命中、傷害各看一種能力，寫在武器說明裡。每升一級生命 +1、壓力稍減，每 2 級命中 +1，另給 1 點能力點：自己配的點數 0～4 每 +1 花 1 點、5～9 花 2 點、10～14 花 3 點，依此類推，沒有上限。</p>`+(()=>{const R=rulerR(Object.keys(STN).map(s=>CB.st[s]+(bg.st[s]||0)));return Object.keys(STN).map(s=>{const b=bg.st[s]||0;return `<div class="cstat"><b>${STN[s]}</b><span class="rlw">${ruler(CB.st[s],b,R)}<em>${CB.st[s]}${b?` +${b}＝${CB.st[s]+b}`:''}</em></span><div class="pm"><button class="btn" data-st="${s}" data-d="-1" ${CB.st[s]<=0?'disabled':''}>−</button><button class="btn" data-st="${s}" data-d="1" ${CB.st[s]>=STAT_MAX||statUsed()>=STAT_PTS?'disabled':''}>＋</button></div><small>${STD[s]}</small></div>`}).join('')})();
  }else if(CTAB==='tal'){
    body=`<p class="note">天賦：選一個，能力 +1，並帶一個被動效果。</p><div class="cards">${Object.entries(TALENT).map(([k,a])=>`<button class="card ${CB.tal===k?'on':''}" data-tal="${k}"><b>${a.n}</b><em>${Object.entries(a.st).map(([s,v])=>STN[s]+' +'+v).join('　')}</em><small>${a.d}</small></button>`).join('')}</div>`;
  }else if(CTAB==='sk'){
    const PERN={fight:'每場一次',area:'每區域一次',free:'不限次數'};
    body=`<p class="note">技能：選一個，戰鬥或探索時主動使用。</p><div class="cards">${Object.entries(CSKILL).map(([k,a])=>`<button class="card ${CB.sk===k?'on':''}" data-csk="${k}"><b>${a.n}</b><em>${PERN[a.per]}${a.ctl?'　控制':''}</em><small>${a.d}</small></button>`).join('')}</div>`;
  }else if(CTAB==='ld'){
    body=`<div class="ldleft">物品點數　剩 <b>${loadPts()}</b>／${loadMax()}　<small>每件標示要花幾點，同一項最多 3 次；槍只能在遊戲裡找到</small></div>`+[1,2,3].map(c=>`<div class="cat">每件 ${c} 點</div>`+Object.entries(LOADOUT).filter(([k,L])=>L.c===c).map(([k,L])=>{const q=CB.load[k]||0;const g=k.startsWith('g:');const n=g?WEAP[k.slice(2)].n:ITEMS[k].n;const W=g&&WEAP[k.slice(2)];const d=g?`<span class="wtag">${W.hands===2?'雙手・':''}${W.dt.map(x=>DT[x]).join('／')}${W.kind==='ranged'?'・遠程':''}</span>${ldFml(W)}　${W.d}`:ITEMS[k].d;return `<div class="strow"><div><b>${n}${L.q>1?' ×'+L.q:''}</b><span class="cost">${L.c} 點</span></div><small>${d}</small><div class="pm"><button class="btn" data-ld="${k}" data-d="-1" ${q<=0?'disabled':''}>−</button><span>${q}</span><button class="btn" data-ld="${k}" data-d="1" ${loadPts()<L.c||q>=3?'disabled':''}>＋</button></div></div>`}).join('')).join('');
  }
  const TB=TALENT[CB.tal]||{n:'',st:{}},jtd=J?talDef(J.tal):null;const need=!pr&&(!TALENT[CB.tal]||!CSKILL[CB.sk]);const pst=J?{CON:J.st.CON+(jtd.st.CON||0),INT:J.st.INT+(jtd.st.INT||0)}:pr?pr.st:null;const hp=pr?10+pst.CON*3+(J&&J.tal==='tough'?4:0):10+(CB.st.CON+(TB.st.CON||0))*3+(CB.tal==='tough'?4:0);const sanv=pr?10+pst.INT+(J&&J.tal==='calm'?2:0)-(J&&J.tal==='immune'?1:0):10+CB.st.INT+(TB.st.INT||0)+(CB.tal==='calm'?2:0)-(CB.tal==='immune'?1:0);
  const foot=pr?`<span>${esc(J?J.n:pr.n)}</span><span>物品點數 剩 <b>${loadPts()}</b>／${loadMax()}</span><span>生命 <b>${hp}</b></span>`:`<span>屬性點 剩 <b>${STAT_PTS-statUsed()}</b>／${STAT_PTS}</span><span>天賦 ${TALENT[CB.tal]?`<b>${TB.n}</b>`:'<b class="miss">未選</b>'}</span><span>技能 ${CSKILL[CB.sk]?`<b>${CSKILL[CB.sk].n}</b>`:'<b class="miss">未選</b>'}</span><span>物品點數 剩 <b>${loadPts()}</b>／${loadMax()}</span><span>生命 <b>${hp}</b></span>`;
  scr(`<div class="sh"><h2>${pr?(GUESTS[CB.kind]?'訪客角色':'劇情角色'):'建立倖存者'}</h2><span class="shard">${CMODE==='pre'?'':CMODE==='host'?'房間 '+NET.code+'（房主）':'房間 '+NET.code}</span><button class="btn" data-m="${CMODE==='pre'?(pr?'rback':'menu'):'lobby'}">返回</button></div>
   <div class="ctabs">${tabs.map(([k,l])=>`<button class="btn ${CTAB===k?'on':''}" data-ctab="${k}">${l}</button>`).join('')}</div>
   <div class="sbody" id="cbody">${body}</div>
   <div class="cfoot">${foot}<button class="btn" data-m="cdone" ${need?'disabled':''}>${CMODE==='pre'?'下一步':'完成'}</button></div>`);
  const ci=$('#cname');if(ci)ci.addEventListener('input',()=>{CB.name=ci.value});
  bindAvatar()}
// 頭像：裁成正方形、縮到 80×80，存在這台裝置上；連線時另外送給房主和隊友
function loadAvatar(file){if(!/^image\//.test(file.type||'')){toast('請選擇圖片檔。');return}const rd=new FileReader();rd.onload=()=>{const im=new Image();im.onload=()=>{
  const S=80,c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d');const m=Math.min(im.width,im.height);x.fillStyle='#111';x.fillRect(0,0,S,S);x.drawImage(im,(im.width-m)/2,(im.height-m)/2,m,m,0,0,S,S);
  let q=.8,u=c.toDataURL('image/jpeg',q);while(u.length>9000&&q>.3){q-=.1;u=c.toDataURL('image/jpeg',q)}
  if(!avOk(u)){toast('這張圖片沒辦法用，換一張試試。');return}LS.set('zc8-avatar',u);AVS[MYPID]=u;if(NET.r&&ROLE==='client'&&NET.build)sendAv();if(ROLE==='host')send({t:'av',d:{pid:MYPID,d:u}});if(SCR==='menu')showMenu();else showCreate()};im.onerror=()=>toast('讀不到這張圖片。');im.src=rd.result};rd.readAsDataURL(file)}
/* v0.32.0 建角物品：武器寫出命中、傷害公式與耐久（主人 2026-11-18） */
function ldFml(W){const [n,sd]=W.dd||[1,2];return `<span class="wfml">命中看${W.st.map(x=>STN[x]).join('或')}${W.hit?`（準度 ${W.hit>0?'+':'−'}${Math.abs(W.hit)}）`:''}｜傷害 ${n}d${sd}${W.ds?`＋${STN[W.ds]}÷2`:'（不看能力）'}${W.heavy?`｜力量 ${W.heavy} 以下命中 −2`:''}${W.dur?`｜耐久 ${W.dur}`:''}${W.ammo&&ITEMS[W.ammo]?`｜用${ITEMS[W.ammo].n}`:''}</span>`}
function buildOut(){CB=normalizeBuild(CB);const b=JSON.parse(JSON.stringify(CB));b.pid=MYPID;b.packs=packs();if(b.kind==='custom'&&!b.name.trim())b.name='倖存者';if(JOBS[b.kind])b.name=JOBS[b.kind].n;LS.set('zc9-build',CB);return b}
/* ---- 房間 ---- */
const bName=b=>{if(!b)return '';const pr=PRESETS[b.kind]||GUESTS[b.kind]||(JOBS[b.kind]&&!RETIRED_JOBS.has(b.kind)?JOBS[b.kind]:null);return pr?pr.n:b.name||'無名'};
function showJoin(){SCR='join';
  scr(`<div class="sh"><h2>加入房間</h2><button class="btn" data-m="menu">返回</button></div><div class="sbody"><p class="note" style="text-align:center">輸入房主畫面上的四位數房號</p><div class="code">${(JOIN+'____').slice(0,4)}</div><div class="keys">${[1,2,3,4,5,6,7,8,9,0].map(n=>`<button class="btn" data-key="${n}">${n}</button>`).join('')}</div><div class="seg" style="justify-content:center"><button class="btn" data-key="del">刪除</button><button class="btn" data-m="dojoin" ${JOIN.length===4?'':'disabled'}>加入</button></div><p class="note" id="jmsg" style="text-align:center"></p></div>`)}
function lobbyPlayers(){
  if(ROLE==='host'){const sv=LOBBY.load?LOBBY.load.G.players:[];const svP=pid=>sv.find(p=>p.pid===pid);
    const a=[{pid:MYPID,name:svP(MYPID)?svP(MYPID).name+'（存檔）':NET.build?bName(NET.build):'（房主還沒建角）',ready:!!(NET.build||svP(MYPID)),host:1,build:NET.build,saved:!!svP(MYPID)}];
    for(const x of NET.lobby){const pr=x.presence;if(a.some(y=>y.pid===pr.pid))continue;if(svP(pr.pid)){a.push({pid:pr.pid,name:svP(pr.pid).name+'（存檔）',ready:!!pr.ready,saved:true});continue}a.push({pid:pr.pid,name:pr.build?bName(pr.build):'（建立角色中）',ready:!!(pr.ready&&pr.build),build:pr.build})}
    return a}
  return [...NET.lobby].sort((a,b)=>(b.presence.host?1:0)-(a.presence.host?1:0)).map(x=>{const pr=x.presence;return {pid:pr.pid,name:pr.host?(pr.name||'房主'):pr.build?bName(pr.build):'（建立角色中）',ready:pr.host?1:!!(pr.ready&&pr.build),host:pr.host}})}
function drawLobby(){if(SCR==='lobby')showLobby()}
function showLobby(){
  SCR='lobby';const ps=lobbyPlayers();const host=ROLE==='host';
  const o=host?LOBBY.opts:(NET.hostPres&&NET.hostPres.opts)||{cd:'off',sec:20,diff:'normal'};const dk=DIFF[o.diff]?o.diff:'normal';
  const cdn={off:'關閉',host:'房主按下才倒數',force:'強制倒數'};
  const readyN=ps.filter(p=>p.ready).length;
  const myb=NET.build;
  scr(`<div class="sh"><h2>房間</h2><span class="shard">${host?'你是房主':'等待房主開始'}</span><button class="btn" data-m="leave">離開</button></div>
  <div class="sbody"><div class="two"><div><p class="note" style="text-align:center">把這組房號告訴隊友</p><div class="code">${NET.code}</div>
   ${!host&&!NET.hostPeer?`<p class="note" style="text-align:center;color:#d9918b">還沒找到房主。請確認房號${NET.kind==='claude'?'，並確認房主有把這個頁面分享給你':''}。</p>`:''}
   <p class="note">難度：<b>${DIFF[dk].n}</b>${host?'':'　'+DIFF[dk].d}</p>${host?`<div class="cards dcards">${diffCards(dk,'ldif')}</div>`:''}
   <p class="note">倒數：${cdn[o.cd]}${o.cd!=='off'?`（${o.sec} 秒）`:''}</p>
   ${host?`<div class="seg">${Object.entries(cdn).map(([v,l])=>`<button class="btn ${o.cd===v?'on':''}" data-lcd="${v}">${l}</button>`).join('')}</div><div class="seg">${[15,20,30].map(v=>`<button class="btn ${o.sec===v?'on':''}" data-lsec="${v}">${v} 秒</button>`).join('')}</div><p class="note">關閉：等所有人都投票。房主按下才倒數：房主可以隨時催促。強制倒數：每個選擇和每個回合都有時間限制，時間到了自動決定。</p>`:''}
  </div><div><div class="plist">${ps.map((p,i)=>`<div class="prow">${avH(p.pid,p.name,COLS[i%COLS.length],'big')}<b>${esc(p.name)}${p.pid===MYPID?'（你）':''}</b><small class="${p.ready?'ok':''}">${i>=MAXP?'觀戰':p.host?'房主':p.ready?'準備好了':'還沒好'}</small></div>`).join('')}</div>
   <p class="note">最多 ${MAXP} 人；超過的人只能觀戰。${host?'所有人按下「準備」之後才能開始。':'建好角色後按「準備」；要改角色可以先取消準備。'}</p>
   ${host&&LS.get('zc7-mpsave',null)?`<div class="seg"><button class="btn ${LOBBY.load?'on':''}" data-m="loadmp">${LOBBY.load?'已載入多人存檔（點一下取消）':'讀取多人存檔'}</button></div>${LOBBY.load?`<p class="note">存檔裡的角色：${LOBBY.load.G.players.map(p=>esc(p.name)).join('、')}。他們加入房間就會自動接回；尚未連線的玩家暫停參與行動，重新連線後即可接回角色。</p>`:''}`:''}
   <div class="seg">${host&&LOBBY.load&&LOBBY.load.G.players.some(p=>p.pid===MYPID)?'':`<button class="btn" data-m="editc">${myb?'修改角色':'建立角色'}</button>`}${!host&&myb?`<button class="btn ${NET.ready?'on':''}" data-m="rdy">${NET.ready?'取消準備':'準備'}</button>`:''}${host?`<button class="btn" data-m="start" ${(LOBBY.load||myb)&&readyN>=Math.min(ps.length,MAXP)?'':'disabled'}>開始（${Math.min(readyN,MAXP)} 人）</button>`:''}</div></div></div></div>`)}
async function hostRoom(){LOBBY.load=null;LOBBY.opts.diff=UI.diff||'normal';
  const code=String(urnd(1000,9999));
  try{await openRoom(true,code)}catch(e){toast('連不上房間功能。');return}
  NET.build=buildOut();if(LS.get('zc7-mpsave',null))showLobby();else{NET.ready=true;setPres();showLobby()}}
async function joinRoom(){
  const code=JOIN;const msg=$('#jmsg');if(msg)msg.textContent='連線中……';
  try{await openRoom(false,code)}catch(e){if(msg)msg.textContent='連不上房間功能。';return}
  NET.build=null;
  for(let i=0;i<30&&!NET.hostPeer;i++)await wait(200);
  if(!NET.hostPeer){await leaveRoom();if(msg)msg.textContent=NET.kind==='claude'?'找不到這個房間。請確認房號，以及房主有把這個頁面分享給你。':'找不到這個房間。請確認房號，以及房主已經開好房間。';return}
  if(NET.hostPres&&NET.hostPres.started){toast('這局已經開始了，正在接回……');NET.build=buildOut();NET.ready=true;setPres();sendAv();requestSync();SCR='game';return}
  const sp=NET.hostPres&&NET.hostPres.savePids;if(sp&&sp.includes(MYPID)){NET.build={kind:'saved',name:'存檔角色'};NET.ready=false;setPres();showLobby();return}
  NET.build=buildOut();NET.ready=false;setPres();sendAv();showLobby()}
function startMP(){
  const ps=lobbyPlayers().filter(p=>p.ready).slice(0,MAXP);
  if(LOBBY.load){
    G=migrateG(JSON.parse(JSON.stringify(LOBBY.load.G)));fltReset();LOG=LOBBY.load.LOG||[];G.mode='mp';G.host=MYPID;G.opts=Object.assign({},LOBBY.opts);G.busy=0;G.cd=null;busy=false;
    const here=new Set(ps.map(p=>p.pid));
    for(const p of G.players)p.away=here.has(p.pid)?0:1;
    for(const p of ps)if(!p.saved&&p.build&&!G.players.some(q=>q.pid===p.pid)&&G.players.length<MAXP){const np=makePlayer(Object.assign({},p.build,{pid:p.pid}),G.players.length);np.lv=1}
    NET.started=1;setPres();
    out('—— 冒險繼續 ——','hd',true);out('上一次的調查中斷了。大家回到中斷前的那個地方，接著走。','sys',true);
    for(const p of G.players)out(p.away?`【連線通知】${nm(p)}尚未連線，暫停參與行動。`:`${nm(p)}（生命 ${Math.max(0,p.hp)}／${p.max}、${fstgN(p)}）`,'sys',true);
    reportEffects(true);reportGround();fullSync();showGame();if(G.fight&&G.fight.sneak)sneakResume();if(G.fight&&!G.fight.group)run(advance);else{startCd();push();draw()}
    return}
  newRun(ps.map(p=>Object.assign({},p.build,{pid:p.pid})),LOBBY.opts,'mp');
  NET.started=1;setPres();fullSync();showGame();run(()=>enterNode('A1'));
}
function showDiff(){SCR='diff';
  scr(`<div class="sh"><h2>選擇難度</h2><span class="shard">進去之後就不能改</span><button class="btn" data-m="playback">返回</button></div><div class="sbody"><div class="cards dcards">${diffCards(UI.diff,'dif')}</div><p class="note">碎片倍率：困難 ×1.3、真實 ×1.7。</p><div class="seg" style="justify-content:center"><button class="btn big" data-m="go">開始調查（${DIFF[UI.diff].n}）</button></div></div>`)}
function diffCards(cur,attr,dis){return Object.entries(DIFF).map(([k,d])=>`<button class="card ${cur===k?'on':''}" data-${attr}="${k}" ${dis?'disabled':''}><b>${d.n}</b><small>${d.d}</small></button>`).join('')}
function startSolo(){ROLE='solo';newRun([buildOut()],{diff:UI.diff},'solo');showGame();run(()=>enterNode('A1'))}
function resumeSolo(){const d=LS.get('zc7-save',null);if(!d||!d.G)return showMenu();if(!d.G.v9){toast('這是舊版本（還有章節時）的存檔，沒辦法接著玩，請重新開始。');return showMenu()}if(d.G.dl!==DAYS){toast('這是舊版本的存檔，請重新開一局。');return showMenu()}if(saveGone(d.G)){toast(SAVE_GONE_MSG);return showMenu()}ROLE='solo';G=migrateG(d.G);fltReset();LOG=d.LOG||[];G.busy=0;G.cd=null;busy=false;showGame();
  out('—— 冒險繼續 ——','hd',true);reportEffects(true);reportGround();if(G.fight&&!G.fight.group)run(advance);}
function onScr(b,d){
  sfx('click',.5);
  if(d.m==='menu'){if(ROLE!=='solo')leaveRoom();showMenu()}
  else if(d.m==='solo')showDiff();
  else if(d.m==='playback')showPlay();
  else if(d.m==='backc'){CMODE='pre';if(CB.kind==='custom'){CTAB='who';showCreate()}else showRoster(GUESTS[CB.kind]?'guest':'story')}
  else if(d.m==='rback')showRoster(GUESTS[CB.kind]?'guest':'story');
  else if(d.cat){if(d.cat==='custom'){CB.kind='custom';startCreate('pre')}else showRoster(d.cat)}
  else if(d.rsel){CB.kind=d.rsel;showRoster(RCAT)}
  else if(d.m==='rpick'){if(unlocked(lockId(CB.kind))){startCreate('pre')}}
  else if(d.ubuy){const u=UNLOCKS.find(x=>x.id===d.ubuy);if(u&&META.shards>=u.cost&&!unlocked(u.id)){META.shards-=u.cost;META.unlocked.push(u.id);saveMeta();sfx('ok')}showRoster(RCAT)}
  else if(d.m==='resume')resumeSolo();
  else if(d.m==='host')hostRoom();
  else if(d.m==='join'){JOIN='';showJoin()}
  else if(d.m==='dojoin')joinRoom();
  else if(d.m==='unlock')showUnlock();
  else if(d.m==='acct')showAcct();
  else if(d.m==='acctgo')acctLogin();
  else if(d.m==='acctout')acctLogout();
  else if(d.m==='acctsync'){acctPush().then(ok=>{toast(ok?'已同步到雲端。':'沒有同步成功，請確認網路。');showAcct()}).catch(()=>toast('沒有同步成功，請確認網路。'))}
  else if(d.m==='acctcloud')acctChoose('cloud');
  else if(d.m==='acctlocal')acctChoose('local');
  else if(d.m==='settings')panel('settings');
  else if(d.m==='lobby')showLobby();
  else if(d.m==='leave'){leaveRoom();showMenu()}
  else if(d.m==='rdy'){if(!NET.build)return;NET.ready=!NET.ready;setPres();sfx('click',.5);showLobby()}
  else if(d.m==='editc'){if(ROLE!=='host'&&NET.ready){NET.ready=false;setPres()}CMODE=ROLE==='host'?'host':'client';CTAB='who';showCreate()}
  else if(d.m==='start'){if(ROLE==='host'){enterFull(true);startMP()}}
  else if(d.m==='loadmp'){const sv=LS.get('zc7-mpsave',null);if(!LOBBY.load&&sv&&sv.G&&!sv.G.v9){toast('這是舊版本（還有章節時）的多人存檔，沒辦法接著玩，請重新開始。');return}if(!LOBBY.load&&sv&&sv.G&&sv.G.dl!==DAYS){toast('這是舊版本的多人存檔，請重新開一局。');return}if(!LOBBY.load&&sv&&sv.G&&saveGone(sv.G)){toast(SAVE_GONE_MSG);return}LOBBY.load=LOBBY.load?null:sv;setPres();showLobby()}
  else if(d.m==='go'){enterFull(true);startSolo()}
  else if(d.dif){UI.diff=d.dif;saveUI();showDiff()}
  else if(d.ldif){LOBBY.opts.diff=d.ldif;UI.diff=d.ldif;saveUI();setPres();showLobby()}
  else if(d.m==='cdone'){if(CB.kind==='custom'&&(!TALENT[CB.tal]||!CSKILL[CB.sk])){toast('還沒選天賦或技能。');return}const b=buildOut();if(CMODE==='pre')showPlay();else{NET.build=b;NET.ready=ROLE==='host';setPres();sendAv();showLobby()}}
  else if(d.m==='avpick'){const f=$('#avfile');if(f)f.click()}
  else if(d.m==='avdel'){LS.del('zc8-avatar');delete AVS[MYPID];if(NET.r&&ROLE==='client')sendAv();if(ROLE==='host')send({t:'av',d:{pid:MYPID,d:null}});if(SCR==='menu')showMenu();else showCreate()}
  else if(d.key!=null){if(d.key==='del')JOIN=JOIN.slice(0,-1);else if(JOIN.length<4)JOIN+=d.key;showJoin()}
  else if(d.buy){const u=UNLOCKS.find(x=>x.id===d.buy);if(u&&META.shards>=u.cost&&!unlocked(u.id)){META.shards-=u.cost;META.unlocked.push(u.id);saveMeta();sfx('ok')}showUnlock()}
  else if(d.ctab){CTAB=d.ctab;showCreate()}
  else if(d.st){const v=CB.st[d.st]+(+d.d);if(v>=0&&v<=STAT_MAX&&(+d.d<0||statUsed()<STAT_PTS))CB.st[d.st]=v;showCreate()}
  else if(d.tal){CB.tal=d.tal;showCreate()}
  else if(d.csk&&SCR==='create'){CB.sk=d.csk;showCreate()}
  else if(d.ld){const q=(CB.load[d.ld]||0)+(+d.d);if(q<=0)delete CB.load[d.ld];else if(+d.d<0||(loadPts()>=LOADOUT[d.ld].c&&q<=3))CB.load[d.ld]=q;showCreate()}
  else if(d.lcd){LOBBY.opts.cd=d.lcd;setPres();showLobby()}
  else if(d.lsec){LOBBY.opts.sec=+d.lsec;setPres();showLobby()}
}
/* ================= 橫向、全螢幕與啟動 ================= */
function layout(){
  const st=$('#stage'),W=window.innerWidth,H=window.innerHeight;
  // 輸入文字時暫時不轉向，讓手機鍵盤和輸入框方向一致
  const typing=document.activeElement&&/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)&&document.activeElement.type!=='file';
  // v0.55.1（主人 2026-11-23）：這是橫向遊戲，從開頭的「進入遊戲」畫面起，手機直拿一律轉成橫向，拿掉畫面方向設定
  // （能真的全螢幕時手機自己會轉，就不用再轉）；只有打字時暫時不轉，讓鍵盤方向一致
  const rot=H>W&&!typing;
  st.classList.remove('r90');
  if(rot){st.classList.add('r90');st.style.width=H+'px';st.style.height=W+'px'}else{st.style.width=W+'px';st.style.height=H+'px'}
  const sw=rot?H:W,sh=rot?W:H;
  st.classList.toggle('compact-tools',sw<=1100);st.classList.toggle('short',sh<=480);st.classList.toggle('narrow',sw<=700);st.classList.toggle('tall',!rot&&sh>sw);
  st.style.setProperty('--fs',(sh<=480?14:16)+'px');
  // v0.21.0 朋友回饋：大螢幕（含電腦全螢幕）整個畫面等比放大，不再擠在中間一小塊
  const Z=!rot&&sw>=1280&&sh>=720?Math.min(sw/1280,sh/720):1;
  if(Z>1.04){st.style.zoom=Z;st.style.width=(W/Z)+'px';st.style.height=(H/Z)+'px'}else st.style.zoom='';
}
/* v0.83.0（主人 2026-12-08）：手機直拿、沒進全螢幕時 #stage 用 CSS 轉 90 度（.r90），Android Chrome 不會跟著手指捲動轉過的區塊（紀錄、選項、背包都拖不動）。
   轉向時自己把手指位移換算成區塊內捲動：畫面轉了順時針 90 度，手指往右＝內容往下（scrollTop += dx）、手指往下＝內容往左（scrollLeft -= dy）。
   移動超過 R90_DRAG_MIN 像素才算拖曳（點按不受影響），拖曳後吃掉那次點擊。沒轉向時完全不攔，交給瀏覽器。tests/r90-drag.test.cjs、tests/r90-drag.cjs 檢查。 */
const R90_DRAG_MIN=6;let R90_T=null;
function r90Scroller(el){for(let e=el;e&&e.id!=='stage';e=e.parentElement){const cs=getComputedStyle(e);if(/(auto|scroll)/.test(cs.overflowY+cs.overflowX)&&(e.scrollHeight>e.clientHeight+1||e.scrollWidth>e.clientWidth+1))return e}return null}
function r90TouchStart(ev){R90_T=null;const st=$('#stage');if(!st||!st.classList.contains('r90')||!ev.touches||ev.touches.length!==1)return;const t=ev.touches[0];R90_T={x:t.clientX,y:t.clientY,el:r90Scroller(ev.target),moved:false}}
function r90TouchMove(ev){const T=R90_T;if(!T||!T.el||!ev.touches||ev.touches.length!==1)return;const t=ev.touches[0],dx=t.clientX-T.x,dy=t.clientY-T.y;
  if(!T.moved&&Math.abs(dx)+Math.abs(dy)<R90_DRAG_MIN)return;T.moved=true;if(ev.cancelable)ev.preventDefault();T.el.scrollTop+=dx;T.el.scrollLeft-=dy;T.x=t.clientX;T.y=t.clientY}
function r90Click(ev){if(R90_T&&R90_T.moved){ev.stopPropagation();ev.preventDefault();R90_T=null}}
function r90TouchEnd(){if(R90_T&&!R90_T.moved)R90_T=null}
document.addEventListener('touchstart',r90TouchStart,{passive:true,capture:true});document.addEventListener('touchmove',r90TouchMove,{passive:false,capture:true});
document.addEventListener('touchend',r90TouchEnd,{passive:true,capture:true});document.addEventListener('click',r90Click,true);
let rzT=null;function onResize(){clearTimeout(rzT);rzT=setTimeout(layout,120)}
window.addEventListener('resize',onResize);document.addEventListener('focusin',e=>{if(/^(INPUT|TEXTAREA)$/.test(e.target.tagName))layout()});document.addEventListener('focusout',e=>{if(/^(INPUT|TEXTAREA)$/.test(e.target.tagName))setTimeout(layout,60)});window.addEventListener('orientationchange',onResize);
document.addEventListener('fullscreenchange',onResize);document.addEventListener('webkitfullscreenchange',onResize);
// 全螢幕並鎖定橫向；quiet＝開始遊戲時自動呼叫（已經是全螢幕就跳過，失敗只提示一次）
let FULL_WARNED=false;
async function enterFull(quiet){
  const el=document.documentElement;let ok=!!(document.fullscreenElement||document.webkitFullscreenElement);
  if(!ok){try{if(el.requestFullscreen){await el.requestFullscreen({navigationUI:'hide'});ok=true}else if(el.webkitRequestFullscreen){el.webkitRequestFullscreen();ok=true}}catch(e){}}
  let locked=false;try{if(ok&&screen.orientation&&screen.orientation.lock){await screen.orientation.lock('landscape');locked=true}}catch(e){}
  if(!ok&&(!quiet||!FULL_WARNED)){FULL_WARNED=true;toast('這個畫面不允許全螢幕，只能用轉向的畫面；鍵盤會維持直的。用 Chrome 開啟遊戲連結就能真的橫向全螢幕。')}
  layout();
}
let BOOTED=false;
function boot(full){if(BOOTED)return;BOOTED=true;$('#gate').hidden=true;audio();startBgm();if(full)enterFull();else layout();zcAssetEntry()}
document.addEventListener('visibilitychange',()=>{ZC_ASSET_LOADER.setPaused(document.hidden);if(document.hidden){stopAmbience();stopSfx();stopBgm()}else{if(UI.snd){audio();zcAssetCheckAudio();ZC_ASSET_LOADER.retry();syncAmbience()}if(UI.bgm)startBgm()}});
document.addEventListener('pointerdown',()=>{if(BOOTED&&!document.hidden&&!(G&&G.over)){if(UI.snd){audio();zcAssetCheckAudio()}if(UI.bgm)startBgm()}},{passive:true});
window.addEventListener('pagehide',()=>{stopAmbience();stopSfx();stopBgm()});
$('#gateGo').addEventListener('click',()=>boot(true));
$('#gateNo').addEventListener('click',()=>boot(false));
function zcAssetScope(){return G&&G.rid+':'+G.node+':'+(G.fight?.musicId||'')}
function zcAssetAudioPrompt(){const el=$('#zc-asset-audio');if(el)el.hidden=false}
function zcAssetCheckAudio(){if(!UI.snd||!AC)return;Promise.resolve(AC.state==='running'?null:AC.resume()).then(()=>{$('#zc-asset-audio').hidden=AC.state==='running'}).catch(zcAssetAudioPrompt)}
async function zcAssetPrepareFight(foes){const tasks=foes.filter(f=>!lurkHid(f)&&f.img).map(f=>ZC_ASSET_LOADER.image('img/'+f.img+'.webp',1));tasks.push(loadSlashVfx(),loadBluntVfx());
  for(const p of G.players)for(const h of ['R','L']){const {g,w}=handW(p,h);if(!g)continue;if(w.kind==='gun')tasks.push(loadGunVfx(g.id));else if(w.ammo==='arrow'||w.ammo==='bolt'){tasks.push(loadArrowVfx());if(UI.snd)tasks.push(ZC_ASSET_LOADER.sound('crossbowshot',1))}else if(w.dt?.includes('pierce'))tasks.push(loadPierceVfx())}
  if(UI.snd)tasks.push(ZC_ASSET_LOADER.sound(encounterStep(foes),1));await Promise.race([Promise.all(tasks),wait(1200)])}
/* v0.80.0（主人 2026-12-06：「統一就先載好」）：進場前把全部素材載好，畫面顯示 MB 與項目進度。
   網路慢：核心素材（字型、常用圖與音效）好了 6 秒後出現「先進遊戲」，其餘在背景繼續下載；25 秒完全沒進度或核心失敗，出現「重新載入資源」，可安全略過時也給「繼續遊戲」。 */
const zcMB=b=>(Math.max(0,b||0)/1048576).toFixed(1);
async function zcAssetEntry(force=false){const panel=$('#zc-asset-panel'),retry=$('#zc-asset-retry'),cont=$('#zc-asset-continue'),skip=$('#zc-asset-skip');panel.hidden=false;retry.hidden=cont.hidden=true;if(skip)skip.hidden=true;zcAssetCheckAudio();
  const t0=Date.now();if(skip)skip.onclick=()=>ZC_ASSET_LOADER.skip();
  const result=await ZC_ASSET_LOADER.foreground(p=>{const pr=$('#zc-asset-progress');pr.max=Math.max(1,p.totalBytes||p.total);pr.value=p.totalBytes?p.bytes:p.done;$('#zc-asset-status').textContent=p.preparing?'正在準備音效與圖像':'正在下載遊戲素材';
    const sz=$('#zc-asset-size');if(sz)sz.textContent=`${zcMB(p.bytes)}／${zcMB(p.totalBytes)} MB　（${p.done}／${p.total} 項）`;
    if(skip)skip.hidden=!(p.coreReady&&Date.now()-t0>=6000)},force);
  if(skip)skip.hidden=true;
  const finish=()=>{panel.hidden=true;showMenu();ZC_ASSET_LOADER.background()};
  if(result.ok||(result.skipped||result.auto)&&result.safe){finish();return}$('#zc-asset-status').textContent='部分資源尚未準備完成，請確認網路後再試。';retry.hidden=false;retry.onclick=()=>{audio();ZC_ASSET_LOADER.recoverMedia(true);startBgm();zcAssetEntry(true)};cont.hidden=!result.safe;cont.onclick=finish;
}
$('#zc-asset-audio').addEventListener('click',()=>{audio();zcAssetCheckAudio();startBgm()});
document.addEventListener('click',e=>{if(e.target.closest?.('[data-zc-asset-reset]')&&SCR==='menu'){ZC_ASSET_LOADER.reset().then(()=>toast('素材快取已清除，正在重新準備。'))}});
ZC_ASSET_LOADER.warm();ZC_ASSET_LOADER.register();ZC_ASSET_LOADER.observe();
layout();
