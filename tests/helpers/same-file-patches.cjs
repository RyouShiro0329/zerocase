// 同一個檔案內「定義完再改」的補丁計數（Claude 2026-12-02，主人選定的自動檢查第 3 項；docs/RULES.md 三之二第 1 條）
// 跨檔案的修改由 tests/helpers/content-vm.cjs 的棘輪管（目前 0）；這裡管「同一個檔案裡，定義完以後又改它」。
//
// 判定方式（主人 2026-12-02 看過）：
//  - 照 src/manifest.json 的順序逐檔載入（和 content-vm.cjs 一樣，逐檔串起來必須和 index.html 一字不差）。
//    只在這個量測用的環境裡，把資料表（content-vm.cjs 的 TABLES）的宣告包一層監聽；遊戲檔不改。
//  - 每一項（表.代號）「第一次出現在表裡」那一刻算定義完成：宣告時字面值裡就有的、Object.assign(N,{…})、N.X={…}、EVPOOL.push(…)。
//    寫在定義字面值裡的 hGet(…)（例：B2、A6、A4f、R4）是定義的一部分，不算補丁。
//  - 定義完以後，對那一項（含裡面的物件、陣列）的任何寫入都算「定義完再改」：改欄位、加欄位、陣列加減或重排、刪除、整項換掉。
//    只計「寫入時正在載入的檔案＝定義它的檔案」的；別的檔案改的是跨檔案修改（另一個棘輪）。
//  - 合法、不計數（RULES 三之二第 1 條）：定義完以後用 hGet(…) 或 Object.defineProperty 加 getter（執行時才決定的內容），
//    而且寫在同一個檔案。這種會列在「getter 補丁」給人看，不擋。
//  - 一筆＝「表.代號.被改的欄位路徑 ← 檔案」（不含行號，前面加減幾行不會讓基準失效）。同一個路徑被同一個檔案改好幾次只算一筆。
//  - 交叉驗證：每一項在定義當下、檔案載完時各記一次指紋；有變化但監聽沒記到的（例如先拿到參照、放進表以後再從參照改），
//    記成「表.代號（沒有經過監聽的修改）」一起計數。
//  - 包了監聽之後載入的最終內容，必須和一般載入一字不差，否則直接報錯（證明量測沒有改變遊戲）。
const vm=require('node:vm'),path=require('node:path');
const {makeContext,ROOT}=require('./game-vm.cjs');
const CV=require('./content-vm.cjs');
const {TABLES,fp}=CV;

const BASELINE=path.join(ROOT,'tests/baselines/content/same-file-patches.json');

// 從 i 開始找初始值的結尾（深度 0 的 , 或 ;）；略過字串、樣板字串、註解、正規表示式
function initEnd(s,i){
 let d=0,prev='=';const tpl=[];
 const tplBody=()=>{for(;;){if(i>=s.length)throw new Error('樣板字串沒有結尾');if(s[i]==='\\'){i+=2;continue}if(s[i]==='`'){i++;return}if(s[i]==='$'&&s[i+1]==='{'){tpl.push(d);d++;i+=2;return}i++}};
 while(i<s.length){
  const c=s[i],c2=s[i+1];
  if(c==='/'&&c2==='/'){while(i<s.length&&s[i]!=='\n')i++;continue}
  if(c==='/'&&c2==='*'){i=s.indexOf('*/',i+2)+2;continue}
  if(c==='"'||c==="'"){i++;while(s[i]!==c){if(s[i]==='\\')i++;i++}i++;prev='a';continue}
  if(c==='`'){i++;tplBody();prev='a';continue}
  if(c==='}'&&tpl.length&&tpl[tpl.length-1]===d-1){tpl.pop();d--;i++;tplBody();prev='a';continue}
  if(c==='/'&&'(,=:[!&|?{};+-*%<>~^'.includes(prev)){i++;let cls=0;for(;;){if(s[i]==='\\'){i+=2;continue}if(s[i]==='[')cls=1;else if(s[i]===']')cls=0;else if(s[i]==='/'&&!cls)break;i++}i++;while(/[a-z]/.test(s[i]))i++;prev='a';continue}
  if('([{'.includes(c))d++;else if(')]}'.includes(c))d--;
  else if(d===0&&(c===','||c===';'))return i;
  if(!/\s/.test(c))prev=/[\w$]/.test(c)?'a':c;
  i++;
 }
 return i;
}

