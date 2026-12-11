#!/usr/bin/env node
// v0.87.5 專用對照（主人 2026-12-11 定案：選項結果帶戰鬥、警戒引來敵人時，文字打完先出現「繼續」，按了才開戰）。
// 比照 tools/exploration-reading-diff.cjs（v0.76.2 閱讀節奏）：新、舊兩份成品用相同種子、相同決策逐步對照，
// 新版只准在「舊版這一步直接開戰」的地方多一個「按繼續」的步驟；按下去之後，完整 G、亂數狀態、畫面選項、每一行敘述都必須和舊版那一步相同。
// 沒有任何文字放行（這次的等待不加提示句）。只適用 舊 v0.87.4（SHA-256 固定）→ 新 v0.87.5；以後改流程不能沿用，要另外跟主人定。
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const R=require('./replay-compare.cjs');
const {capture,state}=require('./exploration-reading-diff.cjs');
const FR_OLD='0.87.4',FR_NEW='0.87.5',FR_OLD_SHA='8b7a0e62850ebe831e4c7ce8e4672f5c5cacc7c83f32f3357d7810c21973ecb9';
const sha=x=>crypto.createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(n=>[n,v[n]])):v)).digest('hex');
const logsOf=rows=>rows.flatMap(r=>r.logs).map(l=>[l.h,l.c,l.i]);
function compareRows(cs,a,b){
 const A=a.rows,B=b.rows,proof=[];let j=0,added=0;
 for(let i=0;i<A.length;i++,j++){
  const old=A[i],start=j,cur=B[j];assert.ok(cur,`第 ${cs.id} 組新版缺少第 ${i} 步`);
  assert.deepEqual([cur.node,cur.phase,cur.action],[old.node,old.phase,old.action],`第 ${cs.id} 組第 ${i} 步決策改變`);
  let end=cur;const group=[cur];let wait=false;
  if(cur.G.phase==='gw'&&old.G.phase!=='gw'){
   const W=cur.G.gw;
   assert.ok(W&&W.fight&&W.fight.spec,`第 ${cs.id} 組第 ${i} 步：新增的等待只能是開戰前的「繼續」`);assert.equal(W.reading,1);assert.ok(W.resume,'必須保留原本的投票暫存');
   assert.ok(old.G.fight&&old.G.phase==='fight'||old.G.over,`第 ${cs.id} 組第 ${i} 步：舊版這一步沒有開戰，不該多等一次`);
   assert.ok(!cur.G.fight,'等待時還沒開戰');
   end=B[++j];assert.ok(end,'缺少按「繼續」的步驟');
   assert.deepEqual([end.phase,end.action,end.reading],['gw','離開掉落物',true],'新增步驟只能是按「繼續」');
   group.push(end);wait=true;added++;
  }
  assert.deepEqual(state(end),state(old),`第 ${cs.id} 組第 ${i} 步遊戲狀態不同`);
  assert.equal(end.rng,old.rng,`第 ${cs.id} 組第 ${i} 步亂數狀態不同`);
  assert.deepEqual(end.ch,old.ch,`第 ${cs.id} 組第 ${i} 步選項不同`);
  const ol=logsOf([old]),nl=logsOf(group);assert.deepEqual(nl,ol,`第 ${cs.id} 組第 ${i} 步敘述不同`);
  proof.push({舊步:i,新步:[start,j],舊雜湊:a.record.steps[i],新雜湊:b.record.steps.slice(start,j+1),開戰確認:wait,
   狀態雜湊:[sha(state(old)),sha(state(end))],選項雜湊:[sha(old.ch),sha(end.ch)],敘述雜湊:[sha(ol),sha(nl)],亂數狀態:[old.rng,end.rng]});
 }
 assert.equal(j,B.length,'新版有未解釋的尾端步驟');assert.equal(B.length,A.length+added);
 assert.deepEqual([b.record.status,b.record.result,b.record.errors],[a.record.status,a.record.result,a.record.errors],'結局或錯誤改變');
 return {id:cs.id,刪除前總雜湊:a.record.all,刪除後總雜湊:b.record.all,刪除前逐步雜湊:a.record.steps,刪除後逐步雜湊:b.record.steps,開戰確認數:added,逐步證明:proof};
}
const verOf=p=>JSON.parse(fs.readFileSync(p,'utf8').match(/const ZC_VER=(\{[^\n]+?\});/)[1]).v;
function checkVersions(oldHtml,newHtml){
 const ov=verOf(oldHtml),nv=verOf(newHtml);
 assert.ok(ov===FR_OLD&&nv===FR_NEW,`fight-reading 只適用 v${FR_OLD}→v${FR_NEW}：現在是 v${ov}→v${nv}`);
 const os=sha(fs.readFileSync(oldHtml));assert.equal(os,FR_OLD_SHA,`fight-reading 舊的一邊必須是 v${FR_OLD} 的成品（SHA-256 ${FR_OLD_SHA.slice(0,12)}…），現在是 ${os.slice(0,12)}…`);
 return {ov,nv};
}
async function diff({oldHtml,newHtml,base,only}){
 const {ov,nv}=checkVersions(oldHtml,newHtml);
 const oldBase=JSON.parse(fs.readFileSync(base,'utf8')).紀錄,rows=[],records=[];
 for(const cs of R.cases().filter(c=>!only||only.includes(c.id))){
  const a=await capture(cs,oldHtml),b=await capture(cs,newHtml);
  const expected=oldBase.find(r=>r.id===cs.id);assert.ok(expected);assert.deepEqual(a.record,expected,'舊版與舊基準不符，不能接證明鏈');
  rows.push(compareRows(cs,a,b));records.push(b.record);
 }
 return {evidence:{說明:'tools/fight-reading-diff.cjs 產生（主人 2026-12-11 定案，只適用 v0.87.5）：新版只在舊版直接開戰的那一步後面多一個按「繼續」的步驟；按下去之後完整 G、亂數狀態、畫面選項、每一行敘述和舊版那一步相同。沒有文字放行。',
  種類:'fight-reading',適用版本:'v'+nv,舊版本:'v'+ov,新版本:'v'+nv,舊成品SHA256:sha(fs.readFileSync(oldHtml)),新成品SHA256:sha(fs.readFileSync(newHtml)),組:rows,沒有解釋的差異:[]},records};
}
if(require.main===module){
 const args=process.argv.slice(2),arg=k=>args[args.indexOf(k)+1];
 (async()=>{
  assert.ok(args.includes('--old')&&args.includes('--new')&&args.includes('--base'),'必須指定 --old、--new、--base');
  const {evidence,records}=await diff({oldHtml:path.resolve(arg('--old')),newHtml:path.resolve(arg('--new')),base:path.resolve(arg('--base')),only:args.includes('--only')?[+arg('--only')]:undefined});
  if(args.includes('--save-new')){assert.equal(records.length,30,'只有完整 30 組證明通過才能建立新版基準');fs.writeFileSync(arg('--save-new'),JSON.stringify({說明:evidence.新版本+'：主人 2026-12-11 核可逐步對照（開戰前多一個「繼續」），由 tools/fight-reading-diff.cjs 建立。',組數:30,紀錄:records},null,1)+'\n')}
  if(args.includes('--out'))fs.writeFileSync(arg('--out'),JSON.stringify(evidence,null,1)+'\n');
  console.log(JSON.stringify({組數:records.length,舊步數:evidence.組.reduce((s,r)=>s+r.逐步證明.length,0),新增開戰確認:evidence.組.reduce((s,r)=>s+r.開戰確認數,0),每組:evidence.組.map(r=>r.id+':'+r.開戰確認數).join(' '),沒有解釋的差異:evidence.沒有解釋的差異}));
 })().catch(e=>{console.error(e.stack.slice(0,3000));process.exitCode=1});
}
module.exports={compareRows,diff,checkVersions,FR_OLD,FR_NEW,FR_OLD_SHA};
