// 醫院 PR 1（Claude 2026-12-15，HANDOFF T-003）：一樓・急診改成情境探索＋樓梯間撤出點
// 主人定案：docs/DESIGN.md「醫院情境探索與撤出點」（2026-12-12）；一樓放一個白目點＝負壓隔離室、第二座樓梯在觀察區後面的員工走廊（2026-12-15）。
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');
/* 醫院 PR 2（2026-12-15）：二樓做好了，一樓的樓梯、逃生梯、電梯往上改接二樓 OS0（PR 1 寫明「往上暫時都接四樓」）；這裡的「上四樓」改成「上二樓」、去處 O2 改成 OS0，其他檢查不變 */
function setup(){const g=game();g.run("newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');G.node='Z0';G.lv='Z';G.ev=null;LOG=[];globalThis.FT_LOG=[];startFight=async s=>{FT_LOG.push(s);G.fight={foes:[]};G.phase='fight'};card=async()=>{};chapterCard=async()=>{};hazard=async()=>false;startCd=()=>{};reportEffects=()=>{};reportGround=()=>{};deathCheck=async()=>false;tickAll=async()=>true;qte=async()=>true;check=async()=>({ok:true});FAST=1");return g}
const labels=g=>JSON.parse(g.run('JSON.stringify(choices().filter(visible).map(c=>c.l))'));
const J=(g,s)=>JSON.parse(g.run('JSON.stringify('+s+')'));
// 挑一個選項，照指定的結果（tb 的第幾列，或 ok／ng）套用
async function pick(g,l,res){g.run('G.alarm=0;G.ground=[]');const i=g.run(`choices().findIndex(c=>c.l===${JSON.stringify(l)}&&visible(c))`);assert.ok(i>=0,`${g.run('G.node')} 找不到選項：${l}（${labels(g).join('、')}）`);
 const r=res==null?'c.tb?c.tb.find(r=>r.g!=="bad"&&!r.need)||c.tb[0]:c.ok':typeof res==='number'?`c.tb[${res}]`:`c.${res}`;
 await g.run(`(async()=>{const c=choices()[${i}];await applyRes(c,${r},G.players[0],false)})()`);if(g.run("G.phase==='gw'&&G.ground.length===0"))await g.run("groundGo(P('p1'))")}

test('急診是選擇卡地點：情境探索的路線表照地理排，固定的劇情卡一定在、順序不變；牌庫只抽自己那一段的卡',()=>{const g=setup();
 assert.equal(g.run("isV2('O')"),true);assert.deepEqual(J(g,'ROUTE.O.seq'),['O0','OXN','OE13']);assert.equal(g.run('ROUTE.O.am'),2,'急診「聲音」的警戒倍率照舊');
 const FIX=['O0','O1','OE2','OE3','OE4','OE5','OE7','OE10','OEi','OE12','OE13'];
 const plans=J(g,"Array.from({length:40},(_,s)=>XPL.O.plan(subRng(seedKey(s,'xplan','O')),{}))");
 const counts=new Set();
 for(const q of plans){const pos=FIX.map(id=>q.indexOf(id));assert.ok(pos.every(p=>p>=0),'固定的卡都在：'+q.join(','));assert.deepEqual([...pos].sort((a,b)=>a-b),pos,'固定的卡順序不變：'+q.join(','));
  assert.ok(q.indexOf('OE5')===q.indexOf('OE4')+1,'內線電話緊接在護理站後面');assert.ok(q.indexOf('?OE8')>q.indexOf('OE7')&&q.indexOf('?OE9')>q.indexOf('?OE8'),'藥局的順序');
  const r=q.filter(t=>t==='R').length;assert.ok(r>=4&&r<=6,'每局抽 4～6 張牌庫：'+r);counts.add(q.join(','));
  assert.equal(q.at(-1),'OE13','最後一張是樓梯間')}
 assert.ok(counts.size>=10,'每局的路線表不一樣');
 // 牌庫：9 張，每張的段落在路線表裡存在
 const deck=J(g,"dkList('O').map(id=>[id,[].concat(N[id].seg)])");assert.equal(deck.length,9);
 for(const [id,seg] of deck)for(const x of seg)assert.ok(['a','c','n','o'].includes(x),id+' 的段落 '+x);
 // 實際抽一次：在段落 n 抽到的卡一定標了 n
 g.run("G.lv='O';G.xp=null;xpSt('O')");for(const seg of ['a','c','n','o']){g.run("G.xp.seen=[]");for(let k=0;k<6;k++){g.run('G.xp.k='+k);const id=g.run(`xpDraw('${seg}')`);if(id)assert.ok([].concat(g.run(`N['${id}'].seg`)).flat().includes(seg)||J(g,`[].concat(N['${id}'].seg)`).includes(seg),id+' 不屬於 '+seg)}}
});

