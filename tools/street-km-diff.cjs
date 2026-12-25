#!/usr/bin/env node
// v0.94.0 專用對照（街區 PR 2，HANDOFF T-003）：後巷 K、便利商店 M 改成情境探索，前街岔路 J5 多一段線索，#183 獨立審查的幾句文字修正。
// 新、舊兩份成品用相同種子、相同決策逐步對照，只接受下面這些，其他一律算沒有解釋：
//   1. 走進後巷（K1）或便利商店（M1）之前，每一步把「換掉的句子」（KM_TEXT，逐句列出）換回舊的、拿掉岔路 J5 多出來的那一段線索、
//      拿掉備忘錄地圖上十字路口多登記的三個方向（KM_PLACES）之後，遊戲狀態、敘事紀錄、畫面選項、亂數狀態、決策都要和舊版逐字相同。
//   2. 走進去的那一步：做之前的地點、階段、動作、亂數相同；遊戲狀態只差 xp（情境探索紀錄，新版只走過剛進去的那一張）；
//      敘事紀錄只差 K1、M1 的本文（與比較糟時多的一段）；畫面選項只准 M1 多一個沒有電才看得到的「把停在半路的自動門推回去關好」（這時一定看不到）。
//   3. 走進去之後：兩段都是新內容，不再逐步比對（新版的紀錄就是新基準）。
//   4. 起點就在 K1、M1 的組（第 4、5、24、25 組）：第一步就在新內容裡，只檢查第一步做的動作相同。
//   5. 沒有走進後巷、便利商店的組：照第 1 項一路相同到最後，步數、結局、錯誤都相同。
// 這兩段本身的行為由 tests/street-km.test.cjs 檢查，不是靠重播。
// 主人 2026-12-25 核准換重播、函式效果基準。
// 只適用 舊 v0.93.0（SHA-256 固定）→ 新 v0.94.0；以後改內容不能沿用。
// 用法：node tools/street-km-diff.cjs --old v0.93.0.html --new v0.94.0.html --base v0.93.0的replay.json [--out 差異.json] [--save-new 新replay.json] [--only 組號]
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const R=require('./replay-compare.cjs');
const {capture}=require('./exploration-reading-diff.cjs');
const KM_OLD='0.93.0',KM_NEW='0.94.0',KM_OLD_SHA='d053d6bfd0d31015b903bee6c1eaa57c946c29905e8f62366f3276e56705cb23';
const KM_LV=['K','M'],KM_IN=['K1','M1'],KM_START=[4,5,24,25];
const KM_M1='M1.3';
// 換掉的句子：[舊, 新]
const KM_TEXT=[
 ['窗戶的霧氣上有人用手指寫了字，從外面看是反的','窗戶裡面有人用蠟筆寫了字，從外面看是反的'],
 ['要過去只能從車頂上走。前面十幾台車','最快的路是從車頂上走。前面十幾台車'],
 ['車底只有半個人高，全是機油和碎玻璃。你用手肘撐著往前挪，','車底低得要把臉貼著地，全是機油和碎玻璃。你用手肘一點一點往前挪，'],
 ['便利商店外面那個帶頭的人也說過，往警察局那邊不要去，那邊在開槍。','你還記得便利商店外面那個帶頭的人說的：往警察局那邊不要去，那邊在開槍。'],
 ['你跨過它的時候踢到了旗桿。「請勿碰撞本裝置。」','你從它旁邊擠過去，背包勾到了旗桿。「請勿碰撞本裝置。」'],
 ['滾筒裡除了那隻登山靴，還有一隻沒穿靴子的腳。','滾筒裡除了一隻登山靴，還有一隻沒穿靴子的腳。']
];
// 岔路 J5 多出來的線索（兩種都是整段）
const KM_J5=['你往巷子裡多看了一眼：好幾戶的大門都開著，行李箱散了一路，防火梯上站著一個人影，動也不動。便利商店那邊倒是只有一個店員，背對著門口。','你往便利商店裡多看了一眼：好幾個人影拎著購物籃，站在最裡面的走道上，動也不動，他們旁邊的貨架還是滿的。後巷那邊倒是只有風吹過防火梯的聲音。'];
// 函式效果（tools/fn-effects-diff.cjs --kind street-km 與 tests/helpers/archive-chain.cjs 共用）：V3.tx 只差 KM_TEXT 那一句，另外多這三個
const KM_CHANGED=['V3.tx'],KM_ADDED=['J5.tx','K1.tx','M1.tx'];
const KM_TX={'V3.tx':[KM_TEXT[3]]};
const sortKeys=(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(n=>[n,v[n]])):v;
const sha=x=>crypto.createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x,sortKeys)).digest('hex');
const inKM=r=>KM_LV.includes(r.G.lv);
// 把新版的一步換回舊版的樣子；used 記下用到哪些放行
function back(raw,used){
 let s=raw;for(const [a,b] of KM_TEXT)if(s.includes(b)){used.add(b);s=s.split(b).join(a)}
 const o=JSON.parse(s);const n=o.LOG.length;o.LOG=o.LOG.filter(x=>!(Array.isArray(x)&&KM_J5.includes(x[0])&&x[1]==='lore'));if(o.LOG.length<n)used.add('J5.tx');
 return o}
