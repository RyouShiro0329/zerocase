#!/usr/bin/env node
// 重播比對的「差異說明」（Claude 2026-12-01，技術債第 4 步；主人定案：重記重播基準只限差異已逐項解釋清楚的情況）
// 用兩份 index.html（刪除前、刪除後）各跑一次 tools/replay-compare.cjs 的 30 組，逐步比對完整紀錄（動作、遊戲狀態 G、全部敘事文字、畫面選項）。
// 只接受一種差異：畫面選項清單裡少了「--drop-choice 列出的選項代號」，而且那些選項在刪除前是看不到的（visible 為 false）。
// 把那幾筆從刪除前的紀錄拿掉後，每一步重新算出的雜湊必須等於刪除後那一步的雜湊；有任何其他差異就失敗（結束碼 1）。
// 結果寫成 JSON（--out）：每一組刪除前／刪除後的總雜湊、逐步雜湊，以及每個差異步驟拿掉了哪些選項，接得上舊基準與新基準。
// 用法：node tools/replay-diff.cjs --old 舊.html --new 新.html --drop-choice A3c.3,A6b.3 --out 結果.json
// 技術債第 4 步刪除 PR（二）（隨機事件改記代號，主人 2026-12-02 選 A）多了兩種差異說明（--kind）：
//   --kind ev-id     舊紀錄的 G.ev／G.evSeen 是 v0.75.7 的「第幾張」，照 --ev-order（v0.75.7 的 EVPOOL 順序）換成事件代號後，每一步的雜湊必須等於新紀錄。
//   --save-new 路徑   把新的那一邊寫成重播基準的格式（給證明鏈用）。
//   （當時還有 --kind seed 與 --old-legacy-ev-seed／--new-legacy-ev-seed：對照組換回舊的事件子種子。v0.76.0 戰鬥規則改了、對照組第一次對不上，
//    照 docs/RULES.md 三之二第 12 條連同 tools/legacy-ev-seed.cjs 一起刪掉；archive/ 裡當時的證明檔永久保留，tests/replay.test.cjs 照舊檢查接得上。）
// 技術債第 4 步刪除 PR（三）（停用的區域系統，主人 2026-12-02 選 1B：新局不再寫 G.zv、G.zd、G.zc）多了一種：
//   --kind drop-field --drop-field zv,zd,zc   舊紀錄的遊戲狀態 G 拿掉這幾個欄位之後，每一步的雜湊必須等於新紀錄；拿掉前那一步一定真的有這些欄位（記下原本的值）。
// v0.76.0（骰子與連擊規則，搬自 PR #101；主人 2026-12-02 選 A 並收緊）多了一種，**只適用 v0.76.0**（新的一邊必須是 v0.76.0、舊的一邊必須比它舊，其他版本一律拒絕；
// tests/replay.test.cjs 也檢查 archive/chain.json 只能有一段 combat-rule、綁定 v0.76.0，以後不能沿用）：
//   --kind combat-rule   新的一邊在測試機器裡裝記錄鉤子（只記錄、不改任何東西，不算進雜湊），逐步記下實際觸發的規則：
//                        第 2 條「單體連擊鎖定目標」（玩家一招打同一個敵人好幾下的面板）、第 3 條「左右開弓第二下轉移」、第 4 條「敵人連擊合併成一個面板」。
//                        逐步比對：(1) 相同；(2) 只差在被打死的敵人血量是負數（第 2 條「血量照實顯示負數」）：新紀錄裡 G.fight.foes 已經死掉、血量小於 0 的換回 0 後，
//                        雜湊必須等於舊的那一步；(3) 第一個換回 0 之後還是不同的步驟，新版在那一步必須實際記到觸發第 2、3 或 4 條，之後的步驟算連帶不同。
//                        第一個實質差異的那一步沒有記到觸發（例如探索文字不同），或步數不同卻找不到觸發，一律算沒有解釋。逐組列出結果。
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const R=require('./replay-compare.cjs');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const stepHash=r=>sha(JSON.stringify({i:r.i,a:r.a,node:r.node,phase:r.phase})+'\n'+JSON.stringify(r.state)).slice(0,20);

