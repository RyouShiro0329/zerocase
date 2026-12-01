#!/usr/bin/env node
// 量測用不到的內容（Claude 2026-12-01，技術債整理第 4 步；主人 2026-12-01 授權開始量測，刪除要逐項同意）
// 只量測、不改遊戲。兩種結果分開列：
//   一、實際走訪：用測試機器人（tests/helpers/deep-sim.cjs，正式遊戲引擎）跑大量種子——單人與多人、各起點、普通／困難／真實、
//       一般數值與「續命」（每一步把隊伍補滿、敵人壓到 1 血，同 tests/helpers/godmode.cjs，讓機器人走得更遠）。
//       記錄：進過的節點、畫面上出現過的選項、實際選過的選項、抽到的隨機事件與事件選項、
//       以及舊引擎函式（dkDraw、forkTake、dkFork、exNext、buildZones 系列）有沒有被呼叫、N[代號].L 有沒有在遊戲中被改掉。
//   二、靜態參照：原始碼裡有沒有任何地方指到它（go、next、ret、ROUTE.seq、XPL 路線表、牌庫 deck、getter 原文裡的字串…），
//       用「代號字串在 src/ 裡出現的位置（扣掉定義那一行）」＋資料結構的指標兩種方式找。
// 用法：
//   node tools/reach-measure.cjs                 完整量測（約數分鐘），結果寫到 test-results/reach/
//   node tools/reach-measure.cjs --quick         少量種子（給測試用）
//   node tools/reach-measure.cjs --seeds 4       每組設定跑幾個種子（預設 3）
const fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..');
const {simulate}=require('../tests/helpers/deep-sim.cjs');
const {load}=require('../tests/helpers/game-vm.cjs');

const KEEP=`(()=>{if(!G||!G.players||G.over)return;for(const p of G.players){p.dead=0;p.down=0;p.mad=0;p.hp=p.max;p.fe=0;p.inf=0;p.hun=Math.max(p.hun||0,8);p.thi=Math.max(p.thi||0,8);p.bleed=0;p.burn=0;p.held=0}
 if(G.fight&&G.fight.foes)for(const f of G.fight.foes)if(!f.dead){if(f.hp>1)f.hp=1;f.def=0}})()`;

// 記錄用的鉤子：包住引擎函式（遊戲本身不變；函式宣告在同一個全域範圍，內部呼叫也會經過包裝）
const HOOK=`(()=>{if(globalThis.__RM)return;const R=globalThis.__RM={nodes:{},shown:{},taken:{},ev:{},evShown:{},evTaken:{},calls:{},Lchg:{}};
 const L0={};for(const id of Object.keys(N))L0[id]=N[id].L;R.L0=L0;
 const inc=(o,k)=>{o[k]=(o[k]||0)+1};
 const key=i=>{try{const c=choices()[i];if(!c)return null;return (G.ev!=null?'~'+EVPOOL[G.ev].id:G.node)+'|'+chId(c)}catch(e){return null}};
 const wrapA=(name,pre)=>{const f=globalThis[name];if(typeof f!=='function')return;globalThis[name]=async function(...a){try{pre&&pre(...a)}catch(e){}inc(R.calls,name);return f.apply(this,a)}};
 const wrapS=(name,pre)=>{const f=globalThis[name];if(typeof f!=='function')return;globalThis[name]=function(...a){try{pre&&pre(...a)}catch(e){}inc(R.calls,name);return f.apply(this,a)}};
 const ent=enterNode;enterNode=async function(id){inc(R.nodes,String(id));const r=await ent.apply(this,arguments);if(G&&G.node)inc(R.nodes,G.node);try{R.snap()}catch(e){}return r};/* 進節點後的第一個畫面也要記（起點、自動前進的節點） */
 wrapA('doChoice',i=>{const k=key(i);if(k)inc(G.ev!=null?R.evTaken:R.taken,k)});
 wrapA('doCheck',i=>{const k=key(i);if(k)inc(G.ev!=null?R.evTaken:R.taken,k)});
 wrapA('doPlain',i=>{const k=key(i);if(k)inc(G.ev!=null?R.evTaken:R.taken,k)});
 wrapA('xpSplitResolve',()=>{for(const [pid,i] of Object.entries(G.votes||{})){const k=key(i);if(k)inc(R.taken,k)}});
 for(const n of ['dkDraw','forkTake','forkPick','dkFork','exNext','exDraw','opNext','zLeave','buildZones','zMapHtml','zEff'])wrapS(n);
 R.snap=()=>{if(!G)return;if(G.ev!=null){inc(R.ev,EVPOOL[G.ev].id)}
  if(G.phase==='node'&&!G.over){try{for(const c of choices())if(visible(c))inc(G.ev!=null?R.evShown:R.shown,(G.ev!=null?'~'+EVPOOL[G.ev].id:G.node)+'|'+chId(c))}catch(e){}}
  for(const id in L0)if(N[id]&&N[id].L!==L0[id])R.Lchg[id]=N[id].L};
})()`;

