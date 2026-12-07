#!/usr/bin/env node
// 零號病例：封存檔指向 git 紀錄的那一筆「commit、路徑、SHA-256」（主人 2026-12-07 定案，HANDOFF T-013）
// 舊版 index.html、replay.json、fn-effects.json 本來就在 git 歷史裡（main 已禁止強制推送，歷史不會被改寫），
// tests/baselines/replay/archive/chain.json 不再放複製檔，改記這一筆；測試用 tests/helpers/archive-git.cjs 取出並先驗 SHA-256。
// 用法（在倉庫根目錄）：
//   node tools/archive-ref.cjs <commit> <路徑>    印出 {"commit","路徑","sha256"}（commit 寫完整 40 碼）與它來自哪個 PR 的合併
//   node tools/archive-ref.cjs --find <檔案>       在 origin/main 的歷史裡找內容完全相同的檔案（優先原本的位置），印出同樣的紀錄
// 規則（主人 2026-12-07 補充；同日改）：產生紀錄時，引用的 commit 必須是目前測試版本（HEAD）的祖先。
//   一個 PR 可以引用本 PR 較早的 commit（例如差異說明的完整版先 commit、瘦身檔放後面的 commit）；main 只准一般 merge（不用 squash），
//   PR 的 commit 合併後一定在 main 裡。每週完整驗證（tests/archive-chain-full.cjs、archive-fetch --check-main）照舊要求是 origin/main 的祖先。
//   不是 HEAD 祖先的一律拒絕；淺層 clone 判斷不了時也拒絕（先 git fetch --depth=1000 origin main，或 archive-fetch --pr 補歷史）。
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process');
const ROOT=path.join(__dirname,'..');
// 優先引用的原本位置（--find 用）
const ORIGINAL=['index.html','tests/baselines/replay/replay.json','tests/baselines/replay/fn-effects.json'];

function git(args,opt={}){return cp.execFileSync('git',args,{cwd:opt.root||ROOT,encoding:opt.buf?null:'utf8',maxBuffer:512*1024*1024,stdio:['ignore','pipe','pipe']})}
function tryGit(args,opt){try{return git(args,opt)}catch(e){return null}}
const sha256=b=>crypto.createHash('sha256').update(b).digest('hex');

// commit 是不是 origin/main 的祖先；回傳 true／false，判斷不了（淺層 clone、沒有 origin/main）丟錯
function isMainAncestor(commit,root=ROOT){
 if(tryGit(['rev-parse','--verify','--quiet','origin/main^{commit}'],{root})===null)throw new Error('找不到 origin/main（先 git fetch origin main）');
 try{git(['merge-base','--is-ancestor',commit,'origin/main'],{root});return true}
 catch(e){
  if(e.status===1){
   if(String(tryGit(['rev-parse','--is-shallow-repository'],{root})||'').trim()==='true')throw new Error(`淺層 clone 判斷不了 ${commit} 是不是 main 的祖先（先 git fetch --depth=1000 origin main，或用完整歷史）`);
   return false;
  }
  throw new Error(`判斷不了 ${commit} 是不是 main 的祖先：${String(e.stderr||e.message).trim()}`);
 }
}

// commit 是不是目前測試版本（HEAD）的祖先；回傳 true／false，判斷不了（淺層 clone）丟錯。HEAD 本身也算
function isHeadAncestor(commit,root=ROOT){
 try{git(['merge-base','--is-ancestor',commit,'HEAD'],{root});return true}
 catch(e){
  if(e.status===1){
   if(String(tryGit(['rev-parse','--is-shallow-repository'],{root})||'').trim()==='true')throw new Error(`淺層 clone 判斷不了 ${commit} 是不是 HEAD 的祖先（先 node tools/archive-fetch.cjs --pr，或用完整歷史）`);
   return false;
  }
  throw new Error(`判斷不了 ${commit} 是不是 HEAD 的祖先：${String(e.stderr||e.message).trim()}`);
 }
}

// 引用的 commit 是由哪一次合併進 main 的：origin/main 第一父鏈上第一個包含它的 commit（合併訊息 Merge pull request #N）
function mergedBy(commit,root=ROOT){
 const fp=git(['rev-list','--first-parent','--reverse','origin/main'],{root}).trim().split('\n');
 for(const c of fp){if(tryGit(['merge-base','--is-ancestor',commit,c],{root})!==null){
  const s=git(['log','-1','--format=%s',c],{root}).trim(),m=s.match(/^Merge pull request #(\d+)/);
  return {main:c,pr:m?+m[1]:null,標題:s};
 }}
 return null;
}

// 產生一筆紀錄；不是 HEAD 祖先就拒絕
function makeRef(commit,p,root=ROOT){
 const full=String(tryGit(['rev-parse','--verify','--quiet',commit+'^{commit}'],{root})||'').trim();
 if(!full)throw new Error('找不到 commit '+commit);
 if(!isHeadAncestor(full,root))throw new Error(`${full} 不是目前測試版本（HEAD）的祖先（別的分支上的 commit 不能引用，分支刪掉後可能被清掉）`);
 const b=tryGit(['cat-file','blob',full+':'+p],{root,buf:true});
 if(!b)throw new Error(`${full.slice(0,7)} 沒有 ${p}`);
 return {commit:full,路徑:p,sha256:sha256(b)};
}

// 在 origin/main 歷史裡找內容相同的檔案：原本的位置優先，同一個位置取最早加入的 commit
function findRef(file,root=ROOT){
 const blob=git(['hash-object',file],{root}).trim();
 const raw=git(['log','--format=C %H','--raw','--no-abbrev','-m','--first-parent','--reverse','origin/main'],{root});
 const hits=[];let c=null;
 for(const l of raw.split('\n')){
  if(l.startsWith('C '))c=l.slice(2);
  else if(l.startsWith(':')){const [meta,p]=l.split('\t');const x=meta.split(' ');if(x[3]===blob)hits.push({commit:c,路徑:p})}
 }
 if(!hits.length)throw new Error(file+' 在 origin/main 的歷史裡找不到相同內容');
 const pick=hits.find(h=>ORIGINAL.includes(h.路徑))||hits[0];
 return makeRef(pick.commit,pick.路徑,root);
}

module.exports={makeRef,findRef,isMainAncestor,isHeadAncestor,mergedBy,sha256,ORIGINAL};

if(require.main===module){
 const a=process.argv.slice(2);
 try{
  const r=a[0]==='--find'?findRef(path.resolve(a[1])):makeRef(a[0],a[1]);
  if(!r||!a[0])throw new Error('用法：node tools/archive-ref.cjs <commit> <路徑>｜--find <檔案>');
  console.log(JSON.stringify(r));const m=mergedBy(r.commit);
  console.error('來自：'+(m?(m.pr?'PR #'+m.pr+' 的合併 '+m.main.slice(0,7):'main 上的 '+m.main.slice(0,7)+'（'+m.標題+'）'):'還沒合併進 main（本 PR 的 commit；合併後由每週排程確認在 main 裡）'));
 }catch(e){console.error('archive-ref 拒絕：'+e.message);process.exitCode=2}
}
