// 醫院 PR 2（Claude 2026-12-15，HANDOFF T-003）：二樓・手術部與加護病房（新寫）＋主樓梯間撤出點
// 主人定案：docs/DESIGN.md「醫院情境探索與撤出點」（2026-12-12）；二樓的白目點＝3 號手術室、二樓一定要穿過（三樓以上封樓，2026-12-15）。
// 醫院 PR 3（2026-12-17）：三樓做好了，主樓梯、C 梯、電梯往上改接三樓 OT0（PR 2 寫明「往上暫時接四樓」）；這裡的「上四樓」改成「上三樓」、去處 O2 改成 OT0，要擋的東西不變。
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');
function setup(){const g=game();g.run("newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');G.node='Z0';G.lv='Z';G.ev=null;LOG=[];globalThis.FT_LOG=[];startFight=async s=>{FT_LOG.push(s);G.fight={foes:[]};G.phase='fight'};card=async()=>{};chapterCard=async()=>{};hazard=async()=>false;startCd=()=>{};reportEffects=()=>{};reportGround=()=>{};deathCheck=async()=>false;tickAll=async()=>true;qte=async()=>true;check=async()=>({ok:true});FAST=1");return g}
const labels=g=>JSON.parse(g.run('JSON.stringify(choices().filter(visible).map(c=>c.l))'));
const J=(g,s)=>JSON.parse(g.run('JSON.stringify('+s+')'));
// 挑一個選項，照指定的結果（tb 的第幾列，或 ok／ng）套用
async function pick(g,l,res){g.run('G.alarm=0;G.ground=[]');const i=g.run(`choices().findIndex(c=>c.l===${JSON.stringify(l)}&&visible(c))`);assert.ok(i>=0,`${g.run('G.node')} 找不到選項：${l}（${labels(g).join('、')}）`);
 const r=res==null?'c.tb?c.tb.find(r=>r.g!=="bad"&&!r.need)||c.tb[0]:c.ok':typeof res==='number'?`c.tb[${res}]`:`c.${res}`;
 await g.run(`(async()=>{const c=choices()[${i}];await applyRes(c,${r},G.players[0],false)})()`);if(g.run("G.phase==='gw'&&G.ground.length===0"))await g.run("groundGo(P('p1'))")}
const FIX=['OS0','OS1','OS2','OS3','OSi','OS8','OS4','OS5','OS6','OS7','OSS'];
const NEW=()=>FIX.filter(id=>id!=='OSS').concat(['OSw','OSS','OSC','OSx','OSrt']);

test('二樓是選擇卡地點：路線表照地理排（電梯廳→術前→手術室→恢復室→加護病房→管制站→主樓梯間），固定的卡一定在、順序不變；牌庫只抽自己那一段的卡',()=>{const g=setup();
 assert.equal(g.run("isV2('OS')"),true);assert.deepEqual(J(g,'ROUTE.OS.seq'),['OS0','OSN','OSS']);assert.equal(g.run("alZ('OS')"),'hospital','和醫院其他樓層共用一個警戒區域');
 assert.equal(g.run("ROUTE.OS.am||1"),1,'二樓沒有聲音的規則（主人：二樓照單位的特色寫，不硬加規則）');assert.ok(!g.run('LV.OS.rule'),'二樓沒有環境提示行');
 const plans=J(g,"Array.from({length:40},(_,s)=>XPL.OS.plan(subRng(seedKey(s,'xplan','OS')),{}))");const counts=new Set();
 for(const q of plans){const pos=FIX.map(id=>q.indexOf(id));assert.ok(pos.every(p=>p>=0),'固定的卡都在：'+q.join(','));assert.deepEqual([...pos].sort((a,b)=>a-b),pos,'固定的卡順序不變：'+q.join(','));
  assert.deepEqual(q.filter(t=>t[0]==='@'),['@a','@p','@t','@r','@i'],'段落照地理');assert.ok(q.indexOf('OS8')===q.indexOf('OSi')+1,'控制台緊接在 3 號手術室後面');
  assert.ok(q.indexOf('?OSw')>q.indexOf('OS6')&&q.indexOf('?OSw')<q.indexOf('OS7'),'被吵醒的病人在加護病房裡、管制站之前');
  const r=q.filter(t=>t==='R').length;assert.ok(r>=6&&r<=9,'每局抽 6～9 張牌庫：'+r);counts.add(q.join(','));assert.equal(q.at(-1),'OSS','最後一張是主樓梯間')}
 assert.ok(counts.size>=10,'每局的路線表不一樣');
 const deck=J(g,"dkList('OS').map(id=>[id,[].concat(N[id].seg)])");assert.equal(deck.length,12);
 for(const [id,seg] of deck)for(const x of seg)assert.ok(['a','p','t','r','i'].includes(x),id+' 的段落 '+x);
 g.run("G.lv='OS';G.xp=null;xpSt('OS')");for(const seg of ['a','p','t','r','i']){g.run("G.xp.seen=[]");for(let k=0;k<6;k++){g.run('G.xp.k='+k);const id=g.run(`xpDraw('${seg}')`);if(id)assert.ok(J(g,`[].concat(N['${id}'].seg)`).includes(seg),id+' 不屬於 '+seg)}}
});