function configs({seeds=3,quick=false}={}){
 const g=load();
 const starts=JSON.parse(g.run(`JSON.stringify((()=>{const s=new Set(['A1','Z0','J1','K1','M1','Q1','U1','V1','O0','T0','W0','L0','S0','N0','CA0','BA0','PP0','WP0','SA0','Y0']);
  for(const L of Object.keys(LV)){const R=ROUTE[L];const f=R&&R.seq&&R.seq.find(id=>N[id]&&!N[id].slot);if(f)s.add(f);else{const id=Object.keys(N).find(id=>N[id].L===L&&!N[id].slot);if(id)s.add(id)}}
  return [...s].filter(id=>N[id])})())`));
 const J=k=>({kind:k,pid:'p1',name:'甲'});
 const C=(pid,name,st)=>({kind:'custom',pid,name,st,load:{}});
 const JOBS=['nurse','guard','veteran','courier','cook','chem','sales'];
 // 隊伍：劇情角色、職業角色、自訂、訪客都要有（藍色選項看職業、天賦、道具）
 const parties=[['單人麥琪',()=>[J('maggie')]],['單人奈勒爾',()=>[J('liao')]],['單人職業',n=>[J(JOBS[n%JOBS.length])]],
  ['雙人',()=>[J('maggie'),C('p2','乙',{STR:2,AGI:3,CON:3,PER:3,INT:2,CHA:2})]],
  ['四人',()=>[{kind:'nurse',pid:'p1',name:'甲'},{kind:'guard',pid:'p2',name:'乙'},{kind:'veteran',pid:'p3',name:'丙'},{kind:'dar',pid:'p4',name:'丁'}]]];
 const diffs=['normal','hard','real'];
 const out=[];let n=0;
 const st=quick?['A1','Z0','B1','E1']:starts;
 for(const s of st)for(const [pn,mk] of parties)for(const d of diffs)for(const keep of [true,false]){
  if(quick&&(d!=='normal'||pn==='四人'||pn==='單人奈勒爾'))continue;
  for(let k=0;k<(quick?1:seeds);k++){n++;const pt=mk(n);out.push({id:n,seed:(20261202+n*104729)>>>0,startNode:s,party:pn+(pn==='單人職業'?'・'+pt[0].kind:''),builds:pt,diff:d,keep,policy:n%2?'tactical':'baseline',maxActions:keep?(quick?120:500):(quick?80:300)})}}
 return {starts:st,list:out};
}

async function measure(opts={}){
 const {starts,list}=configs(opts);
 const agg={nodes:{},shown:{},taken:{},ev:{},evShown:{},evTaken:{},calls:{},Lchg:{},runs:[]};
 const add=(o,src)=>{for(const [k,v] of Object.entries(src||{}))o[k]=(o[k]||0)+v};
 const t0=Date.now();
 for(const cs of list){let R=null;
  const row=await simulate(cs.seed,{maxActions:cs.maxActions,policy:cs.policy,diff:cs.diff,startNode:cs.startNode,builds:cs.builds,includeTrace:false,
   onReady:async run=>{await run(HOOK);R=await run('globalThis.__RM')},
   onStep:async(i,st,run)=>{await run('__RM.snap()');if(cs.keep)await run(KEEP)}}).catch(e=>({status:'FAIL',result:'error',errors:[String(e&&e.message||e)],actions:0}));
  if(R){for(const k of ['nodes','shown','taken','ev','evShown','evTaken','calls'])add(agg[k],R[k]);for(const [id,l] of Object.entries(R.Lchg))(agg.Lchg[id]=agg.Lchg[id]||{})[l]=(agg.Lchg[id][l]||0)+1}
  agg.runs.push({id:cs.id,start:cs.startNode,party:cs.party,diff:cs.diff,keep:cs.keep,actions:row.actions,result:row.result,err:(row.errors||[])[0]||null});
  if(opts.progress&&cs.id%50===0)process.stderr.write(`  ${cs.id}/${list.length}（${((Date.now()-t0)/1000).toFixed(0)} 秒）\n`);
 }
 agg.starts=starts;agg.sec=Math.round((Date.now()-t0)/1000);
 return agg;
}

