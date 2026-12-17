// 醫院 PR 3（Claude 2026-12-17，HANDOFF T-003）：三樓・一般內科病房（新寫）＋西側樓梯間撤出點
// 主人定案：docs/DESIGN.md「醫院情境探索與撤出點」（2026-12-12）；三樓的白目點＝315 發燒集中的六人房、三樓一定要穿過、不加環境規則（2026-12-17）。
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');
function setup(){const g=game();g.run("newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');G.node='Z0';G.lv='Z';G.ev=null;LOG=[];globalThis.FT_LOG=[];startFight=async s=>{FT_LOG.push(s);G.fight={foes:[]};G.phase='fight'};card=async()=>{};chapterCard=async()=>{};hazard=async()=>false;startCd=()=>{};reportEffects=()=>{};reportGround=()=>{};deathCheck=async()=>false;tickAll=async()=>true;qte=async()=>true;check=async()=>({ok:true});FAST=1");return g}
const labels=g=>JSON.parse(g.run('JSON.stringify(choices().filter(visible).map(c=>c.l))'));
const J=(g,s)=>JSON.parse(g.run('JSON.stringify('+s+')'));
// 挑一個選項，照指定的結果（tb 的第幾列，或 ok／ng）套用
async function pick(g,l,res){g.run('G.alarm=0;G.ground=[]');const i=g.run(`choices().findIndex(c=>c.l===${JSON.stringify(l)}&&visible(c))`);assert.ok(i>=0,`${g.run('G.node')} 找不到選項：${l}（${labels(g).join('、')}）`);
 const r=res==null?'c.tb?c.tb.find(r=>r.g!=="bad"&&!r.need)||c.tb[0]:c.ok':typeof res==='number'?`c.tb[${res}]`:`c.${res}`;
 await g.run(`(async()=>{const c=choices()[${i}];await applyRes(c,${r},G.players[0],false)})()`);if(g.run("G.phase==='gw'&&G.ground.length===0"))await g.run("groundGo(P('p1'))")}
const FIX=['OT0','OT1','OT2','OT3','OT4','OTi','OT5','OT7','OT6','OTS'];
const NEW=()=>FIX.filter(id=>id!=='OTS').concat(['OTw','OTS','OTC','OTx','OTrt']);

test('三樓是選擇卡地點：路線表照地理排（主樓梯平台→東側走廊→護理站→病房區深處與 315→交誼廳→西側樓梯間），固定的卡一定在、順序不變；牌庫只抽自己那一段的卡；不加環境規則',()=>{const g=setup();
 assert.equal(g.run("isV2('OT')"),true);assert.deepEqual(J(g,'ROUTE.OT.seq'),['OT0','OTN','OTS']);assert.equal(g.run("alZ('OT')"),'hospital','和醫院其他樓層共用一個警戒區域');
 assert.equal(g.run("ROUTE.OT.am||1"),1,'三樓沒有聲音的規則（主人 2026-12-17：不加環境規則）');assert.ok(!g.run('LV.OT.rule'),'三樓沒有環境提示行');
 const plans=J(g,"Array.from({length:40},(_,s)=>XPL.OT.plan(subRng(seedKey(s,'xplan','OT')),{}))");const counts=new Set();
 for(const q of plans){const pos=FIX.map(id=>q.indexOf(id));assert.ok(pos.every(p=>p>=0),'固定的卡都在：'+q.join(','));assert.deepEqual([...pos].sort((a,b)=>a-b),pos,'固定的卡順序不變：'+q.join(','));
  assert.deepEqual(q.filter(t=>t[0]==='@'),['@a','@n','@w','@d'],'段落照地理');assert.ok(q.indexOf('OT0')===1,'主樓梯平台是第一張');
  assert.ok(q.indexOf('OT3')>q.indexOf('OT2')&&q.indexOf('OT3')<q.indexOf('@w'),'護理長辦公室在護理站那一段的最後');
  assert.ok(q.indexOf('OT4')<q.indexOf('OTi'),'送餐車（線索）在 315 前面');
  assert.ok(q.indexOf('?OTw')>q.indexOf('OT5')&&q.indexOf('?OTw')<q.indexOf('OT7'),'被吵醒的病人在交誼廳之後、窗邊之前');
  const r=q.filter(t=>t==='R').length;assert.ok(r>=6&&r<=9,'每局抽 6～9 張牌庫：'+r);counts.add(q.join(','));assert.equal(q.at(-1),'OTS','最後一張是西側樓梯間')}
 assert.ok(counts.size>=10,'每局的路線表不一樣');
 const deck=J(g,"dkList('OT').map(id=>[id,[].concat(N[id].seg)])");assert.equal(deck.length,12);
 for(const [id,seg] of deck)for(const x of seg)assert.ok(['a','n','w','d'].includes(x),id+' 的段落 '+x);
 for(const s of ['a','n','w','d'])assert.ok(deck.filter(([,seg])=>seg.includes(s)).length>=3,'段落 '+s+' 至少 3 張可抽');
 g.run("G.lv='OT';G.xp=null;xpSt('OT')");for(const seg of ['a','n','w','d']){g.run("G.xp.seen=[]");for(let k=0;k<6;k++){g.run('G.xp.k='+k);const id=g.run(`xpDraw('${seg}')`);if(id)assert.ok(J(g,`[].concat(N['${id}'].seg)`).includes(seg),id+' 不屬於 '+seg)}}
});

