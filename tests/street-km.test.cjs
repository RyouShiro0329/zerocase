// 街區 PR 2（Claude 2026-12-25，HANDOFF T-003）：後巷 K、便利商店 M 改成情境探索
// 主人定案：docs/DESIGN.md「街區情境探索」（2026-12-25）；規劃在 docs/proposals/PROPOSAL_STREET_TEXT.md。
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');
function setup(){const g=game();g.run("newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');G.node='A1';G.lv='A';G.ev=null;LOG=[];globalThis.FT_LOG=[];startFight=async s=>{FT_LOG.push(s);G.fight={foes:[]};G.phase='fight'};card=async()=>{};chapterCard=async()=>{};hazard=async()=>false;startCd=()=>{};reportEffects=()=>{};reportGround=()=>{};deathCheck=async()=>false;tickAll=async()=>true;qte=async()=>true;check=async()=>({ok:true});alarmCheck=async()=>false;FAST=1");return g}
const J=(g,s)=>JSON.parse(g.run('JSON.stringify('+s+')'));
const labels=g=>J(g,'choices().filter(visible).map(c=>c.l)');
async function pick(g,l,res){g.run('G.alarm=0;G.ground=[]');const i=g.run(`choices().findIndex(c=>c.l===${JSON.stringify(l)}&&visible(c))`);assert.ok(i>=0,`${g.run('G.node')} 找不到選項：${l}（${labels(g).join('、')}）`);
 const r=res==null?'c.tb?c.tb.find(r=>r.g!=="bad")||c.tb[0]:c.ok':typeof res==='number'?`c.tb[${res}]`:`c.${res}`;
 await g.run(`(async()=>{const c=choices()[${i}];await applyRes(c,${r},G.players[0],false)})()`);if(g.run("G.phase==='gw'&&G.ground.length===0"))await g.run("groundGo(P('p1'))")}
// 從入口走到出口，每張卡挑第一個不開打、不換地點的選項；隨機事件格記成 ~代號
async function walk(g,from,last){await g.run(`enterNode('${from}')`);const seen=[];
 for(let n=0;n<30;n++){const id=g.run('G.node'),ev=g.run('G.ev!=null?String(G.ev):""');seen.push(ev?'~'+id:id);if(id===last)return seen;
  const i=g.run(`(()=>{const cs=choices();const ok=cs.map((c,i)=>i).filter(i=>visible(cs[i])&&choiceOk(cs[i])&&!cs[i].stay);const res=c=>c.tb?c.tb.find(r=>!r.fight)||c.tb[0]:c.ok||{};const calm=ok.filter(i=>!res(cs[i]).fight&&!(cs[i].go||res(cs[i]).go)&&!res(cs[i]).ev);return calm.length?calm[0]:ok[0]??-1})()`);
  assert.ok(i>=0,id+' 沒有選得到的選項');
  await g.run(`(async()=>{G.alarm=0;G.ground=[];const c=choices()[${i}];await applyRes(c,c.tb?c.tb.find(r=>!r.fight)||c.tb[0]:c.ok,G.players[0],false)})()`);
  if(g.run("G.phase==='shop'"))await g.run("shopLeave(G.shop.go)");/* 隨機事件抽到商人：不買東西，直接離開 */
  if(g.run("G.phase==='gw'"))await g.run("G.ground=[];groundGo(P('p1'))");if(g.run("G.phase==='fight'"))await g.run("(async()=>{G.fight=null;G.phase='node';await enterNode(G.after)})()")}
 assert.fail(from+' 走了 30 張還沒到 '+last+'：'+seen.join('→'))}
const FIX={K:['K1','?KB','K2','?K3','KG','K4','K5'],M:['M1','?MB','M2','?M3','M3s','M4','M5']},DECK={K:['K1s','KD1','KD2','KD3','KD4','KD5'],M:['MD1','MD2','MD3','MD4','MD5']};
const ALL="Object.keys(N).filter(k=>'KM'.includes(N[k].L)&&!N[k].xpm&&!N[k].ev)";
const WALK=[['K','K1','K5'],['M','M1','M5']];
const han=s=>(s.match(/[\u4e00-\u9fff]/g)||[]).length;
const seedOf=(g,k)=>{for(let s=1;;s++){g.run('G.sd='+s);if(g.run("stWorse('KM')")===k)return s}};

