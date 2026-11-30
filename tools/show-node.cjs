#!/usr/bin/env node
// 印出一個節點（或其他資料表的一項）的最終樣子，以及每個部分是在哪個檔案、哪一行定義或修改的。
// （Claude 2026-12-01，技術債整理第 1 步；只讀遊戲，不改遊戲）給所有 AI 用：改之前先看完整定義，不必再猜。
// 用法：
//   node tools/show-node.cjs A1          劇情節點 N.A1
//   node tools/show-node.cjs LV.A        其他資料表：表名.代號（EVPOOL 用事件 id，例如 EVPOOL.atm）
//   node tools/show-node.cjs A1 --brief  只列出處，不印最終內容
// 最終內容取自根目錄 index.html（和玩家拿到的一樣）；getter 與 tx 會列出三組固定狀態（開局、旗標全開、第8天停電）各自的結果。
// 行號是在該檔案裡用代號或選項文字搜尋到的位置；找不到代號的修改多半是批次處理（例如統一補 next、補音效），會註明。
const fs=require('node:fs'),path=require('node:path');
const {loadStaged,fp,TABLES}=require('../tests/helpers/content-vm.cjs');
const S=require('../tests/helpers/content-snapshot.cjs');
const ROOT=path.resolve(__dirname,'..');

function parseTarget(arg){
 const m=/^([A-Z_]+)\.(.+)$/.exec(arg);
 if(m&&TABLES.includes(m[1]))return {table:m[1],key:m[2]};
 return {table:'N',key:arg};
}

const srcCache=new Map();
function srcLines(file){
 if(!srcCache.has(file)){const p=path.join(ROOT,'src',file);srcCache.set(file,fs.existsSync(p)?fs.readFileSync(p,'utf8').split('\n'):[])}
 return srcCache.get(file);
}
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
// 在檔案裡找代號出現的行（N.X、N['X']、X:{、'X'）
function findKey(file,table,key){
 const k=esc(key);
 const res=[
  new RegExp(`\\b${table}\\.${k}\\b|\\b${table}\\[['"\`]${k}['"\`]\\]`),
  new RegExp(`(^|[\\s,{])${k}\\s*:\\s*\\{`),
  new RegExp(`(['"\`])${k}\\1`)
 ];
 const lines=srcLines(file);
 for(const re of res){const hit=[];lines.forEach((l,i)=>{if(re.test(l))hit.push(i+1)});if(hit.length)return hit}
 return [];
}
// 在檔案裡找一段文字（選項標籤）出現的行
function findText(file,text){
 if(typeof text!=='string'||!text)return [];
 const t=text.slice(0,24);
 const hit=[];srcLines(file).forEach((l,i)=>{if(l.includes(t))hit.push(i+1)});return hit;
}
const at=(file,lines)=>'src/'+file+(lines.length?':'+lines.slice(0,6).join(',')+(lines.length>6?'…':''):'（檔案裡沒有直接寫這個代號，多半是批次處理）');

function pick(tab,table,key){
 if(!tab)return undefined;
 if(Array.isArray(tab))return tab.find(e=>e&&String(e.id)===key);
 return Object.prototype.hasOwnProperty.call(tab,key)?tab[key]:undefined;
}
const descFp=d=>d?(d.get||d.set?'get '+(d.get?Function.prototype.toString.call(d.get):''):fp(d.value)):'∅';

