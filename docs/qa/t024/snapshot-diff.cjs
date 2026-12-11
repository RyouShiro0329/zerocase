#!/usr/bin/env node
// v0.87.2～v0.87.3：T-024（圖鑑只記選項代號）＋D-008 選 A（主人 2026-12-11 定案）的內容快照差異分類。
// 用法：node docs/qa/t024/snapshot-diff.cjs <改動前的快照.json> <改動後的快照.json>
// 這次內容只准兩處不同，而且都是「字串改字串」；清單外有任何差異（多一個少一個欄位、別的節點、別的資料表）就失敗（exit 1）：
//   1. 停車場 P4.3 的選項文字：「丟東西引開牠們」→「丟東西引開它們」（感染者寫「它」；PR 3 沒改的原因見 docs/BASELINES.md 第十一節）
//   2. 電梯井底 C4.0 的徵兆提示：停電中沒有機器運轉聲（D-008 選 A；貨梯另議）
// T-024 第一段（v0.87.2，只改圖鑑存檔格式）不動任何劇情內容，快照應該零差異；兩處都是第二段（v0.87.3）改的。
const fs=require('node:fs');
const [A,B]=process.argv.slice(2).map(f=>JSON.parse(fs.readFileSync(f,'utf8')));
const ALLOW={
 '丟東西引開牠們':'丟東西引開它們',
 '門後有機器低低的運轉聲，是地下設備層。':'門後沒有機器的聲音。門縫裡透出一股又溫又濕的空氣，帶著機油和鐵鏽的味道。是地下設備層。',
};
const diffs=[];
(function walk(a,b,p){
 if(JSON.stringify(a)===JSON.stringify(b))return;
 if(a&&b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)){for(const k of new Set([...Object.keys(a),...Object.keys(b)]))walk(a[k],b[k],p+(Array.isArray(a)?'['+k+']':'.'+k));return}
 diffs.push({路徑:p,舊:a,新:b})})(A,B,'');
const bad=diffs.filter(d=>!(typeof d.舊==='string'&&typeof d.新==='string'&&ALLOW[d.舊]===d.新));
const hit=new Set(diffs.filter(d=>!bad.includes(d)).map(d=>d.舊));
for(const d of diffs)console.log((bad.includes(d)?'✗ ':'✓ ')+d.路徑+'：'+JSON.stringify(d.舊)+' → '+JSON.stringify(d.新));
for(const k of Object.keys(ALLOW))if(!hit.has(k)){bad.push(k);console.log('✗ 清單列的這一處沒有改到：'+k)}
console.log(`共 ${diffs.length} 處不同；清單外 ${bad.length} 處`);
process.exit(bad.length||diffs.length!==2?1:0);
