#!/usr/bin/env node
// 差異說明檔瘦身（主人 2026-12-07 定案，HANDOFF T-013）
// 只存不同的步驟和總雜湊，不再存可以從舊／新基準推出來的完整清單：
//   1. 每一組的「刪除前逐步雜湊」「刪除後逐步雜湊」拿掉（舊／新基準本身就有；tests/helpers/archive-chain.cjs 從基準算出哪些步驟不同，必須和差異檔列的完全一致）
//   2. 頂層「差異清單」拿掉（給人看的重複清單，測試不讀；要看用 --list 印出來）
//   3. 函式效果差異：每個函式的「刪除前」「刪除後」結果陣列換成「刪除前總雜湊」「刪除後總雜湊」（sha256(JSON.stringify(陣列))）
//   4. reading-pace 的逐步證明（主人選 A）：「舊雜湊」「新雜湊」拿掉（照「舊步」「新步」從基準取得）；
//      成對的「狀態雜湊／選項雜湊／敘述雜湊／亂數狀態」兩邊相同就只存一個值，不同就照舊存兩個（測試會擋下）
// 不刪任何不同的步驟、每一步的說明、總雜湊。瘦身前的完整版留在 git（chain.json 每段的「差異完整版」「函式效果差異完整版」），
// 每週排程（tests/archive-chain-full.cjs）確認瘦身檔＝這支工具從完整版推出來的，一個位元組都不差。
// 用法：node tools/archive-slim.cjs --check <瘦身檔> <完整版>   比對
//       node tools/archive-slim.cjs --list <差異檔>               印出不同的步驟（取代原本的「差異清單」）
'use strict';
const fs=require('node:fs'),crypto=require('node:crypto');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const PAIRS=['狀態雜湊','選項雜湊','敘述雜湊','亂數狀態'];

function slim(full){
 const d=structuredClone(full);
 delete d.差異清單;
 for(const g of d.組||[]){
  delete g.刪除前逐步雜湊;delete g.刪除後逐步雜湊;
  if(Array.isArray(g.逐步證明))g.逐步證明=g.逐步證明.map(s=>{
   const o={};
   for(const [k,v] of Object.entries(s)){
    if(k==='舊雜湊'||k==='新雜湊')continue;
    o[k]=PAIRS.includes(k)&&Array.isArray(v)&&v.length===2&&JSON.stringify(v[0])===JSON.stringify(v[1])?v[0]:v;
   }
   return o;
  });
 }
 if(d.函式)for(const r of Object.values(d.函式)){
  const nr={刪除前總雜湊:sha(JSON.stringify(r.刪除前)),刪除後總雜湊:sha(JSON.stringify(r.刪除後))};
  for(const [k,v] of Object.entries(r))if(k!=='刪除前'&&k!=='刪除後')nr[k]=v;
  for(const k of Object.keys(r))delete r[k];Object.assign(r,nr);
 }
 return d;
}
// 寫出格式和原本的檔案一樣：縮排 1 格、結尾換行
const text=o=>JSON.stringify(o,null,1)+'\n';

function list(d){
 const out=[];
 for(const g of d.組||[])for(const s of g.差異步驟||g.負血量步驟||g.白名單步驟||[])out.push(`第 ${g.id} 組第 ${s.步} 步：${JSON.stringify(Object.fromEntries(Object.entries(s).filter(([k])=>!/雜湊$|^步$|^一致$/.test(k))))}`);
 if(d.函式)for(const [k,r] of Object.entries(d.函式))for(const s of r.差異)out.push(`${k} 第 ${s.組} 組：${JSON.stringify(s.拿掉的欄位)}`);
 return out;
}

module.exports={slim,text,sha};
if(require.main===module){
 const a=process.argv.slice(2),rd=p=>fs.readFileSync(p,'utf8');
 if(a[0]==='--check'){const ok=rd(a[1])===text(slim(JSON.parse(rd(a[2]))));console.log(ok?'相同':'不同');process.exitCode=ok?0:1}
 else if(a[0]==='--list')console.log(list(JSON.parse(rd(a[1]))).join('\n'));
 else{console.error('用法：--check <瘦身檔> <完整版>｜--list <差異檔>');process.exitCode=2}
}
