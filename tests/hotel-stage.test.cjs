const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');
// 測試環境沒有畫面，QTE 一律當作沒按到（只測流程，不測反應）
function setup(flags){const g=game();g.run("newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');G.node='Z0';G.lv='Z';G.ev=null;G.flags="+JSON.stringify(Object.assign({v_Z0:1},flags))+";deathCheck=async()=>false;qte=async()=>false");return g}
test('旅館階段依城市旗標推進',()=>{const g=setup({});assert.equal(g.run('hotelStage()'),1);g.run('G.flags.blackout=1');assert.equal(g.run('hotelStage()'),2);g.run('G.flags.raiders=1');assert.equal(g.run('hotelStage()'),3);g.run('G.flags.acru=1');assert.equal(g.run('hotelStage()'),4)});
test('停電後第一次回大廳先遇到決定牌，決定後才回大廳且不再出現',async()=>{const g=setup({blackout:1});await g.run("enterNode('Y0')");assert.equal(g.run('G.node'),'YD2');await g.run("doChoice(1,G.players[0])");assert.equal(g.run('G.phase'),'gw');assert.equal(g.run('G.node'),'YD2');await g.run("groundGo(P('p1'))");assert.equal(g.run('G.node'),'Y0');assert.ok(g.run('G.flags.yd2&&G.flags.yd2b'));await g.run("enterNode('Y0')");assert.equal(g.run('G.node'),'Y0')});
test('拖到下一階段沒決定，世界替玩家用預設結果決定',async()=>{const g=setup({blackout:1});await g.run("cityEvent('raid')");assert.ok(g.run('G.flags.yd2&&G.flags.yd2c&&!G.flags.yd2a&&!G.flags.yd2b'));await g.run("enterNode('Y0')");assert.equal(g.run('G.node'),'YD3')});
test('旅館事件牌只抽當階段的旅館牌，搜客房有次數上限',async()=>{const g=setup({blackout:1,yd2:1});for(let i=0;i<3;i++){await g.run("enterNode('Y1')");assert.match(g.run('G.ev'),/^yh2/)}
 g.run("G.flags.ys2=3");assert.equal(g.run("visible(N.Y0.c.find(c=>c.l==='摸黑上樓搜客房'))"),false);assert.match(g.run('hotelTx()'),/都翻過了/)});
test('每階段牌數大於次數上限，同一局看到的是子集',()=>{for(const s of [1,2,3,4])assert.ok(setup({}).run(`EVPOOL.filter(e=>e.z==='Y'&&e.stg.includes(${s})).length`)>=setup({}).run(`HCAP[${s}]`))});
test('舊存檔（沒有 yd 旗標）不會壞：佔領階段只被引導到仍未決定的決定牌',async()=>{const g=setup({blackout:1,raiders:1,acru:1});await g.run("enterNode('Y0')");assert.equal(g.run('G.node'),'YD2')});
// v0.39.0 單向路線（docs/HOTEL_ROUTE_SPEC.md）：各區專用隨機牌與六個抉擇的後果
const opts=g=>g.run("choices().filter(visible).map(c=>c.l)");
async function pick(g,l,ok=true){const i=g.run(`choices().findIndex(c=>c.l===${JSON.stringify(l)}&&visible(c))`);assert.ok(i>=0,'找不到選項：'+l);await g.run(`(async()=>{const c=choices()[${i}];await applyRes(c,${ok}?c.ok:c.ng,G.players[0],${!ok})})()`);if(g.run("G.phase==='gw'&&G.ground.length===0"))await g.run("groundGo(P('p1'))")}
function route(g,node){g.run(`G.node='${node}';G.lv=N['${node}'].L;G.ev=null;LOG=[];globalThis.FT_LOG=[];startFight=async s=>{FT_LOG.push(s);G.fight={foes:[]};G.phase='fight'};card=async()=>{};chapterCard=async()=>{};hazard=async()=>false;startCd=()=>{};reportEffects=()=>{};reportGround=()=>{};tickAll=async()=>true;alarmCheck=async()=>false;FAST=1`)}
/* 技術債第 4 步刪除 PR（二）（主人 2026-12-01 定案）：電梯井 C、外牆 D、廚房 F、洗衣房 H、地下 G、停車場 P 的專用事件牌和旅館走廊事件刪掉了，
   原本這裡檢查「C、D 至少 5 張自己的牌、不抽走廊事件；F、H、G、P 至少 3 張專用牌」兩行跟著拿掉；下面商人的檢查照舊 */