// 把資料表的宣告 const X=初始值 改成 const X=__zcT("X",初始值)（只在量測環境）
function wrapDecls(code){
 let out=code;const done=[];
 for(const t of TABLES){
  const m=out.match(new RegExp('^(?:const|let|var) (?:[^\\n]*?[,\\s])?'+t+'=','m'));
  if(!m)continue;
  const at=m.index+m[0].length,e=initEnd(out,at);
  out=out.slice(0,at)+'__zcT('+JSON.stringify(t)+','+out.slice(at,e)+')'+out.slice(e);done.push(t);
 }
 return {code:out,done};
}

// opts.mutate(file,code)：反向檢查用，在記憶體裡改某個檔案的原始碼（不改檔案）
function measure(opts={}){
 let list=CV.parts(opts.root||ROOT);
 if(opts.mutate)list=list.map(p=>({file:p.file,code:opts.mutate(p.file,p.code)}));
 const c=makeContext();
 const owner=new Map(),defFp=new Map(),writes=[],getters=[];
 const PX=new WeakMap();
 let cur=null;
 const where=()=>{const m=new Error().stack.split('\n').slice(2).map(l=>l.match(/(src\/[^\s():]+:\d+)/)).find(Boolean);return m?m[1]:'?'};
 const rec=(entry,p,op,extra={})=>writes.push({entry,path:p,op,file:cur,at:where(),...extra});
 const sub=(t,k)=>Array.isArray(t)?`[${String(k)}]`:'.'+String(k);
 function wrap(v,entry,p){
  if(!v||typeof v!=='object'||v instanceof Set||v instanceof Map)return v;
  if(PX.has(v))return PX.get(v);
  const px=new Proxy(v,{
   get(t,k,r){const x=Reflect.get(t,k,r);return x&&typeof x==='object'&&typeof k==='string'?wrap(x,entry,p+sub(t,k)):x},
   set(t,k,val){
    if(Array.isArray(t)&&k==='length'){if(val<t.length)rec(entry,p+'.length','改');return Reflect.set(t,k,val)}
    rec(entry,p+sub(t,k),Object.prototype.hasOwnProperty.call(t,k)?'改':'加');return Reflect.set(t,k,val)},
   defineProperty(t,k,d){if(d.get||d.set)getters.push({entry,path:p+sub(t,k),file:cur,at:where()});else rec(entry,p+sub(t,k),'改');return Reflect.defineProperty(t,k,d)},
   deleteProperty(t,k){rec(entry,p+sub(t,k),'刪');return Reflect.deleteProperty(t,k)}
  });
  PX.set(v,px);return px;
 }
 const entryFp=(isArr,d,v)=>!isArr&&d&&d.get?'get '+String(d.get):fp(v);
 function root(name,obj){
  const isArr=Array.isArray(obj);
  const idOf=(k,v)=>isArr?(name==='EVPOOL'&&v&&v.id!=null?String(v.id):'#'+k):String(k);
  const define=(id,fpv)=>{owner.set(id,cur);defFp.set(id,fpv)};
  for(const k of Object.keys(obj))define(name+'.'+idOf(k,obj[k]),entryFp(isArr,Object.getOwnPropertyDescriptor(obj,k),obj[k]));
  const entryAt=(t,k)=>name+'.'+idOf(k,t[k]);
  return new Proxy(obj,{
   get(t,k,r){const x=Reflect.get(t,k,r);if(x&&typeof x==='object'&&typeof k==='string'&&Object.prototype.hasOwnProperty.call(t,k)){const id=entryAt(t,k);return wrap(x,id,id)}return x},
   set(t,k,val){
    if(isArr&&k==='length'){if(val<t.length)rec(name,name+'.length','改');return Reflect.set(t,k,val)}
    if(Object.prototype.hasOwnProperty.call(t,k)){const id=entryAt(t,k);rec(id,id,'整項換掉')}
    else define(isArr?name+'.'+idOf(k,val):name+'.'+String(k),fp(val));
    return Reflect.set(t,k,val)},
   defineProperty(t,k,d){
    if(Object.prototype.hasOwnProperty.call(t,k)){const id=entryAt(t,k);if(d.get||d.set)getters.push({entry:id,path:id,file:cur,at:where()});else rec(id,id,'整項換掉')}
    else define(name+'.'+String(k),d.get?'get '+String(d.get):fp(d.value));
    return Reflect.defineProperty(t,k,d)},
   deleteProperty(t,k){if(Object.prototype.hasOwnProperty.call(t,k)){const id=entryAt(t,k);rec(id,id,'刪')}return Reflect.deleteProperty(t,k)}
  });
 }
 c.__zcT=root;
 const bypass=[];
 const wrapped=new Set();
 for(const p of list){
  cur=p.file;
  const w=wrapDecls(CV.neutralize(p.code));w.done.forEach(t=>wrapped.add(t));
  try{new vm.Script(w.code,{filename:'src/'+p.file}).runInContext(c)}
  catch(e){throw new Error('量測載入 '+p.file+' 失敗：'+e.message)}
  // 交叉驗證：這個檔案定義的每一項，檔案載完時和定義當下比
  for(const [id,f] of owner){
   if(f!==p.file)continue;
   const i=id.indexOf('.'),t=id.slice(0,i),key=id.slice(i+1);
   const tab=vm.runInContext(t,c);let now;
   if(Array.isArray(tab)){const v=t==='EVPOOL'&&!key.startsWith('#')?tab.find(x=>x&&String(x.id)===key):tab[+key.slice(1)];now=v===undefined?'∅':fp(v)}
   else{const d=Object.getOwnPropertyDescriptor(tab,key);now=!d?'∅':entryFp(false,d,d.value)}
   if(now!==defFp.get(id)&&!writes.some(x=>x.entry===id&&x.file===p.file)&&!getters.some(x=>x.entry===id&&x.file===p.file))bypass.push({entry:id,file:p.file});
   defFp.set(id,now);
  }
 }
 const missing=TABLES.filter(t=>!wrapped.has(t)&&vm.runInContext(`typeof ${t}`,c)!=='undefined');
 if(missing.length)throw new Error('找不到這些資料表的宣告，沒辦法量測：'+missing.join('、'));
 const run=x=>vm.runInContext(x,c);
 return {owner,writes,getters,bypass,run};
}

