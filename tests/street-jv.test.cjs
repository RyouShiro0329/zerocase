// 街區 PR 1（Claude 2026-12-25，HANDOFF T-003）：前街 J、十字路口 V 改成情境探索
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
  if(g.run("G.phase==='gw'"))await g.run("G.ground=[];groundGo(P('p1'))");if(g.run("G.phase==='fight'"))await g.run("(async()=>{G.fight=null;G.phase='node';await enterNode(G.after)})()")}
 assert.fail(from+' 走了 30 張還沒到 '+last+'：'+seen.join('→'))}
const FIX={J:['J1','J2','?J3','J4','J4b','J5'],V:['V1','?V2','V3']},DECK={J:['J2s','JD1','JD2','JD3','JD4','JD5','JD6','JD7'],V:['V1s','VD1','VD2','VD3']};
const all=g=>J(g,"Object.keys(N).filter(k=>'JV'.includes(N[k].L)&&!N[k].xpm&&!N[k].ev)");
const resOf=c=>c.tb||[c.ok,c.ng].filter(Boolean);
const han=s=>(s.match(/[\u4e00-\u9fff]/g)||[]).length;

test('前街、十字路口的路線表：固定卡一定在、照地理的順序；前街抽 3～4 張、十字路口抽 2 張；牌庫比會抽的張數多',()=>{const g=setup();
 for(const [L,lo,hi] of [['J',3,4],['V',2,2]]){
  assert.equal(g.run(`isV2('${L}')`),true);assert.deepEqual(J(g,`ROUTE.${L}.seq`),L==='J'?['J1','JXN','J5']:['V1','VXN','V3']);assert.equal(g.run(`ROUTE.${L}.az`),'street','整條街共用一個警戒區域');
  assert.deepEqual(J(g,`dkList('${L}')`),DECK[L]);const ks=new Set();
  for(let s=0;s<60;s++){const q=J(g,`XPL.${L}.plan(subRng(seedKey(${s},'xplan','${L}')),{})`);assert.deepEqual(q.filter(t=>t!=='R'&&t[0]!=='@'),FIX[L],'固定卡與順序：'+q.join(','));
   const r=q.filter(t=>t==='R').length;assert.ok(r>=lo&&r<=hi,'抽 '+r+' 張');ks.add(r);assert.ok(DECK[L].length>r,'牌庫要比會抽的多')}
  assert.equal(ks.size,hi-lo+1,'每一種張數都會出現')}
});

test('實際走 40 個種子：每一局都走得到出口、固定卡都經過、同一張不重複；牌庫每一張都有機會出現；隨機事件格真的進得去也接得回來',async()=>{
 for(const [L,from,last] of [['J','J1','J5'],['V','V1','V3']]){const got=new Set();let ev=0;
  for(let s=1;s<=40;s++){const g=setup();g.run(`G.sd=${s*7919}`);const w=await walk(g,from,last);
   for(const id of FIX[L].filter(x=>x[0]!=='?'))assert.ok(w.includes(id),`${id} 一定經過：`+w.join('→'));assert.equal(new Set(w).size,w.length,'重複：'+w.join('→'));
   for(const id of w)if(DECK[L].includes(id))got.add(id);if(w.some(x=>x[0]==='~'))ev++;assert.ok(!w.some(x=>/XN$/.test(x)),'不會停在記號節點：'+w.join('→'))}
  assert.deepEqual([...got].sort(),[...DECK[L]].sort(),L+' 牌庫有卡 40 局都沒出現');assert.ok(ev>=30,L+' 的隨機事件格只出現 '+ev+' 次')}
});

test('隨機事件格：沒有合適的事件時跳過，不會卡在記號節點',async()=>{
 for(const [L,from,last] of [['J','J1','J5'],['V','V1','V3']]){const g=setup();g.run('evCands=()=>[]');const w=await walk(g,from,last);assert.ok(!w.some(x=>x[0]==='~'||/XN$/.test(x)),w.join('→'));assert.equal(w.at(-1),last)}
});

test('從旅館開車出來直接到公車站：前面沒走過的跳過，照路線表接下去走到岔路',async()=>{const g=setup();
 const w=await walk(g,'J4','J5');assert.equal(w[0],'J4');for(const x of ['J1','J2'])assert.ok(!w.includes(x),'不會倒回去：'+w.join('→'));assert.ok(w.includes('J4b'));
});

