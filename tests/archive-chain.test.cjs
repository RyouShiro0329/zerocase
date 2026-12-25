// 封存改成指向 git 紀錄的檢查（主人 2026-12-07 定案，HANDOFF T-013）——每個 PR 都跑
// 1. 反向案例：最新一段套用 tools/archive-equivalence.cjs 的竄改案例，新檢查每一項都要擋下（整條鏈每一段、和舊檢查的對照在每週排程 tests/archive-chain-full.cjs）
// 2. 取檔：SHA-256 不符一定失敗；缺 commit 本機寫未測試、CI 直接失敗
// 3. tools/archive-ref.cjs 與證明鏈：不是目前測試版本（HEAD）祖先的 commit 一律拒絕（2026-12-07 改；每週驗證照舊要求 main 祖先）；淺層 clone 判斷不了也拒絕
// 4. 每個 PR 要用的封存檔：測試檔 AG.load([...]) 用到的名稱都在 chain.json「每個PR要用的封存檔」或最新一段裡（CI 只抓這些）
// 5. 結構反向案例：舊檔寫回路徑字串、同一個名稱兩種紀錄、子種子前面沒有對照組、段與段接不上、沒有完整版，都必須失敗
const test=require('node:test'),assert=require('node:assert');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const AG=require('./helpers/archive-git.cjs'),CH=require('./helpers/archive-chain.cjs');
const AR=require('../tools/archive-ref.cjs'),AF=require('../tools/archive-fetch.cjs');
const ROOT=path.join(__dirname,'..');
const ch=AG.chain(),last=ch.紀錄.at(-1);

test('反向案例：最新一段的竄改每一項都擋下，沒竄改時通過',t=>{
 const EQ=require('../tools/archive-equivalence.cjs');
 let store;
 try{store=EQ.newStore([last])}catch(e){if(e instanceof AG.Missing&&!AG.inCI()){t.skip('未測試：'+e.message);return}throw e}
 assert.doesNotThrow(()=>EQ.runNew(store,ch.紀錄,[last]));
 const r=EQ.mutateNew(last,store);
 assert.ok(r.length>=15,'最新一段套用的竄改案例太少：'+r.length);
 const miss=r.filter(x=>!x.訊息);
 assert.deepEqual(miss.map(x=>x.id+' '+x.說明),[],'這些竄改沒有被擋下');
 // 沒有讀不到檔這種假的「擋下」
 for(const x of r)assert.ok(!/讀不到/.test(x.訊息),x.id+' 是因為讀不到檔才失敗：'+x.訊息);
});

test('取檔：SHA-256 不符一定失敗；缺 commit 本機寫未測試、CI 直接失敗',()=>{
 const good=AG.named('v0.77.0/index.html');
 assert.throws(()=>AG.buf({...good,名稱:'測試',sha256:'0'.repeat(64)}),e=>!(e instanceof AG.Missing)&&/SHA-256 不符/.test(e.message));
 assert.throws(()=>AG.buf({...good,commit:good.commit.slice(0,7)}),/完整 40 碼/);
 const gone={名稱:'不存在',commit:'0'.repeat(40),路徑:'index.html',sha256:'1'.repeat(64)};
 assert.throws(()=>AG.buf(gone),AG.Missing);
 const ci=process.env.CI;
 try{
  // load() 只認 chain.json 裡的名稱；用假的 index 測不到，所以直接測判斷式：本機回傳未測試、CI 丟錯
  delete process.env.CI;
  const local=(()=>{try{AG.buf(gone)}catch(e){if(e instanceof AG.Missing&&!AG.inCI())return '未測試';throw e}})();
  assert.equal(local,'未測試');
  process.env.CI='true';
  assert.throws(()=>{try{AG.buf(gone)}catch(e){if(e instanceof AG.Missing&&!AG.inCI())return;throw e}},AG.Missing);
 }finally{if(ci===undefined)delete process.env.CI;else process.env.CI=ci}
});