// 報告：同檔案補丁清單（排序固定）、getter 補丁、最終內容是否和一般載入相同
function report(opts={}){
 const m=measure(opts);
 const same=m.writes.filter(w=>m.owner.get(w.entry)===w.file);
 const lines=new Set(same.map(w=>`${w.path} ← ${w.file}`));
 for(const b of m.bypass)lines.add(`${b.entry}（沒有經過監聽的修改） ← ${b.file}`);
 const list=[...lines].sort();
 const byTable={},byFile={};
 for(const x of list){const t=x.split(/[.[]/)[0],f=x.split(' ← ')[1];byTable[t]=(byTable[t]||0)+1;byFile[f]=(byFile[f]||0)+1}
 const where={};for(const w of same){const k=`${w.path} ← ${w.file}`;(where[k]=where[k]||new Set()).add(w.at)}
 const getters=[...new Set(m.getters.filter(g=>m.owner.get(g.entry)===g.file).map(g=>`${g.path} ← ${g.file}（${g.at}）`))].sort();
 return {總數:list.length,依表:byTable,依檔案:byFile,清單:list,位置:Object.fromEntries(Object.entries(where).map(([k,v])=>[k,[...v].sort()])),getter補丁:getters,m};
}

// 量測環境的最終內容必須和一般載入相同
function sameAsNormal(m,opts={}){
 const ref=opts.mutate?null:CV.loadStaged(opts.root||ROOT);
 if(!ref)return [];
 return TABLES.filter(t=>fp(m.run(`typeof ${t}==='undefined'?undefined:${t}`))!==fp(ref.run(`typeof ${t}==='undefined'?undefined:${t}`)));
}

function baselineJson(rep){
 return {說明:'同一個檔案內「定義完再改」的補丁清單（棘輪）：數量只能減少、不能增加。由 node tools/content-snapshot.cjs --update-same-file 產生，請勿手改。一筆＝某個檔案改了自己定義的一項資料裡的某個欄位（判定方式見 tests/helpers/same-file-patches.cjs 開頭）。',
  總數:rep.總數,依表:rep.依表,依檔案:rep.依檔案,清單:rep.清單};
}

module.exports={measure,report,sameAsNormal,baselineJson,wrapDecls,initEnd,BASELINE};
