// 街區 PR 3（Claude 2026-12-25，HANDOFF T-003）：封鎖線 Q、地鐵站 U 改成情境探索，街區到這裡全部改完
// 主人定案：docs/DESIGN.md「街區情境探索」（2026-12-25）；規劃在 docs/proposals/PROPOSAL_STREET_TEXT.md。
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');
function setup(np=1){const g=game();const P=i=>`{kind:'custom',pid:'p${i}',name:'${'甲乙丙'[i-1]}',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}`;g.run(`newRun([${Array.from({length:np},(_,i)=>P(i+1))}],{diff:'normal'},'solo');G.node='A1';G.lv='A';G.ev=null;LOG=[];globalThis.FT_LOG=[];startFight=async s=>{FT_LOG.push(s);G.fight={foes:[]};G.phase='fight'};card=async()=>{};chapterCard=async()=>{};hazard=async()=>false;startCd=()=>{};reportEffects=()=>{};reportGround=()=>{};deathCheck=async()=>false;tickAll=async()=>true;qte=async()=>true;check=async()=>({ok:true});alarmCheck=async()=>false;FAST=1`);return g}
const J=(g,s)=>JSON.parse(g.run('JSON.stringify('+s+')'));
const labels=g=>J(g,'choices().filter(visible).map(c=>c.l)');
async function pick(g,l,res){g.run('G.ground=[]');const i=g.run(`choices().findIndex(c=>c.l===${JSON.stringify(l)}&&visible(c))`);assert.ok(i>=0,`${g.run('G.node')} 找不到選項：${l}（${labels(g).join('、')}）`);
 const r=res==null?'c.tb?c.tb.find(r=>r.g!=="bad")||c.tb[0]:c.ok':typeof res==='number'?`c.tb[${res}]`:`c.${res}`;
 await g.run(`(async()=>{const c=choices()[${i}];await applyRes(c,${r},G.players[0],false)})()`);if(g.run("G.phase==='gw'&&G.ground.length===0"))await g.run("groundGo(P('p1'))")}
// 從入口走到出口，每張卡挑第一個不開打、不換地點的選項；隨機事件格記成 ~代號
async function walk(g,from,last){await g.run(`enterNode('${from}')`);const seen=[];
 for(let n=0;n<30;n++){const id=g.run('G.node'),ev=g.run('G.ev!=null?String(G.ev):""');seen.push(ev?'~'+id:id);if(id===last)return seen;
  if(id==='U4'){g.run("G.players[0].items.fuel=1");await pick(g,'燒掉腐殖核心');continue}
  const i=g.run(`(()=>{const cs=choices();const ok=cs.map((c,i)=>i).filter(i=>visible(cs[i])&&choiceOk(cs[i])&&!cs[i].stay);const res=c=>c.tb?c.tb.find(r=>!r.fight)||c.tb[0]:c.ok||{};const calm=ok.filter(i=>!res(cs[i]).fight&&!(cs[i].go||res(cs[i]).go)&&!res(cs[i]).ev);return calm.length?calm[0]:ok[0]??-1})()`);
  assert.ok(i>=0,id+' 沒有選得到的選項');
  await g.run(`(async()=>{G.alarm=0;G.ground=[];const c=choices()[${i}];await applyRes(c,c.tb?c.tb.find(r=>!r.fight)||c.tb[0]:c.ok,G.players[0],false)})()`);
  if(g.run("G.phase==='shop'"))await g.run("shopLeave(G.shop.go)");
  if(g.run("G.phase==='gw'"))await g.run("G.ground=[];groundGo(P('p1'))");if(g.run("G.phase==='fight'"))await g.run("(async()=>{G.fight=null;G.phase='node';await enterNode(G.after)})()")}
 assert.fail(from+' 走了 30 張還沒到 '+last+'：'+seen.join('→'))}
const FIX={Q:['Q1','?QB','Q2','?Q3','Q4','Q5'],U:['U1','?UB','U2c','U2','U2s','?U3','U4','U5']},DECK={Q:['Q2s','QD1','QD2','QD3','QD4','QD5','QD6'],U:['UD1','UD2','UD3','UD4','UD5','UD6']};
const ALL="Object.keys(N).filter(k=>'QU'.includes(N[k].L)&&!N[k].xpm&&!N[k].ev)";
const WALK=[['Q','Q1','Q5'],['U','U1','U5']];
const han=s=>(s.match(/[\u4e00-\u9fff]/g)||[]).length;
const seedOf=(g,k)=>{for(let s=1;;s++){g.run('G.sd='+s);if(g.run("stWorse('QU')")===k)return s}};