test('牌庫的卡：每張 3～5 個選項、都有固定代號；每個選項都有代價（結果表有壞結果，或檢定失敗有後果）；選項小字只寫需要什麼、檢定能力',()=>{const g=setup();
 const ids=J(g,"dkList('O').concat(['OEi','OEx','OE14','Ort'])");
 for(const id of ids){const cs=J(g,`N['${id}'].c.map(c=>({id:c.id,s:c.s||'',tb:c.tb?c.tb.map(r=>r.g):null,k:c.k||null,go:c.go||(c.ok&&c.ok.go)||null,ng:!!c.ng}))`);
  assert.ok(cs.length>=3&&cs.length<=5,id+' 有 '+cs.length+' 個選項');
  for(const c of cs){assert.match(c.id,new RegExp('^'+id+'\\.\\d+$'),id+' 的代號');assert.ok(!c.s||/^(需要|敏捷|感知|力量|智力)/.test(c.s),c.id+' 的小字：'+c.s);
   if(/^OD/.test(id)){assert.ok((c.tb&&c.tb.includes('bad'))||(c.k&&c.ng),c.id+' 沒有代價')}}}
});

test('樓梯路況：照種子決定、跟按選項的順序無關；兩座樓梯不會同時堵死；三種路況都會出現',()=>{const g=setup();
 const r=J(g,"Array.from({length:300},(_,s)=>{G.sd=s;G.flags={};hStair1();const f=G.flags;const st=k=>f[k+'o']?0:f[k+'b']?1:f[k+'d']?2:-1;return [st('hsa1'),st('hsb1')]})");
 for(const [a,b] of r){assert.ok(a>=0&&b>=0,'每座都有路況');assert.ok(!(a===2&&b===2),'兩座同時堵死')}
 for(const v of [0,1,2]){assert.ok(r.some(x=>x[0]===v),'急診旁的樓梯出現過 '+v);assert.ok(r.some(x=>x[1]===v),'逃生梯出現過 '+v)}
 const once=J(g,"(()=>{G.sd=42;G.flags={};hStair1();const a=JSON.stringify(G.flags);RNG();RNG();G.flags={};hStair1();return [a,JSON.stringify(G.flags)]})()");assert.equal(once[0],once[1],'同一個種子結果一樣');
 // 已經決定過就不再改（清開的會記住）
 g.run("G.sd=1;G.flags={hst1:1,hsa1b:1,hsa1o:1}");g.run('hStair1()');assert.deepEqual(J(g,'G.flags'),{hst1:1,hsa1b:1,hsa1o:1});
});

