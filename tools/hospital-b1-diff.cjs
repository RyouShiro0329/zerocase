#!/usr/bin/env node
// v0.92.0 專用對照（醫院 PR 5，HANDOFF T-003）：地下室改成情境探索、救護車道多一張停車場 OBy。
// 新、舊兩份成品用相同種子、相同決策逐步對照，比照 hospital-3f，只接受下面這些，其他一律算沒有解釋：
//   1. 每一組在「第一個不同的步驟」之前逐步相同（逐步雜湊一樣）。
//   2. 從第一個不同的步驟起，到測試機器人走進地下室（或停車場）之前：舊紀錄只准換一種寫法——地圖紀錄裡從救護車道 Orv／醫院正門 O0
//      看到、還沒去過的出口 OBa 換成 OBy（後門前面多了一張停車場的卡），換完逐步雜湊必須完全等於新紀錄。
//   3. 走進去的那一步，做之前的地點、階段、動作都相同，做完只准兩種：
//      甲、兩邊都到地下室樓梯口 O3：亂數狀態、敘事紀錄相同，遊戲狀態只差 xp（情境探索紀錄，新版只走過 O3）和新版多記的兩個旗標 obpre、obacru（和上一條的地圖換字）；
//      乙、在救護車道 Orv 選「繞到後面，從救護車後門進地下室」：兩邊都還在 Orv 讀結果，舊紀錄換掉三處（結果文字一句、
//         接下來要去的地點 OBa→OBy、拿掉舊版的旗標 hback）加上一條的地圖換字之後，逐步雜湊必須完全等於新紀錄。
//   4. 走進去之後：地下室是新內容，不再逐步比對（新版的紀錄就是新基準）。
//   5. 沒有走進地下室的組必須照第 1、2 點一路相同到最後，步數、結局、錯誤都相同。
// 地下室本身的行為由 tests/hospital-b1.test.cjs、tests/hospital.test.cjs 檢查，不是靠重播。
// 只適用 舊 v0.91.0（SHA-256 固定）→ 新 v0.92.0；以後改內容不能沿用。
// 用法：node tools/hospital-b1-diff.cjs --old v0.91.0.html --new v0.92.0.html --base v0.91.0的replay.json [--out 差異.json] [--save-new 新replay.json] [--only 組號]
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const R=require('./replay-compare.cjs');
const {capture}=require('./exploration-reading-diff.cjs');
const B1_OLD='0.91.0',B1_NEW='0.92.0',B1_OLD_SHA='468220ad70696e454ce4212597e87905db0e395f8bc62495956a33ccde38d0fa';
const B1_IN='O3',B1_OLD_BACK='OBa',B1_NEW_BACK='OBy',B1_FROM=['Orv','O0'],B1_BACK_LABEL='繞到後面，從救護車後門進地下室',B1_FLAGS=['obpre','obacru'],B1_OLD_FLAG='hback';
const B1_BACK_TX=['你們繞過停車場，貼著醫院的外牆走到後面的卸貨區。','你們離開救護車道，貼著醫院的外牆往後面走。轉過牆角，急診的燈光照不到了，前面是一整片停得亂七八糟的車。'];
// 函式效果只准這幾處不同（tools/fn-effects-diff.cjs --kind hospital-b1 與 tests/helpers/archive-chain.cjs 共用）
const B1_TX=['O3.tx','OB2.tx','OB6.tx','OBa.tx'];/* 只准差在回傳的文字 */
const B1_REMOVED=['OB7.tx'];/* 併進本文（OB7.t 依版本換文字） */
const B1_ADDED=['O3.onEnter','OB1.tx','OB4.tx','OB5.tx','OBa.onEnter','OBl.tx','OBy.tx'];
const sortKeys=(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(n=>[n,v[n]])):v;
const sha=x=>crypto.createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x,sortKeys)).digest('hex');
const stepHash=r=>sha(JSON.stringify({i:r.i,a:r.action,node:r.node,phase:r.phase})+'\n'+r.raw).slice(0,20);
const isB1=id=>typeof id==='string'&&(id===B1_IN||/^OB/.test(id));
// 舊紀錄的一步換地圖那一格；回傳換過的一步與有沒有用到
function swap(row){
 const s=JSON.parse(row.raw);assert.equal(JSON.stringify(s),row.raw,'舊紀錄的這一步不是標準 JSON，不能換字');
 const P=s.G&&s.G.codex&&s.G.codex.places,p=P&&P[B1_OLD_BACK];let used=0;
 if(p&&B1_FROM.includes(p.from)&&!p.visited){assert.ok(!P[B1_NEW_BACK],'舊紀錄不該有 '+B1_NEW_BACK);s.G.codex.places=Object.fromEntries(Object.entries(P).map(([k,v])=>[k===B1_OLD_BACK?B1_NEW_BACK:k,v]));used=1}
 return {row:{...row,raw:JSON.stringify(s),G:s.G},used};
}
// 乙：在救護車道選了繞到後面的那一步，再多換三處
function swapBack(row){
 const s=JSON.parse(swap(row).row.raw);
 assert.ok(s.G.gw&&s.G.gw.go===B1_OLD_BACK,'舊紀錄這一步的去處不是 '+B1_OLD_BACK);s.G.gw.go=B1_NEW_BACK;
 assert.equal(s.G.flags[B1_OLD_FLAG],1,'舊紀錄這一步沒有記 '+B1_OLD_FLAG);delete s.G.flags[B1_OLD_FLAG];
 const hit=s.LOG.filter(x=>x[0]===B1_BACK_TX[0]);assert.equal(hit.length,1,'舊紀錄這一步的結果文字不是剛好一句');hit[0][0]=B1_BACK_TX[1];
 return {...row,raw:JSON.stringify(s),G:s.G};
}
function compareCase(cs,a,b){
 const A=a.rows,B=b.rows,n=Math.min(A.length,B.length),w=`第 ${cs.id} 組`;
 let k=0;while(k<n&&a.record.steps[k]===b.record.steps[k])k++;
 const out={id:cs.id,刪除前總雜湊:a.record.all,刪除後總雜湊:b.record.all,刪除前逐步雜湊:a.record.steps,刪除後逐步雜湊:b.record.steps};
 const end=()=>assert.deepEqual([b.record.status,b.record.result,b.record.errors],[a.record.status,a.record.result,a.record.errors],`${w}結局或錯誤改變`);
 for(let i=0;i<k;i++)assert.ok(!isB1(A[i].G.node)&&!isB1(B[i].G.node),`${w}第 ${i} 步：走進地下室卻沒有不同，這一步沒有錄到地下室的內容`);
 if(k===A.length&&k===B.length){end();assert.equal(a.record.all,b.record.all,`${w}總雜湊不同`);return out}
 assert.ok(k<A.length&&k<B.length,`${w}：一邊先結束，沒有走到地下室就不同（第 ${k} 步）`);
 let i=k,swapped=0;
 for(;i<n;i++){const x=swap(A[i]);if(!x.used||stepHash(x.row)!==b.record.steps[i])break;assert.ok(!isB1(A[i].G.node)&&!isB1(B[i].G.node),`${w}第 ${i} 步：已經走進地下室，不能靠換字對上`);swapped++}
 out.第一個差異步驟=k;out.換字步數=swapped;
 if(i===A.length&&i===B.length){end();out.走進去的步驟=null;return out}
 assert.ok(i<A.length&&i<B.length,`${w}：換字後一邊先結束（第 ${i} 步）`);
 const o=A[i],c=B[i],at=`${w}第 ${i} 步`;
 assert.deepEqual([c.node,c.phase,c.action],[o.node,o.phase,o.action],`${at}決策改變`);
 let 走法;
 if(o.G.node===B1_IN&&c.G.node===B1_IN){走法='樓梯口';
  assert.equal(c.rng,o.rng,`${at}亂數狀態不同`);
  const x=swap(o),oS=JSON.parse(x.row.raw),cS=JSON.parse(c.raw);
  assert.deepEqual(cS.LOG,oS.LOG,`${at}敘事紀錄不同`);
  assert.ok(cS.G.xp&&cS.G.xp.L==='OB'&&JSON.stringify(cS.G.xp.seen)===JSON.stringify([B1_IN]),`${at}：新版的 xp 應該是地下室的、只走過 ${B1_IN}`);
  assert.ok(!oS.G.xp||oS.G.xp.L!=='OB',`${at}：舊版不該有地下室的情境探索紀錄`);
  const fl=cS.G.flags||{};assert.ok(B1_FLAGS.every(f=>f in fl&&!(f in (oS.G.flags||{})))&&(fl.obpre?1:0)+(fl.obacru?1:0)===1,`${at}：新版應該剛好記一個版本旗標`);
  for(const f of B1_FLAGS)delete fl[f];delete cS.G.xp;delete oS.G.xp;
  assert.equal(JSON.stringify(cS.G,sortKeys),JSON.stringify(oS.G,sortKeys),`${at}：xp 和 ${B1_FLAGS.join('、')} 以外的遊戲狀態不同`);
 }else{走法='救護車後門';
  assert.ok(o.node==='Orv'&&o.G.node==='Orv'&&c.G.node==='Orv'&&(/^選項 \d+ (.*)$/.exec(o.action||'')||[])[1]===B1_BACK_LABEL,`${at}：換字後還是不同，但不是走進地下室樓梯口 ${B1_IN}，也不是在救護車道選「${B1_BACK_LABEL}」（舊 ${o.node}→${o.G.node}、新 ${c.node}→${c.G.node}，${o.action}）`);
  assert.equal(stepHash(swapBack(o)),b.record.steps[i],`${at}：換掉結果文字、去處、舊旗標之後還是不同`)}
 out.走進去的步驟={步:i,走法,做之前:o.node,動作:o.action,舊去處:o.G.node,新去處:c.G.node};
 return out;
}
const verOf=p=>JSON.parse(fs.readFileSync(p,'utf8').match(/const ZC_VER=(\{[^\n]+?\});/)[1]).v;
function checkVersions(oldHtml,newHtml){
 const ov=verOf(oldHtml),nv=verOf(newHtml);
 assert.ok(ov===B1_OLD&&nv===B1_NEW,`hospital-b1 只適用 v${B1_OLD}→v${B1_NEW}：現在是 v${ov}→v${nv}`);
 const os=sha(fs.readFileSync(oldHtml));assert.equal(os,B1_OLD_SHA,`hospital-b1 舊的一邊必須是 v${B1_OLD} 的成品（SHA-256 ${B1_OLD_SHA.slice(0,12)}…），現在是 ${os.slice(0,12)}…`);
 const ot=fs.readFileSync(oldHtml,'utf8'),nt=fs.readFileSync(newHtml,'utf8');
 assert.ok(!/\bOB:\{mark:'OBN'/.test(ot),'hospital-b1：舊成品不該有地下室的情境探索設定');assert.ok(/\bOB:\{mark:'OBN'/.test(nt),'hospital-b1：新成品找不到地下室的情境探索設定 XPL.OB');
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
 const dif=rows.filter(r=>'第一個差異步驟' in r).map(r=>r.id),same=rows.filter(r=>!('第一個差異步驟' in r)).map(r=>r.id),into=rows.filter(r=>r.走進去的步驟).map(r=>r.id);
 return {evidence:{說明:`tools/hospital-b1-diff.cjs 產生（醫院 PR 5，主人 2026-12-25 核准，只適用 v${B1_NEW}）：每一組在第一個不同的步驟之前逐步相同；從那一步起到測試機器人走進地下室之前，舊紀錄只把地圖紀錄裡還沒去過的出口 ${B1_OLD_BACK} 換成 ${B1_NEW_BACK}，換完逐步雜湊完全等於新紀錄；走進去的那一步，從樓梯口進去的只差情境探索紀錄 xp 和旗標 ${B1_FLAGS.join('、')}，從救護車道繞到後面的，舊紀錄換掉結果文字一句、去處 ${B1_OLD_BACK}→${B1_NEW_BACK}、拿掉舊旗標 ${B1_OLD_FLAG} 之後逐步雜湊完全等於新紀錄；之後因為地下室是新內容而不同。沒有走進地下室的組一路相同到最後。`,
  種類:'hospital-b1',適用版本:'v'+nv,舊版本:'v'+ov,新版本:'v'+nv,舊成品SHA256:sha(fs.readFileSync(oldHtml)),新成品SHA256:sha(fs.readFileSync(newHtml)),
  換字:{地圖:[B1_OLD_BACK,B1_NEW_BACK],看到的地點:B1_FROM,結果文字:B1_BACK_TX,拿掉的舊旗標:B1_OLD_FLAG},新旗標:B1_FLAGS,不同的組:dif,相同的組:same,走進去的組:into,組:rows,沒有解釋的差異:[]},records};
}
if(require.main===module){
 const args=process.argv.slice(2),arg=k=>args[args.indexOf(k)+1];
 (async()=>{
  assert.ok(args.includes('--old')&&args.includes('--new')&&args.includes('--base'),'必須指定 --old、--new、--base');
  const {evidence,records}=await diff({oldHtml:path.resolve(arg('--old')),newHtml:path.resolve(arg('--new')),base:path.resolve(arg('--base')),only:args.includes('--only')?arg('--only').split(',').map(Number):undefined});
  if(args.includes('--save-new')||args.includes('--out'))assert.equal(records.length,30,'只有完整 30 組證明通過才能寫差異檔或新版基準');
  if(args.includes('--save-new'))fs.writeFileSync(arg('--save-new'),JSON.stringify({說明:evidence.新版本+'：主人 2026-12-25 核准逐步對照（醫院 PR 5：地下室改成情境探索，走進地下室之後不同），由 tools/hospital-b1-diff.cjs 建立。',組數:30,紀錄:records},null,1)+'\n');
  if(args.includes('--out'))fs.writeFileSync(arg('--out'),JSON.stringify(evidence,null,1)+'\n');
  console.log(JSON.stringify({組數:records.length,不同的組:evidence.不同的組,相同的組:evidence.相同的組,走進去的組:evidence.走進去的組,各組:Object.fromEntries(evidence.組.filter(r=>'第一個差異步驟' in r).map(r=>[r.id,[r.第一個差異步驟,r.換字步數,r.走進去的步驟&&[r.走進去的步驟.步,r.走進去的步驟.走法]]])),沒有解釋的差異:evidence.沒有解釋的差異}));
 })().catch(e=>{console.error(e.stack.slice(0,3000));process.exitCode=1});
}
module.exports={compareCase,swap,swapBack,diff,checkVersions,stepHash,isB1,B1_OLD,B1_NEW,B1_OLD_SHA,B1_IN,B1_OLD_BACK,B1_NEW_BACK,B1_FROM,B1_BACK_LABEL,B1_BACK_TX,B1_FLAGS,B1_OLD_FLAG,B1_TX,B1_REMOVED,B1_ADDED};
