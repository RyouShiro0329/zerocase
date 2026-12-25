// v0.91.0 醫院 PR 4 的重播對照工具（tools/hospital-4f-diff.cjs，主人 2026-12-25 核准；只適用 v0.90.0→v0.91.0）：30 組一步都不准不同，沒有任何換字或放行
const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../tools/hospital-4f-diff.cjs'),E=require('../tools/exploration-reading-diff.cjs'),R=require('../tools/replay-compare.cjs');
// 封存成品從 git 紀錄取出（tests/helpers/archive-git.cjs 先驗 chain.json 記的 SHA-256）；本機缺 commit 寫未測試，CI 直接失敗
const AG=require('./helpers/archive-git.cjs'),ARC=AG.load(['v0.90.0/index.html','v0.91.0/index.html','v0.89.0/index.html']);
if(!ARC.ok){test('醫院 PR 4 重播對照工具檢查',{skip:ARC.reason},()=>{});return}
const old=ARC.files['v0.90.0/index.html'],nu=ARC.files['v0.91.0/index.html'];
// 第 22 組：走進醫院、上到二樓、三樓（離四樓最近的一組），反向案例都從它複製
const cs=R.cases().find(c=>c.id===22);
let fixture;const get=()=>fixture||(fixture=Promise.all([E.capture(cs,old),E.capture(cs,nu)]));
const copy=x=>({rows:x.rows.map(r=>({...r})),record:{...x.record,steps:x.record.steps.slice()}});

test('對照工具只記錄不改行為：兩邊的紀錄等於正式重播，而且逐步相同、走進過醫院但沒有走進四樓',async()=>{
 const [a,b]=await get(),r=D.compareCase(cs,a,b);
 assert.deepEqual(a.record,await R.runCase(cs,{html:old}));assert.deepEqual(b.record,await R.runCase(cs,{html:nu}));
 assert.equal(r.刪除前總雜湊,r.刪除後總雜湊);assert.deepEqual(a.record,b.record);
 const lv=new Set(b.rows.map(r=>r.G.lv));assert.ok(lv.has('OS'),'這一組要走到二樓');assert.ok(!lv.has('OF'));
});

test('反向檢查：任何一步不同、步數不同、結局不同、走進四樓都必須失敗',async()=>{
 const [a,b]=await get(),mid=Math.floor(b.rows.length/2);
 const bad=(name,f,re)=>{const x=copy(a),y=copy(b);f(x,y);assert.throws(()=>D.compareCase(cs,x,y),re,name)};
 bad('中間一步不同',(x,y)=>{y.record.steps[mid]='f'.repeat(20)},new RegExp('第 '+mid+' 步不同'));
 bad('最後一步不同',(x,y)=>{y.record.steps[y.record.steps.length-1]='f'.repeat(20)},/步不同/);
 bad('新版少一步',(x,y)=>{y.record.steps.pop();y.rows.pop()},/步不同/);
 bad('新版多一步',(x,y)=>{y.record.steps.push('f'.repeat(20))},/步不同/);
 bad('結局不同',(x,y)=>{y.record.result='別的結局'},/結局或錯誤/);
 bad('多一個錯誤',(x,y)=>{y.record.errors=['壞了']},/結局或錯誤/);
 bad('總雜湊不同',(x,y)=>{y.record.all='0'.repeat(64)},/總雜湊/);
 // 兩邊雜湊相同、但有一步在四樓：這支工具不適用
 bad('舊版走進四樓（樓層）',(x,y)=>{x.rows[mid].G={...x.rows[mid].G,lv:'OF'}},/舊版走進四樓/);
 bad('新版走進四樓（節點 O2）',(x,y)=>{y.rows[mid].G={...y.rows[mid].G,node:'O2'}},/新版走進四樓/);
 bad('做之前的節點在四樓',(x,y)=>{y.rows[mid].node='OF3b'},/新版走進四樓/);
});

test('四樓節點的判斷：O2 和 OF 開頭的算四樓，別的醫院樓層不算',()=>{
 for(const id of ['O2','OF1','OF2a','OF9','OFx','OFD22'])assert.ok(D.isF4(id),id);
 for(const id of ['O0','OE13','OS0','OSS','OT0','OTx','OB7','Orv','',null,undefined])assert.ok(!D.isF4(id),String(id));
});

test('只適用 v0.90.0→v0.91.0，而且舊的一邊必須是 v0.90.0 那一份成品',()=>{
 assert.doesNotThrow(()=>D.checkVersions(old,nu));
 assert.throws(()=>D.checkVersions(nu,nu),/只適用/);
 assert.throws(()=>D.checkVersions(ARC.files['v0.89.0/index.html'],nu),/只適用/);
 assert.throws(()=>D.checkVersions(old,old),/只適用/);
 // 版本號對、內容被改過：SHA-256 擋下
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),p=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'h4f-')),'x.html');
 fs.writeFileSync(p,fs.readFileSync(old,'utf8')+'\n');
 try{assert.throws(()=>D.checkVersions(p,nu),/必須是 v0\.90\.0 的成品/)}finally{fs.rmSync(path.dirname(p),{recursive:true,force:true})}
});
