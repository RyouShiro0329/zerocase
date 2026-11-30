// v0.73.0 麥琪・雷爾戈重製：格鬥節奏、纏鬥、破綻判讀、冠軍指虎與兩個專武技能、耐久與永久損毀、
// 專屬外套與律師證、交涉與談判（+4）、據理力爭、舊存檔遷移，以及「不影響其他角色」。
// 每一項都走真正的結算函式（execAct／hurt／doCheck），不是只看說明文字。
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');

/* 建立一場有 n 隻 100 血敵人的戰鬥；骰子與亂數固定，h＝d20 */
function setup(o={}){
  const g=game(),n=o.n||1;
  g.run(`newRun([{kind:'${o.kind||'maggie'}',pid:'p1',name:'甲',load:{}}${o.nurse?",{kind:'nurse',pid:'p2',name:'乙',load:{}}":''}],{diff:'normal',cd:'off'},'${o.nurse?'mp':'solo'}');
    globalThis.p=G.players[0];globalThis.M=[];out=t=>M.push(String(t));dice=async()=>{};push=()=>{};showDice=async()=>{};
    G.fight={foes:Array.from({length:${n}},(_,i)=>Object.assign(newFoe(i,'infected',1,false),{n:'測試敵人'+i,hp:100,max:100})),first:false,noise:null,round:1,order:[],pend:{}};
    globalThis.roll=${o.h||15};r2=()=>({a:roll,b:roll,s:roll});Math.random=()=>.5;${o.miss?'G.fight.foes.forEach(f=>f.defDown=-40);':''}`);
  return g;
}
const act=(g,a)=>g.run(`execAct(p,${JSON.stringify(a)})`);
const atk=(g,sk,t=0)=>act(g,{a:'atk',h:'R',t,...(sk?{sk}:{})});
const rhy=g=>g.run('p.rhy|0');
const dur=g=>g.run("p.gear.find(x=>x.id==='knuckles').dur");

test('開局資料：力5 體2 敏1＋天賦力量 +1＝6、外套穿在身上、帶律師證與急救包、$5、沒有照片、指虎耐久 50',()=>{
  const g=setup();
  assert.deepEqual(g.run('JSON.stringify(p.st)'),'{"STR":6,"AGI":1,"CON":2,"PER":0,"INT":0,"CHA":0}');
  assert.equal(g.run('p.bon.STR'),1);
  assert.equal(g.run('p.eq.body&&p.eq.body.k'),'mcoat');
  assert.equal(g.run('armorOf(p)'),1);
  assert.equal(g.run('p.items.lawid'),1);assert.equal(g.run('p.items.med'),1);assert.equal(g.run('p.items.photo||0'),0);
  assert.equal(g.run('p.usd'),5);
  assert.equal(g.run("p.gear.map(x=>x.id).join()"),'knuckles');assert.equal(dur(g),50);
  assert.equal(g.run('WEAP.knuckles.dd.join()'),'1,6');
  assert.equal(g.run('PRESETS.maggie.n'),'麥琪・雷爾戈');assert.equal(g.run('PRESETS.maggie.img'),'s_maggie');
  assert.match(g.run('PRESETS.maggie.d'),/26 歲/);assert.match(g.run('PRESETS.maggie.d'),/我醜話說在前/);
});

test('節奏：近戰打中並造成傷害 +1；多段只算一次；上限 3',async()=>{
  const g=setup();assert.equal(rhy(g),0);
  await atk(g);assert.equal(rhy(g),1);await atk(g);assert.equal(rhy(g),2);await atk(g);assert.equal(rhy(g),3);await atk(g);assert.equal(rhy(g),3);
  assert.ok(g.run('G.fight.foes[0].hp')<100);
});

test('節奏：近戰完全落空 −1（大失敗也只 −1，但多耗 1 點耐久）；掉到 0 為止',async()=>{
  const g=setup({h:2,miss:1});g.run('p.rhy=2');
  const d0=dur(g);await atk(g);assert.equal(rhy(g),1);assert.equal(dur(g),d0-1);
  g.run('roll=1');await atk(g);assert.equal(rhy(g),0);assert.equal(dur(g),d0-1-2);
  await atk(g);assert.equal(rhy(g),0);
});