test('樓梯間 OE13：通暢就上樓；堵住要花時間清開，清開後記住；堵死只能繞去員工走廊的逃生梯或搭電梯；撤出走撤出點',async()=>{
 const at=(f)=>{const g=setup();g.run(`G.node='OE13';G.lv='O';G.route=['O'];G.flags=Object.assign({hst1:1,hpw:0},${JSON.stringify(f)})`);return g};
 assert.deepEqual(labels(at({hsa1o:1})),['上二樓','下地下室','撤出醫院']);
 assert.deepEqual(labels(at({hsa1b:1,hpw:1})),['把轉角的病床搬開','從員工走廊繞到逃生梯','搭電梯上二樓','下地下室','撤出醫院'],'有電、樓梯堵住：5 個選項');
 assert.deepEqual(labels(at({hsa1d:1})),['從員工走廊繞到逃生梯','下地下室','撤出醫院'],'堵死');
 let g=at({hsa1b:1});await pick(g,'把轉角的病床搬開',0);assert.equal(g.run('G.node'),'OS0');assert.equal(g.run('G.flags.hsa1o'),1,'清開記住');
 assert.equal(g.run("N.OE13.c.find(c=>c.id==='OE13.4').t"),'m','清開要一陣子');
 g=at({hsa1d:1,hsb1b:1});await pick(g,'從員工走廊繞到逃生梯');assert.equal(g.run('G.node'),'OE14');assert.deepEqual(labels(g),['把卡住的椅子和鐵架清開','回樓梯間','撤出醫院']);
 await pick(g,'把卡住的椅子和鐵架清開',1);assert.equal(g.run('G.node'),'OS0');assert.equal(g.run('G.flags.hsb1o'),1);assert.ok(g.run('G.flags.ernoise')>=1,'清的時候出聲');
 g=at({hsa1b:1,hsb1o:1});await pick(g,'從員工走廊繞到逃生梯');assert.deepEqual(labels(g),['從逃生梯上樓','回樓梯間','撤出醫院']);await pick(g,'從逃生梯上樓');assert.equal(g.run('G.node'),'OS0');
 g=at({hsa1b:1,hsb1d:1});await pick(g,'從員工走廊繞到逃生梯');assert.deepEqual(labels(g),['回樓梯間','撤出醫院'],'逃生梯也堵死時只剩回去');
 // 路況的原因寫看得到的東西，寫在本文的補充（tx），不寫在選項
 g=at({hsa1d:1,hsa1x:1});assert.match(g.run('N.OE13.tx()'),/天花板塌了/);g=at({hsa1d:1});assert.match(g.run('N.OE13.tx()'),/鐵鏈/);g=at({hsa1b:1});assert.match(g.run('N.OE13.tx()'),/病床/);
});

test('撤出點：三條路各有條件和代價，都回街區；撤出後再回來，從救護車道穿過急診直接到樓梯間（主人 Q1、Q2 選 A）',async()=>{
 const out=async(l,res)=>{const g=setup();g.run("G.node='OEx';G.lv='O';G.route=['O'];G.flags={hst1:1,hsa1o:1}");await pick(g,l,res);return g};
 let g=await out('原路走回救護車道',0);assert.equal(g.run('G.node'),'Z0');assert.equal(g.run('G.flags.hspout'),1);assert.equal(g.run('G.flags.hwd1'),1);
 assert.equal(g.run("N.OEx.c[0].t"),'m','原路要花時間');
 g=await out('原路走回救護車道',1);assert.equal(g.run('FT_LOG.length'),1,'原路可能撞上病人');
 g=await out('推開員工走廊盡頭的緊急出口');assert.equal(g.run('G.node'),'Z0');assert.equal(g.run('G.flags.erroam'),1,'警鈴：之後急診有病人遊蕩');
 g=await out('從救護車的後車廂翻出去','ng');assert.equal(g.run('G.node'),'Z0');assert.ok(g.run('G.players[0].hp<G.players[0].max'),'翻失敗會受傷');assert.equal(g.run("N.OEx.c[2].k"),'AGI');
 // 每一條撤出的路、每一種結果都記下撤出（hwd1）和離開醫院（hspout）
 const rs=J(g,"N.OEx.c.slice(0,3).flatMap(c=>(c.tb||[c.ok,c.ng].filter(Boolean)).map(r=>[c.id,[].concat((r.r||{}).flag||[])]))");assert.equal(rs.length,6);
 for(const [id,f] of rs){assert.ok(f.includes('hwd1')&&f.includes('hspout'),id+' 沒記撤出：'+f)}
 // 回來：街區只剩回救護車道；救護車道多一條穿過急診的路
 assert.ok(labels(g).includes('回聖瑪莉醫院'));assert.ok(!labels(g).includes('去醫院'));
 await pick(g,'回聖瑪莉醫院');assert.equal(g.run('G.node'),'Orv');assert.ok(labels(g).includes('穿過急診，回樓梯間'));assert.match(g.run('N.Orv.t'),/上次那個樓梯間/);
 await pick(g,'穿過急診，回樓梯間');assert.equal(g.run('G.node'),'Ort');assert.deepEqual(labels(g),['貼著牆，一張簾子一張簾子地走','壓低身子，一路小跑到樓梯間','退回救護車道，回街區']);
 await pick(g,'貼著牆，一張簾子一張簾子地走',0);assert.equal(g.run('G.node'),'OE13');assert.ok(labels(g).includes('上二樓'),'清開或通暢的樓梯，回來還是通的');
 // 上過四樓、下過地下室、A.C.R.U. 期：沒有這條路
 for(const pre of ["G.route=['O','OF']","G.route=['O','OB']","G.route=['O'];G.flags.acru=1"]){const g2=setup();g2.run(`G.flags.hspout=1;G.flags.hwd1=1;${pre}`);await g2.run("enterNode('Orv')");
  assert.ok(!labels(g2).includes('穿過急診，回樓梯間'),pre);assert.doesNotMatch(g2.run('N.Orv.t'),/上次那個樓梯間/,pre)}
 // 沒有從急診撤出（四樓、地下室的出口）：照舊
 const g3=setup();g3.run("G.flags.hspout=1;G.route=['O','OF']");await g3.run("enterNode('Orv')");assert.match(g3.run('N.Orv.t'),/從裡面堵的/);
});