test('三樓一定要穿過：二樓的主樓梯、C 梯、電梯往上都先到三樓主樓梯平台；平台沒有往上的路（ARC 的鐵柵門），電梯到不了四樓',async()=>{
 const at=(f,n)=>{const g=setup();g.run(`G.node='${n||'OSS'}';G.lv='OS';G.route=['O','OS'];G.flags=Object.assign({hst2:1,hpw:0},${JSON.stringify(f)})`);return g};
 let g=at({hsa2o:1});await pick(g,'上三樓');assert.equal(g.run('G.node'),'OT0');assert.equal(g.run('G.lv'),'OT');assert.equal(g.run('N.OT0.tx()'),'');
 g=at({hsa2b:1,hpw:1});await pick(g,'搭電梯上三樓');assert.equal(g.run('G.node'),'OT0');assert.match(g.run('N.OT0.tx()'),/4 West　限 ARC 授權/,'電梯按不了 4');
 g=at({hsa2d:1,hsb2o:1});await pick(g,'從加護病房後面繞到逃生梯');await pick(g,'從 C 梯上樓');assert.equal(g.run('G.node'),'OT0');assert.match(g.run('N.OT0.tx()'),/C 梯往上那一段/,'從 C 梯上來的也被鐵柵門擋住');
 // 二樓所有往上的選項都到三樓，沒有直接到四樓的
 const ups=J(g,"[...N.OSS.c,...N.OSC.c].map(c=>c.go||(c.ok&&c.ok.go)).filter(x=>x&&!['OSx','OSS','OSC','O3'].includes(x))");assert.ok(ups.length>=5);for(const x of ups)assert.equal(x,'OT0');
 assert.match(g.run('N.OT0.t'),/鐵柵門/);assert.match(g.run('N.OT0.t'),/請走西側樓梯/);
 const out=J(g,"N.OT0.c.map(c=>c.go||(c.ok&&c.ok.go)||null)");assert.deepEqual(out,[null,null,null],'平台的選項都往三樓裡面走');
 // 整個三樓只有西側樓梯間、D 梯、撤出、回來那幾張通往別的樓層
 const leave=J(g,"Object.keys(N).filter(k=>N[k].L==='OT').flatMap(k=>N[k].c.flatMap(c=>[c.go,c.ok&&c.ok.go,c.ng&&c.ng.go,...(c.tb||[]).map(r=>r.go)].filter(x=>x&&N[x]&&N[x].L!=='OT').map(x=>k+'→'+x)))");
 for(const x of leave)assert.match(x,/^(OTS|OTC|OTx|OTrt)→(O2|O3|Z0)$/,x);
});

