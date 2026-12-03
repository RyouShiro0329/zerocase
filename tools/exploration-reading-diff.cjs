#!/usr/bin/env node
// v0.76.2／v0.76.3 兩個歷史版本的專用對照：以相同決策逐步對照，只容許【標題】與空地閱讀確認。
// 不改遊戲、不改舊基準；完整 G、RNG 狀態、選項及敘述事件必須相同。
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {simulate}=require('../tests/helpers/deep-sim.cjs');
const R=require('./replay-compare.cjs');
const sha=x=>crypto.createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(n=>[n,v[n]])):v)).digest('hex');
const STEP=`JSON.stringify({G,LOG,ch:G&&G.phase==='node'&&!G.over?(()=>{try{return choices().map(c=>[chId(c),c.l,c.s||'',c.kind||'',!!visible(c),!!choiceOk(c),c.lock||''])}catch(e){return 'ERR '+e.message}})():null})`;
const HOOK=`(()=>{globalThis.__READ_AUDIT={logs:[]};const f=out;out=function(h,c,i){const n=N[G.node],name=n&&(n.n||(LV[n.L]||{}).n);__READ_AUDIT.logs.push({h:String(h),c:c||'',i:!!i,ev:!!(n&&n.ev),title:name?'【'+esc(name)+'】'+(CKIND[n.kind]?'　｜'+CKIND[n.kind]:''):null,name:name?esc(name):null});return f.apply(this,arguments)}})()`;
const stepHash=r=>sha(JSON.stringify({i:r.i,a:r.action,node:r.node,phase:r.phase})+'\n'+r.raw).slice(0,20);
async function capture(cs,html){
 const rows=[];
 const result=await simulate(cs.seed,{maxActions:cs.maxActions,policy:cs.policy,diff:cs.diff,startNode:cs.startNode,builds:cs.builds,htmlPath:html,includeTrace:false,
  onReady:run=>run(HOOK),
  onStep:async(i,st,run)=>{
   const raw=await run(STEP),snap=JSON.parse(raw);
   const probe=JSON.parse(await run(`JSON.stringify({logs:__READ_AUDIT.logs,rng:RSTATE})`));
   rows.push({...st,raw,G:snap.G,ch:snap.ch,...probe});
   await run('__READ_AUDIT.logs=[]');if(cs.keep)await run(R.KEEP);
  }});
 const steps=rows.map(stepHash);
 return {rows,record:{id:cs.id,seed:cs.seed,start:cs.startNode,status:result.status,result:result.result,actions:result.actions,errors:(result.errors||[]).slice(0,3),steps,all:sha(steps.join(''))}};
}
// 新增純閱讀後會留下 gw=null；只把這個「無等待」表示法統一，不刪任何有值的狀態。
function state(r){const n=structuredClone(r.G);if(n.gw==null)delete n.gw;return n}
function normalizeLogs(rows,isNew,reading){
 const logs=[];let titles=0,prompts=0;
 for(const l of rows.flatMap(r=>r.logs)){
  if(isNew&&reading&&l.c==='sys'&&l.i&&l.h==='準備好了，再按「繼續往前」。'){prompts++;continue}
  if(isNew&&l.c==='hd'&&l.h===l.title){titles++;if(l.ev)continue;logs.push([l.name+l.h.slice(l.name.length+2),l.c,l.i]);continue}
  logs.push([l.h,l.c,l.i]);
 }
 return {logs,titles,prompts};
}
function compareRows(cs,a,b,{oldHeaders=false}={}){
 const A=a.rows,B=b.rows,proof=[];let j=0,added=0;
 for(let i=0;i<A.length;i++,j++){
  const old=A[i],start=j,cur=B[j];assert.ok(cur,`第 ${cs.id} 組新版缺少第 ${i} 步`);
  assert.deepEqual([cur.node,cur.phase,cur.action],[old.node,old.phase,old.action],`第 ${cs.id} 組第 ${i} 步決策改變`);
  let end=cur,group=[cur],reading=false;
  if(cur.G.phase==='gw'&&old.G.phase!=='gw'){
   assert.equal(cur.G.ground.length,0,'新增等待只能是空地閱讀');assert.equal(cur.G.gw.reading,1);
   assert.ok(cur.G.gw.resume,'必須保留原檢定與投票暫存');
   end=B[++j];assert.ok(end,'缺少閱讀確認步驟');
   assert.deepEqual([end.phase,end.action,end.reading],['gw','離開掉落物',true],'新增步驟只能是閱讀確認');
   group.push(end);reading=true;added++;
  }
  assert.deepEqual(state(end),state(old),`第 ${cs.id} 組第 ${i} 步遊戲狀態不同`);
  assert.equal(end.rng,old.rng,`第 ${cs.id} 組第 ${i} 步亂數狀態不同`);
  assert.deepEqual(end.ch,old.ch,`第 ${cs.id} 組第 ${i} 步選項不同`);
  const ol=normalizeLogs([old],oldHeaders,false),nl=normalizeLogs(group,true,reading);
  assert.equal(nl.prompts,reading?1:0);assert.deepEqual(nl.logs,ol.logs,`第 ${cs.id} 組第 ${i} 步非標題敘述不同`);
  proof.push({舊步:i,新步:[start,j],舊雜湊:a.record.steps[i],新雜湊:b.record.steps.slice(start,j+1),閱讀確認:reading,標題數:nl.titles,閱讀提示數:nl.prompts,
   狀態雜湊:[sha(state(old)),sha(state(end))],選項雜湊:[sha(old.ch),sha(end.ch)],敘述雜湊:[sha(ol.logs),sha(nl.logs)],亂數狀態:[old.rng,end.rng]});
 }
 assert.equal(j,B.length,'新版有未解釋的尾端步驟');assert.equal(B.length,A.length+added);
 assert.deepEqual([b.record.status,b.record.result,b.record.errors],[a.record.status,a.record.result,a.record.errors],'結局或錯誤改變');
 return {id:cs.id,刪除前總雜湊:a.record.all,刪除後總雜湊:b.record.all,刪除前逐步雜湊:a.record.steps,刪除後逐步雜湊:b.record.steps,閱讀確認數:added,逐步證明:proof};
}
async function diff({oldHtml,newHtml,base,only}){
 const ver=p=>JSON.parse(fs.readFileSync(p,'utf8').match(/const ZC_VER=(\{[^\n]+?\});/)[1]).v;
 const ov=ver(oldHtml),nv=ver(newHtml);let kind='reading-pace',oldHeaders=false;if(ov==='0.76.1')assert.equal(nv,'0.76.2','新版限定 v0.76.2');else{assert.equal(ov,'0.76.2','舊版限定 v0.76.1 或 v0.76.2');assert.equal(nv,'0.76.3','新版限定 v0.76.3');kind='reading-split';oldHeaders=true}
 const oldBase=JSON.parse(fs.readFileSync(base,'utf8')).紀錄,rows=[],records=[];
 for(const cs of R.cases().filter(c=>!only||only.includes(c.id))){
  const a=await capture(cs,oldHtml),b=await capture(cs,newHtml);
  const expected=oldBase.find(r=>r.id===cs.id);assert.ok(expected);assert.deepEqual(a.record,expected,'舊版與舊基準不符，不能接證明鏈');
  rows.push(compareRows(cs,a,b,{oldHeaders}));records.push(b.record);
 }
 return {evidence:{種類:kind,適用版本:'v'+nv,舊版本:'v'+ov,新版本:'v'+nv,舊成品SHA256:sha(fs.readFileSync(oldHtml)),新成品SHA256:sha(fs.readFileSync(newHtml)),組:rows,沒有解釋的差異:[]},records};
}
if(require.main===module){
 const args=process.argv.slice(2),arg=k=>args[args.indexOf(k)+1];
 (async()=>{
  assert.ok(args.includes('--old')&&args.includes('--new')&&args.includes('--base'),'必須指定 --old、--new、--base');
  const {evidence,records}=await diff({oldHtml:path.resolve(arg('--old')),newHtml:path.resolve(arg('--new')),base:path.resolve(arg('--base')),only:args.includes('--only')?[+arg('--only')]:undefined});
  if(args.includes('--save-new')){assert.equal(records.length,30,'只有完整 30 組證明通過才能建立新版基準');fs.writeFileSync(arg('--save-new'),JSON.stringify({說明:evidence.新版本+'：主人核可嚴格逐步對照，舊基準封存後由 exploration-reading-diff.cjs 建立。',組數:30,紀錄:records},null,1)+'\n')}
  if(args.includes('--out'))fs.writeFileSync(arg('--out'),JSON.stringify(evidence,null,1)+'\n');
  console.log(JSON.stringify({組數:records.length,舊步數:evidence.組.reduce((s,r)=>s+r.逐步證明.length,0),新增閱讀確認:evidence.組.reduce((s,r)=>s+r.閱讀確認數,0),沒有解釋的差異:evidence.沒有解釋的差異}));
 })().catch(e=>{console.error(e.stack);process.exitCode=1});
}
module.exports={capture,compareRows,diff,normalizeLogs,state,stepHash};
