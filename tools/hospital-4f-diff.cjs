#!/usr/bin/env node
// v0.91.0 專用對照（醫院 PR 4，HANDOFF T-003；主人 2026-12-25 核准換內容快照與函式效果基準）：
// 四樓・4 West 改成情境探索、樓梯間改成撤出點。30 組重播的測試機器人都沒有走進四樓，所以規則是最嚴的一種：
//   1. 新、舊兩份成品用相同種子、相同決策逐步對照，每一組的每一步、步數、結局、錯誤都必須完全相同，一步都不准不同，沒有任何換字或放行；
//   2. 兩邊都沒有任何一步停在四樓（G.lv 是 OF，或做之前／做完的節點屬於四樓）。走進四樓的組一定會不同，那時不能用這支工具，要另外跟主人定。
// 重播基準 replay.json 因此一個位元組都不用改；這一段接進證明鏈是為了接函式效果基準（tools/fn-effects-diff.cjs --kind hospital-4f）。
// 四樓本身的行為由 tests/hospital-4f.test.cjs、tests/hospital.test.cjs 檢查，不是靠重播。
// 只適用 舊 v0.90.0（SHA-256 固定）→ 新 v0.91.0；以後改內容不能沿用。
// 用法：node tools/hospital-4f-diff.cjs --old v0.90.0.html --new v0.91.0.html --base v0.90.0的replay.json [--out 差異.json] [--only 組號]
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const R=require('./replay-compare.cjs');
const {capture}=require('./exploration-reading-diff.cjs');
const H4_OLD='0.90.0',H4_NEW='0.91.0',H4_OLD_SHA='f4a6bc23802d96804b1509f23426d25a8e684cfc9b752b2408d7c445d015c89a';
const H4_L='OF';/* 這一版只改這一層；這一層的節點：O2 和 OF 開頭的 */
const isF4=id=>typeof id==='string'&&(id==='O2'||/^OF/.test(id));
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
// 函式效果只准這幾處不同（tools/fn-effects-diff.cjs --kind hospital-4f 與 tests/helpers/archive-chain.cjs 共用）
//   改字：tx 的回傳文字照這裡換掉之後，整筆紀錄（遊戲狀態、輸出、回傳值、錯誤）必須逐字等於新版
const H4_TX={
 'O2.tx':[['玻璃門被拆了下來，靠在牆邊。門口的地上貼著一條黃黑相間的膠帶，','門口的地上貼著一條黃黑相間的膠帶，'],['玻璃門大開著，門口的地上有一排很整齊的靴印，','門口的地上有一排很整齊的靴印，']],
 'OF9.tx':[['樓梯間的每一扇防火門都被人用橡膠門擋卡住了。','每一層的轉角都丟著黑色的橡膠門擋，有人搬完東西，沒有收走。']]};
