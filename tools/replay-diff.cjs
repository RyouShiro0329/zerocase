#!/usr/bin/env node
// 重播比對的「差異說明」（Claude 2026-12-01，技術債第 4 步；主人定案：重記重播基準只限差異已逐項解釋清楚的情況）
// 用兩份 index.html（刪除前、刪除後）各跑一次 tools/replay-compare.cjs 的 30 組，逐步比對完整紀錄（動作、遊戲狀態 G、全部敘事文字、畫面選項）。
// 只接受一種差異：畫面選項清單裡少了「--drop-choice 列出的選項代號」，而且那些選項在刪除前是看不到的（visible 為 false）。
// 把那幾筆從刪除前的紀錄拿掉後，每一步重新算出的雜湊必須等於刪除後那一步的雜湊；有任何其他差異就失敗（結束碼 1）。
// 結果寫成 JSON（--out）：每一組刪除前／刪除後的總雜湊、逐步雜湊，以及每個差異步驟拿掉了哪些選項，接得上舊基準與新基準。
// 用法：node tools/replay-diff.cjs --old 舊.html --new 新.html --drop-choice A3c.3,A6b.3 --out 結果.json
// 技術債第 4 步刪除 PR（二）（隨機事件改記代號，主人 2026-12-02 選 A）多了兩種差異說明（--kind）：
//   --kind ev-id     舊紀錄的 G.ev／G.evSeen 是 v0.75.7 的「第幾張」，照 --ev-order（v0.75.7 的 EVPOOL 順序）換成事件代號後，每一步的雜湊必須等於新紀錄。
//                    搭配 --new-legacy-ev-seed：新的那一邊跑「對照組」（事件的子種子換回舊的第幾張，tools/legacy-ev-seed.cjs，只在測試機器裡）。
//   --kind seed      新舊兩邊是同一份 index.html，舊的那一邊是對照組（--old-legacy-ev-seed），新的那一邊照正式規則（子種子用事件代號）。
//                    每一組在「第一次在事件裡做選擇」之前必須逐步相同；第一個不同的步驟，前一步一定是在事件裡（G.ev 不是空的）做的選擇，
//                    之後的步驟是連帶不同（擲骰結果不同，後面整局都跟著變），逐組列出。其他任何差異都算沒有解釋。
//   --save-new 路徑   把新的那一邊寫成重播基準的格式（給證明鏈用，例如對照組的紀錄）。
// 技術債第 4 步刪除 PR（三）（停用的區域系統，主人 2026-12-02 選 1B：新局不再寫 G.zv、G.zd、G.zc）多了一種：
//   --kind drop-field --drop-field zv,zd,zc   舊紀錄的遊戲狀態 G 拿掉這幾個欄位之後，每一步的雜湊必須等於新紀錄；拿掉前那一步一定真的有這些欄位（記下原本的值）。
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const R=require('./replay-compare.cjs');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const stepHash=r=>sha(JSON.stringify({i:r.i,a:r.a,node:r.node,phase:r.phase})+'\n'+JSON.stringify(r.state)).slice(0,20);

const LE=require('./legacy-ev-seed.cjs');
const evToId=(st,ids)=>{const G=st&&st.G;if(!G)return {st,ch:null};const ch={};const n=JSON.parse(JSON.stringify(st));
 if(typeof G.ev==='number'){ch.ev=[G.ev,ids[G.ev]];n.G.ev=ids[G.ev]}
 if(Array.isArray(G.evSeen)&&G.evSeen.some(x=>typeof x==='number')){ch.evSeen=[G.evSeen,G.evSeen.map(x=>typeof x==='number'?ids[x]:x)];n.G.evSeen=ch.evSeen[1]}
 return {st:n,ch:Object.keys(ch).length?ch:null}};
