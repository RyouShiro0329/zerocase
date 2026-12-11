// v0.87.5 開戰前先按「繼續」的重播對照工具（tools/fight-reading-diff.cjs，主人 2026-12-11 定案，只適用 v0.87.4→v0.87.5）
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const D=require('../tools/fight-reading-diff.cjs'),E=require('../tools/exploration-reading-diff.cjs'),R=require('../tools/replay-compare.cjs');
// 封存成品從 git 紀錄取出（tests/helpers/archive-git.cjs 先驗 chain.json 記的 SHA-256）；本機缺 commit 寫未測試，CI 直接失敗
const AG=require('./helpers/archive-git.cjs'),ARC=AG.load(['v0.87.3/index.html','v0.87.4/index.html','v0.87.5/index.html']);
if(!ARC.ok){test('開戰確認差異工具檢查',{skip:ARC.reason},()=>{});return}
const old=ARC.files['v0.87.4/index.html'],nu=ARC.files['v0.87.5/index.html'];
const cs=R.cases().find(c=>c.id===2);/* 第 2 組：50 步、2 個開戰確認，跑得快 */
let fixture;const get=()=>fixture||(fixture=Promise.all([E.capture(cs,old),E.capture(cs,nu)]));

test('對照工具只記錄不改行為：兩邊的紀錄等於正式重播；每個舊步對到新的一步或兩步',async()=>{
 const [a,b]=await get(),r=D.compareRows(cs,a,b);
 assert.deepEqual(a.record,await R.runCase(cs,{html:old}));assert.deepEqual(b.record,await R.runCase(cs,{html:nu}));
 assert.ok(r.開戰確認數>0);assert.equal(r.逐步證明.length,a.rows.length);assert.equal(b.rows.length,a.rows.length+r.開戰確認數);
 for(const s of r.逐步證明){assert.equal(s.狀態雜湊[0],s.狀態雜湊[1]);assert.equal(s.選項雜湊[0],s.選項雜湊[1]);assert.equal(s.敘述雜湊[0],s.敘述雜湊[1]);assert.equal(s.亂數狀態[0],s.亂數狀態[1])}
 /* 多出來的那一步：新版在等「繼續」，舊版那一步已經在戰鬥裡 */
 for(const s of r.逐步證明.filter(s=>s.開戰確認)){const w=b.rows[s.新步[0]],o=a.rows[s.舊步];assert.equal(w.G.phase,'gw');assert.ok(w.G.gw.fight);assert.equal(o.G.phase,'fight')}
});

test('反向檢查：改數值、敘述、選項、亂數、多一句提示、把確認換成別的動作、等待不是開戰前的，都必須失敗',async()=>{
 const [a,b]=await get();
 const firstWait=x=>x.rows.findIndex(r=>r.G.phase==='gw'&&r.G.gw&&r.G.gw.fight);
 const mutations={
  '生命少 1':x=>x.rows.forEach(r=>r.G.players[0].hp--),
  '按下去之後時間多 1 分鐘':x=>{x.rows[firstWait(x)+1].G.clock++},
  '多一行敘述':x=>x.rows.forEach(r=>r.logs.push({h:'竄改敘述',c:'lore',i:false})),
  '等待時多一句提示':x=>{x.rows[firstWait(x)].logs.push({h:'準備好了，再按「繼續」。',c:'sys',i:true})},
  '多一個選項':x=>x.rows.forEach(r=>{if(r.ch)r.ch.push(['竄改選項'])}),
  '亂數多抽一次':x=>x.rows.forEach(r=>r.rng=(r.rng||0)+1),
  '確認那一步換成別的動作':x=>x.rows.forEach(r=>{if(r.reading)r.action='其他動作'}),
  '等待不是開戰前的（沒有 fight）':x=>{delete x.rows[firstWait(x)].G.gw.fight},
  '按下去之後沒有開戰':x=>{const r=x.rows[firstWait(x)+1];r.G.fight=null;r.G.phase='node'},
  '少了按繼續那一步':x=>{x.rows.splice(firstWait(x)+1,1)},
  '結局不同':x=>{x.record.result='ending:END_evac'}
 };
 for(const [name,mutate] of Object.entries(mutations)){const copy=structuredClone(b);mutate(copy);let ok=false;try{D.compareRows(cs,a,copy)}catch(e){ok=true}assert.ok(ok,name+' 沒有被擋下')}
 /* 舊版那一步沒有開戰，新版卻多等一次：擋下 */
 {const oa=structuredClone(a),i=firstWait(b);/* 第一個開戰確認之前兩邊步數相同 */assert.equal(oa.rows[i].G.phase,'fight');oa.rows[i].G.fight=null;oa.rows[i].G.phase='node';assert.throws(()=>D.compareRows(cs,oa,b),/舊版這一步沒有開戰/)}
 assert.doesNotThrow(()=>D.compareRows(cs,a,structuredClone(b)));
});

test('只適用 v0.87.4→v0.87.5，舊的一邊綁成品 SHA-256：別的版本、別份成品都拒絕',()=>{
 assert.deepEqual(D.checkVersions(old,nu),{ov:'0.87.4',nv:'0.87.5'});
 assert.throws(()=>D.checkVersions(ARC.files['v0.87.3/index.html'],nu),/只適用 v0\.87\.4→v0\.87\.5/);
 assert.throws(()=>D.checkVersions(old,old),/只適用/);assert.throws(()=>D.checkVersions(nu,nu),/只適用/);
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zc-fight-reading-')),fake=path.join(dir,'index.html');
 fs.writeFileSync(fake,fs.readFileSync(old,'utf8')+'\n<!-- 別份 -->');
 assert.throws(()=>D.checkVersions(fake,nu),/舊的一邊必須是 v0\.87\.4 的成品/);
 fs.rmSync(dir,{recursive:true,force:true});
 assert.equal(D.FR_OLD_SHA,AG.named('v0.87.4/index.html').sha256);
});
