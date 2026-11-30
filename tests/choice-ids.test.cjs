// 選項固定代號（Claude 2026-12-01，技術債整理第 2 步，主人定案 zerocase/PROPOSAL_TECH_DEBT.md）
// 「做過了」、快速翻拿了什麼、搜索點選過的、多人投票送出的，一律記選項代號 id，不再記選項排第幾個。
// 1. 每個選項都要有代號，同一個節點（含執行時才多出來的選項）不能重複。
// 2. 在節點中間插一個新選項，已經做過的紀錄還是對到原本那個選項。
// 3. 舊格式（用位置記的）紀錄，讀檔時直接清掉（主人定案：遊戲還沒公開，不做轉換）。
// 4. 投票送出的是代號，房主換回自己清單上的位置。
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');
function setup(){const g=game();g.run("newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');G.node='A1';G.lv='A';G.ev=null;LOG=[];globalThis.FT_LOG=[];startFight=async s=>{FT_LOG.push(s);G.fight={foes:[]};G.phase='fight'};card=async()=>{};chapterCard=async()=>{};hazard=async()=>false;startCd=()=>{};reportEffects=()=>{};reportGround=()=>{};deathCheck=async()=>false;tickAll=async()=>true;FAST=1");return g}
const J=(g,code)=>JSON.parse(g.run(`JSON.stringify((()=>{${code}})())`));
const ID_OK="const idOk=x=>typeof x==='string'&&x.length>0&&!x.includes('|')&&!/^\\d+$/.test(x)&&!x.startsWith('?');";

test('資料表裡每個選項都有代號，同一個節點、同一個隨機事件裡不重複',()=>{const g=setup();
 const bad=J(g,`${ID_OK}const bad=[];const chk=(own,cs)=>{const seen=new Set();(cs||[]).forEach((c,i)=>{if(!idOk(c.id))bad.push(own+'#'+i+' 沒有代號：'+c.l);else if(seen.has(c.id))bad.push(own+' 代號重複：'+c.id);seen.add(c.id)})};
  for(const [id,n] of Object.entries(N))chk(id,n.c);EVPOOL.forEach(e=>chk('事件 '+e.id,e.c));return bad`);
 assert.deepEqual(bad,[]);
});

test('畫面上的選項清單（含快速翻／繼續仔細翻、路線、依情境多出來的選項）都有代號且不重複',()=>{const g=setup();
 const bad=J(g,`${ID_OK}const bad=[];const chk=tag=>{let cs;try{cs=choices()}catch(e){return}const seen=new Set();for(const c of cs){const k=chId(c);if(!idOk(c.id))bad.push(tag+' 沒有代號：'+c.l);else if(seen.has(k))bad.push(tag+' 代號重複：'+k);seen.add(k)}};
  const at=(id,tag)=>{G.node=id;G.lv=N[id].L;G.ev=null;G.route=[];G.rs={};chk(tag||id)};
  for(const id of Object.keys(N))at(id);
  // 依狀態換選項的卡：未知客房（三種房間、兩種擺設、聽門結果）
  for(const k of ['foe','empty','surv'])for(const v of [0,1])for(const heard of [1,2]){G.xp=Object.assign(G.xp||{},{rm:{n:'311',k,v,heard,lk:1}});for(const id of ['AU','AUl','AUe','AUs'])at(id,id+'/'+k+v+heard)}
  // 繼續翻：從每一張有仔細翻的卡過來
  const aq=Object.keys(N).filter(id=>/^(AQ|[BEGCDR]XQ)$/.test(id)),from=Object.keys(N).filter(id=>(N[id].c||[]).some(c=>c.t==='sd'));
  for(const q of aq)for(const f of from){G.xp=Object.assign(G.xp||{},{dq:{from:f,took:{items:{}}}});at(q,q+'←'+f)}
  // 選路格
  G.dk=G.dk||{on:{},seen:[],cc:{},ret:null};for(const s of ['AK4','AK8']){G.dk.fk={id:s,o:['AD1','AD2','AD3']};at(s,s+'/fork')}G.dk.fk=null;
  // 隨機事件
  EVPOOL.forEach((e,i)=>{G.node='A1';G.lv='A';G.ev=i;chk('事件 '+e.id)});G.ev=null;
  // 情境探索依地理多出來的移動（窗戶、不再停留）
  const save=Object.assign({},G.flags);
  for(const L of Object.keys(XPL)){const C=XPL[L];if(!C.ch)continue;
   for(const seg of ['w','m','e','p','x'])for(const fl of [{},{map:1},{map:1,rd_rwin:1},{radiotip:1}]){G.flags=Object.assign({},save,fl);
    const o=C.ch({seg,k:5,ne:3,seen:[],rooms:{}})||[];for(const c of o)if(!idOk(c.id))bad.push('XPL.'+L+'.ch 沒有代號：'+c.l)}}
  G.flags=save;return bad`);
 assert.deepEqual(bad,[]);
});

test('快速翻、繼續仔細翻的代號：仔細翻是原代號加「+」，指回原本的選項',()=>{const g=setup();
 g.run("N.T2S={L:'K',n:'測試',t:'測試',c:[{id:'T2S.0',l:'翻測試櫃',t:'sd',ok:{t:'x',r:{items:{water:1,bandage:2}}}}]};G.node='T2S';G.lv='K'");
 const r=J(g,"return choices().map(c=>[c.id,c._deepId||null,c._searchMode])");
 assert.deepEqual(r,[['T2S.0',null,'quick'],['T2S.0+','T2S.0','careful']]);
});

