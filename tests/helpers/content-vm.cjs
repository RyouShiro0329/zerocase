// 逐檔載入遊戲、記錄每個資料表項目由哪個檔案定義、被哪些檔案改過（Claude 2026-12-01，技術債整理第 1 步）
// 做法：照 src/manifest.json 的順序，把每個模組當成同一個 vm 環境裡的一段獨立 script 依序執行
// （最外層的 const／let 在同一個環境裡共用，和 index.html 串成一個 <script> 的結果相同）。
// 每執行完一個檔案，就把資料表的每一項做一次「指紋」，指紋變了就記一筆「這個檔案改了這一項」。
// 只讀遊戲、不改遊戲。逐檔串起來的文字一定要和根目錄 index.html 的 <script> 逐字相同，否則直接報錯。
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {makeContext,ROOT}=require('./game-vm.cjs');

// 要追蹤的資料表。陣列表用 key 指定的欄位當代號（沒有就用位置）。
const TABLES=[
 'N','EVPOOL','LV','END','ROUTE','XPL','ZONES',
 'ITEMS','RECIPES','SHOPS','WEAP','SKILL','FOES','TALENT','CSKILL','JTAL','JSKILL','LOADOUT','PRESETS','JOBS','GUESTS','MOVES',
 'STAGES','HAZ'
];
const ARR_KEY={EVPOOL:'id'};

function parts(root=ROOT){
 const mf=JSON.parse(fs.readFileSync(path.join(root,'src/manifest.json'),'utf8'));
 const ver=JSON.parse(fs.readFileSync(path.join(root,'src/version.json'),'utf8'));
 const assets=JSON.parse(fs.readFileSync(path.join(root,'assets-manifest.json'),'utf8')).assets;
 const ph=/^const ZC_ASSET_INDEX=\/\* __ZC_ASSET_INDEX__ \*\/\[\]; \/\/ tools\/build_assets\.cjs 產生$/m;
 const list=[{file:'(version)',code:`const ZC_VER={"v": ${JSON.stringify(ver.v)}, "b": ${ver.b}, "t": ${JSON.stringify(ver.t)}};\n`}];
 for(const rel of mf.scripts){
  let code=fs.readFileSync(path.join(root,'src',rel),'utf8').replace(/\r\n/g,'\n');
  code=code.replace(ph,'const ZC_ASSET_INDEX='+JSON.stringify(assets)+'; // tools/build_assets.cjs 產生');
  list.push({file:rel,code});
 }
 // 和 index.html 核對：逐檔串起來必須和實際發布的 <script> 一字不差
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const m=html.match(/<script>\n([\s\S]*?)<\/script>/);
 if(!m)throw new Error('index.html 裡找不到 <script>');
 const joined=list.map(p=>p.code).join('');
 if(joined!==m[1])throw new Error('src/ 逐檔串接的結果和 index.html 不同：請先跑 node tools/build.cjs');
 return list;
}

// 和 tests/helpers/game-vm.cjs 相同的三處替換：不連網、不等計時器、不啟動畫面
function neutralize(code){
 return code.replace(/let netReady=\(async\(\)=>\{[\s\S]*?\}\)\(\);/,'let netReady=Promise.resolve();')
  .replace(/\nlayout\(\);\s*$/,'\n')
  .replace('const wait=ms=>new Promise(r=>setTimeout(r,ms));','const wait=ms=>Promise.resolve();');
}

// 指紋：把一個值完整寫成文字。getter 寫原始碼（不執行）、函式寫原始碼、循環參照寫路徑。
function fp(v,stack=[]){
 if(v===null)return 'null';
 const t=typeof v;
 if(t==='function')return 'ƒ'+Function.prototype.toString.call(v);
 if(t!=='object')return t==='string'?JSON.stringify(v):t==='undefined'?'undefined':String(v);
 if(stack.includes(v))return '↺'+stack.indexOf(v);
 stack.push(v);
 let s;
 if(Array.isArray(v))s='['+v.map(x=>fp(x,stack)).join(',')+']';
 else if(v instanceof Set)s='Set['+[...v].map(x=>fp(x,stack)).join(',')+']';
 else if(v instanceof Map)s='Map['+[...v].map(([k,x])=>fp(k,stack)+'=>'+fp(x,stack)).join(',')+']';
 else{
  const d=Object.getOwnPropertyDescriptors(v);
  s='{'+Object.keys(d).map(k=>{const x=d[k];return JSON.stringify(k)+':'+(x.get||x.set?'get '+(x.get?Function.prototype.toString.call(x.get):'')+(x.set?' set '+Function.prototype.toString.call(x.set):''):fp(x.value,stack))}).join(',')+'}';
 }
 stack.pop();
 return s;
}

