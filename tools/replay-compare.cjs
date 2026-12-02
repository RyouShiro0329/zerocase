#!/usr/bin/env node
// 重播比對（Claude 2026-12-01，技術債整理第 3 步；主人要求：整理前後「完整遊戲紀錄」必須完全一樣）
// 做法：用固定種子讓測試機器人（tests/helpers/deep-sim.cjs）照同樣的策略走一輪，每做一個動作就記下：
//   動作、整份遊戲狀態 G（＝存檔內容）、到目前為止的全部敘事文字 LOG、畫面上的選項（文字、代號、看不看得到、能不能選）。
// 每一步算一個 SHA-256，整局再算一個總雜湊。整理前先記基準，整理後重跑，必須逐步相同。
// 另外也比對每個節點 onEnter／tx 在 24 組固定狀態下的執行結果（tests/helpers/fn-equivalence.cjs），證明合併函式後效果不變。
// 用法：
//   node tools/replay-compare.cjs                        和基準比對（tests/baselines/replay/replay.json）
//   node tools/replay-compare.cjs --record               重記重播基準 replay.json（只在內容是刻意改的時候；PR 要寫原因）。
//                                                        不會寫 fn-effects.json（主人 2026-12-02 定案）：函式效果基準只能用 tools/fn-effects-diff.cjs --save-new 重記
//   node tools/replay-compare.cjs --html 檔案 --dump 資料夾  用指定的 index.html 重播，並把每一步的完整紀錄寫成檔案（找差異用）
//   node tools/replay-compare.cjs --only 7               只跑第 7 組
//   node tools/replay-compare.cjs --legacy-ev-seed       「對照組」：事件的子種子換回 v0.75.7 的「第幾張」（只給證明用，見 tools/legacy-ev-seed.cjs；不能和 --record 一起用）
// 比對失敗時會列出第一個不同的步驟；要看細節，用 --dump 分別對整理前後的 index.html 各跑一次再比對檔案。
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const ROOT=path.resolve(__dirname,'..');
const {simulate}=require('../tests/helpers/deep-sim.cjs');
const FE=require('../tests/helpers/fn-equivalence.cjs');
const BASELINE=path.join(ROOT,'tests/baselines/replay/replay.json');
const FE_BASELINE=path.join(ROOT,'tests/baselines/replay/fn-effects.json');

// 30 組固定設定：起點分散在旅館與城市各地點，單人與多人都有（多人會走分頭行動）。
// 單數組是「續命」：每一步之後把隊伍補滿、敵人壓到 1 血（同 tests/helpers/godmode.cjs），讓機器人走得夠遠，多看到一些內容；
// 雙數組照正常數值走。兩種都是整理前後用一模一樣的做法，所以紀錄必須一樣。
const STARTS=['A1','Z0','J1','K1','M1','Q1','U1','V1','O0','T0','W0','L0','S0','N0','CA0','BA0','PP0','WP0','SA0','Y0'];
const PARTIES=[
 [{kind:'maggie',pid:'p1',name:'甲'}],
 [{kind:'custom',pid:'p1',name:'甲',st:{STR:3,AGI:3,CON:2,PER:3,INT:2,CHA:2},load:{}}],
 [{kind:'maggie',pid:'p1',name:'甲'},{kind:'custom',pid:'p2',name:'乙',st:{STR:2,AGI:3,CON:3,PER:3,INT:2,CHA:2},load:{}},{kind:'custom',pid:'p3',name:'丙',st:{STR:2,AGI:2,CON:2,PER:3,INT:3,CHA:3},load:{}}]
];
function cases(){
 const out=[];
 for(let i=0;i<30;i++)out.push({id:i+1,seed:20261201+i*7919,startNode:STARTS[i%STARTS.length],builds:PARTIES[i%PARTIES.length],policy:i%2?'tactical':'baseline',diff:i%5===4?'hard':'normal',keep:i%2===0,maxActions:300});
 return out;
}

const KEEP=`(()=>{if(!G||!G.players||G.over)return;for(const p of G.players){p.dead=0;p.down=0;p.mad=0;p.hp=p.max;p.fe=0;p.inf=0;p.hun=Math.max(p.hun||0,8);p.thi=Math.max(p.thi||0,8);p.bleed=0;p.burn=0;p.held=0}
 if(G.fight&&G.fight.foes)for(const f of G.fight.foes)if(!f.dead){if(f.hp>1)f.hp=1;f.def=0}})()`;
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
// 一步的完整紀錄（全部都是玩家看得到或會存進存檔的東西）
const STEP_SRC=`JSON.stringify({G,LOG,ch:G&&G.phase==='node'&&!G.over?(()=>{try{return choices().map(c=>[chId(c),c.l,c.s||'',c.kind||'',!!visible(c),!!choiceOk(c),c.lock||''])}catch(e){return 'ERR '+e.message}})():null})`;

