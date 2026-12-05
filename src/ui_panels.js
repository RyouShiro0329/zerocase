/* ---- 小隊下拉 ---- */
// v0.21.0 朋友回饋：隊伍欄看得到隊友的屬性（方便分工配點）、目前選了什麼、告知了什麼
function statWhy(p){const a=statEffects(p);return a.length?`<p class="note">目前影響（條件解除後恢復）：${a.map(effectText).map(esc).join('；')}</p>`:''}
// v0.21.0 朋友回饋：這一局做出來過的配方列在合成旁邊（只限這一局，新的一局清空，不跨局）
function knownTxt(){const ks=(G.known||[]).map(id=>RECIPES.find(r=>r.id===id)).filter(r=>r&&!r.special);return ks.length?`<div class="note" style="margin-top:8px"><b>這一局做過的</b><br>${ks.map(r=>esc(recipeText(r))).join('<br>')}</div>`:''}
function teamExtra(p){const effects=statEffects(p);const at=Object.keys(STN).map(s=>{const v=statMod(p,s),b=p.st[s]||0;const why=effects.filter(e=>!e.check&&e.mods[s]).map(e=>esc(e.label)+' '+sgn(e.mods[s])).join('、');return `<span>${STN[s]} ${b}${v!==b?`<em class="bad">→${v}</em><small>（${why}）</small>`:''}</span>`}).join('');
  let ch='';if(G.fight&&G.fight.pend&&G.fight.pend[p.pid]){try{ch=actLabel(p,G.fight.pend[p.pid])}catch(e){ch='已選好'}}
  else if(G.votes&&G.votes[p.pid]!=null){const b=document.querySelector(`#choices [data-ch="${G.votes[p.pid]}"] .cl`);ch=b?b.textContent:'已投票'}
  const tl=Object.values(G.told||{}).filter(x=>x.pid===p.pid).map(x=>x.t);
  return `<div class="chips"><span>現金 $${p.usd||0}</span></div><div class="chips tat">${at}${p.pts?`<span style="color:var(--gold)">可加點 ${p.pts}</span>`:''}</div>${ch?`<div class="chips"><span>選了：${esc(ch)}</span></div>`:''}${tl.length?`<div class="chips"><span>告知：「${esc(tl[tl.length-1])}」</span></div>`:''}${woundPanel(p)}`}
function drawDD(){const d=$('#tdd');if(!G){d.hidden=true;return}
  d.innerHTML=[...G.players].sort((a,b)=>(b.pid===MYPID)-(a.pid===MYPID)).map(p=>`<div class="tcard ${p.down?'dn':''} ${p.dead?'dd':''}">${av(p,1)}<div><div class="nm2"><b>${esc(p.name)}</b>${tallyMk(p,'sm')}<small>Lv${p.lv}　${roleN(p)}${MP()&&p.pid===MYPID?'（你）':''}　${p.dead?'死亡':p.leftBehind?'脫隊・等待離開區域':evacWaiting(p)?'已撤離・安全區等待':p.down?'瀕死':p.mad?'<span class="bad">失控</span>':''}</small></div>
   <div class="b2">${bar('hp','生命',Math.max(0,p.hp),p.max,' '+vbd(p.hp<p.max*.4,hpStg(p)),'p'+p.pid)}${shdBar(p,' ')}${bar('fe fs'+fstg(p),'壓力',fstg(p),4,` ${fstgN(p)}`)}${bar('in','感染',p.inf,100,' '+vbd(p.inf>=40,infStg(p)))}${bar('hu','飢餓',p.hun,10,' '+vbd(p.hun<=3,hunStg(p)))}${bar('th','口渴',p.thi,10,' '+vbd(p.thi<=3,thiStg(p)))}${bar('fg','疲勞',p.fat||0,8,' '+vbd((p.fat||0)>=4,fatStg(p)))}</div>
   <div class="chips"><span>${handTxt(p)}</span>${p.bleed?`<span class="bad">${p.bleed>1?'重度流血':'流血'}</span>`:''}${p.unbal?'<span class="bad">失衡</span>':''}${p.frac?'<span class="bad">骨折</span>':''}${p.humus?`<span class="bad">腐殖 ${p.humus}</span>`:''}${p.burn?`<span class="bad">燃燒 ${p.burn}</span>`:''}${p.held?'<span class="bad">被抓住</span>':''}${G.alarm&&p.pid===MYPID?`<span>警戒 ${G.alarm}／10</span>`:''}${p.pts&&p.pid===MYPID?`<span style="color:var(--gold)">可加點 ${p.pts}</span>`:''}</div>${teamExtra(p)}</div></div>`).join('');d.hidden=false;hpRun(d)}
/* ---- 面板 ---- */
function renderLog(){const l=$('#log');if(!l)return;l.innerHTML=LOG.filter(([h,c])=>logLineVisible(h,c)&&(c!=='hd'||h&&!/^[\s—─–-]+$/.test(h))).map(([h,c])=>`<p class="${c}">${logLineText(h,c)}</p>`).join('');scrollLog()}
function openOv(h){const box=$('#ov .box');const st=box?box.scrollTop:0;const lists=[...document.querySelectorAll('#ov .scr2, #ov .codex-body')].map(e=>e.scrollTop);
  $('#ov').innerHTML=`<div class="box wide">${h}</div>`;$('#ov').hidden=false;hpRun($('#ov'));
  if(OVK===OVK_LAST){const nb=$('#ov .box');if(nb)nb.scrollTop=st;[...document.querySelectorAll('#ov .scr2, #ov .codex-body')].forEach((e,i)=>{if(lists[i]!=null)e.scrollTop=lists[i]})}OVK_LAST=OVK}