function entries(name,tab){
 const out=new Map();
 if(Array.isArray(tab)){
  const k=ARR_KEY[name];
  tab.forEach((x,i)=>{const id=k&&x&&x[k]!=null?String(x[k]):'#'+i;out.set(id,x)});
 }else if(tab&&typeof tab==='object'){
  const d=Object.getOwnPropertyDescriptors(tab);
  for(const key of Object.keys(d)){const x=d[key];out.set(key,x.get?{__getter:Function.prototype.toString.call(x.get)}:x.value)}
 }
 return out;
}

// 逐檔載入。回傳 { c, run, owner, mods, files }
//  owner：「表.代號」→ 最早定義它的檔案
//  mods：[{table,key,file,owner,kind:'改'|'刪'}]，同一個檔案改同一項只記一筆
function loadStaged(root=ROOT,opts={}){
 const list=parts(root);
 const c=makeContext();
 const owner=new Map(),last=new Map(),mods=[];
 const seen=new Set();
 for(const p of list){
  try{new vm.Script(neutralize(p.code),{filename:'src/'+p.file}).runInContext(c)}
  catch(e){throw new Error('逐檔載入 '+p.file+' 失敗：'+e.message)}
  if(opts.onFile)opts.onFile(p.file,c);
  for(const name of TABLES){
   let tab;
   try{tab=vm.runInContext(`typeof ${name}==='undefined'?undefined:${name}`,c)}catch(e){continue}
   if(tab===undefined)continue;
   const cur=entries(name,tab);
   for(const [key,val] of cur){
    const id=name+'.'+key,f=fp(val);
    if(!owner.has(id)){owner.set(id,p.file);last.set(id,f);continue}
    if(last.get(id)!==f){
     last.set(id,f);
     if(owner.get(id)!==p.file&&!seen.has(id+'|'+p.file)){seen.add(id+'|'+p.file);mods.push({table:name,key,file:p.file,owner:owner.get(id),kind:'改'})}
    }
   }
   for(const id of [...last.keys()]){
    if(!id.startsWith(name+'.'))continue;
    const key=id.slice(name.length+1);
    if(!cur.has(key)&&last.get(id)!=='∅'){
     last.set(id,'∅');
     if(owner.get(id)!==p.file&&!seen.has(id+'|'+p.file)){seen.add(id+'|'+p.file);mods.push({table:name,key,file:p.file,owner:owner.get(id),kind:'刪'})}
    }
   }
  }
 }
 const run=x=>vm.runInContext(x,c);
 return {c,run,owner,mods,files:list.map(p=>p.file)};
}

// 跨檔案修改清單（棘輪用）：一行一筆「表.代號 ← 修改的檔案（定義：原檔案）」，排序固定
const LAYERS_BASELINE=path.join(ROOT,'tests/baselines/content/patch-layers.json');
function layerReport(root=ROOT){
 const r=loadStaged(root);
 const lines=r.mods.map(m=>`${m.table}.${m.key} ← ${m.file}（${m.kind}；定義：${m.owner}）`).sort();
 const byTable={},byFile={};
 for(const m of r.mods){byTable[m.table]=(byTable[m.table]||0)+1;byFile[m.file]=(byFile[m.file]||0)+1}
 return {總數:lines.length,依表:byTable,依檔案:byFile,清單:lines,staged:r};
}

module.exports={loadStaged,fp,TABLES,parts,neutralize,layerReport,LAYERS_BASELINE};