function trace(table,key){
 const fields=new Map();   // 欄位 → {def, mods:[], gone}
 const choices=new Map();  // 選項物件 → {i, def, mods:[], label, last}
 let owner=null,lastWhole=null;const wholeMods=[];
 let cIsGetter=false;
 loadStaged(ROOT,{onFile(file,c){
  let tab;try{tab=require('node:vm').runInContext(`typeof ${table}==='undefined'?undefined:${table}`,c)}catch(e){return}
  const obj=pick(tab,table,key);
  if(obj===undefined){if(owner&&lastWhole!=='∅'){wholeMods.push({file,kind:'刪'});lastWhole='∅'}return}
  if(!owner){owner=file}
  const whole=fp(obj);
  if(lastWhole!==null&&whole!==lastWhole&&file!==owner)wholeMods.push({file,kind:'改'});
  lastWhole=whole;
  if(!obj||typeof obj!=='object')return;
  const ds=Object.getOwnPropertyDescriptors(obj);
  for(const k of Object.keys(ds)){
   const f=descFp(ds[k]);
   const e=fields.get(k);
   if(!e)fields.set(k,{def:file,mods:[],last:f});
   else if(e.last!==f){if(e.last==='∅')e.mods.push(file+'（重新加上）');else if(file!==e.def&&!e.mods.includes(file))e.mods.push(file);e.last=f}
  }
  for(const [k,e] of fields)if(!(k in ds)&&e.last!=='∅'){e.mods.push(file+'（刪掉）');e.last='∅'}
  const cd=ds.c;
  cIsGetter=!!(cd&&cd.get);
  if(cd&&Array.isArray(cd.value)){
   const now=new Set(cd.value);
   cd.value.forEach((ch,i)=>{
    const f=fp(ch);
    const e=choices.get(ch);
    if(!e)choices.set(ch,{def:file,mods:[],label:ch&&ch.l,last:f,i,gone:null});
    else{e.i=i;if(e.last!==f){if(file!==e.def&&!e.mods.includes(file))e.mods.push(file);e.last=f}}
   });
   for(const [ch,e] of choices)if(!now.has(ch)&&!e.gone)e.gone=file;
  }
 }});
 return {owner,wholeMods,fields,choices,cIsGetter};
}

function main(){
 const args=process.argv.slice(2);
 const target=args.find(a=>!a.startsWith('--'));
 if(!target){console.error('用法：node tools/show-node.cjs <代號>（例如 A1、LV.A、EVPOOL.atm）');process.exit(2)}
 const {table,key}=parseTarget(target);
 const t=trace(table,key);
 if(!t.owner){console.error(`找不到 ${table}.${key}`);process.exit(1)}
 const name=table==='N'?key:table+'.'+key;
 if(!args.includes('--brief')){
  const fin=S.entry(table,key);
  console.log(`== ${name} 的最終內容（取自 index.html）`);
  console.log(JSON.stringify(fin,null,1));
  console.log('');
 }
 console.log(`== ${name} 的出處`);
 console.log(`定義：${at(t.owner,findKey(t.owner,table,key))}`);
 if(t.wholeMods.length){
  console.log(`被其他檔案修改（${t.wholeMods.length} 個檔案）：`);
  for(const m of t.wholeMods)console.log(`  ${m.kind}：${at(m.file,findKey(m.file,table,key))}`);
 }else console.log('沒有被其他檔案修改');
 console.log('');
 console.log('欄位：');
 for(const [k,e] of t.fields){
  if(k==='c'&&!t.cIsGetter)continue;
  const tag=e.last==='∅'?'（最後被刪掉）':'';
  console.log(`  ${k}${tag}：定義 src/${e.def}`+(e.mods.length?`；修改 ${e.mods.map(f=>'src/'+f).join('、')}`:''));
 }
 if(t.fields.has('c')&&!t.cIsGetter){
  const list=[...t.choices.values()].sort((a,b)=>(a.gone?1:0)-(b.gone?1:0)||a.i-b.i);
  console.log('');
  console.log('選項（c）：');
  for(const e of list){
   const label=typeof e.label==='string'?e.label:'（標籤由程式產生）';
   const head=e.gone?`  ✕ ${label}`:`  [${e.i}] ${label}`;
   let line=`${head}：加入 ${at(e.def,findText(e.def,e.label))}`;
   if(e.mods.length)line+=`；修改 ${e.mods.map(f=>'src/'+f).join('、')}`;
   if(e.gone)line+=`；被 src/${e.gone} 移除`;
   console.log(line);
  }
 }else if(t.cIsGetter)console.log('\n選項（c）是執行時才產生的（getter），見上面的最終內容。');
}
if(require.main===module){
 try{main()}catch(e){console.error('工具出錯：'+(e&&e.stack||e));process.exit(2)}
}
module.exports={trace,parseTarget};
