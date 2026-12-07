// v0.82.0（主人 2026-12-07 定案 T-014 素材記憶體預算）測試用工具。
// 1. 靜態檢查（不跑遊戲，只看素材清單與 SCENE_BG）：「永遠不能丟」的總量、每個地點的背景＋永遠不能丟。函式吃資料、回傳明細，反向檢查拿改過的資料呼叫同一個函式。
// 2. 載入器實跑環境：遊戲 VM（audio-game）裡的下載、音效解碼、圖片解碼都換成假的，但解碼後大小照素材清單的 decoded（實測值），
//    所以預算、淘汰、命中率都是用真的數字在算。
// 3. 獨立的預載範圍算法（和 src/engine_a.js 的 plan 分開寫），用來比對遊戲算的結果。
const fs=require('node:fs'),path=require('node:path');
const {game}=require('./audio-game.cjs');
const ROOT=path.resolve(__dirname,'../..');
const MiB=1048576;
const manifest=()=>JSON.parse(fs.readFileSync(path.join(ROOT,'assets-manifest.json'),'utf8')).assets;

// ---- 1. 靜態檢查 ----
// data：{rows（素材清單）, sounds（SFILES＋crossbowshot 的主要檔案路徑對照 {name:path}）, sceneBg（SCENE_BG）, locOf（節點→地點）, budget, shortSound}
function pinnedParts(data){
  const by=new Map(data.rows.map(r=>[r.url,r]));const dec=p=>by.get(p)?.decoded;
  const snd=Object.entries(data.sounds).map(([n,p])=>({n,p,d:dec(p)}));
  const missing=snd.filter(x=>x.d==null).map(x=>x.n);
  const short=snd.filter(x=>x.d!=null&&x.d<data.shortSound),long=snd.filter(x=>x.d!=null&&x.d>=data.shortSound);
  const fx=data.rows.filter(r=>/^fx\//.test(r.url)&&r.type==='image');
  const bgs=Object.keys(data.sceneBg);
  const maxBy=(a,f)=>a.reduce((m,x)=>f(x)>(m?f(m):-1)?x:m,null);
  const fxMax=maxBy(fx,r=>r.decoded),longMax=maxBy(long,x=>x.d),bgMax=maxBy(bgs,p=>dec(p)||0);
  const parts=[
    {name:'常駐短音效（'+short.length+' 個）',bytes:short.reduce((a,x)=>a+x.d,0)},
    {name:'最大特效圖 '+(fxMax?fxMax.url:'（沒有）'),bytes:fxMax?fxMax.decoded:0},
    {name:'最大長音效 '+(longMax?longMax.n:'（沒有）'),bytes:longMax?longMax.d:0},
    {name:'目前背景（最大一張）'+(bgMax||''),bytes:bgMax?dec(bgMax):0}];
  return {parts,total:parts.reduce((a,x)=>a+x.bytes,0),missing};
}
const mb=b=>(b/MiB).toFixed(2)+' MB';
// 主人 2026-12-07 補充第 1 項：永遠不能丟的總量 ≤ 預算 75%
function checkPinned(data,ratio=.75){const p=pinnedParts(data),limit=data.budget*ratio;
  const detail=p.parts.map(x=>`${x.name}：${mb(x.bytes)}`).join('；')+`；合計 ${mb(p.total)}，上限 ${mb(limit)}（預算 ${mb(data.budget)} 的 ${ratio*100}%）`;
  return {ok:p.total<=limit&&!p.missing.length,total:p.total,limit,detail:(p.missing.length?'缺解碼大小：'+p.missing.join(',')+'；':'')+detail}}
// 主人 2026-12-07 補充第 2 項：任一地點的背景解碼總量＋永遠不能丟 ≤ 預算。
// 「目前背景」本身就是這個地點的其中一張，不重複算：地點背景總量＋（永遠不能丟－目前背景那一項）。
function checkLocations(data){const p=pinnedParts(data),by=new Map(data.rows.map(r=>[r.url,r]));
  const rest=p.total-p.parts[3].bytes,loc={};
  for(const [bg,nodes] of Object.entries(data.sceneBg))for(const n of nodes){const L=data.locOf[n];if(L==null)continue;(loc[L]=loc[L]||new Set()).add(bg)}
  const rows=Object.entries(loc).map(([L,set])=>{const bgBytes=[...set].reduce((a,x)=>a+(by.get(x)?.decoded||0),0);return {L,count:set.size,bgBytes,total:bgBytes+rest}});
  const bad=rows.filter(r=>r.total>data.budget);
  return {ok:!bad.length,rows,bad,detail:bad.map(r=>`地點 ${r.L}：背景 ${r.count} 張 ${mb(r.bgBytes)}＋永遠不能丟（不含目前背景）${mb(rest)}＝${mb(r.total)}，超過預算 ${mb(data.budget)}；請把地點拆開或把圖縮小`).join('\n')}}
function staticData(g){const rows=manifest();
  const sounds=JSON.parse(g.run(`JSON.stringify(Object.fromEntries([...SFILES,'crossbowshot'].map(n=>[n,(['crossbowshot','ng','fumble','miss'].includes(n)?'sfx/'+n+'.wav':(n==='genloop'||n.startsWith('rain_')?'sfx/'+n+'.ogg':'sfx/'+n+'.mp3'))])))`));
  const sceneBg=JSON.parse(g.run('JSON.stringify(SCENE_BG)')),locOf=JSON.parse(g.run('JSON.stringify(Object.fromEntries(Object.keys(N).map(k=>[k,N[k].L])))'));
  const pol=JSON.parse(g.run('JSON.stringify(ZC_ASSET_LOADER.policy)'));
  return {rows,sounds,sceneBg,locOf,budget:pol.budget,shortSound:pol.shortSound}}

// ---- 2. 載入器實跑環境 ----
function memGame(){
  const rows=manifest(),byUrl=new Map(rows.map(r=>[r.url,r])),urls=rows.map(r=>r.url);
  const g=game();
  g.c.__ZC_MEM={urls,dec:Object.fromEntries(rows.map(r=>[r.url,r.decoded||0]))};
  // 下載：ArrayBuffer 長度＝素材在清單裡的序號＋1，解碼時用長度反查是哪個檔，拿它的實測解碼大小
  g.c.fetch=async url=>{const i=urls.indexOf(url);if(i<0)return {ok:false,status:404};g.requests.push(url);return {ok:true,status:200,arrayBuffer:async()=>new ArrayBuffer(i+1)}};
  g.run(`(()=>{const M=__ZC_MEM;const ofLen=n=>M.urls[n-1];
    const C=window.AudioContext;C.prototype.decodeAudioData=function(ab,ok){const u=ofLen(ab.byteLength);ok({duration:1,length:M.dec[u]/4,numberOfChannels:1,zcUrl:u})};
    globalThis.Blob=class{constructor(parts){this.n=parts[0].byteLength}};
    globalThis.URL={createObjectURL:b=>'blob:'+ofLen(b.n),revokeObjectURL(){}};
    globalThis.Image=class{set src(v){this._s=v;if(v)setTimeout(()=>this.onload&&this.onload(),0)}get src(){return this._s}decode(){return Promise.resolve()}
      get naturalWidth(){return M.dec[this._s.slice(5)]/4}get naturalHeight(){return 1}};
    UI.snd=1;UI.bgm=0;audio();ZC_ASSET_LOADER.planReset();})()`);
  return g;
}
// 等遊戲內的 Promise：VM 的計時器是 unref 的，用一個正常計時器撐住事件迴圈
async function hold(pr){const t=setInterval(()=>{},20);try{return await pr}finally{clearInterval(t)}}

// 走一個節點（照遊戲的順序：換背景時先看是不是已經解碼好 → 真的要用的背景與環境音當場要 → 背景顯示 → 照預載範圍預先解碼）
// opts.pin：模擬最壞情況，一直有最大的特效圖在播、正在下雨（雨聲＋雷聲在播）
const STEP=`async (node,count)=>{const L=ZC_ASSET_LOADER,R=globalThis.__R||(globalThis.__R={enter:0,hit:0,peak:0,over:0,steps:0});
  G.node=node;G.lv=N[node].L;R.steps++;
  const p=sceneBgOf(node);
  if(p&&p!==SCENE_BG_SHOWN){if(count){R.enter++;const r=L.records.get('image:'+p);if(r&&r.value)R.hit++}SCENE_BG_CUR=p;await L.image(p,1);SCENE_BG_SHOWN=p}
  if(!p){SCENE_BG_CUR='';SCENE_BG_SHOWN=''}
  for(const n of (UI.snd?ambientAt(node):[])){const b=await L.sound(n,1);if(b)ACTIVE_SFX.add({buffer:b,zcAmb:1})}
  for(const s of [...ACTIVE_SFX])if(s.zcAmb&&!ambientAt(node).some(n=>BUF[n]===s.buffer))ACTIVE_SFX.delete(s);
  await L.prepare(node);
  R.peak=Math.max(R.peak,L.stats.peakTotal);R.over=L.stats.overBudget;return R}`;
async function pinWorst(g){
  // 最大的特效圖一直在播（槍械），而且一直在下雨
  await hold(g.run(`(async()=>{const fx=[...__ZC_MEM.urls].filter(u=>/^fx\\//.test(u)).sort((a,b)=>__ZC_MEM.dec[b]-__ZC_MEM.dec[a])[0];
    const im=await ZC_ASSET_LOADER.image(fx,1);GUN_VFX.images[fx]=im;GUN_VFX.list.add({cfg:{sheet:fx}});
    G.weatherOverride={kind:'rain',until:1e12};return fx})()`));
}
async function walk(g,seq,{countFirst=false}={}){
  await hold(g.run(`globalThis.__STEP=${STEP};globalThis.__R=null;1`));
  for(let i=0;i<seq.length;i++)await hold(g.run(`__STEP(${JSON.stringify(seq[i])},${i>0||countFirst})`));
  const R=JSON.parse(g.run('JSON.stringify({...__R,stats:ZC_ASSET_LOADER.memory(),budget:ZC_ASSET_LOADER.policy.budget})'));
  return R;
}
// 每個地點的節點照「地點 → 節點」順序全部走一遍（長路線走過所有地點；有背景的地點優先排前面，背景最多的放最後讓淘汰一定會發生）
function allLocationsRoute(g){return JSON.parse(g.run(`JSON.stringify((()=>{const by={};for(const id of Object.keys(N)){const L=N[id].L;(by[L]=by[L]||[]).push(id)}
  const bgN=L=>new Set((by[L]||[]).map(sceneBgOf).filter(Boolean)).size;
  return Object.keys(by).sort((a,b)=>bgN(a)-bgN(b)).flatMap(L=>by[L])})())`))}

// ---- 3. 獨立的預載範圍算法 ----
// 跟 src/engine_a.js 刻意分開寫：用 JSON 序列化拿節點的資料值（getter 不算），再找出所有是節點代號的字串。
function independentPlan(g){return JSON.parse(g.run(`JSON.stringify((()=>{
  const ids=new Set(Object.keys(N)),edges={};
  const strings=o=>{const out=[];const st=[o],seen=new Set();while(st.length){const x=st.pop();if(!x||typeof x!=='object'||seen.has(x))continue;seen.add(x);
    for(const k of Object.keys(x)){const d=Object.getOwnPropertyDescriptor(x,k);if(!d||!('value' in d))continue;const v=d.value;if(typeof v==='string')out.push(v);else if(v&&typeof v==='object')st.push(v)}}return out};
  for(const id of ids)edges[id]=new Set(strings(N[id]).filter(s=>ids.has(s)&&s!==id));
  for(const L of Object.keys(XPL)){const deck=XPL[L]&&XPL[L].deck;if(!deck)continue;for(const id of ids)if(N[id].L===L&&!N[id].deck)for(const c of ids)if(N[c].deck===deck&&c!==id)edges[id].add(c)}
  const res={};
  for(const id of ids){const tier={};let ring=[id];const seen=new Set(ring);
    for(let t=0;t<=2;t++){for(const n of ring){const p=sceneBgOf(n);if(p&&!(p in tier))tier[p]=t}if(t===2)break;const nx=[];for(const a of ring)for(const b of edges[a])if(!seen.has(b)){seen.add(b);nx.push(b)}ring=nx}
    for(const n of ids)if(N[n].L===N[id].L){const p=sceneBgOf(n);if(p&&!(p in tier))tier[p]=3}
    res[id]=tier}
  return res})())`))}
function comparePlans(g,planExpr='ZC_ASSET_LOADER.plan'){
  const want=independentPlan(g);
  const got=JSON.parse(g.run(`JSON.stringify(Object.fromEntries(Object.keys(N).map(id=>[id,Object.fromEntries(${planExpr}(id).filter(x=>x.kind==='image').map(x=>[x.key,x.tier]))])))`));
  const diff=[];for(const id of Object.keys(want)){const a=JSON.stringify(Object.entries(want[id]).sort()),b=JSON.stringify(Object.entries(got[id]||{}).sort());if(a!==b)diff.push({id,want:want[id],got:got[id]})}
  return diff;
}
module.exports={MiB,manifest,pinnedParts,checkPinned,checkLocations,staticData,memGame,hold,walk,pinWorst,allLocationsRoute,independentPlan,comparePlans};