test('三樓以上封樓：一樓的樓梯、逃生梯、電梯往上都先到二樓電梯廳；電梯廳沒有往上的路，一定要穿過二樓',async()=>{
 const at=(f)=>{const g=setup();g.run(`G.node='OE13';G.lv='O';G.route=['O'];G.flags=Object.assign({hst1:1,hpw:0},${JSON.stringify(f)})`);return g};
 let g=at({hsa1o:1});await pick(g,'上二樓');assert.equal(g.run('G.node'),'OS0');assert.equal(g.run('G.lv'),'OS');
 g=at({hsa1b:1,hpw:1});await pick(g,'搭電梯上二樓');assert.equal(g.run('G.node'),'OS0');assert.match(g.run('N.OS0.tx()'),/樓層顯示停在「2」/);
 g=at({hsa1d:1,hsb1o:1});await pick(g,'從員工走廊繞到逃生梯');await pick(g,'從逃生梯上樓');assert.equal(g.run('G.node'),'OS0');assert.match(g.run('N.OS0.tx()'),/B 梯往上那一段/,'從逃生梯上來的也被鐵柵門擋住');
 // 一樓所有往上的選項都到二樓，沒有直接到四樓的
 const ups=J(g,"[...N.OE13.c,...N.OE14.c].map(c=>c.go||(c.ok&&c.ok.go)).filter(x=>x&&!['OEx','OE13','OE14','O3'].includes(x))");assert.ok(ups.length>=4);for(const x of ups)assert.equal(x,'OS0');
 assert.match(g.run('N.OS0.t'),/三樓以上封樓/);assert.match(g.run('N.OS0.t'),/鐵柵門/);
 const out=J(g,"N.OS0.c.map(c=>c.go||(c.ok&&c.ok.go)||null)");assert.deepEqual(out,[null,null,null],'電梯廳的選項都往二樓裡面走');
 assert.match(g.run("N.OE13.t"),/2F 手術部・加護病房/);
});

test('牌庫與新卡：每張 3～5 個選項、都有固定代號；牌庫每個選項都有代價；選項小字只寫需要什麼、檢定能力',()=>{const g=setup();
 for(const id of J(g,"dkList('OS')").concat(NEW())){const cs=J(g,`N['${id}'].c.map(c=>({id:c.id,s:c.s||'',l:c.l,tb:c.tb?c.tb.map(r=>r.g):null,k:c.k||null,ng:!!c.ng}))`);
  assert.ok(cs.length>=3&&cs.length<=6,id+' 有 '+cs.length+' 個選項');
  for(const c of cs){assert.match(c.id,new RegExp('^'+id+'\\.\\d+$'),id+' 的代號');assert.ok(!c.s||/^(需要|敏捷|感知|力量|智力)/.test(c.s),c.id+' 的小字：'+c.s);assert.doesNotMatch(c.l,/危險|苦戰|大戰/,c.id);
   if(/^OSD/.test(id))assert.ok((c.tb&&c.tb.includes('bad'))||(c.k&&c.ng),c.id+' 沒有代價')}}
});