const dropFields=(st,fields)=>{const G=st&&st.G;if(!G)return {st,had:null};const had={};const n=JSON.parse(JSON.stringify(st));for(const f of fields)if(Object.prototype.hasOwnProperty.call(G,f)){had[f]=G[f];delete n.G[f]}return {st:n,had:Object.keys(had).length?had:null}};
async function diffAll({oldHtml,newHtml,drop,kind='drop',evOrder,oldLegacy,newLegacy,fields=[]}){
 if(kind==='seed')return seedDiff({html:newHtml});
 const ids=kind==='ev-id'?LE.legacyOrder(evOrder):null;
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-replay-diff-'));
 const out={組:[],沒有解釋的差異:[]};
 try{
  for(const c of R.cases()){
   const a=await R.runCase(c,{html:oldHtml,dumpDir:path.join(tmp,'old'),onReady:oldLegacy?LE.onReadyFor(LE.legacyOrder(evOrder)):undefined}),b=await R.runCase(c,{html:newHtml,dumpDir:path.join(tmp,'new'),onReady:newLegacy?LE.onReadyFor(LE.legacyOrder(evOrder)):undefined});
   const f=`case${String(c.id).padStart(2,'0')}.jsonl`;
   const rd=d=>fs.readFileSync(path.join(tmp,d,f),'utf8').trim().split('\n').map(l=>JSON.parse(l));
   const A=rd('old'),B=rd('new');const row={id:c.id,種子:c.seed,起點:c.startNode,步數:[A.length,B.length],刪除前總雜湊:a.all,刪除後總雜湊:b.all,相同步數:0,差異步驟:[]};
   if(A.length!==B.length)out.沒有解釋的差異.push(`第 ${c.id} 組：步數不同（${A.length}／${B.length}）`);
   for(let i=0;i<Math.min(A.length,B.length);i++){
    if(stepHash(A[i])!==a.steps[i]||stepHash(B[i])!==b.steps[i]){out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：紀錄和雜湊對不上（工具問題）`);continue}
    if(a.steps[i]===b.steps[i]){row.相同步數++;continue}
    if(kind==='drop-field'){const {st,had}=dropFields(A[i].state,fields);const h=stepHash(Object.assign({},A[i],{state:st}));
     row.差異步驟.push({步:i,刪除前雜湊:a.steps[i],刪除後雜湊:b.steps[i],拿掉的欄位:had,拿掉後雜湊:h,一致:h===b.steps[i]});
     if(!had)out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：舊紀錄沒有 ${fields.join('、')}，卻和新紀錄不同`);
     else if(h!==b.steps[i])out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：拿掉 ${fields.join('、')} 之後還是不同`);continue}
    if(kind==='ev-id'){const {st,ch}=evToId(A[i].state,ids);const h=stepHash(Object.assign({},A[i],{state:st}));
     row.差異步驟.push({步:i,刪除前雜湊:a.steps[i],刪除後雜湊:b.steps[i],換成代號:ch,換成代號後雜湊:h,一致:h===b.steps[i]});
     if(!ch)out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：沒有用編號記的事件，卻和新紀錄不同`);
     else if(h!==b.steps[i])out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：事件編號換成代號之後還是不同`);continue}
    const ch=A[i].state&&A[i].state.ch,gone=Array.isArray(ch)?ch.filter(x=>drop.includes(x[0])):[];
    const bad=gone.filter(x=>x[4]!==false);
    if(bad.length)out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：要拿掉的選項 ${bad.map(x=>x[0]).join('、')} 在刪除前是看得到的`);
    const fixed=Object.assign({},A[i],{state:Object.assign({},A[i].state,{ch:Array.isArray(ch)?ch.filter(x=>!drop.includes(x[0])):ch})});
    const h=stepHash(fixed);
    row.差異步驟.push({步:i,刪除前雜湊:a.steps[i],刪除後雜湊:b.steps[i],拿掉看不到的選項:gone.map(x=>({代號:x[0],文字:x[1]})),拿掉後雜湊:h,一致:h===b.steps[i]});
    if(h!==b.steps[i])out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：拿掉 ${drop.join('、')} 之後還是不同`);
   }
   row.刪除前逐步雜湊=a.steps;row.刪除後逐步雜湊=b.steps;row._new=b;out.組.push(row);
  }
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
 return out;
}

// --kind seed：同一份 index.html，對照組（舊子種子）對正式版（事件代號子種子）
async function seedDiff({html}){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-replay-seed-'));
 const out={組:[],沒有解釋的差異:[]};
 try{
  for(const c of R.cases()){
   const a=await R.runCase(c,{html,dumpDir:path.join(tmp,'old'),onReady:LE.onReadyFor(LE.legacyOrder())}),b=await R.runCase(c,{html,dumpDir:path.join(tmp,'new')});
   const f=`case${String(c.id).padStart(2,'0')}.jsonl`;
   const rd=d=>fs.readFileSync(path.join(tmp,d,f),'utf8').trim().split('\n').map(l=>JSON.parse(l));
   const A=rd('old'),B=rd('new');
   for(let i=0;i<A.length;i++)if(stepHash(A[i])!==a.steps[i])out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：對照組紀錄和雜湊對不上（工具問題）`);
   for(let i=0;i<B.length;i++)if(stepHash(B[i])!==b.steps[i])out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：正式版紀錄和雜湊對不上（工具問題）`);
   const n=Math.min(A.length,B.length);let k=0;while(k<n&&a.steps[k]===b.steps[k])k++;
   const row={id:c.id,種子:c.seed,起點:c.startNode,步數:[A.length,B.length],刪除前總雜湊:a.all,刪除後總雜湊:b.all,相同步數:k,差異步驟:[],子種子:null};
   if(a.all!==b.all){
    if(k===0){out.沒有解釋的差異.push(`第 ${c.id} 組：第 0 步就不同（還沒做任何選擇）`)}
    else{
     // 每一步的紀錄＝這一步的動作（phase、node 是做動作時的畫面）＋做完之後的遊戲狀態。
     // 子種子在選項畫面做選擇（或推派檢定）時設定：第一個不同的步驟 k 必須是「做完第 k−1 步時人在事件裡（G.ev 不是空的），第 k 步在選項畫面做選擇」。
     const prev=A[k-1],G=prev.state&&prev.state.G,evId=G&&G.ev!=null?G.ev:null;
     row.子種子={第一個不同的步驟:k,事件:evId,做選擇時的節點:A[k].node,畫面:A[k].phase,這一步的動作:A[k].a,之後連帶不同的步數:[A.length-k,B.length-k]};
     row.子種子.在事件裡做選擇=evId!=null&&['node','roller'].includes(A[k].phase);
     if(!row.子種子.在事件裡做選擇)out.沒有解釋的差異.push(`第 ${c.id} 組第 ${k} 步：第一個不同的步驟不是在事件裡做選擇（事件 ${evId}、畫面 ${A[k].phase}、動作 ${JSON.stringify(A[k].a)}）`)}
   }
   row.刪除前逐步雜湊=a.steps;row.刪除後逐步雜湊=b.steps;row._new=b;out.組.push(row);
  }
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
 return out;
}

if(require.main===module){
 const args=process.argv.slice(2),val=k=>{const i=args.indexOf(k);return i<0?undefined:args[i+1]};
 const oldHtml=val('--old'),newHtml=val('--new'),drop=(val('--drop-choice')||'').split(',').filter(Boolean),outP=val('--out');
 const kind=val('--kind')||'drop',fields=(val('--drop-field')||'').split(',').filter(Boolean),evOrder=val('--ev-order'),saveNew=val('--save-new'),oldLegacy=args.includes('--old-legacy-ev-seed'),newLegacy=args.includes('--new-legacy-ev-seed');
 if(kind==='seed'&&!newHtml){console.error('用法：node tools/replay-diff.cjs --kind seed --new 同一份.html [--out 結果.json]');process.exit(2)}
 if(kind!=='seed'&&(!oldHtml||!newHtml)){console.error('用法：node tools/replay-diff.cjs --old 舊.html --new 新.html --drop-choice 代號,代號 [--out 結果.json]');process.exit(2)}
 (async()=>{
  if(kind==='drop-field'&&!fields.length){console.error('用法：node tools/replay-diff.cjs --kind drop-field --drop-field zv,zd,zc --old 舊.html --new 新.html [--out 結果.json] [--save-new 路徑]');process.exit(2)}
  const r=await diffAll({oldHtml:oldHtml&&path.resolve(oldHtml),newHtml:path.resolve(newHtml),drop,kind,evOrder,oldLegacy,newLegacy,fields});
  const news=r.組.map(x=>{const b=x._new;delete x._new;return b});
  if(saveNew){fs.mkdirSync(path.dirname(path.resolve(saveNew)),{recursive:true});fs.writeFileSync(saveNew,JSON.stringify({說明:'tools/replay-diff.cjs --save-new 產生（證明鏈中間的一段，請勿手改）：'+(newLegacy?'對照組（事件的子種子換回 v0.75.7 的第幾張，tools/legacy-ev-seed.cjs，只在測試機器裡）':'新的那一邊')+'的 30 組重播紀錄，格式同 replay.json。',組數:news.length,紀錄:news},null,1)+'\n')}
  const steps=r.組.reduce((s,x)=>s+x.步數[0],0);
  const dif=kind==='seed'?r.組.filter(x=>x.子種子).map(x=>`第 ${x.id} 組：前 ${x.相同步數} 步相同；第 ${x.子種子.第一個不同的步驟} 步在事件 ${x.子種子.事件}（節點 ${x.子種子.做選擇時的節點}）裡做選擇「${String(x.子種子.這一步的動作).slice(0,30)}」開始不同，之後連帶不同 ${x.子種子.之後連帶不同的步數.join('／')} 步`)
   :kind==='drop-field'?r.組.flatMap(x=>x.差異步驟.map(d=>`第 ${x.id} 組第 ${d.步} 步：G 拿掉 ${d.拿掉的欄位?Object.entries(d.拿掉的欄位).map(([k,v])=>k+'='+JSON.stringify(v)).join('、'):'（沒有可拿掉的欄位）'}`))
   :kind==='ev-id'?r.組.flatMap(x=>x.差異步驟.map(d=>`第 ${x.id} 組第 ${d.步} 步：${d.換成代號?Object.entries(d.換成代號).map(([k,v])=>k+' '+JSON.stringify(v[0])+'→'+JSON.stringify(v[1])).join('；'):'（沒有可換的編號）'}`))
   :r.組.flatMap(x=>x.差異步驟.map(d=>`第 ${x.id} 組第 ${d.步} 步：拿掉 ${d.拿掉看不到的選項.map(o=>o.代號+'「'+o.文字+'」').join('、')}`));
  const DESC={drop:'tools/replay-diff.cjs 產生：刪除前／刪除後各跑一次 30 組重播，逐步比對完整紀錄。只接受「畫面選項清單少了 --drop-choice 列出、刪除前就看不到的選項」，拿掉後每一步的雜湊必須等於刪除後那一步。',
   'drop-field':'tools/replay-diff.cjs --kind drop-field 產生：刪除前／刪除後各跑一次 30 組重播，逐步比對完整紀錄。只接受「刪除前那一步的遊戲狀態 G 多了 --drop-field 列出的欄位」：拿掉這些欄位後每一步的雜湊必須等於刪除後那一步（動作、其他遊戲狀態、全部敘事文字、畫面選項都相同）。',
   'ev-id':'tools/replay-diff.cjs --kind ev-id 產生：舊的一邊（「刪除前」欄位）是 v0.75.7，新的一邊（「刪除後」欄位）是事件改記代號後的遊戲'+(newLegacy?'，用對照組跑（事件的子種子換回 v0.75.7 的第幾張，只在測試機器裡，tools/legacy-ev-seed.cjs）':'')+'。只接受「G.ev／G.evSeen 從第幾張變成事件代號」：照 v0.75.7 的 EVPOOL 順序（--ev-order）換成代號後，每一步的雜湊（動作、遊戲狀態、全部敘事文字、畫面選項）必須等於新的那一步。',
   seed:'tools/replay-diff.cjs --kind seed 產生：同一份 index.html 跑兩次。舊的一邊（「刪除前」欄位）是對照組（事件的子種子換回 v0.75.7 的第幾張），新的一邊（「刪除後」欄位）照正式規則（子種子用事件代號）。每一組在第一次在事件裡做選擇之前必須逐步相同；第一個不同的步驟一定是「人在事件裡（做完前一步時 G.ev 不是空的），在選項畫面做選擇」那一步（子種子就是在這時用事件代號或第幾張設定的，擲骰結果因此不同），之後整局連帶不同。'};
  const res={說明:DESC[kind],種類:kind,
   允許拿掉的選項:drop,允許拿掉的欄位:fields,組數:r.組.length,總步數:steps,差異步驟數:dif.length,差異清單:dif,沒有解釋的差異:r.沒有解釋的差異,組:r.組};
  if(outP){fs.mkdirSync(path.dirname(path.resolve(outP)),{recursive:true});fs.writeFileSync(outP,JSON.stringify(res,null,1)+'\n')}
  console.log(`${r.組.length} 組、${steps} 步；不同的步驟 ${dif.length} 個${dif.length?'：\n  '+dif.join('\n  '):''}`);
  if(r.沒有解釋的差異.length){console.error('沒有解釋的差異：\n  '+r.沒有解釋的差異.join('\n  '));process.exit(1)}
  console.log(kind==='seed'?'其他差異：沒有（每一組在第一次在事件裡做選擇之前逐步相同，第一個不同的步驟都是在事件裡做選擇）':'其他差異：沒有（每一步的動作、遊戲狀態、全部敘事文字、看得到的選項都相同）');
 })().catch(e=>{console.error('工具出錯：'+(e&&e.stack||e));process.exit(2)});
}
module.exports={diffAll};