const H4_REMOVED=['OF4.tx'];/* 護理站被翻過的描述併進本文（OF4.t 依版本換文字） */
const H4_ADDED=['OF1.tx','OFx.onEnter','OFx.tx'];
function compareCase(cs,a,b){
 const w=`第 ${cs.id} 組`,A=a.record,B=b.record;
 const n=Math.max(A.steps.length,B.steps.length);for(let i=0;i<n;i++)assert.equal(B.steps[i],A.steps[i],`${w}第 ${i} 步不同：hospital-4f 一步都不准不同`);
 assert.deepEqual([B.status,B.result,B.errors],[A.status,A.result,A.errors],`${w}結局或錯誤改變`);
 assert.equal(B.all,A.all,`${w}總雜湊不同`);
 for(const [side,x] of [['舊',a],['新',b]])for(const r of x.rows)assert.ok(!(r.G.lv===H4_L||isF4(r.node)||isF4(r.G.node)),`${w}第 ${r.i} 步：${side}版走進四樓（${r.G.node}），不能用這支工具`);
 return {id:cs.id,刪除前總雜湊:A.all,刪除後總雜湊:B.all,刪除前逐步雜湊:A.steps,刪除後逐步雜湊:B.steps};
}
const verOf=p=>JSON.parse(fs.readFileSync(p,'utf8').match(/const ZC_VER=(\{[^\n]+?\});/)[1]).v;
function checkVersions(oldHtml,newHtml){
 const ov=verOf(oldHtml),nv=verOf(newHtml);
 assert.ok(ov===H4_OLD&&nv===H4_NEW,`hospital-4f 只適用 v${H4_OLD}→v${H4_NEW}：現在是 v${ov}→v${nv}`);
 const os=sha(fs.readFileSync(oldHtml));assert.equal(os,H4_OLD_SHA,`hospital-4f 舊的一邊必須是 v${H4_OLD} 的成品（SHA-256 ${H4_OLD_SHA.slice(0,12)}…），現在是 ${os.slice(0,12)}…`);
 const ot=fs.readFileSync(oldHtml,'utf8'),nt=fs.readFileSync(newHtml,'utf8');
 assert.ok(!/\bOF:\{mark:'OFN'/.test(ot),'hospital-4f：舊成品不該有四樓的情境探索設定');assert.ok(/\bOF:\{mark:'OFN'/.test(nt),'hospital-4f：新成品找不到四樓的情境探索設定 XPL.OF');
 return {ov,nv};
}
async function diff({oldHtml,newHtml,base,only}){
 const {ov,nv}=checkVersions(oldHtml,newHtml);
 const oldBase=JSON.parse(fs.readFileSync(base,'utf8')).紀錄,rows=[],records=[];
 for(const cs of R.cases().filter(c=>!only||only.includes(c.id))){
  const a=await capture(cs,oldHtml),b=await capture(cs,newHtml);
  const expected=oldBase.find(r=>r.id===cs.id);assert.ok(expected);assert.deepEqual(a.record,expected,'舊版與舊基準不符，不能接證明鏈');
  rows.push(compareCase(cs,a,b));records.push(b.record);
 }
 return {evidence:{說明:`tools/hospital-4f-diff.cjs 產生（醫院 PR 4，主人 2026-12-25 核准，只適用 v${H4_NEW}）：30 組的每一步、步數、結局、錯誤都和 v${H4_OLD} 完全相同，沒有任何換字或放行；兩邊都沒有走進四樓，所以重播基準 replay.json 沒有改。四樓的行為由 tests/hospital-4f.test.cjs 檢查。`,
  種類:'hospital-4f',適用版本:'v'+nv,舊版本:'v'+ov,新版本:'v'+nv,舊成品SHA256:sha(fs.readFileSync(oldHtml)),新成品SHA256:sha(fs.readFileSync(newHtml)),
  改的樓層:H4_L,不同的組:[],相同的組:rows.map(r=>r.id),走進四樓的組:[],組:rows,沒有解釋的差異:[]},records};
}
if(require.main===module){
 const args=process.argv.slice(2),arg=k=>args[args.indexOf(k)+1];
 (async()=>{
  assert.ok(args.includes('--old')&&args.includes('--new')&&args.includes('--base'),'必須指定 --old、--new、--base');
  const {evidence,records}=await diff({oldHtml:path.resolve(arg('--old')),newHtml:path.resolve(arg('--new')),base:path.resolve(arg('--base')),only:args.includes('--only')?[+arg('--only')]:undefined});
  if(args.includes('--out')){assert.equal(records.length,30,'只有完整 30 組證明通過才能寫差異檔');fs.writeFileSync(arg('--out'),JSON.stringify(evidence,null,1)+'\n')}
  console.log(JSON.stringify({組數:records.length,步數:records.reduce((s,r)=>s+r.steps.length,0),相同的組:evidence.相同的組.length,不同的組:evidence.不同的組}));
 })().catch(e=>{console.error(e.stack.slice(0,3000));process.exitCode=1});
}
module.exports={compareCase,diff,checkVersions,isF4,H4_OLD,H4_NEW,H4_OLD_SHA,H4_L,H4_TX,H4_REMOVED,H4_ADDED};
