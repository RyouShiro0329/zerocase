// 主人定案：場景標題、移動停頓、沿用地上物品的前進確認。保留既有基準與測試。
const test=require('node:test'),assert=require('node:assert/strict');
const {load}=require('./helpers/game-vm.cjs');
// 2026-12-07（HANDOFF T-013）：封存成品改從 git 紀錄取出（tests/helpers/archive-git.cjs 先驗 chain.json 記的 SHA-256）；本機缺 commit 寫未測試，CI 直接失敗
const AG=require('./helpers/archive-git.cjs'),ARC=AG.load(['v0.76.1/index.html','v0.76.2/index.html']);
if(!ARC.ok){require('node:test')('探索閱讀節奏（和 v0.76.1／v0.76.2 對照）',{skip:ARC.reason},()=>{});return}
function setup(html){const g=load(html);g.run(`newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');G.node='J2';G.lv='J';G.ev=null;LOG=[];FAST=1;card=async()=>{};chapterCard=async()=>{};hazard=async()=>false;startCd=()=>{};reportEffects=()=>{};reportGround=()=>{};tickAll=async()=>true;alarmCheck=async()=>false;woundDeteriorate=async()=>{}`);return g}
const logs=g=>JSON.parse(g.run('JSON.stringify(LOG)'));

test('探索結果先等閱讀：空地沿用前進確認，結果只結算一次，原地行動與立即戰鬥不另停',async()=>{
 const g=setup();
 /* 街區 PR 1（2026-12-25）：前街改成情境探索，藥局的下一張由路線表決定；這裡把路線表固定成「藥局→公車站」，要驗的閱讀停點不變 */
 g.run(`XPL.J.plan=()=>['J1','J2','J4','J5'];G.flags.v_J1=1;G.flags.v_J2=1`);
 await g.run(`doChoice(choices().findIndex(c=>c.id==='J2.2'),P('p1'))`);
 assert.equal(g.run('G.node'),'J2');assert.equal(g.run('G.phase'),'gw');
 assert.equal(g.run('G.ground.length'),0);assert.equal(g.run('G.gw.go'),'JXN','先記下要往前，下一張等按了才照路線表決定');
 assert.equal(logs(g).filter(x=>x[0].includes('藥局裡的燈閃了一下')).length,1);
 const clock=g.run('G.clock');await g.run(`groundGo(P('p1'))`);
 assert.equal(g.run('G.node'),'J4');assert.equal(g.run('G.phase'),'node');assert.equal(g.run('G.clock'),clock);
 assert.equal(logs(g).filter(x=>x[0].includes('藥局裡的燈閃了一下')).length,1);
 assert.equal(await g.run(`groundWait(G.node,true)`),false,'留在原地不新增閱讀停點');
 g.run(`startFight=async()=>{G.fight={};G.phase='fight'}`);
 await g.run(`applyRes({go:'J4'},{t:'感染者衝了過來。',fight:{n:1}},P('p1'),false)`);
 /* v0.87.5（主人 2026-12-11 改了決定）：帶戰鬥的結果也先等玩家讀完，出現「繼續」，按了才開戰；不走空地的「準備往前走」。 */
 assert.equal(g.run('G.phase'),'gw','戰鬥前先停一次');assert.ok(g.run('!!(G.gw.fight&&!G.fight)'),'還沒開戰');assert.equal(g.run('G.gw.go'),undefined);
 await g.run(`groundGo(P('p1'))`);
 assert.equal(g.run('G.phase'),'fight','按了「繼續」才開戰');assert.equal(g.run('G.after'),'J4');
 // 舊版抵達休息點會因疲勞睡著；閱讀確認不能略過這個檢查或重扣行動時間。
 const path=require('node:path'),old=setup(ARC.files['v0.76.1/index.html']),now=setup();
 for(const x of [old,now]){x.run(`G.node='Z0';G.lv='Z';P('p1').fat=8;RNG=()=>0`);await x.run(`doChoice(choices().findIndex(c=>(c.go||(c.ok&&c.ok.go))==='T0'),P('p1'))`)}
 assert.equal(now.run('G.phase'),'gw');assert.equal(now.run('G.gw.doze'),1);
 await now.run(`groundGo(P('p1'))`);
 for(const field of ['G.clock',"P('p1').fat",'G.node'])assert.equal(now.run(field),old.run(field),field+' 必須與舊版完全相同');
 assert.equal(now.run("P('p1').fat"),4,'原本的四小時小睡仍有執行');
});

