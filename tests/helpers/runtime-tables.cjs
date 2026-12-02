// 遊戲進行中不准寫共用劇情資料（Claude 2026-12-02，主人選定的自動檢查第 1 項；docs/RULES.md 三之二第 2 條）
// 照重播基準（tools/replay-compare.cjs）的 30 組一模一樣跑一次，開局後、每一局跑完，把共用資料表和剛載入時逐項比對。
// 有差異時把那一局重跑一次、每一步都比，找出第一個出現差異的步驟和路徑。
// 只讀遊戲、不改遊戲。
const {simulate}=require('./deep-sim.cjs');
const {load}=require('./game-vm.cjs');
const {TABLES,fp}=require('./content-vm.cjs');
const R=require('../../tools/replay-compare.cjs');

// 要比對的表：
//  1. 內容快照的資料表（tests/helpers/content-vm.cjs 的 TABLES：N、EVPOOL、LV、END、ROUTE、XPL、ITEMS、WEAP、FOES 等）。
//     新增資料表時加進那份清單，內容快照、跨檔案棘輪、同檔案補丁計數、這項檢查會一起涵蓋。
//  2. EXTRA：快照沒有收、但也是每一局共用的資料（以後有需要就加在這裡）。
// 為什麼是這些表：它們是每一局、每位玩家共用的同一份資料。遊戲中寫進去的話，多人時每台電腦各自的副本會不一樣（不同步）；
// 不重新整理頁面就開新局時，上一局的改動會帶到下一局（等於跨局記憶）。這一局要記的狀態一律放存檔 G。
// 不比的：G、LOG 等這一局的狀態，以及畫面、音效的執行狀態（配樂 BGM_MIX、舞台演出 STGV、槍擊特效 GUN_VFX 等），它們本來就會變、不是劇情資料。
const EXTRA=[];
const tableList=()=>[...TABLES,...EXTRA];

async function fpAll(run,list){const o={};for(const n of list)o[n]=fp(await run(`typeof ${n}==='undefined'?undefined:${n}`));return o}
const changed=(a,b)=>Object.keys(a).filter(n=>a[n]!==b[n]);

// 剛載入的樣子（另外開一個乾淨的遊戲，沒有開局）
function loaded(html,list=tableList()){
 const g=load(html);const fps={},objs={};
 for(const n of list){const v=g.run(`typeof ${n}==='undefined'?undefined:${n}`);objs[n]=v;fps[n]=fp(v)}
 return {fps,objs};
}

// 找出兩份資料第一批不同的路徑（getter 比原始碼，不執行）
function diffPaths(a,b,p,out,limit=12){
 if(out.length>=limit||fp(a)===fp(b))return out;
 const obj=v=>v&&typeof v==='object';
 if(obj(a)&&obj(b)&&Array.isArray(a)===Array.isArray(b)&&!(a instanceof Set)&&!(a instanceof Map)){
  const da=Object.getOwnPropertyDescriptors(a),db=Object.getOwnPropertyDescriptors(b);
  const keys=[...new Set([...Object.keys(da),...Object.keys(db)])];
  for(const k of keys){
   if(out.length>=limit)break;
   const q=Array.isArray(a)?`${p}[${k}]${a[k]&&a[k].id!=null?'('+a[k].id+')':''}`:`${p}.${k}`;
   const x=da[k],y=db[k];
   if(!x||!y){out.push({路徑:q,載入時:x?short(x.get?'get '+x.get:fp(x.value)):'（沒有）',現在:y?short(y.get?'get '+y.get:fp(y.value)):'（沒有）'});continue}
   if(x.get||y.get||x.set||y.set){const sx=x.get?'get '+x.get:fp(x.value),sy=y.get?'get '+y.get:fp(y.value);if(sx!==sy)out.push({路徑:q,載入時:short(sx),現在:short(sy)});continue}
   diffPaths(x.value,y.value,q,out,limit);
  }
  return out;
 }
 out.push({路徑:p,載入時:short(fp(a)),現在:short(fp(b))});
 return out;
}
const short=s=>String(s).length>120?String(s).slice(0,117)+'…':String(s);

// 跑一局（設定和 tools/replay-compare.cjs 的 runCase 完全一樣）。
// perStep：每一步都比，回報第一個出現差異的步驟與路徑。inject：開局比對之後執行（只給反向檢查用）。
async function playCase(cs,{html,inject,perStep,base}={}){
 const list=tableList();
 base=base||loaded(html,list);
 let runRef=null,steps=0,ready=[],first=null;
 await simulate(cs.seed,{maxActions:cs.maxActions,policy:cs.policy,diff:cs.diff,startNode:cs.startNode,builds:cs.builds,includeTrace:false,htmlPath:html,
  onReady:async run=>{runRef=run;ready=changed(base.fps,await fpAll(run,list));if(inject)await run(inject)},
  onStep:async(i,st,run)=>{steps++;
   if(perStep&&!first&&!ready.length){const bad=changed(base.fps,await fpAll(run,list));
    if(bad.length){const paths=[];for(const n of bad)diffPaths(base.objs[n],await run(n),n,paths);first={步:i,動作:st.action,節點:st.node,表:bad,路徑:paths}}}
   if(cs.keep)await run(R.KEEP)}});
 const end=changed(base.fps,await fpAll(runRef,list));
 return {id:cs.id,start:cs.startNode,players:cs.builds.length,steps,ready,end,first};
}

// 全部 30 組；有差異的組再逐步重跑一次找出原因。回傳 {rows, msgs}
async function checkAll({html,inject,only}={}){
 const base=loaded(html);
 const rows=[],msgs=[];
 for(const cs of R.cases().filter(c=>only==null||only.includes(c.id))){
  const r=await playCase(cs,{html,inject,base});rows.push(r);
  if(!r.ready.length&&!r.end.length)continue;
  if(r.ready.length){msgs.push(`第 ${r.id} 組（起點 ${r.start}，${r.players} 人）：開局之後、第一步之前就和剛載入時不同：${r.ready.join('、')}`);continue}
  const d=await playCase(cs,{html,inject,base,perStep:true});r.first=d.first;
  if(!d.first){msgs.push(`第 ${r.id} 組（起點 ${r.start}，${r.players} 人）：跑完後 ${r.end.join('、')} 和剛載入時不同（逐步重跑沒有找到出現的步驟）`);continue}
  msgs.push(`第 ${r.id} 組（起點 ${r.start}，${r.players} 人）第 ${d.first.步} 步（動作 ${JSON.stringify(d.first.動作)}，節點 ${d.first.節點}）之後，${d.first.表.join('、')} 和剛載入時不同：\n`+
   d.first.路徑.map(x=>`    ${x.路徑}\n      載入時：${x.載入時}\n      現在：${x.現在}`).join('\n'));
 }
 return {rows,msgs};
}

module.exports={EXTRA,tableList,loaded,diffPaths,playCase,checkAll};