test('後巷、便利商店的路線表：固定卡一定在、照地理的順序；比較糟的那一條多抽一張；牌庫比會抽的張數多',()=>{const g=setup();
 for(const L of ['K','M']){assert.equal(g.run(`isV2('${L}')`),true);assert.deepEqual(J(g,`ROUTE.${L}.seq`),[L+'1',L+'XN',L+'5']);assert.equal(g.run(`ROUTE.${L}.az`),'street','整條街共用一個警戒區域');assert.deepEqual(J(g,`dkList('${L}')`),DECK[L]);
  const n={K:new Set(),M:new Set()};
  for(let s=0;s<80;s++){g.run('G.sd='+s);const q=J(g,`XPL.${L}.plan(subRng(seedKey(${s},'xplan','${L}')),{})`);assert.deepEqual(q.filter(t=>t!=='R'&&t[0]!=='@'),FIX[L],q.join(','));n[g.run("stWorse('KM')")].add(q.filter(t=>t==='R').length)}
  assert.deepEqual([...n.K].sort(),L==='K'?[4]:[2,3]);assert.deepEqual([...n.M].sort(),[3]);assert.ok(DECK[L].length>Math.max(...n.K,...n.M))}
});

test('實際走 40 個種子：每一局都走得到出口、固定卡都經過、同一張不重複；牌庫每一張都有機會出現；店裡的牌在倉庫之前、店外的牌在倉庫之後',async()=>{
 for(const [L,from,last] of WALK){const got=new Set();let ev=0;
  for(let s=1;s<=40;s++){const g=setup();g.run(`G.sd=${s*7919}`);const w=await walk(g,from,last);
   for(const id of FIX[L].filter(x=>x[0]!=='?'))assert.ok(w.includes(id),`${id} 一定經過：`+w.join('→'));assert.equal(new Set(w).size,w.length,'重複：'+w.join('→'));
   assert.equal(w.includes(L+'B'),g.run("stWorse('KM')")===L,'只有比較糟的那一條才走到 '+L+'B：'+w.join('→'));
   for(const id of w){if(DECK[L].includes(id))got.add(id);if(/^MD/.test(id))assert.equal(w.indexOf(id)<w.indexOf('M2'),['MD1','MD2'].includes(id),id+' 放錯段：'+w.join('→'))}
   if(w.some(x=>x[0]==='~'))ev++;assert.ok(!w.some(x=>/XN$/.test(x)),'不會停在記號節點：'+w.join('→'))}
  assert.deepEqual([...got].sort(),[...DECK[L]].sort(),L+' 牌庫有卡 40 局都沒出現');assert.ok(ev>=30,L+' 的隨機事件格只出現 '+ev+' 次')}
});

test('隨機事件格沒有合適的事件時跳過；從旅館直接進紅磚公寓：前面沒走過的跳過，照樣走到出口',async()=>{
 for(const [L,from,last] of WALK){const g=setup();g.run('evCands=()=>[]');const w=await walk(g,from,last);assert.ok(!w.some(x=>x[0]==='~'||/XN$/.test(x)),w.join('→'));assert.equal(w.at(-1),last)}
 for(let s=1;s<=20;s++){const g=setup();g.run(`G.sd=${s*7919}`);const w=await walk(g,'K2','K5');assert.equal(w[0],'K2');for(const x of ['K1','KB'])assert.ok(!w.includes(x),'不會倒回去：'+w.join('→'));assert.ok(w.includes('KG')&&w.includes('K4'),w.join('→'))}
});