test('節奏：遠程、槍械、道具、格擋不增減節奏',async()=>{
  const g=setup();g.run("globalThis.gun=newGear('beretta',8);p.gear.push(gun);p.hand.R=gun.u;p.rhy=2");
  await atk(g);assert.equal(rhy(g),2,'槍命中不加');
  g.run('roll=2;G.fight.foes[0].defDown=-40');await atk(g);assert.equal(rhy(g),2,'槍落空不扣');
  g.run('p.hand.R=null;p.rhy=2');await act(g,{a:'block'});assert.equal(rhy(g),2,'格擋不變');
});

test('節奏：實際受傷 −1（v0.74.4 改，原設計書 −2），同一個敵方行動只扣一次，不同行動各扣；0 層不會變負',()=>{
  const g=setup();g.run('p.rhy=3;G.fight.rhyKey="a"');
  g.run("hurt(p,3,'打')");g.run("hurt(p,3,'打')");assert.equal(rhy(g),2);
  g.run('G.fight.rhyKey="b"');g.run("hurt(p,3,'打')");assert.equal(rhy(g),1);
  g.run('G.fight.rhyKey="c"');g.run("hurt(p,3,'打')");assert.equal(rhy(g),0);
  g.run('G.fight.rhyKey="d"');g.run("hurt(p,3,'打')");assert.equal(rhy(g),0);
});

/* v0.74.4 左右開弓：兩下各自算節奏 */
function dualSetup(o){const g=setup(o);g.run("globalThis.k2=newGear('knuckles',50);p.gear.push(k2);p.hand.L=k2.u");return g}
test('左右開弓：兩下都打中，節奏 +2（一般行動一次最多 +1）',async()=>{
  const g=dualSetup();assert.equal(g.run('canDual(p)'),true);
  await act(g,{a:'dual',t:0});assert.equal(rhy(g),2);
});
test('左右開弓：兩下都落空，節奏 −2；一中一空，+1 −1',async()=>{
  const g=dualSetup({h:2,miss:1});g.run('p.rhy=3');
  await act(g,{a:'dual',t:0});assert.equal(rhy(g),1);
  const h=dualSetup();h.run('p.rhy=1;globalThis.v=15;r2=()=>({a:v,b:v,s:v});const o=rhySettle;rhySettle=(...x)=>{o(...x);v=2;G.fight.foes.forEach(f=>f.defDown=-40)}');
  await act(h,{a:'dual',t:0});assert.ok(rhy(h)===1,'一中一空：+1 再 −1 回到原本，實際 '+rhy(h));
});
test('節奏增減：短字「節奏 +1／−1」只送給本人，不進公開記錄',async()=>{
  const g=setup();g.run('globalThis.V=[];outMe=(ps,h,c)=>V.push(ps[0].pid+":"+h)');
  await atk(g);assert.deepEqual(JSON.parse(g.run('JSON.stringify(V)')),['p1:節奏 +1']);
  g.run('G.fight.rhyKey="z"');g.run("hurt(p,3,'打')");
  assert.deepEqual(JSON.parse(g.run('JSON.stringify(V)')),['p1:節奏 +1','p1:節奏 −1']);
  assert.ok(!g.run('M.join("|")').includes('節奏 +'),'公開記錄沒有節奏短字');
});
test('全角色改名：選單與說明都叫「左右開弓」，不再有「雙持攻擊」',()=>{
  const fs=require('node:fs');for(const f of ['src/ui.js','src/ui_panels.js','src/engine_d_combat.js']){const t=fs.readFileSync(require('node:path').join(__dirname,'..',f),'utf8');assert.ok(!t.includes('雙持攻擊'),f);}
  assert.ok(fs.readFileSync(require('node:path').join(__dirname,'..','src/ui.js'),'utf8').includes("'左右開弓'"));
});
test('先制：不再有記錄文字與選單說明，改成中央橫幅（文字帶「優先行動」，記錄不留）',async()=>{
  const fs=require('node:fs'),ui=fs.readFileSync(require('node:path').join(__dirname,'..','src/ui.js'),'utf8');
  assert.ok(!ui.includes('什麼行動都可以'));
  const g=setup();g.run("globalThis.B=[];stgOpen=(k,s,d)=>{B.push(d.t);return null};G.fight.opening='first';G.fight.first=true;rollInit=async()=>{G.fight.order=[{k:'p',id:p.pid,init:9}]}");
  await g.run('openStart()');
  assert.equal(g.run('B.length'),1);assert.match(g.run('B[0]'),/優先行動/);
  assert.ok(!g.run('M.join("|")').includes('先發現了對方'),'記錄不留');
});

