// 隨機事件固定代號（Claude 2026-12-02，技術債第 4 步刪除 PR（二），主人 2026-12-01 定案；比照第 2 步的選項代號測試 choice-ids.test.cjs）
// 存檔的 G.ev（現在抽到的事件）、G.evSeen（抽過的事件）記事件代號（EVPOOL 的 id），不記排第幾張。
// 1. EVPOOL 每張事件都要有代號、不能重複；新加的事件沒寫代號，這支測試就失敗。
// 2. 進事件格抽到的事件，G.ev、G.evSeen 存的是代號。
// 3. 在 EVPOOL 前面插一張、或刪掉一張事件，已經記下的事件還是對到同一張（以前記位置會錯位）。
// 4. 舊格式（數字）的 G.evSeen 讀檔時清掉（不轉換）；停在事件中途的舊格式存檔由 saveGone 擋下（tests/save-fixtures.test.cjs）。
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');
function setup(){const g=game();g.run("newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');G.node='Z0';G.lv='Z';G.ev=null;LOG=[];globalThis.FT_LOG=[];startFight=async s=>{FT_LOG.push(s);G.fight={foes:[]};G.phase='fight'};card=async()=>{};chapterCard=async()=>{};hazard=async()=>false;startCd=()=>{};reportEffects=()=>{};reportGround=()=>{};deathCheck=async()=>false;tickAll=async()=>true;FAST=1");return g}
const J=(g,code)=>JSON.parse(g.run(`JSON.stringify((()=>{${code}})())`));
// 代號規則：非空字串；不能是純數字（會和舊格式「第幾張」分不出來）；不能含「|」「~」（「做過了」的鑰匙用這兩個字分隔）
const CHECK="const idOk=x=>typeof x==='string'&&x.length>0&&!/^\\d+$/.test(x)&&!/[|~]/.test(x);const evIdProblems=list=>{const bad=[],seen=new Set();list.forEach((e,i)=>{const tag='EVPOOL 第 '+i+' 張（'+String(e.t||'').slice(0,12)+'）';if(!idOk(e.id))bad.push(tag+' 沒有代號或代號不合規則：'+JSON.stringify(e.id));else if(seen.has(e.id))bad.push(tag+' 代號重複：'+e.id);seen.add(e.id)});return bad};";

test('EVPOOL 每張事件都有代號，而且不重複',()=>{const g=setup();
 assert.deepEqual(J(g,`${CHECK}return evIdProblems(EVPOOL)`),[]);
 assert.ok(g.run('EVPOOL.length')>0);
});

test('新加的事件沒寫代號、代號重複或寫成數字，檢查會抓出來（確認上面那個檢查真的有效）',()=>{const g=setup();
 const r=J(g,`${CHECK}const a=evIdProblems(EVPOOL.concat([{t:'新事件沒寫代號',c:[]}]));const b=evIdProblems(EVPOOL.concat([{id:EVPOOL[0].id,t:'重複',c:[]}]));const c=evIdProblems(EVPOOL.concat([{id:'12',t:'數字',c:[]}]));const d=evIdProblems(EVPOOL.concat([{id:'a|b',t:'分隔字',c:[]}]));return [a.length,b.length,c.length,d.length,a[0]]`);
 assert.deepEqual(r.slice(0,4),[1,1,1,1]);assert.match(r[4],/沒有代號/);
});

test('進事件格抽到的事件：G.ev、G.evSeen 存事件代號，evCands 回傳代號（照 EVPOOL 的順序）',async()=>{const g=setup();
 g.run("G.flags.blackout=1;G.flags.yd2=1");
 for(let i=0;i<3;i++){await g.run("enterNode('Y1')");
  const r=J(g,"return {ev:G.ev,seen:G.evSeen,cur:curNode().id,t:curNode().t===evById(G.ev).t}");
  assert.equal(typeof r.ev,'string');assert.equal(r.cur,r.ev);assert.ok(r.seen.includes(r.ev));assert.ok(r.seen.every(x=>typeof x==='string'));assert.equal(r.t,true)}
 const c=J(g,"const ids=evCands({L:'Z'});return {ids,order:ids.map(id=>EVPOOL.findIndex(e=>e.id===id))}");
 assert.ok(c.ids.length>0&&c.ids.every(x=>typeof x==='string'));
 assert.deepEqual(c.order,[...c.order].sort((a,b)=>a-b),'照 EVPOOL 的順序');
});

test('在 EVPOOL 前面插一張、或刪掉前面一張：已經記下的事件、做過了的紀錄還是對到同一張',()=>{const g=setup();
 g.run("G.node='Z0';G.lv='Z';G.ev='atm';G.evSeen=['scooter','atm']");
 const before=J(g,"return {id:curNode().id,t:curNode().t,key:usedKey(curNode().c[0])}");
 g.run("EVPOOL.unshift({id:'__test_new',t:'新插的事件',c:[]})");
 assert.deepEqual(J(g,"return {id:curNode().id,t:curNode().t,key:usedKey(curNode().c[0])}"),before,'前面插一張');
 g.run("EVPOOL.splice(0,2)");
 assert.deepEqual(J(g,"return {id:curNode().id,t:curNode().t,key:usedKey(curNode().c[0])}"),before,'刪掉前面的');
 assert.deepEqual(J(g,"return evCands({L:'Z'}).filter(id=>G.evSeen.includes(id))"),J(g,"return EVPOOL.filter(e=>G.evSeen.includes(e.id)&&evCands({L:'Z'}).includes(e.id)).map(e=>e.id)"));
});

test('讀舊存檔：用「第幾張」記的 G.evSeen 清掉（不轉換），新格式的保留',()=>{const g=setup();
 const r=J(g,"const s=JSON.parse(JSON.stringify(G));s.evSeen=[18,'atm',0,'yh1a',23];const m=migrateG(s);return m.evSeen");
 assert.deepEqual(r,['atm','yh1a']);
});