test('樓梯路況（二樓往上）：照種子決定、跟一樓那一段各自獨立；兩座樓梯不會同時堵死；三種路況都會出現；決定過就不再改',()=>{const g=setup();
 const r=J(g,"Array.from({length:300},(_,s)=>{G.sd=s;G.flags={};hStair2();const f=G.flags;const st=k=>f[k+'o']?0:f[k+'b']?1:f[k+'d']?2:-1;return [st('hsa2'),st('hsb2')]})");
 for(const [a,b] of r){assert.ok(a>=0&&b>=0,'每座都有路況');assert.ok(!(a===2&&b===2),'兩座同時堵死')}
 for(const v of [0,1,2]){assert.ok(r.some(x=>x[0]===v),'主樓梯出現過 '+v);assert.ok(r.some(x=>x[1]===v),'C 梯出現過 '+v)}
 const same=J(g,"Array.from({length:60},(_,s)=>{G.sd=s;G.flags={};hStair1();hStair2();const f=G.flags;return (f.hsa1o?0:f.hsa1b?1:2)===(f.hsa2o?0:f.hsa2b?1:2)})").filter(Boolean).length;assert.ok(same<55,'二樓那一段和一樓那一段不是同一個結果');
 const once=J(g,"(()=>{G.sd=42;G.flags={};hStair2();const a=JSON.stringify(G.flags);RNG();RNG();G.flags={};hStair2();return [a,JSON.stringify(G.flags)]})()");assert.equal(once[0],once[1],'同一個種子結果一樣');
 g.run("G.sd=1;G.flags={hst2:1,hsa2b:1,hsa2o:1}");g.run('hStair2()');assert.deepEqual(J(g,'G.flags'),{hst2:1,hsa2b:1,hsa2o:1});
});