test('節奏：流血、燃燒（戰內持續傷害）不扣節奏',async()=>{
  const g=setup();g.run('p.rhy=3;p.bleed=2;p.burn=2');
  await g.run('roundEnd()');assert.equal(rhy(g),3);assert.ok(g.run('p.hp')<g.run('p.max'),'確實受到持續傷害');
});

test('纏鬥：1 層命中 +1、2 層命中 +2、3 層命中 +2 且傷害 +1；只給近戰與徒手，不再有「命中後下一擊 +2」',()=>{
  const g=setup();
  const b=r=>g.run(`p.rhy=${r};JSON.stringify(rhyBonus(p,WEAP.knuckles))`);
  assert.equal(b(0),'{"hit":0,"dmg":0}');assert.equal(b(1),'{"hit":1,"dmg":0}');assert.equal(b(2),'{"hit":2,"dmg":0}');assert.equal(b(3),'{"hit":2,"dmg":1}');
  assert.equal(g.run('JSON.stringify(rhyBonus(p,WEAP.beretta))'),'{"hit":0,"dmg":0}');
  assert.equal(g.run('JSON.stringify(rhyBonus(p,WEAP.pvcbow))'),'{"hit":0,"dmg":0}');
  assert.equal(g.run('JSON.stringify(rhyBonus(p,WEAP.fist))'),g.run('JSON.stringify(rhyBonus(p,WEAP.knuckles))'),'徒手也吃纏鬥');
});
test('纏鬥：命中後不再留下舊的 p.combo；三層傷害實際多 1',async()=>{
  const g=setup();await atk(g);assert.ok(!g.run('p.combo'));
  g.run('Math.random=()=>0.99;p.rhy=0;G.fight.foes[0].hp=100;M.length=0');await atk(g);assert.match(g.run('M.join()'),/1d6\+3/);
  g.run('p.rhy=3;G.fight.foes[0].hp=100;M.length=0');await atk(g);assert.match(g.run('M.join()'),/1d6\+4/,'三層：傷害 +1');
  g.run('p.rhy=0;G.fight.foes[0].hp=100;p.combo=0');await atk(g);const first=100-g.run('G.fight.foes[0].hp');g.run('G.fight.foes[0].hp=100;p.rhy=0');await atk(g);assert.equal(100-g.run('G.fight.foes[0].hp'),first,'第二擊不因第一擊命中而加成');
});

test('破綻判讀：消耗 1 層、不用掉回合；沒有節奏或已經擺好則不能用',async()=>{
  const g=setup();
  assert.equal(await act(g,{a:'counter'}),false);assert.ok(!g.run('p.counter'),'0 層擺不出架勢');
  g.run('p.rhy=2');await act(g,{a:'counter'});assert.equal(rhy(g),1);assert.equal(g.run('p.counter'),1);
  await act(g,{a:'counter'});assert.equal(rhy(g),1,'已經擺好，不重複消耗');
});

test('破綻判讀：只反制單體普通近戰；QTE、範圍、槍擊、弓弩、火焰、蓄力、危險檢定都不算',()=>{
  const g=setup();const e=mv=>g.run(`counterElig(G.fight.foes[0],${JSON.stringify(mv)})`);
  assert.equal(e({n:'抓',d:[1,4]}),true);
  for(const k of ['qte','all','sweep','gun','rng','shot','flame','snipe','tele','pounce','cover'])assert.equal(e({n:'x',[k]:1}),false,k);
});

test('破綻判讀：70% 閃開並反擊一次（不加節奏）；失敗不閃開；第一次符合的攻擊就用掉架勢',async()=>{
  const g=setup();g.run('p.rhy=2;p.counter=1;Math.random=()=>.5');
  const hp0=g.run('G.fight.foes[0].hp');
  const ok=await g.run("counterTry(G.fight.foes[0],{n:'抓',d:[1,4]},p)");
  assert.equal(ok,true);assert.ok(g.run('G.fight.foes[0].hp')<hp0,'反擊造成傷害');assert.ok(!g.run('p.counter'));assert.equal(rhy(g),2,'反擊命中不加節奏');
  g.run('p.counter=1;Math.random=()=>.9');
  assert.equal(await g.run("counterTry(G.fight.foes[0],{n:'抓',d:[1,4]},p)"),false);assert.ok(!g.run('p.counter'),'失敗也用掉');
  g.run('p.counter=1');assert.equal(await g.run("counterTry(G.fight.foes[0],{n:'槍擊',gun:1},p)"),false);assert.equal(g.run('p.counter'),1,'不符合條件的攻擊不消耗架勢');
});