test('舊存檔（改版前停在前街、十字路口任何一張）讀進來，做完手上那張照樣走得到出口',async()=>{
 for(const [id,flags,last] of [['J1',['J1'],'J5'],['J2',['J1','J2'],'J5'],['J2s',['J1','J2','J2s'],'J5'],['J4',['J1','J2','J2s','J4'],'J5'],['J4b',['J1','J2','J2s','J4','J4b'],'J5'],['V1',['V1'],'V3'],['V1s',['V1','V1s'],'V3']]){
  const g=setup();g.run(`G.xp=null;G.node='${id}';G.lv='${id[0]}';for(const k of ${JSON.stringify(flags)})G.flags['v_'+k]=1;G.srch={'${id}':{n:1,used:[]}};setG(JSON.parse(JSON.stringify(G)))`);
  const out=[];for(let n=0;n<20&&g.run('G.node')!==last;n++){out.push(g.run('G.node'));
   const i=g.run(`(()=>{const cs=choices();return cs.findIndex(c=>visible(c)&&choiceOk(c)&&!(c.tb?c.tb.find(r=>!r.fight)||c.tb[0]:c.ok).fight)})()`);assert.ok(i>=0,g.run('G.node'));
   await g.run(`(async()=>{G.alarm=0;const c=choices()[${i}];await applyRes(c,c.tb?c.tb.find(r=>!r.fight)||c.tb[0]:c.ok,G.players[0],false);G.ground=[];if(G.phase==='gw')await groundGo(P('p1'));if(G.phase==='fight'){G.fight=null;G.phase='node';await enterNode(G.after)}})()`)}
  assert.equal(g.run('G.node'),last,id+'：'+out.join('→'));for(const f of flags.slice(0,-1).filter(x=>x!=='J2s'))assert.ok(!out.slice(1).includes(f),id+' 不會回到走過的 '+f+'：'+out.join('→'))}
});

test('搜一次就搜完（HANDOFF T-020）：前街、十字路口和這兩段專用的隨機事件都沒有「繼續仔細翻」',()=>{const g=setup();
 const ids=J(g,"[...all9(),...EVPOOL.map((e,i)=>e.at&&e.at.length===1&&'JV'.includes(e.at[0])?'~'+e.id:null).filter(Boolean)]".replace('all9()',"Object.keys(N).filter(k=>'JV'.includes(N[k].L)&&!N[k].ev&&!N[k].xpm)"));
 let sd=0;for(const id of ids){if(id[0]==='~')g.run(`G.lv=(EVPOOL.find(e=>e.id==='${id.slice(1)}').at)[0];G.node=G.lv==='J'?'J3':'V2';G.ev='${id.slice(1)}'`);else g.run(`G.ev=null;G.node='${id}';G.lv='${id[0]}'`);
  const cs=J(g,'choices().map(c=>({l:c.l,t:c.t,dl:c.dl||0}))');assert.ok(cs.length>=2,id);sd+=cs.filter(c=>c.t==='sd').length;
  for(const c of cs){assert.ok(!/快速翻|仔細翻/.test(c.l),id+'：'+c.l);assert.ok(!c.dl,id+'：'+c.l)}
  assert.ok(!cs.some(c=>c.l==='不再找了，往前走'),id)}
 assert.ok(sd>=12,'有查到搜索選項：'+sd);
 g.run("ROUTE.Q={loc:'街區',az:'street',d:1,seq:['Q1','QT1'],search:{QT1:[]}};delete XPL.Q;N.QT1={L:'Q',n:'測試搜索點',t:'測試',sr:1,next:'Q1',c:[{t:'sd',l:'翻紙箱',ok:{t:'翻到繃帶。',r:{items:{bandage:2}}},id:'QT1.0'}]};RN.QT1='Q';G.ev=null;G.node='QT1';G.lv='Q'");assert.ok(J(g,'choices().map(c=>c.l)').includes('不再找了，往前走'),'反向：真的有搜索點時，這個檢查看得出來');/* 街區 PR 3：封鎖線、地鐵站也改了，遊戲裡沒有搜索點了，反向例子改用只給測試用的搜索點 */
});