test('主樓梯間 OSS（撤出點）：通暢就上樓；堵住要花時間清開，清開後記住；堵死只能繞去 C 梯或搭電梯；可以下地下室、撤出（醫院 PR 3：往上改接三樓 OT0，原本暫時接四樓）',async()=>{
 const at=(f)=>{const g=setup();g.run(`G.node='OSS';G.lv='OS';G.route=['O','OS'];G.flags=Object.assign({hst2:1,hpw:0},${JSON.stringify(f)})`);return g};
 assert.deepEqual(labels(at({hsa2o:1})),['上三樓','下地下室','撤出醫院']);
 assert.deepEqual(labels(at({hsa2b:1,hpw:1})),['把轉角的輪椅和機器搬開','從加護病房後面繞到逃生梯','搭電梯上三樓','下地下室','撤出醫院'],'有電、樓梯堵住：5 個選項');
 assert.deepEqual(labels(at({hsa2d:1})),['從加護病房後面繞到逃生梯','下地下室','撤出醫院'],'堵死');
 let g=at({hsa2b:1});await pick(g,'把轉角的輪椅和機器搬開',0);assert.equal(g.run('G.node'),'OT0');assert.equal(g.run('G.flags.hsa2o'),1,'清開記住');assert.equal(g.run("N.OSS.c.find(c=>c.id==='OSS.4').t"),'m','清開要一陣子');
 g=at({hsa2o:1});await pick(g,'上三樓');assert.equal(g.run('G.node'),'OT0');
 g=at({hsa2o:1});await pick(g,'下地下室');assert.equal(g.run('G.node'),'O3');assert.equal(g.run('G.flags.hfront'),1,'地下室的防火門要 hfront');
 g=at({hsa2d:1,hsb2b:1});await pick(g,'從加護病房後面繞到逃生梯');assert.equal(g.run('G.node'),'OSC');assert.deepEqual(labels(g),['把卡住的被服車和污衣袋清開','回主樓梯間','撤出醫院']);
 await pick(g,'把卡住的被服車和污衣袋清開',1);assert.equal(g.run('G.node'),'OT0');assert.equal(g.run('G.flags.hsb2o'),1);assert.ok(g.run('G.flags.osnoise')>=1,'清的時候出聲');
 g=at({hsa2b:1,hsb2o:1});await pick(g,'從加護病房後面繞到逃生梯');assert.deepEqual(labels(g),['從 C 梯上樓','回主樓梯間','撤出醫院']);await pick(g,'從 C 梯上樓');assert.equal(g.run('G.node'),'OT0');
 g=at({hsa2b:1,hsb2d:1});await pick(g,'從加護病房後面繞到逃生梯');assert.deepEqual(labels(g),['回主樓梯間','撤出醫院'],'C 梯也堵死時只剩回去');
 g=at({hsa2d:1,hsa2x:1});assert.match(g.run('N.OSS.tx()'),/風管/);g=at({hsa2d:1});assert.match(g.run('N.OSS.tx()'),/鐵鏈/);g=at({hsa2b:1});assert.match(g.run('N.OSS.tx()'),/輪椅/);
 g=at({hsb2d:1,hsb2x:1});assert.match(g.run('N.OSC.tx()'),/塌了/);g=at({hsb2b:1});assert.match(g.run('N.OSC.tx()'),/被服車/);
});