test('閱讀與撿物品只用同一個等待，多人都準備好才走，撿完最後一件仍能前進',async()=>{
 const g=setup();g.run(`G.players.push({...JSON.parse(JSON.stringify(P('p1'))),pid:'p2',name:'乙'});ROLE='host';push=()=>{};G.ground.push({k:'bandage',q:1})`);
 assert.equal(await g.run(`groundWait('J2s',true)`),true);
 assert.equal(logs(g).filter(x=>x[0].includes('地上還有東西。')).length,1);
 await g.run(`pickGround(P('p1'),0)`);assert.equal(g.run('G.ground.length'),0);
 await g.run(`groundGo(P('p1'))`);assert.equal(g.run('G.node'),'J2');
 await g.run(`groundGo(P('p1'))`);assert.equal(g.run('G.node'),'J2','重複確認不算另一位玩家');
 await g.run(`groundGo(P('p2'))`);assert.equal(g.run('G.node'),'J2s');assert.equal(g.run('G.phase'),'node');
 assert.equal(logs(g).filter(x=>x[0].includes('準備好了，再按')).length,0,'不新增第二個等待');
 assert.equal(g.run(`P('p1').items.bandage`)>0,true);
 // 全員分頭做的結果也共用同一個確認；不是只涵蓋多數決選項。
 const h=setup();h.run(`G.players.push({...JSON.parse(JSON.stringify(P('p1'))),pid:'p2',name:'乙'});ROLE='host';push=()=>{};G.node='A4b';G.lv='A';G.phase='busy';RNG=()=>0;check=async()=>({ok:true});const solo=choices().map((c,i)=>({c,i})).filter(x=>x.c.solo);const first=solo[0],second=solo.find(x=>x.c.spot!==first.c.spot);G.votes={p1:first.i,p2:second.i}`);
 // v0.78.0 起 ROUTE.A.road 的 rwin 機率 0.35→1（新版開局一定是 rd_rwin=1）；舊版 v0.76.2 會用同一份 G，把旗標固定成新版的值，兩邊才是同一個起點（主人 2026-12-06 選 A）
 h.run(`G.flags.rd_rwin=1`);
 const prior=setup(ARC.files['v0.76.2/index.html']);
 prior.run('G='+h.run('JSON.stringify(G)')+`;ROLE='host';push=()=>{};RNG=()=>0;check=async()=>({ok:true});E=()=>{}`);h.run('E=()=>{}');
 for(const x of [prior,h])x.c.Date=class extends Date{static now(){return 1795737600000}};
 await prior.run('xpSplitResolve()');
 await h.run('xpSplitResolve()');assert.equal(h.run('G.node'),'A4b');assert.equal(h.run('G.phase'),'gw');assert.equal(h.run('G.gw.reading'),1);
 const clock=h.run('G.clock');await h.run(`groundGo(P('p1'))`);assert.equal(h.run('G.node'),'A4b');
 await h.run(`groundGo(P('p2'))`);assert.notEqual(h.run('G.node'),'A4b');assert.equal(h.run('G.clock'),clock);
 assert.equal(logs(h).filter(x=>x[0].startsWith('大家分頭動手：')).length,1,'分頭結果不重複結算');
 const snap=x=>{const v=JSON.parse(x.run('JSON.stringify(G)'));if(v.gw==null)delete v.gw;return v};
 // v0.84.0 旅館每個選擇都有代價（主人 2026-12-09 定案 D2 選 A）：A4b.0「掃一遍置物架」改成結果表、每個結果警戒 +1；RNG 固定 0 抽到「好」，拿到的東西和文字與舊版相同，只多警戒 +1。
 //   這一局警戒從 2 變 3，照原本的規則跳出一次警戒 3 的提示（G.zal.hotel.w3 由 0 變 1、紀錄多一行 ZWARN 的句子），其餘必須相同。
 // v0.87.2（T-024，主人 2026-12-11 定案）：圖鑑存檔格式從第 3 版變第 4 版（未探索的出口改記選項代號）。舊版 v0.76.2 跑完圖鑑還是第 3 版；
 //   這一局的圖鑑沒有任何抄進去的選項文字（下面先確認），所以只差版本號 3→4，其餘必須相同。
 const old=snap(prior);assert.equal(old.codex.v,3);assert.ok(!JSON.stringify(old.codex).includes('"label"'),'這一局的舊版圖鑑不該有抄進去的選項文字');old.codex.v=4;
 assert.equal(old.alarm,2);old.alarm=3;old.zal.hotel.w3=1;assert.deepEqual(snap(h),old,'分頭結果及全部遊戲狀態必須與前一候選相同（只多 A4b.0 的警戒 +1）');
 const ZW=JSON.parse(h.run('JSON.stringify(ZWARN)')),warn=logs(h).filter(x=>ZW.includes(x[0]));assert.equal(warn.length,1,'警戒到 3 的提示只出現一次');
 //   紀錄同理：A4b.0 結算後多一行「警戒 1／10」，最後的警戒列從「警戒 2／10」變成「警戒 3／10　有動靜」，其他逐行相同。
 const want=logs(prior),k=want.findIndex(x=>x[0].includes('▸ 仔細翻那三只行李箱'));assert.ok(k>0);want.splice(k,0,['警戒 1／10','rule']);
 const w2=want.findIndex(x=>x[0]==='警戒 2／10'&&x[1]==='rule');assert.ok(w2>k);want[w2]=['警戒 3／10　有動靜','rule'];
 // v0.85.0 旅館文字改寫三樓（主人 2026-12-10 核准，HANDOFF T-021）：這一局抽到的 A4b.0、A4b.1 兩段「好」結果文字改寫，拿到的東西、旗標、警戒都沒變：
 //   A4b.0 整段加長（補上 302 地上的女人與髮膠噴罐）：舊的那一行換成新版同一個欄位的文字（從新版讀出、不手抄），舊文字必須剛好一行。
 //   A4b.1 只改一句不通順的「三只連吊牌編號都只差一號」→「三只行李箱的吊牌編號是連號的」：新版欄位必須剛好等於舊版欄位換掉這一句，紀錄那一行也只換這一句。
 {const old='你抓了一卷布膠帶、兩包蘇打餅乾和一瓶 75% 的外用酒精，塞進口袋就往外走。';const i=want.findIndex(x=>x[0]===old);
  assert.ok(i>0&&want.filter(x=>x[0]===old).length===1,'A4b.0 舊版文字找不到或不只一行');const nu=h.run('N.A4b.c[0].tb[0].t');assert.notEqual(nu,old);want[i]=[nu,want[i][1]]}
 {const A1="N.A4b.c.find(c=>c.id==='A4b.1').tb[0].t",o1='三只連吊牌編號都只差一號',n1='三只行李箱的吊牌編號是連號的';
  assert.equal(h.run(A1),prior.run(A1).replace(o1,n1),'A4b.1 除了那一句還改了別的');
  const rows=want.filter(x=>x[0].includes(o1));assert.equal(rows.length,1,'A4b.1 舊版那一行找不到或不只一行');rows[0][0]=rows[0][0].replace(o1,n1)}
 assert.deepEqual(logs(h).filter(x=>x[0]!=='準備好了，再按「繼續往前」。'&&!ZW.includes(x[0])),want,'只多一行閱讀提示（和上面說明的警戒變化），其餘敘述相同');
});

