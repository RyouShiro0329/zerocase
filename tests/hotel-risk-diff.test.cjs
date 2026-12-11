// v0.87.9 旅館牌庫零風險選項加代價（T-019）的重播對照工具（tools/hotel-risk-diff.cjs，主人 2026-12-11 定案並收緊，只適用 v0.87.8→v0.87.9）
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const D=require('../tools/hotel-risk-diff.cjs'),E=require('../tools/exploration-reading-diff.cjs'),R=require('../tools/replay-compare.cjs');
// 封存成品從 git 紀錄取出（tests/helpers/archive-git.cjs 先驗 chain.json 記的 SHA-256）；本機缺 commit 寫未測試，CI 直接失敗
const AG=require('./helpers/archive-git.cjs'),ARC=AG.load(['v0.87.5/index.html','v0.87.8/index.html','v0.87.9/index.html']);
if(!ARC.ok){test('旅館零風險選項差異工具檢查',{skip:ARC.reason},()=>{});return}
const old=ARC.files['v0.87.8/index.html'],nu=ARC.files['v0.87.9/index.html'];
const cs=R.cases().find(c=>c.id===D.HR_CASE);
let fixture;const get=()=>fixture||(fixture=Promise.all([E.capture(cs,old),E.capture(cs,nu)]));
// 反向案例只看前 120 步（第 71 步選 ED10.0、第 78 步新版提早預告、第 81 步舊版出現預告都在裡面），每個案例只複製要改的那幾步
const T=120;
const cut=x=>({rows:x.rows.slice(0,T).map(r=>({...r})),record:{...x.record,steps:x.record.steps.slice(0,T)}});
const own=(x,i)=>{const r=x.rows[i];r.G=structuredClone(r.G);if(r.ch)r.ch=structuredClone(r.ch);r.logs=structuredClone(r.logs);return r};
const setLog=(x,i,f)=>{const r=x.rows[i],o=JSON.parse(r.raw);f(o.LOG);r.raw=JSON.stringify(o)};
const C=D.HR_DRAW;

test('對照工具只記錄不改行為：兩邊的紀錄等於正式重播；第 21 組的差異都在規則內',async()=>{
 const [a,b]=await get(),r=D.compareCase(cs,a,b);
 assert.deepEqual(a.record,await R.runCase(cs,{html:old}));assert.deepEqual(b.record,await R.runCase(cs,{html:nu}));
 assert.equal(b.rows.length,a.rows.length);assert.equal(r.第一個差異步驟,71);assert.equal(a.rows[71].node,'ED10');
 for(const s of r.差異步驟){assert.ok(s.alarm[1]===s.alarm[0]||s.alarm[1]===s.alarm[0]+1);for(const z of Object.values(s.zal))assert.ok(Object.keys(z).every(k=>k==='v'||k==='w3'))}
 const lastS=r.差異步驟.at(-1);assert.deepEqual(lastS.警戒行,[[2,3],[6,7]]);assert.deepEqual(lastS.新增行,['警戒 1／10']);assert.equal(lastS.換字,1);
 assert.deepEqual([lastS.預告提早.length,lastS.舊版後來的預告.length],[1,1]);for(const l of lastS.預告提早.concat(lastS.舊版後來的預告))assert.ok(D.HR_WARNS.includes(l));
 /* 亂數狀態只在兩步不同：新版提早預告的那一步新版多抽一次，舊版出現預告的那一步舊版多抽一次 */
 const rn=r.差異步驟.filter(s=>Array.isArray(s.亂數狀態));assert.deepEqual(rn.map(s=>s.步),[78,81]);
 assert.equal(rn[0].亂數狀態[1]>>>0,(rn[0].亂數狀態[0]+C)>>>0);assert.equal(rn[1].亂數狀態[0]>>>0,(rn[1].亂數狀態[1]+C)>>>0);
 /* w3 只在第 78～80 步是舊 0 新 1 */
 assert.deepEqual(r.差異步驟.filter(s=>Object.values(s.zal).some(z=>z.w3)).map(s=>s.步),[78,79,80]);
 /* 前 120 步單獨拿出來也成立（反向案例的底） */
 assert.doesNotThrow(()=>D.compareCase(cs,cut(a),cut(b)));
});

