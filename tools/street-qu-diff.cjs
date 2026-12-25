#!/usr/bin/env node
// v0.95.0 專用對照（街區 PR 3，HANDOFF T-003）：封鎖線 Q、地鐵站 U 改成情境探索，後巷與便利商店的出口 K5、M5 多一段線索，#184 獨立審查的幾句文字修正。
// 新、舊兩份成品用相同種子、相同決策逐步對照，只接受下面這些，其他一律算沒有解釋：
//   1. 走進封鎖線（Q1）或地鐵站（U1）之前，每一步把「換掉的句子」（QU_TEXT，逐句列出）換回舊的、拿掉出口 K5、M5 多出來的那一段線索（QU_EXIT）之後，
//      遊戲狀態、敘事紀錄、畫面選項、亂數狀態、決策都要和舊版逐字相同。
//   2. 走進去的那一步：做之前的地點、階段、動作、亂數相同；遊戲狀態只差 xp（情境探索紀錄，新版只走過剛進去的那一張）；
//      敘事紀錄只差 Q1、U1 的本文（與比較糟時門口多的那一段，逐字列在 QU_DOOR）；畫面選項只准 Q1 多一個聽過廣播才看得到的「照廣播裡聽到的……」，
//      U1 的站務亭從「先快速翻、再仔細翻」改成搜一次就搜完（QU_U1，三個選項逐字比對）。
//   3. 走進去之後：兩段都是新內容，不再逐步比對（新版的紀錄就是新基準）。
//   4. 起點就在 Q1、U1 的組（第 6、7、26、27 組）：第一步就在新內容裡，只檢查第一步做的動作相同。
//   5. 沒有走進封鎖線、地鐵站的組：照第 1 項一路相同到最後，步數、結局、錯誤都相同。
// 這兩段本身的行為由 tests/street-qu.test.cjs 檢查，不是靠重播。
// 只適用 舊 v0.94.0（SHA-256 固定）→ 新 v0.95.0；以後改內容不能沿用。
// 用法：node tools/street-qu-diff.cjs --old v0.94.0.html --new v0.95.0.html --base v0.94.0的replay.json [--out 差異.json] [--save-new 新replay.json] [--only 組號]
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const R=require('./replay-compare.cjs');
const {capture}=require('./exploration-reading-diff.cjs');
const QU_OLD='0.94.0',QU_NEW='0.95.0',QU_OLD_SHA='3a903bc6c3669064a7003f93d9dcd0e6dbb679e9157cbf634f66126a2f93bb65';
const QU_LV=['Q','U'],QU_IN=['Q1','U1'],QU_START=[6,7,26,27];
const QU_Q1=['Q1.2','照廣播裡聽到的，從第七街那一頭繞進去'];
const QU_U1={old:['U1.1','在站務亭找東西','','',true,true,''],deep:['U1.1+','繼續仔細翻站務亭','','',false,true,''],new:['U1.1','在站務亭找東西','感知檢定','',true,true,'']};
// 換掉的句子：[舊, 新]；最後三句是停電時才會看到的版本（#184 獨立審查：停電時看得太清楚）
const QU_TEXT=[
 ['一間中式快餐店的後門','一間中式餐館的後門'],
 ['這種火你撲不熄','這種火你撲不滅'],
 ['座位底下有一根撬棍','座位底下有一根鐵撬'],
 ['還有一副工作手套、一捲膠帶，和一支','還有一副絕緣手套、一捲膠帶，和一支'],
 ['你把蓋子鎖緊，又抽了兩條乾淨的抹布','你把瓶口的抹布塞緊，又抽了兩條乾淨的'],
 ['你一直盯著那塊凹痕，沒有眨眼。','你把手掌貼在凹進來的那塊鐵片上，一直貼到它不再震。'],
 ['手一直壓在手電筒的開關上，怕自己不小心按到。','手按住口袋裡的鑰匙和零錢，怕它們互相敲出火花。'],
 ['裡面有人按了一下打火機，喀的一聲','廚房裡有東西撞倒了鍋架，鐵鍋在地上擦出一點火星'],
 ['你按錯了開關，整間店的燈都熄了。','你按錯了開關，櫃台這一半的燈全熄了。'],
 ['店裡有人走過來，臉貼在玻璃上','有人被聲音引到店裡來，臉貼在玻璃上'],
 ['看著店裡的影子走來走去，等它們都轉到另一邊，','聽著店裡拖在地上的腳步聲，等它走到另一邊，'],
 ['他趴在方向盤上，你一靠近，他就抬起了頭，','他趴在方向盤上，你一靠近，那個頭就抬了起來，'],
 ['火從車底往兩邊噴，像好幾支噴燈同時點著。','火從車底往兩邊噴，像噴燈一樣。停車場那一頭有人吹了一聲口哨。'],
 ['然後是很大的一聲，一股熱氣推在你的背上。','然後是很大的一聲，一股熱氣推在你的背上。停車場那一頭的笑聲停了一下，又繼續。'],
 ['店裡不只那個店員。最裡面的走道站著好幾個客人，手上還拎著購物籃，全都面向同一排貨架。那幾排貨架還是滿的，沒有人敢過去拿。','店裡不只那個店員。最裡面的走道黑漆漆的，好幾雙鞋在地上慢慢地磨，購物籃一下一下碰在一起。藉著門口的光，看得到最靠外面的那排貨架還是滿的。'],
 ['最裡面的兩排貨架還是滿的：罐頭、成藥、電池，整排整排的水，標價牌一張都沒有歪。沒有人來搶過，因為走道中間站著五個客人。\n\n它們手上還拎著購物籃，有的籃子裝滿了，有的只放了一條巧克力。五個都面向同一個方向，肩膀慢慢地左右晃，像在排隊等結帳。','越往裡面越暗，你用手摸著貨架往前走。罐頭、成藥、電池，整排整排的水，全都還在，沒有人來搶過。\n\n走到一半，你的手背碰到一個塑膠籃子。籃子掛在一隻手上，那隻手沒有動。你站著等眼睛適應，才慢慢看出走道中間有五個人影，都面向同一個方向，肩膀左右晃著，像在排隊等結帳。'],
 ['你往便利商店裡多看了一眼：好幾個人影拎著購物籃，站在最裡面的走道上，動也不動，他們旁邊的貨架還是滿的。後巷那邊倒是只有風吹過防火梯的聲音。','你往便利商店裡多聽了一會兒：最裡面的走道有好幾雙鞋在地上慢慢地磨，購物籃一下一下碰在一起，沒有人說話。後巷那邊倒是只有風吹過防火梯的聲音。']
];
// 出口 K5、M5 多出來的線索（兩種都是整段）
const QU_EXIT=['探照燈掃過拒馬後面的空地，你看到一排一排的摺疊椅，每一張都坐著人，沒有一個抬手遮眼睛。地鐵站那邊只聽得到水聲。','地鐵站的樓梯上全是濕的鞋印，一個疊一個，全部往下，沒有一個往上。封鎖線那邊只有無人機在飛，看不到半個人。'];
// 比較糟的那一局，門口的本文多的那一段（Q1 原本就有影子期、A.C.R.U. 期的文字時，接在後面）
const QU_DOOR={Q1:'拒馬後面的空地上擺著四排摺疊椅，每一張都坐著人。白光從他們臉上掃過去，沒有一個人抬手遮眼睛。',U1:'樓梯上的濕鞋印在水邊就不見了，全部是往下走的。大廳中間亮著好幾盞露營燈，燈的周圍站著一圈人，水淹到大腿，全都面對著牆壁。'};
// 函式效果（tools/fn-effects-diff.cjs --kind street-qu 與 tests/helpers/archive-chain.cjs 共用）：這三個只准差在回傳的文字，另外多這六個
const QU_CHANGED=['J5.tx','M1.tx','Q1.tx'],QU_ADDED=['K5.tx','M5.tx','U1.tx','U2.tx','U4.tx','U5.tx'];
const sortKeys=(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(n=>[n,v[n]])):v;
const sha=x=>crypto.createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x,sortKeys)).digest('hex');
const inQU=r=>QU_LV.includes(r.G.lv);
// 把新版的一步換回舊版的樣子；used 記下用到哪些放行
function back(raw,used){
 const q=t=>JSON.stringify(t).slice(1,-1);let s=raw;for(const [a,b] of QU_TEXT)if(s.includes(q(b))){used.add(b);s=s.split(q(b)).join(q(a))}
 const o=JSON.parse(s);const n=o.LOG.length;o.LOG=o.LOG.filter(x=>!(Array.isArray(x)&&QU_EXIT.includes(x[0])&&x[1]==='lore'));if(o.LOG.length<n)used.add('K5、M5.tx');
 return o}
