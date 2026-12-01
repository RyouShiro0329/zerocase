#!/usr/bin/env node
// 快照差異分類（Claude 2026-12-01，技術債整理第 3 步；主人定案：整理補丁時，快照只准出現兩類差異）
//   一、函式原文：把「一層包一層」的函式合併成一個後，原始碼寫法不同（getter 與 tx 的「計算結果」仍然必須相同）。
//   二、表內順序：N、LV、ROUTE、END 這幾張表裡「項目的排列順序」（搬到同一個地點檔後位置往前移）。
//       隨機事件表 EVPOOL 的順序會影響抽事件，不准動；N 裡同一個地點的節點前後順序不准動；
//       每個項目裡的欄位順序、選項順序也不准動。
// 其他任何差異（文字、選項、數值、欄位、計算結果）都算失敗。
// 用法：node tools/snapshot-classify.cjs <舊快照.json> [新快照.json，省略＝現在的遊戲] [--removed 刪除清單.json]
// 刪除清單（技術債第 4 步起，主人定案刪掉的內容）：{項目:[{路徑:[…]}], 函式原文只刪掉這幾段:[{路徑, 刪掉:[原文片段]}]}。
//   先把清單裡的路徑從舊快照拿掉（陣列照索引由後往前拿）、函式原文只拿掉列出的片段，再照上面的規則比對；
//   路徑在舊快照裡找不到、片段在原文裡找不到（或不只一處），都算失敗。用來證明「除了被刪的項目之外沒有其他差異」。
const fs=require('node:fs');
const S=require('../tests/helpers/content-snapshot.cjs');
const ORDER_OK=new Set(['N','LV','ROUTE','END']);

function strip(v,fnList,p){
 if(Array.isArray(v))return v.map((x,i)=>strip(x,fnList,p+'['+i+']'));
 if(v&&typeof v==='object'){
  const o={};
  for(const k of Object.keys(v)){
   if(k==='ƒ'){fnList.push({路徑:p,原文:v[k]});o[k]='（函式原文）';continue}
   if(k==='get'&&'值' in v){fnList.push({路徑:p,原文:v[k]});o[k]='（getter 原文）';continue}
   o[k]=strip(v[k],fnList,p?p+'.'+k:k);
  }
  return o;
 }
 return v;
}

function parsePath(p){const out=[];for(const m of p.matchAll(/([^.\[\]]+)|\[(\d+)\]/g))out.push(m[2]!=null?+m[2]:m[1]);return out}
function applyRemoved(snap,rm){
 const o=JSON.parse(JSON.stringify(snap)),err=[];
 const paths=(rm.項目||[]).flatMap(x=>x.路徑||[]).map(p=>({p,k:parsePath(p)}));
 // 陣列元素由後往前拿，索引才不會跑掉
 paths.sort((a,b)=>{for(let i=0;i<Math.min(a.k.length,b.k.length);i++){if(a.k[i]===b.k[i])continue;return typeof a.k[i]==='number'&&typeof b.k[i]==='number'?b.k[i]-a.k[i]:0}return b.k.length-a.k.length});
 for(const {p,k} of paths){let x=o;for(const key of k.slice(0,-1)){x=x==null?undefined:x[key]}const last=k[k.length-1];
  if(x==null||!(last in x)){err.push('刪除清單的路徑在舊快照裡找不到：'+p);continue}
  if(Array.isArray(x))x.splice(last,1);else delete x[last]}
 for(const f of rm.函式原文只刪掉這幾段||[]){const k=parsePath(f.路徑);let x=o;for(const key of k.slice(0,-1))x=x==null?undefined:x[key];const last=k[k.length-1];
  if(!x||typeof x[last]!=='string'){err.push('函式原文找不到：'+f.路徑);continue}
  for(const cut of f.刪掉){const n=x[last].split(cut).length-1;if(n!==1){err.push(f.路徑+' 裡要刪的片段出現 '+n+' 次：'+cut.slice(0,60));continue}x[last]=x[last].replace(cut,'')}}
 return {snap:o,err};
}
function classify(oldSnap,newSnap){
 const res={函式原文:[],表內順序:{},其他:[]};
 const fo=[],fn=[];
 const a=strip(oldSnap,fo,''),b=strip(newSnap,fn,'');
 // 表內順序：只看 ORDER_OK 的表；比對時把這些表的項目照舊快照的順序排回去
 for(const t of Object.keys(b.表||{})){
  if(!ORDER_OK.has(t)||!a.表[t]||Array.isArray(b.表[t]))continue;
  const ko=Object.keys(a.表[t]),kn=Object.keys(b.表[t]);
  if(ko.join('\u0000')!==kn.join('\u0000')){
   const moved=kn.filter((k,i)=>{const prev=kn[i-1];const po=ko.indexOf(k);return po<0||(prev===undefined?po!==0:ko[po-1]!==prev)});
   res.表內順序[t]=moved;
   const sorted={};for(const k of ko)if(k in b.表[t])sorted[k]=b.表[t][k];for(const k of kn)if(!(k in sorted))sorted[k]=b.表[t][k];
   b.表[t]=sorted;
  }
 }
 // N 的順序只准「不同地點之間」改變：同一個地點（L）裡的節點，前後順序必須和原本一樣
 // （restNodes、地圖紀錄、抽牌牌庫都是同一個地點內照順序走，見 PR 的順序相依盤點）
 res.同地點順序=[];
 if(oldSnap.表.N&&newSnap.表.N){
  const seq=t=>{const m={};for(const k of Object.keys(t)){const L=t[k]&&t[k].L;(m[L]=m[L]||[]).push(k)}return m};
  const so=seq(oldSnap.表.N),sn=seq(newSnap.表.N);
  for(const L of Object.keys(so))if((so[L]||[]).join(',')!==(sn[L]||[]).join(','))res.同地點順序.push(L);
 }
 res.其他=S.diff(a,b,50);
 for(const L of res.同地點順序)res.其他.push({路徑:'N（地點 '+L+'）',基準:'同地點節點順序 '+Object.keys(oldSnap.表.N).filter(k=>oldSnap.表.N[k].L===L).join(' '),現在:Object.keys(newSnap.表.N).filter(k=>newSnap.表.N[k].L===L).join(' ')});
 // 函式原文：同一個路徑的原文不同才算（路徑以舊快照為準）
 const mo=new Map(fo.map(x=>[x.路徑,x.原文])),mn=new Map(fn.map(x=>[x.路徑,x.原文]));
 for(const [p,src] of mn)if(mo.has(p)&&mo.get(p)!==src)res.函式原文.push({路徑:p,舊:mo.get(p),新:src});
 return res;
}

