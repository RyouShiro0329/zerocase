#!/usr/bin/env node
// 重播比對的「差異說明」（Claude 2026-12-01，技術債第 4 步；主人定案：重記重播基準只限差異已逐項解釋清楚的情況）
// 用兩份 index.html（刪除前、刪除後）各跑一次 tools/replay-compare.cjs 的 30 組，逐步比對完整紀錄（動作、遊戲狀態 G、全部敘事文字、畫面選項）。
// 只接受一種差異：畫面選項清單裡少了「--drop-choice 列出的選項代號」，而且那些選項在刪除前是看不到的（visible 為 false）。
// 把那幾筆從刪除前的紀錄拿掉後，每一步重新算出的雜湊必須等於刪除後那一步的雜湊；有任何其他差異就失敗（結束碼 1）。
// 結果寫成 JSON（--out）：每一組刪除前／刪除後的總雜湊、逐步雜湊，以及每個差異步驟拿掉了哪些選項，接得上舊基準與新基準。
// 用法：node tools/replay-diff.cjs --old 舊.html --new 新.html --drop-choice A3c.3,A6b.3 --out 結果.json
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const R=require('./replay-compare.cjs');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const stepHash=r=>sha(JSON.stringify({i:r.i,a:r.a,node:r.node,phase:r.phase})+'\n'+JSON.stringify(r.state)).slice(0,20);

async function diffAll({oldHtml,newHtml,drop}){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-replay-diff-'));
 const out={組:[],沒有解釋的差異:[]};
 try{
  for(const c of R.cases()){
   const a=await R.runCase(c,{html:oldHtml,dumpDir:path.join(tmp,'old')}),b=await R.runCase(c,{html:newHtml,dumpDir:path.join(tmp,'new')});
   const f=`case${String(c.id).padStart(2,'0')}.jsonl`;
   const rd=d=>fs.readFileSync(path.join(tmp,d,f),'utf8').trim().split('\n').map(l=>JSON.parse(l));
   const A=rd('old'),B=rd('new');const row={id:c.id,種子:c.seed,起點:c.startNode,步數:[A.length,B.length],刪除前總雜湊:a.all,刪除後總雜湊:b.all,相同步數:0,差異步驟:[]};
   if(A.length!==B.length)out.沒有解釋的差異.push(`第 ${c.id} 組：步數不同（${A.length}／${B.length}）`);
   for(let i=0;i<Math.min(A.length,B.length);i++){
    if(stepHash(A[i])!==a.steps[i]||stepHash(B[i])!==b.steps[i]){out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：紀錄和雜湊對不上（工具問題）`);continue}
    if(a.steps[i]===b.steps[i]){row.相同步數++;continue}
    const ch=A[i].state&&A[i].state.ch,gone=Array.isArray(ch)?ch.filter(x=>drop.includes(x[0])):[];
    const bad=gone.filter(x=>x[4]!==false);
    if(bad.length)out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：要拿掉的選項 ${bad.map(x=>x[0]).join('、')} 在刪除前是看得到的`);
    const fixed=Object.assign({},A[i],{state:Object.assign({},A[i].state,{ch:Array.isArray(ch)?ch.filter(x=>!drop.includes(x[0])):ch})});
    const h=stepHash(fixed);
    row.差異步驟.push({步:i,刪除前雜湊:a.steps[i],刪除後雜湊:b.steps[i],拿掉看不到的選項:gone.map(x=>({代號:x[0],文字:x[1]})),拿掉後雜湊:h,一致:h===b.steps[i]});
    if(h!==b.steps[i])out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：拿掉 ${drop.join('、')} 之後還是不同`);
   }
   row.刪除前逐步雜湊=a.steps;row.刪除後逐步雜湊=b.steps;out.組.push(row);
  }
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
 return out;
}

if(require.main===module){
 const args=process.argv.slice(2),val=k=>{const i=args.indexOf(k);return i<0?undefined:args[i+1]};
 const oldHtml=val('--old'),newHtml=val('--new'),drop=(val('--drop-choice')||'').split(',').filter(Boolean),outP=val('--out');
 if(!oldHtml||!newHtml){console.error('用法：node tools/replay-diff.cjs --old 舊.html --new 新.html --drop-choice 代號,代號 [--out 結果.json]');process.exit(2)}
 (async()=>{
  const r=await diffAll({oldHtml:path.resolve(oldHtml),newHtml:path.resolve(newHtml),drop});
  const steps=r.組.reduce((s,x)=>s+x.步數[0],0),dif=r.組.flatMap(x=>x.差異步驟.map(d=>`第 ${x.id} 組第 ${d.步} 步：拿掉 ${d.拿掉看不到的選項.map(o=>o.代號+'「'+o.文字+'」').join('、')}`));
  const res={說明:'tools/replay-diff.cjs 產生：刪除前／刪除後各跑一次 30 組重播，逐步比對完整紀錄。只接受「畫面選項清單少了 --drop-choice 列出、刪除前就看不到的選項」，拿掉後每一步的雜湊必須等於刪除後那一步。',
   允許拿掉的選項:drop,組數:r.組.length,總步數:steps,差異步驟數:dif.length,差異清單:dif,沒有解釋的差異:r.沒有解釋的差異,組:r.組};
  if(outP){fs.mkdirSync(path.dirname(path.resolve(outP)),{recursive:true});fs.writeFileSync(outP,JSON.stringify(res,null,1)+'\n')}
  console.log(`${r.組.length} 組、${steps} 步；不同的步驟 ${dif.length} 個${dif.length?'：\n  '+dif.join('\n  '):''}`);
  if(r.沒有解釋的差異.length){console.error('沒有解釋的差異：\n  '+r.沒有解釋的差異.join('\n  '));process.exit(1)}
  console.log('其他差異：沒有（每一步的動作、遊戲狀態、全部敘事文字、看得到的選項都相同）');
 })().catch(e=>{console.error('工具出錯：'+(e&&e.stack||e));process.exit(2)});
}
module.exports={diffAll};
