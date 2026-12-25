#!/usr/bin/env node
// v0.93.0 專用對照（街區 PR 1，HANDOFF T-003）：前街 J、十字路口 V 改成情境探索。
// 新、舊兩份成品用相同種子、相同決策逐步對照，只接受下面這些，其他一律算沒有解釋：
//   1. 每一組在走進前街（J1）或十字路口（V1）之前逐步相同（逐步雜湊一樣），沒有任何換字或放行。
//   2. 走進去的那一步：做之前的地點、階段、動作都相同；亂數狀態、敘事紀錄相同；遊戲狀態只差 xp（情境探索紀錄，新版只走過剛進去的那一張）；
//      畫面選項只准差在 J1：「搜計程車」的小字補上「感知檢定」、拿掉「繼續仔細翻」那一格（搜一次就搜完，T-020）。V1 的畫面選項必須相同。
//   3. 走進去之後：兩段都是新內容，不再逐步比對（新版的紀錄就是新基準）。
//   4. 起點就在 J1、V1 的組（第 3、8、23、28 組）：第一步就在新內容裡，只檢查第一步做的動作相同。
//   5. 沒有走進前街、十字路口的組必須一路相同到最後，步數、結局、錯誤都相同。
// 這兩段本身的行為由 tests/street-jv.test.cjs 檢查，不是靠重播。
// 主人 2026-12-25 核准換重播、函式效果基準。只適用 舊 v0.92.1（SHA-256 固定）→ 新 v0.93.0；以後改內容不能沿用。
// 用法：node tools/street-jv-diff.cjs --old v0.92.1.html --new v0.93.0.html --base v0.92.1的replay.json [--out 差異.json] [--save-new 新replay.json] [--only 組號]
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const R=require('./replay-compare.cjs');
const {capture}=require('./exploration-reading-diff.cjs');
const JV_OLD='0.92.1',JV_NEW='0.93.0',JV_OLD_SHA='e84b683b4e7b2209249194a4c3d5a4c0bc36da1e8ac8f7cdcc2522726ff9bcf4';
const JV_LV=['J','V'],JV_IN=['J1','V1'],JV_START=[3,8,23,28];
const JV_J1={id:'J1.0',小字:'感知檢定',拿掉:'J1.0+'};
// 函式效果（tools/fn-effects-diff.cjs --kind street-jv 與 tests/helpers/archive-chain.cjs 共用）：舊函式一個都不准不同，只多這一個
const JV_ADDED=['V3.tx'];
const sortKeys=(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(n=>[n,v[n]])):v;
const sha=x=>crypto.createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x,sortKeys)).digest('hex');
const inJV=r=>JV_LV.includes(r.G.lv);
const rest=s=>{const o={...s,G:{...s.G}};delete o.G.xp;delete o.ch;delete o.LOG;return JSON.stringify(o,sortKeys)};
function compareCase(cs,a,b){
 const A=a.rows,B=b.rows,n=Math.min(A.length,B.length),w=`第 ${cs.id} 組`;
 let k=0;while(k<n&&a.record.steps[k]===b.record.steps[k])k++;
 const out={id:cs.id,刪除前總雜湊:a.record.all,刪除後總雜湊:b.record.all,刪除前逐步雜湊:a.record.steps,刪除後逐步雜湊:b.record.steps};
 for(let i=0;i<k;i++)assert.ok(!inJV(A[i])&&!inJV(B[i]),`${w}第 ${i} 步：走進前街或十字路口卻沒有不同，這一步沒有錄到新內容`);
 if(k===A.length&&k===B.length){
  assert.deepEqual([b.record.status,b.record.result,b.record.errors],[a.record.status,a.record.result,a.record.errors],`${w}結局或錯誤改變`);
  assert.equal(a.record.all,b.record.all,`${w}總雜湊不同`);out.走進去的步驟=null;return out}
 assert.ok(k<A.length&&k<B.length,`${w}：一邊先結束，沒有走到前街或十字路口就不同（第 ${k} 步）`);
 const o=A[k],c=B[k],at=`${w}第 ${k} 步`;
 assert.deepEqual([c.node,c.phase,c.action],[o.node,o.phase,o.action],`${at}決策改變`);
 out.第一個差異步驟=k;
 if(JV_START.includes(cs.id)){
  assert.ok(k===0&&JV_IN.includes(o.node),`${at}：這一組的起點應該就在 ${JV_IN.join('、')}，第一步就不同`);
  out.走進去的步驟={步:0,走法:'起點',做之前:o.node,動作:o.action};return out}
 const oS=JSON.parse(o.raw),cS=JSON.parse(c.raw),to=cS.G.node;
 assert.ok(!JV_LV.includes(k?A[k-1].G.lv:''),`${at}：前一步已經在前街或十字路口`);
 assert.ok(JV_IN.includes(to)&&oS.G.node===to,`${at}：不同的地方不是走進 ${JV_IN.join('、')}（舊 ${o.node}→${oS.G.node}、新 ${c.node}→${to}，${o.action}）`);
 assert.equal(c.rng,o.rng,`${at}亂數狀態不同`);
 assert.deepEqual(cS.LOG,oS.LOG,`${at}敘事紀錄不同`);
 assert.ok(cS.G.xp&&cS.G.xp.L===to[0]&&JSON.stringify(cS.G.xp.seen)===JSON.stringify([to]),`${at}：新版的 xp 應該是 ${to[0]} 的、只走過 ${to}`);
 assert.ok(!oS.G.xp||!JV_LV.includes(oS.G.xp.L),`${at}：舊版不該有這兩段的情境探索紀錄`);
 assert.equal(rest(cS),rest(oS),`${at}：xp 以外的遊戲狀態不同`);
 let ch=oS.ch;
 if(to==='J1'){assert.equal((ch||[]).filter(x=>x[0]===JV_J1.拿掉).length,1,`${at}：舊版畫面找不到「繼續仔細翻」那一格`);
  ch=ch.filter(x=>x[0]!==JV_J1.拿掉).map(x=>x[0]===JV_J1.id?[x[0],x[1],JV_J1.小字,...x.slice(3)]:x)}
 assert.deepEqual(cS.ch,ch,`${at}：畫面選項不同`);
 out.走進去的步驟={步:k,走法:'走進去',做之前:o.node,動作:o.action,去處:to};
 return out;
}
const verOf=p=>JSON.parse(fs.readFileSync(p,'utf8').match(/const ZC_VER=(\{[^\n]+?\});/)[1]).v;
function checkVersions(oldHtml,newHtml){
 const ov=verOf(oldHtml),nv=verOf(newHtml);
 assert.ok(ov===JV_OLD&&nv===JV_NEW,`street-jv 只適用 v${JV_OLD}→v${JV_NEW}：現在是 v${ov}→v${nv}`);
 const os=sha(fs.readFileSync(oldHtml));assert.equal(os,JV_OLD_SHA,`street-jv 舊的一邊必須是 v${JV_OLD} 的成品（SHA-256 ${JV_OLD_SHA.slice(0,12)}…），現在是 ${os.slice(0,12)}…`);
 const ot=fs.readFileSync(oldHtml,'utf8'),nt=fs.readFileSync(newHtml,'utf8');
 for(const m of [/\bJ:\{mark:'JXN'/,/\bV:\{mark:'VXN'/]){assert.ok(!m.test(ot),'street-jv：舊成品不該有街區的情境探索設定');assert.ok(m.test(nt),'street-jv：新成品找不到街區的情境探索設定')}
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
 const dif=rows.filter(r=>'第一個差異步驟' in r).map(r=>r.id),same=rows.filter(r=>!('第一個差異步驟' in r)).map(r=>r.id);
 return {evidence:{說明:`tools/street-jv-diff.cjs 產生（街區 PR 1，主人 2026-12-25 核准，只適用 v${JV_NEW}）：每一組在走進前街 J1 或十字路口 V1 之前逐步相同；走進去的那一步亂數、敘事紀錄相同，遊戲狀態只差情境探索紀錄 xp，畫面選項只差「搜計程車」的小字與「繼續仔細翻」那一格；之後因為這兩段是新內容才不同。沒有走進去的組一路相同到最後。`,
  種類:'street-jv',適用版本:'v'+nv,舊版本:'v'+ov,新版本:'v'+nv,舊成品SHA256:sha(fs.readFileSync(oldHtml)),新成品SHA256:sha(fs.readFileSync(newHtml)),
  不同的組:dif,相同的組:same,起點就在裡面的組:JV_START,組:rows,沒有解釋的差異:[]},records};
}
if(require.main===module){
 const args=process.argv.slice(2),arg=k=>args[args.indexOf(k)+1];
 (async()=>{
  assert.ok(args.includes('--old')&&args.includes('--new')&&args.includes('--base'),'必須指定 --old、--new、--base');
  const {evidence,records}=await diff({oldHtml:path.resolve(arg('--old')),newHtml:path.resolve(arg('--new')),base:path.resolve(arg('--base')),only:args.includes('--only')?arg('--only').split(',').map(Number):undefined});
  if(args.includes('--save-new')||args.includes('--out'))assert.equal(records.length,30,'只有完整 30 組證明通過才能寫差異檔或新版基準');
  if(args.includes('--save-new'))fs.writeFileSync(arg('--save-new'),JSON.stringify({說明:evidence.新版本+'：主人 2026-12-25 核准逐步對照（街區 PR 1：前街、十字路口改成情境探索，走進去之後不同），由 tools/street-jv-diff.cjs 建立。',組數:30,紀錄:records},null,1)+'\n');
  if(args.includes('--out'))fs.writeFileSync(arg('--out'),JSON.stringify(evidence,null,1)+'\n');
  console.log(JSON.stringify({組數:records.length,不同的組:evidence.不同的組,相同的組:evidence.相同的組,各組:Object.fromEntries(evidence.組.filter(r=>'第一個差異步驟' in r).map(r=>[r.id,[r.第一個差異步驟,r.走進去的步驟.走法,r.走進去的步驟.去處||r.走進去的步驟.做之前]])),沒有解釋的差異:evidence.沒有解釋的差異}));
 })().catch(e=>{console.error(e.stack.slice(0,3000));process.exitCode=1});
}
module.exports={compareCase,diff,checkVersions,JV_OLD,JV_NEW,JV_OLD_SHA,JV_LV,JV_IN,JV_START,JV_J1,JV_ADDED};
