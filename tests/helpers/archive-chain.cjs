// 重播基準證明鏈的檢查（主人 2026-12-07 定案，HANDOFF T-013：封存改成指向 git 紀錄、差異說明檔瘦身）
// 原本寫在 tests/replay.test.cjs 的斷言原樣搬過來，只改兩件事：
//   1. 舊基準、新基準、舊成品、新成品、函式效果基準：chain.json 寫 {名稱, commit, 路徑, sha256} 的，用 tests/helpers/archive-git.cjs 從 git 取出（先驗 SHA-256）；
//      寫字串的（replay.json、fn-effects.json、差異檔）照舊讀倉庫裡的檔。
//   2. 差異檔瘦身（tools/archive-slim.cjs）後沒有逐步雜湊清單：原本「差異檔的逐步清單＝基準的逐步清單」改成
//      「基準自己的總雜湊＝sha256(逐步雜湊接起來)」＋「差異檔的總雜湊＝基準的總雜湊」＋「從兩份基準算出哪些步驟不同，必須和差異檔列的步驟完全一致」。
// 分兩層（主人 2026-12-07）：每個 PR 跑 structure()（整條鏈的結構，不用 git）＋最新一段的 segment()／fnSegment()；
// 每週排程（tests/archive-chain-full.cjs）跑每一段，加上「瘦身檔＝從完整版推出來的」「每個 commit 都是 origin/main 的祖先」。
// 2026-12-07（主人定案，雨聲與天氣 PR）：每個 PR 另外檢查「引用的每個 commit 都是目前測試版本（HEAD）的祖先」（headAncestry），
// 所以一個 PR 可以引用本 PR 較早的 commit（差異完整版）；main 只准一般 merge，合併後一定在 main 裡，每週排程照舊確認。
'use strict';
const assert=require('node:assert');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const AG=require('./archive-git.cjs');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const rdRepo=p=>JSON.parse(fs.readFileSync(path.join(AG.DIR,p),'utf8'));

// 整條鏈的結構：不用 git，每個 PR 都跑
function structure(ch){
 const chain=ch.紀錄;
 assert.ok(chain.length>=1);
 AG.index(ch); // 同一個名稱不能有兩種紀錄
 for(const [i,c] of chain.entries()){
  for(const k of AG.REF_KEYS.concat(AG.FULL_KEYS)){const v=c[k];if(v===undefined)continue;
   if(typeof v==='string'){assert.ok(['replay.json','fn-effects.json'].includes(v),`第 ${i+1} 段「${k}」只能是現在用的 replay.json／fn-effects.json，舊檔要寫成 git 紀錄`);continue}
   assert.ok(AG.isRef(v)&&/^[0-9a-f]{40}$/.test(v.commit)&&/^[0-9a-f]{64}$/.test(v.sha256)&&v.路徑&&v.名稱,`第 ${i+1} 段「${k}」的紀錄格式不對`)}
  assert.ok(AG.isRef(c.差異完整版),`第 ${i+1} 段沒有「差異完整版」（瘦身檔要指回 git 完整版）`);
  if(c.函式效果差異)assert.ok(AG.isRef(c.函式效果差異完整版),`第 ${i+1} 段沒有「函式效果差異完整版」`);
 }
 for(const n of ch.每個PR要用的封存檔||[])assert.ok(AG.index(ch)[n],'每個PR要用的封存檔 '+n+' 不在 chain.json');
 // 段與段接得上：前一段的新基準就是這一段的舊基準
 chain.forEach((c,i)=>{if(i)assert.ok(same(chain[i-1].新基準,c.舊基準),`第 ${i} 段的新基準和第 ${i+1} 段的舊基準不同（接不上）`)});
 // 子種子那一段（沒辦法逐步列出差異）前面一定要緊接著「事件編號換成代號」那一段，而且那一段的新基準就是子種子那一段的舊基準（對照組）
 chain.forEach((c,i)=>{if((c.種類||'drop')==='seed'){const p=chain[i-1];assert.ok(p&&p.種類==='ev-id'&&same(p.新基準,c.舊基準),'子種子那一段前面沒有接對照組的證明')}});
 // combat-rule 只適用 v0.76.0：全部只能有一段，綁定版本，以後不能沿用
 const cr=chain.filter(c=>c.種類==='combat-rule');assert.ok(cr.length<=1,'combat-rule 只能用一次（v0.76.0）');
 for(const c of cr){const d=rdRepo(c.差異);assert.equal(c.適用版本,'v0.76.0');assert.equal(d.適用版本,'v0.76.0');assert.equal(d.新版本,'v0.76.0');assert.equal(d.舊版本,'v0.75.11')}
 // window301 只適用 v0.78.0：全部只能有一段，綁定版本，以後不能沿用
 const RU=chain.filter(c=>c.種類==='rain-until');assert.ok(RU.length<=1,'rain-until 只能用一次（v0.82.1）');
 for(const c of RU){const d=rdRepo(c.差異);assert.equal(c.適用版本,'v0.82.1');assert.equal(d.適用版本,'v0.82.1');assert.equal(d.新版本,'v0.82.1');assert.equal(d.舊版本,'v0.82.0');assert.equal(d.延長分鐘,RAIN_EXT)}
 const w3=chain.filter(c=>c.種類==='window301');assert.ok(w3.length<=1,'window301 只能用一次（v0.78.0）');
 for(const c of w3){const d=rdRepo(c.差異);assert.equal(c.適用版本,'v0.78.0');assert.equal(d.適用版本,'v0.78.0');assert.equal(d.新版本,'v0.78.1');assert.equal(d.舊版本,'v0.77.0')}
 // fight-reading 只適用 v0.87.5（開戰前先按「繼續」，主人 2026-12-11 定案）：全部只能有一段，綁定版本與舊成品的 SHA-256，以後不能沿用
 const fr=chain.filter(c=>c.種類==='fight-reading');assert.ok(fr.length<=1,'fight-reading 只能用一次（v0.87.5）');
 for(const c of fr){const d=rdRepo(c.差異);const FR=require('../../tools/fight-reading-diff.cjs');assert.equal(c.適用版本,'v'+FR.FR_NEW);assert.equal(d.適用版本,'v'+FR.FR_NEW);assert.equal(d.新版本,'v'+FR.FR_NEW);assert.equal(d.舊版本,'v'+FR.FR_OLD);
  assert.equal(d.舊成品SHA256,FR.FR_OLD_SHA,'fight-reading 舊的一邊不是 v'+FR.FR_OLD+' 的成品');assert.equal(c.舊成品.sha256,FR.FR_OLD_SHA,'fight-reading 舊成品的紀錄不是 v'+FR.FR_OLD+' 的成品');assert.notEqual(d.新成品SHA256,d.舊成品SHA256)}
 // hotel-risk 只適用 v0.87.9（T-019 牌庫零風險選項加代價，主人 2026-12-11 定案並收緊）：全部只能有一段，綁定版本與舊成品的 SHA-256，以後不能沿用
 const hr=chain.filter(c=>c.種類==='hotel-risk');assert.ok(hr.length<=1,'hotel-risk 只能用一次（v0.87.9）');
 for(const c of hr){const d=rdRepo(c.差異);const HR=require('../../tools/hotel-risk-diff.cjs');assert.equal(c.適用版本,'v'+HR.HR_NEW);assert.equal(d.適用版本,'v'+HR.HR_NEW);assert.equal(d.新版本,'v'+HR.HR_NEW);assert.equal(d.舊版本,'v'+HR.HR_OLD);
  assert.equal(d.舊成品SHA256,HR.HR_OLD_SHA,'hotel-risk 舊的一邊不是 v'+HR.HR_OLD+' 的成品');assert.equal(c.舊成品.sha256,HR.HR_OLD_SHA,'hotel-risk 舊成品的紀錄不是 v'+HR.HR_OLD+' 的成品');assert.notEqual(d.新成品SHA256,d.舊成品SHA256)}
 // hospital-1f 只適用 v0.88.0（醫院 PR 1 急診改成情境探索，主人 2026-12-15 核准）：全部只能有一段，綁定版本與舊成品的 SHA-256，以後不能沿用
 const h1=chain.filter(c=>c.種類==='hospital-1f');assert.ok(h1.length<=1,'hospital-1f 只能用一次（v0.88.0）');
 for(const c of h1){const d=rdRepo(c.差異);const H1=require('../../tools/hospital-1f-diff.cjs');assert.equal(c.適用版本,'v'+H1.H1_NEW);assert.equal(d.適用版本,'v'+H1.H1_NEW);assert.equal(d.新版本,'v'+H1.H1_NEW);assert.equal(d.舊版本,'v'+H1.H1_OLD);
  assert.equal(d.舊成品SHA256,H1.H1_OLD_SHA,'hospital-1f 舊的一邊不是 v'+H1.H1_OLD+' 的成品');assert.equal(c.舊成品.sha256,H1.H1_OLD_SHA,'hospital-1f 舊成品的紀錄不是 v'+H1.H1_OLD+' 的成品');assert.notEqual(d.新成品SHA256,d.舊成品SHA256)}
 // hospital-2f 只適用 v0.89.0（醫院 PR 2 二樓，主人 2026-12-15 核准）：全部只能有一段，綁定版本與舊成品的 SHA-256，以後不能沿用
 const h2=chain.filter(c=>c.種類==='hospital-2f');assert.ok(h2.length<=1,'hospital-2f 只能用一次（v0.89.0）');
 for(const c of h2){const d=rdRepo(c.差異);const H2=require('../../tools/hospital-2f-diff.cjs');assert.equal(c.適用版本,'v'+H2.H2_NEW);assert.equal(d.適用版本,'v'+H2.H2_NEW);assert.equal(d.新版本,'v'+H2.H2_NEW);assert.equal(d.舊版本,'v'+H2.H2_OLD);
  assert.equal(d.舊成品SHA256,H2.H2_OLD_SHA,'hospital-2f 舊的一邊不是 v'+H2.H2_OLD+' 的成品');assert.equal(c.舊成品.sha256,H2.H2_OLD_SHA,'hospital-2f 舊成品的紀錄不是 v'+H2.H2_OLD+' 的成品');assert.notEqual(d.新成品SHA256,d.舊成品SHA256)}
 // hospital-3f 只適用 v0.90.0（醫院 PR 3 三樓，主人 2026-12-17 核准）：全部只能有一段，綁定版本與舊成品的 SHA-256，以後不能沿用
 const h3=chain.filter(c=>c.種類==='hospital-3f');assert.ok(h3.length<=1,'hospital-3f 只能用一次（v0.90.0）');
 for(const c of h3){const d=rdRepo(c.差異);const H3=require('../../tools/hospital-3f-diff.cjs');assert.equal(c.適用版本,'v'+H3.H3_NEW);assert.equal(d.適用版本,'v'+H3.H3_NEW);assert.equal(d.新版本,'v'+H3.H3_NEW);assert.equal(d.舊版本,'v'+H3.H3_OLD);
  assert.equal(d.舊成品SHA256,H3.H3_OLD_SHA,'hospital-3f 舊的一邊不是 v'+H3.H3_OLD+' 的成品');assert.equal(c.舊成品.sha256,H3.H3_OLD_SHA,'hospital-3f 舊成品的紀錄不是 v'+H3.H3_OLD+' 的成品');assert.notEqual(d.新成品SHA256,d.舊成品SHA256)}
 // hospital-4f 只適用 v0.91.0（醫院 PR 4 四樓，主人 2026-12-25 核准）：全部只能有一段，綁定版本與舊成品的 SHA-256，以後不能沿用
 const h4=chain.filter(c=>c.種類==='hospital-4f');assert.ok(h4.length<=1,'hospital-4f 只能用一次（v0.91.0）');
 for(const c of h4){const d=rdRepo(c.差異);const H4=require('../../tools/hospital-4f-diff.cjs');assert.equal(c.適用版本,'v'+H4.H4_NEW);assert.equal(d.適用版本,'v'+H4.H4_NEW);assert.equal(d.新版本,'v'+H4.H4_NEW);assert.equal(d.舊版本,'v'+H4.H4_OLD);
  assert.equal(d.舊成品SHA256,H4.H4_OLD_SHA,'hospital-4f 舊的一邊不是 v'+H4.H4_OLD+' 的成品');assert.equal(c.舊成品.sha256,H4.H4_OLD_SHA,'hospital-4f 舊成品的紀錄不是 v'+H4.H4_OLD+' 的成品');assert.notEqual(d.新成品SHA256,d.舊成品SHA256)}
 // hospital-b1 只適用 v0.92.0（醫院 PR 5 地下室，主人 2026-12-25 核准）：全部只能有一段，綁定版本與舊成品的 SHA-256，以後不能沿用
 const hb=chain.filter(c=>c.種類==='hospital-b1');assert.ok(hb.length<=1,'hospital-b1 只能用一次（v0.92.0）');
 for(const c of hb){const d=rdRepo(c.差異);const B1=require('../../tools/hospital-b1-diff.cjs');assert.equal(c.適用版本,'v'+B1.B1_NEW);assert.equal(d.適用版本,'v'+B1.B1_NEW);assert.equal(d.新版本,'v'+B1.B1_NEW);assert.equal(d.舊版本,'v'+B1.B1_OLD);
  assert.equal(d.舊成品SHA256,B1.B1_OLD_SHA,'hospital-b1 舊的一邊不是 v'+B1.B1_OLD+' 的成品');assert.equal(c.舊成品.sha256,B1.B1_OLD_SHA,'hospital-b1 舊成品的紀錄不是 v'+B1.B1_OLD+' 的成品');assert.notEqual(d.新成品SHA256,d.舊成品SHA256)}
 // street-jv 只適用 v0.93.0（街區 PR 1 前街＋十字路口，主人 2026-12-25 核准）：全部只能有一段，綁定版本與舊成品的 SHA-256，以後不能沿用
 const jv=chain.filter(c=>c.種類==='street-jv');assert.ok(jv.length<=1,'street-jv 只能用一次（v0.93.0）');
 for(const c of jv){const d=rdRepo(c.差異);const JV=require('../../tools/street-jv-diff.cjs');assert.equal(c.適用版本,'v'+JV.JV_NEW);assert.equal(d.適用版本,'v'+JV.JV_NEW);assert.equal(d.新版本,'v'+JV.JV_NEW);assert.equal(d.舊版本,'v'+JV.JV_OLD);
  assert.equal(d.舊成品SHA256,JV.JV_OLD_SHA,'street-jv 舊的一邊不是 v'+JV.JV_OLD+' 的成品');assert.equal(c.舊成品.sha256,JV.JV_OLD_SHA,'street-jv 舊成品的紀錄不是 v'+JV.JV_OLD+' 的成品');assert.notEqual(d.新成品SHA256,d.舊成品SHA256)}
 // street-km 只適用 v0.94.0（街區 PR 2 後巷＋便利商店，主人 2026-12-25 核准）：全部只能有一段，綁定版本與舊成品的 SHA-256，以後不能沿用
 const km=chain.filter(c=>c.種類==='street-km');assert.ok(km.length<=1,'street-km 只能用一次（v0.94.0）');
 for(const c of km){const d=rdRepo(c.差異);const KM=require('../../tools/street-km-diff.cjs');assert.equal(c.適用版本,'v'+KM.KM_NEW);assert.equal(d.適用版本,'v'+KM.KM_NEW);assert.equal(d.新版本,'v'+KM.KM_NEW);assert.equal(d.舊版本,'v'+KM.KM_OLD);
  assert.equal(d.舊成品SHA256,KM.KM_OLD_SHA,'street-km 舊的一邊不是 v'+KM.KM_OLD+' 的成品');assert.equal(c.舊成品.sha256,KM.KM_OLD_SHA,'street-km 舊成品的紀錄不是 v'+KM.KM_OLD+' 的成品');assert.notEqual(d.新成品SHA256,d.舊成品SHA256)}
 // street-qu 只適用 v0.95.0（街區 PR 3 封鎖線＋地鐵站，主人 2026-12-25 核准）：全部只能有一段，綁定版本與舊成品的 SHA-256，以後不能沿用
 const qu=chain.filter(c=>c.種類==='street-qu');assert.ok(qu.length<=1,'street-qu 只能用一次（v0.95.0）');
 for(const c of qu){const d=rdRepo(c.差異);const QU=require('../../tools/street-qu-diff.cjs');assert.equal(c.適用版本,'v'+QU.QU_NEW);assert.equal(d.適用版本,'v'+QU.QU_NEW);assert.equal(d.新版本,'v'+QU.QU_NEW);assert.equal(d.舊版本,'v'+QU.QU_OLD);
  assert.equal(d.舊成品SHA256,QU.QU_OLD_SHA,'street-qu 舊的一邊不是 v'+QU.QU_OLD+' 的成品');assert.equal(c.舊成品.sha256,QU.QU_OLD_SHA,'street-qu 舊成品的紀錄不是 v'+QU.QU_OLD+' 的成品');assert.notEqual(d.新成品SHA256,d.舊成品SHA256)}
 // hotelcost 只適用 v0.84.0（旅館每個選擇都有代價，主人 2026-12-09 定案 D6 選 A）：全部只能有一段，綁定版本，以後不能沿用
 const hc=chain.filter(c=>c.種類==='hotelcost');assert.ok(hc.length<=1,'hotelcost 只能用一次（v0.84.0）');
 for(const c of hc){const d=rdRepo(c.差異);assert.equal(c.適用版本,'v0.84.0');assert.equal(d.適用版本,'v0.84.0');assert.equal(d.新版本,'v0.84.0');assert.equal(d.舊版本,'v0.83.0')}
 // hotelchoice 只適用 v0.86.0（旅館文字改寫 PR 2 加選項，主人 2026-12-10 選 A）：全部只能有一段，綁定版本與舊成品的 SHA-256，以後不能沿用
 // v0.87.1（主人 2026-12-11）：PR 3 比照再用一次，改成查 tools/replay-diff.cjs 的 HCH_PAIRS：每一組版本只能有一段，各自綁定版本與舊成品的 SHA-256；v0.86.0 那一組的數值與檢查不變
 const hch=chain.filter(c=>c.種類==='hotelchoice');const hchSeen=new Set();
 for(const c of hch){const d=rdRepo(c.差異);const RD=require('../../tools/replay-diff.cjs');const p=RD.HCH_PAIRS.find(x=>'v'+x.新===c.適用版本);
  assert.ok(p,'hotelchoice 的適用版本 '+c.適用版本+' 不在 HCH_PAIRS（'+RD.HCH_PAIRS.map(x=>'v'+x.新).join('、')+'）');
  assert.ok(!hchSeen.has(c.適用版本),'hotelchoice 只能用一次（同一組版本 '+c.適用版本+'）');hchSeen.add(c.適用版本);
  if(c.適用版本==='v0.86.0'){assert.equal(p.舊成品SHA256,RD.HCH_OLD_SHA);assert.equal(p.舊,'0.86.0')}
  assert.equal(d.適用版本,c.適用版本);assert.equal(d.新版本,'v'+p.新);assert.equal(d.舊版本,'v'+p.舊);assert.equal(d.舊成品SHA256,p.舊成品SHA256,'hotelchoice 舊的一邊不是 v'+p.舊+' 只改文字的那一份');assert.equal(c.舊成品.sha256,p.舊成品SHA256,'hotelchoice 舊成品的紀錄不是 v'+p.舊+' 只改文字的那一份');assert.notEqual(d.新成品SHA256,d.舊成品SHA256)}
 // hoteltext（旅館文字改寫 T-021 三個 PR 共用，主人 2026-12-10 選 A）：每一段都要綁 tools/replay-diff.cjs HT_PAIRS 列的一組版本、範圍一致，同一組版本只能用一次
 const HTP=HT_PAIRS(),htSeen=new Set();
 for(const c of chain.filter(c=>c.種類==='hoteltext')){const d=rdRepo(c.差異);const p=HTP.find(x=>'v'+x.新===c.適用版本);
  assert.ok(p,'hoteltext 的適用版本 '+c.適用版本+' 不在 HT_PAIRS');assert.ok(!htSeen.has(c.適用版本),'hoteltext 同一組版本只能用一次（'+c.適用版本+'）');htSeen.add(c.適用版本);
  assert.equal(d.適用版本,c.適用版本);assert.equal(d.新版本,'v'+p.新);assert.equal(d.舊版本,'v'+p.舊);assert.deepEqual(d.範圍,{層:p.層,結局:p.結局,探索:p.探索});
  // v0.87.3（T-024 第二段，主人 2026-12-11 核准）：有「動作欄」規則的那一組，舊成品的紀錄必須就是規則綁的那一份；沒有規則的組，差異檔不准帶動作欄白名單
  if(p.動作欄){assert.equal(c.舊成品.sha256,p.動作欄.舊成品SHA256,'hoteltext '+c.適用版本+' 舊成品的紀錄不是「動作欄」規則綁的那一份');assert.equal(d.舊成品SHA256,p.動作欄.舊成品SHA256);assert.deepEqual(d.動作欄白名單,{路徑:p.動作欄.路徑,舊:p.動作欄.舊,新:p.動作欄.新},'hoteltext '+c.適用版本+' 的動作欄白名單和 HT_PAIRS 不一致')}
  else assert.ok(!('動作欄白名單' in d),'hoteltext '+c.適用版本+' 沒有「動作欄」規則，差異檔不能帶動作欄白名單')}
 // codex-ch 只適用 v0.87.2（T-024 第一段，主人 2026-12-11 定案：圖鑑只記選項代號）：全部只能有一段，綁定版本與舊成品的 SHA-256，以後不能沿用
 const cxc=chain.filter(c=>c.種類==='codex-ch');assert.ok(cxc.length<=1,'codex-ch 只能用一次（v0.87.2）');
 for(const c of cxc){const d=rdRepo(c.差異);const RD=require('../../tools/replay-diff.cjs');
  assert.equal(c.適用版本,'v'+RD.CXC_NEW);assert.equal(c.適用版本,'v0.87.2');assert.equal(d.適用版本,'v0.87.2');assert.equal(d.新版本,'v0.87.2');assert.equal(d.舊版本,'v0.87.1');
  assert.equal(d.舊成品SHA256,RD.CXC_OLD_SHA,'codex-ch 舊的一邊不是 v0.87.1 的成品');assert.equal(c.舊成品.sha256,RD.CXC_OLD_SHA,'codex-ch 舊成品的紀錄不是 v0.87.1 的成品');assert.notEqual(d.新成品SHA256,d.舊成品SHA256)}
 // 最後一段的新基準就是現在用的 replay.json
 assert.equal(chain.at(-1).新基準,'replay.json');
 // drop-field 那一段：差異說明允許拿掉的欄位就是 chain.json 列的
 for(const c of chain.filter(c=>c.種類==='drop-field')){const d=rdRepo(c.差異);assert.ok(Array.isArray(c.拿掉的欄位)&&c.拿掉的欄位.length);assert.deepEqual(d.允許拿掉的欄位,c.拿掉的欄位)}
 const fc=chain.filter(c=>c.函式效果差異);
 if(fc.length)assert.equal(fc.at(-1).函式效果新基準,'fn-effects.json','最後一次重記的函式效果新基準就是現在用的 fn-effects.json');
 fc.forEach((c,i)=>{if(i)assert.ok(same(fc[i-1].函式效果新基準,c.函式效果舊基準),'函式效果基準的前後兩段接不上')});
}