test('隨機事件符合所在地：商人只在有休息點的街上',async()=>{const g=setup({});
 assert.ok(!g.run("['A','B','E','H'].some(L=>evCands({L}).some(i=>evById(i).id==='trader1'))"),'旅館裡沒有商人');assert.ok(g.run("evCands({L:'K'}).some(i=>evById(i).id==='trader1')"),'有休息點的後巷抽得到');assert.ok(!g.run("evCands({L:'J'}).some(i=>evById(i).id==='trader1')"),'v0.55.0 前街沒有休息點，抽不到商人');
 /* 原本這裡走進電梯井的隨機事件格 C3 抽一張牌；C3 在技術債第 4 步刪掉了（主人 2026-12-01 定案），上面照地點篩事件的檢查照舊 */
});
test('D1 守住走廊：馬可在大廳、停車場幫忙；把聲音引走不用打但警戒 +1',async()=>{const g=setup({});route(g,'A6d');
 assert.equal(g.run("N.A6d.c.find(c=>c.l==='守住走廊口').ok.win.r.flag"),'corr_held');
 g.run('G.alarm=0');await pick(g,'把聲音引到 302');assert.equal(g.run('FT_LOG.length'),0);assert.ok(g.run('G.flags.corr_lured'));assert.equal(g.run('G.alarm'),1);
 route(g,'I1');assert.ok(!opts(g).includes('跟馬可會合'));g.run('G.flags.corr_held=1');assert.ok(opts(g).includes('跟馬可會合'));
 await pick(g,'跟馬可會合');assert.equal(g.run('FT_LOG[0].n'),1,'大廳只剩一隻');
 route(g,'P4');assert.ok(opts(g).includes('跟馬可一起拉開鐵捲門'));
});
test('D2 冷藏室：開門救出蘿莎＝大廳有人幫忙、知道地下室鐵門的事；不開就沒有',async()=>{const g=setup({});route(g,'F2x');
 await pick(g,'拆開拖把柄，把門打開');assert.equal(g.run('FT_LOG[0].n'),2);assert.equal(g.run('G.winR.r.flag.join()'),'freezer_open,fzhint');
 route(g,'I1');assert.ok(!opts(g).includes('讓蘿莎引開一隻'));g.run('G.flags.freezer_open=1;G.flags.fzhint=1');assert.ok(opts(g).includes('讓蘿莎引開一隻'));
 g.run('N.Y0.onEnter&&N.Y0.onEnter()');assert.equal(g.run('G.flags.knowlab'),1,'回訪旅館時知道地下室鐵門');
});
test('D3 凱文：幫他包紮＝拿到鑰匙和捷徑；鎖門休息＝他死在門外、停車場遇到他',async()=>{const g=setup({});route(g,'H2');
 const bc="choices().find(c=>c.l==='等凱文回來，幫他包紮')";g.run('for(const k of ["bandage","sbandage","med","alcohol"])delete G.players[0].items[k]');assert.equal(g.run(`choiceOk(${bc})`),false,'沒有繃帶不能選');g.run("G.players[0].items.bandage=1");
 await pick(g,'等凱文回來，幫他包紮');assert.ok(g.run('G.flags.kevin_alive&&G.flags.carkey&&G.flags.parknote'));assert.equal(g.run('G.players[0].items.bandage||0'),0);
 const g2=setup({});route(g2,'H2');await pick(g2,'把凱文的房門鎖上，躺一下');assert.ok(g2.run('G.flags.kevin_dead'));assert.ok(!opts(g2).some(l=>/等凱文回來/.test(l)),'錯過了');
 route(g2,'P1');await g2.run("enterNode('P1k')");assert.equal(g2.run('G.node'),'P1k');
});
test('D4 路易斯：止血＝他帶你走員工樓梯直接到停車場；三個選項互斥',async()=>{const g=setup({});route(g,'E3d');
 assert.deepEqual(JSON.parse(g.run('JSON.stringify(choices().filter(visible).map(c=>c.l))')),['幫他止血','打開寄放間裡那個在動的箱子','不碰，繼續走']);g.run("G.players[0].items.bandage=1");await pick(g,'幫他止血');
 // v0.57.0 旅館四層：一樓的出口改到廚房、洗衣房的盡頭（F4、H4）
/* v0.64.0 一樓改成情境探索：做完接下一個情境（不再固定是更衣室） */assert.notEqual(g.run('G.node'),'E3d');assert.equal(g.run('G.lv'),'E');for(const x of ['F4','H4'])assert.equal(g.run(`N.${x}.c.find(c=>c.l==='跟著路易斯走員工樓梯').ok.go`),'P4');
});
test('D5 發電機：開了燈，大廳的戰鬥多一隻被燈光引來的',async()=>{const g=setup({});route(g,'I1');await pick(g,'趁它們還沒發現，先動手');const n0=g.run('FT_LOG[0].n');
 route(g,'I1');g.run('G.flags.power=1');await pick(g,'趁它們還沒發現，先動手');assert.equal(g.run('FT_LOG[0].n'),n0+1);assert.ok(g.run("FT_LOG[0].names.includes('被燈光引來的感染者')"));
});
test('D6 入住簿：不能賣；帶去分局給羅培茲警佐看，有另外的對話',async()=>{const g=setup({});route(g,'BM0');assert.ok(!opts(g).some(l=>/入住簿/.test(l)));
 g.run("G.flags.ledger=1");await g.run("N.BM0.onEnter()");assert.ok(!opts(g).some(l=>/入住簿/.test(l)),'黑市不收');
 route(g,'L1');g.run('G.flags.ledger=0');await g.run("N.L1.onEnter()");assert.ok(!opts(g).includes('給羅培茲警佐看旅館的入住簿'));
 g.run("G.flags.ledger=1");await g.run("N.L1.onEnter()");await pick(g,'給羅培茲警佐看旅館的入住簿');assert.ok(g.run('G.flags.ledgercop&&G.flags.pdok'));
 await g.run("N.L1.onEnter()");assert.ok(!opts(g).includes('給羅培茲警佐看旅館的入住簿'));
});
test('善惡值：引到 302 −2、凱文還在時鎖門休息 −1；惡越高買東西越貴，太低商人不賣、要信任的選項變難',async()=>{const g=setup({});
 const lure=g.run("JSON.stringify(Object.values(N).flatMap(n=>n.c||[]).find(c=>c.l==='把聲音引到 302').ok.r.karma)");assert.equal(+lure,-2);
 g.run("G.players[0].karma=0");assert.equal(g.run("buyPrice(G.players[0],{p:100})"),100);
 g.run("G.players[0].karma=-2");assert.equal(g.run("buyPrice(G.players[0],{p:100})"),120);
 g.run("G.players[0].karma=-4");assert.equal(g.run("buyPrice(G.players[0],{p:100})"),150);
 g.run("G.players[0].karma=5");assert.equal(g.run("buyPrice(G.players[0],{p:100})"),100,'善不打折');
 g.run("G.players[0].karma=-6");route(g,'L1');await g.run("N.L1.onEnter()");const c=JSON.parse(g.run("JSON.stringify(choices().find(c=>c.l==='幫她把一個掙脫手銬的人押回去'))"));assert.equal(c.k,'CHA');assert.equal(c.d,14);
 await g.run("openShop('jesse')");assert.notEqual(g.run('G.phase'),'shop');
});
test('賣東西：價錢是五分之一，一般商人只收自己也賣的那類，黑市什麼都收',()=>{const g=setup({});
 const j=g.run("JSON.stringify(Object.keys(ITEMS).find(k=>!shopBuys(SHOPS.jesse,k)))");assert.ok(j);assert.ok(g.run(`shopBuys(SHOPS.black,${j})`));
 const [k,v]=JSON.parse(g.run("JSON.stringify(Object.entries(PRICE).find(([k,v])=>v>=20))"));assert.equal(g.run(`sellPrice('${k}')`),Math.floor(v/5));
});
test('麥琪的內心話只送給麥琪玩家，不進共用紀錄',()=>{const g=setup({});
 g.run("globalThis.SENT=[];E=(t,d)=>SENT.push([t,d]);G.mode='mp';G.players[0].pid='other';const mg={pid:'mg',kind:'maggie'};LOG=[];outMe([mg],'秘密','lore')");
 assert.equal(g.run("JSON.stringify(SENT)"),JSON.stringify([['pv',{to:'mg',h:'秘密',c:'lore'}]]));assert.equal(g.run('LOG.length'),0);
 assert.equal(g.run("SENT=[];outMe([],'秘密','lore');SENT.length+LOG.length"),0);
});
// v0.54.0 主人 2026-11-23：一局改成 12 天（原 30 天）
test('一局 12 天分五個世界階段，城市事件依序落在對應的天數',()=>{const g=setup({});
  assert.equal(g.run('[1,2,3,4,5,7,8,9,10,12].map(d=>wStage(d)).join()'),'1,1,2,2,3,3,4,4,5,5');
  const day=g.run('JSON.stringify(Object.fromEntries(CITY_EV.map(k=>[k,Math.floor((G.sch[k]+t0())/1440)+1])))');
  assert.deepEqual(JSON.parse(day),{blackout:2,nosignal:3,broadcast:3,nowater:4,evacgone:5,raid:6,shadow:8,sweep:10,curfew:11,warn:12,fire:12});
  assert.ok(g.run('CITY_EV.every((k,i)=>!i||G.sch[k]>=G.sch[CITY_EV[i-1]])'));
  assert.equal(g.run('G.dl'),12)});