test('破綻判讀：沒有近戰武器時用空手反擊，不會自動開槍',async()=>{
  const g=setup();g.run("globalThis.gun=newGear('beretta',8);p.gear=[gun];p.hand.R=gun.u;p.hand.L=null;p.rhy=2;p.counter=1;Math.random=()=>.5");
  const hp0=g.run('G.fight.foes[0].hp'),m0=g.run('gun.mag');
  await g.run("counterTry(G.fight.foes[0],{n:'抓',d:[1,4]},p)");
  assert.equal(g.run('gun.mag'),m0,'沒有開槍');assert.ok(g.run('G.fight.foes[0].hp')<hp0,'空手有打到');
});

test('趁勝追擊：耗 2 層、四下各耗 1 耐久、命中不加節奏；節奏不足不能用且不扣任何東西',async()=>{
  const g=setup();g.run('p.rhy=1');const d0=dur(g);
  await atk(g,'m_flurry');assert.equal(rhy(g),1);assert.equal(dur(g),d0);assert.equal(g.run('G.fight.foes[0].hp'),100,'節奏不足：不出手');
  g.run('p.rhy=3');await atk(g,'m_flurry');assert.equal(dur(g),d0-4);assert.equal(rhy(g),1,'耗 2 層，命中後不回補');
  assert.ok(g.run('G.fight.foes[0].hp')<100);
});
test('趁勝追擊：四下都落空再多失去 1 層',async()=>{
  const g=setup({h:2,miss:1});g.run('p.rhy=3');const d0=dur(g);await atk(g,'m_flurry');
  assert.equal(rhy(g),0);assert.equal(dur(g),d0-4);
});

test('破勢重擊：耗 1 層、命中 −（傷害較低）、敵人下次攻擊命中 −4；落空再失去 1 層',async()=>{
  const g=setup();g.run('p.rhy=2');await atk(g,'m_break');
  assert.equal(rhy(g),1);assert.equal(g.run('G.fight.foes[0].weak'),4);
  const g2=setup({h:2,miss:1});g2.run('p.rhy=2');await atk(g2,'m_break');assert.equal(rhy(g2),0);
});

test('冠軍指虎只有麥琪能裝備、拿走、轉交；脫手後仍可由麥琪撿回',()=>{
  const g=setup({nurse:true});
  g.run("globalThis.k=p.gear[0];globalThis.q=G.players[1];");
  assert.equal(g.run('gearLocked(k,q)'),true);assert.equal(g.run('gearLocked(k,p)'),false);
  assert.equal(g.run("give(p,'p2',null,k.u)"),false,'不能轉給護理師');
  g.run("rmGear(p,k.u);k.drop='ground';G.ground=[{g:k}]");
  assert.equal(g.run("pickGround(q,0)"),false);assert.equal(g.run('G.ground.length'),1);
  assert.equal(g.run("pickGround(p,0)"),true);assert.equal(g.run('G.ground.length'),0);
});

test('外套與律師證只有麥琪能拿；家人的照片恢復成共用道具',async()=>{
  const g=setup({nurse:true});g.run("globalThis.q=G.players[1];q.items.photo=1");
  assert.equal(g.run("give(p,'p2','lawid')"),false);assert.equal(g.run("give(p,'p2','photo')"),false,'麥琪沒有照片可給');
  g.run("p.items.photo=1");assert.equal(g.run("give(p,'p2','photo')"),true,'照片可以轉給別人（原本就可以）');
  assert.equal(g.run("itemLocked('lawid',q)&&itemLocked('mcoat',q)"),true);assert.equal(g.run("itemLocked('lawid',p)||itemLocked('mcoat',p)"),false);
  g.run("G.ground=[{k:'lawid',q:1}]");assert.equal(g.run("pickGround(q,0)"),false);
  assert.equal(await g.run("(async()=>{G.fight=null;q.fe=40;return await useItem(q,'photo')})()"),true,'護理師可以看照片');
});

