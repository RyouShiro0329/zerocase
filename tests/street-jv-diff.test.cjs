// v0.93.0 街區 PR 1 的重播對照工具（tools/street-jv-diff.cjs，主人 2026-12-25 核准，比照醫院 PR 5 的 hospital-b1；只適用 v0.92.1→v0.93.0）
const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../tools/street-jv-diff.cjs'),E=require('../tools/exploration-reading-diff.cjs'),R=require('../tools/replay-compare.cjs');
// 封存成品從 git 紀錄取出（tests/helpers/archive-git.cjs 先驗 chain.json 記的 SHA-256）；本機缺 commit 寫未測試，CI 直接失敗
const AG=require('./helpers/archive-git.cjs'),ARC=AG.load(['v0.92.1/index.html','v0.93.0/index.html','v0.92.0/index.html']);
if(!ARC.ok){test('街區 PR 1 重播對照工具檢查',{skip:ARC.reason},()=>{});return}
const old=ARC.files['v0.92.1/index.html'],nu=ARC.files['v0.93.0/index.html'];
// 第 1 組：第 75 步從旅館後巷 P4 走進前街 J1；第 26 組：第 10 步從 Q5 走進十字路口 V1；第 3 組：起點就在 J1；第 30 組：沒有走進去。反向案例都從這四組複製
const C=id=>R.cases().find(c=>c.id===id),J=75,V=10;
const fx={};const get=id=>fx[id]||(fx[id]=Promise.all([E.capture(C(id),old),E.capture(C(id),nu)]));
const copy=x=>({rows:x.rows.map(r=>({...r})),record:{...x.record,steps:x.record.steps.slice()}});
const raw=(x,i,f)=>{const o=JSON.parse(x.rows[i].raw);f(o);x.rows[i].raw=JSON.stringify(o)};

test('對照工具只記錄不改行為：兩邊的紀錄等於正式重播；走進前街、十字路口之前逐步相同',async()=>{
 for(const [id,k,to,from] of [[1,J,'J1','P4'],[26,V,'V1','Q5']]){const [a,b]=await get(id),r=D.compareCase(C(id),a,b);
  assert.deepEqual(a.record,await R.runCase(C(id),{html:old}));assert.deepEqual(b.record,await R.runCase(C(id),{html:nu}));
  assert.equal(r.第一個差異步驟,k);assert.deepEqual([r.走進去的步驟.步,r.走進去的步驟.走法,r.走進去的步驟.做之前,r.走進去的步驟.去處],[k,'走進去',from,to]);
  assert.deepEqual(a.record.steps.slice(0,k),b.record.steps.slice(0,k))}
 const [a,b]=await get(3),s=D.compareCase(C(3),a,b);assert.deepEqual([s.第一個差異步驟,s.走進去的步驟.走法,s.走進去的步驟.做之前],[0,'起點','J1']);
 const [c,d]=await get(30),t=D.compareCase(C(30),c,d);assert.equal(t.走進去的步驟,null);assert.ok(!('第一個差異步驟' in t));assert.deepEqual(c.record,d.record);
});