// v0.75.7 的 EVPOOL 順序（--kind ev-id 用；原本放在已刪除的 tools/legacy-ev-seed.cjs）
const EV_ORDER=path.resolve(__dirname,'../tests/baselines/replay/archive/v0.75.7/evpool-order.json');
const legacyOrder=(p=EV_ORDER)=>JSON.parse(fs.readFileSync(p,'utf8')).ids;
const evToId=(st,ids)=>{const G=st&&st.G;if(!G)return {st,ch:null};const ch={};const n=JSON.parse(JSON.stringify(st));
 if(typeof G.ev==='number'){ch.ev=[G.ev,ids[G.ev]];n.G.ev=ids[G.ev]}
 if(Array.isArray(G.evSeen)&&G.evSeen.some(x=>typeof x==='number')){ch.evSeen=[G.evSeen,G.evSeen.map(x=>typeof x==='number'?ids[x]:x)];n.G.evSeen=ch.evSeen[1]}
 return {st:n,ch:Object.keys(ch).length?ch:null}};
const dropFields=(st,fields)=>{const G=st&&st.G;if(!G)return {st,had:null};const had={};const n=JSON.parse(JSON.stringify(st));for(const f of fields)if(Object.prototype.hasOwnProperty.call(G,f)){had[f]=G[f];delete n.G[f]}return {st:n,had:Object.keys(had).length?had:null}};
async function diffAll({oldHtml,newHtml,drop,kind='drop',evOrder,fields=[],only}){
 if(kind==='combat-rule')return combatRuleDiff({oldHtml,newHtml,only});
 if(kind==='seed')throw new Error('--kind seed 已在 v0.76.0 隨對照組工具一起刪掉（docs/RULES.md 三之二第 12 條）');
 const ids=kind==='ev-id'?legacyOrder(evOrder):null;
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

// --kind combat-rule（只適用 v0.76.0）
const CR_VER='0.76.0';
const htmlVer=p=>{const m=fs.readFileSync(p,'utf8').match(/const ZC_VER=\{"v": "([^"]+)"/);return m?m[1]:null};
const verCmp=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<3;i++)if((x[i]||0)!==(y[i]||0))return (x[i]||0)-(y[i]||0);return 0};
// 記錄鉤子：包住 dice、attack，只記錄、原樣呼叫原本的函式（v0.76.0 的面板標題格式：玩家鎖定連擊「（N 連擊／連發）　→　」、敵人連擊「（N 連擊）　→　」且 quick）
const CR_HOOK=`(()=>{const C=globalThis.__CR={ev:[],dualR:null};const D0=dice;
 dice=async function(spec){try{const l=String(spec&&spec.label||''),n=(spec&&spec.dice||[]).length;
  if(!spec.quick&&n>1&&/（\\d+ (連擊|連發)）　→　/.test(l))C.ev.push({條:2,規則:'單體連擊鎖定目標',面板:l});
  else if(spec.quick&&n>1&&/（\\d+ 連擊）　→　/.test(l))C.ev.push({條:4,規則:'敵人連擊合併成一個面板',面板:l});}catch(e){}
  return D0.apply(this,arguments)};
 const A0=attack;attack=async function(p,h,sk,ti){if(p&&p.dual){if(h==='R')C.dualR=ti;else if(h==='L'&&ti!==C.dualR)C.ev.push({條:3,規則:'左右開弓第二下轉移',從:C.dualR,到:ti})}return A0.apply(this,arguments)};
})()`;
const CR_PROBE=`(()=>{const C=globalThis.__CR;const e=C.ev;C.ev=[];return JSON.stringify(e)})()`;
// 新紀錄裡已經死掉、血量小於 0 的敵人換回 0（舊版死亡時血量歸 0）
const negToZero=rec=>{const n=JSON.parse(JSON.stringify(rec)),F=n.state&&n.state.G&&n.state.G.fight,neg=[];
 if(F&&Array.isArray(F.foes))for(const f of F.foes)if(f&&f.dead&&typeof f.hp==='number'&&f.hp<0){neg.push({敵人:f.n,血量:f.hp});f.hp=0}
 return {rec:n,neg}};