const J=x=>JSON.stringify(x,sortKeys);
function compareCase(cs,a,b){
 const A=a.rows,B=b.rows,n=Math.min(A.length,B.length),w=`第 ${cs.id} 組`,used=new Set();
 const out={id:cs.id,刪除前總雜湊:a.record.all,刪除後總雜湊:b.record.all,刪除前逐步雜湊:a.record.steps,刪除後逐步雜湊:b.record.steps};
 let first=-1;for(let i=0;i<Math.max(A.length,B.length);i++)if(a.record.steps[i]!==b.record.steps[i]){first=i;break}
 if(first>=0)out.第一個差異步驟=first;
 for(let k=0;k<n;k++){
  const o=A[k],c=B[k],at=`${w}第 ${k} 步`;
  assert.deepEqual([c.node,c.phase,c.action],[o.node,o.phase,o.action],`${at}決策改變`);
  if(QU_START.includes(cs.id)){
   assert.ok(first===0&&QU_IN.includes(o.node),`${at}：這一組的起點應該就在 ${QU_IN.join('、')}，第一步就不同`);
   out.走進去的步驟={步:0,走法:'起點',做之前:o.node,動作:o.action};out.放行=[];return out}
  assert.equal(c.rng,o.rng,`${at}亂數狀態不同`);
  const oS=JSON.parse(o.raw),cS=back(c.raw,used);
  if(!inQU(o)&&!inQU(c)){assert.equal(J(cS),J(oS),`${at}：換回舊句子之後還是不同`);continue}
  // 走進去的那一步
  const to=cS.G.node;
  assert.ok(QU_IN.includes(to)&&oS.G.node===to,`${at}：不是走進 ${QU_IN.join('、')}（舊 ${o.node}→${oS.G.node}、新 ${c.node}→${to}，${o.action}）`);
  assert.ok(cS.G.xp&&cS.G.xp.L===to[0]&&J(cS.G.xp.seen)===J([to]),`${at}：新版的 xp 應該是 ${to[0]} 的、只走過 ${to}`);
  assert.ok(!oS.G.xp||!QU_LV.includes(oS.G.xp.L),`${at}：舊版不該有這兩段的情境探索紀錄`);
  delete oS.G.xp;delete cS.G.xp;
  const m=oS.LOG.findIndex((x,i)=>J(x)!==J(cS.LOG[i]));assert.ok(m>=0,`${at}：敘事紀錄應該有新的本文`);
  assert.ok(oS.LOG[m][1]==='lore'&&cS.LOG[m][1]==='lore',`${at}：第一個不同的敘事不是本文`);
  const cut=cS.LOG.slice(m+1),door=QU_DOOR[to];
  if(cut[0]&&cut[0][1]==='lore'){if(cut[0][0]===door){out.比較糟=1;cut.shift()}else if(cut[0][0].endsWith('\n\n'+door)){out.比較糟=1;cut[0]=[cut[0][0].slice(0,-door.length-2),...cut[0].slice(1)]}}
  assert.equal(J(cut),J(oS.LOG.slice(m+1)),`${at}：本文以外的敘事紀錄不同`);
  delete oS.LOG;delete cS.LOG;
  // 選項：Q1 只多一個（聽過第七街的廣播才看得到，看不看得到要和旗標一致）；U1 的站務亭從「先快速翻、再仔細翻」改成搜一次就搜完，照 QU_U1 兩邊逐字比對
  if(to==='Q1'&&Array.isArray(cS.ch)){const x=cS.ch.filter(y=>y[0]===QU_Q1[0]),see=!!(cS.G.flags||{}).heardpa;assert.ok(x.length===1&&J(x[0])===J([...QU_Q1,'','',see,see,'']),`${at}：Q1 應該只多一個聽過廣播才看得到的選項`);cS.ch=cS.ch.filter(y=>y[0]!==QU_Q1[0])}
  if(to==='U1'&&Array.isArray(cS.ch)&&Array.isArray(oS.ch)){
   const i=cS.ch.findIndex(y=>y[0]==='U1.1'),j=oS.ch.findIndex(y=>y[0]==='U1.1');
   assert.ok(J(cS.ch[i])===J(QU_U1.new)&&J(oS.ch[j])===J(QU_U1.old)&&J(oS.ch.at(-1))===J(QU_U1.deep),`${at}：U1 的站務亭應該只從快速翻改成搜一次就搜完`);
   oS.ch.pop();oS.ch[j]=cS.ch[i];out.站務亭=1}
  assert.equal(J(cS.ch),J(oS.ch),`${at}：畫面選項不同`);delete oS.ch;delete cS.ch;
  assert.equal(J(cS),J(oS),`${at}：xp 以外的遊戲狀態不同`);
  out.走進去的步驟={步:k,走法:'走進去',做之前:o.node,動作:o.action,去處:to};out.放行=[...used].sort();return out}
 assert.equal(A.length,B.length,`${w}：沒有走進封鎖線或地鐵站，步數卻不同`);
 assert.deepEqual([b.record.status,b.record.result,b.record.errors],[a.record.status,a.record.result,a.record.errors],`${w}結局或錯誤改變`);
 assert.equal(first>=0,used.size>0,`${w}：雜湊有沒有不同和用到的放行對不上`);
 out.走進去的步驟=null;out.放行=[...used].sort();return out;
}
const verOf=p=>JSON.parse(fs.readFileSync(p,'utf8').match(/const ZC_VER=(\{[^\n]+?\});/)[1]).v;
function checkVersions(oldHtml,newHtml){
 const ov=verOf(oldHtml),nv=verOf(newHtml);
 assert.ok(ov===QU_OLD&&nv===QU_NEW,`street-qu 只適用 v${QU_OLD}→v${QU_NEW}：現在是 v${ov}→v${nv}`);
 const os=sha(fs.readFileSync(oldHtml));assert.equal(os,QU_OLD_SHA,`street-qu 舊的一邊必須是 v${QU_OLD} 的成品（SHA-256 ${QU_OLD_SHA.slice(0,12)}…），現在是 ${os.slice(0,12)}…`);
 const ot=fs.readFileSync(oldHtml,'utf8'),nt=fs.readFileSync(newHtml,'utf8');
 for(const m of [/\bQ:\{mark:'QXN'/,/\bU:\{mark:'UXN'/]){assert.ok(!m.test(ot),'street-qu：舊成品不該有封鎖線、地鐵站的情境探索設定');assert.ok(m.test(nt),'street-qu：新成品找不到封鎖線、地鐵站的情境探索設定')}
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
 return {evidence:{說明:`tools/street-qu-diff.cjs 產生（街區 PR 3，主人 2026-12-25 核准，只適用 v${QU_NEW}）：每一組在走進封鎖線 Q1 或地鐵站 U1 之前，把換掉的句子換回去、拿掉出口 K5、M5 多的一段線索之後，逐步相同；走進去的那一步亂數相同，遊戲狀態只差情境探索紀錄 xp，敘事只差本文，畫面只多一個聽過廣播才看得到的選項、站務亭改成搜一次就搜完；之後是新內容，不再逐步比對。沒有走進去的組一路到最後都照同樣的規則相同。`,
  種類:'street-qu',適用版本:'v'+nv,舊版本:'v'+ov,新版本:'v'+nv,舊成品SHA256:sha(fs.readFileSync(oldHtml)),新成品SHA256:sha(fs.readFileSync(newHtml)),
  不同的組:dif,相同的組:same,起點就在裡面的組:QU_START,換掉的句子:QU_TEXT,出口多的線索:QU_EXIT,門口多的線索:QU_DOOR,組:rows,沒有解釋的差異:[]},records};
}
if(require.main===module){
 const args=process.argv.slice(2),arg=k=>args[args.indexOf(k)+1];
 (async()=>{
  assert.ok(args.includes('--old')&&args.includes('--new')&&args.includes('--base'),'必須指定 --old、--new、--base');
  const {evidence,records}=await diff({oldHtml:path.resolve(arg('--old')),newHtml:path.resolve(arg('--new')),base:path.resolve(arg('--base')),only:args.includes('--only')?arg('--only').split(',').map(Number):undefined});
  if(args.includes('--save-new')||args.includes('--out'))assert.equal(records.length,30,'只有完整 30 組證明通過才能寫差異檔或新版基準');
  if(args.includes('--save-new'))fs.writeFileSync(arg('--save-new'),JSON.stringify({說明:evidence.新版本+'：主人 2026-12-25 核准逐步對照（街區 PR 3：封鎖線、地鐵站改成情境探索，走進去之後不同；另外換掉幾句文字、出口多一段線索），由 tools/street-qu-diff.cjs 建立。',組數:30,紀錄:records},null,1)+'\n');
  if(args.includes('--out'))fs.writeFileSync(arg('--out'),JSON.stringify(evidence,null,1)+'\n');
  console.log(JSON.stringify({組數:records.length,不同的組:evidence.不同的組,相同的組:evidence.相同的組,各組:Object.fromEntries(evidence.組.filter(r=>'第一個差異步驟' in r).map(r=>[r.id,[r.第一個差異步驟,r.走進去的步驟?[r.走進去的步驟.步,r.走進去的步驟.走法,r.走進去的步驟.去處||r.走進去的步驟.做之前]:'沒有走進去',r.放行.length]]))}));
 })().catch(e=>{console.error(e.stack.slice(0,3000));process.exitCode=1});
}
module.exports={compareCase,diff,checkVersions,QU_OLD,QU_NEW,QU_OLD_SHA,QU_LV,QU_IN,QU_START,QU_TEXT,QU_EXIT,QU_DOOR,QU_Q1,QU_U1,QU_CHANGED,QU_ADDED};