// ---- 靜態參照 ----
function staticRefs(){
 const g=load();
 const srcDir=path.join(ROOT,'src');
 const man=JSON.parse(fs.readFileSync(path.join(srcDir,'manifest.json'),'utf8'));
 const files=(man.modules||man.js||man.order||Object.values(man).find(Array.isArray)||[]).map(f=>typeof f==='string'?f:f.file||f.path).filter(f=>/\.js$/.test(f||''));
 const lines=[];for(const f of files){const p=path.join(srcDir,path.basename(f));if(!fs.existsSync(p))continue;fs.readFileSync(p,'utf8').split('\n').forEach((t,i)=>lines.push({f:path.basename(f),n:i+1,t}))}
 const data=JSON.parse(g.run(`JSON.stringify((()=>{
  const ptr={};const add=(to,from,how)=>{if(typeof to!=='string'||!to)return;(ptr[to]=ptr[to]||[]).push(from+' '+how)};
  const res=(r,from,how)=>{if(!r||typeof r!=='object')return;if(r.go)add(r.go,from,how+'.go');if(r.after)add(r.after,from,how+'.after')};
  const raw=(o,k)=>{const d=Object.getOwnPropertyDescriptor(o,k);return d&&'value' in d?d.value:undefined};
  const nodes={};
  for(const id of Object.keys(N)){const nd=N[id];
   const nx=raw(nd,'next');if(typeof nx==='string')add(nx,id,'next');
   const cs=raw(nd,'c');const getC=!Array.isArray(cs);
   if(Array.isArray(cs))cs.forEach(c=>{if(!c)return;const ci=c.id||'?';if(c.go)add(c.go,ci,'go');res(raw(c,'ok'),ci,'ok');res(raw(c,'ng'),ci,'ng');(Array.isArray(c.tb)?c.tb:[]).forEach((r,j)=>res(r,ci,'tb'+j));if(c.opgo)add(c.opgo,ci,'opgo')});
   nodes[id]={L:nd.L,n:nd.n,deck:nd.deck||null,slot:!!nd.slot,fork:!!nd.fork,hub:!!nd.hub,ev:!!nd.ev,op:!!nd.op,opev:!!nd.opev,getC,
    cids:Array.isArray(cs)?cs.map(c=>c&&c.id):[],hid:Array.isArray(cs)?cs.filter(c=>c&&c._hid).map(c=>c.id):[]}}
  for(const [L,R] of Object.entries(ROUTE)){for(const id of R.seq||[])add(id,'ROUTE.'+L,'seq');for(const id of [].concat(R.search||[]))if(typeof id==='string')add(id,'ROUTE.'+L,'search')}
  for(const [i,e] of EVPOOL.entries())(e.c||[]).forEach(c=>{if(c.go)add(c.go,'~'+e.id,'go');res(raw(c,'ok'),'~'+e.id,'ok');res(raw(c,'ng'),'~'+e.id,'ng')});
  const decks={};for(const [L,X] of Object.entries(XPL)){if(X.deck)(decks[X.deck]=decks[X.deck]||[]).push('XPL.'+L+'.deck');for(const k of ['mark','aq','last','run'])if(X[k])add(X[k],'XPL.'+L,k);for(const id of X.ex||[])add(id,'XPL.'+L,'ex')}
  for(const [L,R] of Object.entries(ROUTE))if(R.deck)(decks[R.deck]=decks[R.deck]||[]).push('ROUTE.'+L+'.deck');
  const slotL=[...new Set(Object.values(N).filter(n=>n.slot).map(n=>n.L))];for(const L of slotL)(decks[L]=decks[L]||[]).push('抽牌格（slot）所在地點');
  return {ptr,nodes,decks,ev:EVPOOL.map(e=>({id:e.id,ch:e.ch||1,at:e.at||null,c:(e.c||[]).map(c=>c.id)})),zones:Object.keys(ZONES).length,routeLock:Object.fromEntries(Object.entries(ROUTE).filter(([L,R])=>R.lock).map(([L,R])=>[L,R.lock]))};
 })())`));
 // 代號字串在原始碼裡出現的位置（扣掉定義那一行、註解行）
 const textRefs=id=>{const re=new RegExp(`(['"\`>~])${id.replace(/[$]/g,'\\$')}(?![\\w])`);const def=new RegExp(`^\\s*${id.replace(/[$]/g,'\\$')}\\s*:\\s*\\{`);
  return lines.filter(l=>re.test(l.t)&&!def.test(l.t)&&!/^\s*(\/\/|\/\*|\*)/.test(l.t)).map(l=>`${l.f}:${l.n}`)};
 return {...data,textRefs};
}