function closeOv(){$('#ov').hidden=true;OVK=null;OVK_LAST=null}
let SEL=null,SLOTS=[],CMSG='',OVK=null,OVK_LAST=null,FIXK=null,SHOPSEL=0,SHOPMODE='buy',SHOPSHUT=false,SHOPKEY=null;
function craftMsg(t,ok){CMSG=t;if(ok)SLOTS=[];if(OVK==='craft')panel('craft');else if(OVK==='bag'){toast(t);panel('bag')}}
// 左欄：角色資料
function sheet(m){
  const pr=PRESETS[m.kind]||GUESTS[m.kind];const nx=XPT[m.lv-1];
  const ab=[];if(pr&&pr.core){ab.push(...maggieAbilityRows(pr))}else if(pr){ab.push(`<b>${pr.p}</b>　${pr.pd}`,`<b>${pr.actn}</b>　${pr.actd}`)}for(const t of m.traits){const td=talDef(t);if(td)ab.push(`<b>天賦・${td.n}</b>　${td.d}`)}
  if(m.skill&&cskDef(m.skill)){const C=cskDef(m.skill);const left=skLeft(m,m.skill);ab.push(`<b>技能・${C.n}</b>　${C.d}${C.per!=='free'?`　<small>${{fight:'每場一次',area:'每區域一次'}[C.per]}${left?'':'（已使用）'}</small>`:''}`);
    const can=teamHere(m)&&G.phase!=='fight'&&!G.busy&&!m.down&&!m.dead&&!m.mad,canEx=can&&G.phase==='node'&&G.ev==null;
    if(!G.fight&&(m.skill==='brew'||m.skill==='j_synth'))ab.push(ibt('data-brew="molotov"',`${C.n}：做一個燃燒瓶`,!left,can)+ibt('data-brew="sbandage"',`${C.n}：做消毒繃帶 ×2`,!left,can)+(m.skill==='j_synth'?ibt('data-brew="med"',`${C.n}：做急救敷料包`,!left,can):''));
    if(!G.fight&&(m.skill==='soothe'||m.skill==='j_triage'))ab.push(able().map(q=>ibt(`data-soothe="${q.pid}"`,q===m?`${C.n}（自己）`:`${C.n}：${esc(q.name)}`,!left,can)).join(''));
    if(!G.fight&&m.skill==='sense')ab.push(ibt('data-esense','凝神察看：降警戒並摸清周圍動靜',!left||G.senseLv===G.levels,canEx));
    if(!G.fight&&m.skill==='search')ab.push(ibt('data-esearch','翻箱倒櫃：花一點時間搜刮角落',!left,canEx))}
  if(m.kind==='dar'&&!G.fight){const can=G.phase==='node'&&!G.busy&&!m.down&&!m.dead&&G.ev==null;const cd=(m.darCd||0)>(G.clock||0);ab.push(ibt('data-bridge',cd?'靈界的橋樑：「祂」還沒有回應':'靈界的橋樑：請「祂」指路',cd||(G.dar&&G.dar.node===G.node),can))}
  if(pr&&pr.xd)ab.push(`<small>${pr.xd}</small>`);
  return `<div class="sheet"><div class="hd">${av(m,1)}<div><b>${esc(m.name)}</b><div class="ab">${roleN(m)}</div></div></div>
  ${vitBars(m)}
  <div class="kv"><span>等級</span><b class="lvt">${m.lv}　${tallyMk(m)}${m.pts?`　<b style="color:var(--gold)">可分配 ${m.pts} 點</b>`:''}</b>
  <span>防禦</span><b>${baseDef(m)}（10＋敏捷÷2）</b>${strBlock(m)?`<span>格擋</span><b>近戰減傷 ${strBlock(m)}</b>`:''}<span>減傷</span><b>${armorOf(m)}</b>${lvHit(m)?`<span>等級加成</span><b>命中 +${lvHit(m)}</b>`:''}<span>美金</span><b>$${m.usd||0}</b></div>
  <div>${(()=>{const R=rulerR(Object.keys(STN).map(s=>m.st[s]));return Object.keys(STN).map(s=>{const b=statMod(m,s)-m.st[s],bo=(m.bon&&m.bon[s])||0,c=lvCost(m,s);return `<div class="attr"><span>${STN[s]}</span>${ruler(stBase(m,s),bo,R)}<span>${bo?`${stBase(m,s)}＋${bo}＝${m.st[s]}`:m.st[s]}${b?(b>0?' +':' ')+b+'＝'+statMod(m,s):''}</span>${m.pts?`<button class="btn" data-lvl="${s}" ${m.pts<c||stBase(m,s)>=stCap(m,s)?'disabled':''}>＋${c>1?c:''}</button>`:'<span></span>'}</div>`}).join('')})()}${statWhy(m)}${m.pts?'<p class="note">每 +1：0～4 花 1 點、5～9 花 2 點、10～14 花 3 點，依此類推。</p>':''}</div>
  <div class="ab">${ab.join('<br>')}</div></div>`}
const ibt=(attr,l,dis,can)=>`<button class="btn" ${attr} ${dis||!can?'disabled':''}>${l}</button>`;
// 中欄：裝備欄（右手、左手、頭、身體、手臂、腿），一條一條列
function eqCol(m,inF,can){
  const hs=handsOf(m);const R=handW(m,'R'),L=handW(m,'L');const both=R.g&&L.g&&R.g.u===L.g.u;
  const wrow=(lab,x,h)=>{const g=x.g;return `<div class="erow ${g?'on':''}"><span class="sl">${lab}</span>${itemIco(g&&g.id)}<div class="in"><b>${g?x.w.n:'空手'}</b><small>${g?wLine(m,x.w,g,h):'拳頭　'+ddTxt(m,WEAP.fist,null)}</small></div>${g&&!g.drop?`<div class="eacts">${dtBtn('w|'+g.u)}${ibt(`data-uneq="${g.u}"`,'收起',0,can)}${!inF?ibt(`data-dropg="${g.u}"`,'放到地上',0,can):''}</div>`:''}</div>`};
  let h=`<div class="cat">裝備</div>`;
  if(both)h+=wrow('雙手',R,'R');else{h+=wrow('右手',R,'R');h+=wrow('左手',L,'L')}
  for(const s of EQS){const e=m.eq&&m.eq[s];const it=e&&ITEMS[e.k];
    h+=`<div class="erow ${e?'on':''}"><span class="sl">${SLOTN[s]}</span>${itemIco(e&&e.k)}<div class="in"><b>${it?it.n:'—'}</b><small>${it?(e.k==='gasmask'?mfTxt(m)+`｜背包濾罐 ${m.items.filter||0}`:`減傷 ${it.armor}${it.dur?`｜耐久 ${e.dur}／${it.dur}`:''}`):'沒有穿東西'}</small></div>${e?`<div class="eacts">${dtBtn('e|'+s)}${!inF?ibt(`data-unwear="${s}"`,'脫下',0,can):''}</div>`:''}</div>`}
  if(canDual(m))h+='<p class="note">左右手都拿著單手武器：戰鬥中可以左右開弓。</p>';
  return h}