const KM_PLACES={T0:'V3.1',S0:'V3.2',L0:'V3.3'};
// 地圖上十字路口多登記的三個方向：新版的那一筆只准是「還沒去過、從 V3 的這個選項知道的」；舊版只准沒有這一筆，或是同樣還沒去過、從別的路口知道的
function places(o,c,used){
 const a=o.G.codex&&o.G.codex.places,b=c.G.codex&&c.G.codex.places;if(!a||!b)return;
 for(const [k,ch] of Object.entries(KM_PLACES)){const x=b[k];if(!x||J(x)===J(a[k])||J(x)!==J({ch,from:'V3',visited:false}))continue;
  if(k in a)assert.ok(a[k].visited===false&&a[k].from!=='V3','地圖：舊版已經去過 '+k+'，新版卻沒有');
  if(k in a)b[k]=a[k];else delete b[k];used.add('V3 地圖')}}
const J=x=>JSON.stringify(x,sortKeys);
function compareCase(cs,a,b){
 const A=a.rows,B=b.rows,n=Math.min(A.length,B.length),w=`第 ${cs.id} 組`,used=new Set();
 const out={id:cs.id,刪除前總雜湊:a.record.all,刪除後總雜湊:b.record.all,刪除前逐步雜湊:a.record.steps,刪除後逐步雜湊:b.record.steps};
 let first=-1;for(let i=0;i<Math.max(A.length,B.length);i++)if(a.record.steps[i]!==b.record.steps[i]){first=i;break}
 if(first>=0)out.第一個差異步驟=first;
 for(let k=0;k<n;k++){
  const o=A[k],c=B[k],at=`${w}第 ${k} 步`;
  assert.deepEqual([c.node,c.phase,c.action],[o.node,o.phase,o.action],`${at}決策改變`);
  if(KM_START.includes(cs.id)){
   assert.ok(first===0&&KM_IN.includes(o.node),`${at}：這一組的起點應該就在 ${KM_IN.join('、')}，第一步就不同`);
   out.走進去的步驟={步:0,走法:'起點',做之前:o.node,動作:o.action};out.放行=[];return out}
  assert.equal(c.rng,o.rng,`${at}亂數狀態不同`);
  const oS=JSON.parse(o.raw),cS=back(c.raw,used);places(oS,cS,used);
  if(!inKM(o)&&!inKM(c)){assert.equal(J(cS),J(oS),`${at}：換回舊句子之後還是不同`);continue}
  // 走進去的那一步
  const to=cS.G.node;
  assert.ok(KM_IN.includes(to)&&oS.G.node===to,`${at}：不是走進 ${KM_IN.join('、')}（舊 ${o.node}→${oS.G.node}、新 ${c.node}→${to}，${o.action}）`);
  assert.ok(cS.G.xp&&cS.G.xp.L===to[0]&&J(cS.G.xp.seen)===J([to]),`${at}：新版的 xp 應該是 ${to[0]} 的、只走過 ${to}`);
  assert.ok(!oS.G.xp||!KM_LV.includes(oS.G.xp.L),`${at}：舊版不該有這兩段的情境探索紀錄`);
  delete oS.G.xp;delete cS.G.xp;
  const m=oS.LOG.findIndex((x,i)=>J(x)!==J(cS.LOG[i]));assert.ok(m>=0,`${at}：敘事紀錄應該有新的本文`);
  assert.ok(oS.LOG[m][1]==='lore'&&cS.LOG[m][1]==='lore',`${at}：第一個不同的敘事不是本文`);
  const cut=cS.LOG.slice(m+1);if(cut[0]&&cut[0][1]==='lore'&&J(cut[0])!==J(oS.LOG[m+1])){out.比較糟=1;cut.shift()}
  assert.equal(J(cut),J(oS.LOG.slice(m+1)),`${at}：本文以外的敘事紀錄不同`);
  delete oS.LOG;delete cS.LOG;
  if(to==='M1'&&Array.isArray(cS.ch)){const x=cS.ch.filter(y=>y[0]===KM_M1);assert.ok(x.length===1&&x[0][4]===false,`${at}：M1 應該只多一個看不到的停電選項`);cS.ch=cS.ch.filter(y=>y[0]!==KM_M1)}
  assert.equal(J(cS.ch),J(oS.ch),`${at}：畫面選項不同`);delete oS.ch;delete cS.ch;
  assert.equal(J(cS),J(oS),`${at}：xp 以外的遊戲狀態不同`);
  out.走進去的步驟={步:k,走法:'走進去',做之前:o.node,動作:o.action,去處:to};out.放行=[...used].sort();return out}
 assert.equal(A.length,B.length,`${w}：沒有走進後巷或便利商店，步數卻不同`);
 assert.deepEqual([b.record.status,b.record.result,b.record.errors],[a.record.status,a.record.result,a.record.errors],`${w}結局或錯誤改變`);
 assert.equal(first>=0,used.size>0,`${w}：雜湊有沒有不同和用到的放行對不上`);
 out.走進去的步驟=null;out.放行=[...used].sort();return out;
}
const verOf=p=>JSON.parse(fs.readFileSync(p,'utf8').match(/const ZC_VER=(\{[^\n]+?\});/)[1]).v;
function checkVersions(oldHtml,newHtml){
 const ov=verOf(oldHtml),nv=verOf(newHtml);
 assert.ok(ov===KM_OLD&&nv===KM_NEW,`street-km 只適用 v${KM_OLD}→v${KM_NEW}：現在是 v${ov}→v${nv}`);
 const os=sha(fs.readFileSync(oldHtml));assert.equal(os,KM_OLD_SHA,`street-km 舊的一邊必須是 v${KM_OLD} 的成品（SHA-256 ${KM_OLD_SHA.slice(0,12)}…），現在是 ${os.slice(0,12)}…`);
 const ot=fs.readFileSync(oldHtml,'utf8'),nt=fs.readFileSync(newHtml,'utf8');
 for(const m of [/\bK:\{mark:'KXN'/,/\bM:\{mark:'MXN'/]){assert.ok(!m.test(ot),'street-km：舊成品不該有後巷、便利商店的情境探索設定');assert.ok(m.test(nt),'street-km：新成品找不到後巷、便利商店的情境探索設定')}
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
 const dif=rows.filter(r=>'第一個差異步驟' in r).map(r=>r.id),same=rows.filter(r=>!('第一個差異步驟' in r)).map(r=>r.id);
 return {evidence:{說明:`tools/street-km-diff.cjs 產生（街區 PR 2，主人 2026-12-25 核准，只適用 v${KM_NEW}）：每一組在走進後巷 K1 或便利商店 M1 之前，把換掉的句子換回去、拿掉岔路 J5 多的一段線索與地圖上十字路口多登記的三個方向之後，逐步相同；走進去的那一步亂數相同，遊戲狀態只差情境探索紀錄 xp，敘事只差本文，畫面只多一個看不到的停電選項；之後是新內容，不再逐步比對。沒有走進去的組一路到最後都照同樣的規則相同。`,
  種類:'street-km',適用版本:'v'+nv,舊版本:'v'+ov,新版本:'v'+nv,舊成品SHA256:sha(fs.readFileSync(oldHtml)),新成品SHA256:sha(fs.readFileSync(newHtml)),
  不同的組:dif,相同的組:same,起點就在裡面的組:KM_START,換掉的句子:KM_TEXT,岔路多的線索:KM_J5,地圖多的方向:KM_PLACES,組:rows,沒有解釋的差異:[]},records};
}
if(require.main===module){
 const args=process.argv.slice(2),arg=k=>args[args.indexOf(k)+1];
 (async()=>{
  assert.ok(args.includes('--old')&&args.includes('--new')&&args.includes('--base'),'必須指定 --old、--new、--base');
  const {evidence,records}=await diff({oldHtml:path.resolve(arg('--old')),newHtml:path.resolve(arg('--new')),base:path.resolve(arg('--base')),only:args.includes('--only')?arg('--only').split(',').map(Number):undefined});
  if(args.includes('--save-new')||args.includes('--out'))assert.equal(records.length,30,'只有完整 30 組證明通過才能寫差異檔或新版基準');
  if(args.includes('--save-new'))fs.writeFileSync(arg('--save-new'),JSON.stringify({說明:evidence.新版本+'：主人 2026-12-25 核准逐步對照（街區 PR 2：後巷、便利商店改成情境探索，走進去之後不同；另外換掉幾句文字、岔路多一段線索），由 tools/street-km-diff.cjs 建立。',組數:30,紀錄:records},null,1)+'\n');
  if(args.includes('--out'))fs.writeFileSync(arg('--out'),JSON.stringify(evidence,null,1)+'\n');
  console.log(JSON.stringify({組數:records.length,不同的組:evidence.不同的組,相同的組:evidence.相同的組,各組:Object.fromEntries(evidence.組.filter(r=>'第一個差異步驟' in r).map(r=>[r.id,[r.第一個差異步驟,r.走進去的步驟?[r.走進去的步驟.步,r.走進去的步驟.走法,r.走進去的步驟.去處||r.走進去的步驟.做之前]:'沒有走進去',r.放行.length]]))}));
 })().catch(e=>{console.error(e.stack.slice(0,3000));process.exitCode=1});
}
module.exports={compareCase,diff,checkVersions,KM_OLD,KM_NEW,KM_OLD_SHA,KM_LV,KM_IN,KM_START,KM_TEXT,KM_J5,KM_PLACES,KM_M1,KM_CHANGED,KM_ADDED,KM_TX};