test('一般場景、重訪與隨機事件都有既有名稱；腳步後先等移動再輸出標題',async()=>{
 const g=setup();g.run(`globalThis.TRACE=[];const oldOut=out;out=(...a)=>{TRACE.push(a[0]);oldOut(...a)};snd=k=>TRACE.push('聲音:'+k);movementBeat=async()=>{TRACE.push('移動開始');await Promise.resolve();TRACE.push('移動結束')}`);
 await g.run(`enterNode('J2s')`);
 assert.ok(logs(g).some(x=>x[0]==='【街角的報攤】'&&x[1]==='hd'));
 const trace=JSON.parse(g.run('JSON.stringify(TRACE)'));
 assert.ok(trace.indexOf('聲音:step')<trace.indexOf('移動開始'));
 assert.ok(trace.indexOf('移動結束')<trace.indexOf('【街角的報攤】'));
 await g.run(`enterNode('J2s')`);assert.equal(logs(g).filter(x=>x[0]==='【街角的報攤】').length,2);
 await g.run(`enterNode('J3')`);
 assert.ok(g.run('G.ev')!=null,'實際抽到街道事件');
 assert.ok(logs(g).some(x=>x[0]===g.run(`'【'+LV.J.n+'】'`)),'無節點名稱的事件沿用所在地點名稱');
 assert.ok(!logs(g).some(x=>/undefined|NaN/.test(x[0])));
});