// v0.27.0 裝備頁右欄：道具欄兩格（v0.29.0 改名特殊欄位）＋能裝的道具＋還沒穿的防具、沒拿在手上的武器
function toolCol(m,inF,can){if(!Array.isArray(m.tl))m.tl=[null,null];
  let h=`<div class="cat">特殊欄位（${TOOLN} 格）</div><p class="note">${inF?'戰鬥中換道具會用掉這一回合。':'只放有戰鬥技能的道具：手電筒、滅火器要裝在這裡才用得上。打火機、照片放在背包就能用。'}</p>`;
  for(let i=0;i<TOOLN;i++){const k=m.tl[i]&&hasI(m,m.tl[i])?m.tl[i]:null;const it=k&&ITEMS[k];
    h+=`<div class="erow ${k?'on':''}"><span class="sl">特殊 ${i+1}</span>${itemIco(k)}<div class="in"><b>${it?it.n+(m.items[k]>1?`　×${m.items[k]}`:''):'—'}</b><small>${it?it.d:'空著'}</small></div>${k?ibt(`data-tooloff="${i}"`,'收起',0,can):''}</div>`}
  const cand=TOOLK.filter(k=>hasI(m,k)&&!toolOn(m,k));
  if(cand.length){h+='<div class="cat">背包裡能裝的道具</div>';const free=m.tl.findIndex(x=>!x||!hasI(m,x));
    for(const k of cand)h+=`<div class="irow">${itemIco(k)}<div class="in"><b>${ITEMS[k].n}${m.items[k]>1?`　×${m.items[k]}`:''}</b><small>${ITEMS[k].d}</small></div><div class="iops">${free>=0?ibt(`data-tool="${k}" data-s="${free}"`,'裝上',0,can):Array.from({length:TOOLN},(_,i)=>ibt(`data-tool="${k}" data-s="${i}"`,`換掉特殊 ${i+1}`,0,can)).join('')}</div></div>`}
  const wears=Object.keys(m.items).filter(k=>m.items[k]>0&&ITEMS[k]&&ITEMS[k].t==='wear');
  if(wears.length){h+='<div class="cat">背包裡的防具</div>';for(const k of wears)h+=`<div class="irow">${itemIco(k)}<div class="in"><b>${ITEMS[k].n}</b><small>${ITEMS[k].d}</small></div><div class="iops">${ibt(`data-use="${k}"`,'穿上',0,can)}</div></div>`}
  const spare=m.gear.filter(g=>!g.drop&&m.hand.R!==g.u&&m.hand.L!==g.u);
  if(spare.length){h+='<div class="cat">背包裡的武器</div>';for(const g of spare){const w=WEAP[g.id];let a='';
    if(w.hands===2)a=ibt(`data-eq="${g.u}" data-h="R"`,'雙手拿',0,can);else a=ibt(`data-eq="${g.u}" data-h="R"`,'右手',0,can)+ibt(`data-eq="${g.u}" data-h="L"`,'左手',0,can);
    h+=`<div class="irow">${itemIco(g.id)}<div class="in"><b>${w.n}</b><small>${wLine(m,w,g,'R')}</small></div><div class="iops">${a}</div></div>`}}
  return h}
// 右欄：背包清單。v0.29.0（主人 2026-11-17）：一樣東西一條，使用、給誰、替誰用、放到地上都排在那一條的尾端；
// 「給誰…」「替誰用…」「拿起…」點了才在下面列出人或手（SEL＋SELM），點那一條本身只會展開完整說明
let SELM=null;
function usdRow(m,inF,can){const giveTo=G.players.filter(p=>p!==m&&!p.dead&&teamHere(p));
  return `<div class="usdrow"><b>$${m.usd||0}</b><span>美金</span>${!inF&&(m.usd||0)>0?giveTo.map(t=>ibt(`data-giveusd="${Math.min(10,m.usd)}" data-to="${t.pid}"`,`給${esc(t.name)} $${Math.min(10,m.usd)}`,0,can)).join(''):''}</div>`}