test('岔路（主人 2026-12-25 Q1 選 A）：每局照種子固定一條比較糟，兩種差不多各半；岔路和兩個入口的本文都看得出來，選項與小字不寫後果',()=>{const g=setup();let k=0;
 for(let s=1;s<=400;s++){g.run('G.sd='+s*7919);const a=g.run("stWorse('KM')");assert.equal(g.run("stWorse('KM')"),a,'同一局不會變');if(a==='K')k++}assert.ok(k>=160&&k<=240,'後巷比較糟 '+k+'／400');
 seedOf(g,'K');assert.match(g.run('N.J5.tx()'),/大門都開著，行李箱散了一路/);assert.match(g.run('N.K1.tx()'),/行李箱從台階上一路散到巷子中間/);assert.equal(g.run('N.M1.tx()'),'');
 seedOf(g,'M');assert.match(g.run('N.J5.tx()'),/拎著購物籃/);assert.match(g.run('N.M1.tx()'),/拎著購物籃/);assert.equal(g.run('N.K1.tx()'),'');
 for(const c of J(g,'N.J5.c.map(c=>[c.l,c.s||""])')){assert.equal(c[1],'');assert.doesNotMatch(c[0],/危險|小心|比較/)}
});

test('兩條路都一定有機會拿到火源（腐殖核心要燒掉才過得去）：後巷的修車行、便利商店的加油站每局都會走到，翻了不管好壞都有燃料',()=>{const g=setup();
 for(const id of ['KG.0','M3s.1']){const rs=J(g,`(c=>(c.tb||[c.ok]).map(r=>(r.r&&r.r.items||{}).fuel||0))(N['${id.split('.')[0]}'].c.find(c=>c.id==='${id}'))`);assert.ok(rs.length&&rs.every(n=>n>=1),id+'：'+rs);assert.ok(!g.run(`!!N['${id.split('.')[0]}'].c.find(c=>c.id==='${id}').k`),id+' 不用檢定')}
});

test('傑西的休息室、倉庫、紅磚公寓：交易、買東西、睡覺之後留在原地，離開才往前；其他卡做完一件事就往前',async()=>{
 const g=setup();g.run("G.players[0].items={cloth:6,bar:4,cigarette:4}");await g.run("enterNode('M2t')");
 for(const l of ['拿三塊布料換消毒繃帶','拿兩根能量棒換抗生素','拿香菸換子彈','用水龍頭裝水']){await pick(g,l);assert.equal(g.run('G.node'),'M2t',l)}
 assert.ok(!labels(g).includes('拿兩根能量棒換抗生素'),'只能換一次的換過就收掉');assert.equal(g.run('G.players[0].items.sbandage'),2);assert.equal(g.run('G.players[0].items.antibiotic'),1);
 await pick(g,'告別，繼續往前');assert.notEqual(g.run('G.node'),'M2t');assert.equal(g.run('G.lv'),'M');
 const k=setup();await k.run("enterNode('K2')");await pick(k,'小睡一下');assert.equal(k.run('G.node'),'K2');await pick(k,'離開這棟樓');assert.notEqual(k.run('G.node'),'K2');
 assert.deepEqual(J(g,"Object.keys(N).filter(k=>N[k].hold).sort()"),['K2','M2','M2t','U2s','U4']);/* 街區 PR 3：多了失物招領 U2s（躲完可以再翻）、轉乘通道 U4（撿完背包還在原地） */
 // 沒標 hold 的選擇卡地點照舊：選項寫了 stay 也不會留在原地
 const h=setup();h.run("N.K4.c[1].stay=1");await h.run("enterNode('K4')");await pick(h,'拿走生活用品');assert.notEqual(h.run('G.node'),'K4');
});

test('線索接回來：撿到狗的牽繩，車庫那張卡多一個選項；在店裡看過監視器，停車場可以不用檢定走過去',async()=>{const g=setup();
 g.run('G.flags={}');await g.run("enterNode('KD4')");assert.ok(!labels(g).includes('把撿到的牽繩從門縫塞進去'));g.run('G.flags.dogtrail=1');assert.ok(labels(g).includes('把撿到的牽繩從門縫塞進去'));
 g.run('G.flags={}');await g.run("enterNode('M4')");assert.ok(labels(g).includes('躲著他們離開')&&!labels(g).includes('走監視器上看過的死角'));
 g.run('G.flags.mcctv=1');assert.ok(!labels(g).includes('躲著他們離開')&&labels(g).includes('走監視器上看過的死角'));assert.ok(!g.run("!!N.M4.c.find(c=>c.id==='M4.3').k"));
 for(const f of ['{}','{blackout:1}']){g.run(`G.flags=${f};G.node='MD2';G.lv='M'`);assert.equal(J(g,"choices().filter(c=>visible(c)&&c.ok&&c.ok.r&&c.ok.r.flag==='mcctv').length"),1,'有電沒電都看得到畫面：'+f)}
});