test('在節點中間插入新選項：做過了、快速翻、搜索點的紀錄還是對到原本的選項',async()=>{const g=setup();
 const pick=async l=>{const i=g.run(`choices().findIndex(c=>c.l===${JSON.stringify(l)}&&visible(c))`);assert.ok(i>=0,'找不到選項：'+l);
  await g.run(`(async()=>{const c=choices()[${i}];await applyRes(c,c.ok,G.players[0],false)})()`)};
 const vis=()=>J(g,'return choices().filter(visible).map(c=>c.l)');
 // 做過了（once＋keep：做過還看得到、標成做過了）
 g.run("N.T2A={L:'K',n:'測試',t:'測試',c:[{id:'T2A.0',l:'拿桌上的水',t:'q',once:1,stay:1,ok:{t:'x',r:{items:{water:1}}}},{id:'T2A.1',l:'看看窗外',t:'q',once:1,stay:1,ok:{t:'y'}}]};G.node='T2A';G.lv='K';G.players[0].items={}");
 await pick('拿桌上的水');g.run("G.node='T2A'");
 assert.deepEqual(vis(),['看看窗外'],'做過的消失');
 g.run("N.T2A.c=[{id:'T2A.2',l:'新加的選項',t:'q',once:1,stay:1,ok:{t:'z'}}].concat(N.T2A.c)");/* 換一個新陣列（選項清單的快取以陣列為準），等同原始碼裡多寫一個選項 */
 assert.deepEqual(vis(),['新加的選項','看看窗外'],'插在最前面之後：做過的還是同一個（以前記位置會變成新選項消失、舊的又出現）');
 // 快速翻拿了什麼：插入新選項後，繼續仔細翻仍扣掉快速翻拿走的
 g.run("N.T2B={L:'K',n:'測試',t:'測試',c:[{id:'T2B.0',l:'翻測試櫃',t:'sd',ok:{t:'x',r:{items:{water:1,bandage:2}}}}]};G.node='T2B';G.lv='K';G.players[0].items={}");
 await pick('翻測試櫃');g.run("G.node='T2B'");
 const took=J(g,'return Object.keys(G.players[0].items).filter(k=>G.players[0].items[k]>0)');assert.equal(took.length,1);
 g.run("N.T2B.c=[{id:'T2B.1',l:'先看看門口',t:'q',stay:1,ok:{t:'z'}}].concat(N.T2B.c)");
 await pick('繼續仔細翻測試櫃');
 assert.equal(g.run('G.players[0].items.water||0'),1);assert.equal(g.run('G.players[0].items.bandage||0'),2,'兩次加起來剛好是全部，沒有多拿');
 // 搜索點（單向路線）：選過的記代號
 g.run("G.rs={};G.node='T2B';const st=srSt('T2B');st.u['T2B.0']=1");
 assert.equal(g.run("searchChoices(N.T2B).filter(c=>c._deepOf==null&&!G.rs.T2B.u[chId(c)]).map(c=>c.l).join()"),'先看看門口');
});

test('讀舊存檔：用位置記的紀錄直接清掉（不轉換），新格式的保留',()=>{const g=setup();
 const r=J(g,`const s=JSON.parse(JSON.stringify(G));s.used={'A4|2':1,'Je15|0':1,'J2|500':1,'A4|A4.2':1,'Je~atm|atm.0':1,'K2|T.0+':1};s.sq={'A4|0':'water','K2|K2.1':'cloth'};
  s.rs={B1:{n:2,u:{0:1,3:1,'B1.1':1}}};const m=migrateG(s);return {used:Object.keys(m.used).sort(),sq:m.sq,rs:m.rs}`);
 assert.deepEqual(r.used,['A4|A4.2','Je~atm|atm.0','K2|T.0+']);
 assert.deepEqual(r.sq,{'K2|K2.1':'cloth'});
 assert.deepEqual(r.rs,{B1:{n:2,u:{'B1.1':1}}},'選過幾次（n）保留，只清用位置記的');
});

test('「做過了」的鑰匙：節點｜選項代號；隨機事件用事件代號，不用事件排第幾個',()=>{const g=setup();
 g.run("G.node='A4';G.lv='A';G.ev=null");assert.equal(g.run("usedKey(N.A4.c[2])"),'A4|A4.2');
 const e=g.run("EVPOOL.findIndex(e=>e.id==='atm')");g.run(`G.ev=${e}`);
 assert.equal(g.run("usedKey(EVPOOL[G.ev].c[0])"),'A4~atm|'+g.run('EVPOOL[G.ev].c[0].id'));
});

test('投票送出的是選項代號，房主換回自己清單上的位置',()=>{const g=setup();
 g.run("G.node='A4';G.lv='A';G.ev=null;G.phase='node';G.votes={};busy=false;globalThis.V=[];vote=(p,i)=>V.push(i)");
 const k=g.run('chId(choices()[3])');
 const m=J(g,'return voteMsg(3)');assert.equal(m.k,k);assert.equal(m.i,undefined,'不再送位置');
 g.run(`handle('p1',{a:'vote',k:${JSON.stringify(k)},s:G.stp})`);assert.deepEqual(J(g,'return V'),[3]);
 // 房主的清單如果多了一個（例如插在前面），還是投到同一個選項
 g.run("N.A4.c=[{id:'A4.x',l:'插進來的',t:'q',ok:{t:'x'}}].concat(N.A4.c);V.length=0");
 g.run(`handle('p1',{a:'vote',k:${JSON.stringify(k)},s:G.stp})`);assert.deepEqual(J(g,'return V'),[4]);
 g.run("V.length=0;handle('p1',{a:'vote',k:'不存在',s:G.stp})");assert.deepEqual(J(g,'return V'),[-1],'找不到的代號 → -1，vote 會略過');
});