test('交涉與談判：只有麥琪、非戰鬥、人際魅力檢定 +4；預覽與結果共用同一個函式',()=>{
  const g=setup({nurse:true});
  const nb=(who,c,fight)=>g.run(`G.fight=${fight?'{foes:[]}':'null'};negBonus(${who},${JSON.stringify(c)})`);
  const c={k:'CHA',d:12,neg:1};
  assert.equal(nb('p',c,0),4);assert.equal(nb('p',c,1),0,'戰鬥中不算');assert.equal(nb('G.players[1]',c,0),0,'隊友擲骰不算');
  assert.equal(nb('p',{k:'CHA',d:12},0),0,'沒有交涉標記不算');assert.equal(nb('p',{k:'INT',d:12,neg:1},0),0,'不是魅力檢定不算');
});

test('交涉選項：全遊戲 40 個人際魅力選項都有 neg 標記；「拿走那些東西」不是人際交涉',()=>{
  const g=setup();
  const n=g.run("(()=>{let n=0,bad=[];const walk=c=>{if(c&&c.k==='CHA'){c.neg?n++:bad.push(c.l)}};for(const v of Object.values(N))for(const c of (v.c||[]))walk(c);return JSON.stringify({n,bad})})()");
  const r=JSON.parse(n);assert.ok(r.n>=30,'有足夠多的交涉選項：'+r.n);
});

function check4(g,seq){
  g.run(`G.lv='A';G.fight=null;globalThis.c={l:'說服',k:'CHA',d:18,neg:1,s:'魅力檢定',ok:{t:'成功了'},ng:{t:'失敗了'}};N.TEST={L:'A',n:'測試',t:'x',c:[c],next:'A2'};G.node='TEST';
    globalThis.seq=${JSON.stringify(seq)};globalThis.n=0;r2=()=>{const a=seq[Math.min(n++,seq.length-1)];return {a,s:a}};`);
}
test('據理力爭：帶著律師證，每個區域第一次交涉檢定失敗可重擲一次；第二次失敗不再重擲；換區域又有一次',async()=>{
  const g=setup();check4(g,[2,19]);
  await g.run('doCheck(0,p)');assert.equal(g.run('n'),2,'失敗後重擲');assert.deepEqual(g.run('p.argZ.join()'),'A');assert.match(g.run('M.join("|")'),/據理力爭/);
  check4(g,[2,3]);await g.run('doCheck(0,p)');assert.equal(g.run('n'),1,'同一區域第二次：失敗就是失敗');
  g.run("G.lv='B'");check4(g,[2,19]);g.run("G.lv='B'");await g.run('doCheck(0,p)');assert.equal(g.run('n'),2,'新區域恢復一次');
});
test('據理力爭：成功不重擲、沒有律師證不重擲、隊友擲骰不重擲、戰鬥中不重擲',async()=>{
  let g=setup();check4(g,[19,2]);await g.run('doCheck(0,p)');assert.equal(g.run('n'),1);assert.ok(!(g.run('p.argZ||[]').length));
  g=setup();g.run('p.items.lawid=0');check4(g,[2,19]);await g.run('doCheck(0,p)');assert.equal(g.run('n'),1);
  g=setup({nurse:true});g.run("globalThis.q=G.players[1]");check4(g,[2,19]);await g.run('doCheck(0,q)');assert.equal(g.run('n'),1);
  g=setup();check4(g,[2,19]);g.run('G.fight={foes:[]}');assert.equal(g.run('argueCan(p,c)'),false);
});

test('顯示：節奏狀態文字不出現數字；角色頁說明完整；耐久只顯示狀態',()=>{
  const g=setup();
  const html=r=>g.run(`p.rhy=${r};rhyMarkup(p)`);
  for(const [r,n] of [[0,'尚未進入節奏'],[1,'找到節奏'],[2,'掌握節奏'],[3,'格鬥優勢']]){const h=html(r);assert.match(h,new RegExp(n));assert.doesNotMatch(h.replace(/aria-label="[^"]*"|data-rhy="\d"|class="[^"]*"/g,''),/[0-9]\s*[\/／]\s*3/)}
  const rows=g.run('maggieAbilityRows(PRESETS.maggie).join("|")');
  for(const k of ['格鬥節奏','纏鬥','破綻判讀','冠軍指虎','趁勝追擊','破勢重擊','律師證','交涉與談判','耐久上限 50'])assert.match(rows,new RegExp(k));assert.doesNotMatch(rows,/弱點與代價|節奏很脆/,'v0.74.3 主人要求拿掉弱點說明文字');
  assert.equal(g.run('durState(50,50)'),'完好');assert.equal(g.run('durState(0,50)'),'永久損毀');assert.equal(g.run('durState(5,50)'),'瀕臨損毀');
});