test('停電後自動門不響：每一步警戒 +1 停用、地點規則跟著換、叮咚的隨機事件不再出現、拔電源換成推門；有電照舊',async()=>{
 for(const bl of [0,1]){const g=setup();g.run(`G.flags=${bl?'{blackout:1}':'{}'}`);assert.equal(g.run('LV.M.fx.alarmNode'),bl?0:1);assert.match(g.run('LV.M.rule'),bl?/不會再響/:/警戒 \+1/);
  assert.equal(g.run("evCands({L:'M'}).some(i=>evById(i).id==='sm_ding')"),!bl);assert.ok(g.run("evCands({L:'M'}).some(i=>evById(i).id==='sm_van')"));
  g.run('G.alarm=0');await g.run("enterNode('M1')");assert.equal(g.run('G.alarm'),bl?0:1);const ls=labels(g);assert.equal(ls.includes('把自動門的電源拔掉'),!bl);assert.equal(ls.includes('把停在半路的自動門推回去關好'),!!bl)}
 const g=setup();g.run('G.flags={dooroff:1}');assert.equal(g.run("evCands({L:'M'}).some(i=>evById(i).id==='sm_ding')"),false,'拔掉電源也不響');
});

test('舊存檔（改版前停在後巷、便利商店任何一張）讀進來，做完手上那張照樣走得到出口，不會回到走過的卡，搜過的披薩店不會再抽到',async()=>{
 const old={K:['K1','K1s','K2','K3','K4'],M:['M1','M2','M3','M3s','M4']};
 for(const [L,,last] of WALK)for(let n=0;n<old[L].length;n++)for(let s=1;s<=6;s++){const id=old[L][n];if(N_EV.has(id))continue;const flags=old[L].slice(0,n+1);
  const g=setup();g.run(`G.sd=${s*7919};G.xp=null;G.node='${id}';G.lv='${L}';for(const k of ${JSON.stringify(flags)})G.flags['v_'+k]=1;G.srch={'${id}':{n:1,used:[]}};setG(JSON.parse(JSON.stringify(G)))`);
  const out=[];for(let i=0;i<24&&g.run('G.node')!==last;i++){out.push(g.run('G.node'));const at=g.run(`(()=>{const cs=choices();return cs.findIndex(c=>visible(c)&&choiceOk(c)&&!c.stay&&!(c.tb?c.tb.find(r=>!r.fight)||c.tb[0]:c.ok).fight&&!(c.ok&&c.ok.go==='M2t'))})()`);assert.ok(at>=0,g.run('G.node'));
   await g.run(`(async()=>{G.alarm=0;const c=choices()[${at}];await applyRes(c,c.tb?c.tb.find(r=>!r.fight)||c.tb[0]:c.ok,G.players[0],false);G.ground=[];if(G.phase==='shop')await shopLeave(G.shop.go);if(G.phase==='gw')await groundGo(P('p1'));if(G.phase==='fight'){G.fight=null;G.phase='node';await enterNode(G.after)}})()`)}
  assert.equal(g.run('G.node'),last,id+'：'+out.join('→'));for(const f of flags.filter(x=>!N_EV.has(x)))assert.ok(!out.slice(1).includes(f),id+' 不會回到走過的 '+f+'：'+out.join('→'))}
});
const N_EV=new Set(['K3','M3']);
test('舊存檔搜過的報攤、熱狗餐車也不會再抽到（#183 獨立審查找到的）',()=>{
 for(const [L,at,was] of [['J','J4','J2s'],['V','V2','V1s'],['K','K4','K1s']]){const g=setup();g.run(`G.xp=null;G.lv='${L}';G.node='${at}';G.flags.v_${was}=1;G.flags.v_${at}=1;xpSt('${L}')`);assert.ok(J(g,'G.xp.seen').includes(was),was);
  const h=setup();h.run(`G.xp=null;G.lv='${L}';G.node='${at}';delete G.flags.v_${was};xpSt('${L}')`);assert.ok(!J(h,'G.xp.seen').includes(was),'沒搜過的照樣抽得到：'+was)}
});