test('封鎖線、地鐵站的路線表：固定卡一定在、照地理的順序；比較糟的那一條多抽一張；牌庫比會抽的張數多',()=>{const g=setup();
 for(const L of ['Q','U']){assert.equal(g.run(`isV2('${L}')`),true);assert.deepEqual(J(g,`ROUTE.${L}.seq`),[L+'1',L+'XN',L+'5']);assert.equal(g.run(`ROUTE.${L}.az`),'street','整條街共用一個警戒區域');assert.deepEqual(J(g,`dkList('${L}')`),DECK[L]);
  const n={Q:new Set(),U:new Set()};
  for(let s=0;s<80;s++){g.run('G.sd='+s);const q=J(g,`XPL.${L}.plan(subRng(seedKey(${s},'xplan','${L}')),{})`);assert.deepEqual(q.filter(t=>t!=='R'&&t[0]!=='@'),FIX[L],q.join(','));n[g.run("stWorse('QU')")].add(q.filter(t=>t==='R').length)}
  assert.deepEqual([...n.Q].sort(),L==='Q'?[4]:[2,3]);assert.deepEqual([...n.U].sort(),[3]);assert.ok(DECK[L].length>Math.max(...n.Q,...n.U))}
});

test('實際走 40 個種子：每一局都走得到出口、固定卡都經過、同一張不重複；牌庫每一張都有機會出現；大廳的牌在月台之前、月台的牌在月台之後',async()=>{
 for(const [L,from,last] of WALK){const got=new Set();let ev=0;
  for(let s=1;s<=40;s++){const g=setup();g.run(`G.sd=${s*7919}`);const w=await walk(g,from,last);
   for(const id of FIX[L].filter(x=>x[0]!=='?'))assert.ok(w.includes(id),`${id} 一定經過：`+w.join('→'));assert.equal(new Set(w).size,w.length,'重複：'+w.join('→'));
   assert.equal(w.includes(L+'B'),g.run("stWorse('QU')")===L,'只有比較糟的那一條才走到 '+L+'B：'+w.join('→'));
   for(const id of w){if(DECK[L].includes(id))got.add(id);if(/^UD/.test(id))assert.equal(w.indexOf(id)<w.indexOf('U2c'),['UD1','UD4','UD6'].includes(id),id+' 放錯段：'+w.join('→'))}
   if(w.some(x=>x[0]==='~'))ev++;assert.ok(!w.some(x=>/XN$/.test(x)),'不會停在記號節點：'+w.join('→'))}
  assert.deepEqual([...got].sort(),[...DECK[L]].sort(),L+' 牌庫有卡 40 局都沒出現');assert.ok(ev>=30,L+' 的隨機事件格只出現 '+ev+' 次')}
});

test('岔路（主人 2026-12-25 Q1 選 A）：每局照種子固定一條比較糟，兩種差不多各半，和前一個岔路分開算；兩個出口和兩個入口的本文都看得出來，選項與小字不寫後果',()=>{const g=setup();let k=0,same=0;
 for(let s=1;s<=400;s++){g.run('G.sd='+s*7919);const a=g.run("stWorse('QU')");assert.equal(g.run("stWorse('QU')"),a,'同一局不會變');if(a==='Q')k++;if((a==='Q')===(g.run("stWorse('KM')")==='K'))same++}
 assert.ok(k>=160&&k<=240,'封鎖線比較糟 '+k+'／400');assert.ok(same>=160&&same<=240,'兩個岔路各自決定：'+same+'／400');
 seedOf(g,'Q');for(const x of ['K5','M5'])assert.match(g.run(`N.${x}.tx()`),/摺疊椅，每一張都坐著人/);assert.match(g.run('N.Q1.tx()'),/四排摺疊椅，每一張都坐著人/);assert.equal(g.run('N.U1.tx()'),'');
 seedOf(g,'U');for(const x of ['K5','M5'])assert.match(g.run(`N.${x}.tx()`),/濕的鞋印.*全部往下，沒有一個往上/);assert.match(g.run('N.U1.tx()'),/露營燈.*面對著牆壁/);assert.equal(g.run('N.Q1.tx()'),'');
 for(const x of ['K5','M5'])for(const c of J(g,`N.${x}.c.map(c=>[c.l,c.s||""])`)){assert.equal(c[1],'');assert.doesNotMatch(c[0],/危險|小心|比較/)}
 // 影子期、A.C.R.U. 期原本的那段話還在，線索接在後面
 seedOf(g,'Q');g.run('G.flags={shadow:1}');assert.match(g.run('N.Q1.tx()'),/^有幾面市衛生局的牌子被撕了下來[^]*摺疊椅/);g.run('G.flags={shadow:1,acru:1}');assert.match(g.run('N.Q1.tx()'),/^拒馬還在[^]*穿黑色制服[^]*摺疊椅/);
});