test('反向檢查：規則以外的任何差異都必須失敗',async()=>{
 const [a0,b0]=await get();
 const M={
  '生命少 1':[(a,b)=>{own(b,100).G.players[0].hp--},/alarm、zal 以外的遊戲狀態不同/],
  '多一個旗標':[(a,b)=>{own(b,100).G.flags.竄改=1},/alarm、zal 以外的遊戲狀態不同/],
  '多拿一樣東西':[(a,b)=>{const p=own(b,71).G.players[0];p.items=Object.assign({},p.items,{water:(p.items.water||0)+1})},/alarm、zal 以外的遊戲狀態不同/],
  'alarm 多加 2':[(a,b)=>{own(b,71).G.alarm=a.rows[71].G.alarm+2},/alarm 只准/],
  'alarm 比舊的少':[(a,b)=>{own(b,81).G.alarm=a.rows[81].G.alarm-1},/alarm 只准/],
  'zal 的 v 差 2':[(a,b)=>{own(b,100).G.zal.hotel.v=a.rows[100].G.zal.hotel.v+2},/zal\.hotel\.v 只准/],
  'zal 的旗標不同（qh）':[(a,b)=>{own(b,100).G.zal.hotel.qh=1;own(a,100).G.zal.hotel.qh=0},/zal\.hotel\.qh 不同/],
  'zal 的 w6 不同':[(a,b)=>{own(b,100).G.zal.hotel.w6=0},/zal\.hotel\.w6 不同/],
  'zal 多一個鍵':[(a,b)=>{own(b,100).G.zal.hotel.rn=1},/zal\.hotel 的鍵不同/],
  'zal 多一區':[(a,b)=>{own(b,100).G.zal.假的={w3:0}},/zal 的區域不同/],
  'w3 在區間外不同（舊版出現預告之後）':[(a,b)=>{own(a,110).G.zal.hotel.w3=0},/w3 不同（只准在新版提早預告到舊版出現預告之間）/],
  'w3 在區間外不同（新版提早預告之前）':[(a,b)=>{own(b,75).G.zal.hotel.w3=1},/w3 不同（只准在新版提早預告到舊版出現預告之間）/],
  'w3 方向相反':[(a,b)=>{own(a,79).G.zal.hotel.w3=1;own(b,79).G.zal.hotel.w3=0},/w3 只准舊 0 新 1/],
  '預告期間 w3 沒有不同':[(a,b)=>{own(b,79).G.zal.hotel.w3=0},/剛好一個區域的 w3 是舊 0 新 1/],
  '警戒行差 2':[(a,b)=>{setLog(b,78,L=>{const i=L.findLastIndex(l=>l[0]==='警戒 3／10　有動靜');L[i]=['警戒 4／10　有動靜','rule']})},/警戒行的數字只准剛好多 1/],
  '警戒行數字一樣但說明不照規則':[(a,b)=>{setLog(b,78,L=>{const i=L.findLastIndex(l=>l[0]==='警戒 3／10　有動靜');L[i]=['警戒 3／10　被盯上了','rule']})},/解釋不了/],
  '別的文字不同':[(a,b)=>{setLog(b,100,L=>{L[5]=[L[5][0]+'竄改',L[5][1]]})},/解釋不了/],
  '新版多一行別的敘述':[(a,b)=>{setLog(b,100,L=>{L.push(['你聽見樓上有人在走動。',''])})},/解釋不了/],
  '新版多一行「警戒 2／10」':[(a,b)=>{setLog(b,71,L=>{L.push(['警戒 2／10','rule'])})},/解釋不了/],
  'ED10.0 換成別的新字':[(a,b)=>{setLog(b,71,L=>{const i=L.findIndex(l=>l[0]===D.HR_NEW_TEXT);L[i]=[D.HR_NEW_TEXT+'你順手拿了外套。',L[i][1]]})},/解釋不了/],
  '舊版多一句不是預告的行':[(a,b)=>{setLog(a,100,L=>{L.push(['舊版多的一句','bad'])})},/解釋不了/],
  '沒有提早卻少一句預告':[(a,b)=>{setLog(b,81,L=>{const i=L.findLastIndex(l=>D.HR_WARNS.includes(l[0]));L.splice(i,1)});own(b,81).G.zal.hotel.w3=a.rows[81].G.zal.hotel.w3},/解釋不了|w3/],
  '新版提早兩句預告':[(a,b)=>{setLog(b,79,L=>{L.push([D.HR_WARNS[0],'bad'])})},/解釋不了/],
  '亂數差兩次抽取':[(a,b)=>{b.rows[78].rng=(a.rows[78].rng+2*C)>>>0},/亂數狀態只准差一次抽取/],
  '亂數差一次但方向相反':[(a,b)=>{b.rows[78].rng=(a.rows[78].rng-C)>>>0},/亂數狀態只准差一次抽取/],
  '舊版出現預告那一步方向相反':[(a,b)=>{b.rows[81].rng=(a.rows[81].rng+C)>>>0},/亂數狀態只准差一次抽取/],
  '出現預告那一步亂數卻相同':[(a,b)=>{b.rows[78].rng=a.rows[78].rng},/亂數狀態只准差一次抽取/],
  '沒有預告的步驟亂數不同':[(a,b)=>{b.rows[100].rng=(b.rows[100].rng+C)>>>0},/亂數狀態不同/],
  '下一步沒有恢復相同':[(a,b)=>{b.rows[79].rng=(a.rows[79].rng+C)>>>0},/亂數狀態不同/],
  '動作不同':[(a,b)=>{b.rows[90].action='其他動作'},/決策改變/],
  '畫面選項不同':[(a,b)=>{const i=b.rows.findIndex((r,k)=>k>71&&Array.isArray(r.ch));own(b,i).ch.push(['竄改選項'])},/畫面選項不同/],
  '步數不同':[(a,b)=>{b.rows.pop()},/步數不同/],
  '結局不同':[(a,b)=>{b.record={...b.record,result:'竄改'}},/結局或錯誤改變/],
  '第一個不同的步驟不是選了 ED10.0':[(a,b)=>{own(a,70).ch[0][0]='ED10.9';own(b,70).ch[0][0]='ED10.9'},/第一個不同的步驟必須是選了 ED10\.0/],
  '選了 ED10.0 卻沒有換字':[(a,b)=>{setLog(a,71,L=>{const i=L.findIndex(l=>l[0]===D.HR_OLD_TEXT);L[i]=[D.HR_NEW_TEXT,L[i][1]]})},/必須換成新的結果文字|解釋不了/],
 };
 for(const [name,[f,re]] of Object.entries(M)){const a=cut(a0),b=cut(b0);f(a,b);assert.throws(()=>D.compareCase(cs,a,b),re,name)}
 /* 別的組不准有差異：同一份差異換成別的組號就失敗 */
 assert.throws(()=>D.compareCase({...cs,id:5},cut(a0),cut(b0)),/第 5 組不該有差異/);
});

