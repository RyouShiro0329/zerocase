#!/usr/bin/env node
// v0.84.0 旅館「每個選擇都有代價」（主人 2026-12-09 定案，Claude 專案 zerocase/PROPOSAL_HOTEL_COST.md 第六節）的內容快照差異分類。
// 用法：node docs/qa/hotel-cost/snapshot-diff.cjs <刪除前的快照.json> <刪除後的快照.json>
// 選項照代號（id）對齊、不照位置；每一個差異都必須落在下面的清單裡，清單外有任何差異就失敗（exit 1）。
const fs=require('node:fs');
const [A,B]=process.argv.slice(2).map(f=>JSON.parse(fs.readFileSync(f,'utf8')).表);
const DEL_NODES=['AQ','BXQ','EXQ','GXQ','CXQ','DXQ','RXQ'];
const DEL_OPTS=['A4b.2','A4c.2','AUe.0','AD6.0','AW2.0','AM2.0','AT5.2','BD1.2','BD3.0','ED1.0','ED3.0','ED5.0','ED7.0','ED8.0','GD4.0','PD3.0','RD2.0'];
const LEAVE=['A3x.2','A4e.2','AD6.3','AE1.2','AE5.2','AW1.4','AW2.3','AW3.3','AM2.3','AM4.2','AM5.2','AM6.2','AT1.3','AT3.2','AT4.2','AU.2','BD1.0','BD2.2','BD3.3','BD5.2','ED1.3','ED3.2','ED4.2','ED5.2','ED7.2','ED8.2','ED10.2','GD4.2','PD3.2','PD4.2','RD2.2','CD3.1','DD4.1','A1.2','A1w.0','AO3.2','B1w.3','F1.2','H2.6','G1.2','G2.4','G2g.2','P2c.2','D1.1','D2x.1','R2.2'];
const SEARCH=['AD6.2','AW2.2','AM2.2','A4c.0','A4c.3','AUe.1','BD1.3','ED5.1','ED7.1','ED8.1','GD4.1','PD3.1','RD2.1'];
const SINGLE=['A1.1','A3c.1','B2x.1','B2p.1','B2m.2','B2b.0','F1.1','H1.1','H1.2','E5.0','F2y.0','H5.0','P2.0','G1c.0','P2b.0','A4b.0','A4c.1'];
const CHANGE=new Set([...LEAVE,...SEARCH,...SINGLE]);
const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
const bad=[],seen={del:new Set(),chg:new Set()};
// 其他資料表一字不差
for(const t of Object.keys(A))if(t!=='N'&&t!=='XPL'&&!eq(A[t],B[t]))bad.push('資料表 '+t+' 有差異');
// XPL：只拿掉 aq 欄位
for(const L of Object.keys(A.XPL)){const a={...A.XPL[L]};if(!('aq' in a))bad.push('XPL.'+L+' 原本就沒有 aq');delete a.aq;if(!eq(a,B.XPL[L]))bad.push('XPL.'+L+' 除了 aq 還有差異')}
// N：刪掉 7 張繼續翻卡，其他節點的順序不變
const an=Object.keys(A.N),bn=Object.keys(B.N);
if(!eq(an.filter(k=>!DEL_NODES.includes(k)),bn))bad.push('N 的節點清單或順序不只是刪掉 7 張繼續翻卡');
for(const k of DEL_NODES)if(!A.N[k]||B.N[k])bad.push(k+' 應該在刪除前有、刪除後沒有');
// 節點：選項照代號對齊
const opts=c=>Array.isArray(c)?c:null;
const optsOf=n=>{if(Array.isArray(n.c))return {'':n.c};if(n.c&&n.c.值)return n.c.值;return {}};
for(const k of bn){const a=A.N[k],b=B.N[k];if(!a){bad.push('多了節點 '+k);continue}
 const fa={...a},fb={...b};delete fa.c;delete fb.c;
 // AD3 多一個 audio:'firealarm'（T-011：走進來偵測器響一段時間，主人 2026-12-09）；其他欄位和順序不變
 if(k==='AD3'){if(fb.audio!=='firealarm'||'audio' in fa)bad.push('AD3 應該只多 audio:firealarm');else{delete fb.audio;seen.ad3=1}}
 if(!eq(fa,fb))bad.push(k+' 節點欄位（c 以外）有差異');
 if(eq(a.c,b.c))continue;
 if(a.c&&a.c.get&&b.c&&b.c.get&&a.c.get!==b.c.get)bad.push(k+' 的 c getter 原文不同');
 const sa=optsOf(a),sb=optsOf(b);
 for(const st of new Set([...Object.keys(sa),...Object.keys(sb)])){const xa=sa[st]||[],xb=sb[st]||[];
  const ia=xa.map(o=>o&&o.id),ib=xb.map(o=>o&&o.id);
  const gone=ia.filter(i=>!ib.includes(i));for(const i of gone){if(!DEL_OPTS.includes(i))bad.push(k+(st?'〔'+st+'〕':'')+' 少了選項 '+i);else seen.del.add(i)}
  if(ib.some(i=>!ia.includes(i)))bad.push(k+' 多了選項 '+ib.filter(i=>!ia.includes(i)));
  if(!eq(ia.filter(i=>!gone.includes(i)),ib))bad.push(k+' 選項順序不同');
  for(const o of xb){const p=xa.find(x=>x&&x.id===o.id);if(eq(p,o))continue;if(!CHANGE.has(o.id))bad.push(k+(st?'〔'+st+'〕':'')+' 選項 '+o.id+' 改了但不在清單');else seen.chg.add(o.id)}}}
for(const i of DEL_OPTS)if(!seen.del.has(i))bad.push('清單的刪除選項 '+i+' 沒有被刪');
for(const i of CHANGE)if(!seen.chg.has(i))bad.push('清單的改寫選項 '+i+' 沒有改到');
console.log(`刪掉節點 ${DEL_NODES.length}（${DEL_NODES.join('、')}）；刪掉選項 ${seen.del.size}；改寫選項 ${seen.chg.size}（離開 ${LEAVE.length}、合併點 ${SEARCH.length}、只搜一次 ${SINGLE.length}）；XPL 拿掉 aq ${Object.keys(A.XPL).length} 處；AD3 加 audio:firealarm`);
if(!seen.ad3)bad.push('AD3 沒有加 audio:firealarm');
if(bad.length){console.log('清單外的差異：\n'+bad.join('\n'));process.exitCode=1}else console.log('除了清單之外沒有其他差異。');