// 白目要有白目的後果（主人 2026-12-12 定案；街區只放這一個，主人 2026-12-25 Q2 選 A）
test('第一節車廂：線索和誘因都寫在本文，選項與小字不提醒；硬開是強敵帶頭的一大群（伏擊）、警戒一口氣到「被盯上」、之後地鐵站有乘客遊蕩；打贏才拿到東西',async()=>{const g=setup();
 const t=g.run('N.U2c.t');for(const w of [/全是手印/,/擠滿了人/,/撞車門/,/燃料/,/槍/])assert.match(t,w);
 for(const c of J(g,'N.U2c.c.map(c=>[c.l,c.s||""])')){assert.match(c[1],/^(|..檢定)$/);assert.doesNotMatch(c[0],/危險|小心|很多|苦戰|不要/)}
 await g.run("enterNode('U2c')");g.run('G.alarm=0');await pick(g,'拉下紅色把手，把車門扳開');
 const f=J(g,'FT_LOG')[0];assert.equal(f.mode,'ambush');assert.deepEqual(f.types,['devourer'],'主人 2026-12-25 選定巨噬者');assert.equal(f.names.length+f.types.length,f.n);assert.equal(f.n,4,'帶頭的加上三個，共 4 隻');
 assert.equal(g.run('G.flags.uroam'),1);assert.ok(g.run('G.alarm')>=6);assert.equal(g.run('ALV().n'),g.run("(()=>{const a=G.alarm;G.alarm=6;const n=ALV().n;G.alarm=a;return n})()"));
 assert.equal(g.run('G.players[0].items.fuel||0'),0,'還沒打贏拿不到');const w=J(g,"N.U2c.c.find(c=>c.id==='U2c.1').ok.win.r");assert.equal(w.items.fuel,1,'燃料燒得掉腐殖核心');assert.equal(w.gear,'beretta');assert.ok(w.items.ammo9>0);
 for(const id of ['U2c.0','U2c.2','U2c.3'])assert.ok(!J(g,`(c=>(c.tb||[c.ok,c.ng]).filter(Boolean).some(r=>r.r&&r.r.flag||r.fight))(N.U2c.c.find(c=>c.id==='${id}'))`),id+' 不會把門打開');
});
test('扳開車門之後，地鐵站後面每一張固定卡和月台的牌都不一樣：本文多一句，或多一個會遇到兩個乘客的結果；沒開門的那一局完全沒有',()=>{const g=setup();
 const roam=J(g,`Object.keys(N).filter(k=>N[k].L==='U'&&!N[k].xpm&&!N[k].ev).filter(k=>{const r=(N[k].c||[]).flatMap(c=>(c.tb||[]).filter(r=>r.need==='uroam').map(r=>r));const cs=(N[k].c||[]).filter(c=>c.need==='uroam');G.flags={};const a=N[k].tx?N[k].tx():'';G.flags={uroam:1};const b=N[k].tx?N[k].tx():'';return r.some(x=>x.fight&&x.fight.n===2&&x.w===3)||cs.length||a!==b})`);
 assert.deepEqual(roam.sort(),['U2','U2s','U4','U5','UD2','UD3','UD5']);
 g.run("G.flags={};G.node='U2';G.lv='U'");let l=labels(g);assert.ok(l.includes('穿過車廂走到另一頭')&&!l.includes('鑽進車廂，一節一節往前跑'));g.run('G.flags={uroam:1}');l=labels(g);assert.ok(!l.includes('穿過車廂走到另一頭')&&l.includes('鑽進車廂，一節一節往前跑'));
 for(const id of J(g,ALL))for(const c of J(g,`N['${id}'].c.map(c=>({id:c.id,l:c.l,t:(c.tb||[c.ok,c.ng]).filter(Boolean).filter(r=>r.need!=='uroam').map(r=>JSON.stringify(r)).join('')}))`))if(!['U2.0','U2.3','U2c.1'].includes(c.id))assert.doesNotMatch(c.t,/車廂裡的乘客/,c.id+' 沒開門就遇到車廂裡的人');
});