// 載入器：J(值) → 解析後的 JSON；H(紀錄) → 內容的 SHA-256（從 git 取出並驗過）
const J0=x=>AG.isRef(x)?AG.json(x):rdRepo(x);
const H0=x=>sha(AG.buf(x));

// rain-until（只適用 v0.82.1，主人 2026-12-07 定案）：事件雨從 90 分鐘改成 360 分鐘，存檔裡 G.weatherOverride.until 晚 270 分鐘
const RAIN_EXT=270;
// hoteltext 的版本表：tools/replay-diff.cjs 的 HT_PAIRS（一個 PR 一組，主人核准過的範圍）
const HT_PAIRS=()=>require('../../tools/replay-diff.cjs').HT_PAIRS;
// hotelcost 的白名單：tests/baselines/content/removals/hotel-cost.json 改寫的選項＋tests/baselines/retired-ids.json v0.84.0 刪掉的選項
const HC_IDS=()=>{const root=path.join(__dirname,'../..');const ids=new Set();
 const j=JSON.parse(fs.readFileSync(path.join(root,'tests/baselines/content/removals/hotel-cost.json'),'utf8'));for(const v of Object.values(j.改寫的選項))for(const x of v)ids.add(x);
 const g=JSON.parse(fs.readFileSync(path.join(root,'tests/baselines/retired-ids.json'),'utf8')).清單.find(g=>g.版本==='v0.84.0');for(const x of g.選項)ids.add(x);
 return ids};
// 引用的每個 commit 都是目前測試版本（HEAD）的祖先：回傳不是的清單；淺層 clone 判斷不了就丟錯（呼叫端：本機寫未測試、CI 失敗）
function headAncestry(ch,root){const AR=require('../../tools/archive-ref.cjs');
 const commits=[...new Set(Object.values(AG.index(ch)).map(r=>r.commit))];
 return commits.filter(c=>!AR.isHeadAncestor(c,root))}

