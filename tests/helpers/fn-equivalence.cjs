// 函式效果比對（Claude 2026-12-01，技術債整理第 3 步）
// 合併補丁時，「一層包一層」的函式（進入節點時的 onEnter、多顯示一段文字的 tx）會改寫成一個，原始碼不同。
// 這裡在固定的一組狀態下真的執行每個節點的 onEnter／tx，記錄執行後的遊戲狀態 G、輸出的文字和回傳值；
// 整理前先記下結果（tests/baselines/replay/fn-effects.json），整理後必須逐項相同，證明合併後效果沒變。
// 狀態：照函式原始碼裡用到的旗標名稱，用固定種子隨機開關，再加上天數與時間。節點照代號排序執行（和 N 的排列順序無關）。
const crypto=require('node:crypto');
const {load}=require('./game-vm.cjs');

const STATES=24;
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
const sha=s=>crypto.createHash('sha256').update(s).digest('hex').slice(0,24);

const RUN=`(function(id,field,flagNames,seed,n){
 const r=(()=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}})();
 const res=[];const nd=N[id];
 for(let k=0;k<n;k++){
  G=JSON.parse(__FE_G);G.node=id;G.lv=nd.L;G.clock=Math.floor(r()*12*1440);
  for(const f of flagNames)if(r()<0.3)G.flags[f]=r()<0.85?1:2;
  LOG=[];let ret,err=null;
  try{ret=field==='tx'?nd.tx():nd.onEnter.call(nd)}catch(e){err=String(e&&e.message||e)}
  res.push(JSON.stringify({G,LOG,ret:ret===undefined?null:ret,err}));
 }
 return res;
})`;

function collect(htmlPath){
 const g=load(htmlPath);
 g.run("UI.snd=0;UI.bgm=0;ROLE='solo';MYPID='p1';out=(t,k)=>LOG.push([String(t),k||'']);say=out;sfx=()=>{};snd=()=>{};draw=()=>{};push=()=>{};");
 const orig=g.c.Math.random;let s=20381201;g.c.Math.random=()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648};
 try{g.run("newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');G.rid='fe';G.sd=1;var __FE_G=JSON.stringify(G);")}
 finally{g.c.Math.random=orig}
 const ALL=[...new Set([...g.script.matchAll(/(?:\bF|G\.flags|g\.flags)\.([A-Za-z_]\w*)/g)].map(m=>m[1]).concat([...g.script.matchAll(/(?:need|hide|flag|cond):['"]([A-Za-z_]\w*)['"]/g)].map(m=>m[1])))].sort();
 const ids=JSON.parse(g.run("JSON.stringify(Object.keys(N).filter(id=>typeof N[id].onEnter==='function'||typeof N[id].tx==='function').sort())"));
 const run=g.run(RUN);
 const out={};
 for(const id of ids){
  for(const field of ['onEnter','tx']){
   const src=g.run(`typeof N[${JSON.stringify(id)}].${field}==='function'?Function.prototype.toString.call(N[${JSON.stringify(id)}].${field}):''`);
   if(!src)continue;
   // 用到的旗標：包一層的函式會呼叫被包住的舊函式，從外面看不到舊函式用了哪些旗標，
   // 所以一律用「整份遊戲寫到的所有旗標名稱」，每組狀態隨機開一部分
   out[id+'.'+field]={};
  }
 }
 return {g,run,out,ALL};
}

// 旗標名稱清單存在基準裡（整理前從原始碼抓的），比對時用同一份；否則改寫法（例：c.hide='x' 寫成 hide:'x'）會讓清單不同、測的狀態也不同
function record(htmlPath){
 const {run,out,ALL}=collect(htmlPath);
 const res={};
 for(const key of Object.keys(out)){
  const [id,field]=key.split('.');
  res[key]={結果:run(id,field,ALL,seedOf(key),STATES).map(sha)};
 }
 return {旗標:ALL,函式:res};
}
function verify(htmlPath,baseAll){
 const {run,out}=collect(htmlPath);
 const msgs=[],ALL=baseAll.旗標,base=baseAll.函式;
 for(const [key,b] of Object.entries(base)){
  if(!out[key]){msgs.push(key+'：整理後沒有這個函式');continue}
  const [id,field]=key.split('.');
  const cur=run(id,field,ALL,seedOf(key),STATES).map(sha);
  const k=cur.findIndex((h,i)=>h!==b.結果[i]);
  if(k>=0)msgs.push(`${key}：第 ${k+1} 組狀態執行結果不同`);
 }
 for(const key of Object.keys(out))if(!base[key])msgs.push(key+'：整理前沒有這個函式（新增的函式要另外說明）');
 return msgs;
}
// 每一組狀態執行後的原始紀錄（JSON 文字，還沒算雜湊），給 tools/fn-effects-diff.cjs 逐項說明差異用。旗標清單一律用基準裡的那一份（同 verify）
function raw(htmlPath,baseAll){
 const {run,out}=collect(htmlPath);const res={};
 for(const key of Object.keys(out)){const [id,field]=key.split('.');res[key]=run(id,field,baseAll.旗標,seedOf(key),STATES)}
 return res;
}
function seedOf(key){let h=2166136261;for(const ch of key){h^=ch.codePointAt(0);h=Math.imul(h,16777619)>>>0}return h}
module.exports={record,verify,raw,sha,STATES};
