// v0.95.0 街區 PR 3 的重播對照工具（tools/street-qu-diff.cjs，主人 2026-12-25 核准，比照街區 PR 2 的 street-km；只適用 v0.94.0→v0.95.0）
const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../tools/street-qu-diff.cjs'),E=require('../tools/exploration-reading-diff.cjs'),R=require('../tools/replay-compare.cjs');
// 封存成品從 git 紀錄取出（tests/helpers/archive-git.cjs 先驗 chain.json 記的 SHA-256）；本機缺 commit 寫未測試，CI 直接失敗
const AG=require('./helpers/archive-git.cjs'),ARC=AG.load(['v0.94.0/index.html','v0.95.0/index.html','v0.93.0/index.html']);
if(!ARC.ok){test('街區 PR 3 重播對照工具檢查',{skip:ARC.reason},()=>{});return}
const old=ARC.files['v0.94.0/index.html'],nu=ARC.files['v0.95.0/index.html'];
// 第 3 組：第 52 步從後巷出口 K5 走進封鎖線 Q1（比較糟的那一邊、聽過第七街的廣播）；第 5 組：第 20 步從便利商店出口 M5 走進地鐵站 U1（比較糟）；
// 第 25 組：第 23 步從 M5 走進 Q1（比較糟、沒聽過廣播）；第 6 組：起點就在 Q1；第 16 組：沒有走進去、完全相同
const C=id=>R.cases().find(c=>c.id===id),Q=52,U=20,P=23,HINT=19;
const fx={};const get=id=>fx[id]||(fx[id]=Promise.all([E.capture(C(id),old),E.capture(C(id),nu)]));
const copy=x=>({rows:x.rows.map(r=>({...r})),record:{...x.record,steps:x.record.steps.slice()}});
const raw=(x,i,f)=>{const o=JSON.parse(x.rows[i].raw);f(o);x.rows[i].raw=JSON.stringify(o)};
const body=o=>o.LOG.findLastIndex(l=>l[1]==='hd')+1;/* 剛走進去那張卡的本文（標題的下一行）；比較糟時多的那一段在它後面 */

test('對照工具只記錄不改行為：兩邊的紀錄等於正式重播；走進去的步驟、用到的放行都列得出來',async()=>{
 for(const [id,first,k,from,to,worse,desk,rel] of [[3,29,Q,'K5','Q1',1,undefined,2],[5,18,U,'M5','U1',1,1,1],[25,21,P,'M5','Q1',1,undefined,1]]){const [a,b]=await get(id),r=D.compareCase(C(id),a,b);
  assert.deepEqual(a.record,await R.runCase(C(id),{html:old}));assert.deepEqual(b.record,await R.runCase(C(id),{html:nu}));
  assert.equal(r.第一個差異步驟,first);assert.deepEqual([r.走進去的步驟.步,r.走進去的步驟.走法,r.走進去的步驟.做之前,r.走進去的步驟.去處],[k,'走進去',from,to]);
  assert.ok(r.放行.includes('K5、M5.tx'));assert.equal(r.放行.length,rel);assert.deepEqual([r.比較糟,r.站務亭],[worse,desk]);assert.deepEqual(a.record.steps.slice(0,first),b.record.steps.slice(0,first))}
 const [a,b]=await get(6),s=D.compareCase(C(6),a,b);assert.deepEqual([s.第一個差異步驟,s.走進去的步驟.走法,s.走進去的步驟.做之前,s.放行],[0,'起點','Q1',[]]);
 const [e,f]=await get(16),u=D.compareCase(C(16),e,f);assert.equal(u.走進去的步驟,null);assert.deepEqual(u.放行,[]);assert.ok(!('第一個差異步驟' in u));assert.deepEqual(e.record,f.record);
});