function selBtn(key,mode,lab,can){const on=SEL===key&&SELM===mode;return `<button class="btn ${on?'on':''}" data-selm="${key}|${mode}" ${can?'':'disabled'}>${lab}${on?'▴':'…'}</button>`}
function itemIconUrl(k){return 'img/item/'+k+'.webp'}
function hasItemIcon(k){return !!(k&&k!=='fist'&&ZC_ASSET_INDEX.some(x=>x.url===itemIconUrl(k)))}
function itemIco(k){if(!hasItemIcon(k))return '';const p=itemIconUrl(k);return `<img class="iico" alt="" src="${ZC_ASSET_LOADER.url(p)}" data-zc-src="${p}">`}
function lnRow(key,info,ops,drop,sel,ico){return `<div class="irow ln ${sel?'sel':''}" data-sel="${key}">${ico||''}<div class="in">${info}</div><div class="iops">${ops}${drop?(ops?'<span class="opsep"></span>':'')+drop:''}</div></div>`}
function itemCol(m,inF,can){
  const mates=G.players.filter(p=>p!==m&&!p.dead&&!p.down&&!p.away&&teamHere(p));const giveTo=G.players.filter(p=>p!==m&&!p.dead&&teamHere(p));const downs=G.players.filter(p=>p.down&&!p.dead&&teamHere(p));
  let h='';
  const spare=m.gear.filter(g=>m.hand.R!==g.u&&m.hand.L!==g.u||g.drop);
  if(spare.length)h+='<div class="cat">武器</div>';
  for(const g of spare){const w=WEAP[g.id];const key='g'+g.u;const sel=SEL===key;
    let ops=dtBtn('w|'+g.u);if(!g.drop){ops+=selBtn(key,'eq','拿起',can);if(!inF&&giveTo.length)ops+=selBtn(key,'give','給誰',can)}
    h+=lnRow(key,`<b>${w.n}</b>${g.drop?`<em class="dropn">${g.drop==='far'?'飛遠了（戰後撿回）':'掉在腳邊'}</em>`:''}<small>${wLine(m,w,g,'R')}　技能：${w.sk.map(s=>SKILL[s].n+(SKILL[s].per?(SKILL[s].uses>1?`（每場 ${SKILL[s].uses} 次）`:'（每場一次）'):'')).join('、')||'無'}</small>`,ops,!inF&&!g.drop?ibt(`data-dropg="${g.u}"`,'放到地上',0,can):'',sel,itemIco(g.id));
    if(sel&&SELM==='eq'&&!g.drop){let a='';if(w.hands===2){a+=ibt(`data-eq="${g.u}" data-h="R"`,'雙手拿',0,can);}else a+=ibt(`data-eq="${g.u}" data-h="R"`,'拿在右手',0,can)+ibt(`data-eq="${g.u}" data-h="L"`,'拿在左手',0,can);h+=`<div class="acts">${a}</div>`}
    if(sel&&SELM==='give'&&!inF)h+=`<div class="acts">${giveTo.map(t=>ibt(`data-giveg="${g.u}" data-to="${t.pid}"`,'給'+esc(t.name),0,can)).join('')}</div>`}
  for(const c of Object.keys(CATN)){const ks=Object.keys(m.items).filter(k=>bagN(m,k)>0&&ITEMS[k]&&ITEMS[k].t===c);if(!ks.length)continue;h+=`<div class="cat">${CATN[c]}</div>`;
    for(const k of ks){const it=ITEMS[k];const sel=SEL===k;const usable=['med','food','wear','misc'].includes(it.t)&&!it.revive;const forOther=usable&&it.t!=='wear'&&it.t!=='misc';
      let ops=dtBtn('i|'+k)+(usable?ibt(`data-use="${k}"`,it.t==='wear'?'穿上':it.t==='food'?(it.verb?'用':'吃／喝'):'使用',0,can):'');
      if(forOther&&mates.length)ops+=selBtn(k,'useon',it.t==='food'?'替誰吃':'替誰用',can);
      if(it.revive&&downs.length)ops+=selBtn(k,'rev','救誰',can);
      if(it.fixFor&&!inF)ops+=`<button class="btn ${FIXK===k?'on':''}" data-fix="${k}" ${can?'':'disabled'}>修理${FIXK===k?'▴':'…'}</button>`;
      if(!inF&&giveTo.length)ops+=selBtn(k,'give','給誰',can);
      h+=lnRow(k,`<b>${it.n}<i>×${bagN(m,k)}</i></b><small>${shT(it)}</small>`,ops,!inF?ibt(`data-drop="${k}"`,'放到地上',0,can):'',sel,itemIco(k));
      if(sel&&SELM==='useon')h+=`<div class="acts">${mates.map(t=>ibt(`data-useon="${k}" data-to="${t.pid}"`,'替'+esc(t.name)+(it.t==='food'?'吃':'使用'),0,can)).join('')}</div>`;
      if(sel&&SELM==='rev')h+=`<div class="acts">${downs.map(t=>ibt(`data-rev="${k}" data-to="${t.pid}"`,'救'+esc(t.name),0,can)).join('')}</div>`;
      if(sel&&SELM==='give'&&!inF)h+=`<div class="acts">${giveTo.map(t=>ibt(`data-give="${k}" data-to="${t.pid}"`,'給'+esc(t.name),0,can)).join('')}</div>`;
      if(FIXK===k&&!inF)h+=`<div class="acts"><small>要修哪一把？</small>${m.gear.filter(g=>fixOk(it,WEAP[g.id],g)).map(g=>ibt(`data-fixu="${g.u}" data-k="${k}"`,WEAP[g.id].n,0,can)).join('')||'<small>沒有能修的武器。</small>'}</div>`}}
  if(!spare.length&&!Object.keys(m.items).some(k=>m.items[k]>0))h+='<p class="note">背包是空的。</p>';
  return h}