async function runCase(cs,{html,dumpDir,onReady}={}){
 const steps=[];let dump=null;
 if(dumpDir){fs.mkdirSync(dumpDir,{recursive:true});dump=fs.openSync(path.join(dumpDir,`case${String(cs.id).padStart(2,'0')}.jsonl`),'w')}
 const row=await simulate(cs.seed,{maxActions:cs.maxActions,policy:cs.policy,diff:cs.diff,startNode:cs.startNode,builds:cs.builds,includeTrace:false,htmlPath:html,onReady,
  onStep:async(i,st,run)=>{const s=await run(STEP_SRC);const line=JSON.stringify({i,a:st.action,node:st.node,phase:st.phase})+'\n'+s;steps.push(sha(line).slice(0,20));if(cs.keep)await run(KEEP);if(dump)fs.writeSync(dump,JSON.stringify({i,a:st.action,node:st.node,phase:st.phase,state:JSON.parse(s)})+'\n')}});
 if(dump)fs.closeSync(dump);
 return {id:cs.id,seed:cs.seed,start:cs.startNode,status:row.status,result:row.result,actions:row.actions,errors:(row.errors||[]).slice(0,3),steps,all:sha(steps.join(''))};
}

async function runAll(opts={}){
 const list=cases().filter(c=>opts.only==null||c.id===opts.only);
 const out=[];
 for(const c of list)out.push(await runCase(c,opts));
 return out;
}

function compare(base,cur){
 const msgs=[];
 const bm=new Map(base.map(r=>[r.id,r]));
 for(const r of cur){
  const b=bm.get(r.id);
  if(!b){msgs.push(`第 ${r.id} 組：基準裡沒有`);continue}
  if(b.all===r.all)continue;
  const n=Math.min(b.steps.length,r.steps.length);let k=0;while(k<n&&b.steps[k]===r.steps[k])k++;
  msgs.push(`第 ${r.id} 組（種子 ${r.seed}，起點 ${r.start}）：從第 ${k} 步開始不同（基準 ${b.steps.length} 步／${b.result}，現在 ${r.steps.length} 步／${r.result}）`);
 }
 return msgs;
}

// 寫重播基準：只寫 replay.json，拒絕寫函式效果基準 fn-effects.json（tests/replay-record.test.cjs 檢查）。
// 函式效果基準照現在的原始碼重抓旗標清單會讓所有狀態跟著變，只能用 tools/fn-effects-diff.cjs --save-new 沿用舊旗標清單重記。
function writeRecord(cur,{baseline=BASELINE}={}){
 if(path.resolve(baseline)===path.resolve(FE_BASELINE)||path.basename(baseline)==='fn-effects.json')throw new Error('拒絕寫函式效果基準 fn-effects.json：要重記只能用 tools/fn-effects-diff.cjs --save-new');
 fs.mkdirSync(path.dirname(baseline),{recursive:true});
 fs.writeFileSync(baseline,JSON.stringify({說明:'重播比對基準：tools/replay-compare.cjs --record 產生，請勿手改。每一步是「動作＋遊戲狀態 G＋全部敘事文字 LOG＋畫面選項」的 SHA-256。',組數:cur.length,紀錄:cur},null,1)+'\n');
 return [baseline];
}

if(require.main===module){
 const args=process.argv.slice(2);
 const val=k=>{const i=args.indexOf(k);return i<0?undefined:args[i+1]};
 const html=val('--html')?path.resolve(val('--html')):undefined,dumpDir=val('--dump'),only=val('--only')!=null?+val('--only'):undefined;
 const onReady=args.includes('--legacy-ev-seed')?require('./legacy-ev-seed.cjs').onReadyFor(require('./legacy-ev-seed.cjs').legacyOrder()):undefined;
 if(onReady&&args.includes('--record')){console.error('--legacy-ev-seed 只給證明用，不能拿來記基準');process.exit(2)}
 (async()=>{
  const t0=Date.now();
  const cur=await runAll({html,dumpDir,only,onReady});
  const bad=cur.filter(r=>r.status!=='PASS'&&r.result==='error');
  const sum=cur.map(r=>`  第 ${String(r.id).padStart(2)} 組 ${r.start.padEnd(4)} ${String(r.actions).padStart(3)} 步 ${r.result}${r.errors.length?' 錯誤：'+r.errors[0].slice(0,120):''}`).join('\n');
  if(args.includes('--record')){
   writeRecord(cur);
   console.log(sum+`\n已記錄重播基準（${cur.length} 組，${((Date.now()-t0)/1000).toFixed(0)} 秒）；函式效果基準 fn-effects.json 沒有動（要重記只能用 tools/fn-effects-diff.cjs --save-new）`);return;
  }
  if(dumpDir){console.log(sum+`\n已寫出每一步的完整紀錄到 ${dumpDir}`);return}
  const base=JSON.parse(fs.readFileSync(BASELINE,'utf8')).紀錄;
  const msgs=compare(only!=null?base.filter(r=>r.id===only):base,cur);
  if(only==null)for(const m of FE.verify(html,JSON.parse(fs.readFileSync(FE_BASELINE,'utf8')).結果))msgs.push('函式效果：'+m);
  console.log(sum);
  if(msgs.length){console.error('重播和基準不同：\n'+msgs.map(m=>'  '+m).join('\n'));process.exit(1)}
  console.log(`重播比對通過：${cur.length} 組、共 ${cur.reduce((s,r)=>s+r.steps.length,0)} 步，每一步都和基準相同（${((Date.now()-t0)/1000).toFixed(0)} 秒）`);
 })().catch(e=>{console.error('工具出錯：'+(e&&e.stack||e));process.exit(2)});
}
module.exports={cases,runCase,runAll,compare,writeRecord,BASELINE,FE_BASELINE,KEEP};