function report(dyn,st){
 const nodes=Object.keys(st.nodes);
 const neverNode=nodes.filter(id=>!dyn.nodes[id]);
 const choiceRows=[];for(const id of nodes)for(const ci of st.nodes[id].cids){if(!ci)continue;const k=id+'|'+ci;choiceRows.push({k,node:id,id:ci,nodeVisited:!!dyn.nodes[id],shown:dyn.shown[k]||0,taken:dyn.taken[k]||0,hid:st.nodes[id].hid.includes(ci)})}
 const evRows=st.ev.map(e=>({id:e.id,ch:e.ch,at:e.at,drawn:dyn.ev[e.id]||0,choices:e.c.map(ci=>({id:ci,shown:dyn.evShown['~'+e.id+'|'+ci]||0,taken:dyn.evTaken['~'+e.id+'|'+ci]||0}))}));
 const nodeRows=neverNode.map(id=>{const n=st.nodes[id];return {id,L:n.L,n:n.n,deck:n.deck,slot:n.slot,fork:n.fork,hub:n.hub,ev:n.ev,ptr:st.ptr[id]||[],deckUsers:n.deck?(st.decks[n.deck]||[]):[],text:st.textRefs(id).slice(0,12)}});
 return {
  說明:'技術債第 4 步量測結果（tools/reach-measure.cjs 產生）。實際走訪與靜態參照分開列；「從來沒走到」只代表這批種子沒走到，要配合靜態參照判斷。',
  量測:{局數:dyn.runs.length,總步數:dyn.runs.reduce((s,r)=>s+(r.actions||0),0),秒:dyn.sec,起點:dyn.starts,錯誤局:dyn.runs.filter(r=>r.result==='error').slice(0,20)},
  節點:{總數:nodes.length,走到:nodes.length-neverNode.length,沒走到:neverNode.length},
  選項:{總數:choiceRows.length,出現過:choiceRows.filter(r=>r.shown).length,選過:choiceRows.filter(r=>r.taken).length},
  隨機事件:{總數:evRows.length,抽到過:evRows.filter(r=>r.drawn).length},
  舊引擎函式呼叫次數:dyn.calls,
  遊戲中被改掉的N的L:dyn.Lchg,
  ZONES數量:st.zones,ROUTE_lock:st.routeLock,
  沒走到的節點:nodeRows,
  沒出現過的選項_所在節點有走到:choiceRows.filter(r=>r.nodeVisited&&!r.shown),
  標_hid的選項:choiceRows.filter(r=>r.hid),
  沒抽到過的隨機事件:evRows.filter(r=>!r.drawn),
  抽到過但有選項沒出現過的事件:evRows.filter(r=>r.drawn&&r.choices.some(c=>!c.shown)).map(r=>({id:r.id,drawn:r.drawn,未出現:r.choices.filter(c=>!c.shown).map(c=>c.id)})),
 };
}

if(require.main===module){
 const args=process.argv.slice(2);const val=k=>{const i=args.indexOf(k);return i<0?undefined:args[i+1]};
 (async()=>{
  const quick=args.includes('--quick');const seeds=val('--seeds')?+val('--seeds'):3;
  const dyn=await measure({quick,seeds,progress:!quick});
  const st=staticRefs();
  const rep=report(dyn,st);
  const dir=path.join(ROOT,'test-results/reach');fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,quick?'reach-quick.json':'reach.json'),JSON.stringify(rep,null,1)+'\n');
  fs.writeFileSync(path.join(dir,quick?'raw-quick.json':'raw.json'),JSON.stringify({dyn},null,0)+'\n');
  console.log(`量測完成：${rep.量測.局數} 局、${rep.量測.總步數} 步（${rep.量測.秒} 秒）；節點 ${rep.節點.走到}/${rep.節點.總數} 走到；選項出現 ${rep.選項.出現過}/${rep.選項.總數}；事件抽到 ${rep.隨機事件.抽到過}/${rep.隨機事件.總數}`);
  console.log('舊引擎函式呼叫：'+JSON.stringify(rep.舊引擎函式呼叫次數));
  console.log('遊戲中被改掉的 N[代號].L：'+JSON.stringify(rep.遊戲中被改掉的N的L));
 })().catch(e=>{console.error('工具出錯：'+(e&&e.stack||e));process.exit(2)});
}
module.exports={HOOK,configs,measure,staticRefs,report};