// 2026-12-07（主人定案，雨聲與天氣 PR）：產生紀錄、每個 PR 的證明鏈檢查都改成「必須是目前測試版本（HEAD）的祖先」，可以引用本 PR 較早的 commit；
// 每週完整驗證照舊要求是 origin/main 的祖先（tests/archive-chain-full.cjs）。反向檢查：引用不在 HEAD 歷史裡的 commit 一定失敗。
test('archive-ref 與證明鏈：不是目前測試版本（HEAD）祖先的 commit 一律拒絕；本 PR 較早的 commit 可以；淺層 clone 判斷不了也拒絕',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zc-aref-'));
 const g=(...a)=>cp.execFileSync('git',a,{cwd:dir,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 const fake=(c,body)=>({紀錄:[{舊基準:{名稱:'測試/a.txt',commit:c,路徑:'a.txt',sha256:AR.sha256(Buffer.from(body))}}]});
 try{
  g('init','-q','-b','main');g('config','user.email','t@t');g('config','user.name','t');
  fs.writeFileSync(path.join(dir,'a.txt'),'一');g('add','.');g('commit','-q','-m','一');const A=g('rev-parse','HEAD');
  g('checkout','-q','-b','other');fs.writeFileSync(path.join(dir,'a.txt'),'三');g('commit','-q','-am','三');const C=g('rev-parse','HEAD');
  g('checkout','-q','main');g('checkout','-q','-b','topic');fs.writeFileSync(path.join(dir,'a.txt'),'二');g('commit','-q','-am','二');const B=g('rev-parse','HEAD');
  fs.writeFileSync(path.join(dir,'a.txt'),'四');g('commit','-q','-am','四');
  g('update-ref','refs/remotes/origin/main',A);
  const r=AR.makeRef(A,'a.txt',dir);
  assert.equal(r.commit,A);assert.equal(r.sha256,AR.sha256(Buffer.from('一')));
  // 本 PR 較早的 commit（還沒合併進 main）可以
  assert.equal(AR.makeRef(B,'a.txt',dir).commit,B);assert.equal(AR.isMainAncestor(B,dir),false,'B 還不是 main 的祖先（每週驗證才要求）');
  // 反向：別的分支上的 commit（不在 HEAD 歷史裡）一律拒絕
  assert.throws(()=>AR.makeRef(C,'a.txt',dir),/不是目前測試版本（HEAD）的祖先/);
  assert.deepEqual(CH.headAncestry(fake(C,'三'),dir),[C],'證明鏈檢查要抓到不在 HEAD 歷史裡的 commit');
  assert.deepEqual(CH.headAncestry(fake(B,'二'),dir),[],'本 PR 較早的 commit 通過');
  // 切回 main（B 不在 HEAD 歷史裡）就拒絕
  g('checkout','-q','main');assert.throws(()=>AR.makeRef(B,'a.txt',dir),/不是目前測試版本（HEAD）的祖先/);assert.deepEqual(CH.headAncestry(fake(B,'二'),dir),[B]);
  // 淺層 clone：判斷不了一律拒絕
  const sh=dir+'-shallow';cp.execFileSync('git',['clone','-q','--depth=1','--branch','main','file://'+dir,sh]);
  const gs=(...a)=>cp.execFileSync('git',a,{cwd:sh,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
  gs('fetch','-q','--depth=1','origin','topic');
  assert.throws(()=>AR.makeRef(gs('rev-parse','FETCH_HEAD'),'a.txt',sh),/淺層 clone 判斷不了|不是目前測試版本/);
  assert.throws(()=>CH.headAncestry(fake(gs('rev-parse','FETCH_HEAD'),'四'),sh),/淺層 clone 判斷不了/);
  fs.rmSync(sh,{recursive:true,force:true});
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
 // 命令列也一樣拒絕（結束碼 2）
 const r=cp.spawnSync(process.execPath,[path.join(ROOT,'tools/archive-ref.cjs'),'0'.repeat(40),'index.html'],{cwd:ROOT,encoding:'utf8'});
 assert.equal(r.status,2);assert.match(r.stderr,/archive-ref 拒絕/);
});

test('證明鏈引用的每個 commit 都是目前測試版本（HEAD）的祖先',t=>{
 let bad;
 try{bad=CH.headAncestry(ch)}catch(e){if(/淺層 clone 判斷不了|判斷不了/.test(e.message)&&!AG.inCI()){t.skip('未測試：'+e.message);return}throw e}
 assert.deepEqual(bad,[],'這些 commit 不在目前測試版本的歷史裡');
});

test('每個 PR 要用的封存檔：測試檔用到的名稱都會被 archive-fetch --pr 抓到',()=>{
 const want=new Set(AF.wanted('pr').map(r=>r.名稱));
 const used=[];
 for(const f of fs.readdirSync(__dirname).filter(f=>f.endsWith('.test.cjs'))){
  const src=fs.readFileSync(path.join(__dirname,f),'utf8');
  for(const m of src.matchAll(/AG\.load\(\[([^\]]*)\]\)/g))for(const n of m[1].matchAll(/'([^']+)'/g))used.push([f,n[1]]);
 }
 assert.ok(used.length>=10,'找到的封存檔用量太少，掃描可能壞了：'+used.length);
 assert.deepEqual(used.filter(([,n])=>!want.has(n)).map(x=>x.join('：')),[],'這些測試用到的封存檔不在 --pr 會抓的清單裡');
 // 最新一段的每一筆紀錄都在 --pr 清單裡
 for(const k of AG.REF_KEYS)if(AG.isRef(last[k]))assert.ok(want.has(last[k].名稱),k);
 // --all 涵蓋每一個名稱
 assert.equal(AF.wanted('all').length,Object.keys(AG.index()).length);
});

test('結構反向案例：舊檔寫回路徑、名稱兩種紀錄、子種子沒接對照組、段接不上、沒有完整版，都失敗',()=>{
 assert.doesNotThrow(()=>CH.structure(ch));
 const bad=f=>{const c=structuredClone(ch);f(c);return c};
 assert.throws(()=>CH.structure(bad(c=>{c.紀錄[0].舊基準='archive/v0.75.6/replay.json'})),/舊檔要寫成 git 紀錄/);
 assert.throws(()=>CH.structure(bad(c=>{c.紀錄[1].舊基準={...c.紀錄[1].舊基準,sha256:'0'.repeat(64)}})),/兩種不同的紀錄|接不上/);
 assert.throws(()=>CH.structure(bad(c=>{c.紀錄[1].種類='drop'})),/子種子那一段前面沒有接對照組/);
 assert.throws(()=>CH.structure(bad(c=>{c.紀錄[3].舊基準=c.紀錄[0].舊基準})),/接不上/);
 assert.throws(()=>CH.structure(bad(c=>{delete c.紀錄[2].差異完整版})),/差異完整版/);
 /* v0.82.1 起最新一段（rain-until）沒有重記函式效果：改成刪「最後一個有函式效果差異的那一段」的完整版（原本最新一段就是它） */
 assert.throws(()=>CH.structure(bad(c=>{delete c.紀錄.findLast(x=>x.函式效果差異).函式效果差異完整版})),/函式效果差異完整版/);
 assert.throws(()=>CH.structure(bad(c=>{c.紀錄.push(structuredClone(c.紀錄[4]))})),/combat-rule 只能用一次|接不上/);
 assert.throws(()=>CH.structure(bad(c=>{c.每個PR要用的封存檔.push('不存在/index.html')})),/不在 chain\.json/);
 /* v0.85.0 起最新一段是 hoteltext：最新一段複製一次（接得上）要擋在「同一組版本只能用一次」；hotelcost、rain-until 那一段改成指名複製 */
 /* v0.87.1：最新一段現在是 hotelchoice，改成複製最後一段 hoteltext 並插在它後面（一樣接得上）；要擋下的訊息不變 */
 assert.throws(()=>CH.structure(bad(c=>{const i=c.紀錄.findLastIndex(x=>x.種類==='hoteltext');const x=structuredClone(c.紀錄[i]);c.紀錄[i].新基準=x.舊基準;c.紀錄.splice(i+1,0,x)})),/hoteltext 同一組版本只能用一次/);
 /* v0.87.1 新增：hotelchoice 第二組（PR 3）也一樣，複製一次、換適用版本、換舊成品都擋下 */
 /* v0.87.3：最後一段現在是 hoteltext（T-024 第二段），這四條原本用 c.紀錄.at(-1) 指最後一段 hotelchoice，改成明確找最後一段 hotelchoice（複製的那一段插在它後面，一樣接得上）；要擋下的訊息不變 */
 const lastHch=c=>c.紀錄.findLastIndex(x=>x.種類==='hotelchoice');
 assert.throws(()=>CH.structure(bad(c=>{const i=lastHch(c),x=structuredClone(c.紀錄[i]);c.紀錄[i].新基準=x.舊基準;c.紀錄.splice(i+1,0,x)})),/hotelchoice 只能用一次/);
 assert.throws(()=>CH.structure(bad(c=>{c.紀錄[lastHch(c)].適用版本='v0.87.0'})),/不在 HCH_PAIRS/);
 assert.throws(()=>CH.structure(bad(c=>{c.紀錄[lastHch(c)].適用版本='v0.86.0'})),/hotelchoice 只能用一次/);
 assert.throws(()=>CH.structure(bad(c=>{const x=c.紀錄[lastHch(c)];x.舊成品={...x.舊成品,sha256:x.新成品.sha256}})),/兩種不同的紀錄|只改文字的那一份/);
 /* v0.87.3 新增：codex-ch（T-024 第一段）只能用一次、綁 v0.87.2 與 v0.87.1 成品；hoteltext 有「動作欄」規則的那一組綁舊成品、沒有規則的組不准帶動作欄白名單 */
 const cxc=c=>c.紀錄.findIndex(x=>x.種類==='codex-ch');
 assert.ok(cxc(ch)>=0,'證明鏈裡要有 codex-ch 那一段');
 assert.throws(()=>CH.structure(bad(c=>{const i=cxc(c),x=structuredClone(c.紀錄[i]);c.紀錄[i].新基準=x.舊基準;c.紀錄.splice(i+1,0,x)})),/codex-ch 只能用一次/);
 assert.throws(()=>CH.structure(bad(c=>{c.紀錄[cxc(c)].適用版本='v0.87.3'})),/v0\.87\.2|Expected values to be strictly equal/);
 assert.throws(()=>CH.structure(bad(c=>{const x=c.紀錄[cxc(c)];x.舊成品={...x.舊成品,名稱:'別份/index.html',sha256:'0'.repeat(64)}})),/不是 v0\.87\.1 的成品/);
 /* v0.87.5：最後一段現在是 fight-reading，這兩條原本用 c.紀錄.at(-1) 指最後一段 hoteltext，改成明確找最後一段 hoteltext；要擋下的訊息不變 */
 assert.throws(()=>CH.structure(bad(c=>{const x=c.紀錄.findLast(x=>x.種類==='hoteltext');assert.equal(x.適用版本,'v0.87.3');x.舊成品={...x.舊成品,名稱:'別份/index.html',sha256:'0'.repeat(64)}})),/「動作欄」規則綁的那一份/);
 assert.throws(()=>CH.structure(bad(c=>{c.紀錄.findLast(x=>x.種類==='hoteltext').適用版本='v0.87.0'})),/hoteltext 同一組版本只能用一次/);
 /* v0.87.5 fight-reading：只能一段、綁版本與舊成品 */
 /* v0.87.9：最後一段現在是 hotel-risk，這三條原本用 c.紀錄.at(-1) 指 fight-reading 那一段，改成明確找那一段；要擋下的訊息不變 */
 const fri=c=>c.紀錄.findIndex(x=>x.種類==='fight-reading');assert.ok(fri(ch)>=0,'證明鏈裡要有 fight-reading 那一段');
 assert.throws(()=>CH.structure(bad(c=>{c.紀錄[fri(c)].適用版本='v0.87.6'})),/'v0\.87\.6' == 'v0\.87\.5'/);
 assert.throws(()=>CH.structure(bad(c=>{const x=c.紀錄[fri(c)];x.舊成品={...x.舊成品,sha256:'0'.repeat(64)}})),/fight-reading 舊成品的紀錄不是/);
 assert.throws(()=>CH.structure(bad(c=>{const i=fri(c),x=structuredClone(c.紀錄[i]);c.紀錄[i].新基準=x.舊基準;c.紀錄.splice(i+1,0,x)})),/fight-reading 只能用一次/);
 /* v0.87.9 hotel-risk（T-019）：只能一段、綁版本與舊成品 */
 /* v0.88.0：最後一段現在是 hospital-1f，這三條原本用 c.紀錄.at(-1) 指 hotel-risk 那一段，改成明確找那一段；要擋下的訊息不變 */
 const hri=c=>c.紀錄.findIndex(x=>x.種類==='hotel-risk');assert.ok(hri(ch)>=0,'證明鏈裡要有 hotel-risk 那一段');
 assert.throws(()=>CH.structure(bad(c=>{c.紀錄[hri(c)].適用版本='v0.87.10'})),/'v0\.87\.10' == 'v0\.87\.9'/);
 assert.throws(()=>CH.structure(bad(c=>{const x=c.紀錄[hri(c)];x.舊成品={...x.舊成品,sha256:'0'.repeat(64)}})),/hotel-risk 舊成品的紀錄不是/);
 assert.throws(()=>CH.structure(bad(c=>{const i=hri(c),x=structuredClone(c.紀錄[i]);c.紀錄[i].新基準=x.舊基準;c.紀錄.splice(i+1,0,x)})),/hotel-risk 只能用一次/);
 /* v0.88.0 hospital-1f（醫院 PR 1）：只能一段、綁版本與舊成品 */
 /* v0.89.0：最後一段現在是 hospital-2f，這三條原本用 c.紀錄.at(-1) 指 hospital-1f 那一段，改成明確找那一段；要擋下的訊息不變 */
 const h1i=c=>c.紀錄.findIndex(x=>x.種類==='hospital-1f');assert.ok(h1i(ch)>=0,'證明鏈裡要有 hospital-1f 那一段');
 assert.throws(()=>CH.structure(bad(c=>{c.紀錄[h1i(c)].適用版本='v0.88.1'})),/'v0\.88\.1' == 'v0\.88\.0'/);
 assert.throws(()=>CH.structure(bad(c=>{const x=c.紀錄[h1i(c)];x.舊成品={...x.舊成品,sha256:'0'.repeat(64)}})),/hospital-1f 舊成品的紀錄不是/);
 assert.throws(()=>CH.structure(bad(c=>{const i=h1i(c),x=structuredClone(c.紀錄[i]);c.紀錄[i].新基準=x.舊基準;c.紀錄.splice(i+1,0,x)})),/hospital-1f 只能用一次/);
 /* v0.89.0 hospital-2f（醫院 PR 2）：只能一段、綁版本與舊成品 */
 /* v0.90.0：最後一段現在是 hospital-3f，這四條原本用 c.紀錄.at(-1) 指 hospital-2f 那一段，改成明確找那一段；要擋下的訊息不變（「只能用一次」那條改成和 hospital-1f 一樣插在那一段後面，才接得上後面的 hospital-3f） */
 const h2i=c=>c.紀錄.findIndex(x=>x.種類==='hospital-2f');assert.ok(h2i(ch)>=0,'證明鏈裡要有 hospital-2f 那一段');
 assert.throws(()=>CH.structure(bad(c=>{c.紀錄[h2i(c)].適用版本='v0.89.1'})),/'v0\.89\.1' == 'v0\.89\.0'/);
 /* 舊成品 v0.88.0/index.html 也是前一段的新成品：只改這一段的 SHA-256 會先撞到「兩種不同的紀錄」，所以兩段一起改，確認擋下的是綁定檢查 */
 assert.throws(()=>CH.structure(bad(c=>{const x=c.紀錄[h2i(c)],p=c.紀錄[h1i(c)];x.舊成品={...x.舊成品,sha256:'0'.repeat(64)};p.新成品={...p.新成品,sha256:'0'.repeat(64)}})),/hospital-2f 舊成品的紀錄不是/);
 assert.throws(()=>CH.structure(bad(c=>{const i=h2i(c),x=structuredClone(c.紀錄[i]);c.紀錄[i].新基準=x.舊基準;c.紀錄.splice(i+1,0,x)})),/hospital-2f 只能用一次/);
 /* v0.90.0 hospital-3f（醫院 PR 3）：只能一段、綁版本與舊成品 */
 /* v0.91.0：最後一段現在是 hospital-4f，這四條原本用 c.紀錄.at(-1) 指 hospital-3f 那一段，改成明確找那一段；要擋下的訊息不變（「只能用一次」那條同樣改成插在那一段後面） */
 const h3i=c=>c.紀錄.findIndex(x=>x.種類==='hospital-3f');assert.ok(h3i(ch)>=0,'證明鏈裡要有 hospital-3f 那一段');
 assert.throws(()=>CH.structure(bad(c=>{c.紀錄[h3i(c)].適用版本='v0.90.1'})),/'v0\.90\.1' == 'v0\.90\.0'/);
 /* 舊成品 v0.89.0/index.html 也是前一段（hospital-2f）的新成品，兩段一起改 */
 assert.throws(()=>CH.structure(bad(c=>{const x=c.紀錄[h3i(c)],p=c.紀錄[h2i(c)];x.舊成品={...x.舊成品,sha256:'0'.repeat(64)};p.新成品={...p.新成品,sha256:'0'.repeat(64)}})),/hospital-3f 舊成品的紀錄不是/);
 assert.throws(()=>CH.structure(bad(c=>{const i=h3i(c),x=structuredClone(c.紀錄[i]);c.紀錄[i].新基準=x.舊基準;c.紀錄.splice(i+1,0,x)})),/hospital-3f 只能用一次/);
 /* v0.91.0 hospital-4f（醫院 PR 4）：只能一段、綁版本與舊成品 */
 /* v0.92.0：最後一段現在是 hospital-b1，這四條原本用 c.紀錄.at(-1) 指 hospital-4f 那一段，改成明確找那一段；要擋下的訊息不變（「只能用一次」那條同樣改成插在那一段後面） */
 const h4i=c=>c.紀錄.findIndex(x=>x.種類==='hospital-4f');assert.ok(h4i(ch)>=0,'證明鏈裡要有 hospital-4f 那一段');
 assert.throws(()=>CH.structure(bad(c=>{c.紀錄[h4i(c)].適用版本='v0.91.1'})),/'v0\.91\.1' == 'v0\.91\.0'/);
 /* 舊成品 v0.90.0/index.html 也是前一段（hospital-3f）的新成品，兩段一起改 */
 assert.throws(()=>CH.structure(bad(c=>{const x=c.紀錄[h4i(c)],p=c.紀錄[h3i(c)];x.舊成品={...x.舊成品,sha256:'0'.repeat(64)};p.新成品={...p.新成品,sha256:'0'.repeat(64)}})),/hospital-4f 舊成品的紀錄不是/);
 assert.throws(()=>CH.structure(bad(c=>{const i=h4i(c),x=structuredClone(c.紀錄[i]);c.紀錄[i].新基準=x.舊基準;c.紀錄.splice(i+1,0,x)})),/hospital-4f 只能用一次/);
 /* v0.92.0 hospital-b1（醫院 PR 5）：只能一段、綁版本與舊成品 */
 /* v0.93.0：最後一段現在是 street-jv，這四條原本用 c.紀錄.at(-1) 指 hospital-b1 那一段，改成明確找那一段；要擋下的訊息不變（「只能用一次」那條同樣改成插在那一段後面） */
 const hbi=c=>c.紀錄.findIndex(x=>x.種類==='hospital-b1');assert.ok(hbi(ch)>=0,'證明鏈裡要有 hospital-b1 那一段');
 assert.throws(()=>CH.structure(bad(c=>{c.紀錄[hbi(c)].適用版本='v0.92.1'})),/'v0\.92\.1' == 'v0\.92\.0'/);
 /* 舊成品 v0.91.0/index.html 也是前一段（hospital-4f）的新成品，兩段一起改 */
 assert.throws(()=>CH.structure(bad(c=>{const x=c.紀錄[hbi(c)],p=c.紀錄[h4i(c)];x.舊成品={...x.舊成品,sha256:'0'.repeat(64)};p.新成品={...p.新成品,sha256:'0'.repeat(64)}})),/hospital-b1 舊成品的紀錄不是/);
 assert.throws(()=>CH.structure(bad(c=>{const i=hbi(c),x=structuredClone(c.紀錄[i]);c.紀錄[i].新基準=x.舊基準;c.紀錄.splice(i+1,0,x)})),/hospital-b1 只能用一次/);
 /* v0.93.0 street-jv（街區 PR 1）：只能一段、綁版本與舊成品 */
 /* v0.94.0：最後一段現在是 street-km，這四條原本用 c.紀錄.at(-1) 指 street-jv 那一段，改成明確找那一段；要擋下的訊息不變（「只能用一次」那條同樣改成插在那一段後面） */
 const jvi=c=>c.紀錄.findIndex(x=>x.種類==='street-jv');assert.ok(jvi(ch)>=0,'證明鏈裡要有 street-jv 那一段');
 assert.throws(()=>CH.structure(bad(c=>{c.紀錄[jvi(c)].適用版本='v0.93.1'})),/'v0\.93\.1' == 'v0\.93\.0'/);
 assert.throws(()=>CH.structure(bad(c=>{const x=c.紀錄[jvi(c)];x.舊成品={...x.舊成品,sha256:'0'.repeat(64)}})),/street-jv 舊成品的紀錄不是/);
 assert.throws(()=>CH.structure(bad(c=>{const i=jvi(c),x=structuredClone(c.紀錄[i]);c.紀錄[i].新基準=structuredClone(x.舊基準);c.紀錄.splice(i+1,0,x)})),/street-jv 只能用一次/);
 /* v0.94.0 street-km（街區 PR 2）：只能一段、綁版本與舊成品 */
 /* v0.95.0：最後一段現在是 street-qu，這三條原本用 c.紀錄.at(-1) 指 street-km 那一段，改成明確找那一段；要擋下的訊息不變（「只能用一次」那條同樣改成插在那一段後面） */
 const kmi=c=>c.紀錄.findIndex(x=>x.種類==='street-km');assert.ok(kmi(ch)>=0,'證明鏈裡要有 street-km 那一段');
 assert.throws(()=>CH.structure(bad(c=>{c.紀錄[kmi(c)].適用版本='v0.94.1'})),/'v0\.94\.1' == 'v0\.94\.0'/);
 /* 舊成品 v0.93.0/index.html 也是前一段（street-jv）的新成品，兩段一起改 */
 assert.throws(()=>CH.structure(bad(c=>{const x=c.紀錄[kmi(c)],p=c.紀錄[jvi(c)];x.舊成品={...x.舊成品,sha256:'0'.repeat(64)};p.新成品={...p.新成品,sha256:'0'.repeat(64)}})),/street-km 舊成品的紀錄不是/);
 assert.throws(()=>CH.structure(bad(c=>{const i=kmi(c),x=structuredClone(c.紀錄[i]);c.紀錄[i].新基準=structuredClone(x.舊基準);c.紀錄.splice(i+1,0,x)})),/street-km 只能用一次/);
 /* v0.95.0 street-qu（街區 PR 3）：只能一段、綁版本與舊成品 */
 assert.equal(ch.紀錄.at(-1).種類,'street-qu');
 assert.throws(()=>CH.structure(bad(c=>{c.紀錄.at(-1).適用版本='v0.95.1'})),/'v0\.95\.1' == 'v0\.95\.0'/);
 /* 舊成品 v0.94.0/index.html 也是前一段（street-km）的新成品，兩段一起改 */
 assert.throws(()=>CH.structure(bad(c=>{const x=c.紀錄.at(-1),p=c.紀錄[kmi(c)];x.舊成品={...x.舊成品,sha256:'0'.repeat(64)};p.新成品={...p.新成品,sha256:'0'.repeat(64)}})),/street-qu 舊成品的紀錄不是/);
 assert.throws(()=>CH.structure(bad(c=>{const x=structuredClone(c.紀錄.at(-1));c.紀錄.at(-1).新基準=structuredClone(x.舊基準);c.紀錄.push(x)})),/street-qu 只能用一次/);
 /* v0.86.1：v0.86.0 已經在 HT_PAIRS 裡（改成 v0.86.0 會先撞到「同一組版本只能用一次」），這一條改用不存在的版本；另外補一條撞版本的 */
  /* v0.87.1：最後一段現在是 hotelchoice（PR 3 第二段），這兩條原本用 c.紀錄.at(-1) 指最後一段 hoteltext，改成明確找最後一段 hoteltext；檢查內容不變 */
 assert.throws(()=>CH.structure(bad(c=>{c.紀錄.findLast(x=>x.種類==='hoteltext').適用版本='v0.99.0'})),/不在 HT_PAIRS/);
 assert.throws(()=>CH.structure(bad(c=>{c.紀錄.findLast(x=>x.種類==='hoteltext').適用版本='v0.86.0'})),/hoteltext 同一組版本只能用一次/);
 /* hotelchoice 只適用 v0.86.0：用第二次、換適用版本、舊成品不是只改文字的那一份，都擋下 */
 assert.throws(()=>CH.structure(bad(c=>{const i=c.紀錄.findIndex(x=>x.種類==='hotelchoice');const x=structuredClone(c.紀錄[i]);c.紀錄.at(-1).新基準=structuredClone(x.舊基準);x.新基準='replay.json';c.紀錄.push(x)})),/hotelchoice 只能用一次/);
 assert.throws(()=>CH.structure(bad(c=>{c.紀錄.find(x=>x.種類==='hotelchoice').適用版本='v0.86.1'})),/v0\.86\.0|Expected values to be strictly equal/);
 assert.throws(()=>CH.structure(bad(c=>{const x=c.紀錄.find(x=>x.種類==='hotelchoice');x.舊成品={...x.舊成品,sha256:x.新成品.sha256}})),/兩種不同的紀錄|只改文字的那一份/);
 assert.throws(()=>CH.structure(bad(c=>{const i=c.紀錄.findIndex(x=>x.種類==='hotelcost');const x=structuredClone(c.紀錄[i]);x.舊基準=c.紀錄.at(-1).新基準;x.新基準='replay.json';c.紀錄.at(-1).新基準=structuredClone(c.紀錄.at(-1).舊基準);c.紀錄.push(x)})),/hotelcost 只能用一次|接不上/);
 assert.throws(()=>CH.structure(bad(c=>{const i=c.紀錄.findIndex(x=>x.種類==='rain-until');const x=structuredClone(c.紀錄[i]);x.舊基準=c.紀錄.at(-1).新基準;x.新基準='replay.json';c.紀錄.push(x)})),/rain-until 只能用一次/);
});
