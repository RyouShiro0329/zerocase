#!/usr/bin/env node
// 取得 chain.json 引用的舊 commit（主人 2026-12-07 定案，HANDOFF T-013）
// 用法（在倉庫根目錄）：
//   node tools/archive-fetch.cjs --pr           每個 PR 要用的：最新一段＋「每個 PR 要用的封存檔」（完整測試的主體工作先跑這個）
//   node tools/archive-fetch.cjs --all          整條鏈＋其他封存檔＋瘦身前完整版（每週排程用）
//   加 --check-main：再逐一確認每個 commit 是 origin/main 的祖先（要完整歷史；每週排程用）
// --pr 另外（主人 2026-12-07 定案）：整條鏈引用的每個 commit 都必須是目前測試版本（HEAD）的祖先。淺層 clone（CI 的 actions/checkout）先用
//   git fetch --no-tags --filter=tree:0 --unshallow origin
// 只補 commit 紀錄（不抓檔案、不抓目錄內容）再判斷；不是 HEAD 祖先就失敗。
// 做法：本機已經有的 commit 不抓；缺的一次用
//   git fetch --no-tags --depth=1 --filter=blob:none origin <sha…>
// 只抓那幾個 commit（不抓整段歷史、不抓用不到的檔案內容），接著把每個檔取出來驗 SHA-256（這一步才下載需要的那幾個檔）。
// 取不到或 SHA-256 不符：結束碼 1（CI 上直接失敗）。
'use strict';
const cp=require('node:child_process'),path=require('node:path');
const AG=require('../tests/helpers/archive-git.cjs');
const ROOT=path.join(__dirname,'..');

// 依模式列出要用的封存檔名稱
function wanted(mode,ch=AG.chain()){
 const idx=AG.index(ch),names=new Set();
 if(mode==='all'){for(const n of Object.keys(idx))names.add(n)}
 else{
  const last=ch.紀錄.at(-1);for(const k of AG.REF_KEYS)if(AG.isRef(last[k]))names.add(last[k].名稱);
  for(const n of ch.每個PR要用的封存檔||[])names.add(n);
 }
 for(const n of names)if(!idx[n])throw new Error('chain.json 沒有封存檔 '+n);
 return [...names].sort().map(n=>idx[n]);
}

function main(argv){
 const mode=argv.includes('--all')?'all':argv.includes('--pr')?'pr':null;
 if(!mode){console.error('用法：node tools/archive-fetch.cjs --pr|--all [--check-main]');return 2}
 const t0=Date.now();
 const refs=wanted(mode),commits=[...new Set(refs.map(r=>r.commit))];
 const miss=commits.filter(c=>!AG.has(c));
 if(miss.length){
  console.log(`抓 ${miss.length} 個 commit：`+miss.map(c=>c.slice(0,7)).join('、'));
  const r=cp.spawnSync('git',['fetch','--no-tags','--depth=1','--filter=blob:none','origin',...miss],{cwd:ROOT,stdio:'inherit'});
  if(r.status!==0){console.error('archive-fetch 失敗：git fetch 結束碼 '+r.status);return 1}
 }
 let bad=0;
 for(const ref of refs){
  try{AG.file(ref);console.log('  通過 '+ref.名稱+'  '+ref.commit.slice(0,7)+':'+ref.路徑)}
  catch(e){bad++;console.error('  失敗 '+ref.名稱+'：'+e.message)}
 }
 if(mode==='pr'){
  const AR=require('./archive-ref.cjs');
  const shallow=()=>String(cp.spawnSync('git',['rev-parse','--is-shallow-repository'],{cwd:ROOT,encoding:'utf8'}).stdout).trim()==='true';
  if(shallow()){console.log('淺層 clone：補 commit 紀錄（--filter=tree:0 --unshallow）以判斷 HEAD 祖先');
   const r=cp.spawnSync('git',['fetch','--no-tags','--filter=tree:0','--unshallow','origin'],{cwd:ROOT,stdio:'inherit'});
   if(r.status!==0){console.error('archive-fetch 失敗：補 commit 紀錄的 git fetch 結束碼 '+r.status);return 1}}
  for(const c of [...new Set(Object.values(AG.index()).map(r=>r.commit))]){
   try{if(!AR.isHeadAncestor(c)){bad++;console.error('  失敗 '+c+' 不是目前測試版本（HEAD）的祖先')}}
   catch(e){bad++;console.error('  失敗 '+e.message)}
  }
 }
 if(argv.includes('--check-main')){
  const AR=require('./archive-ref.cjs');
  for(const c of commits){
   try{if(!AR.isMainAncestor(c)){bad++;console.error('  失敗 '+c+' 不是 origin/main 的祖先')}else console.log('  main 祖先 '+c.slice(0,7))}
   catch(e){bad++;console.error('  失敗 '+e.message)}
  }
 }
 console.log(`archive-fetch --${mode}：${refs.length} 個檔、${commits.length} 個 commit（本機原本缺 ${miss.length} 個），${((Date.now()-t0)/1000).toFixed(1)} 秒，${bad?bad+' 項失敗':'全部通過'}`);
 return bad?1:0;
}

module.exports={wanted};
if(require.main===module)process.exitCode=main(process.argv.slice(2));
