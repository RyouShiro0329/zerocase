const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const D=require('../tools/exploration-reading-diff.cjs'),R=require('../tools/replay-compare.cjs');
// 2026-12-07（HANDOFF T-013）：封存成品改從 git 紀錄取出（tests/helpers/archive-git.cjs 先驗 chain.json 記的 SHA-256）；本機缺 commit 寫未測試，CI 直接失敗
const AG=require('./helpers/archive-git.cjs'),ARC=AG.load(['v0.76.1/index.html','v0.76.2/index.html','v0.76.3/index.html','v0.76.1/replay.json','v0.76.2/replay.json']);
if(!ARC.ok){require('node:test')('閱讀差異歷史工具檢查',{skip:ARC.reason},()=>{});return}
const old=ARC.files['v0.76.1/index.html'],nu=ARC.files['v0.76.2/index.html'];
const cs=R.cases().find(c=>c.id===2);
let fixture;
const get=()=>fixture||(fixture=Promise.all([D.capture(cs,old),D.capture(cs,nu)]));
test('閱讀差異工具只記錄不改行為：完整原始雜湊等於正式重播，新增確認逐步覆蓋',async()=>{
 const [a,b]=await get(),r=D.compareRows(cs,a,b);
 assert.deepEqual(a.record,await R.runCase(cs,{html:old}));assert.deepEqual(b.record,await R.runCase(cs,{html:nu}));
 assert.ok(r.閱讀確認數>0);assert.equal(r.逐步證明.length,a.rows.length);assert.equal(b.rows.length,a.rows.length+r.閱讀確認數);
});
test('閱讀對照反向檢查：改數值、敘述、選項、亂數或把確認標成其他動作都必須失敗',async()=>{
 const [a,b]=await get();
 const mutations=[
  x=>x.rows.forEach(r=>r.G.players[0].hp--),
  x=>x.rows.forEach(r=>r.logs.push({h:'竄改敘述',c:'lore',i:false})),
  x=>x.rows.forEach(r=>{if(r.ch)r.ch.push(['竄改選項'])}),
  x=>x.rows.forEach(r=>r.rng=(r.rng||0)+1),
  x=>x.rows.forEach(r=>{if(r.reading)r.action='其他動作'})
 ];
 for(const mutate of mutations){const copy=structuredClone(b);mutate(copy);assert.throws(()=>D.compareRows(cs,a,copy),'不能接受未授權差異')}
});
test('歷史閱讀差異只接受兩個核可版本組合，拒絕其他版本，不綁定未來根目錄成品',async()=>{
 const final=ARC.files['v0.76.3/index.html'];
 const checked=await D.diff({oldHtml:nu,newHtml:final,base:ARC.files['v0.76.2/replay.json'],only:[2]});
 assert.equal(checked.evidence.種類,'reading-split');assert.equal(checked.evidence.組[0].刪除前總雜湊,checked.evidence.組[0].刪除後總雜湊);
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zc-reading-version-'));
 try{const p=path.join(dir,'future.html');fs.writeFileSync(p,fs.readFileSync(nu,'utf8').replace('"v": "0.76.2"','"v": "0.76.3"'));
  await assert.rejects(()=>D.diff({oldHtml:old,newHtml:p,base:ARC.files['v0.76.1/replay.json'],only:[2]}),/新版限定/);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