test('搜一次就搜完（HANDOFF T-020）：後巷、便利商店和這兩段專用的隨機事件都沒有「繼續仔細翻」',()=>{const g=setup();let sd=0;
 for(const id of J(g,ALL)){g.run(`G.ev=null;G.node='${id}';G.lv='${id[0]}'`);chk(id)}
 for(const [ev,nd] of [['sk_dumpster','K3'],['sk_ladder','K3'],['sm_van','M3'],['sm_ding','M3']]){g.run(`G.lv='${nd[0]}';G.node='${nd}';G.ev='${ev}'`);chk(ev)}
 function chk(id){const cs=J(g,'choices().map(c=>({l:c.l,t:c.t,dl:c.dl||0}))');assert.ok(cs.length>=2,id);sd+=cs.filter(c=>c.t==='sd').length;for(const c of cs){assert.ok(!/快速翻|仔細翻/.test(c.l),id+'：'+c.l);assert.ok(!c.dl,id+'：'+c.l);assert.notEqual(c.l,'不再找了，往前走',id)}}
 assert.ok(sd>=17,'有查到搜索選項：'+sd);
});

// 有電、沒電各一個版本的文字：逐一列出來。漏改一處（兩版變成一樣）或多一處都會失敗（#183 獨立審查：只靠關鍵字抓不到全部）
const PW={K:['K1s','K2','K2.2#0','KD1.2#1','KG'],M:['M1','M2t','M2t.6#0','M3s','MB','MD1','MD2','MD2.3#0'],J:['J1','J2','J2.2#0','J4','J4.2#0','J5','J5.1#0','JD1','JD3','JD3.0#0','JD4','JD4.1#0','JD4.1#1','JD4.2#0'],V:['V1','V3','VD3']};/* 「#0」「#1」＝這個選項的第幾個結果 */
test('岔路與門口的線索停電時改成聽得到、摸得到的（#184 獨立審查找到的）：店裡全黑，看不到最裡面的走道',()=>{const g=setup();seedOf(g,'M');
 for(const f of ['{}','{blackout:1}'])for(const id of ['J5','M1']){g.run('G.flags='+f);const t=g.run(`N.${id}.tx()`);assert.match(t,/購物籃/);assert.equal(/鞋在地上慢慢地磨/.test(t),f!=='{}',id+f);assert.equal(/動也不動|面向同一排貨架/.test(t),f==='{}',id+f)}
 g.run('G.flags={blackout:1}');assert.doesNotMatch(g.run('N.MB.t'),/標價牌/);
});
test('停電前後兩個版本：每一處逐一列出；停電後沒有一句還寫著市電亮著',()=>{const g=setup();
 const grab=f=>J(g,`(()=>{G.flags=${f};const o={};for(const id of Object.keys(N)){const nd=N[id];if(!'JKMV'.includes(nd.L)||nd.ev||nd.xpm)continue;o[id]=nd.t;for(const c of nd.c)(c.tb||[c.ok,c.ng].filter(Boolean)).forEach((r,i)=>{o[(c.id==='H2.5'?id+'~':'')+c.id+'#'+i]=r.t})}return o})()`);
 const a=grab('{}'),b=grab('{blackout:1}'),diff=Object.keys(a).filter(k=>a[k]!==b[k]);
 for(const L of Object.keys(PW))assert.deepEqual(diff.filter(k=>k.split('.')[0]===L||new RegExp('^'+L+'(\\d|[A-Z])').test(k)).sort(),[...PW[L]].sort(),L);
 const LIT=/日光燈白得|日光燈亮得|冷藏櫃嗡嗡|自動門在你身後關上|燈管還亮著|一閃一閃|排風扇還在|指示燈亮著|工作燈亮著|冷風從頭頂|靜音的電視|嗡嗡聲一直沒停|分成四格|四格：|冰箱自己啟動|貨架那一格剛好|「叮咚。」/;
 for(const k of Object.keys(b))if(/^[KM]/.test(k)&&!/^M1\./.test(k))assert.doesNotMatch(b[k],LIT,k);for(const k of ['K1s','K2','K2.2#0','KD1.2#1','KG','M1','M2t.6#0','M3s','MD1','MD2','MD2.3#0'])assert.match(a[k],LIT,k+' 有電的版本要抓得到');
});

