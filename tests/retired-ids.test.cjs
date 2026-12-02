// 已退役的選項、事件、節點代號不准再用（Claude 2026-12-02，主人選定的自動檢查第 10 項；docs/RULES.md 三之二第 4 條）
// 清單：tests/baselines/retired-ids.json（刪內容時加一組在最後面）。代號怎麼取見 tests/helpers/retired-ids.cjs。
// 1. 現在遊戲的代號出現在清單裡 → 失敗。
// 2. 倉庫裡的內容快照基準有、現在遊戲沒有的代號，必須已經在清單裡（刪了要登記）。
// 3. 基準分支（origin/main，CI 上是 PR 要合進去的分支）的內容快照有、現在沒有的，也必須在清單裡：
//    刪內容的 PR 跑過 --update-snapshot 之後，第 2 項就比不出來了，靠這一項擋（主人 2026-12-02 選 A）。找不到基準分支時這一項寫成未測試，不當通過。
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs');
const X=require('./helpers/retired-ids.cjs');
const S=require('./helpers/content-snapshot.cjs');
const path=require('node:path'),os=require('node:os');
// 反向檢查用：在 index.html 的最後（layout() 之前）多加一段程式，寫到暫存檔（不改倉庫裡的檔案）
function patched(extra){const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');const k=html.lastIndexOf('\nlayout();');assert.ok(k>0);const f=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'zc-ret-')),'index.html');fs.writeFileSync(f,html.slice(0,k)+'\n'+extra+html.slice(k));return f}

let cache=null;
const nowIds=()=>cache||(cache=X.idsOf(S.snapshot()));

test('清單本身：每組都有版本和刪除清單、刪除清單檔存在、代號不重複',()=>{
 const j=JSON.parse(fs.readFileSync(X.LIST,'utf8'));
 assert.ok(j.清單.length>=2);
 const seen=new Set();
 for(const g of j.清單){
  assert.match(g.版本,/^v\d+\.\d+\.\d+$/);
  assert.ok(fs.existsSync(require('node:path').join(__dirname,'..',g.刪除清單)),g.刪除清單+' 不存在');
  for(const k of X.KINDS)for(const x of g[k]||[]){assert.ok(!seen.has(k+x),`${k} ${x} 重複`);seen.add(k+x)}
 }
 const r=X.retired();
 assert.ok(r.選項.size>=84&&r.事件.size>=36&&r.節點.size>=36,'2026-12-02 整理時是選項 84、事件 36、節點 36，只能加不能刪');
});

test('現在遊戲的選項、事件、節點代號沒有用到已退役的代號',()=>{
 const bad=X.reused(nowIds(),X.retired());
 assert.deepEqual(bad,[],'用到已退役的代號（刪掉的代號不再重複使用，請換一個新的）：\n'+bad.join('\n'));
});

test('倉庫裡的內容快照基準有、現在沒有的代號，都已經列在退役清單',()=>{
 const old=X.idsOf(JSON.parse(fs.readFileSync(S.BASELINE,'utf8')));
 const bad=X.unregistered(old,nowIds(),X.retired());
 assert.deepEqual(bad,[],'刪了代號沒有登記，請加進 tests/baselines/retired-ids.json：\n'+bad.join('\n'));
});

test('基準分支的內容快照有、現在沒有的代號，都已經列在退役清單',t=>{
 const snap=X.baseSnapshot();
 if(!snap){t.skip('未測試：找不到基準分支 '+(process.env.QA_BASE||'origin/main')+'（要先 git fetch origin main）');return}
 const bad=X.unregistered(X.idsOf(snap),nowIds(),X.retired());
 assert.deepEqual(bad,[],'和基準分支比，刪了代號沒有登記，請加進 tests/baselines/retired-ids.json：\n'+bad.join('\n'));
});

test('反向檢查：遊戲裡重用退役代號、刪掉代號沒登記，都會失敗',()=>{
 // 1. 把一個現有選項的代號改成已退役的 A3c.3、加一張代號是已退役 lights 的事件、加一個已退役的節點 AK1
 const snapNow=S.snapshot(patched("N.A3c.c[0].id='A3c.3';EVPOOL.push({id:'lights',t:'測試',c:[]});N.AK1={L:'A',n:'測試',t:'',c:[]};"));
 const bad=X.reused(X.idsOf(snapNow),X.retired());
 for(const x of ['選項 A3c.3','事件 lights','節點 AK1'])assert.ok(bad.includes(x),x+' 沒有抓到：'+bad);
 // 2. 刪掉一個選項、一張事件、一個節點，沒有登記
 const now2=X.idsOf(S.snapshot(patched("N.Z0.c.pop();EVPOOL.splice(EVPOOL.findIndex(e=>e.id==='atm'),1);delete N.W0;")));
 const old=X.idsOf(JSON.parse(fs.readFileSync(S.BASELINE,'utf8')));
 const miss=X.unregistered(old,now2,X.retired());
 assert.ok(miss.includes('事件 atm'),'刪事件沒抓到：'+miss);
 assert.ok(miss.includes('節點 W0'),'刪節點沒抓到：'+miss);
 assert.ok(miss.some(x=>x.startsWith('選項 Z0.')),'刪選項沒抓到：'+miss);
 assert.ok(miss.some(x=>x.startsWith('選項 atm.')),'刪事件時事件的選項沒抓到：'+miss);
 // 還原：沒動的遊戲通過
 assert.deepEqual(X.reused(nowIds(),X.retired()),[]);
});