test('反向檢查：規則以外的任何差異都必須失敗',async()=>{
 const F={};for(const id of [3,5,25,6,16])F[id]=await get(id);let n=0;
 const bad=(id,name,f,re)=>{const [a,b]=F[id],x=copy(a),y=copy(b);f(x,y);assert.throws(()=>D.compareCase(C(id),x,y),re,name);n++};
 // 走進封鎖線、地鐵站的那一步
 for(const [id,k,to] of [[3,Q,'Q1'],[5,U,'U1']]){
  bad(id,'本文後面多一行敘事',(x,y)=>raw(y,k,o=>o.LOG.push(['多一行','sys'])),/本文以外的敘事紀錄不同/);
  bad(id,'本文換成別種敘事',(x,y)=>raw(y,k,o=>{o.LOG[body(o)][1]='bad'}),/不是本文/);
  bad(id,'門口多的那一段換成別的話',(x,y)=>raw(y,k,o=>{const l=o.LOG[body(o)+1];assert.ok(l[0].endsWith(D.QU_DOOR[to]));l[0]=l[0].replace(D.QU_DOOR[to],'別的話')}),/本文以外的敘事紀錄不同/);
  bad(id,'門口多的那一段變成別種敘事',(x,y)=>raw(y,k,o=>{o.LOG[body(o)+1][1]='bad'}),/本文以外的敘事紀錄不同/);
  bad(id,'門口多的那一段是另一邊的',(x,y)=>raw(y,k,o=>{const l=o.LOG[body(o)+1];l[0]=l[0].replace(D.QU_DOOR[to],D.QU_DOOR[to==='Q1'?'U1':'Q1'])}),/本文以外的敘事紀錄不同/);
  bad(id,'旗標不同',(x,y)=>raw(y,k,o=>{o.G.flags.zz=1}),/xp 以外的遊戲狀態不同/);
  bad(id,'時間不同',(x,y)=>raw(y,k,o=>{o.G.clock+=1}),/xp 以外的遊戲狀態不同/);
  bad(id,'體力不同',(x,y)=>raw(y,k,o=>{o.G.players[0].hp-=1}),/xp 以外的遊戲狀態不同/);
  bad(id,'亂數不同',(x,y)=>{y.rows[k].rng=(y.rows[k].rng||0)+1},/亂數狀態不同/);
  bad(id,'動作不同',(x,y)=>{y.rows[k].action='選項 9 別的'},/決策改變/);
  bad(id,'新版 xp 已經走過別張卡',(x,y)=>raw(y,k,o=>{o.G.xp.seen.push('Q2')}),/只走過/);
  bad(id,'新版 xp 記成別的地點',(x,y)=>raw(y,k,o=>{o.G.xp.L='V'}),/只走過/);
  bad(id,'舊版已經有這一段的 xp',(x,y)=>raw(x,k,o=>{o.G.xp={L:to[0],seen:[to]}}),/舊版不該有/);
  bad(id,'選項改了名字',(x,y)=>raw(y,k,o=>{o.ch.find(c=>c[0]===to+'.0')[1]='別的'}),/畫面選項不同/);
  bad(id,'畫面多一個選項',(x,y)=>raw(y,k,o=>{o.ch.push([to+'.9','別的','','',true,true,''])}),/畫面選項不同/);
  bad(id,'去處不是這兩段',(x,y)=>{for(const z of [x,y])raw(z,k,o=>{o.G.node='K1'})},/不是走進 Q1、U1/)}
 // 封鎖線多的那個選項：看不看得到要和有沒有聽過廣播一致，名字不能變
 bad(3,'聽過廣播卻看不到',(x,y)=>raw(y,Q,o=>{const c=o.ch.find(c=>c[0]===D.QU_Q1[0]);c[4]=c[5]=false}),/聽過廣播才看得到的選項/);
 bad(25,'沒聽過廣播卻看得到',(x,y)=>raw(y,P,o=>{const c=o.ch.find(c=>c[0]===D.QU_Q1[0]);c[4]=c[5]=true}),/聽過廣播才看得到的選項/);
 bad(3,'少了那個選項',(x,y)=>raw(y,Q,o=>{o.ch=o.ch.filter(c=>c[0]!==D.QU_Q1[0])}),/聽過廣播才看得到的選項/);
 bad(3,'那個選項換了名字',(x,y)=>raw(y,Q,o=>{o.ch.find(c=>c[0]===D.QU_Q1[0])[1]='別的'}),/聽過廣播才看得到的選項/);
 // 地鐵站的站務亭：只准從快速翻改成搜一次就搜完
 bad(5,'站務亭還留著繼續仔細翻',(x,y)=>raw(y,U,o=>{o.ch.push(D.QU_U1.deep)}),/畫面選項不同/);
 bad(5,'站務亭換了檢定',(x,y)=>raw(y,U,o=>{o.ch.find(c=>c[0]==='U1.1')[2]='力量檢定'}),/站務亭應該只從快速翻改成搜一次就搜完/);
 bad(5,'舊版沒有繼續仔細翻',(x,y)=>raw(x,U,o=>{o.ch=o.ch.filter(c=>c[0]!=='U1.1+')}),/站務亭應該只從快速翻改成搜一次就搜完/);
 // 走進去之前：出口的線索只准照原樣多那一段、換字只准清單上的
 bad(5,'出口線索被改成別句',(x,y)=>raw(y,HINT,o=>{o.LOG=o.LOG.map(l=>D.QU_EXIT.includes(l[0])?['別的線索',l[1]]:l)}),/換回舊句子之後還是不同/);
 bad(5,'出口線索變成別種敘事',(x,y)=>raw(y,HINT,o=>{o.LOG=o.LOG.map(l=>D.QU_EXIT.includes(l[0])?[l[0],'good']:l)}),/換回舊句子之後還是不同/);
 bad(3,'換了清單以外的字',(x,y)=>raw(y,Q-5,o=>{o.LOG[0][0]+='多'}),/換回舊句子之後還是不同/);
 bad(3,'走進去之前狀態不同',(x,y)=>raw(y,Q-5,o=>{o.G.clock+=1}),/換回舊句子之後還是不同/);
 bad(3,'走進去之前選項不同',(x,y)=>raw(y,0,o=>{o.ch=[['X.0','別的','','',true,true,'']]}),/換回舊句子之後還是不同/);
 // 起點就在裡面的組、完全相同的組
 bad(6,'第一步的動作不同',(x,y)=>{y.rows[0].action='選項 9 別的'},/決策改變/);
 bad(6,'起點不在這兩段',(x,y)=>{x.rows[0].node=y.rows[0].node='K1'},/起點應該就在/);
 bad(16,'雜湊不同卻沒有用到放行',(x,y)=>{y.record.steps[5]='f'.repeat(20)},/對不上/);
 bad(16,'狀態不同',(x,y)=>raw(y,5,o=>{o.G.alarm=9}),/換回舊句子之後還是不同/);
 bad(16,'步數不同',(x,y)=>{y.rows.pop();y.record.steps.pop()},/步數卻不同/);
 bad(16,'結局不同',(x,y)=>{y.record.result='別的結局'},/結局或錯誤改變/);
 bad(16,'多一個錯誤',(x,y)=>{y.record.errors=['壞了']},/結局或錯誤改變/);
 assert.equal(n,51,'竄改案例數');
});

test('只適用 v0.94.0→v0.95.0，而且舊的一邊必須是 v0.94.0 那一份成品',()=>{
 assert.doesNotThrow(()=>D.checkVersions(old,nu));
 assert.throws(()=>D.checkVersions(nu,nu),/只適用/);assert.throws(()=>D.checkVersions(old,old),/只適用/);
 assert.throws(()=>D.checkVersions(ARC.files['v0.93.0/index.html'],nu),/只適用/);
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'squ-')),p=path.join(dir,'x.html'),q=path.join(dir,'y.html');
 try{
  // 版本號對、內容被改過：SHA-256 擋下
  fs.writeFileSync(p,fs.readFileSync(old,'utf8')+'\n');assert.throws(()=>D.checkVersions(p,nu),/必須是 v0\.94\.0 的成品/);
  // 新成品的版本號對、卻沒有封鎖線的情境探索設定：擋下
  const t=fs.readFileSync(nu,'utf8');assert.ok(t.includes("Q:{mark:'QXN'"));fs.writeFileSync(q,t.replace("Q:{mark:'QXN'","Q0:{mark:'QXN'"));assert.throws(()=>D.checkVersions(old,q),/找不到封鎖線、地鐵站的情境探索設定/);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