test('腐殖核心照舊：不燒掉過不去、可以退回封鎖線；撿背包會留在原地；月台廣播聽到的出口，在轉乘通道本文多一句',async()=>{const g=setup();
 await g.run("enterNode('U4')");await pick(g,'撿那些背包');assert.equal(g.run('G.node'),'U4','撿完還在網子前面，不會繞過腐殖核心');assert.ok(!labels(g).includes('撿那些背包'),'只能撿一次');
 assert.ok(!g.run("choiceOk(choices().find(c=>c.id==='U4.0'))"));for(const c of J(g,'choices().filter(visible).map(c=>({id:c.id,go:(c.ok||{}).go||c.go||""}))'))assert.ok(c.id==='U4.0'||c.go==='Q1',c.id);
 await pick(g,'退回地面，改走封鎖線');assert.equal(g.run('G.node'),'Q1');
 g.run('G.flags={}');assert.equal(g.run('N.U4.tx()'),'');g.run('G.flags={metrohint:1}');assert.match(g.run('N.U4.tx()'),/4 號出口/);
});

test('線索接回來：地鐵路線圖讓維修步道不用檢定（傑西、對講機、售票亭三個地方拿得到）；第七街的廣播讓封鎖線多一個選項；無人機停掉以後不再被照到、盡頭也不再寫它們在飛',async()=>{const g=setup();
 g.run("G.node='U2';G.lv='U';G.flags={}");assert.ok(labels(g).includes('走軌道旁邊的維修步道'));g.run('G.flags.metromap=1');const l=labels(g);assert.ok(!l.includes('走軌道旁邊的維修步道')&&l.includes('照著路線圖，走靠牆那條乾的步道'));assert.ok(!g.run("!!N.U2.c.find(c=>c.need==='metromap').k"));
 for(const f of ['{}','{blackout:1}']){g.run(`G.flags=${f};G.node='UD4'`);assert.equal(J(g,"choices().filter(c=>visible(c)&&c.ok&&c.ok.r&&c.ok.r.flag==='metromap').length"),1,'對講機有電沒電都聽得到：'+f)}
 assert.equal(J(g,"N.UD6.c.filter(c=>c.ok&&c.ok.r&&c.ok.r.flag==='metromap').length"),2);
 g.run("G.flags={};G.node='Q1';G.lv='Q'");assert.ok(!labels(g).some(x=>/第七街/.test(x)));g.run('G.flags.heardpa=1');assert.ok(labels(g).some(x=>/第七街/.test(x)));
 g.run('G.flags={dronegap:1}');assert.match(g.run('N.Q5.t'),/無人機還在轉/,'只是知道死角，無人機還在飛');
 for(const id of ['QD3.0','QD3.1']){const h=setup();await h.run("enterNode('QD3')");await pick(h,J(h,`N.QD3.c.find(c=>c.id==='${id}').l`));assert.equal(h.run('G.flags.dronegap'),1,id);assert.doesNotMatch(h.run('N.Q5.t'),/無人機還在轉/,id)}
});

test('失物招領：每局都會走到，躲起來會留在原地（還可以再翻），翻完一件就往前',async()=>{const g=setup();
 await g.run("enterNode('U2s')");await pick(g,'關上站務室的門，等月台安靜');assert.equal(g.run('G.node'),'U2s');await pick(g,'翻架子上的背包');assert.notEqual(g.run('G.node'),'U2s');assert.equal(g.run('G.lv'),'U');
});

test('地點規則的數值沒有動：封鎖線三成機會被照到、地鐵站每一步感染 +1，從平台上走就不會',async()=>{const g=setup();
 assert.deepEqual(J(g,'[LV.Q.fx,LV.U.fx]'),[{spot:.3},{infNode:1,dark:1}]);assert.match(g.run('LV.U.rule'),/每走一步，感染 \+1/);
 for(const dry of [0,1]){const h=setup();h.run(`G.flags=${dry?'{drypath:1}':'{}'};G.players[0].inf=0`);await h.run("enterNode('U1')");assert.equal(h.run('G.players[0].inf||0'),dry?0:1)}
});