test('二樓的撤出點：三條路各有條件和代價，都回街區、都記撤出；撤出後再回來，從救護車道穿過急診和二樓直接到主樓梯間（主人 Q1、Q2 選 A）',async()=>{
 const out=async(l,res,pre)=>{const g=setup();g.run(`G.node='OSx';G.lv='OS';G.route=['O','OS'];G.flags={hst1:1,hsa1o:1,hst2:1,hsa2o:1,hpw:1};${pre||''}`);await pick(g,l,res);return g};
 let g=await out('原路走回去',0);assert.equal(g.run('G.node'),'Z0');assert.equal(g.run('G.flags.hspout'),1);assert.equal(g.run('G.flags.hwd2'),1);assert.equal(g.run("N.OSx.c[0].t"),'m','原路要花時間');
 g=await out('原路走回去',1);assert.equal(g.run('FT_LOG.length'),1,'原路可能撞上病人');
 g=await out('搭電梯下一樓');assert.equal(g.run('G.node'),'Z0');assert.ok(g.run('G.flags.ernoise')>=1,'電梯在急診旁邊，很吵');assert.equal(g.run("N.OSx.c[1].need"),'hpw','電梯要有電');
 g=await out('從加護病房的窗戶爬到雨遮上','ng');assert.equal(g.run('G.node'),'Z0');assert.ok(g.run('G.players[0].hp<G.players[0].max'),'翻失敗會受傷');assert.equal(g.run("N.OSx.c[2].k"),'AGI');
 const rs=J(g,"N.OSx.c.slice(0,3).flatMap(c=>(c.tb||[c.ok,c.ng].filter(Boolean)).map(r=>[c.id,[].concat((r.r||{}).flag||[]),r.go||c.go]))");assert.equal(rs.length,6);
 for(const [id,f,go] of rs){assert.ok(f.includes('hwd2')&&f.includes('hspout'),id+' 沒記撤出：'+f);assert.equal(go,'Z0',id)}
 // 回來：救護車道多一條穿過急診和二樓的路（一樓那條不出現）
 await pick(g,'回聖瑪莉醫院');assert.equal(g.run('G.node'),'Orv');assert.ok(labels(g).includes('穿過急診和二樓，回管制站的樓梯間'));assert.ok(!labels(g).includes('穿過急診，回樓梯間'),'上過二樓的不走一樓那條');assert.match(g.run('N.Orv.t'),/管制站後面的樓梯間/);
 await pick(g,'穿過急診和二樓，回管制站的樓梯間');assert.equal(g.run('G.node'),'OSrt');assert.deepEqual(labels(g),['貼著牆，照上次的路走','壓低身子，一路小跑到管制站','退回救護車道，回街區']);
 await pick(g,'貼著牆，照上次的路走',0);assert.equal(g.run('G.node'),'OSS');assert.ok(labels(g).includes('上三樓'),'清開或通暢的樓梯，回來還是通的');
 // 上過四樓、下過地下室、A.C.R.U. 期：沒有這條路
 for(const pre of ["G.route=['O','OS','OF']","G.route=['O','OS','OB']","G.route=['O','OS'];G.flags.acru=1"]){const g2=setup();g2.run(`G.flags.hspout=1;G.flags.hwd1=1;G.flags.hwd2=1;${pre}`);await g2.run("enterNode('Orv')");
  assert.ok(!labels(g2).includes('穿過急診和二樓，回管制站的樓梯間'),pre);assert.ok(!labels(g2).includes('穿過急診，回樓梯間'),pre);assert.doesNotMatch(g2.run('N.Orv.t'),/上次那個/,pre)}
 // 從急診撤出、還沒上過二樓：照舊走一樓那條
 const g3=setup();g3.run("G.flags.hspout=1;G.flags.hwd1=1;G.route=['O']");await g3.run("enterNode('Orv')");assert.ok(labels(g3).includes('穿過急診，回樓梯間'));assert.ok(!labels(g3).includes('穿過急診和二樓，回管制站的樓梯間'));
 // 從急診撤出、回來後上過二樓再離開（不是從二樓撤出）：兩條都沒有
 const g4=setup();g4.run("G.flags.hspout=1;G.flags.hwd1=1;G.route=['O','OS']");await g4.run("enterNode('Orv')");assert.ok(!labels(g4).includes('穿過急診，回樓梯間'));
});

test('3 號手術室（白目有白目的後果）：本文先給線索、選項不寫後果；硬開是收割者帶頭的大戰，之後二樓有感染者遊蕩、後面更危險；打贏有好東西',async()=>{const g=setup();
 const t=g.run('N.OSi.t');assert.match(t,/勿開/);assert.match(t,/呼吸聲/);assert.match(t,/一圈穿綠色手術衣的人/);assert.match(t,/麻醉藥車/,'有誘因');
 assert.match(g.run("N.OS3.t"),/圓形的小窗/);assert.match(J(g,"N.OS3.c[0].ok.t"),/3 號房的小窗後面有影子/,'前一張卡就有線索');assert.match(g.run("pwNow()?N.OS1.tx():N.OS1.tx()"),/3 號房/);
 const opt=J(g,"N.OSi.c.find(c=>c.id==='OSi.1')");assert.ok(!opt.s,'硬開的選項沒有小字');
 g.run("G.node='OSi';G.lv='OS';G.route=['O','OS'];G.zal={}");await pick(g,'撕掉膠帶，推開門');
 const f=J(g,'FT_LOG[0]');assert.ok(f.types.includes('harvester'),'強敵帶頭');assert.ok(f.n>=4,'一大群');assert.equal(f.mode,'ambush');
 assert.equal(g.run('G.flags.osroam'),1);assert.ok(g.run('G.alarm')>=6,'警戒一口氣到被盯上');
 assert.deepEqual(J(g,"N.OSi.c[1].ok.win.r.items"),{sedative:2,painkiller:2,adrenaline:1,surgkit:1});
 // 遊蕩之後：撤出、回來、清兩座樓梯的壞結果變重
 for(const [id,i] of [['OSx',0],['OSrt',0],['OSS',1],['OSC',1]]){const c=`N.${id}.c[${i}]`;g.run(`G.flags.osroam=0`);const w0=J(g,`tbW(${c})`);g.run(`G.flags.osroam=1`);const w1=J(g,`tbW(${c})`);
  const bad=a=>a.reduce((s,w,k)=>s+(g.run(`${c}.tb[${k}].g`)==='bad'?w:0),0)/a.reduce((s,w)=>s+w,0);assert.ok(bad(w1)>bad(w0),id+' 遊蕩之後壞結果比較多')}
 // 沒開門：不會遊蕩
 for(const i of [0,2,3]){const fl=J(g,`[N.OSi.c[${i}]].flatMap(c=>(c.tb||[c.ok,c.ng].filter(Boolean)).flatMap(r=>[].concat((r.r||{}).flag||[])))`);assert.ok(!fl.includes('osroam'),'OSi.'+i)}
});