test('夜間巡邏之後，晚上的街上隨機牌只抽 A.C.R.U.，白天照舊',()=>{const g=setup({acru:1,curfew:1});
  g.run('G.clock=atm(26,23)');assert.equal(g.run("evCands({L:'Z'}).map(i=>evById(i).id).join()"),'acru1,acru2');
  g.run('G.clock=atm(26,12)');assert.ok(g.run("evCands({L:'Z'}).some(i=>evById(i).need!=='acru')"))});
test('沒有新版天數標記的存檔不能讀，提示重開',()=>{const g=setup({});
  g.run("globalThis.__t='';toast=m=>{__t=m};showMenu=()=>{};showGame=()=>{};const sv={G:JSON.parse(JSON.stringify(G))};LS.get=k=>k==='zc7-save'?sv:null;resumeSolo()");
  assert.equal(g.run('__t'),'');
  g.run("globalThis.__t='';const sv2={G:JSON.parse(JSON.stringify(G))};delete sv2.G.dl;LS.get=k=>k==='zc7-save'?sv2:null;showGame=()=>{throw new Error('不該進遊戲')};resumeSolo()");
  assert.match(g.run('__t'),/舊版本的存檔，請重新開一局/)});
// v0.42.0 生存（OUTSIDE_MAP_SPEC 第 15 節）
const survive=()=>{const g=setup({});g.run("cityTick=async()=>false;G.node='Z2';G.ev=null;globalThis.sp=G.players[0]");return g};
test('飢渴分開後果：很渴扣感知智力，快脫水全部 −2，和餓壞了不疊加',()=>{const g=survive();
  const fx=(t,h)=>JSON.parse(g.run(`sp.thi=${t};sp.hun=${h};JSON.stringify(Object.fromEntries(Object.keys(STN).map(k=>[k,statMod(sp,k)-sp.st[k]])))`));
  assert.deepEqual(fx(3,10),{STR:0,AGI:0,CON:0,PER:-2,INT:-2,CHA:0});
  assert.deepEqual(fx(10,0),{STR:-2,AGI:0,CON:-2,PER:0,INT:0,CHA:0});
  assert.deepEqual(fx(3,0),{STR:-2,AGI:0,CON:-2,PER:-2,INT:-2,CHA:0});
  assert.deepEqual(fx(1,0),{STR:-2,AGI:-2,CON:-2,PER:-2,INT:-2,CHA:-2})});