test('隨機事件格沒有合適的事件時跳過；舊存檔（改版前停在這兩段任何一張）讀進來照樣走得到出口，不會回到走過的卡，翻過的補給棧板不會再抽到',async()=>{
 for(const [L,from,last] of WALK){const g=setup();g.run('evCands=()=>[]');const w=await walk(g,from,last);assert.ok(!w.some(x=>x[0]==='~'||/XN$/.test(x)),w.join('→'));assert.equal(w.at(-1),last)}
 const old={Q:['Q1','Q2','Q2s','Q3','Q4'],U:['U1','U2','U2s','U3','U4']};
 for(const [L,,last] of WALK)for(let n=0;n<old[L].length;n++)for(let s=1;s<=6;s++){const id=old[L][n];if(id==='Q3'||id==='U3')continue;const flags=old[L].slice(0,n+1);
  const g=setup();g.run(`G.sd=${s*7919};G.xp=null;G.node='${id}';G.lv='${L}';for(const k of ${JSON.stringify(flags)})G.flags['v_'+k]=1;G.rs={'${id}':{n:1,u:{}}};setG(JSON.parse(JSON.stringify(G)))`);
  const out=[];for(let i=0;i<24&&g.run('G.node')!==last;i++){out.push(g.run('G.node'));if(g.run('G.node')==='U4'){g.run("G.players[0].items.fuel=1");await pick(g,'燒掉腐殖核心');continue}
   const at=g.run(`(()=>{const cs=choices();return cs.findIndex(c=>visible(c)&&choiceOk(c)&&!c.stay&&!(c.tb?c.tb.find(r=>!r.fight)||c.tb[0]:c.ok).fight)})()`);assert.ok(at>=0,g.run('G.node'));
   await g.run(`(async()=>{G.alarm=0;const c=choices()[${at}];await applyRes(c,c.tb?c.tb.find(r=>!r.fight)||c.tb[0]:c.ok,G.players[0],false);G.ground=[];if(G.phase==='shop')await shopLeave(G.shop.go);if(G.phase==='gw')await groundGo(P('p1'));if(G.phase==='fight'){G.fight=null;G.phase='node';await enterNode(G.after)}})()`)}
  assert.equal(g.run('G.node'),last,id+'：'+out.join('→'));for(const f of flags.filter(x=>x!=='Q3'&&x!=='U3'))assert.ok(!out.slice(1).includes(f),id+' 不會回到走過的 '+f+'：'+out.join('→'))}
 const h=setup();h.run("G.xp=null;G.lv='Q';G.node='Q4';G.flags.v_Q2s=1;xpSt('Q')");assert.ok(J(h,'G.xp.seen').includes('Q2s'));
});

test('搜一次就搜完（HANDOFF T-020）：封鎖線、地鐵站和這兩段專用的隨機事件都沒有「繼續仔細翻」；街區六段全部改完',()=>{const g=setup();let sd=0;
 for(const id of J(g,ALL)){g.run(`G.ev=null;G.node='${id}';G.lv='${id[0]}'`);chk(id)}
 for(const e of J(g,"EVPOOL.filter(e=>e.at&&e.at.length===1&&'QU'.includes(e.at[0])).map(e=>[e.id,e.at[0]])")){g.run(`G.lv='${e[1]}';G.node='${e[1]}3';G.ev='${e[0]}'`);chk(e[0])}
 function chk(id){const cs=J(g,'choices().map(c=>({l:c.l,t:c.t,dl:c.dl||0}))');assert.ok(cs.length>=1,id);sd+=cs.filter(c=>c.t==='sd').length;for(const c of cs){assert.ok(!/快速翻|仔細翻/.test(c.l),id+'：'+c.l);assert.ok(!c.dl,id+'：'+c.l);assert.notEqual(c.l,'不再找了，往前走',id)}}
 assert.ok(sd>=20,'有查到搜索選項：'+sd);for(const L of 'JKMQUV')assert.equal(g.run(`isV2('${L}')`),true,L);
});