function panel(k){
  OVK=k;const X='<button class="btn" data-close>關閉</button>';const m=G&&me();
  const tabs=k==='craft'?`<div class="tabs"><button class="btn" data-open="bag">← 回背包</button></div>`:'';
  if((k==='bag'||k==='craft'||k==='gear')&&!m){toast('觀戰中沒有背包。');OVK=null;return}
  const inF=!!(G&&G.fight),can=G&&m&&teamHere(m)&&!G.busy&&!m.dead&&(!inF||myTurn())&&!m.down;
  if(['map','tasks','memo'].includes(k)){
    if(!G){OVK=null;return}if(ROLE!=='client')syncCodex();markCodexRead(k);
    const title={map:'地圖',tasks:'任務',memo:'備忘錄'}[k];
    openOv(`<div class="boxhead"><b>${title}</b>${X}</div><div class="codex-body">${codexMarkup(k)}</div>`);CODEX_PANEL_KEY=codexPanelKey(k);$('#ov .box').classList.add('codex-box');codexButtons();return;
  }
  if(k==='bag'){
    const gr=G.ground.length?G.ground.map((x,i)=>`<div class="irow">${itemIco(x.g?x.g.id:x.k)}<div class="in"><b>${groundName(x)}</b></div><button class="btn" data-pick="${i}" ${can&&!inF?'':'disabled'}>撿起</button></div>`).join(''):'<p class="note">目前地上沒有物品。</p>';
    const space=`<p class="slots">背包 <b>${used(m)}／${cap(m)}</b> 格　<small>同種 5 個疊 1 格；拿在手上、穿著的不佔格</small></p><p class="note">${inF?'戰鬥中不能丟棄或撿取地面物品；使用物品、換武器會用掉回合。':used(m)>=cap(m)?'背包已滿；可先放下物品。相同物品未滿 5 個仍可堆疊。':'點一條可以看完整說明；放下的物品可從地面區撿回。'}</p>`;
    openOv(`<div class="boxhead"><b>背包</b><span class="hbtns"><button class="btn" data-open="gear">裝備</button>${inF?'':'<button class="btn" data-open="craft">合成</button>'}${X}</span></div><div class="bagwrap bagv"><div class="scr2">${sheet(m)}</div><div class="bagstore"><div class="bagcap">${space}${usdRow(m,inF,can)}</div><div class="scr2 bagitems">${itemCol(m,inF,can)}</div><section class="groundarea"><div class="cat">地面物品（${G.ground.length}）</div><div class="scr2 grounditems">${gr}</div></section></div></div>`);
  }else if(k==='gear'){
    // v0.27.0 裝備頁：武器、防具、道具欄都在這裡（主人 2026-11-17）
    openOv(`<div class="boxhead"><b>裝備</b><span class="hbtns"><button class="btn" data-open="bag">背包</button>${inF?'':'<button class="btn" data-open="craft">合成</button>'}${X}</span></div><div class="bagwrap"><div class="scr2">${eqCol(m,inF,can)}</div><div class="scr2">${toolCol(m,inF,can)}</div></div>`);
  }else if(k==='craft'){
    if(inF){toast('戰鬥中不能合成。');OVK=null;return}
    const slotName=s=>s.u!=null?(gearOf(m,s.u)?WEAP[gearOf(m,s.u).id].n:'?'):ITEMS[s.k].n;
    const slots=Array.from({length:CRAFT_SLOTS},(_,i)=>{const s=SLOTS[i];return s?`<button class="cslot has" data-unslot="${i}"><b>${slotName(s)}</b><small>點一下拿出來</small></button>`:`<div class="cslot"><small>空格</small></div>`}).join('');
    const pool=[...m.gear.filter(g=>!g.drop).map(g=>({u:g.u,n:WEAP[g.id].n,c:1,dur:g.dur!=null&&WEAP[g.id].dur?`耐久 ${g.dur}／${WEAP[g.id].dur}`:'武器'})),...Object.keys(m.items).filter(x=>m.items[x]>0).map(x=>({k:x,n:ITEMS[x].n,c:m.items[x]-SLOTS.filter(s=>s.k===x).length}))];
    openOv(`<div class="boxhead"><b>合成</b>${X}</div>${tabs}<div class="bagwrap"><div class="scr2"><div class="grid">${pool.map(x=>x.u!=null?`<button class="it" data-craftg="${x.u}" ${SLOTS.some(s=>s.u===x.u)?'disabled':''}><b>${x.n}</b><em>${x.dur}</em></button>`:`<button class="it" data-crafti="${x.k}" ${x.c<=0?'disabled':''}><b>${x.n}</b><em>×${x.c}</em></button>`).join('')}</div></div><div class="scr2"><div class="cgrid">${slots}</div><div class="cmsg">${CMSG||'把東西放進格子裡，用常識想想看能湊出什麼。最多三樣。工具（打火機、鐵鎚、小刀、鉗子）也要放進格子，但不會被消耗。'}</div><div class="seg"><button class="btn" data-craft ${SLOTS.length&&can?'':'disabled'}>合成</button><button class="btn" data-clear ${SLOTS.length?'':'disabled'}>清空</button></div>${knownTxt()}</div></div>`);
  }else if(k==='shop'){
    if(!G.shop){OVK=null;closeOv();return}const S=G.shop,sh=SHOPS[S.id];const rd=ctl().filter(q=>S.ready[q.pid]).length;const ok=G&&!G.busy&&m&&!m.dead&&!m.down&&!m.mad;
    let left='';
    if(SHOPMODE==='buy'){left=`<div class="sgrid">${S.items.map((x,i)=>{const it=ITEMS[x.k];const pr=buyPrice(m,x),cant=x.q<=0||(m.usd||0)<pr;return `<div class="scard ${SHOPSEL===i?'on':''}" data-shopsel="${i}"><div class="st"><b>${it.n}</b><small>${CATN[it.t]||''}｜${x.q>0?'剩 '+x.q+' 個':'賣完了'}</small></div><small class="sd">${it.d}</small><div class="sp"><b class="${(m.usd||0)<pr?'no':''}">$${pr}</b>${ibt(`data-buy="${i}"`,x.q<=0?'賣完了':(m.usd||0)<pr?'買不了':'購買',cant,ok)}</div></div>`}).join('')}</div>`}
    else{const ks=Object.keys(m.items).filter(k=>m.items[k]>0&&(itemSellPrice(k,S.id)||HOTITEM(k)));
      // v0.26.0 武器：收武器的商人列出全部；不收的只列燙手貨（可以「問問看」）
      const gs=m.gear.filter(g=>!g.drop&&(sh.guns?(g.hot&&!sh.hot)||gearSellPrice(g,S.id)>0:g.hot));
      const grow=g=>{const w=WEAP[g.id],v=gearSellPrice(g,S.id);return `<div class="irow"><div class="in"><b>${w.n}${w.kind==='gun'?`　${g.mag}／${w.mag}`:''}</b><small>${g.hot?'<span class="bad">機匣上有他們的編號</span>　':''}${w.d||''}</small></div>${ibt(`data-sellg="${g.u}"`,v?`賣 $${v}`:'問問看',0,ok)}</div>`};
      const irow=k=>{const v=itemSellPrice(k,S.id);return `<div class="irow"><div class="in"><b>${ITEMS[k].n}　×${m.items[k]}</b><small>${ITEMS[k].d}</small></div>${ibt(`data-sell="${k}"`,v?`賣 $${v}`:'問問看',0,ok)}</div>`};
      left=(gs.length||ks.length)?gs.map(grow).join('')+ks.map(irow).join(''):'<p class="note">沒有這裡收的東西。</p>'}
    const x=S.items[SHOPSEL]||S.items[0];const it=x&&ITEMS[x.k];
    const det=SHOPMODE==='buy'&&it?`<b class="dn">${it.n}</b><small>${CATN[it.t]||''}｜$${buyPrice(m,x)}｜${x.q>0?'剩 '+x.q+' 個':'賣完了'}</small>${m.items[x.k]?`<p class="note">你的背包裡已經有 ${m.items[x.k]} 個。</p>`:''}<p>${it.d}</p>`+ibt(`data-buy="${S.items.indexOf(x)}"`,x.q<=0?'賣完了':`買下（$${buyPrice(m,x)}）`,x.q<=0||(m.usd||0)<buyPrice(m,x),ok):`<p class="note">賣東西給這裡：價錢是平常的五分之一；${sh.hot?'這裡什麼都收':'只收這裡也在賣的那類東西'}${sh.guns?'；武器照它的狀況和槍裡剩的子彈算':'；這裡不收武器'}。</p>`;
    openOv(`<div class="boxhead"><b>${sh.n}</b><span class="hbtns"><span class="smoney">$${m.usd||0}　背包 ${used(m)}／${cap(m)} 格</span><button class="btn" data-shopshut>先收起來</button></span></div><p class="note sintro">${sh.d}</p><div class="shopwrap"><div class="scr2">${left}</div><div class="scr2 sdet">${det}</div></div>
      <div class="sfoot">${ibt('data-shopdone',S.ready[MYPID]?`等其他人（${rd}／${ctl().length}）`:`買好了，繼續（${rd}／${ctl().length} 人準備好）`,!!S.ready[MYPID],ok)}<button class="btn" data-open="bag">打開背包</button><button class="btn ${SHOPMODE==='sell'?'on':''}" data-shopmode>${SHOPMODE==='sell'?'回到商品':'賣東西給這裡'}</button></div>`);
  }else if(k==='settings'){
    const seg=(key,opts)=>`<div class="seg">${opts.map(([v,l])=>`<button class="btn ${UI[key]===v?'on':''}" data-ui="${key}" data-v="${v}">${l}</button>`).join('')}</div>`;
    const hostOpt=ROLE==='host'&&G&&!G.over?`<p class="note">倒數（房主）</p><div class="seg">${[['off','關閉'],['host','房主按下才倒數'],['force','強制倒數']].map(([v,l])=>`<button class="btn ${G.opts.cd===v?'on':''}" data-gcd="${v}">${l}</button>`).join('')}</div><div class="seg">${[15,20,30].map(v=>`<button class="btn ${G.opts.sec===v?'on':''}" data-gsec="${v}">${v} 秒</button>`).join('')}</div>`:'';
    openOv(`<div class="boxhead"><b>設定</b>${X}</div>${hostOpt}<p class="note">音效</p>${seg('snd',[[1,'開'],[0,'關']])}<p class="note">背景音樂</p>${seg('bgm',[[1,'開'],[0,'關']])}<p class="note">戰鬥友軍角色卡（包含自己）</p>${seg('partyCards',[[1,'開'],[0,'關']])}<p class="note">僅影響這台裝置的畫面，不影響隊友。</p><p class="note">擲骰與文字速度</p>${seg('spd',[[1,'完整'],[.55,'快速'],[.3,'極快']])}${qteTouch()?'':`<p class="note">突發反應（QTE）用的按鍵</p>${seg('qkey',[['wasd','WASD'],['arrow','方向鍵']])}`}<div class="seg"><button class="btn" data-full>全螢幕</button><button class="btn" data-open="credits">製作與授權</button>${SCR==='menu'?'<button class="btn" data-zc-asset-reset>重新下載遊戲素材</button>':''}${!G&&acctOn()?'<button class="btn" data-acctopen>帳號</button>':''}${G?`<button class="btn" data-quit>${ROLE==='solo'?'回到選單（沒存檔的進度會消失）':'離開房間'}</button>`:''}</div><p class="note">兌換碼（輸入朋友給的代碼，直接解鎖他的訪客角色）</p><div class="seg rcrow"><input class="inp" id="rcode" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="例如 XXX-XXXX-XXXX"><button class="btn" data-redeem>兌換</button></div>`);
  }else if(k==='credits'){
    openOv(`<div class="boxhead"><b>製作與授權</b><span class="hbtns"><button class="btn" data-open="settings">← 回設定</button>${X}</span></div><p class="note">${CREDITS}</p>`);
  }
}
// v0.58.0 自動存檔（主人 2026-11-24）：每張卡做完、停在下一張卡等玩家選的那一刻存，只有一格；沒有手動存檔。
// 存的同時換到這張卡的「還沒選」亂數（reseed idle），讀檔回來同一張卡、同一個選項就是同一個結果。
const saveKey=()=>ROLE==='host'?'zc7-mpsave':'zc7-save';
function autoSave(){if(!G||G.over||ROLE==='client')return;G.stp=(G.stp||0)+1;reseed(G.stp,'idle');
  syncCodex();const d={v:7,t:Date.now(),G:JSON.parse(JSON.stringify(G)),LOG:LOG.slice(-80)};if(d.G.cd)d.G.cd=null;LS.set(saveKey(),d)}
