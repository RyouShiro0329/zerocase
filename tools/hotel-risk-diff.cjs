#!/usr/bin/env node
// v0.87.9 專用對照（T-019，主人 2026-12-11 定案並收緊）：旅館牌庫 11 個零風險選項加代價，重播 30 組只有第 21 組不同
// （測試機器人在一樓員工通道選了 ED10.0「翻那一格」：結果文字開頭多一句、警戒 +1）。
// 新、舊兩份成品用相同種子、相同決策逐步對照，只接受下面這些，其他一律算沒有解釋：
//   1. 步數、結局相同；每一步的動作、節點、階段、畫面選項、亂數狀態都相同。
//   2. 遊戲狀態 G：alarm 每一步只准「新＝舊」或「新＝舊＋1」；zal（各區的警戒紀錄）區域與鍵必須相同，
//      只准 v 差 0 或 1、w3（警戒到 3 的預告已經出現過）舊 0 新 1，其他鍵（t、roused、big、rn、w6、qh……）必須相同；G 其他欄位完全相同。
//      w3 只准在「新版提早預告的那一步」到「舊版出現預告的前一步」之間不同。
//   3. 敘事紀錄（整份 LOG）逐行配對：相同；或 ED10.0 的舊字對新字；或兩邊都是「警戒 N／10」而且新的 N 剛好是舊的 N＋1；
//      新版多出來的行只准「警戒 1／10」。警戒到 3 的預告（三句隨機抽一句、一個區域一次）只准「提早」：新版先多出一句，
//      之後舊版才出現的那一句新版不再出現，一對一，舊版多的那句前面一定要有新版提早的那句。
//   3b. 亂數狀態：只有一邊出現預告的那一步可以不同，而且剛好差一次抽取（RSTATE 差 0x6D2B79F5，出現預告的那一邊多抽一次）；下一步必須恢復相同。
//   4. 第一個不同的步驟必須是測試機器人選了 ED10.0 的那一步。
//   5. 只有第 21 組可以不同，其他 29 組必須逐步相同。
// 只適用 舊 v0.87.8（SHA-256 固定）→ 新 v0.87.9；以後改內容不能沿用，要另外跟主人定。
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const R=require('./replay-compare.cjs');
const {capture}=require('./exploration-reading-diff.cjs');
const HR_OLD='0.87.8',HR_NEW='0.87.9',HR_OLD_SHA='8b9af233fee1fa9fb0064083ffabfb1d2de179ba329e08a66fa7eae298990e4e';
const HR_CASE=21,HR_ID='ED10.0',HR_NODE='ED10';
const HR_OLD_TEXT='裡面有一件外套、一包菸和半瓶水。外套口袋裡塞著一張排班表，凱文的名字被人用紅筆圈了起來。你拿了菸和水，把外套掛回去。';
const HR_NEW_TEXT='你把半開的櫃門拉開，歪掉的鉸鏈嘎地叫了一聲。'+HR_OLD_TEXT;
const HR_WARN='某個地方有東西在動，越來越近，又停住了。';
const HR_WARNS=['遠處傳來東西被撞倒的聲音，然後又安靜了。聲音已經傳出去了。','附近有腳步聲停了下來，好像在聽。',HR_WARN];/* 警戒到 3 的預告：三句隨機抽一句（ZWARN） */
const isWarn=l=>Array.isArray(l)&&l.length===2&&l[1]==='bad'&&HR_WARNS.includes(l[0]);
const HR_ADD=[['警戒 1／10','rule']];
const ZAL_VARY=['v','w3'];
const HR_DRAW=0x6D2B79F5;
const sortKeys=(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(n=>[n,v[n]])):v;
const sha=x=>crypto.createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x,sortKeys)).digest('hex');
const eq=(a,b)=>JSON.stringify(a,sortKeys)===JSON.stringify(b,sortKeys);
const alarmSuffix=n=>n>=10?'　驚動':n>=6?'　被盯上了':n>=3?'　有動靜':'';
// 「警戒 N／10」那一行（寫法固定：數字後面的說明照 N 決定）；不是就回傳 null
function alarmLine(l){if(!Array.isArray(l)||l.length!==2||l[1]!=='rule')return null;const m=/^警戒 (\d+)／10(.*)$/.exec(l[0]);if(!m)return null;const n=+m[1];return m[2]===alarmSuffix(n)?n:null}
const restOf=G=>{const n=structuredClone(G);delete n.alarm;delete n.zal;if(n.gw==null)delete n.gw;return n};
// 整份敘事紀錄逐行配對
function pairLogs(A,B,where){
 let i=0,j=0,swap=0;const pairs=[],added=[],early=[],late=[];
 while(i<A.length||j<B.length){
  const a=A[i],b=B[j];
  if(a!==undefined&&b!==undefined&&eq(a,b)){i++;j++;continue}
  if(a!==undefined&&b!==undefined&&a[0]===HR_OLD_TEXT&&b[0]===HR_NEW_TEXT&&a[1]===b[1]){swap++;i++;j++;continue}
  const x=a===undefined?null:alarmLine(a),y=b===undefined?null:alarmLine(b);
  if(x!=null&&y!=null){assert.equal(y,x+1,`${where}：警戒行的數字只准剛好多 1（舊 ${x}、新 ${y}）`);pairs.push([x,y]);i++;j++;continue}
  if(b!==undefined&&HR_ADD.some(l=>eq(l,b))){added.push(b[0]);j++;continue}
  /* 預告提早：新版先多出一句預告（警戒先到 3）；舊版後來才出現的那一句，新版不再出現。舊版多的一句前面一定要有新版提早的一句。 */
  if(b!==undefined&&isWarn(b)&&early.length===late.length){early.push(b[0]);j++;continue}
  if(a!==undefined&&isWarn(a)&&early.length===late.length+1){late.push(a[0]);i++;continue}
  assert.fail(`${where}：敘事紀錄有解釋不了的差異（舊 ${JSON.stringify(a)}｜新 ${JSON.stringify(b)}）`);
 }
 return {swap,pairs,added,early,late};
}
function zalDiff(a={},b={},where){
 const out={};assert.deepEqual(Object.keys(b).sort(),Object.keys(a).sort(),`${where}：zal 的區域不同`);
 for(const z of Object.keys(a)){const x=a[z],y=b[z];assert.deepEqual(Object.keys(y).sort(),Object.keys(x).sort(),`${where}：zal.${z} 的鍵不同`);
  for(const k of Object.keys(x)){if(eq(x[k],y[k]))continue;
   assert.ok(ZAL_VARY.includes(k),`${where}：zal.${z}.${k} 不同（只准 v、w3）`);
   if(k==='v')assert.equal(y.v,x.v+1,`${where}：zal.${z}.v 只准「新＝舊」或「新＝舊＋1」（舊 ${x.v}、新 ${y.v}）`);
   if(k==='w3')assert.deepEqual([x.w3,y.w3],[0,1],`${where}：zal.${z}.w3 只准舊 0 新 1`);
   (out[z]=out[z]||{})[k]=[x[k],y[k]]}}
 return out;
}
// 一步：相同回傳 null；不同回傳這一步的說明（任何規則以外的差異直接丟錯）
function explainStep(cs,i,old,cur){
 const where=`第 ${cs.id} 組第 ${i} 步`;
 assert.deepEqual([cur.node,cur.phase,cur.action],[old.node,old.phase,old.action],`${where}決策改變`);
 const ow=old.logs.filter(l=>isWarn([l.h,l.c])).length,nw=cur.logs.filter(l=>isWarn([l.h,l.c])).length;
 /* 預告是三句隨機抽一句，抽的時候用掉一次亂數：只有「這一步只有一邊出現預告」時亂數狀態才准不同 */
 if(ow===nw)assert.equal(cur.rng,old.rng,`${where}亂數狀態不同`);
 else{assert.ok(ow+nw===1,`${where}：一步裡只准一邊多一句預告`);
  /* 出現預告的那一邊剛好多抽一次（亂數每抽一次，RSTATE 加 0x6D2B79F5） */
  const [more,less,who]=nw?[cur.rng,old.rng,'新版']:[old.rng,cur.rng,'舊版'];
  assert.equal(more>>>0,(less+HR_DRAW)>>>0,`${where}：亂數狀態只准差一次抽取，而且是出現預告的${who}多抽一次（舊 ${old.rng}、新 ${cur.rng}）`)}
 assert.deepEqual(cur.ch,old.ch,`${where}畫面選項不同`);
 assert.ok(eq(restOf(cur.G),restOf(old.G)),`${where}：alarm、zal 以外的遊戲狀態不同`);
 const oa=old.G.alarm,na=cur.G.alarm;assert.ok(na===oa||(typeof oa==='number'&&na===oa+1),`${where}：alarm 只准「新＝舊」或「新＝舊＋1」（舊 ${oa}、新 ${na}）`);
 const zal=zalDiff(old.G.zal,cur.G.zal,where);
 const L=pairLogs(JSON.parse(old.raw).LOG,JSON.parse(cur.raw).LOG,where);
 /* w3（預告已經出現過）只准在「新版提早預告的那一步」到「舊版出現預告的前一步」之間是舊 0、新 1 */
 const pending=L.early.length===L.late.length+1,w3z=Object.keys(zal).filter(z=>zal[z].w3);
 if(pending)assert.equal(w3z.length,1,`${where}：新版提早預告之後、舊版出現預告之前，剛好一個區域的 w3 是舊 0 新 1`);
 else assert.equal(w3z.length,0,`${where}：zal.${w3z[0]}.w3 不同（只准在新版提早預告到舊版出現預告之間）`);
 if(old.raw===cur.raw)return null;
 assert.ok(na!==oa||Object.keys(zal).length||L.swap||L.pairs.length||L.added.length||L.early.length,`${where}：紀錄不同卻找不到規則內的差異`);
 return {步:i,alarm:[oa,na],zal,換字:L.swap,警戒行:L.pairs,新增行:L.added,預告提早:L.early,舊版後來的預告:L.late,其餘狀態雜湊:sha(restOf(old.G)),選項雜湊:sha(old.ch),亂數狀態:old.rng===cur.rng?old.rng:[old.rng,cur.rng]};
}
function compareCase(cs,a,b){
 const A=a.rows,B=b.rows;assert.equal(B.length,A.length,`第 ${cs.id} 組步數不同（舊 ${A.length}、新 ${B.length}）`);
 assert.deepEqual([b.record.status,b.record.result,b.record.errors],[a.record.status,a.record.result,a.record.errors],`第 ${cs.id} 組結局或錯誤改變`);
 const steps=[];for(let i=0;i<A.length;i++){const s=explainStep(cs,i,A[i],B[i]);if(s)steps.push(s)}
 for(const [n,s] of steps.entries())if(Array.isArray(s.亂數狀態)){const nx=steps[n+1];assert.ok(!nx||nx.步!==s.步+1||!Array.isArray(nx.亂數狀態),`第 ${cs.id} 組第 ${s.步+1} 步：亂數狀態不同之後，下一步必須恢復相同`)}
 const hashDiff=[];for(let i=0;i<A.length;i++)if(a.record.steps[i]!==b.record.steps[i])hashDiff.push(i);
 assert.deepEqual(steps.map(s=>s.步),hashDiff,`第 ${cs.id} 組：說明到的步驟和逐步雜湊不同的步驟不一致`);
 const out={id:cs.id,刪除前總雜湊:a.record.all,刪除後總雜湊:b.record.all,刪除前逐步雜湊:a.record.steps,刪除後逐步雜湊:b.record.steps,差異步驟:steps};
 if(!steps.length)return out;
 assert.equal(cs.id,HR_CASE,`第 ${cs.id} 組不該有差異（只有第 ${HR_CASE} 組選過 ${HR_ID}）`);
 const k=steps[0].步,m=/^選項 (\d+) /.exec(A[k].action||''),prev=A[k-1];
 assert.ok(m&&prev&&Array.isArray(prev.ch)&&A[k].node===HR_NODE&&prev.ch[+m[1]]&&prev.ch[+m[1]][0]===HR_ID,`第 ${cs.id} 組第 ${k} 步：第一個不同的步驟必須是選了 ${HR_ID} 的那一步（現在是 ${A[k].node}「${A[k].action}」）`);
 assert.equal(steps[0].換字,1,`第 ${cs.id} 組第 ${k} 步：選了 ${HR_ID} 的那一步必須換成新的結果文字`);assert.deepEqual(steps[0].alarm,[A[k].G.alarm,A[k].G.alarm+1],`第 ${cs.id} 組第 ${k} 步：選了 ${HR_ID} 的那一步警戒必須剛好多 1`);
 out.第一個差異步驟=k;return out;
}
const verOf=p=>JSON.parse(fs.readFileSync(p,'utf8').match(/const ZC_VER=(\{[^\n]+?\});/)[1]).v;
function checkVersions(oldHtml,newHtml){
 const ov=verOf(oldHtml),nv=verOf(newHtml);
 assert.ok(ov===HR_OLD&&nv===HR_NEW,`hotel-risk 只適用 v${HR_OLD}→v${HR_NEW}：現在是 v${ov}→v${nv}`);
 const os=sha(fs.readFileSync(oldHtml));assert.equal(os,HR_OLD_SHA,`hotel-risk 舊的一邊必須是 v${HR_OLD} 的成品（SHA-256 ${HR_OLD_SHA.slice(0,12)}…），現在是 ${os.slice(0,12)}…`);
 const ot=fs.readFileSync(oldHtml,'utf8'),nt=fs.readFileSync(newHtml,'utf8');
 assert.ok(ot.includes("ok:{t:'"+HR_OLD_TEXT+"'")&&!ot.includes(HR_NEW_TEXT),'hotel-risk：舊成品裡 ED10.0 的文字不是預期的舊字');
 assert.ok(nt.includes("ok:{t:'"+HR_NEW_TEXT+"'"),'hotel-risk：新成品裡 ED10.0 的文字不是主人核准的新字');assert.ok(nt.includes("'"+HR_WARN+"'"),'hotel-risk：新成品裡找不到警戒到 3 的那一句預告');
 return {ov,nv};
}
async function diff({oldHtml,newHtml,base,only}){
 const {ov,nv}=checkVersions(oldHtml,newHtml);
 const oldBase=JSON.parse(fs.readFileSync(base,'utf8')).紀錄,rows=[],records=[];
 for(const cs of R.cases().filter(c=>!only||only.includes(c.id))){
  const a=await capture(cs,oldHtml),b=await capture(cs,newHtml);
  const expected=oldBase.find(r=>r.id===cs.id);assert.ok(expected);assert.deepEqual(a.record,expected,'舊版與舊基準不符，不能接證明鏈');
  rows.push(compareCase(cs,a,b));records.push(b.record);
 }
 return {evidence:{說明:`tools/hotel-risk-diff.cjs 產生（T-019，主人 2026-12-11 定案並收緊，只適用 v${HR_NEW}）：只有第 ${HR_CASE} 組不同，其他 29 組逐步相同。第 ${HR_CASE} 組每一步的動作、節點、階段、畫面選項、亂數狀態相同；G 只差 alarm（新＝舊或舊＋1）與 zal 各區的 v（差 0 或 1）、w3（舊 0 新 1）；敘事紀錄逐行配對，只差 ${HR_ID} 的舊字新字、「警戒 N／10」剛好多 1、新版多出「警戒 1／10」；警戒到 3 的預告只准提早（新版先出現一句、舊版後來那一句新版不再出現，一對一），那兩步的亂數狀態剛好差一次抽取、下一步恢復相同，w3 只在這段期間是舊 0 新 1；第一個不同的步驟是選了 ${HR_ID} 的那一步。`,
  種類:'hotel-risk',適用版本:'v'+nv,舊版本:'v'+ov,新版本:'v'+nv,舊成品SHA256:sha(fs.readFileSync(oldHtml)),新成品SHA256:sha(fs.readFileSync(newHtml)),
  選項:HR_ID,舊字:HR_OLD_TEXT,新字:HR_NEW_TEXT,准許新增的行:HR_ADD.map(l=>l[0]),預告句:HR_WARNS,一次抽取:HR_DRAW,不同的組:[HR_CASE],組:rows,沒有解釋的差異:[]},records};
}
if(require.main===module){
 const args=process.argv.slice(2),arg=k=>args[args.indexOf(k)+1];
 (async()=>{
  assert.ok(args.includes('--old')&&args.includes('--new')&&args.includes('--base'),'必須指定 --old、--new、--base');
  const {evidence,records}=await diff({oldHtml:path.resolve(arg('--old')),newHtml:path.resolve(arg('--new')),base:path.resolve(arg('--base')),only:args.includes('--only')?[+arg('--only')]:undefined});
  if(args.includes('--save-new')){assert.equal(records.length,30,'只有完整 30 組證明通過才能建立新版基準');fs.writeFileSync(arg('--save-new'),JSON.stringify({說明:evidence.新版本+'：主人 2026-12-11 核准逐步對照（T-019：只有第 '+HR_CASE+' 組因為 '+HR_ID+' 加代價而不同），由 tools/hotel-risk-diff.cjs 建立。',組數:30,紀錄:records},null,1)+'\n')}
  if(args.includes('--out'))fs.writeFileSync(arg('--out'),JSON.stringify(evidence,null,1)+'\n');
  const g=evidence.組.filter(r=>r.差異步驟.length);
  console.log(JSON.stringify({組數:records.length,不同的組:g.map(r=>r.id),每組:g.map(r=>({id:r.id,第一個差異步驟:r.第一個差異步驟,差異步數:r.差異步驟.length,alarm不同:r.差異步驟.filter(s=>s.alarm[0]!==s.alarm[1]).length,zal不同:r.差異步驟.filter(s=>Object.keys(s.zal).length).length})),沒有解釋的差異:evidence.沒有解釋的差異}));
 })().catch(e=>{console.error(e.stack.slice(0,3000));process.exitCode=1});
}
module.exports={compareCase,explainStep,pairLogs,zalDiff,alarmLine,diff,checkVersions,HR_OLD,HR_NEW,HR_OLD_SHA,HR_CASE,HR_ID,HR_OLD_TEXT,HR_NEW_TEXT,HR_WARN,HR_WARNS,HR_ADD,HR_DRAW};