test('負壓隔離室（白目有白目的後果）：本文先給線索、選項不寫後果；硬開是一場強敵帶頭的大戰，之後走廊有病人遊蕩、後面更危險；打贏有好東西',async()=>{const g=setup();
 const t=g.run('N.OEi.t');assert.match(t,/手印/);assert.match(t,/呼吸聲/);assert.match(t,/擠著好幾張臉/);assert.match(t,/防護面具/,'有誘因');
 const opt=J(g,"N.OEi.c.find(c=>c.id==='OEi.1')");assert.ok(!opt.s,'硬開的選項沒有小字');assert.doesNotMatch(opt.l,/危險|苦戰|大戰/);
 g.run("G.node='OEi';G.lv='O';G.route=['O'];G.zal={}");await pick(g,'抽掉拖把柄，扯斷束帶，拉開門');
 const f=J(g,'FT_LOG[0]');assert.ok(f.types.includes('devourer'),'強敵帶頭');assert.ok(f.n>=4,'一大群');assert.equal(f.mode,'ambush');
 assert.equal(g.run('G.flags.erroam'),1);assert.ok(g.run('G.alarm')>=6,'警戒一口氣到被盯上');
 assert.deepEqual(J(g,"N.OEi.c[1].ok.win.r.items"),{gasmask:1,filter:2,antibiotic:1,sedative:1});
 // 遊蕩之後：撤出、回來、清樓梯的壞結果變重
 for(const [id,i] of [['OEx',0],['Ort',0],['OE13',1],['OE14',1]]){const c=`N.${id}.c[${i}]`;g.run(`G.flags.erroam=0`);const w0=J(g,`tbW(${c})`);g.run(`G.flags.erroam=1`);const w1=J(g,`tbW(${c})`);
  const bad=a=>a.reduce((s,w,k)=>s+(g.run(`${c}.tb[${k}].g`)==='bad'?w:0),0)/a.reduce((s,w)=>s+w,0);assert.ok(bad(w1)>bad(w0),id+' 遊蕩之後壞結果比較多')}
});

test('新寫的文字照旅館文字的標準：本文 100～160 字、每個結果 50～80 字（不算空白）；感染者不寫喪屍、殭屍',()=>{const g=setup();
 const r=J(g,`(()=>{const L=s=>(s||'').replace(/\\s/g,'').length;const out=[];for(const id of dkList('O').concat(['OEi','OEx','OE14','Ort'])){const nd=N[id];out.push([id,'本文',L(nd.t),nd.t]);
  for(const c of nd.c)for(const x of (c.tb||[c.ok,c.ng].filter(Boolean))){out.push([c.id,'結果',L(x.t),x.t]);if(x.win)out.push([c.id,'打贏',L(x.win.t),x.win.t])}}return out})()`);
 for(const [id,k,n,t] of r){if(k==='本文')assert.ok(n>=100&&n<=160,id+' 本文 '+n+' 字');else assert.ok(n>=50&&n<=80,id+' '+k+' '+n+' 字：'+t);assert.doesNotMatch(t,/喪屍|殭屍|牠/,id)}
});