const LONG=new Set(['K2.0','M2.0','M2t.5','M2t.6','M2t.8','M2t.9','M2t.10','H2.5','M4.0','M2.3','K2.2']);
test('文字長度照標準：本文 100～165 字、選項結果 40～85 字（原本就有的長對話、睡覺、裝水除外）；選項小字只寫需要什麼或哪種檢定；沒有新的善惡抉擇；揭曉後的感染者寫「它」',()=>{const g=setup();
 for(const f of ['{}','{blackout:1}']){g.run('G.flags='+f);for(const id of J(g,ALL)){const nd=J(g,`(()=>{const nd=N['${id}'];return {t:nd.t,c:nd.c.map(c=>({l:c.l,s:c.s||'',id:c.id,z:!!(c.req||c.blu),j:JSON.stringify(c),r:(c.tb||[c.ok,c.ng].filter(Boolean)).map(r=>r.t)}))}})()`);
  assert.ok(han(nd.t)>=95&&han(nd.t)<=170,`${id} 本文 ${han(nd.t)} 字`);assert.ok(nd.c.filter(c=>!c.z).length>=2,id+' 至少兩個不需要道具的選項');
  for(const c of nd.c){assert.match(c.s,/^(|需要[^，。→]*|..檢定)$/,c.id);if(!['K2.0','M2.0','M2.3','M2t.5'].includes(c.id))assert.ok(!/karma/.test(c.j),c.id+' 動到善惡值');for(const t of c.r)if(!LONG.has(c.id))assert.ok(han(t)>=38&&han(t)<=85,`${c.id} 結果 ${han(t)} 字：${t}`)}}}
 assert.doesNotMatch(J(g,"N.K1.c.map(c=>JSON.stringify(c)).join('')").replace(/牠倒在垃圾子車旁邊|蹲在牠旁邊/g,''),/牠/);
});

test('打起來的結果裡，寫「他」的句子逐一列出：只能是還沒揭曉之前，或是活人；揭曉之後一律寫「它」（#184 獨立審查：原本只查一張卡）',()=>{const g=setup();
 const o=J(g,`Object.keys(N).filter(k=>'KM'.includes(N[k].L)&&!N[k].xpm&&!N[k].ev).flatMap(k=>N[k].c.flatMap(c=>(c.tb||[c.ok,c.ng]).filter(Boolean).flatMap((r,i)=>(r.fight?[[c.id+'#'+i,r.t]]:[]).concat(r.win&&r.win.t?[[c.id+'#'+i+' 打贏',r.win.t]]:[]))))`);
 assert.ok(o.length>=15,'有查到會打起來的結果：'+o.length);assert.deepEqual(o.filter(([,t])=>/[他她]/.test(t.replace(/其他/g,''))).map(([id])=>id).sort(),['K2.1#1','M4.1#1','M4.2#1','MD1.1#1']/* M4 是三個活人 */);
});
test('從旅館停車場車道出去的那段話跟著電走：停電時不再寫紅綠燈在換顏色，有電照舊（#183 獨立審查找到的，主人 2026-12-25 核准）',()=>{const g=setup();
 g.run('delete G.flags.blackout');const lit=g.run('END.END_ramp.t');assert.ok(lit.endsWith('那裡什麼人都沒有，只有紅綠燈還在換顏色。'));assert.match(g.run('N.J1.t'),/紅綠燈還在運作/);
 g.run('G.flags.blackout=1');const dark=g.run('END.END_ramp.t');assert.ok(dark.endsWith('那裡什麼人都沒有，路燈和招牌全都沒亮。'));assert.match(g.run('N.J1.t'),/紅綠燈全黑了/);assert.doesNotMatch(dark,/紅綠燈/);
 g.run('G.flags.streetpower=1');assert.equal(g.run('END.END_ramp.t'),lit,'街上的電接回來就回到原本那句');
 assert.equal(J(g,'(()=>{const x=G;G=null;const t=END.END_ramp.t;G=x;return t})()'),lit,'沒有開局時讀這段不會出錯');
 assert.deepEqual(J(g,'[END.END_ramp.next,END.END_ramp.shards]'),['J1',28])});