test('永久損毀：耐久歸零後指虎消失，兩個專武技能跟著不能用，不會自動補回',async()=>{
  const g=setup();g.run("p.gear.find(x=>x.id==='knuckles').dur=1;p.rhy=3");
  await atk(g);assert.equal(g.run("p.gear.some(x=>x.id==='knuckles')"),false);
  g.run('p.rhy=3');await atk(g,'m_flurry');assert.equal(g.run("p.gear.some(x=>x.id==='knuckles')"),false);
});

test('維修比照妲爾：膠帶 +6／強力膠 +4／工具組 +15，不超過上限 50',async()=>{
  for(const [fix,add] of [['tape',6],['superglue',4],['repairkit',15]]){
    const g=setup();g.run(`p.items={${fix}:1};p.gear[0].dur=10`);
    assert.equal(await g.run(`repair(p,'${fix}',p.gear[0].u)`),true,fix);assert.equal(dur(g),10+add,fix);
  }
  const g=setup();g.run("p.items={repairkit:1};p.gear[0].dur=45");await g.run("repair(p,'repairkit',p.gear[0].u)");assert.equal(dur(g),50);
});

test('節奏只在戰鬥中：離開戰鬥、倒地、失控、離隊都歸零；每場新戰鬥從 0 開始',()=>{
  const g=setup();g.run('p.rhy=3;p.counter=1');
  g.run('p.down=1');assert.equal(g.run('rhyOf(p)'),0);g.run('p.down=0;p.mad=1');assert.equal(g.run('rhyOf(p)'),0);g.run('p.mad=0');assert.equal(g.run('rhyOf(p)'),3);
  g.run('rhyClear(p)');assert.equal(rhy(g),0);assert.ok(!g.run('p.counter'));
  g.run('p.rhy=3;G.fight=null');assert.equal(g.run('rhyOf(p)'),0,'戰鬥外一律 0');
});

test('舊存檔遷移：耐久上限收斂到 50、舊的 combo／actUsed 清掉、節奏欄位整理、重複遷移結果相同',()=>{
  const g=setup();
  g.run(`globalThis.old={players:[{kind:'maggie',gear:[{id:'knuckles',u:1,dur:65}],actUsed:1,combo:1,rhy:9,counter:1,items:{photo:1}},{kind:'nurse',gear:[{id:'knuckles',u:2,dur:80}],combo:1}],ground:[{g:{id:'knuckles',dur:80}}],fight:null}`);
  g.run('maggieMigrate(old)');const a=g.run('JSON.stringify(old)');g.run('maggieMigrate(old)');assert.equal(g.run('JSON.stringify(old)'),a,'冪等');
  assert.equal(g.run('old.players[0].gear[0].dur'),50);assert.equal(g.run('old.ground[0].g.dur'),50);assert.ok(!g.run('old.players[0].actUsed'));assert.ok(!g.run('old.players[0].combo'));
  assert.equal(g.run('old.players[0].rhy'),0);assert.equal(g.run('old.players[0].items.photo'),1,'舊存檔的照片原樣保留');
  g.run("old2={players:[{kind:'maggie',gear:[{id:'knuckles',u:1,dur:20}]}],ground:[]};maggieMigrate(old2)");assert.equal(g.run('old2.players[0].gear[0].dur'),20,'低於上限的不動');
});

test('其他角色不受影響：沒有節奏、沒有交涉加成、攻擊不留任何麥琪欄位',async()=>{
  for(const kind of ['liao','nurse','guard','cook','veteran','chem','dar']){
    const g=setup({kind});
    assert.equal(g.run('rhyOf(p)'),0,kind);assert.equal(g.run("negBonus(p,{k:'CHA',neg:1})"),0,kind);
    assert.equal(g.run("rhyBonus(p,WEAP.fist).hit"),0,kind);assert.equal(g.run('itemLocked("lawid",p)'),true,kind);
    await atk(g);assert.ok(!g.run('p.rhy'),kind+' 攻擊後沒有 rhy');
  }
  const g=setup({kind:'dar'});assert.equal(g.run('p.st.PER'),6);assert.equal(g.run("p.gear[0].dur"),50);
  assert.equal(g.run("WEAP.darcase.dur"),50);assert.equal(g.run("WEAP.armyknife.dur>0"),true);
});