test('二樓吵兩次以上，恢復室的人跟過來（OSw）；吵一次還不會',()=>{const g=setup();
 g.run("G.flags.osnoise=1");assert.equal(g.run("flagOk(N.OSw.cond)"),false);g.run("G.flags.osnoise=2");assert.equal(g.run("flagOk(N.OSw.cond)"),true);
 const n=J(g,"Object.keys(N).filter(k=>N[k].L==='OS').flatMap(k=>N[k].c.flatMap(c=>(c.tb||[c.ok,c.ng].filter(Boolean)).filter(r=>[].concat((r.r||{}).flag||[]).includes('osnoise')).map(()=>k)))").length;assert.ok(n>=15,'二樓出聲的結果有 '+n+' 個');
});

test('新寫的文字照旅館文字的標準：本文 100～160 字、每個結果 50～80 字（不算空白）；感染者不寫喪屍、殭屍、牠；穿防護衣的不寫成 A.C.R.U.',()=>{const g=setup();
 const ids=J(g,"dkList('OS')").concat(NEW());
 const r=J(g,`(()=>{const L=s=>(s||'').replace(/\\s/g,'').length;const out=[];for(const id of ${JSON.stringify(ids)}){const nd=N[id];out.push([id,'本文',L(nd.t),nd.t]);
  for(const c of nd.c)for(const x of (c.tb||[c.ok,c.ng].filter(Boolean))){out.push([c.id,'結果',L(x.t),x.t]);if(x.win)out.push([c.id,'打贏',L(x.win.t),x.win.t])}}return out})()`);
 for(const [id,k,n,t] of r){if(k==='本文')assert.ok(n>=100&&n<=160,id+' 本文 '+n+' 字');else assert.ok(n>=50&&n<=80,id+' '+k+' '+n+' 字：'+t);assert.doesNotMatch(t,/喪屍|殭屍|牠|A\.C\.R\.U\.|防護衣/,id)}
 const seg=J(g,"Object.values({p:XPL.OS.segIn({},'@p'),t:XPL.OS.segIn({},'@t'),r:XPL.OS.segIn({},'@r'),i:XPL.OS.segIn({},'@i')})");assert.equal(seg.filter(Boolean).length,4,'換段都有過場');
 // 一樓改過的上樓文字也照標準
 const one=J(g,"[N.OE13.c.find(c=>c.id==='OE13.0').ok.t,N.OE13.c.find(c=>c.id==='OE13.1').ok.t,...N.OE13.c.find(c=>c.id==='OE13.4').tb.map(r=>r.t),N.OE14.c[0].ok.t,...N.OE14.c[1].tb.map(r=>r.t),N.Orv.c.find(c=>c.id==='Orv.4').ok.t].map(s=>s.replace(/\\s/g,'').length)");
 for(const n of one)assert.ok(n>=50&&n<=80,'一樓上樓的文字 '+n+' 字');
});