test('牌庫與新卡：每張 3～5 個選項、都有固定代號；牌庫每個選項都有代價；選項小字只寫需要什麼、檢定能力',()=>{const g=setup();
 for(const id of J(g,"dkList('OT')").concat(NEW())){const cs=J(g,`N['${id}'].c.map(c=>({id:c.id,s:c.s||'',l:c.l,tb:c.tb?c.tb.map(r=>r.g):null,k:c.k||null,ng:!!c.ng}))`);
  assert.ok(cs.length>=3&&cs.length<=6,id+' 有 '+cs.length+' 個選項');
  for(const c of cs){assert.match(c.id,new RegExp('^'+id+'\\.\\d+$'),id+' 的代號');assert.ok(!c.s||/^(需要|敏捷|感知|力量|智力)/.test(c.s),c.id+' 的小字：'+c.s);assert.doesNotMatch(c.l,/危險|苦戰|大戰/,c.id);
   if(/^OTD/.test(id))assert.ok((c.tb&&c.tb.includes('bad'))||(c.k&&c.ng),c.id+' 沒有代價')}}
});

test('樓梯路況（三樓往上）：照種子決定、跟二樓那一段各自獨立；兩座樓梯不會同時堵死；三種路況都會出現；決定過就不再改',()=>{const g=setup();
 const r=J(g,"Array.from({length:300},(_,s)=>{G.sd=s;G.flags={};hStair3();const f=G.flags;const st=k=>f[k+'o']?0:f[k+'b']?1:f[k+'d']?2:-1;return [st('hsa3'),st('hsb3')]})");
 for(const [a,b] of r){assert.ok(a>=0&&b>=0,'每座都有路況');assert.ok(!(a===2&&b===2),'兩座同時堵死')}
 for(const v of [0,1,2]){assert.ok(r.some(x=>x[0]===v),'西側樓梯出現過 '+v);assert.ok(r.some(x=>x[1]===v),'D 梯出現過 '+v)}
 const same=J(g,"Array.from({length:60},(_,s)=>{G.sd=s;G.flags={};hStair2();hStair3();const f=G.flags;return (f.hsa2o?0:f.hsa2b?1:2)===(f.hsa3o?0:f.hsa3b?1:2)})").filter(Boolean).length;assert.ok(same<55,'三樓那一段和二樓那一段不是同一個結果');
 const once=J(g,"(()=>{G.sd=42;G.flags={};hStair3();const a=JSON.stringify(G.flags);RNG();RNG();G.flags={};hStair3();return [a,JSON.stringify(G.flags)]})()");assert.equal(once[0],once[1],'同一個種子結果一樣');
 g.run("G.sd=1;G.flags={hst3:1,hsa3b:1,hsa3o:1}");g.run('hStair3()');assert.deepEqual(J(g,'G.flags'),{hst3:1,hsa3b:1,hsa3o:1});
});

test('西側樓梯間 OTS（撤出點）：通暢就上四樓；堵住要花時間清開，清開後記住；堵死只能繞去 D 梯；沒有電梯；可以下地下室、撤出',async()=>{
 const at=(f)=>{const g=setup();g.run(`G.node='OTS';G.lv='OT';G.route=['O','OS','OT'];G.flags=Object.assign({hst3:1,hpw:1},${JSON.stringify(f)})`);return g};
 assert.deepEqual(labels(at({hsa3o:1})),['上四樓','下地下室','撤出醫院']);
 assert.deepEqual(labels(at({hsa3b:1})),['把轉角的椅子和長椅搬開','從交誼廳後面繞到 D 梯','下地下室','撤出醫院'],'樓梯堵住：有電也沒有電梯');
 assert.deepEqual(labels(at({hsa3d:1})),['從交誼廳後面繞到 D 梯','下地下室','撤出醫院'],'堵死');
 let g=at({hsa3b:1});await pick(g,'把轉角的椅子和長椅搬開',0);assert.equal(g.run('G.node'),'O2');assert.equal(g.run('G.flags.hsa3o'),1,'清開記住');assert.equal(g.run("N.OTS.c.find(c=>c.id==='OTS.1').t"),'m','清開要一陣子');
 g=at({hsa3o:1});await pick(g,'上四樓');assert.equal(g.run('G.node'),'O2');
 g=at({hsa3o:1});await pick(g,'下地下室');assert.equal(g.run('G.node'),'O3');assert.equal(g.run('G.flags.hfront'),1,'地下室的防火門要 hfront');
 g=at({hsa3d:1,hsb3b:1});await pick(g,'從交誼廳後面繞到 D 梯');assert.equal(g.run('G.node'),'OTC');assert.deepEqual(labels(g),['把卡住的送餐車拖開','回西側樓梯間','撤出醫院']);
 await pick(g,'把卡住的送餐車拖開',1);assert.equal(g.run('G.node'),'O2');assert.equal(g.run('G.flags.hsb3o'),1);assert.ok(g.run('G.flags.otnoise')>=1,'清的時候出聲');
 g=at({hsa3b:1,hsb3o:1});await pick(g,'從交誼廳後面繞到 D 梯');assert.deepEqual(labels(g),['從 D 梯上樓','回西側樓梯間','撤出醫院']);await pick(g,'從 D 梯上樓');assert.equal(g.run('G.node'),'O2');
 g=at({hsa3b:1,hsb3d:1});await pick(g,'從交誼廳後面繞到 D 梯');assert.deepEqual(labels(g),['回西側樓梯間','撤出醫院'],'D 梯也堵死時只剩回去');
 g=at({hsa3d:1,hsa3x:1});assert.match(g.run('N.OTS.tx()'),/消防水管/);g=at({hsa3d:1});assert.match(g.run('N.OTS.tx()'),/鐵鏈/);g=at({hsa3b:1});assert.match(g.run('N.OTS.tx()'),/長椅/);
 g=at({hsb3d:1,hsb3x:1});assert.match(g.run('N.OTC.tx()'),/灑水管/);g=at({hsb3b:1});assert.match(g.run('N.OTC.tx()'),/送餐車/);
});

