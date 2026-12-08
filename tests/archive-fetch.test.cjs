// tools/archive-fetch.cjs 補歷史的做法（2026-12-08，主人選 A）：
// CI 的 git 2.56.1 在「淺層 clone＋--filter＋--unshallow」補歷史時當掉（BUG: pack-objects.c should_include_obj），只用 --filter=tree:0 --unshallow 也一樣。
// 改成只用所有 git 版本都一樣的完整歷史：CI 的 checkout 一律 fetch-depth: 0；本機淺層 clone 用不加過濾的 git fetch --unshallow 補，缺的 commit 用 git fetch <sha> 抓。
// 1. 淺層 clone 補成完整歷史之後：main 上的舊 commit 判斷成 HEAD 的祖先；反向：別的分支上的 commit（抓得到但不在 HEAD 歷史裡）判斷成不是。
// 2. 抓缺的 commit 不會把倉庫變回淺層 clone。
// 3. 程式裡呼叫 git 的地方不加 --filter、--depth。
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const AF=require('../tools/archive-fetch.cjs'),AR=require('../tools/archive-ref.cjs');

test('淺層 clone 補成完整歷史：main 的舊 commit 是 HEAD 祖先；反向：別的分支的 commit 抓得到但判斷成不是；之後不是淺層 clone',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zc-afetch-')),src=path.join(dir,'origin'),sh=path.join(dir,'ci');
 const g=(cwd,...a)=>cp.execFileSync('git',a,{cwd,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 try{
  fs.mkdirSync(src);g(src,'init','-q','-b','main');g(src,'config','user.email','t@t');g(src,'config','user.name','t');g(src,'config','uploadpack.allowReachableSHA1InWant','true');
  const commit=(t)=>{fs.writeFileSync(path.join(src,'a.txt'),t);g(src,'add','.');g(src,'commit','-q','-m',t);return g(src,'rev-parse','HEAD')};
  const A=commit('一');commit('二');
  g(src,'checkout','-q','-b','other');const C=commit('別的分支');
  g(src,'checkout','-q','main');const H=commit('三');
  cp.execFileSync('git',['clone','-q','--depth=1','--branch','main','file://'+src,sh]);
  assert.equal(g(sh,'rev-parse','--is-shallow-repository'),'true','起點是淺層 clone（和 CI 原本一樣）');
  assert.throws(()=>AR.isHeadAncestor(A,sh),/判斷不了/,'淺層時判斷不了，一律拒絕（原本的規則）');
  const logs=[];const r=AF.ensureHistory(sh,[A,C,H],m=>logs.push(m));
  assert.equal(r.ok,true,r.error);
  assert.equal(g(sh,'rev-parse','--is-shallow-repository'),'false','補成完整歷史');
  assert.deepEqual(r.missing,[C],'main 上的 commit 補完歷史就有了，只有別的分支的要另外抓');
  assert.equal(AR.isHeadAncestor(A,sh),true,'main 的舊 commit 是 HEAD 的祖先');
  assert.equal(AR.isHeadAncestor(H,sh),true,'HEAD 本身也算');
  assert.equal(g(sh,'cat-file','-t',C),'commit','別的分支的 commit 抓到了');
  assert.equal(AR.isHeadAncestor(C,sh),false,'反向：不在 HEAD 歷史裡的 commit 一定判斷成不是');
  assert.throws(()=>AR.makeRef(C,'a.txt',sh),/不是目前測試版本（HEAD）的祖先/,'反向：archive-ref 也拒絕');
  // 已經是完整歷史、commit 都在：什麼都不抓
  const r2=AF.ensureHistory(sh,[A,C],()=>{});assert.deepEqual(r2,{ok:true,missing:[]});
  // 抓不到的 commit：失敗，不是通過
  const r3=AF.ensureHistory(sh,['0'.repeat(40)],()=>{});assert.equal(r3.ok,false);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});

test('archive-fetch 呼叫 git 時不加 --filter、--depth（避開淺層＋過濾補歷史的 git 問題）',()=>{
 const code=fs.readFileSync(path.join(__dirname,'../tools/archive-fetch.cjs'),'utf8').split('\n').filter(l=>!/^\s*\/\//.test(l)).join('\n');
 const calls=[...code.matchAll(/spawnSync\('git',\[([^\]]*)\]/g)].map(m=>m[1]);
 assert.ok(calls.some(c=>/'--unshallow'/.test(c)),'淺層 clone 要補歷史');
 for(const c of calls)assert.doesNotMatch(c,/--filter|--depth/,'不能加過濾或深度：'+c);
});