// 全員死亡、結局跑完：刪掉這一格（帳號同步那邊 LS.del 會跟著刪雲端的）
function dropSave(){if(ROLE==='client')return;LS.del(saveKey())}
// v0.16.0 休息、過夜要先確認（只在自己的畫面，不影響別人投票）
// 技術債第 2 步：投票送出的是選項代號（k），不是選項排第幾個；房主用 chIdx 換回自己清單上的位置
const voteMsg=i=>{const c=G&&choices()[i];return {a:'vote',k:c?chId(c):undefined,s:G&&G.stp}};
function longAsk(i){const c=G&&choices()[i];if(!c||!visible(c)||!choiceOk(c))return false;const r=(c.ok&&c.ok.r)||{};const sl=c.t==='sleep'||!!r.sleep,np=!!r.nap;if(!sl&&!np&&!r.rest)return false;
  const low=live().some(p=>p.hun<=3||p.thi<=3);sfx('click',.4);
  $('#cfm').innerHTML=`<div class="cf"><b>${sl?'要睡一覺嗎？':np?'要小睡一下嗎？':'要停下來休息嗎？'}</b><p>${sl||np?`會睡 ${sl?8:4} 小時。這段時間城市裡發生的事，你們都不會知道。`:'休息要很久。外面的時間照樣在走。'}${low?'<br><span class="f">有人肚子餓或口渴，最好先吃點東西、喝點水。</span>':''}</p><div class="cfb"><button class="btn" data-cfno>先不要</button><button class="btn on" data-cfok="${i}">${sl||np?'睡吧':'休息'}</button></div></div>`;
  $('#cfm').hidden=false;return true}