if(require.main===module){
 const argv=process.argv.slice(2);const ri=argv.indexOf('--removed');const rmP=ri>=0?argv[ri+1]:null;if(ri>=0)argv.splice(ri,2);
 const [oldP,newP]=argv;
 if(!oldP){console.error('用法：node tools/snapshot-classify.cjs <舊快照.json> [新快照.json] [--removed 刪除清單.json]');process.exit(2)}
 let oldSnap=JSON.parse(fs.readFileSync(oldP,'utf8'));
 if(rmP){const rm=JSON.parse(fs.readFileSync(rmP,'utf8'));const r=applyRemoved(oldSnap,rm);
  if(r.err.length){console.error('刪除清單對不上：\n'+r.err.map(e=>'  '+e).join('\n'));process.exit(1)}
  oldSnap=r.snap;const n=(rm.項目||[]).reduce((a,x)=>a+(x.路徑||[]).length,0),m=(rm.函式原文只刪掉這幾段||[]).reduce((a,x)=>a+x.刪掉.length,0);
  console.log(`已照刪除清單從舊快照拿掉 ${n} 個路徑、函式原文 ${m} 段（${(rm.項目||[]).map(x=>'第 '+x.第幾項+' 項 '+(x.路徑||[]).length).join('、')}）`)}
 const newSnap=newP?JSON.parse(fs.readFileSync(newP,'utf8')):JSON.parse(S.text(S.snapshot()));
 const r=classify(oldSnap,newSnap);
 console.log(`一、函式原文不同：${r.函式原文.length} 處`);
 for(const x of r.函式原文)console.log(`  ${x.路徑}\n    舊：${x.舊.replace(/\s+/g,' ').slice(0,220)}\n    新：${x.新.replace(/\s+/g,' ').slice(0,220)}`);
 const tk=Object.keys(r.表內順序);
 console.log(`二、表內順序不同：${tk.length?tk.map(t=>t+'（移動 '+r.表內順序[t].length+' 項：'+r.表內順序[t].join(' ')+'）').join('；'):'沒有'}`);
 if(r.其他.length){
  console.error(`其他差異（不允許）：${r.其他.length} 處以上`);
  for(const x of r.其他)console.error(`  ${x.路徑}\n    舊：${x.基準}\n    新：${x.現在}`);
  process.exit(1);
 }
 console.log('其他差異：沒有（文字、選項、數值、欄位順序、計算結果都相同）');
}
module.exports={classify,applyRemoved};