test('只適用 v0.87.8→v0.87.9，而且舊的一邊必須是 v0.87.8 那一份成品；新成品的 ED10.0 必須是主人核准的新字',()=>{
 assert.deepEqual([D.HR_OLD,D.HR_NEW,D.HR_CASE,D.HR_ID,D.HR_DRAW],['0.87.8','0.87.9',21,'ED10.0',0x6D2B79F5]);
 assert.doesNotThrow(()=>D.checkVersions(old,nu));
 assert.throws(()=>D.checkVersions(nu,nu),/只適用 v0\.87\.8→v0\.87\.9/);
 assert.throws(()=>D.checkVersions(ARC.files['v0.87.5/index.html'],nu),/只適用 v0\.87\.8→v0\.87\.9/);
 assert.throws(()=>D.checkVersions(old,old),/只適用 v0\.87\.8→v0\.87\.9/);
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zc-hr-'));
 try{
  const p1=path.join(dir,'old.html');fs.writeFileSync(p1,fs.readFileSync(old,'utf8')+'\n');
  assert.throws(()=>D.checkVersions(p1,nu),/舊的一邊必須是 v0\.87\.8 的成品/);
  const p2=path.join(dir,'new.html');fs.writeFileSync(p2,fs.readFileSync(nu,'utf8').replace(D.HR_NEW_TEXT,D.HR_NEW_TEXT+'你順手拿了外套。'));
  assert.throws(()=>D.checkVersions(old,p2),/不是主人核准的新字/);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
test('警戒行的寫法：數字後面的說明照數字決定，不照規則的不算警戒行',()=>{
 assert.equal(D.alarmLine(['警戒 1／10','rule']),1);assert.equal(D.alarmLine(['警戒 3／10　有動靜','rule']),3);assert.equal(D.alarmLine(['警戒 7／10　被盯上了','rule']),7);assert.equal(D.alarmLine(['警戒 10／10　驚動','rule']),10);
 for(const l of [['警戒 3／10','rule'],['警戒 2／10　有動靜','rule'],['警戒 1／10','bad'],['警戒 1／10　','rule'],['警戒值 1／10','rule']])assert.equal(D.alarmLine(l),null,JSON.stringify(l));
});