document.addEventListener('click',e=>{
  if(!e.target.closest('button')){const r=e.target.closest('[data-sel]');if(r){SEL=SEL===r.dataset.sel&&!SELM?null:r.dataset.sel;SELM=null;FIXK=null;sfx('click',.4);panel('bag');return}}
  if(!e.target.closest('button')){const sc=e.target.closest('[data-shopsel]');if(sc){SHOPSEL=+sc.dataset.shopsel;panel('shop');return}}
  const b=e.target.closest('button,[data-tgt]');if(!b){if(DD&&!e.target.closest('#tdd')){DD=false;$('#tdd').hidden=true}return}const d=b.dataset;
  if(b.closest('#scr'))return onScr(b,d);
  if(b.hasAttribute('data-dd')){DD=!DD;if(DD)drawDD();else $('#tdd').hidden=true;sfx('click',.5);return}
  if(d.cfok!=null){$('#cfm').hidden=true;act(voteMsg(+d.cfok));return}
  if(b.hasAttribute('data-cfno')){$('#cfm').hidden=true;sfx('click',.4);return}
  if(d.tell!=null)act({a:'tell',i:+d.tell});
  else if(d.lock!=null)zLockClick(+d.lock);
  else if(d.ch!=null){if(G&&G.votes&&G.votes[MYPID]===+d.ch)act(voteMsg(+d.ch));else if(!longAsk(+d.ch))act(voteMsg(+d.ch))}
  else if(d.rv)act({a:'rv',t:d.rv});
  else if(b.hasAttribute('data-cdgo'))act({a:'cdgo'});
  else if(d.ftab!=null){FTAB=d.ftab||null;sfx('click',.4);draw()}
  else if(d.fa){const a={a:d.fa,h:d.h,sk:d.sk,csk:d.csk,to:d.to,k:d.k,id:d.id,u:d.u!=null?+d.u:undefined};if(needTarget(a)){PEND={a,lab:b.querySelector('.cl').textContent};draw();return}FTAB=null;act(a)}
  else if(d.tgt!=null&&PEND){const a=PEND.a;a.t=+d.tgt;PEND=null;FTAB=null;draw();act(a)}
  else if(b.hasAttribute('data-cancel')){PEND=null;draw()}
  else if(d.dt!=null){showDetail(d.dt)}
  else if(b.hasAttribute('data-dtback')){dtBack()}
  else if(d.open){sfx(d.open==='bag'?'zipper':'click',.6);SEL=null;FIXK=null;panel(d.open)}
  else if(b.hasAttribute('data-close')){closeOv();SEL=null;FIXK=null;if(G&&G.phase==='shop'&&!SHOPSHUT)panel('shop')}
  else if(d.shopsel!=null&&!b.matches('button')){SHOPSEL=+d.shopsel;panel('shop')}
  else if(d.buy!=null){act({a:'buy',i:+d.buy});later2()}
  else if(d.sell){act({a:'sell',k:d.sell});later2()}
  else if(d.sellg){act({a:'sellg',u:+d.sellg});later2()}
  else if(b.hasAttribute('data-shopdone')){act({a:'shopdone'});later2()}
  else if(b.hasAttribute('data-gwgo')){act({a:'gwgo'})}
  else if(b.hasAttribute('data-shopmode')){SHOPMODE=SHOPMODE==='sell'?'buy':'sell';panel('shop')}
  else if(b.hasAttribute('data-shopshut')){SHOPSHUT=true;closeOv();draw()}
  else if(b.hasAttribute('data-openshop')){SHOPSHUT=false;panel('shop')}
  else if(d.craftg!=null){if(SLOTS.length<CRAFT_SLOTS){SLOTS.push({u:+d.craftg});CMSG='';sfx('click',.5)}panel('craft')}
  else if(d.crafti){if(SLOTS.length<CRAFT_SLOTS){SLOTS.push({k:d.crafti});CMSG='';sfx('click',.5)}panel('craft')}
  else if(d.unslot!=null){SLOTS.splice(+d.unslot,1);CMSG='';panel('craft')}
  else if(b.hasAttribute('data-clear')){SLOTS=[];CMSG='';panel('craft')}
  else if(b.hasAttribute('data-craft')){CMSG='……';act({a:'craft',slots:SLOTS.slice()});panel('craft')}
  else if(d.lvl){act({a:'lvl',st:d.lvl});later()}
  else if(b.hasAttribute('data-brew')){act({a:'brew',mode:d.brew||'molotov'});later()}
  else if(b.hasAttribute('data-esense')){act({a:'esense'});later()}
  else if(b.hasAttribute('data-esearch')){closeOv();act({a:'esearch'})}
  else if(b.hasAttribute('data-redeem')){const i=$('#rcode');redeem(i&&i.value).then(ok=>{if(ok&&i)i.value='';if(ok&&SCR==='roster'&&!G)showRoster(RCAT)})}
  else if(b.hasAttribute('data-bridge')){act({a:'bridge'});closeOv()}
  else if(d.soothe){act({a:'soothe',to:d.soothe});later()}
  else if(d.wounduse){const inF=!!G.fight;act({a:'use',k:d.wounduse,to:d.to,part:d.part});closeOv();if(!inF)later()}
  else if(d.use){if(woundPick(d.use))return;const inF=!!G.fight;act({a:'use',k:d.use});if(inF)closeOv();else later()}
  else if(d.selm){const [k,mm]=d.selm.split('|');if(SEL===k&&SELM===mm){SEL=null;SELM=null}else{SEL=k;SELM=mm}FIXK=null;sfx('click',.4);panel('bag')}
  else if(d.useon){if(woundPick(d.useon,d.to))return;const inF=!!G.fight;act({a:'use',k:d.useon,to:d.to});if(inF)closeOv();else later()}
  else if(d.giveusd){act({a:'giveusd',n:+d.giveusd,to:d.to});later()}
  else if(d.rev){closeOv();act({a:'revive',k:d.rev,to:d.to})}
  else if(d.fix){FIXK=FIXK===d.fix?null:d.fix;SELM=null;panel('bag')}
  else if(d.fixu!=null){act({a:'repair',k:d.k,u:+d.fixu});FIXK=null;later()}
  else if(d.eq!=null){const inF=!!G.fight;act({a:'equip',u:+d.eq,h:d.h,one:d.one?1:0});SEL=null;if(inF)closeOv();else later()}
  else if(d.uneq!=null){const m=me();const h=m.hand.R===+d.uneq?'R':'L';act({a:'equip',h});if(G.fight)closeOv();else later()}
  else if(d.unwear){act({a:'unwear',s:d.unwear});later()}
  else if(d.tool){act({a:'tool',k:d.tool,s:+d.s});if(G.fight)closeOv();else later()}
  else if(d.tooloff!=null){act({a:'tool',s:+d.tooloff});if(G.fight)closeOv();else later()}
  else if(d.pick!=null){act({a:'pick',i:+d.pick});later()}
  else if(d.give){act({a:'give',k:d.give,to:d.to});later()}
  else if(d.giveg!=null){act({a:'give',u:+d.giveg,to:d.to});later()}
  else if(d.dropg!=null){act({a:'drop',u:+d.dropg});later()}
  else if(d.drop){act({a:'drop',k:d.drop});later()}
  else if(d.gcd){G.opts.cd=d.gcd;if(d.gcd!=='force'&&G.phase!=='fight')stopCd();else if(G.phase==='node'||G.phase==='roller')startCd();push();draw();panel('settings')}
  else if(d.gsec){G.opts.sec=+d.gsec;push();panel('settings')}
  else if(d.ui){const k=d.ui;UI[k]=k==='orient'||k==='qkey'?d.v:+d.v;saveUI();if(k==='partyCards'&&G)draw();if(k==='snd')setSoundEnabled(UI.snd);if(k==='bgm'){if(UI.bgm){ZC_ASSET_LOADER.recoverMedia(true);startBgm()}else stopBgm()}sfx('click',.6);panel('settings');layout()}
  else if(b.hasAttribute('data-full'))enterFull();
  else if(b.hasAttribute('data-acctopen')){closeOv();showAcct()}
  else if(b.hasAttribute('data-quit')){closeOv();quitGame()}
  else if(b.hasAttribute('data-menu')){quitGame()}
  else if(b.hasAttribute('data-again')){quitGame().then(()=>{CMODE='pre';showPlay()})}
});
function later2(){setTimeout(()=>{if(OVK==='shop')panel('shop')},ROLE==='client'?500:80)}
function later(){setTimeout(()=>{if(OVK==='bag'||OVK==='gear')panel(OVK)},ROLE==='client'?500:80)}
$('#ov').addEventListener('click',e=>{if(e.target.id==='ov'){closeOv();SEL=null}});
$('#logp').addEventListener('click',()=>{skipType=true});
setInterval(()=>{if(G&&G.cd&&$('#scr').hidden){const l=cdLeft();const pl=$('#chPill');if(pl)pl.textContent=`${Math.ceil(l/1000)} 秒`}},300);
function creditShards(){if(!G||!G.over||!G.over.sh||META.got.includes(G.rid))return;const s=G.over.sh[MYPID];if(s==null)return;META.shards+=s;META.runs++;if(!G.over.dead)META.clears++;META.got.push(G.rid);META.got=META.got.slice(-30);saveMeta()}
function showGame(){SCR='game';$('#scr').hidden=true;closeOv();renderLog();draw()}
async function quitGame(){stopAmbience();stopSfx();stopCd();if(ROLE!=='solo')await leaveRoom();G=null;LOG=[];busy=false;RQ.length=0;PEND=null;FTAB=null;SLOTS=[];SEL=null;DD=false;$('#tdd').hidden=true;$('#log').innerHTML='';if(UI.bgm)startBgm();showMenu()}
function hostGone(){if(!G||G.over)return;stopAmbience();stopSfx();toast('與房主的連線中斷。');openOv(`<div class="boxhead"><b>連線中斷</b></div><p class="note">與房主的連線中斷，且未能完成房主交接，目前無法繼續同步本局進度。請回到選單重新建立或加入房間。</p><div class="seg"><button class="btn" data-quit>回到選單</button></div>`)}

