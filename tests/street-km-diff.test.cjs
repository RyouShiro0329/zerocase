// v0.94.0 街區 PR 2 的重播對照工具（tools/street-km-diff.cjs，主人 2026-12-25 核准，比照街區 PR 1 的 street-jv；只適用 v0.93.0→v0.94.0）
const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../tools/street-km-diff.cjs'),E=require('../tools/exploration-reading-diff.cjs'),R=require('../tools/replay-compare.cjs');
// 封存成品從 git 紀錄取出（tests/helpers/archive-git.cjs 先驗 chain.json 記的 SHA-256）；本機缺 commit 寫未測試，CI 直接失敗
const AG=require('./helpers/archive-git.cjs'),ARC=AG.load(['v0.93.0/index.html','v0.94.0/index.html','v0.92.1/index.html']);
if(!ARC.ok){test('街區 PR 2 重播對照工具檢查',{skip:ARC.reason},()=>{});return}
const old=ARC.files['v0.93.0/index.html'],nu=ARC.files['v0.94.0/index.html'];
// 第 1 組：第 97 步從岔路 J5 走進便利商店 M1；第 3 組：第 21 步從 J5 走進後巷 K1（比較糟的那一邊）；第 8 組：沒有走進去，只換字；第 24 組：起點就在 K1；第 16 組：沒有走進去、完全相同
const C=id=>R.cases().find(c=>c.id===id),M=97,K=21,PRE=95;
const fx={};const get=id=>fx[id]||(fx[id]=Promise.all([E.capture(C(id),old),E.capture(C(id),nu)]));
const copy=x=>({rows:x.rows.map(r=>({...r})),record:{...x.record,steps:x.record.steps.slice()}});
const raw=(x,i,f)=>{const o=JSON.parse(x.rows[i].raw);f(o);x.rows[i].raw=JSON.stringify(o)};

test('對照工具只記錄不改行為：兩邊的紀錄等於正式重播；走進去的步驟、用到的放行都列得出來',async()=>{
 for(const [id,first,k,to,worse] of [[1,PRE,M,'M1',undefined],[3,19,K,'K1',1]]){const [a,b]=await get(id),r=D.compareCase(C(id),a,b);
  assert.deepEqual(a.record,await R.runCase(C(id),{html:old}));assert.deepEqual(b.record,await R.runCase(C(id),{html:nu}));
  assert.equal(r.第一個差異步驟,first);assert.deepEqual([r.走進去的步驟.步,r.走進去的步驟.走法,r.走進去的步驟.做之前,r.走進去的步驟.去處],[k,'走進去','J5',to]);
  assert.deepEqual(r.放行,['J5.tx']);assert.equal(r.比較糟,worse);assert.deepEqual(a.record.steps.slice(0,first),b.record.steps.slice(0,first))}
 const [a,b]=await get(24),s=D.compareCase(C(24),a,b);assert.deepEqual([s.第一個差異步驟,s.走進去的步驟.走法,s.走進去的步驟.做之前,s.放行],[0,'起點','K1',[]]);
 const [c,d]=await get(8),t=D.compareCase(C(8),c,d);assert.equal(t.走進去的步驟,null);assert.deepEqual(t.放行,['V3 地圖',D.KM_TEXT[1][1],D.KM_TEXT[0][1]].sort());
 const [e,f]=await get(16),u=D.compareCase(C(16),e,f);assert.equal(u.走進去的步驟,null);assert.deepEqual(u.放行,[]);assert.ok(!('第一個差異步驟' in u));assert.deepEqual(e.record,f.record);
});