// hotel-risk（只適用 v0.87.9，主人 2026-12-11 定案並收緊）：只有第 21 組不同；每個不同的步驟照規則重新核對（欄位固定、不准多放行欄位）。
// alarm 新＝舊或舊＋1；zal 只准 v 差 1、w3 舊 0 新 1（而且只在新版提早預告到舊版出現預告之間）；警戒行剛好多 1；新增行只准「警戒 1／10」；
// 預告只准提早、一對一；亂數狀態只在預告數量變動的那一步不同、剛好差一次抽取、下一步恢復相同。
function hotelRiskGroup(c,d,r,o,n,H){
 const HR=require('../../tools/hotel-risk-diff.cjs'),w=`${c.差異} 第 ${r.id} 組`;
 assert.equal(c.適用版本,'v'+HR.HR_NEW);assert.equal(d.適用版本,'v'+HR.HR_NEW);assert.equal(d.舊版本,'v'+HR.HR_OLD);assert.equal(d.新版本,'v'+HR.HR_NEW);
 for(const [p,hash] of [[c.舊成品,d.舊成品SHA256],[c.新成品,d.新成品SHA256]])assert.equal(H(p),hash);
 assert.equal(d.舊成品SHA256,HR.HR_OLD_SHA);
 assert.deepEqual([d.選項,d.舊字,d.新字,d.准許新增的行,d.預告句,d.一次抽取,d.不同的組],[HR.HR_ID,HR.HR_OLD_TEXT,HR.HR_NEW_TEXT,HR.HR_ADD.map(l=>l[0]),HR.HR_WARNS,HR.HR_DRAW,[HR.HR_CASE]],c.差異+' 的規則參數和工具不一致');
 assert.equal(n.steps.length,o.steps.length,w+' 步數不同');
 const ds=diffSteps(o.steps,n.steps);assert.deepEqual(r.差異步驟.map(s=>s.步),ds,w+' 列的步驟和兩份基準實際不同的步驟不一致');
 if(r.id!==HR.HR_CASE){assert.equal(ds.length,0,w+' 不該有差異（只有第 '+HR.HR_CASE+' 組可以不同）');assert.equal(r.刪除前總雜湊,r.刪除後總雜湊);assert.ok(!('第一個差異步驟' in r));return}
 assert.ok(ds.length>0,w+' 應該有差異');assert.equal(r.第一個差異步驟,ds[0]);
 const KEYS=['步','alarm','zal','換字','警戒行','新增行','預告提早','舊版後來的預告','其餘狀態雜湊','選項雜湊','亂數狀態'].sort();
 let pe=0,pl=0,prev=null;
 for(const s of r.差異步驟){const at=`${w}第 ${s.步} 步`;
  assert.deepEqual(Object.keys(s).sort(),KEYS,at+' 的欄位不對（不准多放行欄位）');
  const [oa,na]=s.alarm;assert.ok(s.alarm.length===2&&(na===oa||na===oa+1),at+'：alarm 只准「新＝舊」或「新＝舊＋1」');
  let w3=0;for(const [z,v] of Object.entries(s.zal)){assert.ok(Object.keys(v).length&&Object.keys(v).every(k=>k==='v'||k==='w3'),at+`：zal.${z} 只准 v、w3 不同`);
   if(v.v)assert.ok(v.v.length===2&&v.v[1]===v.v[0]+1,at+`：zal.${z}.v 只准剛好多 1`);
   if(v.w3){assert.deepEqual(v.w3,[0,1],at+`：zal.${z}.w3 只准舊 0 新 1`);w3++}}
  assert.ok(s.換字===0||s.換字===1,at+'：換字只准一次');
  for(const p of s.警戒行)assert.ok(Array.isArray(p)&&p.length===2&&p[1]===p[0]+1,at+'：警戒行的數字只准剛好多 1');
  for(const l of s.新增行)assert.ok(HR.HR_ADD.some(a=>a[0]===l),at+'：新版多出來的行只准「'+HR.HR_ADD.map(a=>a[0]).join('」「')+'」');
  for(const l of s.預告提早.concat(s.舊版後來的預告))assert.ok(HR.HR_WARNS.includes(l),at+'：不是警戒到 3 的預告句');
  const e=s.預告提早.length,l=s.舊版後來的預告.length;assert.ok(e-l===0||e-l===1,at+'：預告只准提早、一對一');assert.ok(e>=pe&&l>=pl&&e-pe+l-pl<=1,at+'：一步裡預告數量最多變動一句');
  assert.equal(w3,e-l,at+'：w3 只准在新版提早預告到舊版出現預告之間是舊 0 新 1');
  if(Array.isArray(s.亂數狀態)){const [x,y]=s.亂數狀態;assert.ok(e-pe+l-pl===1,at+'：亂數狀態只准在只有一邊出現預告的那一步不同');
   if(e>pe)assert.equal(y>>>0,(x+HR.HR_DRAW)>>>0,at+'：亂數狀態只准差一次抽取，新版（出現預告的那一邊）多抽一次');
   else assert.equal(x>>>0,(y+HR.HR_DRAW)>>>0,at+'：亂數狀態只准差一次抽取，舊版（出現預告的那一邊）多抽一次');
   assert.ok(!(prev&&prev.步===s.步-1&&Array.isArray(prev.亂數狀態)),at+'：亂數狀態不同之後，下一步必須恢復相同')}
  else{assert.equal(typeof s.亂數狀態,'number');assert.ok(e-pe+l-pl===0,at+'：只有一邊出現預告的那一步，亂數狀態應該差一次抽取')}
  for(const k of ['其餘狀態雜湊','選項雜湊'])assert.match(s[k],/^[a-f0-9]{64}$/);
  assert.ok(na!==oa||Object.keys(s.zal).length||s.換字||s.警戒行.length||s.新增行.length||e,at+'：列為不同卻沒有規則內的差異');
  pe=e;pl=l;prev=s}
 const f=r.差異步驟[0];assert.equal(f.換字,1,w+'：第一個不同的步驟必須是換成新結果文字的那一步');assert.equal(f.alarm[1],f.alarm[0]+1,w+'：第一個不同的步驟警戒必須剛好多 1');
}
// hospital-1f（只適用 v0.88.0，主人 2026-12-15 核准）：第一個不同的步驟之前逐步相同；那一步做完兩邊都停在急診入口 O0，
// 只差 G.xp（新版是急診的、只走過 O0），動作、階段、亂數、畫面選項、敘事紀錄相同（瘦身後只存一個值）；之後內容改了不再逐步比。沒走進急診入口的組逐步相同。
function hospital1fGroup(c,d,r,o,n,H){
 const H1=require('../../tools/hospital-1f-diff.cjs'),w=`${c.差異} 第 ${r.id} 組`;
 assert.equal(c.適用版本,'v'+H1.H1_NEW);assert.equal(d.適用版本,'v'+H1.H1_NEW);assert.equal(d.舊版本,'v'+H1.H1_OLD);assert.equal(d.新版本,'v'+H1.H1_NEW);
 for(const [p,hash] of [[c.舊成品,d.舊成品SHA256],[c.新成品,d.新成品SHA256]])assert.equal(H(p),hash);
 assert.equal(d.舊成品SHA256,H1.H1_OLD_SHA);
 assert.deepEqual([d.節點,d.欄位,d.地點],[H1.H1_NODE,H1.H1_FIELD,H1.H1_L],c.差異+' 的規則參數和工具不一致');
 const ds=diffSteps(o.steps,n.steps);
 if(!ds.length){assert.equal(r.刪除前總雜湊,r.刪除後總雜湊);assert.ok(!('第一個差異步驟' in r)&&!('第一步' in r),w+' 沒有差異卻列了第一個差異步驟');assert.ok(d.相同的組.includes(r.id)&&!d.不同的組.includes(r.id),w+' 應該列在相同的組');return}
 assert.ok(d.不同的組.includes(r.id)&&!d.相同的組.includes(r.id),w+' 應該列在不同的組');
 const k=r.第一個差異步驟;assert.equal(k,ds[0],w+' 列的第一個差異步驟和兩份基準實際第一個不同的步驟不一致');
 assert.deepEqual(o.steps.slice(0,k),n.steps.slice(0,k),w+' 在走進急診入口之前就不同');
 const f=r.第一步;assert.deepEqual(Object.keys(f).sort(),['節點','動作的地點','動作','拿掉xp後狀態雜湊','選項雜湊','敘事雜湊','亂數狀態','新版xp'].sort(),w+' 第一步的欄位不對（不准多放行欄位）');
 assert.equal(f.節點,H1.H1_NODE,w+'：第一個不同的步驟必須停在急診入口');
 for(const x of ['拿掉xp後狀態雜湊','選項雜湊','敘事雜湊'])assert.ok(typeof f[x]==='string'&&/^[a-f0-9]{64}$/.test(f[x]),w+' 第一步 '+x+' 兩邊不同或格式不對');
 assert.ok(typeof f.亂數狀態==='number',w+' 第一步亂數狀態兩邊不同');
 assert.deepEqual(f.新版xp,{L:H1.H1_L,seen:[H1.H1_NODE]},w+'：新版的 xp 必須是急診的、只走過 '+H1.H1_NODE);
}
// hospital-2f（只適用 v0.89.0，主人 2026-12-15 核准，比 hospital-1f 嚴）：第一個不同的步驟之前逐步相同；從那一步起到往上走之前，舊紀錄只照白名單換字（工具裡逐步證明換完雜湊相同），
// 這裡從兩份基準核對：不同的步驟都落在「第一個差異步驟」到「往上的步驟」之間，數量等於換字步數；沒有往上走的組步數相同、不同的步驟全部是換字步。
function hospital2fGroup(c,d,r,o,n,H){
 const H2=require('../../tools/hospital-2f-diff.cjs'),w=`${c.差異} 第 ${r.id} 組`;
 assert.equal(c.適用版本,'v'+H2.H2_NEW);assert.equal(d.適用版本,'v'+H2.H2_NEW);assert.equal(d.舊版本,'v'+H2.H2_OLD);assert.equal(d.新版本,'v'+H2.H2_NEW);
 for(const [p,hash] of [[c.舊成品,d.舊成品SHA256],[c.新成品,d.新成品SHA256]])assert.equal(H(p),hash);
 assert.equal(d.舊成品SHA256,H2.H2_OLD_SHA);
 assert.equal(d.樓梯間,H2.H2_STAIR);assert.deepEqual(d.換字,{本文:H2.H2_TEXT,選項:H2.H2_LABELS,地圖:[H2.H2_OLD_UP,H2.H2_NEW_UP],隱藏選項:H2.H2_HIDDEN},c.差異+' 的換字白名單和工具不一致');
 const ds=diffSteps(o.steps,n.steps);
 if(!ds.length){assert.equal(r.刪除前總雜湊,r.刪除後總雜湊);assert.deepEqual(Object.keys(r).sort(),['id','刪除前總雜湊','刪除後總雜湊'].sort(),w+' 沒有差異卻列了別的欄位');assert.ok(d.相同的組.includes(r.id)&&!d.不同的組.includes(r.id)&&!d.往上的組.includes(r.id),w+' 應該列在相同的組');return}
 assert.ok(d.不同的組.includes(r.id)&&!d.相同的組.includes(r.id),w+' 應該列在不同的組');
 assert.deepEqual(Object.keys(r).sort(),['id','刪除前總雜湊','刪除後總雜湊','第一個差異步驟','換字步數','用到的換字','往上的步驟'].sort(),w+' 的欄位不對（不准多放行欄位）');
 const k=r.第一個差異步驟;assert.equal(k,ds[0],w+' 列的第一個差異步驟和兩份基準實際第一個不同的步驟不一致');
 assert.deepEqual(Object.keys(r.用到的換字).sort(),['本文','選項','地圖','隱藏選項'].sort());assert.ok(r.用到的換字.本文>0,w+'：沒有用到樓梯間本文的換字');
 const u=r.往上的步驟;
 if(u===null){assert.equal(o.steps.length,n.steps.length,w+'：沒有往上走，步數必須相同');assert.equal(ds.length,r.換字步數,w+'：沒有往上走，不同的步驟必須全部是換字步');assert.ok(!d.往上的組.includes(r.id));return}
 assert.ok(d.往上的組.includes(r.id),w+' 應該列在往上的組');
 assert.deepEqual(Object.keys(u).sort(),['步','地點','動作','舊去處','新去處','開打'].sort(),w+' 往上的步驟欄位不對');
 assert.ok(Number.isInteger(u.步)&&u.步>=k&&u.步<Math.min(o.steps.length,n.steps.length),w+' 往上的步驟超出範圍');
 assert.ok(H2.H2_FROM.includes(u.地點),w+'：往上的步驟不在一樓樓梯間或逃生梯');
 assert.notEqual(o.steps[u.步],n.steps[u.步],w+'：往上的那一步兩邊應該不同');
 assert.equal(ds.filter(i=>i<u.步).length,r.換字步數,w+'：往上之前不同的步驟數和換字步數不一致');
 assert.ok((u.舊去處===H2.H2_OLD_UP&&u.新去處===H2.H2_NEW_UP)||(u.舊去處===u.地點&&u.新去處===u.地點)||u.開打,w+'：往上的去處不對');
}
// hospital-3f（只適用 v0.90.0，主人 2026-12-17 核准，比照 hospital-2f）：第一個不同的步驟之前逐步相同；從那一步起到從二樓往上走之前，舊紀錄只照白名單換字（工具裡逐步證明換完雜湊相同），
// 這裡從兩份基準核對：不同的步驟都落在「第一個差異步驟」到「往上的步驟」之間，數量等於換字步數；沒有往上走的組步數相同、不同的步驟全部是換字步。
function hospital3fGroup(c,d,r,o,n,H){
 const H3=require('../../tools/hospital-3f-diff.cjs'),w=`${c.差異} 第 ${r.id} 組`;
 assert.equal(c.適用版本,'v'+H3.H3_NEW);assert.equal(d.適用版本,'v'+H3.H3_NEW);assert.equal(d.舊版本,'v'+H3.H3_OLD);assert.equal(d.新版本,'v'+H3.H3_NEW);
 for(const [p,hash] of [[c.舊成品,d.舊成品SHA256],[c.新成品,d.新成品SHA256]])assert.equal(H(p),hash);
 assert.equal(d.舊成品SHA256,H3.H3_OLD_SHA);
 assert.deepEqual(d.換字的地點,H3.H3_AT);assert.deepEqual(d.換字,{選項:H3.H3_LABELS,地圖:[H3.H3_OLD_UP,H3.H3_NEW_UP],隱藏選項:H3.H3_HIDDEN},c.差異+' 的換字白名單和工具不一致');
 const ds=diffSteps(o.steps,n.steps);
 if(!ds.length){assert.equal(r.刪除前總雜湊,r.刪除後總雜湊);assert.deepEqual(Object.keys(r).sort(),['id','刪除前總雜湊','刪除後總雜湊'].sort(),w+' 沒有差異卻列了別的欄位');assert.ok(d.相同的組.includes(r.id)&&!d.不同的組.includes(r.id)&&!d.往上的組.includes(r.id),w+' 應該列在相同的組');return}
 assert.ok(d.不同的組.includes(r.id)&&!d.相同的組.includes(r.id),w+' 應該列在不同的組');
 assert.deepEqual(Object.keys(r).sort(),['id','刪除前總雜湊','刪除後總雜湊','第一個差異步驟','換字步數','用到的換字','往上的步驟'].sort(),w+' 的欄位不對（不准多放行欄位）');
 const k=r.第一個差異步驟;assert.equal(k,ds[0],w+' 列的第一個差異步驟和兩份基準實際第一個不同的步驟不一致');
 assert.deepEqual(Object.keys(r.用到的換字).sort(),['選項','地圖','隱藏選項'].sort());assert.ok(r.換字步數>0,w+'：沒有任何一步是靠換字對上的');
 assert.ok(r.用到的換字.選項+r.用到的換字.地圖+r.用到的換字.隱藏選項>0,w+'：一種換字都沒用到');
 const u=r.往上的步驟;
 if(u===null){assert.equal(o.steps.length,n.steps.length,w+'：沒有往上走，步數必須相同');assert.equal(ds.length,r.換字步數,w+'：沒有往上走，不同的步驟必須全部是換字步');assert.ok(!d.往上的組.includes(r.id));return}
 assert.ok(d.往上的組.includes(r.id),w+' 應該列在往上的組');
 assert.deepEqual(Object.keys(u).sort(),['步','地點','動作','舊去處','新去處','開打'].sort(),w+' 往上的步驟欄位不對');
 assert.ok(Number.isInteger(u.步)&&u.步>=k&&u.步<Math.min(o.steps.length,n.steps.length),w+' 往上的步驟超出範圍');
 assert.ok(H3.H3_FROM.includes(u.地點),w+'：往上的步驟不在二樓的主樓梯間或 C 梯');
 assert.notEqual(o.steps[u.步],n.steps[u.步],w+'：往上的那一步兩邊應該不同');
 assert.equal(ds.filter(i=>i<u.步).length,r.換字步數,w+'：往上之前不同的步驟數和換字步數不一致');
 assert.ok((u.舊去處===H3.H3_OLD_UP&&u.新去處===H3.H3_NEW_UP)||(u.舊去處===u.地點&&u.新去處===u.地點)||u.開打,w+'：往上的去處不對');
}
// hospital-4f（只適用 v0.91.0，主人 2026-12-25 核准，最嚴）：30 組一步都不准不同，新舊基準的每一組紀錄（步數、結局、錯誤、雜湊）完全相同，差異檔不准帶任何換字或放行欄位
function hospital4fGroup(c,d,r,o,n,H){
 const H4=require('../../tools/hospital-4f-diff.cjs'),w=`${c.差異} 第 ${r.id} 組`;
 assert.equal(c.適用版本,'v'+H4.H4_NEW);assert.equal(d.適用版本,'v'+H4.H4_NEW);assert.equal(d.舊版本,'v'+H4.H4_OLD);assert.equal(d.新版本,'v'+H4.H4_NEW);
 for(const [p,hash] of [[c.舊成品,d.舊成品SHA256],[c.新成品,d.新成品SHA256]])assert.equal(H(p),hash);
 assert.equal(d.舊成品SHA256,H4.H4_OLD_SHA);
 assert.deepEqual(Object.keys(d).sort(),['說明','種類','適用版本','舊版本','新版本','舊成品SHA256','新成品SHA256','改的樓層','不同的組','相同的組','走進四樓的組','組','沒有解釋的差異'].sort(),c.差異+' 的欄位不對（不准多放行欄位）');
 assert.equal(d.改的樓層,H4.H4_L);assert.deepEqual([d.不同的組,d.走進四樓的組],[[],[]],c.差異+' 不准有不同的組、走進四樓的組');assert.deepEqual(d.相同的組,d.組.map(g=>g.id),c.差異+' 相同的組要列滿');
 assert.deepEqual(Object.keys(r).sort(),['id','刪除前總雜湊','刪除後總雜湊'].sort(),w+' 列了別的欄位');
 assert.equal(r.刪除前總雜湊,r.刪除後總雜湊,w+' 總雜湊不同');assert.deepEqual(n,o,w+' 新舊基準的紀錄不同');
}
// hospital-b1（只適用 v0.92.0，主人 2026-12-25 核准，比照 hospital-3f）：第一個不同的步驟之前逐步相同；從那一步起到走進地下室之前，舊紀錄只換地圖那一格（工具裡逐步證明換完雜湊相同），
// 這裡從兩份基準核對：不同的步驟都落在「第一個差異步驟」到「走進去的步驟」之間，數量等於換字步數；沒有走進地下室的組步數相同、不同的步驟全部是換字步。
function hospitalB1Group(c,d,r,o,n,H){
 const B1=require('../../tools/hospital-b1-diff.cjs'),w=`${c.差異} 第 ${r.id} 組`;
 assert.equal(c.適用版本,'v'+B1.B1_NEW);assert.equal(d.適用版本,'v'+B1.B1_NEW);assert.equal(d.舊版本,'v'+B1.B1_OLD);assert.equal(d.新版本,'v'+B1.B1_NEW);
 for(const [p,hash] of [[c.舊成品,d.舊成品SHA256],[c.新成品,d.新成品SHA256]])assert.equal(H(p),hash);
 assert.equal(d.舊成品SHA256,B1.B1_OLD_SHA);
 assert.deepEqual(Object.keys(d).sort(),['說明','種類','適用版本','舊版本','新版本','舊成品SHA256','新成品SHA256','換字','新旗標','不同的組','相同的組','走進去的組','組','沒有解釋的差異'].sort(),c.差異+' 的欄位不對（不准多放行欄位）');
 assert.deepEqual(d.換字,{地圖:[B1.B1_OLD_BACK,B1.B1_NEW_BACK],看到的地點:B1.B1_FROM,結果文字:B1.B1_BACK_TX,拿掉的舊旗標:B1.B1_OLD_FLAG},c.差異+' 的換字白名單和工具不一致');assert.deepEqual(d.新旗標,B1.B1_FLAGS);
 const ds=diffSteps(o.steps,n.steps);
 if(!ds.length){assert.equal(r.刪除前總雜湊,r.刪除後總雜湊);assert.deepEqual(Object.keys(r).sort(),['id','刪除前總雜湊','刪除後總雜湊'].sort(),w+' 沒有差異卻列了別的欄位');assert.ok(d.相同的組.includes(r.id)&&!d.不同的組.includes(r.id)&&!d.走進去的組.includes(r.id),w+' 應該列在相同的組');return}
 assert.ok(d.不同的組.includes(r.id)&&!d.相同的組.includes(r.id),w+' 應該列在不同的組');
 assert.deepEqual(Object.keys(r).sort(),['id','刪除前總雜湊','刪除後總雜湊','第一個差異步驟','換字步數','走進去的步驟'].sort(),w+' 的欄位不對（不准多放行欄位）');
 const k=r.第一個差異步驟;assert.equal(k,ds[0],w+' 列的第一個差異步驟和兩份基準實際第一個不同的步驟不一致');
 const u=r.走進去的步驟;
 if(u===null){assert.equal(o.steps.length,n.steps.length,w+'：沒有走進地下室，步數必須相同');assert.ok(r.換字步數>0);assert.equal(ds.length,r.換字步數,w+'：沒有走進地下室，不同的步驟必須全部是換字步');assert.deepEqual([n.status,n.result,n.errors],[o.status,o.result,o.errors],w+' 結局或錯誤改變');assert.ok(!d.走進去的組.includes(r.id));return}
 assert.ok(d.走進去的組.includes(r.id),w+' 應該列在走進去的組');
 assert.deepEqual(Object.keys(u).sort(),['步','走法','做之前','動作','舊去處','新去處'].sort(),w+' 走進去的步驟欄位不對');
 assert.ok(Number.isInteger(u.步)&&u.步>=k&&u.步<Math.min(o.steps.length,n.steps.length),w+' 走進去的步驟超出範圍');
 assert.notEqual(o.steps[u.步],n.steps[u.步],w+'：走進去的那一步兩邊應該不同');
 assert.equal(ds.filter(i=>i<u.步).length,r.換字步數,w+'：走進去之前不同的步驟數和換字步數不一致');assert.equal(u.步-k,r.換字步數,w+'：第一個差異步驟到走進去之間必須每一步都是換字步');
 assert.ok((u.走法==='樓梯口'&&u.舊去處===B1.B1_IN&&u.新去處===B1.B1_IN)||(u.走法==='救護車後門'&&u.做之前==='Orv'&&u.舊去處==='Orv'&&u.新去處==='Orv'&&u.動作.endsWith(B1.B1_BACK_LABEL)),w+'：走進去的走法不對');
}
// street-jv（只適用 v0.93.0，主人 2026-12-25 核准）：走進前街 J1、十字路口 V1 之前逐步相同，沒有換字；走進去的那一步由工具逐項證明只差 xp 與 J1 的兩處選項，
// 這裡從兩份基準核對：第一個不同的步驟＝走進去的那一步；起點就在裡面的組只准第 3、8、23、28 組、第 0 步；沒有走進去的組整組相同。
function streetJvGroup(c,d,r,o,n,H){
 const JV=require('../../tools/street-jv-diff.cjs'),w=`${c.差異} 第 ${r.id} 組`;
 assert.equal(c.適用版本,'v'+JV.JV_NEW);assert.equal(d.適用版本,'v'+JV.JV_NEW);assert.equal(d.舊版本,'v'+JV.JV_OLD);assert.equal(d.新版本,'v'+JV.JV_NEW);
 for(const [p,hash] of [[c.舊成品,d.舊成品SHA256],[c.新成品,d.新成品SHA256]])assert.equal(H(p),hash);
 assert.equal(d.舊成品SHA256,JV.JV_OLD_SHA);
 assert.deepEqual(Object.keys(d).sort(),['說明','種類','適用版本','舊版本','新版本','舊成品SHA256','新成品SHA256','不同的組','相同的組','起點就在裡面的組','組','沒有解釋的差異'].sort(),c.差異+' 的欄位不對（不准多放行欄位）');
 assert.deepEqual(d.起點就在裡面的組,JV.JV_START,c.差異+' 起點就在裡面的組和工具不一致');
 const ds=diffSteps(o.steps,n.steps);
 if(!ds.length){assert.equal(r.刪除前總雜湊,r.刪除後總雜湊);assert.deepEqual(Object.keys(r).sort(),['id','刪除前總雜湊','刪除後總雜湊','走進去的步驟'].sort(),w+' 沒有差異卻列了別的欄位');assert.equal(r.走進去的步驟,null,w+' 沒有差異卻標走進去');assert.deepEqual(n,o,w+' 新舊基準的紀錄不同');assert.ok(d.相同的組.includes(r.id)&&!d.不同的組.includes(r.id),w+' 應該列在相同的組');return}
 assert.ok(d.不同的組.includes(r.id)&&!d.相同的組.includes(r.id),w+' 應該列在不同的組');
 assert.deepEqual(Object.keys(r).sort(),['id','刪除前總雜湊','刪除後總雜湊','第一個差異步驟','走進去的步驟'].sort(),w+' 的欄位不對（不准多放行欄位）');
 assert.equal(r.第一個差異步驟,ds[0],w+' 列的第一個差異步驟和兩份基準實際第一個不同的步驟不一致');
 const u=r.走進去的步驟;assert.ok(u,w+' 有差異卻沒有列走進去的步驟');assert.equal(u.步,ds[0],w+'：走進去的步驟必須就是第一個不同的步驟');
 if(JV.JV_START.includes(r.id)){assert.deepEqual(Object.keys(u).sort(),['步','走法','做之前','動作'].sort(),w+' 走進去的步驟欄位不對');assert.ok(u.走法==='起點'&&u.步===0&&JV.JV_IN.includes(u.做之前),w+'：起點就在裡面的組不對');return}
 assert.deepEqual(Object.keys(u).sort(),['步','走法','做之前','動作','去處'].sort(),w+' 走進去的步驟欄位不對');
 assert.ok(u.走法==='走進去'&&u.步>0&&JV.JV_IN.includes(u.去處)&&!/^[JV]/.test(u.做之前),w+'：走進去的走法不對');
}
// street-km（只適用 v0.94.0，主人 2026-12-25 核准）：走進後巷 K1、便利商店 M1 之前，只准差在 KM_TEXT 換掉的句子、岔路 J5 多的一段線索、地圖上十字路口多登記的三個方向（由工具換回去之後逐步比對）；
// 走進去的那一步由工具逐項證明只差 xp、本文與一個看不到的停電選項。這裡從兩份基準核對：列的步驟、放行項目和實際不同的步驟一致；起點就在裡面的組只准第 4、5、24、25 組、第 0 步；沒有走進去的組步數、結局、錯誤相同，沒有用到放行的整組相同。
function streetKmGroup(c,d,r,o,n,H){
 const KM=require('../../tools/street-km-diff.cjs'),w=`${c.差異} 第 ${r.id} 組`;
 assert.equal(c.適用版本,'v'+KM.KM_NEW);assert.equal(d.適用版本,'v'+KM.KM_NEW);assert.equal(d.舊版本,'v'+KM.KM_OLD);assert.equal(d.新版本,'v'+KM.KM_NEW);
 for(const [p,hash] of [[c.舊成品,d.舊成品SHA256],[c.新成品,d.新成品SHA256]])assert.equal(H(p),hash);
 assert.equal(d.舊成品SHA256,KM.KM_OLD_SHA);
 assert.deepEqual(Object.keys(d).sort(),['說明','種類','適用版本','舊版本','新版本','舊成品SHA256','新成品SHA256','不同的組','相同的組','起點就在裡面的組','換掉的句子','岔路多的線索','地圖多的方向','組','沒有解釋的差異'].sort(),c.差異+' 的欄位不對（不准多放行欄位）');
 assert.deepEqual([d.起點就在裡面的組,d.換掉的句子,d.岔路多的線索,d.地圖多的方向],[KM.KM_START,KM.KM_TEXT,KM.KM_J5,KM.KM_PLACES],c.差異+' 放行的內容和工具不一致');
 const ds=diffSteps(o.steps,n.steps),u=r.走進去的步驟,OK=[...KM.KM_TEXT.map(x=>x[1]),'J5.tx','V3 地圖'];
 assert.ok(Array.isArray(r.放行)&&new Set(r.放行).size===r.放行.length&&r.放行.every(x=>OK.includes(x)),w+' 列了不准的放行');
 const keys=['id','刪除前總雜湊','刪除後總雜湊','走進去的步驟','放行'];
 if(!ds.length){assert.equal(r.刪除前總雜湊,r.刪除後總雜湊);assert.deepEqual(Object.keys(r).sort(),keys.sort(),w+' 沒有差異卻列了別的欄位');assert.equal(u,null,w+' 沒有差異卻標走進去');assert.deepEqual(r.放行,[],w+' 沒有差異卻列放行');assert.deepEqual(n,o,w+' 新舊基準的紀錄不同');assert.ok(d.相同的組.includes(r.id)&&!d.不同的組.includes(r.id),w+' 應該列在相同的組');return}
 assert.ok(d.不同的組.includes(r.id)&&!d.相同的組.includes(r.id),w+' 應該列在不同的組');
 if('比較糟' in r){keys.push('比較糟');assert.ok(r.比較糟===1&&u&&u.走法==='走進去',w+' 的比較糟標錯')}
 assert.deepEqual(Object.keys(r).sort(),[...keys,'第一個差異步驟'].sort(),w+' 的欄位不對（不准多放行欄位）');
 assert.equal(r.第一個差異步驟,ds[0],w+' 列的第一個差異步驟和兩份基準實際第一個不同的步驟不一致');
 if(!u){assert.ok(r.放行.length&&!r.放行.includes('J5.tx'),w+'：沒有走進去卻不同，一定要列出用到哪些放行（岔路的線索不會單獨出現）');assert.ok(!KM.KM_START.includes(r.id));
  assert.equal(n.steps.length,o.steps.length,w+'：沒有走進去，步數卻不同');assert.deepEqual([n.status,n.result,n.actions,n.errors],[o.status,o.result,o.actions,o.errors],w+'：沒有走進去，結局卻不同');return}
 assert.ok(ds.includes(u.步),w+'：走進去的那一步兩邊應該不同');
 if(KM.KM_START.includes(r.id)){assert.deepEqual(Object.keys(u).sort(),['步','走法','做之前','動作'].sort(),w+' 走進去的步驟欄位不對');assert.ok(u.走法==='起點'&&u.步===0&&KM.KM_IN.includes(u.做之前)&&!r.放行.length,w+'：起點就在裡面的組不對');return}
 assert.deepEqual(Object.keys(u).sort(),['步','走法','做之前','動作','去處'].sort(),w+' 走進去的步驟欄位不對');
 assert.ok(u.走法==='走進去'&&u.步>0&&KM.KM_IN.includes(u.去處)&&!/^[KM]/.test(u.做之前),w+'：走進去的走法不對');
 assert.equal(u.步>ds[0],r.放行.length>0,w+'：走進去之前就不同，和有沒有用到放行對不上');
}
// street-qu（只適用 v0.95.0，主人 2026-12-25 核准）：走進封鎖線 Q1、地鐵站 U1 之前，只准差在 QU_TEXT 換掉的句子、出口 K5、M5 多的一段線索（由工具換回去之後逐步比對）；
// 走進去的那一步由工具逐項證明只差 xp、本文、Q1 多一個選項、U1 的站務亭改成搜一次就搜完。這裡從兩份基準核對：列的步驟、放行項目和實際不同的步驟一致；起點就在裡面的組只准第 6、7、26、27 組、第 0 步；沒有走進去的組步數、結局、錯誤相同，沒有用到放行的整組相同。
function streetQuGroup(c,d,r,o,n,H){
 const QU=require('../../tools/street-qu-diff.cjs'),w=`${c.差異} 第 ${r.id} 組`;
 assert.equal(c.適用版本,'v'+QU.QU_NEW);assert.equal(d.適用版本,'v'+QU.QU_NEW);assert.equal(d.舊版本,'v'+QU.QU_OLD);assert.equal(d.新版本,'v'+QU.QU_NEW);
 for(const [p,hash] of [[c.舊成品,d.舊成品SHA256],[c.新成品,d.新成品SHA256]])assert.equal(H(p),hash);
 assert.equal(d.舊成品SHA256,QU.QU_OLD_SHA);
 assert.deepEqual(Object.keys(d).sort(),['說明','種類','適用版本','舊版本','新版本','舊成品SHA256','新成品SHA256','不同的組','相同的組','起點就在裡面的組','換掉的句子','出口多的線索','門口多的線索','組','沒有解釋的差異'].sort(),c.差異+' 的欄位不對（不准多放行欄位）');
 assert.deepEqual([d.起點就在裡面的組,d.換掉的句子,d.出口多的線索,d.門口多的線索],[QU.QU_START,QU.QU_TEXT,QU.QU_EXIT,QU.QU_DOOR],c.差異+' 放行的內容和工具不一致');
 const ds=diffSteps(o.steps,n.steps),u=r.走進去的步驟,OK=[...QU.QU_TEXT.map(x=>x[1]),'K5、M5.tx'];
 assert.ok(Array.isArray(r.放行)&&new Set(r.放行).size===r.放行.length&&r.放行.every(x=>OK.includes(x)),w+' 列了不准的放行');
 const keys=['id','刪除前總雜湊','刪除後總雜湊','走進去的步驟','放行'];
 if(!ds.length){assert.equal(r.刪除前總雜湊,r.刪除後總雜湊);assert.deepEqual(Object.keys(r).sort(),keys.sort(),w+' 沒有差異卻列了別的欄位');assert.equal(u,null,w+' 沒有差異卻標走進去');assert.deepEqual(r.放行,[],w+' 沒有差異卻列放行');assert.deepEqual(n,o,w+' 新舊基準的紀錄不同');assert.ok(d.相同的組.includes(r.id)&&!d.不同的組.includes(r.id),w+' 應該列在相同的組');return}
 assert.ok(d.不同的組.includes(r.id)&&!d.相同的組.includes(r.id),w+' 應該列在不同的組');
 if('比較糟' in r){keys.push('比較糟');assert.ok(r.比較糟===1&&u&&u.走法==='走進去',w+' 的比較糟標錯')}
 const u1=!!u&&u.走法==='走進去'&&u.去處==='U1';assert.equal('站務亭' in r,u1,w+' 的站務亭標錯');if(u1){keys.push('站務亭');assert.equal(r.站務亭,1)}
 assert.deepEqual(Object.keys(r).sort(),[...keys,'第一個差異步驟'].sort(),w+' 的欄位不對（不准多放行欄位）');
 assert.equal(r.第一個差異步驟,ds[0],w+' 列的第一個差異步驟和兩份基準實際第一個不同的步驟不一致');
 if(!u){assert.ok(r.放行.length,w+'：沒有走進去卻不同，一定要列出用到哪些放行');assert.ok(!QU.QU_START.includes(r.id));
  assert.equal(n.steps.length,o.steps.length,w+'：沒有走進去，步數卻不同');assert.deepEqual([n.status,n.result,n.actions,n.errors],[o.status,o.result,o.actions,o.errors],w+'：沒有走進去，結局卻不同');return}
 assert.ok(ds.includes(u.步),w+'：走進去的那一步兩邊應該不同');
 if(QU.QU_START.includes(r.id)){assert.deepEqual(Object.keys(u).sort(),['步','走法','做之前','動作'].sort(),w+' 走進去的步驟欄位不對');assert.ok(u.走法==='起點'&&u.步===0&&QU.QU_IN.includes(u.做之前)&&!r.放行.length,w+'：起點就在裡面的組不對');return}
 assert.deepEqual(Object.keys(u).sort(),['步','走法','做之前','動作','去處'].sort(),w+' 走進去的步驟欄位不對');
 assert.ok(u.走法==='走進去'&&u.步>0&&QU.QU_IN.includes(u.去處)&&['K5','M5'].includes(u.做之前)&&r.放行.includes('K5、M5.tx'),w+'：走進去的走法不對（只能從出口 K5、M5 走進去，一定看得到多的那段線索）');
 assert.ok(u.步>ds[0],w+'：走到出口就先多一段線索，走進去之前一定已經不同');
}
// 從兩份逐步雜湊算出哪些步驟不同（位置對齊；長度不同時多出來的也算）
const diffSteps=(a,b)=>{const out=[];for(let i=0;i<Math.max(a.length,b.length);i++)if(a[i]!==b[i])out.push(i);return out};

