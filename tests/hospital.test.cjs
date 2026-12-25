// v0.56.0 聖瑪莉醫院三層（Claude 2026-11-23，PROPOSAL_HOSPITAL 主人定案）：急診「聲音」、四樓「伸手可及」、地下室「空氣」
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');
function setup(){const g=game();g.run("newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');G.node='Z0';G.lv='Z';G.ev=null;LOG=[];globalThis.FT_LOG=[];startFight=async s=>{FT_LOG.push(s);G.fight={foes:[]};G.phase='fight'};card=async()=>{};chapterCard=async()=>{};hazard=async()=>false;startCd=()=>{};reportEffects=()=>{};reportGround=()=>{};deathCheck=async()=>false;tickAll=async()=>true;qte=async()=>true;check=async()=>({ok:true});FAST=1");return g}/* v0.66.0：OE10 接點滴架從 QTE 改成敏捷檢定；照原本 QTE 一律成功的寫法，檢定也一律成功 */
const labels=g=>JSON.parse(g.run('JSON.stringify(choices().filter(visible).map(c=>c.l))'));
const log=g=>g.run("LOG.map(x=>x[0]).join('\\n')");
// 照劇情結果直接套用（不擲骰）；每一步先把警戒歸零，免得測路線時被警戒打斷
async function pick(g,l,ok=true){g.run('G.alarm=0;G.ground=[]');const i=g.run(`choices().findIndex(c=>c.l===${JSON.stringify(l)}&&visible(c))`);assert.ok(i>=0,`${g.run('G.node')} 找不到選項：${l}（${labels(g).join('、')}）`);
 // 移動、繼續仔細翻、「不再找了」不算；搜索點挑房間算一次
 const mv=g.run(`(()=>{const c=choices()[${i}];const room=c.go&&N[c.go]&&N[c.go].next===G.node;return (c.t==='mv'&&!room)||c._searchMode==='careful'||!!c.srOut})()`);
 await g.run(`(async()=>{const c=choices()[${i}];await applyRes(c,c.tb?(c.tb.find(r=>r.g!=='bad'&&!r.need)||c.tb[0]):${ok}?c.ok:c.ng,G.players[0],${!ok})})()`);/* 醫院 PR 1：結果表（tb）照沒有壞結果的那一列 */if(g.run("G.phase==='gw'&&G.ground.length===0"))await g.run("groundGo(P('p1'))");return mv?0:1}
async function walk(g,steps){let n=0;for(const s of steps){if(Array.isArray(s)){assert.equal(g.run('G.node'),s[0],'應該在 '+s[0]);continue}n+=await pick(g,s)}return n}
/* 醫院 PR 1（2026-12-15，主人 2026-12-12 定案）：急診改成情境探索，一張卡只做一件事，走到哪幾張隨機卡照種子。
   固定的劇情卡照下面的表挑，牌庫抽到的卡挑第一個選項（都不是移動）；一路走到樓梯間 OE13。 */
const ER_NURSE={O0:'踩著碎玻璃走進去',O1:'看病床配置白板',OE1b:'翻椅子上的包包',OE2:'貼著牆，從推床旁邊擠過去',OE3:'從簾子的縫看進去',OE4:'翻交班本',OE5:'接起來',
 OE6:'翻急救推車的抽屜',OE7:'小聲回應',OE8:'用鑰匙開，慢慢推上去',OE9:'帶她一起走一段',OE10:'撲過去接住',OEi:'拖一張推床來，把門頂牢',OE12:'把紙箱搬下來，慢慢拆開',OE12n:'讓瑞秋處理傷口'};
async function walkER(g,want){let n=0;const seen=[];for(let k=0;k<60&&g.run('G.node')!=='OE13';k++){const id=g.run('G.node');seen.push(id);g.run('G.players[0].items={}');/* 只量路線：背包滿了東西會留在地上卡住，每一步先清空 */n+=await pick(g,want[id]||labels(g)[0])}
 assert.equal(g.run('G.node'),'OE13','走得到樓梯間：'+seen.join('→'));return {n,seen}}