// v0.95.1（#185 獨立複查）：六台無人機都停了，之後還會抽到隨機事件「無人機」，前後對不上
test('把封鎖線的無人機弄停之後，每一個會出現的地方都不再抽到隨機事件「無人機」；只是知道死角的照樣會遇到；兩種弄停的方法都算',async()=>{const g=setup();
 const at=J(g,"evById('drone').at"),has=(h,L)=>J(h,`evCands({L:'${L}'})`).includes('drone');assert.ok(at.length>=6&&at.includes('Q'),at.join());
 for(const L of at){for(const f of ['{}','{dronegap:1}']){g.run('G.flags='+f);assert.ok(has(g,L),L+f)}
  g.run('G.flags={dronegap:1}');const n=J(g,`evCands({L:'${L}'})`);g.run('G.flags={dronegap:1,dronedown:1}');assert.deepEqual(J(g,`evCands({L:'${L}'})`),n.filter(x=>x!=='drone'),L+'：只少無人機，其他事件和順序不變');assert.ok(n.length>=2,L+' 還有別的事件可以抽')}
 for(const id of ['QD3.0','QD3.1']){const h=setup();await h.run("enterNode('QD3')");assert.ok(has(h,'Q'),id);await pick(h,J(h,`N.QD3.c.find(c=>c.id==='${id}').l`));assert.ok(!has(h,'Q')&&!has(h,'Z'),id)}
});

// 有電、沒電各一個版本的文字：逐一列出來。漏改一處（兩版變成一樣）或多一處都會失敗。封鎖線全部接自己的發電機，城裡停電照樣亮。
const PW=['U1','UD2','UD2.3#0','UD4'];/* 「#0」＝這個選項的第幾個結果 */
test('停電前後兩個版本：每一處逐一列出；供電軌有電才危險、停電才可以跳下去；停電後沒有一句還寫著市電亮著',()=>{const g=setup();
 const grab=f=>J(g,`(()=>{G.flags=${f};const o={};for(const id of ${ALL}){const nd=N[id];o[id]=nd.t;for(const c of nd.c)(c.tb||[c.ok,c.ng].filter(Boolean)).forEach((r,i)=>{o[c.id+'#'+i]=r.t})}return o})()`);
 const a=grab('{}'),b=grab('{blackout:1}'),diff=Object.keys(a).filter(k=>a[k]!==b[k]);assert.deepEqual(diff.sort(),[...PW].sort());
 const LIT=/螢幕還亮著：|天花板的燈只剩|滋的一聲冒出|冒白煙|白煙冒出來|控制中心……/;for(const k of PW){assert.match(a[k],LIT,k);assert.doesNotMatch(b[k],LIT,k)}
 for(const k of Object.keys(b))if(/^Q/.test(k))assert.doesNotMatch(b[k],/路燈還亮|紅綠燈/,k);assert.match(a.Q1,/發電機還在轉/,'封鎖線的燈有自己的電');
 for(const bl of [0,1]){g.run(`G.flags=${bl?'{blackout:1}':'{}'};G.node='UD2';G.lv='U'`);const l=labels(g);assert.equal(l.includes('找鐵盒裡的斷電開關'),!bl);assert.equal(l.includes('跳下軌道，把工具包拖過來'),!!bl)}
});