// 重播鏈的一段
function segment(c,J=J0,H=H0){
 const old=J(c.舊基準).紀錄,nu=J(c.新基準).紀錄,d=J(c.差異);
 assert.deepEqual(d.沒有解釋的差異,[],c.差異+' 有沒有解釋的差異');
 assert.equal(d.組.length,30);assert.equal(old.length,30);assert.equal(nu.length,30);
 // 基準本身：總雜湊＝逐步雜湊接起來的 SHA-256（差異檔不再存逐步清單，靠這一條把總雜湊和每一步綁在一起）
 for(const [w,b] of [['舊基準',old],['新基準',nu]])for(const x of b)assert.equal(x.all,sha(x.steps.join('')),`${w}第 ${x.id} 組的總雜湊和逐步雜湊對不上`);
 const kind=c.種類||'drop';assert.equal(d.種類||'drop',kind,c.差異+' 的種類和 chain.json 不同');
 for(const r of d.組){const o=old.find(x=>x.id===r.id),n=nu.find(x=>x.id===r.id);
  assert.ok(o&&n,c.差異+' 第 '+r.id+' 組在基準裡找不到');
  assert.equal(r.刪除前總雜湊,o.all,c.差異+' 第 '+r.id+' 組接不上舊基準');assert.equal(r.刪除後總雜湊,n.all,c.差異+' 第 '+r.id+' 組接不上新基準');
  assert.ok(!('刪除前逐步雜湊' in r)&&!('刪除後逐步雜湊' in r),c.差異+' 沒有瘦身（tools/archive-slim.cjs）');
  if(kind==='hotel-risk'){hotelRiskGroup(c,d,r,o,n,H);continue}
  if(kind==='hospital-1f'){hospital1fGroup(c,d,r,o,n,H);continue}
  if(kind==='hospital-2f'){hospital2fGroup(c,d,r,o,n,H);continue}
  if(kind==='hospital-3f'){hospital3fGroup(c,d,r,o,n,H);continue}
  if(kind==='hospital-4f'){hospital4fGroup(c,d,r,o,n,H);continue}
  if(kind==='hospital-b1'){hospitalB1Group(c,d,r,o,n,H);continue}
  if(kind==='street-jv'){streetJvGroup(c,d,r,o,n,H);continue}
  if(kind==='street-km'){streetKmGroup(c,d,r,o,n,H);continue}
  if(kind==='street-qu'){streetQuGroup(c,d,r,o,n,H);continue}
  if(kind==='fight-reading'){
   // v0.87.5（主人 2026-12-11）：新版只在舊版直接開戰的那一步後面多一個按「繼續」的步驟；每個舊步對到新的一步或兩步，狀態、選項、敘述、亂數兩邊相同（瘦身後只存一個值）。沒有文字放行，所以不准有提示數、標題數這類欄位。
   const FR=require('../../tools/fight-reading-diff.cjs');
   assert.equal(c.適用版本,'v'+FR.FR_NEW);assert.equal(d.適用版本,'v'+FR.FR_NEW);assert.equal(d.舊版本,'v'+FR.FR_OLD);assert.equal(d.新版本,'v'+FR.FR_NEW);
   assert.equal(r.逐步證明.length,o.steps.length);let cursor=0,added=0;
   for(const [i,s] of r.逐步證明.entries()){
    assert.deepEqual(Object.keys(s).sort(),['亂數狀態','敘述雜湊','新步','狀態雜湊','舊步','選項雜湊','開戰確認'].sort(),`第 ${r.id} 組第 ${i} 步的欄位不對（不准多放行欄位）`);
    assert.equal(s.舊步,i);assert.equal(s.新步[0],cursor);assert.equal(typeof s.開戰確認,'boolean');
    assert.equal(s.新步[1]-s.新步[0],s.開戰確認?1:0);assert.ok(s.新步[1]<n.steps.length,`第 ${r.id} 組第 ${i} 步的新步超出新基準`);
    for(const k of ['狀態雜湊','選項雜湊','敘述雜湊']){assert.ok(!Array.isArray(s[k]),`第 ${r.id} 組第 ${i} 步 ${k} 不同`);assert.match(s[k],/^[a-f0-9]{64}$/)}
    assert.ok(!Array.isArray(s.亂數狀態)&&s.亂數狀態!==undefined,`第 ${r.id} 組第 ${i} 步 亂數狀態 不同`);
    // 沒有多一步的地方，新舊那一步的逐步雜湊要一模一樣（步數編號在雜湊裡，所以只有第一個「繼續」之前的步驟比得到）
    if(!added&&!s.開戰確認)assert.equal(n.steps[s.新步[0]],o.steps[i],`第 ${r.id} 組第 ${i} 步：還沒多出「繼續」之前，新舊逐步雜湊應該相同`);
    if(s.開戰確認)added++;cursor=s.新步[1]+1;
   }
   assert.equal(added,r.開戰確認數);assert.equal(cursor,n.steps.length);assert.equal(n.steps.length,o.steps.length+added);
   for(const [p,hash] of [[c.舊成品,d.舊成品SHA256],[c.新成品,d.新成品SHA256]])assert.equal(H(p),hash);
   assert.equal(d.舊成品SHA256,FR.FR_OLD_SHA);
   continue;
  }
  if(kind==='reading-pace'){
   assert.equal(c.適用版本,'v0.76.2');assert.equal(d.適用版本,'v0.76.2');assert.equal(d.舊版本,'v0.76.1');assert.equal(d.新版本,'v0.76.2');
   assert.equal(r.逐步證明.length,o.steps.length);let cursor=0,added=0;
   for(const [i,s] of r.逐步證明.entries()){
    assert.equal(s.舊步,i);assert.equal(s.新步[0],cursor);
    assert.equal(s.新步[1]-s.新步[0],s.閱讀確認?1:0);assert.ok(s.新步[1]<n.steps.length,`第 ${r.id} 組第 ${i} 步的新步超出新基準`);
    // 瘦身：兩邊相同只存一個值；存成兩個就是不同（原本的「[0] 等於 [1]」）
    for(const k of ['狀態雜湊','選項雜湊','敘述雜湊']){assert.ok(!Array.isArray(s[k]),`第 ${r.id} 組第 ${i} 步 ${k} 不同`);assert.match(s[k],/^[a-f0-9]{64}$/)}
    assert.ok(!Array.isArray(s.亂數狀態)&&s.亂數狀態!==undefined,`第 ${r.id} 組第 ${i} 步 亂數狀態 不同`);
    assert.equal(s.閱讀提示數,s.閱讀確認?1:0);assert.ok(Number.isInteger(s.標題數)&&s.標題數>=0);
    if(s.閱讀確認)added++;cursor=s.新步[1]+1;
   }
   assert.equal(added,r.閱讀確認數);assert.equal(cursor,n.steps.length);assert.equal(n.steps.length,o.steps.length+added);
   for(const [p,hash] of [[c.舊成品,d.舊成品SHA256],[c.新成品,d.新成品SHA256]])assert.equal(H(p),hash);
   assert.equal(d.舊成品SHA256,'e95df50d9364ca89f5a8acdf4adc731c173b5639fd835c110c3dfc31223b4716');
   continue;
  }
  if(kind==='seed'){
   // 事件子種子改用代號（技術債第 4 步刪除 PR（二））：同一份遊戲，對照組對正式版。第一個不同的步驟之前逐步相同，那一步一定是在事件裡做選擇
   if(r.刪除前總雜湊===r.刪除後總雜湊){assert.equal(r.子種子,null);assert.equal(r.相同步數,o.steps.length);continue}
   assert.ok(r.子種子&&r.子種子.在事件裡做選擇,'第 '+r.id+' 組第一個不同的步驟不是在事件裡做選擇');
   const k=r.子種子.第一個不同的步驟;assert.equal(r.相同步數,k);
   assert.deepEqual(o.steps.slice(0,k),n.steps.slice(0,k),'第 '+r.id+' 組在第一次在事件裡做選擇之前就不同');assert.notEqual(o.steps[k],n.steps[k]);
   continue}
  if(kind==='rain-until'&&r.id===d.組[0].id){
   assert.equal(c.適用版本,'v0.82.1');assert.equal(d.適用版本,'v0.82.1');assert.equal(d.舊版本,'v0.82.0');assert.equal(d.新版本,'v0.82.1');assert.equal(d.延長分鐘,RAIN_EXT);
   for(const [p,hash] of [[c.舊成品,d.舊成品SHA256],[c.新成品,d.新成品SHA256]])assert.equal(H(p),hash)}
  if(kind==='window301'){
   // v0.78.0 301 窗戶捷徑（主人 2026-12-06 選 A）：舊 v0.77.0、新 v0.78.1，綁定兩份成品的 SHA-256。
   const W_CH=['A1w.2','A1w.3','A6.3','A6.4','$win','$win2'],W_TX=['N.A1.c[0].ok.t','N.A1w.t','N.A1m.c[1].ok.t','N.A1d.c[0].ok.t'],W_FLAG=['sawfireescape 新增','rd_rwin 0→1'];
   assert.equal(c.適用版本,'v0.78.0');assert.equal(d.適用版本,'v0.78.0');assert.equal(d.舊版本,'v0.77.0');assert.equal(d.新版本,'v0.78.1');
   assert.deepEqual(d.允許新增的旗標,['sawfireescape']);assert.deepEqual(d.允許改成固定值的旗標,{rd_rwin:1});assert.deepEqual(d.允許的選項代號,W_CH);assert.deepEqual(d.文字白名單,W_TX);
   for(const [p,hash] of [[c.舊成品,d.舊成品SHA256],[c.新成品,d.新成品SHA256]])assert.equal(H(p),hash);
   assert.equal(d.舊成品SHA256,'c7d80830ccc7f1c20d296f10e54d6cc7c22d067ff59c74bfa6cee067499f13c0');assert.equal(d.新成品SHA256,'99205857042ecb369a495c57e49cf2eb26be8342b054adafad9af3fd1ffd54d6');
   const k=r.分歧?r.分歧.步:o.steps.length;
   assert.equal(r.相同步數+r.白名單步驟.length,k,'第 '+r.id+' 組在第一個動作不同的步驟之前的步數對不上');
   for(let i=0;i<k;i++){const s=r.白名單步驟.find(x=>x.步===i);
    if(o.steps[i]===n.steps[i]){assert.equal(s,undefined);continue}
    assert.ok(s&&s.一致&&s.刪除前雜湊===o.steps[i]&&s.刪除後雜湊===n.steps[i],'第 '+r.id+' 組第 '+i+' 步不是只差在 v0.78.0 白名單');
    const u=s.套用;assert.ok(u.旗標.length||u.文字.length||u.規則提示||u.選項.length||u.窗戶選項的徵兆,'第 '+r.id+' 組第 '+i+' 步沒有套用任何白名單');
    assert.ok(u.旗標.every(x=>W_FLAG.includes(x))&&u.文字.every(x=>W_TX.includes(x))&&u.選項.every(x=>W_CH.includes(x)),'第 '+r.id+' 組第 '+i+' 步套用了白名單以外的項目');
    assert.deepEqual(Object.keys(u).filter(x=>!['旗標','文字','規則提示','選項','窗戶選項的徵兆'].includes(x)),[])}
   if(r.分歧){assert.ok(k>=1&&r.分歧.是窗戶選項&&W_CH.includes(r.分歧.代號)&&r.分歧.畫面在第幾步<k,'第 '+r.id+' 組第一個動作不同的步驟不是選了 v0.78.0 的窗戶選項');assert.notEqual(o.steps[k],n.steps[k])}
   else assert.equal(o.steps.length,n.steps.length);
   continue}
  if(kind==='hotelcost'){
   // v0.84.0 旅館每個選擇都有代價（主人 2026-12-09 定案 D6 選 A）：舊 v0.83.0、新 v0.84.0，綁定兩份成品的 SHA-256；
   // 白名單＝刪掉、改寫的選項代號（hotel-cost.json＋retired-ids 的 v0.84.0 那一組），差異檔列的必須和這兩份清單完全一致。
   assert.equal(c.適用版本,'v0.84.0');assert.equal(d.適用版本,'v0.84.0');assert.equal(d.舊版本,'v0.83.0');assert.equal(d.新版本,'v0.84.0');
   assert.deepEqual(d.允許的選項代號,[...HC_IDS()].sort(),'允許的選項代號和 hotel-cost.json／retired-ids 對不上');
   for(const [p,hash] of [[c.舊成品,d.舊成品SHA256],[c.新成品,d.新成品SHA256]])assert.equal(H(p),hash);
   const WL=new Set(d.允許的選項代號);
   const k=r.分歧?r.分歧.步:o.steps.length;
   assert.equal(r.相同步數+r.白名單步驟.length,k,'第 '+r.id+' 組在第一個動作不同的步驟之前的步數對不上');
   for(let i=0;i<k;i++){const s=r.白名單步驟.find(x=>x.步===i);
    if(o.steps[i]===n.steps[i]){assert.equal(s,undefined);continue}
    assert.ok(s&&s.一致&&s.刪除前雜湊===o.steps[i]&&s.刪除後雜湊===n.steps[i],'第 '+r.id+' 組第 '+i+' 步不是只差在畫面上出現改到的卡');
    assert.ok(s.套用.選項.length&&s.套用.選項.every(x=>WL.has(x)),'第 '+r.id+' 組第 '+i+' 步套用了白名單以外的選項');
    assert.deepEqual(Object.keys(s.套用).filter(x=>!['選項','徵兆'].includes(x)),[])}
   if(r.分歧){const q=r.分歧;assert.ok(k>=1&&q.解釋得了&&q.畫面有改到的卡&&q.畫面在第幾步<k,'第 '+r.id+' 組第一個動作不同的步驟不是在改到的卡上');
    const why=(q.新版是白名單&&WL.has(q.新版選項))||(q.舊版是白名單&&WL.has(q.舊版選項))||q.同一格不同選項===true||(q.上一次的選擇&&WL.has(q.上一次的選擇.選項)&&q.上一次的選擇.步<k);
    assert.ok(why,'第 '+r.id+' 組第 '+k+' 步分歧的理由不成立');assert.notEqual(o.steps[k],n.steps[k])}
   else assert.equal(o.steps.length,n.steps.length);
   continue}
  if(kind==='hotelchoice'){
   // v0.86.0 旅館文字改寫 PR 2 加選項（主人 2026-12-10 選 A）：兩邊都是 v0.86.0，舊的一邊綁「只改文字的那一份」的 SHA-256；
   // 白名單＝這次新增的 9 個選項代號（tools/replay-diff.cjs 的 HCH_IDS），差異檔列的必須完全一致。
   const RD=require('../../tools/replay-diff.cjs');
   const hp=RD.HCH_PAIRS.find(x=>'v'+x.新===c.適用版本);assert.ok(hp,'hotelchoice 的適用版本不在 HCH_PAIRS');
   assert.equal(d.適用版本,c.適用版本);assert.equal(d.舊版本,'v'+hp.舊);assert.equal(d.新版本,'v'+hp.新);
   if(c.適用版本==='v0.86.0')assert.deepEqual(hp.代號,RD.HCH_IDS);
   assert.deepEqual(d.允許的選項代號,hp.代號,'允許的選項代號和 HCH_IDS 對不上');
   for(const [p,hash] of [[c.舊成品,d.舊成品SHA256],[c.新成品,d.新成品SHA256]])assert.equal(H(p),hash);
   assert.equal(d.舊成品SHA256,hp.舊成品SHA256,'舊的一邊不是 v'+hp.舊+' 只改文字的那一份');
   const WL=new Set(d.允許的選項代號);
   const k=r.分歧?r.分歧.步:o.steps.length;
   assert.equal(r.相同步數+r.白名單步驟.length,k,'第 '+r.id+' 組在第一個動作不同的步驟之前的步數對不上');
   for(let i=0;i<k;i++){const s=r.白名單步驟.find(x=>x.步===i);
    if(o.steps[i]===n.steps[i]){assert.equal(s,undefined);continue}
    assert.ok(s&&s.一致&&s.刪除前雜湊===o.steps[i]&&s.刪除後雜湊===n.steps[i],'第 '+r.id+' 組第 '+i+' 步不是只差在畫面上多了新選項');
    assert.ok((s.套用.選項.length||s.套用.徵兆)&&s.套用.選項.every(x=>WL.has(x)),'第 '+r.id+' 組第 '+i+' 步套用了白名單以外的選項');
    assert.deepEqual(Object.keys(s.套用).filter(x=>!['選項','徵兆'].includes(x)),[])}
   if(r.分歧){const q=r.分歧;
    assert.ok(k>=1&&q.解釋得了&&q.畫面只差新增的選項&&q.畫面在第幾步<k&&Array.isArray(q.新增的選項)&&q.新增的選項.length&&q.新增的選項.every(x=>WL.has(x)),'第 '+r.id+' 組第一個動作不同的步驟不是在多了新選項的畫面上');
    assert.ok((q.新版是白名單&&WL.has(q.新版選項))||(q.新版選項&&q.舊版選項&&q.新版選項!==q.舊版選項),'第 '+r.id+' 組第 '+k+' 步分歧的理由不成立');assert.notEqual(o.steps[k],n.steps[k])}
   else assert.equal(o.steps.length,n.steps.length);
   continue}
  if(kind==='hoteltext'){
   // 旅館文字改寫（T-021，主人 2026-12-10 選 A）：步數相同、動作與狀態相同，不同的步驟只差在文字白名單（舊／新文字是兩份成品同一個旅館內容路徑上的字串）
   const p=HT_PAIRS().find(x=>'v'+x.新===c.適用版本);assert.ok(p,'hoteltext 的適用版本不在 HT_PAIRS');
   assert.equal(d.適用版本,c.適用版本);assert.equal(d.舊版本,'v'+p.舊);assert.equal(d.新版本,'v'+p.新);assert.deepEqual(d.範圍,{層:p.層,結局:p.結局,探索:p.探索});
   for(const [q,hash] of [[c.舊成品,d.舊成品SHA256],[c.新成品,d.新成品SHA256]])assert.equal(H(q),hash);
   const RD=require('../../tools/replay-diff.cjs');
   assert.ok(Array.isArray(d.文字白名單)&&d.文字白名單.length&&d.文字白名單.every(RD.htTextPath),'文字白名單有不是顯示文字的欄位');
   assert.ok(d.文字白名單.every(x=>/^N\./.test(x)||/^const\./.test(x)||p.結局.some(k=>x.startsWith('END.'+k+'.')||x==='END.'+k)||p.探索.some(k=>x.startsWith('XPL.'+k+'.'))),'文字白名單有範圍以外的路徑');
   const WL=new Set(d.文字白名單);
   assert.equal(o.steps.length,n.steps.length,'第 '+r.id+' 組步數不同（只改文字不會改變步數）');assert.deepEqual(r.步數,[o.steps.length,n.steps.length]);
   assert.equal(r.相同步數+r.差異步驟.length,o.steps.length,'第 '+r.id+' 組步數對不上');
   assert.deepEqual(r.差異步驟.map(s=>s.步),diffSteps(o.steps,n.steps),'第 '+r.id+' 組差異檔列的步驟和基準實際不同的步驟不一致');
   for(const s of r.差異步驟){
    assert.ok(s.一致&&s.刪除前雜湊===o.steps[s.步]&&s.刪除後雜湊===n.steps[s.步],'第 '+r.id+' 組第 '+s.步+' 步不是只差在旅館文字');
    const u=s.套用;const ua=u&&u.動作欄與選擇紀錄;
    assert.ok(u&&Array.isArray(u.文字)&&Array.isArray(u.選項文字)&&(u.文字.length||u.選項文字.length||ua!==undefined),'第 '+r.id+' 組第 '+s.步+' 步沒有套用任何白名單');
    // v0.87.3：只有 HT_PAIRS 那一組有「動作欄」規則時才准多這個欄位，而且只能是規則綁的那一條路徑
    if(ua!==undefined){assert.ok(p.動作欄,'第 '+r.id+' 組第 '+s.步+' 步套用了動作欄規則，但這一組版本沒有這條規則');assert.deepEqual(ua,[p.動作欄.路徑],'第 '+r.id+' 組第 '+s.步+' 步動作欄規則套用了白名單以外的文字')}
    assert.deepEqual(Object.keys(u).sort(),(ua!==undefined?['文字','選項文字','動作欄與選擇紀錄']:['文字','選項文字']).sort());
    assert.ok([...u.文字,...u.選項文字,...(ua||[])].every(x=>WL.has(x)),'第 '+r.id+' 組第 '+s.步+' 步套用了白名單以外的文字')}
   if(p.動作欄){assert.deepEqual(d.動作欄白名單,{路徑:p.動作欄.路徑,舊:p.動作欄.舊,新:p.動作欄.新},'動作欄白名單和 HT_PAIRS 不一致');assert.equal(d.舊成品SHA256,p.動作欄.舊成品SHA256,'舊的一邊不是「動作欄」規則綁的那一份成品');assert.ok(WL.has(p.動作欄.路徑),'動作欄白名單那一條不在文字白名單裡')}
   else assert.ok(!('動作欄白名單' in d),'這一組版本沒有「動作欄」規則');
   continue}
  if(kind==='codex-ch'){
   // v0.87.2 圖鑑只記選項代號（T-024 第一段，主人 2026-12-11 定案）：舊 v0.87.1（綁成品 SHA-256）、新 v0.87.2；只換表示法、沒有放行：
   // 步數相同；不同的步驟每一步都是「圖鑑版本 3→4、label 換成 ch 之後雜湊完全相同」（一致）；差異檔列的步驟＝兩份基準實際不同的步驟。
   const RD=require('../../tools/replay-diff.cjs');
   assert.equal(c.適用版本,'v0.87.2');assert.equal(d.適用版本,'v0.87.2');assert.equal(d.舊版本,'v0.87.1');assert.equal(d.新版本,'v0.87.2');assert.deepEqual(d.圖鑑版本,[3,4]);
   for(const [q,hash] of [[c.舊成品,d.舊成品SHA256],[c.新成品,d.新成品SHA256]])assert.equal(H(q),hash);
   assert.equal(d.舊成品SHA256,RD.CXC_OLD_SHA,'舊的一邊不是 v0.87.1 的成品');
   assert.equal(o.steps.length,n.steps.length,'第 '+r.id+' 組步數不同（只換表示法不會改變步數）');assert.deepEqual(r.步數,[o.steps.length,n.steps.length]);
   assert.equal(r.相同步數+r.差異步驟.length,o.steps.length,'第 '+r.id+' 組步數對不上');
   assert.deepEqual(r.差異步驟.map(s=>s.步),diffSteps(o.steps,n.steps),'第 '+r.id+' 組差異檔列的步驟和基準實際不同的步驟不一致');
   for(const s of r.差異步驟){assert.equal(s.一致,true,'第 '+r.id+' 組第 '+s.步+' 步換成代號後仍不同');
    assert.ok(Number.isInteger(s.換成代號)&&s.換成代號>=0,'第 '+r.id+' 組第 '+s.步+' 步「換成代號」不是條數');
    assert.deepEqual(Object.keys(s).sort(),['一致','換成代號','步'].sort(),'第 '+r.id+' 組第 '+s.步+' 步有別的欄位（codex-ch 沒有任何放行）')}
   // 有換過代號的組一定列得出換了哪些路線，每一條都是「路口→去向 代號「文字」」
   const any=r.差異步驟.some(s=>s.換成代號>0);assert.ok(Array.isArray(r.換過的路線)&&(r.換過的路線.length>0)===any,'第 '+r.id+' 組「換過的路線」和步驟對不上');
   assert.ok(r.換過的路線.every(x=>/^\S+→\S+ \S+「.+」/.test(x)),'第 '+r.id+' 組「換過的路線」格式不對');
   continue}
  if(kind==='combat-rule'){
   // v0.76.0 骰子與連擊規則：相同、只差負血量（換回 0 後等於舊的那一步），第一個實質差異的那一步新版實際觸發第 2、3、4 條
   const k=r.第一個規則差異?r.第一個規則差異.步:o.steps.length;
   assert.equal(r.相同步數+r.負血量步驟.length,k,'第 '+r.id+' 組在第一個實質差異之前的步數對不上');
   for(let i=0;i<k;i++)if(o.steps[i]!==n.steps[i]){const s=r.負血量步驟.find(x=>x.步===i);assert.ok(s&&s.一致&&s.換回0後雜湊===o.steps[i]&&s.負血量.length&&s.負血量.every(x=>x.血量<0),'第 '+r.id+' 組第 '+i+' 步不是只差負血量')}
   if(r.第一個規則差異){assert.ok(r.第一個規則差異.觸發.length&&r.第一個規則差異.觸發.every(e=>[2,3,4].includes(e.條)),'第 '+r.id+' 組第一個實質差異沒有實際觸發第 2、3、4 條');assert.notEqual(o.steps[k],n.steps[k])}
   else assert.equal(o.steps.length,n.steps.length);
   continue}
  assert.equal(r.相同步數+r.差異步驟.length,o.steps.length,'第 '+r.id+' 組步數對不上');
  // 瘦身後補上：差異檔列的步驟＝兩份基準實際不同的步驟，每一步的前後雜湊就是基準的那一步
  assert.deepEqual(r.差異步驟.map(s=>s.步),diffSteps(o.steps,n.steps),'第 '+r.id+' 組差異檔列的步驟和基準實際不同的步驟不一致');
  for(const s of r.差異步驟)assert.ok(s.刪除前雜湊===o.steps[s.步]&&s.刪除後雜湊===n.steps[s.步],'第 '+r.id+' 組第 '+s.步+' 步的雜湊和基準不同');
  for(const s of r.差異步驟){
   if(kind==='ev-id'){assert.ok(s.一致,'第 '+r.id+' 組第 '+s.步+' 步事件編號換成代號後仍不同');assert.ok(s.換成代號&&(s.換成代號.ev||s.換成代號.evSeen))}
   else if(kind==='rain-until'){assert.ok(s.一致,'第 '+r.id+' 組第 '+s.步+' 步事件雨結束時間調整後仍不同');
    assert.ok(Array.isArray(s.事件雨)&&s.事件雨.length&&s.事件雨.every(x=>x.種類==='rain'&&x.新-x.舊===RAIN_EXT),'第 '+r.id+' 組第 '+s.步+' 步不是只差事件雨晚 '+RAIN_EXT+' 分鐘結束')}
   else if(kind==='drop-field'){assert.ok(s.一致,'第 '+r.id+' 組第 '+s.步+' 步拿掉欄位後仍不同');assert.ok(s.拿掉的欄位&&Object.keys(s.拿掉的欄位).length&&Object.keys(s.拿掉的欄位).every(k=>c.拿掉的欄位.includes(k)),'第 '+r.id+' 組第 '+s.步+' 步拿掉的欄位不在 chain.json 列的範圍裡')}
   else{assert.ok(s.一致,'第 '+r.id+' 組第 '+s.步+' 步拿掉後仍不同');assert.ok(s.拿掉看不到的選項.length>0)}}}
}