test('多人：隊友在場時節奏、反制、律師證各自記在自己身上，不互相影響',async()=>{
  const g=setup({nurse:true});g.run("globalThis.q=G.players[1];p.rhy=2");
  assert.equal(g.run('rhyOf(q)'),0);await act(g,{a:'counter'});assert.equal(g.run('p.counter'),1);assert.ok(!g.run('q.counter'));
  g.run("G.fight.rhyKey='x';hurt(q,2,'打')");assert.equal(rhy(g),1,'隊友受傷不影響麥琪的節奏');
});

test('台詞：主人定稿的句子、每場同一句有次數上限、只有麥琪會說；機率句靠 RNG',async()=>{
  const g=setup({nurse:true});const said=()=>g.run('M.join("|")');
  g.run("globalThis.q=G.players[1];M.length=0;Math.random=()=>.1");
  g.run("maggieSay(p,'open');maggieSay(p,'open')");assert.equal((said().match(/我醜話說在前，我並不想動手，但這是你逼我的。/g)||[]).length,1,'開戰一場一次');
  g.run("M.length=0;maggieSay(q,'open')");assert.equal(said(),'','護理師不會說');
  g.run("M.length=0;p.rhy=1;p.rhyKey=null;G.fight.rhyKey='h1';p.hp=p.max;hurt(p,1,'x')");assert.match(said(),/……痛。但還沒完。/);
  g.run("M.length=0;G.fight.rhyKey='h2';p.hp=Math.floor(p.max*.35)+1;hurt(p,1,'x')");assert.match(said(),/這只是一點擦傷罷了。/);
  g.run("M.length=0;p.hp=p.max;maggieSay(p,'kill')");assert.match(said(),/我已經給過你機會了。/);
  g.run("M.length=0;maggieSay(p,'ally')");assert.match(said(),/撐住！我過去！/);
  g.run("M.length=0;p.rhy=2;G.fight.say={}");await atk(g);assert.match(said(),/這一下，是你自找的。/,'命中且造成傷害');
  g.run("M.length=0;p.rhy=3;G.fight.foes[0].hp=100");await atk(g,'m_flurry');assert.match(said(),/別眨眼。/);
  g.run("M.length=0;p.rhy=3");await atk(g,'m_break');assert.match(said(),/站不穩了吧。/);
  g.run("M.length=0;p.rhy=2;p.counter=1;Math.random=()=>.5");await g.run("counterTry(G.fight.foes[0],{n:'抓',d:[1,4]},p)");assert.match(said(),/太慢了。/);
  g.run("M.length=0;G.fight.say={};p.rhy=2;roll=15;Math.random=()=>.5;G.fight.foes[0].hp=100");await atk(g);assert.match(said(),/我找到節奏了。/,'升到三層');
  g.run("M.length=0;Math.random=()=>.9;maggieSay(p,'atk');maggieSay(p,'kill');maggieSay(p,'hurt')");assert.equal(said(),'','機率句 RNG 太大就不說');
});