// #185 獨立審查：停電時售票亭的檯燈還亮著，上面那一項只查有兩個版本的地方，所以沒抓到；這裡把停電時地鐵站的每一句都查過，會亮的東西要寫明自己的電
test('停電時地鐵站每一句：寫到檯燈、燈管、螢幕，同一張卡的本文就要寫明是裝電池的',()=>{const g=setup();g.run('G.flags={blackout:1,uroam:1}');
 const o=J(g,`${ALL}.filter(k=>N[k].L==='U').map(k=>({k,t:N[k].t,s:[N[k].t,N[k].tx?N[k].tx():''].concat(N[k].c.filter(c=>c.hide!=='blackout').flatMap(c=>(c.tb||[c.ok,c.ng]).filter(Boolean).map(r=>r.t)))}))`);let n=0;
 for(const {k,t,s} of o)for(const x of s)if(/檯燈|燈管|日光燈|天花板的燈|螢幕(?!全黑)/.test(x)){n++;assert.match(t,/裝電池的|備用電池/,k+'：'+x)}
 assert.match(o.find(x=>x.k==='U1').t,/你等眼睛適應了一陣子，也只看得清楚前面幾公尺的水面。/,'全城停電的深夜，樓梯口沒有光會照進來（#185 獨立複查）');
 assert.ok(n>=3,'有查到會亮的東西：'+n);assert.match(o.find(x=>x.k==='UD6').t,/裝電池的小檯燈/);
});
// 拿到的東西要和文字講的一樣（#185 獨立審查：三處對不上、五處原本只有內容快照在擋）
test('東西和文字對得上：避難處、工具間、售票亭、除汙帳篷',()=>{const g=setup();
 const C=id=>J(g,`N['${id.split('.')[0]}'].c.find(c=>c.id==='${id}')`),W={water:/水/,bar:/能量棒/,coffee:/咖啡/,antibiotic:/抗生素/,bandage:/繃帶/,coin:/硬幣/};
 const a=C('UB.0');assert.ok(Object.keys(a.ok.r.items).length>=5);for(const k in a.ok.r.items)assert.match(a.ok.t,W[k],'UB.0 '+k);assert.equal(a.ng.fight.n,2);
 assert.match(C('UD6.0').ok.t,W.coin);assert.equal(C('UD6.0').ok.r.items.coin,1);assert.equal(C('UD6.1').ok.r.use,'$req','食物要真的給她');assert.equal(C('UD6.1').ok.r.flag,'metromap');
 for(const w of [/抹布/,/膠帶/,/電池/,/手電筒/])assert.match(g.run('N.UD5.t'),w);assert.deepEqual(C('UD5.0').ok.r.items,{flashlight:1,tape:1,cloth:2,battery:2});assert.equal(C('UD5.1').tb[1].fight.n,1,'霧散了，那個人會站起來');
 const q=C('QD1.0').tb[0];assert.match(q.t,/打火機/);assert.match(q.t,/止痛藥/);assert.deepEqual(q.r.items,{lighter:1,painkiller:1});assert.deepEqual(C('QD1.1').ok.r.items,{sbandage:2});
});

test('文字長度：標準是本文 100～165 字（檢查放寬到 95～170）、選項結果 40～85 字（檢疫站原本就有的長對話除外）；選項小字只寫需要什麼或哪種檢定；沒有動到善惡值',()=>{const g=setup();const OPEN=new Set(['Q2.1','U4.1']);/* 原本就沒寫哪種檢定的兩個選項 */
 for(const f of ['{}','{blackout:1}','{dronedown:1}']){g.run('G.flags='+f);for(const id of J(g,ALL)){const nd=J(g,`(()=>{const nd=N['${id}'];return {t:nd.t,c:nd.c.map(c=>({l:c.l,s:c.s||'',k:c.k||'',id:c.id,z:!!(c.req||c.need),j:JSON.stringify(c),r:(c.tb||[c.ok,c.ng].filter(Boolean)).map(r=>r.t)}))}})()`);
  assert.ok(han(nd.t)>=95&&han(nd.t)<=170,`${id} 本文 ${han(nd.t)} 字`);if(!['Q5','U5'].includes(id))assert.ok(nd.c.filter(c=>!c.z).length>=2,id+' 至少兩個不需要條件的選項');
  const S={STR:'力量',AGI:'敏捷',CON:'體質',PER:'感知',INT:'智力',CHA:'統帥'};
  for(const c of nd.c){assert.match(c.s,/^(|需要[^，。→]*|..檢定)$/,c.id);if(c.k&&!OPEN.has(c.id))assert.equal(c.s,S[c.k]+'檢定',c.id);assert.ok(!/karma/.test(c.j),c.id+' 動到善惡值');for(const t of c.r)if(c.id!=='Q4.1')assert.ok(han(t)>=38&&han(t)<=85,`${c.id} 結果 ${han(t)} 字：${t}`)}}}
});

test('打起來的結果裡，寫「他」的句子逐一列出：只能是還沒揭曉之前，或是活人；揭曉之後一律寫「它」（#184 獨立審查：原本只查一張卡）',()=>{const g=setup();
 const o=J(g,`Object.keys(N).filter(k=>'QU'.includes(N[k].L)&&!N[k].xpm&&!N[k].ev).flatMap(k=>N[k].c.flatMap(c=>(c.tb||[c.ok,c.ng]).filter(Boolean).flatMap((r,i)=>(r.fight?[[c.id+'#'+i,r.t]]:[]).concat(r.win&&r.win.t?[[c.id+'#'+i+' 打贏',r.win.t]]:[]))))`);
 assert.ok(o.length>=15,'有查到會打起來的結果：'+o.length);assert.deepEqual(o.filter(([,t])=>/[他她]/.test(t.replace(/其他/g,''))).map(([id])=>id).sort(),['Q2.1#1','Q4.0#1','QD4.1#1','U2.1#1']);
});