// 函式效果基準重記過的那一段：舊基準 → 差異說明 → 新基準接得上（旗標清單相同、每一筆差異都只是拿掉列出的欄位）
function fnSegment(c,J=J0){
 const old=J(c.函式效果舊基準).結果,nu=J(c.函式效果新基準).結果,d=J(c.函式效果差異);
 assert.deepEqual(d.沒有解釋的差異,[],c.函式效果差異+' 有沒有解釋的差異');assert.deepEqual(nu.旗標,old.旗標,'旗標清單要沿用舊基準');
 if(c.種類==='hospital-1f'||c.種類==='hospital-2f'||c.種類==='hospital-3f'||c.種類==='hospital-4f'||c.種類==='hospital-b1'||c.種類==='street-jv'||c.種類==='street-km'||c.種類==='street-qu'){
  // v0.88.0 醫院 PR 1（主人 2026-12-15 允許重記）：只准 3 個舊函式不同、新函式只准 6 個，其他每個函式的每一組狀態逐字相同
  // v0.89.0 醫院 PR 2（主人 2026-12-15 允許重記）：舊函式一個都不准不同，新函式只准二樓新卡的 14 個
  // v0.90.0 醫院 PR 3（主人 2026-12-17 允許重記）：舊函式一個都不准不同，新函式只准三樓新卡的 15 個
  // v0.91.0 醫院 PR 4（主人 2026-12-25 核准重記）：只准 O2.tx、OF9.tx 不同（而且只准換 H4_TX 那幾句），只准少 OF4.tx，新函式只准 3 個
  // v0.92.0 醫院 PR 5（主人 2026-12-25 核准重記）：只准 O3.tx、OB2.tx、OB6.tx、OBa.tx 不同（而且只准差在回傳的文字），只准少 OB7.tx，新函式只准 7 個
  // v0.93.0 街區 PR 1（主人 2026-12-25 核准重記）：舊函式一個都不准不同，新函式只准 V3.tx
  // v0.94.0 街區 PR 2（主人 2026-12-25 核准重記）：只准 V3.tx 不同（而且只准換 KM_TX 那一句），新函式只准 3 個
  // v0.95.0 街區 PR 3（主人 2026-12-25 核准重記）：只准 J5.tx、M1.tx、Q1.tx 不同（而且只准差在回傳的文字），新函式只准 6 個
  const HF={'hospital-1f':{ch:['OE13.onEnter','OE13.tx','Orv.onEnter'],add:['OD4.tx','OE14.onEnter','OE14.tx','OEx.tx','Ort.onEnter','Ort.tx'],ver:'v0.88.0'},
   'hospital-2f':{ch:[],add:['OS0.tx','OS1.tx','OS3.tx','OS4.tx','OS5.tx','OS6.tx','OSC.onEnter','OSC.tx','OSD6.tx','OSS.onEnter','OSS.tx','OSrt.onEnter','OSrt.tx','OSx.tx'],ver:'v0.89.0'},
   'hospital-3f':{ch:[],add:['OT0.tx','OT1.tx','OT2.tx','OT5.tx','OTC.onEnter','OTC.tx','OTD1.tx','OTD10.tx','OTD5.tx','OTD8.tx','OTS.onEnter','OTS.tx','OTrt.onEnter','OTrt.tx','OTx.tx'],ver:'v0.90.0'},
   'hospital-4f':{ch:['O2.tx','OF9.tx'],add:['OF1.tx','OFx.onEnter','OFx.tx'],del:['OF4.tx'],ver:'v0.91.0'},
   'hospital-b1':{ch:['O3.tx','OB2.tx','OB6.tx','OBa.tx'],add:['O3.onEnter','OB1.tx','OB4.tx','OB5.tx','OBa.onEnter','OBl.tx','OBy.tx'],del:['OB7.tx'],ver:'v0.92.0'},
   'street-jv':{ch:[],add:['V3.tx'],ver:'v0.93.0'},
   'street-km':{ch:['V3.tx'],add:['J5.tx','K1.tx','M1.tx'],ver:'v0.94.0'},
   'street-qu':{ch:['J5.tx','M1.tx','Q1.tx'],add:['K5.tx','M5.tx','U1.tx','U2.tx','U4.tx','U5.tx'],ver:'v0.95.0'}}[c.種類];
  const CH3=HF.ch,ADD=HF.add,DEL=HF.del||[];
  if(c.種類==='hospital-4f'){const H4=require('../../tools/hospital-4f-diff.cjs');assert.deepEqual([H4.H4_REMOVED,H4.H4_ADDED,Object.keys(H4.H4_TX)],[DEL,ADD,CH3]);assert.deepEqual(d.允許拿掉的函式,DEL);assert.deepEqual(d.允許換的句子,H4.H4_TX,c.函式效果差異+' 換的句子和工具不一致')}
  else if(c.種類==='hospital-b1'){const B1=require('../../tools/hospital-b1-diff.cjs');assert.deepEqual([B1.B1_REMOVED,B1.B1_ADDED,B1.B1_TX],[DEL,ADD,CH3]);assert.deepEqual(d.允許拿掉的函式,DEL);assert.equal(d.只准差回傳文字,true,c.函式效果差異+' 沒有標只准差回傳文字');assert.ok(!('允許換的句子' in d),c.函式效果差異+' 不准帶換句')}
  else if(c.種類==='street-km'){const KM=require('../../tools/street-km-diff.cjs');assert.deepEqual([KM.KM_ADDED,KM.KM_CHANGED,Object.keys(KM.KM_TX)],[ADD,CH3,CH3]);assert.ok(!('允許拿掉的函式' in d),c.函式效果差異+' 不准帶拿掉的函式');assert.deepEqual(d.允許換的句子,KM.KM_TX,c.函式效果差異+' 換的句子和工具不一致')}
  else if(c.種類==='street-qu'){const QU=require('../../tools/street-qu-diff.cjs');assert.deepEqual([QU.QU_ADDED,QU.QU_CHANGED],[ADD,CH3]);assert.equal(d.只准差回傳文字,true,c.函式效果差異+' 沒有標只准差回傳文字');assert.ok(!('允許拿掉的函式' in d)&&!('允許換的句子' in d),c.函式效果差異+' 不准帶拿掉的函式或換句')}
  else assert.ok(!('允許拿掉的函式' in d)&&!('允許換的句子' in d),c.函式效果差異+' 不准帶拿掉的函式或換句');
  if(c.種類!=='hospital-b1'&&c.種類!=='street-qu')assert.ok(!('只准差回傳文字' in d),c.函式效果差異+' 不准帶別的放行欄位');
  assert.equal(d.種類,c.種類);assert.equal(d.適用版本,HF.ver);assert.deepEqual(d.允許不同的函式,CH3);assert.deepEqual(d.允許新增的函式,ADD);assert.deepEqual(d.允許拿掉的欄位,[]);
  const ok=Object.keys(old.函式).sort(),nk=Object.keys(nu.函式).sort();
  assert.deepEqual(Object.keys(d.函式).sort(),[...nk,...DEL].sort());assert.deepEqual(nk.filter(k=>!ok.includes(k)),[...ADD].sort(),'新增的函式只准這 '+ADD.length+' 個');assert.deepEqual(ok.filter(k=>!nk.includes(k)),[...DEL].sort(),DEL.length?'舊函式只准少 '+DEL.join('、'):'舊函式不准少');
  for(const [k,r] of Object.entries(d.函式)){
   assert.ok(!('刪除前' in r)&&!('刪除後' in r),c.函式效果差異+' 沒有瘦身（tools/archive-slim.cjs）');
   if(DEL.includes(k)){assert.deepEqual(r,{刪除前總雜湊:sha(JSON.stringify(old.函式[k].結果)),刪除後總雜湊:sha('null'),刪除:true,差異:[]},k+' 拿掉的函式紀錄不對');continue}
   assert.ok(!('刪除' in r),k+' 還在，不能標刪除');
   const b=nu.函式[k].結果;assert.equal(r.刪除後總雜湊,sha(JSON.stringify(b)),k+' 接不上函式效果新基準');
   if(!old.函式[k]){assert.equal(r.新增,true,k+' 沒有標新增');assert.equal(r.刪除前總雜湊,sha('null'));assert.deepEqual(r.差異,[]);continue}
   assert.ok(!('新增' in r),k+' 是舊函式，不能標新增');
   const a=old.函式[k].結果;assert.equal(r.刪除前總雜湊,sha(JSON.stringify(a)),k+' 接不上函式效果舊基準');
   const idx=diffSteps(a,b);assert.deepEqual(r.差異.map(s=>s.組-1),idx,k+' 差異檔列的組和基準實際不同的組不一致');
   if(!CH3.includes(k))assert.deepEqual(idx,[],k+' 不應該不同');
   for(const s of r.差異){assert.deepEqual(Object.keys(s).sort(),['允許不同','組'],k+' 的欄位不對（不准多放行欄位）');assert.equal(s.允許不同,true)}
  }
  for(const k of CH3)assert.ok(d.函式[k].差異.length,k+' 列為允許不同，結果卻沒有不同');
  return;
 }
 if(c.種類==='window301'){assert.equal(d.種類,'window301');assert.equal(d.適用版本,'v0.78.0');assert.deepEqual(d.允許不同的函式,['A6.onEnter']);assert.deepEqual(d.允許拿掉的欄位,[])}
 else assert.deepEqual(d.允許拿掉的欄位,c.拿掉的欄位);
 assert.deepEqual(Object.keys(d.函式).sort(),Object.keys(old.函式).sort());assert.deepEqual(Object.keys(nu.函式).sort(),Object.keys(old.函式).sort());
 for(const [k,r] of Object.entries(d.函式)){
  const a=old.函式[k].結果,b=nu.函式[k].結果;
  assert.ok(!('刪除前' in r)&&!('刪除後' in r),c.函式效果差異+' 沒有瘦身（tools/archive-slim.cjs）');
  assert.equal(r.刪除前總雜湊,sha(JSON.stringify(a)),k+' 接不上函式效果舊基準');assert.equal(r.刪除後總雜湊,sha(JSON.stringify(b)),k+' 接不上函式效果新基準');
  const idx=diffSteps(a,b);
  assert.equal(r.差異.length,idx.length,k+' 差異筆數對不上');
  assert.deepEqual(r.差異.map(s=>s.組-1),idx,k+' 差異檔列的組和基準實際不同的組不一致');
  if(c.種類==='window301'){
   // v0.78.0 301 窗戶捷徑：只允許 A6.onEnter 不同，每一筆只差在 A6 規則提示換句（舊版那句連同它寫的 rdn_rwin、新版那句）
   if(k!=='A6.onEnter')assert.deepEqual(r.差異,[],k+' 不應該不同');
   for(const s of r.差異){assert.ok(s.一致,k+' 第 '+s.組+' 組拿掉 A6 規則提示後仍不同');assert.ok(Object.keys(s.拿掉的欄位).length&&Object.keys(s.拿掉的欄位).every(x=>['舊版規則提示','新版規則提示','舊版 G.flags.rdn_rwin','新版 G.flags.rdn_rwin'].includes(x)))}
  }else for(const s of r.差異){assert.ok(s.一致,k+' 第 '+s.組+' 組拿掉欄位後仍不同');assert.ok(Object.keys(s.拿掉的欄位).length)}
 }
}

module.exports={structure,segment,fnSegment,diffSteps,headAncestry,RAIN_EXT,J0,H0};