/* 醫院 PR 2（2026-12-15，主人 2026-12-12 定案五個樓層）：急診的樓梯往上先到二樓 OS（情境探索），走法同急診：固定卡照下面的表挑（不挑移動），牌庫抽到的挑第一個 */
const OS_PICK={OS0:'看電梯旁的樓層指引',OS1:'翻沙發上的外套和包包',OS2:'翻空床旁邊的術前推車',OS3:'從水槽裡撈能用的器械',OSi:'推一張推床過來，把門頂牢',OS8:'翻控制台的抽屜',
 OS4:'翻恢復室的藥櫃',OS5:'把自動門扳開',OS6:'翻交班本',OSw:'躲進最近的玻璃隔間，拉上簾子',OS7:'看看椅子上的護理師'};
/* 醫院 PR 3（2026-12-17）：二樓往上改到三樓 OT（情境探索），走法同二樓 */
const OT_PICK={OT0:'看鐵柵門上的牌子',OT1:'翻門口的隔離衣推車',OT2:'翻櫃台的抽屜',OT3:'看螢幕旁邊的便條',OT4:'從送餐車裡拿還能吃的東西',OTi:'再拿一條約束帶把病床綁緊',
 OT5:'翻沙發和圓桌底下',OTw:'躲進最近的病房，關上門',OT7:'從消防栓箱裡拿東西',OT6:'翻登記簿'};
async function walkOT(g){let n=0;const seen=[];for(let k=0;k<60&&g.run('G.node')!=='OTS';k++){const id=g.run('G.node');seen.push(id);g.run('G.players[0].items={}');n+=await pick(g,OT_PICK[id]||labels(g)[0])}
 assert.equal(g.run('G.node'),'OTS','走得到三樓的西側樓梯間：'+seen.join('→'));return {n,seen}}
async function walkOS(g){let n=0;const seen=[];for(let k=0;k<60&&g.run('G.node')!=='OSS';k++){const id=g.run('G.node');seen.push(id);g.run('G.players[0].items={}');n+=await pick(g,OS_PICK[id]||labels(g)[0])}
 assert.equal(g.run('G.node'),'OSS','走得到二樓的主樓梯間：'+seen.join('→'));return {n,seen}}
/* 醫院 PR 4（2026-12-25）：四樓改成情境探索，走法同三樓；搬空的四樓（第 8 天起）用同一張表 */
const OF_PICK={O2:'先從門上的玻璃看一陣子',OF1:'翻椅子底下的背包',OF2:'401：白板寫著「觀察第 9 日」',OF2a:'拿床頭櫃上的藥袋',OF3:'問他這裡發生了什麼事',OF3b:'解開他的約束帶',OF4:'翻病歷',OFk:'輸入管制藥品櫃的密碼',OF4b:'回護理站把呼叫系統關掉',
 OF5:'翻架子最上層',OFw:'躲進最近的病房，關上門',OF6:'從旁邊的病房繞過去',OF7:'按那顆沒有數字的按鈕',OF8:'躲進旁邊的病房，等她走開',
 OFD13:'退到牆邊，等它爬過去'/* 第一個選項是開打（測試裡的戰鬥是假的，不會結束），改挑不開打的 */};
const OF_GONE={...OF_PICK,OFs:'翻床墊底下',OFt:'看床欄上刻的字',OF4:'翻那些被拉開的抽屜',OFm:'問她這裡發生了什麼事',OFv:'躲進病床底下，不出聲',OFc:'看箱蓋上的標籤'};
async function walkOF(g,want=OF_PICK){let n=0;const seen=[];for(let k=0;k<60&&g.run('G.node')!=='OF9';k++){const id=g.run('G.node');seen.push(id);g.run('G.players[0].items={}');n+=await pick(g,want[id]||labels(g)[0])}
 assert.equal(g.run('G.node'),'OF9','走得到四樓的樓梯間：'+seen.join('→'));return {n,seen}}
/* 醫院 PR 5（2026-12-25）：地下室改成情境探索，走法同四樓（原本照固定順序走的 BASE 拿掉） */
const OB_PICK={O3:'聽走廊深處的聲音',OB1:'看牆上的消防平面圖',OBk:'貼著另一邊的牆走過去',OB2:'找備用發電機的備品',OB2g:'先修排風機，再把發電機開起來',OBw:'關掉發電機，讓走廊暗下來',OB3:'從管線架旁邊的窄道擠過去',OB4:'翻架子上的器械包',
 OB4b:'繞路經過洗衣房',OB5:'摸赫克特的外套口袋',OBn:'躲進旁邊的門後，等它走過去',OB6:'翻遺物袋',OB6b:'用指節敲兩下',OBD5:'拿桌上的便當袋',OBD11:'把水管多繞兩圈在閥門上'/* 不挑開打的，理由同 OFD13 */};
