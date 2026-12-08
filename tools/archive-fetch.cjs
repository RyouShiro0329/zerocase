#!/usr/bin/env node
// 取得 chain.json 引用的舊 commit（主人 2026-12-07 定案，HANDOFF T-013）
// 用法（在倉庫根目錄）：
//   node tools/archive-fetch.cjs --pr           每個 PR 要用的：最新一段＋「每個 PR 要用的封存檔」（完整測試的主體工作先跑這個）
//   node tools/archive-fetch.cjs --all          整條鏈＋其他封存檔＋瘦身前完整版（每週排程用）
//   加 --check-main：再逐一確認每個 commit 是 origin/main 的祖先（要完整歷史；每週排程用）
// --pr 另外（主人 2026-12-07 定案）：整條鏈引用的每個 commit 都必須是目前測試版本（HEAD）的祖先；不是 HEAD 祖先就失敗。
// 做法（2026-12-08 改，主人選 A：CI 的 git 2.56.1 在「淺層 clone＋--filter＋--unshallow」補歷史時當掉（BUG: pack-objects.c should_include_obj），
//   只用 --filter=tree:0 --unshallow、不混 blob:none 也一樣當，所以不再用任何 --filter／--depth，只用所有 git 版本都一樣的完整歷史）：
//   1. CI 的 actions/checkout 一律 fetch-depth: 0（完整歷史，.github/workflows/test.yml、archive-chain.yml），這一步什麼都不用抓。
//   2. 本機淺層 clone：先用 git fetch --no-tags --unshallow origin 補成完整歷史（不加過濾）。
//   3. 還缺的 commit（例如不在任何分支上）用 git fetch --no-tags origin <sha…> 抓（不加 --depth、--filter，不會把倉庫變回淺層）。
// 接著把每個檔取出來驗 SHA-256。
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

const isShallow=root=>String(cp.spawnSync('git',['rev-parse','--is-shallow-repository'],{cwd:root,encoding:'utf8'}).stdout).trim()==='true';
const hasAt=(root,c)=>cp.spawnSync('git',['cat-file','-e',c+'^{commit}'],{cwd:root,stdio:'ignore'}).status===0;
// 補成完整歷史並抓缺的 commit；只用 git fetch --unshallow／git fetch <sha>，不加 --filter、--depth（理由見檔案開頭）
// 回傳 {ok, missing（原本缺的 commit）, error}
function ensureHistory(root,commits,log=console.log){
 if(isShallow(root)){log('淺層 clone：補成完整歷史（git fetch --no-tags --unshallow origin，不加過濾）');
  const r=cp.spawnSync('git',['fetch','--no-tags','--unshallow','origin'],{cwd:root,stdio:'inherit'});
  if(r.status!==0)return {ok:false,missing:[],error:'補完整歷史的 git fetch 結束碼 '+r.status};
  if(isShallow(root))return {ok:false,missing:[],error:'補完整歷史之後還是淺層 clone'}}
 const missing=commits.filter(c=>!hasAt(root,c));
 if(missing.length){log(`抓 ${missing.length} 個 commit：`+missing.map(c=>c.slice(0,7)).join('、'));
  const r=cp.spawnSync('git',['fetch','--no-tags','origin',...missing],{cwd:root,stdio:'inherit'});
  if(r.status!==0)return {ok:false,missing,error:'git fetch 結束碼 '+r.status};
  if(isShallow(root))return {ok:false,missing,error:'抓 commit 之後變成淺層 clone'}}
 return {ok:true,missing};
}

function main(argv){
 const mode=argv.includes('--all')?'all':argv.includes('--pr')?'pr':null;
 if(!mode){console.error('用法：node tools/archive-fetch.cjs --pr|--all [--check-main]');return 2}
 const t0=Date.now();
 const refs=wanted(mode),commits=[...new Set(refs.map(r=>r.commit))];
 const h=ensureHistory(ROOT,commits);if(!h.ok){console.error('archive-fetch 失敗：'+h.error);return 1}
 const miss=h.missing;
 let bad=0;
 for(const ref of refs){
  try{AG.file(ref);console.log('  通過 '+ref.名稱+'  '+ref.commit.slice(0,7)+':'+ref.路徑)}
  catch(e){bad++;console.error('  失敗 '+ref.名稱+'：'+e.message)}
 }
 if(mode==='pr'){
  const AR=require('./archive-ref.cjs');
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

module.exports={wanted,ensureHistory};
if(require.main===module)process.exitCode=main(process.argv.slice(2));