function runTitle(q){const ps=G.players;const top=(k)=>ps.length>1&&ps.every(x=>(x[k]||0)<=(q[k]||0))&&(q[k]||0)>0;
  if(q.mad)return '失控的人';if(q.dead)return '沒能走出去的人';
  if((q.karma||0)<=-2)return '只顧自己的人';if(q.revives)return '把人拉回來的人';
  if((q.kills||0)>=8||top('kills')&&(q.kills||0)>=4)return '清道夫';if(top('taken')&&(q.taken||0)>=10)return '擋在前面的人';
  if((q.heal||0)>=15)return '隨身急救箱';if((q.karma||0)>=2)return '還記得怎麼當人';if((q.kills||0)===0)return '一路躲過來的人';return '倖存者'}

/* ---- 鍵盤：數字鍵選選項，Esc 關閉，空白鍵跳過文字 ---- */
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;const tg=e.target;if(tg&&(tg.tagName==='INPUT'||tg.tagName==='TEXTAREA'))return;
  if(document.getElementById('qte'))return;
  if(!$('#cfm').hidden){if(e.key==='Escape'){$('#cfm').hidden=true;e.preventDefault()}else if(e.key==='Enter'){$('#cfm [data-cfok]').click();e.preventDefault()}return}
  if(e.key==='Escape'){if(!$('#ov').hidden){closeOv();SEL=null;FIXK=null;e.preventDefault()}return}
  const scrOn=!$('#scr').hidden;
  if(!$('#dice').hidden&&(e.key===' '||e.key==='Enter')){e.preventDefault();return}
  if(!scrOn&&!$('#lvcard').hidden&&(e.key===' '||e.key==='Enter')){$('#lvcard').click();e.preventDefault();return}
  if(scrOn||!$('#ov').hidden||!G)return;
  if(e.key===' '||e.key==='Enter'){if(G.busy){skipType=true;e.preventDefault()}return}
  return;
});