test('反向檢查：規則以外的任何差異都必須失敗',async()=>{
 const P={};for(const id of [1,3,8,24,16])P[id]=await get(id);
 const bad=(id,name,f,re)=>{const [a,b]=P[id],x=copy(a),y=copy(b);f(x,y);assert.throws(()=>D.compareCase(C(id),x,y),re,name)};
 // 走進便利商店、後巷的那一步
 for(const [id,k,to] of [[1,M,'M1'],[3,K,'K1']]){
  bad(id,'本文後面多一行敘事',(x,y)=>raw(y,k,o=>o.LOG.push(['多一行','sys'])),/本文以外的敘事紀錄不同/);
  bad(id,'本文換成別種敘事',(x,y)=>raw(y,k,o=>{const p=JSON.parse(x.rows[k].raw).LOG,i=o.LOG.findIndex((l,j)=>JSON.stringify(l)!==JSON.stringify(p[j]));o.LOG[i][1]='bad'}),/不是本文/);
  bad(id,'旗標不同',(x,y)=>raw(y,k,o=>{o.G.flags.zz=1}),/xp 以外的遊戲狀態不同/);
  bad(id,'時間不同',(x,y)=>raw(y,k,o=>{o.G.clock+=1}),/xp 以外的遊戲狀態不同/);
  bad(id,'體力不同',(x,y)=>raw(y,k,o=>{o.G.players[0].hp-=1}),/xp 以外的遊戲狀態不同/);
  bad(id,'亂數不同',(x,y)=>{y.rows[k].rng=(y.rows[k].rng||0)+1},/亂數狀態不同/);
  bad(id,'動作不同',(x,y)=>{y.rows[k].action='選項 9 別的'},/決策改變/);
  bad(id,'新版 xp 已經走過別張卡',(x,y)=>raw(y,k,o=>{o.G.xp.seen.push('K2')}),/只走過/);
  bad(id,'新版 xp 記成別的地點',(x,y)=>raw(y,k,o=>{o.G.xp.L='V'}),/只走過/);
  bad(id,'舊版已經有這一段的 xp',(x,y)=>raw(x,k,o=>{o.G.xp={L:to[0],seen:[to]}}),/舊版不該有/);
  bad(id,'選項改了名字',(x,y)=>raw(y,k,o=>{o.ch.find(c=>c[0]===to+'.1')[1]='別的'}),/畫面選項不同/);
  bad(id,'畫面多一個選項',(x,y)=>raw(y,k,o=>{o.ch.push([to+'.9','別的','','',true,true,''])}),/畫面選項不同/);
  bad(id,'去處不是這兩段',(x,y)=>{for(const z of [x,y])raw(z,k,o=>{o.G.node='Q1'})},/不是走進 K1、M1/)}
 bad(1,'停電選項在有電的時候看得到',(x,y)=>raw(y,M,o=>{o.ch.find(c=>c[0]===D.KM_M1)[4]=true}),/看不到的停電選項/);
 bad(1,'少了停電選項',(x,y)=>raw(y,M,o=>{o.ch=o.ch.filter(c=>c[0]!==D.KM_M1)}),/看不到的停電選項/);
 // 走進去之前：岔路的線索只准照原樣多那一段
 bad(1,'岔路線索被改成別句',(x,y)=>raw(y,PRE,o=>{o.LOG=o.LOG.map(l=>D.KM_J5.includes(l[0])?['別的線索',l[1]]:l)}),/換回舊句子之後還是不同/);
 bad(1,'岔路線索變成別種敘事',(x,y)=>raw(y,PRE,o=>{o.LOG=o.LOG.map(l=>D.KM_J5.includes(l[0])?[l[0],'good']:l)}),/換回舊句子之後還是不同/);
 bad(1,'走進去之前狀態不同',(x,y)=>raw(y,M-5,o=>{o.G.clock+=1}),/換回舊句子之後還是不同/);
 bad(1,'走進去之前選項不同',(x,y)=>raw(y,0,o=>{o.ch=[['X.0','別的','','',true,true,'']]}),/換回舊句子之後還是不同/);
 // 只換字的組：一路到最後都要相同
 bad(8,'換了清單以外的字',(x,y)=>raw(y,20,o=>{o.LOG[0][0]+='多'}),/換回舊句子之後還是不同/);
 bad(8,'地圖多了別的地點',(x,y)=>raw(y,20,o=>{o.G.codex.places.X0={ch:'V3.9',from:'V3',visited:false}}),/換回舊句子之後還是不同/);
 bad(8,'地圖多的方向標成去過了',(x,y)=>raw(y,20,o=>{o.G.codex.places.T0={ch:'V3.1',from:'V3',visited:true}}),/換回舊句子之後還是不同/);
 bad(8,'地圖多的方向從別的選項來',(x,y)=>raw(y,20,o=>{o.G.codex.places.T0={ch:'V3.7',from:'V3',visited:false}}),/換回舊句子之後還是不同/);
 bad(8,'步數不同',(x,y)=>{y.rows.pop();y.record.steps.pop()},/步數卻不同/);
 bad(8,'結局不同',(x,y)=>{y.record.result='別的結局'},/結局或錯誤改變/);
 bad(8,'多一個錯誤',(x,y)=>{y.record.errors=['壞了']},/結局或錯誤改變/);
 // #184 獨立審查找到兩條檢查沒有反向案例，補上（v0.95.0）
 bad(8,'地圖：舊版已經去過，新版卻寫還沒去',(x,y)=>{raw(x,20,o=>{o.G.codex.places.T0={ch:'V3.1',from:'Z0',visited:true}});raw(y,20,o=>{o.G.codex.places.T0={ch:'V3.1',from:'V3',visited:false}})},/舊版已經去過 T0/);
 bad(3,'比較糟時多的那一段不是敘事',(x,y)=>raw(y,K,o=>{o.LOG[o.LOG.findLastIndex(l=>l[1]==='hd')+2][1]='bad'}),/本文以外的敘事紀錄不同/);
 // 起點就在裡面的組、完全相同的組
 bad(24,'第一步的動作不同',(x,y)=>{y.rows[0].action='選項 9 別的'},/決策改變/);
 bad(24,'起點不在這兩段',(x,y)=>{x.rows[0].node=y.rows[0].node='Q1'},/起點應該就在/);
 bad(16,'雜湊不同卻沒有用到放行',(x,y)=>{y.record.steps[5]='f'.repeat(20)},/對不上/);
 bad(16,'狀態不同',(x,y)=>raw(y,5,o=>{o.G.alarm=9}),/換回舊句子之後還是不同/);
});

test('只適用 v0.93.0→v0.94.0，而且舊的一邊必須是 v0.93.0 那一份成品',()=>{
 assert.doesNotThrow(()=>D.checkVersions(old,nu));
 assert.throws(()=>D.checkVersions(nu,nu),/只適用/);assert.throws(()=>D.checkVersions(old,old),/只適用/);
 assert.throws(()=>D.checkVersions(ARC.files['v0.92.1/index.html'],nu),/只適用/);
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'skm-')),p=path.join(dir,'x.html'),q=path.join(dir,'y.html');
 try{
  // 版本號對、內容被改過：SHA-256 擋下
  fs.writeFileSync(p,fs.readFileSync(old,'utf8')+'\n');assert.throws(()=>D.checkVersions(p,nu),/必須是 v0\.93\.0 的成品/);
  // 新成品的版本號對、卻沒有後巷的情境探索設定：擋下
  const t=fs.readFileSync(nu,'utf8');assert.ok(t.includes("K:{mark:'KXN'"));fs.writeFileSync(q,t.replace("K:{mark:'KXN'","K0:{mark:'KXN'"));assert.throws(()=>D.checkVersions(old,q),/找不到後巷、便利商店的情境探索設定/);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
