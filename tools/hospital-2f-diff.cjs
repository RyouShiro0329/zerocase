#!/usr/bin/env node
// v0.89.0 專用對照（醫院 PR 2，HANDOFF T-003；主人 2026-12-15 核准：「新增只適用這一版的嚴格說明」，並選了比 PR 1 更嚴的版本）：
// 二樓・手術部與加護病房做好了，一樓的樓梯、逃生梯、電梯往上改接二樓 OS0（原本暫時接四樓 O2）。
// 新、舊兩份成品用相同種子、相同決策逐步對照，只接受下面這些，其他一律算沒有解釋：
//   1. 每一組在「第一個不同的步驟」之前逐步相同（逐步雜湊一樣）。
//   2. 從第一個不同的步驟起，到測試機器人真的往上走的那一步之前：舊紀錄只換下面三種寫法（換字白名單），換完之後逐步雜湊必須完全等於新紀錄：
//      (a) 敘事紀錄裡一樓樓梯間的本文（N.OE13.t）那一句指標：「往上的樓梯通到四樓…4 West　臨床合作病房」→「往上的樓梯通到二樓…2F 手術部・加護病房」；
//      (b) 畫面選項 OE13.0「上四樓」→「上二樓」、OE13.1「搭電梯上四樓」→「搭電梯上二樓」（只認這兩個代號）；
//      (c) 地圖紀錄 G.codex.places 裡，從 OE13 看到、還沒去過的出口代號 O2 → OS0（位置、內容不變）；
//      (d) 救護車道 Orv 的畫面選項，最後面多一格看不到、不能選的 Orv.4「穿過急診和二樓，回管制站的樓梯間」（要從二樓撤出過才看得到）。
//      第一個不同的步驟必須是走進一樓樓梯間 OE13 的那一步（這一步做完停在 OE13）。
//   3. 往上走的那一步：做完之前的位置是一樓樓梯間 OE13 或逃生梯 OE14，選的是舊版往上的 5 個選項之一，動作照 (b) 換字後相同；做完舊版到四樓（O2）、新版到二樓（OS0），
//      或兩邊都還停在原地（先讀結果、撿掉落物），或兩邊都開打；之後內容改了，不再逐步比對。
//   4. 沒有往上走的組：換字之後一路逐步相同到最後，步數、結局相同。沒有走到一樓樓梯間的組必須逐步相同。
// 只適用 舊 v0.88.0（SHA-256 固定）→ 新 v0.89.0；以後改內容不能沿用，要另外跟主人定。
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const R=require('./replay-compare.cjs');
const {capture}=require('./exploration-reading-diff.cjs');
const H2_OLD='0.88.0',H2_NEW='0.89.0',H2_OLD_SHA='b4b8a5fcb1ec694de58e6b15e03a1b700d379c64f9c922f72a90bf109479c2a3';
const H2_UP=['上四樓','搭電梯上四樓','把轉角的病床搬開','從逃生梯上樓','把卡住的椅子和鐵架清開'];/* 舊版一樓往上的 5 個選項（OE13.0、OE13.1、OE13.4、OE14.0、OE14.1）的文字 */
const H2_STAIR='OE13',H2_FROM=['OE13','OE14'],H2_OLD_UP='O2',H2_NEW_UP='OS0';
const H2_TEXT=['往上的樓梯通到四樓，牆上的指標寫著「4 West　臨床合作病房」','往上的樓梯通到二樓，牆上的指標寫著「2F 手術部・加護病房」'];
const H2_TEXT_HEAD='你推開防火門，用肩膀頂著，不讓它關上。';
const H2_LABELS={'OE13.0':['上四樓','上二樓'],'OE13.1':['搭電梯上四樓','搭電梯上二樓']};
const H2_HIDDEN=['Orv.4','穿過急診和二樓，回管制站的樓梯間','','',false,false,''];
const sortKeys=(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(n=>[n,v[n]])):v;
const sha=x=>crypto.createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x,sortKeys)).digest('hex');
const stepHash=r=>sha(JSON.stringify({i:r.i,a:r.action,node:r.node,phase:r.phase})+'\n'+r.raw).slice(0,20);
// 舊紀錄的一步照白名單換字；回傳換過的一步與用到哪幾種（沒用到的種類不算）
function swap(row){
 const s=JSON.parse(row.raw);assert.equal(JSON.stringify(s),row.raw,'舊紀錄的這一步不是標準 JSON，不能換字');
 const used={本文:0,選項:0,地圖:0,隱藏選項:0};
 for(const l of s.LOG||[])if(Array.isArray(l)&&typeof l[0]==='string'&&l[0].startsWith(H2_TEXT_HEAD)&&l[0].includes(H2_TEXT[0])){l[0]=l[0].replace(H2_TEXT[0],H2_TEXT[1]);used.本文++}
 if(Array.isArray(s.ch))for(const c of s.ch){const w=H2_LABELS[c[0]];if(w&&c[1]===w[0]){c[1]=w[1];used.選項++}}
 if(Array.isArray(s.ch)&&s.ch.length&&s.ch.at(-1)[0]==='Orv.2'&&s.ch[0][0]==='Orv.0'){assert.ok(!s.ch.some(c=>c[0]===H2_HIDDEN[0]),'舊紀錄不該有 Orv.4');s.ch.push([...H2_HIDDEN]);used.隱藏選項++}
 const P=s.G&&s.G.codex&&s.G.codex.places;
 if(P&&P[H2_OLD_UP]&&P[H2_OLD_UP].from===H2_STAIR&&!P[H2_OLD_UP].visited){assert.ok(!P[H2_NEW_UP],'舊紀錄不該有 OS0');s.G.codex.places=Object.fromEntries(Object.entries(P).map(([k,v])=>[k===H2_OLD_UP?H2_NEW_UP:k,v]));used.地圖++}
 let action=row.action;const m=/^選項 (\d+) (.*)$/.exec(action||'');if(m)for(const w of Object.values(H2_LABELS))if(m[2]===w[0])action=`選項 ${m[1]} ${w[1]}`;
 return {row:{...row,raw:JSON.stringify(s),action},used,actionSwapped:action!==row.action};
}
function compareCase(cs,a,b){
 const A=a.rows,B=b.rows,n=Math.min(A.length,B.length),w=`第 ${cs.id} 組`;
 let k=0;while(k<n&&a.record.steps[k]===b.record.steps[k])k++;
 const out={id:cs.id,刪除前總雜湊:a.record.all,刪除後總雜湊:b.record.all,刪除前逐步雜湊:a.record.steps,刪除後逐步雜湊:b.record.steps};
 if(k===A.length&&k===B.length){
  assert.deepEqual([b.record.status,b.record.result,b.record.errors],[a.record.status,a.record.result,a.record.errors],`${w}結局或錯誤改變`);
  assert.equal(a.record.all,b.record.all,`${w}總雜湊不同`);return out}
 assert.ok(k<A.length&&k<B.length,`${w}：一邊先結束，沒有走到一樓樓梯間就不同（第 ${k} 步）`);
 assert.ok(A[k].G.node===H2_STAIR&&B[k].G.node===H2_STAIR,`${w}第 ${k} 步：第一個不同的步驟做完必須停在一樓樓梯間 ${H2_STAIR}（現在是舊 ${A[k].G.node}、新 ${B[k].G.node}）`);
 const tot={本文:0,選項:0,地圖:0,隱藏選項:0};let i=k,swapped=0;
 for(;i<n;i++){const x=swap(A[i]);
  if(stepHash(x.row)===b.record.steps[i]){assert.ok(!x.actionSwapped,`${w}第 ${i} 步：換字後相同，但動作也換了字（往上那一步不該在這裡）`);for(const t in tot)tot[t]+=x.used[t];if(a.record.steps[i]!==b.record.steps[i])swapped++;continue}
  break}
 out.第一個差異步驟=k;out.換字步數=swapped;out.用到的換字=tot;
 assert.ok(tot.本文>0,`${w}：第一個不同的步驟起沒有用到樓梯間本文的換字`);
 if(i===A.length&&i===B.length){
  assert.deepEqual([b.record.status,b.record.result,b.record.errors],[a.record.status,a.record.result,a.record.errors],`${w}結局或錯誤改變`);
  out.往上的步驟=null;return out}
 assert.ok(i<A.length&&i<B.length,`${w}：換字後一邊先結束（第 ${i} 步）`);
 // 往上走的那一步
 const o=A[i],c=B[i],x=swap(o);
 assert.ok(H2_FROM.includes(o.node)&&o.node===c.node,`${w}第 ${i} 步：換字後還是不同，但這一步不是在一樓樓梯間或逃生梯往上走（舊 ${o.node}、新 ${c.node}）`);
 assert.deepEqual([x.row.action,c.phase],[c.action,o.phase],`${w}第 ${i} 步：動作照選項換字後不同，或階段不同`);
 const lab=(/^選項 \d+ (.*)$/.exec(o.action||'')||[])[1];assert.ok(H2_UP.includes(lab),`${w}第 ${i} 步：換字後還是不同，但選的不是往上的選項（${o.action}）`);
 const oF=o.G.phase==='fight'||!!o.G.fight,cF=c.G.phase==='fight'||!!c.G.fight;
 assert.ok((o.G.node===H2_OLD_UP&&c.G.node===H2_NEW_UP)||(o.G.node===o.node&&c.G.node===c.node)||(oF&&cF),`${w}第 ${i} 步：舊版應該到四樓 ${H2_OLD_UP}、新版到二樓 ${H2_NEW_UP}，或兩邊都還在原地（先讀結果、撿東西）或都開打（現在是舊 ${o.G.node}、新 ${c.G.node}）`);
 out.往上的步驟={步:i,地點:o.node,動作:c.action,舊去處:o.G.node,新去處:c.G.node,開打:oF};
 return out;
}
const verOf=p=>JSON.parse(fs.readFileSync(p,'utf8').match(/const ZC_VER=(\{[^\n]+?\});/)[1]).v;
function checkVersions(oldHtml,newHtml){
 const ov=verOf(oldHtml),nv=verOf(newHtml);
 assert.ok(ov===H2_OLD&&nv===H2_NEW,`hospital-2f 只適用 v${H2_OLD}→v${H2_NEW}：現在是 v${ov}→v${nv}`);
 const os=sha(fs.readFileSync(oldHtml));assert.equal(os,H2_OLD_SHA,`hospital-2f 舊的一邊必須是 v${H2_OLD} 的成品（SHA-256 ${H2_OLD_SHA.slice(0,12)}…），現在是 ${os.slice(0,12)}…`);
 const ot=fs.readFileSync(oldHtml,'utf8'),nt=fs.readFileSync(newHtml,'utf8');
 assert.ok(ot.includes(H2_TEXT[0])&&!ot.includes(H2_TEXT[1]),'hospital-2f：舊成品的樓梯間本文不是四樓那一句');assert.ok(nt.includes(H2_TEXT[1])&&!nt.includes(H2_TEXT[0]),'hospital-2f：新成品的樓梯間本文不是二樓那一句');
 assert.ok(!/\bOS:\{mark:'OSN'/.test(ot),'hospital-2f：舊成品不該有二樓的情境探索設定');assert.ok(/\bOS:\{mark:'OSN'/.test(nt),'hospital-2f：新成品找不到二樓的情境探索設定 XPL.OS');
 for(const [id,[a,b]] of Object.entries(H2_LABELS)){assert.ok(ot.includes(`l:'${a}'`)&&!ot.includes(`l:'${b}'`),`hospital-2f：舊成品的 ${id} 不是「${a}」`);assert.ok(nt.includes(`l:'${b}'`),`hospital-2f：新成品的 ${id} 不是「${b}」`)}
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
 const dif=rows.filter(r=>'第一個差異步驟' in r).map(r=>r.id),same=rows.filter(r=>!('第一個差異步驟' in r)).map(r=>r.id),up=rows.filter(r=>r.往上的步驟).map(r=>r.id);
 return {evidence:{說明:`tools/hospital-2f-diff.cjs 產生（醫院 PR 2，主人 2026-12-15 核准，只適用 v${H2_NEW}）：每一組在第一個不同的步驟之前逐步相同；第一個不同的步驟是走進一樓樓梯間 ${H2_STAIR} 的那一步。從那一步起到測試機器人往上走之前，舊紀錄只換三種寫法（樓梯間本文的指標那一句、OE13.0／OE13.1 的選項文字、地圖紀錄從 OE13 看到的出口 O2→OS0、救護車道多一格看不到的 Orv.4），換完逐步雜湊完全等於新紀錄；往上走的那一步舊版到四樓、新版到二樓（或兩邊都開打），之後因為二樓是新內容而不同。沒有往上走的組換字後一路相同到最後；沒走到樓梯間的組逐步相同。`,
  種類:'hospital-2f',適用版本:'v'+nv,舊版本:'v'+ov,新版本:'v'+nv,舊成品SHA256:sha(fs.readFileSync(oldHtml)),新成品SHA256:sha(fs.readFileSync(newHtml)),
  樓梯間:H2_STAIR,換字:{本文:H2_TEXT,選項:H2_LABELS,地圖:[H2_OLD_UP,H2_NEW_UP],隱藏選項:H2_HIDDEN},不同的組:dif,相同的組:same,往上的組:up,組:rows,沒有解釋的差異:[]},records};
}
if(require.main===module){
 const args=process.argv.slice(2),arg=k=>args[args.indexOf(k)+1];
 (async()=>{
  assert.ok(args.includes('--old')&&args.includes('--new')&&args.includes('--base'),'必須指定 --old、--new、--base');
  const {evidence,records}=await diff({oldHtml:path.resolve(arg('--old')),newHtml:path.resolve(arg('--new')),base:path.resolve(arg('--base')),only:args.includes('--only')?[+arg('--only')]:undefined});
  if(args.includes('--save-new')){assert.equal(records.length,30,'只有完整 30 組證明通過才能建立新版基準');fs.writeFileSync(arg('--save-new'),JSON.stringify({說明:evidence.新版本+'：主人 2026-12-15 核准逐步對照（醫院 PR 2：一樓樓梯往上改接二樓，往上走之後不同），由 tools/hospital-2f-diff.cjs 建立。',組數:30,紀錄:records},null,1)+'\n')}
  if(args.includes('--out'))fs.writeFileSync(arg('--out'),JSON.stringify(evidence,null,1)+'\n');
  console.log(JSON.stringify({組數:records.length,不同的組:evidence.不同的組,相同的組:evidence.相同的組,往上的組:evidence.往上的組,各組:Object.fromEntries(evidence.組.filter(r=>'第一個差異步驟' in r).map(r=>[r.id,[r.第一個差異步驟,r.換字步數,r.往上的步驟&&r.往上的步驟.步]])),沒有解釋的差異:evidence.沒有解釋的差異}));
 })().catch(e=>{console.error(e.stack.slice(0,3000));process.exitCode=1});
}
module.exports={compareCase,swap,diff,checkVersions,stepHash,H2_OLD,H2_NEW,H2_OLD_SHA,H2_STAIR,H2_FROM,H2_OLD_UP,H2_NEW_UP,H2_UP,H2_TEXT,H2_LABELS,H2_HIDDEN};