function checkCrVersions(oldHtml,newHtml){
 const nv=htmlVer(newHtml),ov=htmlVer(oldHtml);
 if(nv!==CR_VER)throw new Error(`--kind combat-rule 只適用 v${CR_VER}：新的一邊是 v${nv}。以後的戰鬥規則改動要另外跟主人定差異說明方式，不能沿用`);
 if(!ov||verCmp(ov,CR_VER)>=0)throw new Error(`--kind combat-rule 的舊的一邊必須比 v${CR_VER} 舊：現在是 v${ov}`);
 return {ov,nv}}
async function combatRuleDiff({oldHtml,newHtml,only}){
 const {ov,nv}=checkCrVersions(oldHtml,newHtml);
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-replay-cr-'));
 const out={舊版本:'v'+ov,新版本:'v'+nv,組:[],沒有解釋的差異:[]};
 try{
  for(const c of R.cases().filter(c=>!only||only.includes(c.id))){
   const a=await R.runCase(c,{html:oldHtml,dumpDir:path.join(tmp,'old')});
   const b=await R.runCase(c,{html:newHtml,dumpDir:path.join(tmp,'new'),onReady:async run=>{await run(CR_HOOK)},probe:CR_PROBE});
   const f=`case${String(c.id).padStart(2,'0')}.jsonl`;
   const rd=d=>fs.readFileSync(path.join(tmp,d,f),'utf8').trim().split('\n').map(l=>JSON.parse(l));
   const A=rd('old'),B=rd('new'),P=b.probes.map(x=>JSON.parse(x));
   for(let i=0;i<A.length;i++)if(stepHash(A[i])!==a.steps[i])out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：舊紀錄和雜湊對不上（工具問題）`);
   for(let i=0;i<B.length;i++)if(stepHash(B[i])!==b.steps[i])out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：新紀錄和雜湊對不上（工具問題）`);
   const row={id:c.id,種子:c.seed,起點:c.startNode,步數:[A.length,B.length],刪除前總雜湊:a.all,刪除後總雜湊:b.all,相同步數:0,負血量步驟:[],第一個規則差異:null,
    觸發次數:P.flat().reduce((m,e)=>(m[e.規則]=(m[e.規則]||0)+1,m),{})};
   const n=Math.min(A.length,B.length);let i=0;
   for(;i<n;i++){
    if(a.steps[i]===b.steps[i]){row.相同步數++;continue}
    const {rec,neg}=negToZero(B[i]),h=stepHash(rec);
    if(neg.length&&h===a.steps[i]){row.負血量步驟.push({步:i,刪除前雜湊:a.steps[i],刪除後雜湊:b.steps[i],負血量:neg,換回0後雜湊:h,一致:true});continue}
    const ev=P[i]||[];
    row.第一個規則差異={步:i,動作:B[i].a,節點:B[i].node,畫面:B[i].phase,觸發:ev,之後連帶不同的步數:[A.length-i,B.length-i]};
    if(!ev.length)out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：負血量換回 0 之後還是不同，新版在這一步沒有實際觸發第 2、3、4 條（動作 ${JSON.stringify(B[i].a)}、節點 ${B[i].node}）`);
    break}
   if(i===n&&A.length!==B.length)out.沒有解釋的差異.push(`第 ${c.id} 組：前 ${n} 步都解釋得了，但步數不同（${A.length}／${B.length}）`);
   row.結果=row.第一個規則差異?`第 ${row.第一個規則差異.步} 步開始實質不同`:row.負血量步驟.length?'只差在死掉的敵人血量是負數':'完全相同';
   row.刪除前逐步雜湊=a.steps;row.刪除後逐步雜湊=b.steps;row._new=Object.assign({},b);delete row._new.probes;out.組.push(row);
  }
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
 return out;
}

if(require.main===module){
 const args=process.argv.slice(2),val=k=>{const i=args.indexOf(k);return i<0?undefined:args[i+1]};
 const oldHtml=val('--old'),newHtml=val('--new'),drop=(val('--drop-choice')||'').split(',').filter(Boolean),outP=val('--out');
 const kind=val('--kind')||'drop',fields=(val('--drop-field')||'').split(',').filter(Boolean),evOrder=val('--ev-order'),saveNew=val('--save-new');
 if(kind==='seed'||args.includes('--old-legacy-ev-seed')||args.includes('--new-legacy-ev-seed')){console.error('--kind seed 與 --old-legacy-ev-seed／--new-legacy-ev-seed 已在 v0.76.0 刪掉（docs/RULES.md 三之二第 12 條）');process.exit(2)}
 if(!oldHtml||!newHtml){console.error('用法：node tools/replay-diff.cjs --old 舊.html --new 新.html --drop-choice 代號,代號 [--out 結果.json]');process.exit(2)}
 (async()=>{
  if(kind==='drop-field'&&!fields.length){console.error('用法：node tools/replay-diff.cjs --kind drop-field --drop-field zv,zd,zc --old 舊.html --new 新.html [--out 結果.json] [--save-new 路徑]');process.exit(2)}
  if(kind==='combat-rule'){try{checkCrVersions(path.resolve(oldHtml),path.resolve(newHtml))}catch(e){console.error(e.message);process.exit(2)}}
  const r=await diffAll({oldHtml:path.resolve(oldHtml),newHtml:path.resolve(newHtml),drop,kind,evOrder,fields});
  const news=r.組.map(x=>{const b=x._new;delete x._new;return b});
  if(saveNew){fs.mkdirSync(path.dirname(path.resolve(saveNew)),{recursive:true});fs.writeFileSync(saveNew,JSON.stringify({說明:'tools/replay-diff.cjs --save-new 產生（證明鏈中間的一段，請勿手改）：新的那一邊的 30 組重播紀錄，格式同 replay.json。',組數:news.length,紀錄:news},null,1)+'\n')}
  const steps=r.組.reduce((s,x)=>s+x.步數[0],0);
  const dif=kind==='combat-rule'?r.組.map(x=>`第 ${x.id} 組（${x.起點}）：${x.結果}${x.負血量步驟.length?`；只差負血量 ${x.負血量步驟.length} 步`:''}${x.第一個規則差異?`；第 ${x.第一個規則差異.步} 步觸發 ${x.第一個規則差異.觸發.map(e=>'第'+e.條+'條「'+e.規則+'」'+(e.面板?e.面板:'')).join('、')||'（沒有）'}，之後連帶不同 ${x.第一個規則差異.之後連帶不同的步數.join('／')} 步`:''}`)
   :kind==='seed'?r.組.filter(x=>x.子種子).map(x=>`第 ${x.id} 組：前 ${x.相同步數} 步相同；第 ${x.子種子.第一個不同的步驟} 步在事件 ${x.子種子.事件}（節點 ${x.子種子.做選擇時的節點}）裡做選擇「${String(x.子種子.這一步的動作).slice(0,30)}」開始不同，之後連帶不同 ${x.子種子.之後連帶不同的步數.join('／')} 步`)
   :kind==='drop-field'?r.組.flatMap(x=>x.差異步驟.map(d=>`第 ${x.id} 組第 ${d.步} 步：G 拿掉 ${d.拿掉的欄位?Object.entries(d.拿掉的欄位).map(([k,v])=>k+'='+JSON.stringify(v)).join('、'):'（沒有可拿掉的欄位）'}`))
   :kind==='ev-id'?r.組.flatMap(x=>x.差異步驟.map(d=>`第 ${x.id} 組第 ${d.步} 步：${d.換成代號?Object.entries(d.換成代號).map(([k,v])=>k+' '+JSON.stringify(v[0])+'→'+JSON.stringify(v[1])).join('；'):'（沒有可換的編號）'}`))
   :r.組.flatMap(x=>x.差異步驟.map(d=>`第 ${x.id} 組第 ${d.步} 步：拿掉 ${d.拿掉看不到的選項.map(o=>o.代號+'「'+o.文字+'」').join('、')}`));
  const DESC={drop:'tools/replay-diff.cjs 產生：刪除前／刪除後各跑一次 30 組重播，逐步比對完整紀錄。只接受「畫面選項清單少了 --drop-choice 列出、刪除前就看不到的選項」，拿掉後每一步的雜湊必須等於刪除後那一步。',
   'drop-field':'tools/replay-diff.cjs --kind drop-field 產生：刪除前／刪除後各跑一次 30 組重播，逐步比對完整紀錄。只接受「刪除前那一步的遊戲狀態 G 多了 --drop-field 列出的欄位」：拿掉這些欄位後每一步的雜湊必須等於刪除後那一步（動作、其他遊戲狀態、全部敘事文字、畫面選項都相同）。',
   'ev-id':'tools/replay-diff.cjs --kind ev-id 產生：舊的一邊（「刪除前」欄位）是 v0.75.7，新的一邊（「刪除後」欄位）是事件改記代號後的遊戲（當時用對照組跑：事件的子種子換回 v0.75.7 的第幾張）。只接受「G.ev／G.evSeen 從第幾張變成事件代號」：照 v0.75.7 的 EVPOOL 順序（--ev-order）換成代號後，每一步的雜湊（動作、遊戲狀態、全部敘事文字、畫面選項）必須等於新的那一步。',
   'combat-rule':'tools/replay-diff.cjs --kind combat-rule 產生（只適用 v0.76.0）：舊的一邊（「刪除前」欄位）是 v0.75.11，新的一邊（「刪除後」欄位）是 v0.76.0（骰子與連擊規則）。新的一邊在測試機器裡裝記錄鉤子，逐步記下實際觸發的第 2 條（單體連擊鎖定目標）、第 3 條（左右開弓第二下轉移）、第 4 條（敵人連擊合併成一個面板）。每一步：相同；或只差在死掉的敵人血量是負數（換回 0 後雜湊等於舊的那一步）；第一個換回 0 之後還是不同的步驟，新版在那一步必須實際記到觸發，之後算連帶不同。'};
  const res={說明:DESC[kind],種類:kind,...(kind==='combat-rule'?{適用版本:'v'+CR_VER,舊版本:r.舊版本,新版本:r.新版本}:{}),
   允許拿掉的選項:drop,允許拿掉的欄位:fields,組數:r.組.length,總步數:steps,差異步驟數:dif.length,差異清單:dif,沒有解釋的差異:r.沒有解釋的差異,組:r.組};
  if(outP){fs.mkdirSync(path.dirname(path.resolve(outP)),{recursive:true});fs.writeFileSync(outP,JSON.stringify(res,null,1)+'\n')}
  console.log(`${r.組.length} 組、${steps} 步；不同的步驟 ${dif.length} 個${dif.length?'：\n  '+dif.join('\n  '):''}`);
  if(r.沒有解釋的差異.length){console.error('沒有解釋的差異：\n  '+r.沒有解釋的差異.join('\n  '));process.exit(1)}
  console.log(kind==='combat-rule'?'其他差異：沒有（每一組都只差負血量，或第一個實質差異的那一步新版實際觸發了第 2、3、4 條）':kind==='seed'?'其他差異：沒有（每一組在第一次在事件裡做選擇之前逐步相同，第一個不同的步驟都是在事件裡做選擇）':'其他差異：沒有（每一步的動作、遊戲狀態、全部敘事文字、看得到的選項都相同）');
 })().catch(e=>{console.error('工具出錯：'+(e&&e.stack||e));process.exit(2)});
}
module.exports={diffAll,combatRuleDiff,checkCrVersions,CR_VER};