const OB_ACRU={...OB_PICK,OBa:'先趴下來，看裡面的動靜',OBe:'看桌上的平面圖',OBl:'側著身子擠過去',OBc:'打開蓮蓬頭沖一沖',OBp:'鑽進推床底下，不出聲',OB6:'看架子上那張清單',OBD21:'等他們吃完走開'};
async function walkOB(g,want=OB_PICK){let n=0;const seen=[];for(let k=0;k<60&&!['OB7','OBz'].includes(g.run('G.node'));k++){const id=g.run('G.node');seen.push(id);g.run('G.players[0].items={}');n+=await pick(g,want[id]||labels(g)[0])}
 assert.ok(['OB7','OBz'].includes(g.run('G.node')),'走得到地下室的盡頭：'+seen.join('→'));return {n,seen}}

test('醫院是三層單向路線，共用一個警戒區域；急診吵的動作加倍',()=>{const g=setup();
 assert.deepEqual(JSON.parse(g.run("JSON.stringify(['O','OF','OB'].map(L=>[ROUTE[L].loc,alZ(L)]))")),[['聖瑪莉醫院','hospital'],['聖瑪莉醫院','hospital'],['聖瑪莉醫院','hospital']]);
 g.run("G.lv='O';G.zal={};G.alarm=0;addAlarm(1,null)");assert.equal(g.run('G.alarm'),2,'急診：聲音的規則');
 g.run("G.lv='OF';G.alarm=0;addAlarm(1,null)");assert.equal(g.run('G.alarm'),1,'四樓照常');
 for(const L of ['O','OF','OB'])assert.ok(g.run(`!!LV.${L}.rule`),L+' 進場有環境提示');
});
test('一般路線：每一層至少 15 次選擇（移動、繼續仔細翻不算），走得到出口',async()=>{/* 醫院 PR 3（2026-12-17）：二樓往上先到三樓，路線多了 OT */const g=setup();g.run("G.flags.blackout=1;G.clock=3*1440+600");
 g.run("G.sd=7;G.flags.hst1=1;G.flags.hsa1o=1");await g.run("enterNode('O0')");
 const er=await walkER(g,ER_NURSE),a=er.n;assert.ok(a>=15,'急診（帶護理師）只有 '+a+' 次');
 for(const id of ['O0','O1','OE3','OE7','OE8','OE9','OEi','OE12','OE12n'])assert.ok(er.seen.includes(id),'固定的卡 '+id+'：'+er.seen.join('→'));
 assert.ok(er.seen.filter(id=>/^OD/.test(id)).length>=4,'牌庫至少抽 4 張：'+er.seen.join('→'));
  await pick(g,'上二樓');g.run('G.flags.hst2=1;G.flags.hsa2o=1');const os=await walkOS(g),e=os.n;assert.ok(e>=15,'二樓只有 '+e+' 次：'+os.seen.join('→'));
 for(const id of ['OS0','OS1','OS2','OS3','OSi','OS8','OS4','OS5','OS6','OS7'])assert.ok(os.seen.includes(id),'二樓固定的卡 '+id+'：'+os.seen.join('→'));
 await pick(g,'上三樓');g.run('G.flags.hst3=1;G.flags.hsa3o=1');const ot=await walkOT(g),t3=ot.n;assert.ok(t3>=15,'三樓只有 '+t3+' 次：'+ot.seen.join('→'));
 for(const id of ['OT0','OT1','OT2','OT3','OT4','OTi','OT5','OT7','OT6'])assert.ok(ot.seen.includes(id),'三樓固定的卡 '+id+'：'+ot.seen.join('→'));
 await pick(g,'上四樓');const of=await walkOF(g),b=of.n;assert.ok(b>=15,'四樓只有 '+b+' 次：'+of.seen.join('→'));
 for(const id of ['O2','OF1','OF2','OF2a','OF3','OF3b','OF4','OFk','OF4b','OF5','OF6','OF7','OF8'])assert.ok(of.seen.includes(id),'四樓固定的卡 '+id+'：'+of.seen.join('→'));
 await pick(g,'下地下室');const ob=await walkOB(g),c=ob.n;assert.equal(g.run('G.node'),'OB7','從樓梯下來的走到救護車後門');assert.ok(c>=15,'地下室只有 '+c+' 次：'+ob.seen.join('→'));
 for(const id of ['O3','OB1','OBk','OB2','OB2g','OB3','OB4','OB4b','OB5','OB6','OB6b'])assert.ok(ob.seen.includes(id),'地下室固定的卡 '+id+'：'+ob.seen.join('→'));
 assert.equal(g.run('G.flags.gotfuse'),1);assert.equal(g.run('G.flags.arcfile'),1);assert.equal(g.run('G.flags.erlog'),1);
 await pick(g,'用赫克特的鑰匙開邊門');assert.equal(g.run('G.node'),'Z0');assert.equal(g.run('G.flags.hspout'),1);
 assert.deepEqual(JSON.parse(g.run('JSON.stringify(G.route)')),['O','OS','OT','OF','OB']);
 const g2=setup();g2.run("G.clock=600;G.sd=11");await g2.run("enterNode('O0')");
 const q=await walkER(g2,{...ER_NURSE,OE7:'不出聲，繼續走'}),d=q.n;assert.ok(!q.seen.some(id=>['OE8','OE9','OE12n'].includes(id)),'不理護理師就不會遇到她');assert.ok(d>=15,'急診（不理護理師）只有 '+d+' 次');
 console.log('一般路線的選擇次數',JSON.stringify({急診帶護理師:a,急診不理護理師:d,二樓:e,三樓:t3,四樓:b,地下室:c}));
});
test('回不了頭：進了地下室，防火門從這一側打不開；四樓下得了地下室，地下室上不了四樓',async()=>{const g=setup();g.run("G.route=['O','OF'];G.flags.hfront=1");
 await g.run("enterNode('O3')");assert.equal(g.run("N.O3.L"),'OB');
 const exits=JSON.parse(g.run("JSON.stringify(N.OB7.c.map(c=>[c.l,c.go||(c.ok&&c.ok.go),c.need||'']))"));
 for(const [l,go,need] of exits)if(l==='折回樓梯間，上四樓'){assert.equal(go,'O2');assert.equal(need,'obacru')}else assert.equal(go,'Z0',l);assert.ok(exits.length>=8);
 /* 醫院 PR 5（2026-12-25）：上四樓的路在走完整層的兩頭（OB7.10、OBz.0），只有 A.C.R.U. 期防火門被門擋卡住才有 */
 for(const [id,l] of [['OB7','折回樓梯間，上四樓'],['OBz','從樓梯上四樓']]){g.run(`G.node='${id}';G.lv='OB';G.route=['O','OB'];G.flags.obpre=1;G.flags.obacru=0`);assert.ok(!labels(g).includes(l),id+' 平常沒有上樓的路');
  g.run('G.flags.obpre=0;G.flags.obacru=1');assert.ok(labels(g).includes(l),id+' A.C.R.U. 期上得去')}
 g.run("G.node='OF9';G.lv='OF';G.route=['O','OF','OB']");assert.deepEqual(labels(g),['撤出醫院'],'去過地下室就不再出現（醫院 PR 4：四樓的樓梯間改成撤出點 OFx）');
 g.run("G.node='OE13';G.lv='O';G.route=['O'];G.flags.hpw=0;G.flags.hst1=1;G.flags.hsa1o=1");assert.deepEqual(labels(g),['上二樓','下地下室','撤出醫院'],'沒電：沒有電梯（醫院 PR 1：撤出改成撤出點 OEx，主人 Q2 選 A；PR 2：往上先到二樓）');
});
test('第一層的選擇留到後面：急診吵了兩次以上，被吵醒的病人起來；地下室一開發電機，它們往有光的地方走',async()=>{const g=setup();
 /* 醫院 PR 1：急診改成情境探索，條件卡由 xpGen 照 N.OE11.cond 判斷（路線表上是 '?OE11'），不再走 rtSkip */
 assert.ok(g.run("XPL.O.plan(()=>.5,{}).includes('?OE11')"));
 g.run("G.flags.ernoise=1");assert.equal(g.run("flagOk(N.OE11.cond)"),false,'吵一次還不會');
 g.run("G.flags.ernoise=2");assert.equal(g.run("flagOk(N.OE11.cond)"),true);
 g.run("G.flags.blackout=1;G.flags.hfront=1;G.route=['O']");await g.run("enterNode('OB2')");await pick(g,'往前走');assert.equal(g.run('G.node'),'OB2g','醫院 PR 5：發電機換到自己的一張卡');await pick(g,'直接把發電機開起來');
 assert.equal(g.run('G.node'),'OBw');assert.equal(g.run('G.flags.hgen'),1);
 const g2=setup();g2.run("G.flags.blackout=1;G.flags.ernoise=1");await g2.run("enterNode('OB2')");await pick(g2,'往前走');await pick(g2,'直接把發電機開起來');assert.equal(g2.run('G.node'),'OB3','沒吵醒就沒有');
});
test('地下室的空氣（主人選 B）：整層是污染區，每 30 分鐘感染 +3，面具加濾罐擋得住',async()=>{
 const run=async(pre)=>{const g=setup();g.run(`G.lv='OB';G.node='OB1';G.zal={};globalThis.pl=G.players[0];pl.inf=0;${pre||''}`);await g.run('passTime(60)');return g};
 let g=await run();assert.ok(g.run('pl.inf')>0);assert.equal(g.run('pl.inf'),g.run('2*Math.round(3*DF().inf)'),'沒戴面具：兩次 +3（照難度的感染倍率）');
 g=await run("pl.items.filter=1;pl.eq.face={k:'gasmask'}");assert.equal(g.run('pl.inf'),0,'面具加濾罐');
 g=await run("G.lv='OF'");assert.equal(g.run('pl.inf'),0,'四樓不是污染區');
});
test('地下室的廢氣：發電機開著、排風機沒修，每 30 分鐘抵抗、生命最低留 1；防毒面具擋不住；修好排風機就沒事；發電機每小時警戒 +1',async()=>{
 const run=async(pre)=>{const g=setup();g.run(`G.lv='OB';G.node='OB2';G.zal={};G.alarm=0;G.flags.blackout=1;G.flags.hgen=1;globalThis.pl=G.players[0];pl.hp=pl.max=20;check=async()=>({ok:false});${pre||''}`);await g.run('passTime(60)');return g};
 let g=await run();assert.ok(g.run('pl.hp')<20,'吸到廢氣');assert.match(log(g),/頭開始痛了/);assert.equal(g.run('G.alarm'),2,'響了一小時（地下室是深處，再多 1）');
 g=await run("pl.hp=2;G.hgS=5");assert.equal(g.run('pl.hp'),1,'最低留 1');
 g=await run("pl.items.filter=1;pl.eq.face={k:'gasmask'}");assert.ok(g.run('pl.hp')<20,'一氧化碳：面具擋不住');assert.match(log(g),/擋不住發電機的廢氣/);
 g=await run("G.flags.hvent=1");assert.equal(g.run('pl.hp'),20,'排風機修好了');assert.equal(g.run('G.alarm'),2,'發電機還是會吵');
 g=await run("G.flags.hgenoff=1");assert.equal(g.run('pl.hp'),20,'關掉了');
 g=await run("G.lv='OF'");assert.equal(g.run('pl.hp'),20,'不在地下室');
});
/* v0.65.0（主人 2026-11-24 改了決定：被抓住改用力量掙脫，不再是 QTE） */
test('伸手可及：床尾的東西安全，床頭櫃要檢定，失敗被抓住（力量掙脫）',()=>{const g=setup();
 const c=JSON.parse(g.run("JSON.stringify(N.OF2a.c.map(c=>({l:c.l,k:c.k||'',q:!!(c.ng&&c.ng.hz&&c.ng.hz.st==='STR'&&!c.ng.qte)})))"));
 assert.deepEqual(c[0],{l:'拿床尾的病歷夾',k:'',q:false});assert.ok(c.slice(1).every(x=>x.k==='AGI'&&x.q),'床頭櫃：敏捷檢定、失敗被抓住要用力量掙脫');
 /* 醫院 PR 4（2026-12-25）：病房走廊改成抉擇卡，三間挑一間（或一間都不進去） */
 assert.deepEqual(JSON.parse(g.run("JSON.stringify(N.OF2.c.map(c=>c.go||null))")),['OF2a','OF2b','OF2c',null]);assert.equal(g.run('N.OF2.sr'),undefined);
});
test('B-124：解開他，之後在地下室遇到他；不解開不扣善惡值，但他大喊；問話之後還能決定要不要解開他',async()=>{const g=setup();
 g.run("G.flags.ofpre=1");await g.run("enterNode('OF3')");await pick(g,'問他這裡發生了什麼事');assert.equal(g.run('G.node'),'OF3b','醫院 PR 4：問完換到床邊那張卡，三個決定都還在');
 assert.deepEqual(JSON.parse(g.run("JSON.stringify([1,2,3].map(i=>JSON.stringify(N.OF3.c[i].ok)===JSON.stringify(N.OF3b.c[i-1].ok)&&N.OF3.c[i].l===N.OF3b.c[i-1].l))")),[true,true,true],'先問和直接做，結果一樣');
 await pick(g,'解開他的約束帶');assert.equal(g.run('G.flags.b124free'),1);assert.equal(g.run('G.flags.ofkey'),1);assert.equal(g.run('flagOk(N.OBk.cond)'),true);/* 醫院 PR 5：條件卡由 xpGen 照 N.OBk.cond 判斷 */
 const g2=setup();g2.run("G.flags.ofpre=1;G.lv='OF';G.zal={}");await g2.run("enterNode('OF3')");const k0=g2.run('G.players[0].karma||0');
 g2.run("globalThis.A0=0;const a=addAlarm;addAlarm=(n,p)=>{A0+=n;a(n,p)}");
 await g2.run("(async()=>{const c=choices().find(c=>c.l==='不解開他，繼續走');await applyRes(c,c.ok,G.players[0])})()");
 assert.equal(g2.run('G.players[0].karma||0'),k0,'主人 2026-11-23：不扣');assert.equal(g2.run('A0'),3);assert.equal(g2.run('flagOk(N.OBk.cond)'),false);
 assert.match(g2.run('N.OF3.t'),/B-124/,'主人 2026-11-23：研究所的 B-118 是另一個人，醫院這位是 B-124');
});
test('護理師瑞秋：只有敲門有回應才會遇到；沒救她時才有「引到藥局」，扣 2（主人 2026-11-23）',async()=>{const g=setup();
 assert.ok(g.run("XPL.O.plan(()=>.5,{}).includes('?OE8')"));/* 醫院 PR 1：條件卡由 xpGen 照 N.OE8.cond 判斷 */
 assert.equal(g.run("flagOk(N.OE8.cond)"),false);g.run("G.flags.ernurse=1");assert.equal(g.run("flagOk(N.OE8.cond)"),true);
 g.run("G.flags.ernoise=2;G.node='OE11';G.lv='O'");assert.ok(!labels(g).includes('敲藥局的鐵捲門，把它們引過去'));
 g.run("G.flags.nursestay=1");assert.ok(labels(g).includes('敲藥局的鐵捲門，把它們引過去'));const k0=g.run('G.players[0].karma||0');
 await pick(g,'敲藥局的鐵捲門，把它們引過去');assert.equal(g.run('G.players[0].karma'),k0-2);assert.equal(g.run('G.flags.nurselured'),1);
 assert.ok(g.run("N.OE9.c.find(c=>c.l==='帶她一起走一段').ok.r.karma")===1);
});
test('離開醫院之後：街區和警察局改去救護車道，只剩救護車後門；地下室去過就進不去',async()=>{const g=setup();
 assert.ok(labels(g).includes('去醫院'));assert.ok(!labels(g).includes('回聖瑪莉醫院'));
 g.run("G.flags.hspout=1");assert.ok(!labels(g).includes('去醫院'));assert.ok(labels(g).includes('回聖瑪莉醫院'));
 g.run("G.node='L0';G.lv='L'");assert.ok(!labels(g).includes('走到醫院'));
 g.run("G.route=['O','OF']");await g.run("enterNode('Orv')");assert.ok(labels(g).includes('繞到後面，從救護車後門進地下室'));
 await pick(g,'繞到後面，從救護車後門進地下室');assert.equal(g.run('G.node'),'OBy','醫院 PR 5：先穿過後面的停車場');
 await pick(g,'退回去，回街區');assert.deepEqual(JSON.parse(g.run('JSON.stringify(G.route)')),['O','OF'],'退回去不算進過地下室');await g.run("enterNode('Orv')");
 await pick(g,'繞到後面，從救護車後門進地下室');await pick(g,'一台車一台車慢慢摸過去');assert.equal(g.run('G.node'),'OBa');
 const g2=setup();g2.run("G.flags.hspout=1;G.route=['O','OB']");await g2.run("enterNode('Orv')");assert.ok(!labels(g2).includes('繞到後面，從救護車後門進地下室'));
});
test('A.C.R.U. 期：急診正門進不去，從救護車後門進地下室，可以反過來上四樓；四樓被搬空',async()=>{const g=setup();g.run("G.flags.acru=1;G.flags.shadow=1");
 await g.run("enterNode('O0')");assert.deepEqual(labels(g),['繞到後面，從救護車後門進地下室','走到隔壁的警察局','回街區']);
 await pick(g,'繞到後面，從救護車後門進地下室');await pick(g,'一台車一台車慢慢摸過去');assert.equal(g.run('G.node'),'OBa');
 /* 醫院 PR 5（2026-12-25）：A.C.R.U. 期的地下室也是完整一層；從後門進來的走到樓梯間那一頭 */
 g.run('G.sd=7');const ob=await walkOB(g,OB_ACRU);assert.equal(g.run('G.node'),'OBz');assert.ok(ob.n>=15,'A.C.R.U. 期的地下室只有 '+ob.n+' 次：'+ob.seen.join('→'));
 for(const id of ['OBa','OBc','OB6','OB5','OBl','OB4','OBe','OB1'])assert.ok(ob.seen.includes(id),'固定的卡 '+id+'：'+ob.seen.join('→'));
 await pick(g,'從樓梯上四樓');assert.equal(g.run('G.node'),'O2');assert.equal(g.run('G.flags.ofempty'),1);
 g.run('G.sd=7');const of=await walkOF(g,OF_GONE);assert.ok(of.n>=15,'搬空的四樓只有 '+of.n+' 次：'+of.seen.join('→'));/* 醫院 PR 4（2026-12-25）：搬空的四樓也是完整一層 */
 for(const id of ['O2','OF1','OFs','OFt','OF4','OF5','OFm','OF7','OFc'])assert.ok(of.seen.includes(id),'搬空的四樓固定的卡 '+id+'：'+of.seen.join('→'));
 for(const id of ['OF2','OF3','OFk','OF4b','OF6','OF8'])assert.ok(!of.seen.includes(id),'搬空後不該出現 '+id);
 assert.deepEqual(labels(g),['撤出醫院'],'從地下室上來的，不能再下地下室');
});
test('舊存檔停在四樓或地下室：換成新的那一層',()=>{const g=setup();
 g.run("globalThis.o={node:'O3',lv:'O',flags:{},players:G.players,clock:300};o=migrateG(o)");assert.equal(g.run('o.lv'),'OB');
 g.run("globalThis.o2={node:'O2',lv:'O',flags:{},players:G.players,clock:300};o2=migrateG(o2)");assert.equal(g.run('o2.lv'),'OF');
});
test('v0.56.1 停電前後的文字一致：停電前機房沒有「不要開」的膠帶、沒有運轉紀錄，太平間的冷藏櫃還是冷的；有電時不寫排風機在轉',()=>{const g=setup();
 g.run("G.flags={};G.lv='OB';G.node='OB2'");assert.match(g.run('N.OB2.t'),/自動待機/);assert.doesNotMatch(g.run('N.OB2.t'),/不要開|靜止/);
 assert.ok(!labels(g).includes('看發電機的運轉紀錄'));assert.match(g.run('N.OB6.t'),/壓縮機在嗡嗡地響/);assert.doesNotMatch(g.run('LV.OB.rule'),/通風扇沒有在轉/);
 g.run("G.node='OB5'");assert.ok(!labels(g).includes('看軟木板上的紙條'));
 assert.doesNotMatch(g.run("N.OE12n.c.find(c=>c.l==='問她地下室的事').ok.t"),/停電那天晚上/);
 g.run("G.flags.blackout=1;G.node='OB2'");assert.match(g.run('N.OB2.t'),/不要開/);assert.ok(labels(g).includes('看發電機的運轉紀錄'));
 assert.match(g.run("N.OE12n.c.find(c=>c.l==='問她地下室的事').ok.t"),/停電那天晚上/);
 g.run("G.flags.streetpower=1");assert.doesNotMatch(g.run('N.OB2.tx()'),/排風機在轉/);
});