test('三樓的撤出點：三條路各有條件和代價，都回街區、都記撤出；撤出後再回來，從救護車道穿過急診、二樓和三樓直接到西側樓梯間',async()=>{
 const out=async(l,res,pre)=>{const g=setup();g.run(`G.node='OTx';G.lv='OT';G.route=['O','OS','OT'];G.flags={hst1:1,hsa1o:1,hst2:1,hsa2o:1,hwd2:1,hst3:1,hsa3o:1,hpw:1};${pre||''}`);await pick(g,l,res);return g};
 let g=await out('原路走回去',0);assert.equal(g.run('G.node'),'Z0');assert.equal(g.run('G.flags.hspout'),1);assert.equal(g.run('G.flags.hwd3'),1);assert.equal(g.run("N.OTx.c[0].t"),'m','原路要花時間');
 g=await out('原路走回去',1);assert.equal(g.run('FT_LOG.length'),1,'原路可能撞上病人');
 g=await out('走回東側，搭電梯下一樓');assert.equal(g.run('G.node'),'Z0');assert.ok(g.run('G.flags.ernoise')>=1,'電梯在急診旁邊，很吵');assert.equal(g.run("N.OTx.c[1].need"),'hpw','電梯要有電');
 g=await out('從窗外的洗窗吊籃降下去','ng');assert.equal(g.run('G.node'),'Z0');assert.ok(g.run('G.players[0].hp<G.players[0].max'),'失敗會受傷');assert.equal(g.run("N.OTx.c[2].k"),'STR');
 const rs=J(g,"N.OTx.c.slice(0,3).flatMap(c=>(c.tb||[c.ok,c.ng].filter(Boolean)).map(r=>[c.id,[].concat((r.r||{}).flag||[]),r.go||c.go]))");assert.equal(rs.length,6);
 for(const [id,f,go] of rs){assert.ok(f.includes('hwd3')&&f.includes('hspout'),id+' 沒記撤出：'+f);assert.equal(go,'Z0',id)}
 assert.match(g.run('N.OT7.t'),/洗窗用的吊籃/,'窗邊那張卡先讓玩家看到吊籃');
 // 回來：救護車道多一條穿過急診、二樓和三樓的路（二樓、一樓那條不出現）
 await pick(g,'回聖瑪莉醫院');assert.equal(g.run('G.node'),'Orv');const ls=labels(g);assert.ok(ls.includes('穿過急診、二樓和三樓，回西側的樓梯間'));
 assert.ok(!ls.includes('穿過急診和二樓，回管制站的樓梯間'),'上過三樓的不走二樓那條');assert.ok(!ls.includes('穿過急診，回樓梯間'));assert.match(g.run('N.Orv.t'),/西側的樓梯間/);
 await pick(g,'穿過急診、二樓和三樓，回西側的樓梯間');assert.equal(g.run('G.node'),'OTrt');assert.deepEqual(labels(g),['貼著牆，照上次的路走','壓低身子，一路小跑到西側','退回救護車道，回街區']);
 await pick(g,'貼著牆，照上次的路走',0);assert.equal(g.run('G.node'),'OTS');assert.ok(labels(g).includes('上四樓'),'清開或通暢的樓梯，回來還是通的');
 // 上過四樓、下過地下室、A.C.R.U. 期：沒有這條路
 for(const pre of ["G.route=['O','OS','OT','OF']","G.route=['O','OS','OT','OB']","G.route=['O','OS','OT'];G.flags.acru=1"]){const g2=setup();g2.run(`G.flags.hspout=1;G.flags.hwd1=1;G.flags.hwd2=1;G.flags.hwd3=1;${pre}`);await g2.run("enterNode('Orv')");
  for(const l of ['穿過急診、二樓和三樓，回西側的樓梯間','穿過急診和二樓，回管制站的樓梯間','穿過急診，回樓梯間'])assert.ok(!labels(g2).includes(l),pre+'：'+l);assert.doesNotMatch(g2.run('N.Orv.t'),/上次那個/,pre)}
 // 從二樓撤出、還沒上過三樓：照舊走二樓那條
 const g3=setup();g3.run("G.flags.hspout=1;G.flags.hwd2=1;G.route=['O','OS']");await g3.run("enterNode('Orv')");assert.ok(labels(g3).includes('穿過急診和二樓，回管制站的樓梯間'));assert.ok(!labels(g3).includes('穿過急診、二樓和三樓，回西側的樓梯間'));assert.equal(g3.run('G.flags.hrvup3'),undefined,'沒從三樓撤出不寫 hrvup3');
 // 從二樓撤出、回來後上過三樓再離開（不是從三樓撤出）：兩條都沒有
 const g4=setup();g4.run("G.flags.hspout=1;G.flags.hwd2=1;G.route=['O','OS','OT']");await g4.run("enterNode('Orv')");assert.ok(!labels(g4).includes('穿過急診和二樓，回管制站的樓梯間'));assert.ok(!labels(g4).includes('穿過急診、二樓和三樓，回西側的樓梯間'));
 // 新選項放在救護車道選項的最後面（前面的序號不變）
 assert.deepEqual(J(g4,"N.Orv.c.map(c=>c.id)"),['Orv.0','Orv.1','Orv.3','Orv.2','Orv.4','Orv.5']);assert.equal(g4.run("N.Orv.c.at(-1).back"),1);
});