test('十字路口可以直接去三個地點，也可以先在街區落腳；前面看到的線索會接上',async()=>{
 for(const [l,to] of [['在街區找個落腳的地方','Z0'],['去消防局','T0'],['去購物中心','S0'],['去警察局','L0']]){const g=setup();await g.run("enterNode('V3')");assert.deepEqual(labels(g),['在街區找個落腳的地方','去消防局','去購物中心','去警察局']);await pick(g,l);assert.equal(g.run('G.node'),to,l)}
 const g=setup();g.run('G.flags={}');assert.equal(g.run('N.V3.tx()'),'');g.run('G.flags={arrows:1}');assert.match(g.run('N.V3.tx()'),/不要相信他們/);assert.doesNotMatch(g.run('N.V3.tx()'),/那邊在開槍/);
 g.run('G.flags={tippolice:1}');assert.match(g.run('N.V3.tx()'),/那邊在開槍/);g.run('G.flags={arrows:1,tippolice:1}');assert.match(g.run('N.V3.tx()'),/不要相信他們[\s\S]*那邊在開槍/);
});

// 停電那天起整座城市沒有電（pwNow）：不能再寫市電的燈、招牌、螢幕亮著
const LIT=/日光燈白得|小燈是紅的|螢幕照得|同時閃著黃燈|紅綠燈還在運作|裡面的燈還亮著|還在跑字|招牌還亮著|幾戶的燈還亮著|還有一台烘衣機還在轉|只剩一台烘衣機還在轉|字母還亮著|裡面亮著燈|感應器就響|電視全開著|藥局裡的燈閃|看板上的字換了|「叮咚」走過去|還在數那個咚咚聲|畫面跳回開頭|又乾又燙|熱氣撲在你臉上/;/* 最後三句：#183 獨立審查補的，兩個地方的結果文字原本抓不到 */
const texts=(g,id)=>J(g,`(()=>{const nd=N['${id}'],o=[nd.t];for(const c of nd.c){for(const r of (c.tb||[c.ok,c.ng].filter(Boolean))){o.push(r.t);if(r.win)o.push(r.win.t)}}return o})()`);
test('停電前後一致：停電之後沒有一張卡還寫市電亮著；反向：有電的版本寫得到',()=>{const g=setup();const ids=all(g);assert.equal(ids.length,19);
 const hits=f=>{g.run('G.flags='+f);return ids.flatMap(id=>texts(g,id).filter(t=>LIT.test(t)).map(()=>id))};
 assert.deepEqual(hits('{blackout:1}'),[]);const on=hits('{}');for(const id of ['J1','J2','J4','J5','JD1','JD3','JD4','V1','V3'])assert.ok(on.includes(id),id+' 有電的版本要抓得到');
});

test('文字長度照標準：本文 100～165 字、選項結果 45～85 字（公車司機的長對話除外）；選項小字只寫需要什麼或哪種檢定',()=>{const g=setup();
 for(const f of ['{}','{blackout:1}']){g.run('G.flags='+f);for(const id of all(g)){const nd=J(g,`(()=>{const nd=N['${id}'];return {t:nd.t,c:nd.c.map(c=>({l:c.l,s:c.s||'',id:c.id,r:(c.tb||[c.ok,c.ng].filter(Boolean)).map(r=>r.t)}))}})()`);
  assert.ok(han(nd.t)>=100&&han(nd.t)<=165,`${id} 本文 ${han(nd.t)} 字`);
  for(const c of nd.c){assert.ok(c.id,id+' 選項沒有代號：'+c.l);assert.match(c.s,/^(|需要[^，。→]*|..檢定)$/,c.id);for(const t of c.r)if(c.id!=='J4b.0')assert.ok(han(t)>=44&&han(t)<=85,`${c.id} 結果 ${han(t)} 字：${t}`)}}}
});

test('每張新卡都有不花代價以外的路：至少兩個選項、一定有一個不需要道具；沒有扣善惡值的抉擇',()=>{const g=setup();
 for(const id of [...DECK.J,...DECK.V]){const cs=J(g,`N['${id}'].c.map(c=>({id:c.id,req:!!c.req,blu:!!c.blu,k:JSON.stringify(c)}))`);assert.ok(cs.length>=3,id);assert.ok(cs.some(c=>!c.req&&!c.blu),id);for(const c of cs)assert.ok(!/karma/.test(c.k),c.id+' 動到善惡值')}
});
