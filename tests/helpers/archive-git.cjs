// 從 git 紀錄取出封存的舊檔（主人 2026-12-07 定案，HANDOFF T-013）
// tests/baselines/replay/archive/chain.json 每一段的舊基準、新基準、舊成品、新成品、函式效果，以及「其他封存檔」，
// 都記成 {名稱, commit, 路徑, sha256}；這裡用 git cat-file 取出，**先驗 SHA-256，不符就失敗**，再寫到暫存資料夾給要檔案路徑的工具用。
// 取不到（本機缺那個 commit）：CI 上（環境變數 CI=true）直接失敗；本機寫「未測試」，原因寫要先跑 node tools/archive-fetch.cjs。
// commit 必須是目前測試版本（HEAD）的祖先（2026-12-07 主人改，可以引用本 PR 較早的 commit）：tools/archive-ref.cjs 產生紀錄時拒絕、每個 PR 的 tests/archive-chain.test.cjs 檢查；
// 每週排程（tests/archive-chain-full.cjs）用完整歷史照舊確認每個 commit 都是 origin/main 的祖先。
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),cp=require('node:child_process');
const ROOT=path.join(__dirname,'..','..');
const DIR=path.join(ROOT,'tests','baselines','replay');
const CHAIN=path.join(DIR,'archive','chain.json');
const CACHE=path.join(os.tmpdir(),'zc-archive-git');
const sha256=b=>crypto.createHash('sha256').update(b).digest('hex');
const inCI=()=>process.env.CI==='true';

class Missing extends Error{}

const isRef=x=>!!x&&typeof x==='object'&&typeof x.commit==='string';
function chain(){return JSON.parse(fs.readFileSync(CHAIN,'utf8'))}

// 名稱 → 紀錄：各段裡的紀錄＋「其他封存檔」。同一個名稱寫了兩種不同的紀錄就丟錯
const REF_KEYS=['舊基準','新基準','舊成品','新成品','函式效果舊基準','函式效果新基準'];
// 差異說明檔瘦身前的完整版（主人 2026-12-07：瘦身檔指回 git 完整版；每週排程確認瘦身檔＝從完整版推出來的）
const FULL_KEYS=['差異完整版','函式效果差異完整版'];
function index(ch=chain()){
 const m={};
 const add=(r,where)=>{if(!isRef(r))return;
  if(!r.名稱)throw new Error(where+' 的紀錄沒有「名稱」');
  const k=JSON.stringify([r.commit,r.路徑,r.sha256]);
  if(m[r.名稱]&&m[r.名稱].k!==k)throw new Error('封存檔 '+r.名稱+' 在 chain.json 有兩種不同的紀錄');
  m[r.名稱]={ref:r,k}};
 (ch.紀錄||[]).forEach((c,i)=>REF_KEYS.forEach(f=>add(c[f],'第 '+(i+1)+' 段「'+f+'」')));
 for(const [n,r] of Object.entries(ch.其他封存檔||{}))add({名稱:n,...r},'其他封存檔 '+n);
 (ch.紀錄||[]).forEach((c,i)=>FULL_KEYS.forEach(f=>add(c[f],'第 '+(i+1)+' 段「'+f+'」')));
 const out={};for(const [k,v] of Object.entries(m))out[k]=v.ref;return out;
}

function has(commit){try{cp.execFileSync('git',['cat-file','-e',commit+'^{commit}'],{cwd:ROOT,stdio:'ignore'});return true}catch(e){return false}}

// 取出一筆紀錄的內容（Buffer）；先驗 SHA-256
function buf(ref){
 if(!isRef(ref))throw new Error('不是封存紀錄：'+JSON.stringify(ref));
 if(!/^[0-9a-f]{40}$/.test(ref.commit))throw new Error('commit 要寫完整 40 碼：'+ref.commit);
 if(!/^[0-9a-f]{64}$/.test(ref.sha256||''))throw new Error('sha256 格式不對：'+ref.sha256);
 const cached=path.join(CACHE,ref.sha256);
 if(fs.existsSync(cached)){const b=fs.readFileSync(cached);if(sha256(b)===ref.sha256)return b}
 if(!has(ref.commit))throw new Missing(`本機缺 commit ${ref.commit.slice(0,7)}（${ref.名稱||ref.路徑}），請先跑 node tools/archive-fetch.cjs`);
 let b;
 try{b=cp.execFileSync('git',['cat-file','blob',ref.commit+':'+ref.路徑],{cwd:ROOT,maxBuffer:512*1024*1024,stdio:['ignore','pipe','pipe']})}
 catch(e){throw new Error(`git 取不到 ${ref.commit.slice(0,7)}:${ref.路徑}：${String(e.stderr||e.message).trim()}`)}
 const got=sha256(b);
 if(got!==ref.sha256)throw new Error(`封存檔 ${ref.名稱||ref.路徑} 的 SHA-256 不符：紀錄 ${ref.sha256}，git 取出 ${got}`);
 fs.mkdirSync(CACHE,{recursive:true});fs.writeFileSync(cached,b);
 return b;
}

// 名稱或紀錄 → 暫存檔路徑（副檔名照原本的路徑，工具才認得）
function file(x){
 const ref=typeof x==='string'?named(x):x;
 const b=buf(ref);
 const p=path.join(CACHE,ref.sha256.slice(0,16)+'-'+path.basename(ref.路徑));
 if(!fs.existsSync(p)||sha256(fs.readFileSync(p))!==ref.sha256)fs.writeFileSync(p,b);
 return p;
}
function named(n){const r=index()[n];if(!r)throw new Error('chain.json 沒有封存檔 '+n);return r}

// chain.json 裡的值 → 解析後的 JSON：字串是倉庫裡的檔（相對 tests/baselines/replay/），紀錄就從 git 取
function json(x){return JSON.parse(isRef(x)?buf(x).toString('utf8'):fs.readFileSync(path.join(DIR,x),'utf8'))}

// 給測試檔用：先把要用的封存檔全部取出。缺 commit：CI 丟錯；本機回傳 {ok:false, reason}，由呼叫端寫成未測試
function load(names){
 const out={};
 try{for(const n of names)out[n]=file(n);return {ok:true,files:out}}
 catch(e){if(e instanceof Missing&&!inCI())return {ok:false,reason:'未測試：'+e.message};throw e}
}

module.exports={FULL_KEYS,chain,index,buf,file,json,load,named,isRef,has,Missing,REF_KEYS,CHAIN,DIR,CACHE,sha256,inCI};
