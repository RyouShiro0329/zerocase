// 最終內容快照（Claude 2026-12-01，技術債整理第 1 步）
// 載入整份遊戲（根目錄 index.html，和玩家拿到的一樣），把所有資料表的「最終內容」寫成一份可以比對的 JSON：
//  - 一般欄位照實寫；函式寫成 {"ƒ":原始碼}；undefined 寫成 {"undefined":1}。
//  - getter（依旗標、天數換文字或選項）寫成 {"get":原始碼,"值":{狀態:計算結果}}，在下面幾組固定狀態各算一次。
//  - 物件欄位的順序照實保留（N 的順序會影響抽牌，欄位順序也一起鎖住）。
// 整理補丁時，這份快照必須一字不差；要改內容就得明確更新基準（node tools/content-snapshot.cjs --update-snapshot）並在 PR 寫原因。
const path=require('node:path');
const {load,ROOT}=require('./game-vm.cjs');
const {TABLES}=require('./content-vm.cjs');

const BASELINE=path.join(ROOT,'tests/baselines/content/snapshot.json');

// 固定狀態：開局（第 1 天、沒有旗標）、旗標全開（任何旗標都當成成立）、第 8 天停電
const STATES=[
 ['開局',"G=JSON.parse(__SNAP_G);"],
 ['旗標全開',"G=JSON.parse(__SNAP_G);G.flags=new Proxy({},{get:(t,k)=>typeof k==='string'?1:undefined,has:()=>true});"],
 ['第8天停電',"G=JSON.parse(__SNAP_G);G.clock=7*1440;G.flags={blackout:1};"]
];

// 不帶參數、回傳文字的函式欄位（進入節點時多顯示的一段文字），和 getter 一樣在固定狀態下各算一次
const TEXT_FN=new Set(['tx']);

function seededRandom(){let s=20381201;return ()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648}}

// 建立開局狀態（亂數暫時換成固定序列，結果每次都一樣）
function prepare(g){
 const orig=Math.random;Math.random=seededRandom();
 try{
  g.run("UI.snd=0;UI.bgm=0;ROLE='solo';MYPID='p1';newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');G.rid='snap';G.sd=1;G.node='A1';G.lv='A';");
  g.run("var __SNAP_G=JSON.stringify(G);");
 }finally{Math.random=orig}
}

function makeSer(g){
 const src=f=>Function.prototype.toString.call(f);
 const setState=code=>g.run(code);
 function ser(v,state,stack){
  if(v===undefined)return {undefined:1};
  if(v===null||typeof v==='boolean'||typeof v==='string')return v;
  if(typeof v==='number')return Number.isFinite(v)?v:{num:String(v)};
  if(typeof v==='bigint'||typeof v==='symbol')return {[typeof v]:String(v)};
  if(typeof v==='function')return {'ƒ':src(v)};
  if(stack.includes(v))return {'↺':stack.length-stack.indexOf(v)};
  stack.push(v);
  let out;
  if(Array.isArray(v))out=v.map(x=>ser(x,state,stack));
  else if(v instanceof Set)out={Set:[...v].map(x=>ser(x,state,stack))};
  else if(v instanceof Map)out={Map:[...v].map(([k,x])=>[ser(k,state,stack),ser(x,state,stack)])};
  else{
   out={};
   const d=Object.getOwnPropertyDescriptors(v);
   for(const k of Object.keys(d)){
    const x=d[k];
    if(x.get||x.set){
     const o={get:x.get?src(x.get):null};
     if(x.set)o.set=src(x.set);
     if(x.get){
      const val={};
      for(const [name,code] of (state?[[state,null]]:STATES)){
       try{if(code)setState(code);val[name]=ser(x.get.call(v),name,stack)}
       catch(e){val[name]={錯誤:String(e&&e.message||e)}}
      }
      o.值=val;
     }
     out[k]=o;
    }else if(typeof x.value==='function'&&TEXT_FN.has(k)){
     const val={};
     for(const [name,code] of (state?[[state,null]]:STATES)){
      try{if(code)setState(code);val[name]=ser(x.value.call(v),name,stack)}
      catch(e){val[name]={錯誤:String(e&&e.message||e)}}
     }
     out[k]={'ƒ':src(x.value),值:val};
    }else out[k]=ser(x.value,state,stack);
   }
  }
  stack.pop();
  return out;
 }
 return v=>ser(v,null,[]);
}

// 只取一項的最終內容（tools/show-node.cjs 用）：table 表名、key 代號；陣列表用 id 欄位找
function entry(table,key,htmlPath){
 const g=load(htmlPath);
 prepare(g);
 const ser=makeSer(g);
 const tab=g.run(`typeof ${table}==='undefined'?undefined:${table}`);
 if(!tab)return undefined;
 if(Array.isArray(tab)){const x=tab.find(e=>e&&String(e.id)===key);return x===undefined?undefined:ser(x)}
 if(!Object.prototype.hasOwnProperty.call(tab,key))return undefined;
 return ser(tab)[key];
}

// 產生快照物件
function snapshot(htmlPath){
 const g=load(htmlPath);
 prepare(g);
 const ser=makeSer(g);
 const out={說明:'最終內容快照：由 tests/helpers/content-snapshot.cjs 產生，請勿手改。更新：node tools/content-snapshot.cjs --update-snapshot',表:{}};
 for(const name of TABLES){
  let tab;
  try{tab=g.run(`typeof ${name}==='undefined'?undefined:${name}`)}catch(e){tab=undefined}
  if(tab===undefined)continue;
  out.表[name]=ser(tab);
 }
 return out;
}

const text=snap=>JSON.stringify(snap,null,1)+'\n';

// 找出兩份快照不同的地方（最多 limit 處），回傳 [{路徑,基準,現在}]
function diff(a,b,limit=20){
 const res=[];
 const short=v=>{const s=v===undefined?'（沒有）':JSON.stringify(v);return s.length>160?s.slice(0,157)+'…':s};
 (function walk(x,y,p){
  if(res.length>=limit)return;
  if(JSON.stringify(x)===JSON.stringify(y))return;
  if(x&&y&&typeof x==='object'&&typeof y==='object'&&Array.isArray(x)===Array.isArray(y)){
   if(!Array.isArray(x)){
    const kx=Object.keys(x),ky=Object.keys(y);
    const common=kx.filter(k=>k in y);
    if(common.join('\u0000')!==ky.filter(k=>k in x).join('\u0000'))res.push({路徑:p||'（最上層）',基準:'欄位順序 '+short(kx),現在:'欄位順序 '+short(ky)});
    for(const k of new Set([...kx,...ky]))walk(x[k],y[k],p?p+'.'+k:k);
   }else{
    for(let i=0;i<Math.max(x.length,y.length);i++)walk(x[i],y[i],p+'['+i+']');
   }
   return;
  }
  res.push({路徑:p,基準:short(x),現在:short(y)});
 })(a,b,'');
 return res;
}

module.exports={snapshot,entry,text,diff,STATES,BASELINE};
