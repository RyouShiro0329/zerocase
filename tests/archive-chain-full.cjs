// 證明鏈的完整驗證（主人 2026-12-07 定案，HANDOFF T-013）——每週排程＋手動觸發（.github/workflows/archive-chain.yml）
// 檔名刻意不是 *.test.cjs：tests/run_all.sh 不會在每個 PR 跑它（每個 PR 只跑整條鏈的結構＋最新一段，見 tests/replay.test.cjs）。
// 執行前先 node tools/archive-fetch.cjs --all --check-main，而且要有 main 的完整歷史（actions/checkout fetch-depth: 0）。
// 手動：node --test tests/archive-chain-full.cjs
//   1. 每一段 segment()／fnSegment()（tests/helpers/archive-chain.cjs）
//   2. 每個瘦身檔＝tools/archive-slim.cjs 從 git 裡的完整版推出來的，一個位元組都不差
//   3. chain.json 引用的每個 commit 都是 origin/main 的祖先（完整歷史逐一檢查；淺層 clone 直接失敗）
//   4. 檢查力對照：tools/archive-equivalence.cjs（同一組竄改丟給舊檢查與新檢查，兩邊都要擋下）
const test=require('node:test'),assert=require('node:assert');
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const AG=require('./helpers/archive-git.cjs'),CH=require('./helpers/archive-chain.cjs');
const AR=require('../tools/archive-ref.cjs'),S=require('../tools/archive-slim.cjs'),EQ=require('../tools/archive-equivalence.cjs');
const ROOT=path.join(__dirname,'..');
const ch=AG.chain();

test('整條鏈：結構＋每一段',()=>{
 CH.structure(ch);
 for(const c of ch.紀錄){CH.segment(c);if(c.函式效果差異)CH.fnSegment(c)}
});

test('每個瘦身檔＝從 git 裡的完整版推出來的',()=>{
 for(const c of ch.紀錄)for(const [f,k] of [['差異','差異完整版'],['函式效果差異','函式效果差異完整版']]){
  if(!c[f])continue;
  const now=fs.readFileSync(path.join(AG.DIR,c[f]),'utf8');
  assert.equal(now,S.text(S.slim(AG.json(c[k]))),c[f]+' 和從完整版瘦身出來的不同');
 }
});

test('引用的每個 commit 都是 origin/main 的祖先（完整歷史）',()=>{
 assert.equal(cp.execFileSync('git',['rev-parse','--is-shallow-repository'],{cwd:ROOT,encoding:'utf8'}).trim(),'false','要用完整歷史檢查（actions/checkout 要 fetch-depth: 0）');
 const commits=[...new Set(Object.values(AG.index()).map(r=>r.commit).concat(EQ.OLD_REV))];
 assert.ok(commits.length>=10);
 const bad=commits.filter(c=>!AR.isMainAncestor(c));
 assert.deepEqual(bad,[],'這些 commit 不是 origin/main 的祖先');
 for(const c of commits){const m=AR.mergedBy(c);assert.ok(m,c+' 找不到合併進 main 的紀錄');console.log(c.slice(0,7)+' ← '+(m.pr?'PR #'+m.pr:m.標題))}
});

test('檢查力對照：同一組竄改，舊檢查（完整檔）與新檢查（瘦身＋git）都擋下',()=>{
 assert.equal(EQ.main([]),0,'tools/archive-equivalence.cjs 有不一致或沒擋下的案例（看上面的表格）');
});
