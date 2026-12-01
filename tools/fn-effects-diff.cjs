#!/usr/bin/env node
// 函式效果基準的「差異說明」（Claude 2026-12-02，技術債第 4 步刪除 PR（三）；主人 2026-12-02 選 1B：新局不再寫 G.zv、G.zd、G.zc，
// 允許這次重記函式效果基準，條件同重播的證明鏈：舊基準封存、用工具逐項證明差異只有這幾個欄位，再重記）。
// 做法：用同一份旗標清單（基準裡的，tests/helpers/fn-equivalence.cjs），刪除前／刪除後的 index.html 各執行一次每個節點的 onEnter／tx（24 組固定狀態）。
//   1. 刪除前的結果雜湊必須和舊基準（--base）完全相同（接得上舊基準）；
//   2. 每一組狀態：刪除前的遊戲狀態 G 拿掉 --drop-field 列出的欄位之後，整筆紀錄（G、輸出文字、回傳值、錯誤）必須和刪除後逐字相同；
//      拿掉前那一筆一定真的有這些欄位（記下原本的值）。有任何其他差異就失敗（結束碼 1）。
//   --save-new 路徑：把刪除後的結果寫成函式效果基準的格式（旗標清單沿用舊基準，所以測的狀態完全一樣）。
// 用法：node tools/fn-effects-diff.cjs --old 舊.html --new 新.html --base 舊基準.json --drop-field zv,zd,zc [--out 結果.json] [--save-new 新基準.json]
const fs=require('node:fs'),path=require('node:path');
const FE=require('../tests/helpers/fn-equivalence.cjs');
const args=process.argv.slice(2),val=k=>{const i=args.indexOf(k);return i<0?undefined:args[i+1]};
const oldHtml=val('--old'),newHtml=val('--new'),baseP=val('--base'),fields=(val('--drop-field')||'').split(',').filter(Boolean),outP=val('--out'),saveNew=val('--save-new');
if(!oldHtml||!newHtml||!baseP||!fields.length){console.error('用法：node tools/fn-effects-diff.cjs --old 舊.html --new 新.html --base 舊基準.json --drop-field zv,zd,zc [--out 結果.json] [--save-new 新基準.json]');process.exit(2)}
const base=JSON.parse(fs.readFileSync(baseP,'utf8')).結果;
const A=FE.raw(path.resolve(oldHtml),base),B=FE.raw(path.resolve(newHtml),base);
const bad=[],rows={};let same=0,diff=0;
for(const key of Object.keys(base.函式)){
 if(!A[key]){bad.push(key+'：刪除前沒有這個函式');continue}if(!B[key]){bad.push(key+'：刪除後沒有這個函式');continue}
 const oh=A[key].map(FE.sha),nh=B[key].map(FE.sha);
 if(JSON.stringify(oh)!==JSON.stringify(base.函式[key].結果))bad.push(key+'：刪除前的結果和舊基準不同（接不上舊基準）');
 const st=[];
 for(let i=0;i<A[key].length;i++){
  if(A[key][i]===B[key][i]){same++;continue}
  diff++;const o=JSON.parse(A[key][i]),had={};
  for(const f of fields)if(o.G&&Object.prototype.hasOwnProperty.call(o.G,f)){had[f]=o.G[f];delete o.G[f]}
  const ok=Object.keys(had).length>0&&JSON.stringify(o)===B[key][i];
  st.push({組:i+1,拿掉的欄位:had,一致:ok});
  if(!ok)bad.push(`${key} 第 ${i+1} 組狀態：拿掉 ${fields.join('、')} 之後還是不同`);
 }
 rows[key]={刪除前:oh,刪除後:nh,差異:st};
}
for(const key of Object.keys(B))if(!base.函式[key])bad.push(key+'：舊基準沒有這個函式');
const res={說明:'tools/fn-effects-diff.cjs 產生：同一份旗標清單（舊基準的），刪除前／刪除後各執行一次每個節點的 onEnter／tx。刪除前的結果必須等於舊基準；每一組狀態只接受「刪除前的 G 多了 --drop-field 列出的欄位」，拿掉後整筆紀錄必須和刪除後逐字相同。',
 允許拿掉的欄位:fields,函式數:Object.keys(base.函式).length,每個函式的狀態數:FE.STATES,相同:same,不同:diff,沒有解釋的差異:bad,函式:rows};
if(outP){fs.mkdirSync(path.dirname(path.resolve(outP)),{recursive:true});fs.writeFileSync(outP,JSON.stringify(res,null,1)+'\n')}
if(saveNew&&!bad.length){const fx={};for(const [k,r] of Object.entries(rows))fx[k]={結果:r.刪除後};
 fs.writeFileSync(saveNew,JSON.stringify({說明:'函式效果基準：tools/replay-compare.cjs --record 產生，請勿手改。每個節點的 onEnter／tx 在固定狀態下執行後的結果雜湊。（技術債第 4 步刪除 PR（三）由 tools/fn-effects-diff.cjs --save-new 重記，旗標清單沿用舊基準）',結果:{旗標:base.旗標,函式:fx}},null,1)+'\n')}
console.log(`${Object.keys(base.函式).length} 個函式 × ${FE.STATES} 組狀態：相同 ${same}、不同 ${diff}`);
if(bad.length){console.error('沒有解釋的差異：\n  '+bad.slice(0,30).join('\n  '));process.exit(1)}
console.log(`其他差異：沒有（每一筆不同的紀錄，刪除前的 G 拿掉 ${fields.join('、')} 之後都和刪除後逐字相同）`+(saveNew?'；已寫出新基準 '+saveNew:''));