test('脫水每小時生命 −2，餓壞了每 6 小時 −2',async()=>{const g=survive();
  await g.run("(async()=>{sp.hp=sp.max=30;sp.thi=0;sp.hun=10;sp.tT=0;await passTime(180)})()");assert.equal(g.run('sp.hp'),24);
  await g.run("(async()=>{sp.hp=30;sp.thi=10;sp.hun=0;sp.tT=0;sp.tH=0;await passTime(360)})()");assert.equal(g.run('sp.hp'),28)});
test('疲勞：醒著每 3 小時 +1，很渴時每 2 小時；4 格起檢定 −1、6 格起 −2',async()=>{const g=survive();
  await g.run("(async()=>{sp.fat=0;sp.tF=0;await passTime(360)})()");assert.equal(g.run('sp.fat'),2);
  await g.run("(async()=>{sp.fat=0;sp.tF=0;sp.thi=3;sp.tT=0;await passTime(240)})()");assert.equal(g.run('sp.fat'),2);
  assert.equal(g.run("sp.thi=10;sp.fat=4;checkBonus(sp,'STR')"),-1);
  assert.equal(g.run("sp.fat=6;checkBonus(sp,'STR')"),-2);
  await g.run("(async()=>{sp.fat=3;addI(sp,'coffee');await useItem(sp,'coffee')})()");assert.equal(g.run('sp.fat'),1)});