test('315 六人房（白目有白目的後果）：前面幾張卡和本文先給線索、選項不寫後果；硬開是獵食者帶頭的大戰，之後三樓有感染者遊蕩、後面更危險；打贏有好東西',async()=>{const g=setup();
 const t=g.run('N.OTi.t');assert.match(t,/勿開/);assert.match(t,/呼吸聲/);assert.match(t,/手指/);assert.match(t,/給藥車/,'有誘因');
 assert.match(J(g,"N.OT1.c[1].ok.t"),/待轉 315/,'東側走廊就有線索');assert.match(g.run("N.OT2.t"),/315/);assert.match(J(g,"N.OT3.c[0].tb[0].t"),/315 的給藥車還在房裡/);assert.match(g.run("N.OT4.t"),/315/);
 const opt=J(g,"N.OTi.c.find(c=>c.id==='OTi.1')");assert.ok(!opt.s,'硬開的選項沒有小字');
 g.run("G.node='OTi';G.lv='OT';G.route=['O','OS','OT'];G.zal={}");await pick(g,'解開約束帶，把病床拉開');
 const f=J(g,'FT_LOG[0]');assert.ok(f.types.includes('predator'),'強敵帶頭');assert.ok(f.n>=4,'一大群');assert.equal(f.mode,'ambush');
 assert.equal(g.run('G.flags.otroam'),1);assert.ok(g.run('G.alarm')>=6,'警戒一口氣到被盯上');
 assert.deepEqual(J(g,"N.OTi.c[1].ok.win.r.items"),{antibiotic:2,sedative:1,painkiller:2,sbandage:2});
 // 遊蕩之後：撤出、回來、清兩座樓梯的壞結果變重
 for(const [id,i] of [['OTx',0],['OTrt',0],['OTS',1],['OTC',1]]){const c=`N.${id}.c[${i}]`;g.run(`G.flags.otroam=0`);const w0=J(g,`tbW(${c})`);g.run(`G.flags.otroam=1`);const w1=J(g,`tbW(${c})`);
  const bad=a=>a.reduce((s,w,k)=>s+(g.run(`${c}.tb[${k}].g`)==='bad'?w:0),0)/a.reduce((s,w)=>s+w,0);assert.ok(bad(w1)>bad(w0),id+' 遊蕩之後壞結果比較多')}
 // 沒開門：不會遊蕩
 for(const i of [0,2,3]){const fl=J(g,`[N.OTi.c[${i}]].flatMap(c=>(c.tb||[c.ok,c.ng].filter(Boolean)).flatMap(r=>[].concat((r.r||{}).flag||[])))`);assert.ok(!fl.includes('otroam'),'OTi.'+i)}
 // 二樓的遊蕩也會讓回三樓的路更危險
 g.run("G.flags.otroam=0;G.flags.osroam=0");const a0=J(g,"tbW(N.OTrt.c[0])");g.run("G.flags.osroam=1");const a1=J(g,"tbW(N.OTrt.c[0])");assert.ok(a1.reduce((s,w)=>s+w,0)>a0.reduce((s,w)=>s+w,0),'二樓遊蕩：回來的路多一種壞結果');
});