test('反向檢查：規則以外的任何差異都必須失敗',async()=>{
 const P={};for(const id of [1,26,3,30])P[id]=await get(id);
 const bad=(id,name,f,re)=>{const [a,b]=P[id],x=copy(a),y=copy(b);f(x,y);assert.throws(()=>D.compareCase(C(id),x,y),re,name)};
 // 走進前街的那一步
 bad(1,'敘事多一行',(x,y)=>raw(y,J,o=>o.LOG.push(['多一行','lore'])),/敘事紀錄不同/);
 bad(1,'旗標不同',(x,y)=>raw(y,J,o=>{o.G.flags.zz=1}),/xp 以外的遊戲狀態不同/);
 bad(1,'時間不同',(x,y)=>raw(y,J,o=>{o.G.clock+=1}),/xp 以外的遊戲狀態不同/);
 bad(1,'體力不同',(x,y)=>raw(y,J,o=>{o.G.players[0].hp-=1}),/xp 以外的遊戲狀態不同/);
 bad(1,'亂數不同',(x,y)=>{y.rows[J].rng=(y.rows[J].rng||0)+1},/亂數狀態不同/);
 bad(1,'動作不同',(x,y)=>{y.rows[J].action='選項 9 別的'},/決策改變/);
 bad(1,'新版 xp 已經走過別張卡',(x,y)=>raw(y,J,o=>{o.G.xp.seen.push('J2')}),/只走過 J1/);
 bad(1,'新版 xp 記成別的地點',(x,y)=>raw(y,J,o=>{o.G.xp.L='V'}),/只走過 J1/);
 bad(1,'舊版已經有前街的 xp',(x,y)=>raw(x,J,o=>{o.G.xp={L:'J',seen:['J1']}}),/舊版不該有/);
 bad(1,'舊版沒有「繼續仔細翻」那一格',(x,y)=>raw(x,J,o=>{o.ch=o.ch.filter(c=>c[0]!=='J1.0+')}),/找不到「繼續仔細翻」/);
 bad(1,'搜計程車的小字是別的',(x,y)=>raw(y,J,o=>{o.ch.find(c=>c[0]==='J1.0')[2]='力量檢定'}),/畫面選項不同/);
 bad(1,'別的選項改了名字',(x,y)=>raw(y,J,o=>{o.ch.find(c=>c[0]==='J1.1')[1]='別的'}),/畫面選項不同/);
 bad(1,'畫面多一個選項',(x,y)=>raw(y,J,o=>{o.ch.push(['J1.9','別的','','',true,true,''])}),/畫面選項不同/);
 bad(1,'走進去之前就不同',(x,y)=>{y.record.steps[J-1]='f'.repeat(20)},/不是走進 J1、V1/);
 bad(1,'一邊先結束',(x,y)=>{y.rows=y.rows.slice(0,J);y.record.steps=y.record.steps.slice(0,J)},/先結束/);
 bad(1,'雜湊相同卻已經在前街',(x,y)=>{y.record.steps[J]=x.record.steps[J]},/沒有錄到新內容/);
 // 走進十字路口的那一步：畫面選項一格都不准不同
 bad(26,'十字路口少一格選項',(x,y)=>raw(y,V,o=>{o.ch.pop()}),/畫面選項不同/);
 bad(26,'去處不是十字路口',(x,y)=>{for(const z of [x,y])raw(z,V,o=>{o.G.node='K1'})},/不是走進 J1、V1/);
 // 起點就在前街的組、沒有走進去的組
 bad(3,'第一步的動作不同',(x,y)=>{y.rows[0].action='選項 9 別的'},/決策改變/);
 bad(3,'起點不在前街、十字路口',(x,y)=>{x.rows[0].node=y.rows[0].node='K1'},/起點應該就在/);
 bad(30,'結局不同',(x,y)=>{y.record.result='別的結局'},/結局或錯誤改變/);
 bad(30,'多一個錯誤',(x,y)=>{y.record.errors=['壞了']},/結局或錯誤改變/);
 bad(30,'總雜湊不同',(x,y)=>{y.record.all='0'.repeat(64)},/總雜湊不同/);
 bad(30,'中間有一步不同',(x,y)=>{y.record.steps[5]='f'.repeat(20)},/不是走進 J1、V1/);
});

test('只適用 v0.92.1→v0.93.0，而且舊的一邊必須是 v0.92.1 那一份成品',()=>{
 assert.doesNotThrow(()=>D.checkVersions(old,nu));
 assert.throws(()=>D.checkVersions(nu,nu),/只適用/);assert.throws(()=>D.checkVersions(old,old),/只適用/);
 assert.throws(()=>D.checkVersions(ARC.files['v0.92.0/index.html'],nu),/只適用/);
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'sjv-')),p=path.join(dir,'x.html'),q=path.join(dir,'y.html');
 try{
  // 版本號對、內容被改過：SHA-256 擋下
  fs.writeFileSync(p,fs.readFileSync(old,'utf8')+'\n');assert.throws(()=>D.checkVersions(p,nu),/必須是 v0\.92\.1 的成品/);
  // 新成品的版本號對、卻沒有前街的情境探索設定：擋下
  const t=fs.readFileSync(nu,'utf8');assert.ok(t.includes("J:{mark:'JXN'"));fs.writeFileSync(q,t.replace("J:{mark:'JXN'","J0:{mark:'JXN'"));assert.throws(()=>D.checkVersions(old,q),/找不到街區的情境探索設定/);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