test('睡一覺 8 小時、小睡 4 小時，白天也能睡，不睏不能睡',async()=>{const g=survive();
  g.run("sp.fat=0");assert.equal(g.run("choiceOk(choices().find(c=>c.t==='sleep'))"),false);
  assert.equal(g.run("choiceOk(choices().find(c=>c.t==='nap'))"),false);
  await g.run("(async()=>{sp.fat=6;sp.thi=10;sp.hun=10;G.clock+=((600-absMin()%1440)+1440)%1440;globalThis.c0=G.clock;await doChoice(choices().findIndex(c=>c.t==='sleep'),sp)})()");
  assert.equal(g.run('G.clock-c0'),480);assert.equal(g.run('sp.fat'),0);
  assert.doesNotMatch(g.run("LOG.slice(-6).map(x=>String(x)).join('')"),/天亮的時候/);
  await g.run("(async()=>{sp.fat=5;sp.tF=0;globalThis.c0=G.clock;await doChoice(choices().findIndex(c=>c.t==='nap'),sp)})()");
  assert.equal(g.run('G.clock-c0'),240);assert.equal(g.run('sp.fat'),1)});
test('最後的轟炸警報會把睡著的人叫醒',async()=>{const g=setup({});
  g.run("G.node='Z2';G.ev=null;globalThis.sp=G.players[0];sp.fat=8;sp.thi=10;sp.hun=10;G.fired={};for(const k of CITY_EV)if(k!=='warn')G.fired[k]=1;G.clock=G.sch.warn-120");
  await g.run("(async()=>{await doChoice(choices().findIndex(c=>c.t==='sleep'),sp)})()");
  assert.equal(g.run('G.flags.warn'),1);assert.ok(g.run('G.clock-G.sch.warn')<30);
  assert.match(g.run("LOG.slice(-6).map(x=>String(x)).join('')"),/猛然驚醒/)});
test('停水以前休息點的水龍頭有水，停水後收掉',async()=>{const g=survive();
  assert.equal(g.run("choices().filter(c=>c.l==='用水龍頭裝水'&&visible(c)).length"),1);
  await g.run("cityEvent('nowater')");
  assert.equal(g.run("choices().filter(c=>c.l==='用水龍頭裝水'&&visible(c)).length"),0)});
