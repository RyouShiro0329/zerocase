#!/usr/bin/env node
// v0.88.0 專用對照（醫院 PR 1，HANDOFF T-003；主人 2026-12-15 核准：「新增只適用這一版的嚴格說明」）：
// 一樓・急診改成情境探索（XPL.O）、樓梯間改成撤出點，內容刻意改了，測試機器人一走進急診入口 O0，之後的步驟就跟著不同。
// 新、舊兩份成品用相同種子、相同決策逐步對照，只接受下面這些，其他一律算沒有解釋：
//   1. 每一組在「第一個不同的步驟」之前逐步相同（逐步雜湊一樣）。
//   2. 第一個不同的步驟：這一步做完兩邊都停在急診入口 O0（G.node）；動作、階段、亂數狀態、畫面選項、整份敘事紀錄都相同；
//      遊戲狀態 G 只差 xp（情境探索的紀錄）：兩邊拿掉 xp 之後完全相同，新版的 xp 是急診的（L＝'O'）、只走過 O0，舊版沒有急診的 xp。
//   3. 第一個不同的步驟之後：內容改了，不再逐步比對（新版的紀錄就是新基準）。
//   4. 沒有走進急診入口的組必須逐步相同、步數相同、結局相同。
// 只適用 舊 v0.87.10（SHA-256 固定）→ 新 v0.88.0；以後改內容不能沿用，要另外跟主人定。
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const R=require('./replay-compare.cjs');
const {capture}=require('./exploration-reading-diff.cjs');
const H1_OLD='0.87.10',H1_NEW='0.88.0',H1_OLD_SHA='f4b18041d3a41c2b8a71fb7a99e61d6880184bfb1ff6d5df748300dbd3d7bf9f';
const H1_NODE='O0',H1_FIELD='xp',H1_L='O';
const sortKeys=(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(n=>[n,v[n]])):v;
const sha=x=>crypto.createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x,sortKeys)).digest('hex');
const eq=(a,b)=>JSON.stringify(a,sortKeys)===JSON.stringify(b,sortKeys);
const noXp=G=>{const n=structuredClone(G);delete n[H1_FIELD];return n};
const isErXp=x=>!!x&&x.L===H1_L;
// 第一個不同的步驟：照規則核對，回傳這一步的說明（規則以外的差異直接丟錯）
function explainFirst(cs,i,old,cur){
 const where=`第 ${cs.id} 組第 ${i} 步`;
 assert.deepEqual([cur.node,cur.phase,cur.action],[old.node,old.phase,old.action],`${where}決策改變`);
 assert.ok(old.G.node===H1_NODE&&cur.G.node===H1_NODE,`${where}：第一個不同的步驟做完必須停在急診入口 ${H1_NODE}（現在是舊 ${old.G.node}、新 ${cur.G.node}）`);
 assert.equal(cur.rng,old.rng,`${where}亂數狀態不同`);
 assert.deepEqual(cur.ch,old.ch,`${where}畫面選項不同`);
 assert.ok(eq(JSON.parse(cur.raw).LOG,JSON.parse(old.raw).LOG),`${where}敘事紀錄不同`);
 assert.ok(eq(noXp(cur.G),noXp(old.G)),`${where}：xp 以外的遊戲狀態不同`);
 assert.ok(isErXp(cur.G[H1_FIELD]),`${where}：新版的 xp 不是急診的情境探索紀錄`);
 assert.ok(!isErXp(old.G[H1_FIELD]),`${where}：舊版不該有急診的情境探索紀錄`);
 assert.deepEqual(cur.G[H1_FIELD].seen,[H1_NODE],`${where}：新版的 xp 應該只走過 ${H1_NODE}`);
 return {節點:H1_NODE,動作的地點:old.node,動作:old.action||null,拿掉xp後狀態雜湊:sha(noXp(old.G)),選項雜湊:sha(old.ch),敘事雜湊:sha(JSON.parse(old.raw).LOG),亂數狀態:old.rng,新版xp:{L:cur.G[H1_FIELD].L,seen:cur.G[H1_FIELD].seen}};
}
function compareCase(cs,a,b){
 const A=a.rows,B=b.rows,n=Math.min(A.length,B.length);
 let k=0;while(k<n&&a.record.steps[k]===b.record.steps[k])k++;
 const out={id:cs.id,刪除前總雜湊:a.record.all,刪除後總雜湊:b.record.all,刪除前逐步雜湊:a.record.steps,刪除後逐步雜湊:b.record.steps};
 if(k===A.length&&k===B.length){
  assert.deepEqual([b.record.status,b.record.result,b.record.errors],[a.record.status,a.record.result,a.record.errors],`第 ${cs.id} 組結局或錯誤改變`);
  assert.equal(a.record.all,b.record.all,`第 ${cs.id} 組總雜湊不同`);return out}
 assert.ok(k<A.length&&k<B.length,`第 ${cs.id} 組：一邊先結束，沒有走進急診入口就不同（第 ${k} 步）`);
 for(let i=0;i<k;i++)assert.equal(b.record.steps[i],a.record.steps[i]);
 out.第一個差異步驟=k;out.第一步=explainFirst(cs,k,A[k],B[k]);return out;
}
const verOf=p=>JSON.parse(fs.readFileSync(p,'utf8').match(/const ZC_VER=(\{[^\n]+?\});/)[1]).v;
function checkVersions(oldHtml,newHtml){
 const ov=verOf(oldHtml),nv=verOf(newHtml);
 assert.ok(ov===H1_OLD&&nv===H1_NEW,`hospital-1f 只適用 v${H1_OLD}→v${H1_NEW}：現在是 v${ov}→v${nv}`);
 const os=sha(fs.readFileSync(oldHtml));assert.equal(os,H1_OLD_SHA,`hospital-1f 舊的一邊必須是 v${H1_OLD} 的成品（SHA-256 ${H1_OLD_SHA.slice(0,12)}…），現在是 ${os.slice(0,12)}…`);
 const ot=fs.readFileSync(oldHtml,'utf8'),nt=fs.readFileSync(newHtml,'utf8');
 assert.ok(!/\bO:\{mark:'OXN'/.test(ot),'hospital-1f：舊成品不該有急診的情境探索設定');assert.ok(/\bO:\{mark:'OXN'/.test(nt),'hospital-1f：新成品找不到急診的情境探索設定 XPL.O');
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
 return {evidence:{說明:`tools/hospital-1f-diff.cjs 產生（醫院 PR 1，主人 2026-12-15 核准，只適用 v${H1_NEW}）：每一組在第一個不同的步驟之前逐步相同；第一個不同的步驟兩邊都停在急診入口 ${H1_NODE}，動作、階段、亂數狀態、畫面選項、敘事紀錄相同，遊戲狀態只差 xp（新版是急診的情境探索紀錄、只走過 ${H1_NODE}）；之後因為急診的內容改了而不同。沒有走進急診入口的組逐步相同。`,
  種類:'hospital-1f',適用版本:'v'+nv,舊版本:'v'+ov,新版本:'v'+nv,舊成品SHA256:sha(fs.readFileSync(oldHtml)),新成品SHA256:sha(fs.readFileSync(newHtml)),
  節點:H1_NODE,欄位:H1_FIELD,地點:H1_L,不同的組:dif,相同的組:same,組:rows,沒有解釋的差異:[]},records};
}
if(require.main===module){
 const args=process.argv.slice(2),arg=k=>args[args.indexOf(k)+1];
 (async()=>{
  assert.ok(args.includes('--old')&&args.includes('--new')&&args.includes('--base'),'必須指定 --old、--new、--base');
  const {evidence,records}=await diff({oldHtml:path.resolve(arg('--old')),newHtml:path.resolve(arg('--new')),base:path.resolve(arg('--base')),only:args.includes('--only')?[+arg('--only')]:undefined});
  if(args.includes('--save-new')){assert.equal(records.length,30,'只有完整 30 組證明通過才能建立新版基準');fs.writeFileSync(arg('--save-new'),JSON.stringify({說明:evidence.新版本+'：主人 2026-12-15 核准逐步對照（醫院 PR 1：急診改成情境探索，走進急診入口之後不同），由 tools/hospital-1f-diff.cjs 建立。',組數:30,紀錄:records},null,1)+'\n')}
  if(args.includes('--out'))fs.writeFileSync(arg('--out'),JSON.stringify(evidence,null,1)+'\n');
  console.log(JSON.stringify({組數:records.length,不同的組:evidence.不同的組,相同的組:evidence.相同的組,第一個差異步驟:Object.fromEntries(evidence.組.filter(r=>'第一個差異步驟' in r).map(r=>[r.id,r.第一個差異步驟])),沒有解釋的差異:evidence.沒有解釋的差異}));
 })().catch(e=>{console.error(e.stack.slice(0,3000));process.exitCode=1});
}
module.exports={compareCase,explainFirst,diff,checkVersions,H1_OLD,H1_NEW,H1_OLD_SHA,H1_NODE,H1_FIELD,H1_L};