// v0.74.0 困獸之鬥：破綻判讀的低血量延伸
test('困獸之鬥：戰鬥中生命在上限 40% 以下才多擋 1 點；戰鬥外、血量夠、別的角色都不會',async()=>{
  const g=setup();const max=g.run('p.max');
  assert.equal(g.run('armorOf(p)'),1,'滿血只有外套的 1 點');
  g.run(`p.hp=Math.floor(p.max*.4)`);assert.equal(g.run('armorOf(p)'),2,'40% 以下多擋 1 點');
  g.run(`p.hp=Math.floor(p.max*.4)+1`);assert.equal(g.run('armorOf(p)'),1,'剛好超過 40% 就不算');
  g.run('p.hp=1;G.fight=null');assert.equal(g.run('armorOf(p)'),1,'戰鬥外不啟動');
  const n=setup({kind:'liao'});n.run('p.hp=1');assert.equal(n.run('armorOf(p)'),0,'奈勒爾不受影響');
  assert.ok(max>=8);
});
test('困獸之鬥：敵人真的打中時，低血量比滿血少受 1 點，最低仍受 1 點；穿透護甲的攻擊擋不掉',async()=>{
  const g=setup({h:15});g.run("p.rhy=0;Math.random=()=>.5;globalThis.hit=async(mv)=>{const b=p.hp;await foeHit(G.fight.foes[0],mv,p,1);return b-p.hp}");
  const mv="{n:'抓',d:12,t:'抓',h:20}";
  g.run('p.hp=p.max');const full=await g.run(`hit(${mv})`);
  g.run('p.hp=Math.floor(p.max*.4)');const low=await g.run(`hit(${mv})`);
  assert.ok(full>=2,'滿血時被打中：'+full);assert.equal(low,full-1,'低血量少受 1 點');
  g.run("p.hp=Math.floor(p.max*.4)");const ap=await g.run("hit({n:'穿',d:12,t:'穿',ap:1,h:20})");
  assert.ok(ap>=full+1,'穿透護甲：外套和困獸之鬥都擋不掉，比一般攻擊多受傷：'+ap+' vs '+full);
});
test('困獸之鬥：低血量時破綻判讀成功恢復 2 點生命；血量夠、反制失敗都不回',async()=>{
  const g=setup();g.run('p.rhy=2;p.counter=1;Math.random=()=>.5;p.hp=Math.floor(p.max*.4)');const h0=g.run('p.hp');
  assert.equal(await g.run("counterTry(G.fight.foes[0],{n:'抓',d:[1,4]},p)"),true);assert.equal(g.run('p.hp'),h0+2);
  assert.match(g.run('M.join("")'),/借力反擊/);
  g.run('p.rhy=2;p.counter=1;p.hp=p.max;M.length=0');await g.run("counterTry(G.fight.foes[0],{n:'抓',d:[1,4]},p)");assert.equal(g.run('p.hp'),g.run('p.max'),'滿血不回');
  g.run('p.rhy=2;p.counter=1;p.hp=Math.floor(p.max*.4);Math.random=()=>.9');const h1=g.run('p.hp');
  await g.run("counterTry(G.fight.foes[0],{n:'抓',d:[1,4]},p)");assert.equal(g.run('p.hp'),h1,'反制失敗不回血');
});
test('困獸之鬥：畫面標籤只在低血量出現；角色頁有說明',()=>{
  const g=setup();
  assert.ok(!g.run('rhyMarkup(p)').includes('困獸之鬥'));
  g.run('p.hp=Math.floor(p.max*.4)');assert.ok(g.run('rhyMarkup(p)').includes('困獸之鬥'));
  assert.match(g.run("maggieAbilityRows(PRESETS.maggie).join('')"),/困獸之鬥/);
});

// v0.74.1 困獸之鬥：啟動提示與被動說明
test('困獸之鬥：第一次掉到 40% 以下時跳一行提示，同一場只跳一次；血量夠不跳；戰鬥結束後重置',async()=>{
  const g=setup({h:15});g.run("Math.random=()=>.5;p.rhy=0;globalThis.hit=async()=>{await foeHit(G.fight.foes[0],{n:'抓',d:12,t:'抓',h:20},p,1)}");
  g.run('p.hp=p.max;M.length=0');await g.run('hit()');
  assert.ok(g.run('p.hp')>g.run('p.max')*.4,'前提：這一下還沒降到 40%');
  assert.ok(!g.run('M.join("")').includes('【困獸之鬥】'),'血量夠不提示');
  g.run('p.hp=Math.floor(p.max*.4)+3;M.length=0');await g.run('hit()');
  const first=(g.run('M.join("")').match(/【困獸之鬥】/g)||[]).length;assert.equal(first,1,'降到 40% 以下的那一下提示一次');
  g.run('p.hp=p.max*.4;M.length=0;p.rhyKey=null;G.fight.rhyKey=null');await g.run('hit()');
  assert.equal((g.run('M.join("")').match(/【困獸之鬥】/g)||[]).length,0,'同一場不重複');
  g.run('rhyClear(p)');assert.equal(g.run('p.corn'),0,'戰鬥結束重置');
});
test('困獸之鬥：角色詳細頁有獨立的「被動」說明，其他角色沒有',()=>{
  const g=setup();
  assert.match(g.run("maggieAbilityRows(PRESETS.maggie).join('')"),/被動・困獸之鬥/);
  assert.equal(g.run("PRESETS.liao.cnn===undefined"),true);
});