test('三樓吵兩次以上，東側病房的人跟過來（OTw）；吵一次還不會',()=>{const g=setup();
 g.run("G.flags.otnoise=1");assert.equal(g.run("flagOk(N.OTw.cond)"),false);g.run("G.flags.otnoise=2");assert.equal(g.run("flagOk(N.OTw.cond)"),true);
 const n=J(g,"Object.keys(N).filter(k=>N[k].L==='OT').flatMap(k=>N[k].c.flatMap(c=>(c.tb||[c.ok,c.ng].filter(Boolean)).filter(r=>[].concat((r.r||{}).flag||[]).includes('otnoise')).map(()=>k)))").length;assert.ok(n>=15,'三樓出聲的結果有 '+n+' 個');
});

test('新寫的文字照旅館文字的標準：本文 100～160 字、每個結果 50～80 字（不算空白）；感染者不寫喪屍、殭屍、牠；穿防護衣的不寫成 A.C.R.U.',()=>{const g=setup();
 const ids=J(g,"dkList('OT')").concat(NEW());
 const r=J(g,`(()=>{const L=s=>(s||'').replace(/\\s/g,'').length;const out=[];for(const id of ${JSON.stringify(ids)}){const nd=N[id];out.push([id,'本文',L(nd.t),nd.t]);
  for(const c of nd.c)for(const x of (c.tb||[c.ok,c.ng].filter(Boolean))){out.push([c.id,'結果',L(x.t),x.t]);if(x.win)out.push([c.id,'打贏',L(x.win.t),x.win.t])}}return out})()`);
 for(const [id,k,n,t] of r){if(k==='本文')assert.ok(n>=100&&n<=160,id+' 本文 '+n+' 字');else assert.ok(n>=50&&n<=80,id+' '+k+' '+n+' 字：'+t);assert.doesNotMatch(t,/喪屍|殭屍|牠|A\.C\.R\.U\.|防護衣/,id)}
 const seg=J(g,"Object.values({n:XPL.OT.segIn({},'@n'),w:XPL.OT.segIn({},'@w'),d:XPL.OT.segIn({},'@d')})");assert.equal(seg.filter(Boolean).length,3,'換段都有過場');
 // 二樓改過的上樓文字、救護車道的新選項也照標準
 const two=J(g,"[N.OSS.c.find(c=>c.id==='OSS.0').ok.t,N.OSS.c.find(c=>c.id==='OSS.1').ok.t,...N.OSS.c.find(c=>c.id==='OSS.4').tb.map(r=>r.t),N.OSC.c[0].ok.t,...N.OSC.c[1].tb.map(r=>r.t),N.Orv.c.find(c=>c.id==='Orv.5').ok.t].map(s=>s.replace(/\\s/g,'').length)");
 for(const n of two)assert.ok(n>=50&&n<=80,'二樓上樓的文字 '+n+' 字');
});
