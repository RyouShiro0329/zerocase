// 已退役的選項、事件、節點代號（Claude 2026-12-02，主人選定的自動檢查第 10 項；docs/RULES.md 三之二第 4 條）
// 從內容快照（tests/baselines/content/snapshot.json 的格式）取出代號：
//  - 選項：N 的每個節點、EVPOOL 的每張事件裡，任何一層名叫 c 的陣列中有 id 的項目（含 getter 在固定狀態算出來的選項）
//  - 事件：EVPOOL 每一張的 id
//  - 節點：N 的代號（存檔 G.node、G.after 會指到節點，主人 2026-12-02 選 A 一起收）
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {ROOT}=require('./game-vm.cjs');

const LIST=path.join(ROOT,'tests/baselines/retired-ids.json');
const KINDS=['選項','事件','節點'];

function idsOf(snap){
 const t=snap.表||snap;
 const out={選項:new Set(),事件:new Set(),節點:new Set(Object.keys(t.N||{}))};
 const walk=v=>{
  if(Array.isArray(v)){v.forEach(walk);return}
  if(!v||typeof v!=='object')return;
  for(const k of Object.keys(v)){
   if(k==='c'&&Array.isArray(v[k]))for(const x of v[k])if(x&&typeof x==='object'&&typeof x.id==='string')out.選項.add(x.id);
   walk(v[k]);
  }
 };
 walk(t.N);walk(t.EVPOOL);
 for(const e of t.EVPOOL||[])if(e&&e.id!=null)out.事件.add(String(e.id));
 return out;
}

function retired(){
 const j=JSON.parse(fs.readFileSync(LIST,'utf8'));
 const out={選項:new Set(),事件:new Set(),節點:new Set()};
 for(const g of j.清單)for(const k of KINDS)for(const x of g[k]||[])out[k].add(x);
 return out;
}

// 現在的代號裡有沒有退役的
function reused(now,ret){const bad=[];for(const k of KINDS)for(const x of now[k])if(ret[k].has(x))bad.push(`${k} ${x}`);return bad}
// 舊快照有、現在沒有、清單也沒有的（刪了沒登記）
function unregistered(old,now,ret){const bad=[];for(const k of KINDS)for(const x of old[k])if(!now[k].has(x)&&!ret[k].has(x))bad.push(`${k} ${x}`);return bad}

// 基準分支（預設 origin/main，CI 上是 PR 要合進去的分支）的內容快照；找不到回傳 null
function baseSnapshot(base=process.env.QA_BASE||'origin/main'){
 try{
  execFileSync('git',['rev-parse','--verify','--quiet',base+'^{commit}'],{cwd:ROOT,stdio:'ignore'});
  return JSON.parse(execFileSync('git',['show',`${base}:tests/baselines/content/snapshot.json`],{cwd:ROOT,maxBuffer:256<<20}).toString('utf8'));
 }catch(e){return null}
}

module.exports={LIST,KINDS,idsOf,retired,reused,unregistered,baseSnapshot};
