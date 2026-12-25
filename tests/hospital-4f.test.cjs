// 醫院 PR 4（Claude 2026-12-25，HANDOFF T-003）：四樓・4 West 改成情境探索＋樓梯間撤出點
// 主人定案：docs/DESIGN.md「醫院情境探索與撤出點」（2026-12-12）；四樓不放白目點、第 8 天起被搬空的四樓也寫成完整一層（2026-12-25）。
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');
function setup(){const g=game();g.run("newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');G.node='Z0';G.lv='Z';G.ev=null;LOG=[];globalThis.FT_LOG=[];startFight=async s=>{FT_LOG.push(s);G.fight={foes:[]};G.phase='fight'};card=async()=>{};chapterCard=async()=>{};hazard=async()=>false;startCd=()=>{};reportEffects=()=>{};reportGround=()=>{};deathCheck=async()=>false;tickAll=async()=>true;qte=async()=>true;check=async()=>({ok:true});FAST=1");return g}
const labels=g=>JSON.parse(g.run('JSON.stringify(choices().filter(visible).map(c=>c.l))'));
const J=(g,s)=>JSON.parse(g.run('JSON.stringify('+s+')'));
async function pick(g,l,res){g.run('G.alarm=0;G.ground=[]');const i=g.run(`choices().findIndex(c=>c.l===${JSON.stringify(l)}&&visible(c))`);assert.ok(i>=0,`${g.run('G.node')} 找不到選項：${l}（${labels(g).join('、')}）`);
 const r=res==null?'c.tb?c.tb.find(r=>r.g!=="bad"&&!r.need)||c.tb[0]:c.ok':typeof res==='number'?`c.tb[${res}]`:`c.${res}`;
 await g.run(`(async()=>{const c=choices()[${i}];await applyRes(c,${r},G.players[0],false)})()`);if(g.run("G.phase==='gw'&&G.ground.length===0"))await g.run("groundGo(P('p1'))")}
const FULL=['O2','OF1','OF2','OF3','OF4','OFk','OF4b','OF5','OF6','OF7','OF8','OF9'];/* 有病人 */
const GONE=['O2','OF1','OFs','OFt','OF4','OF5','OFm','OF7','OFc','OF9'];/* 搬空 */
const NEWFIX=['OFw','OFs','OFt','OFm','OFv','OFc','OFx'];/* 這次新寫（或整張重寫）的固定卡 */
const all=g=>J(g,"Object.keys(N).filter(k=>N[k].L==='OF'&&k!=='OFN')");
const resOf=c=>c.tb||[c.ok,c.ng].filter(Boolean);
const plans=(g,n=60)=>J(g,`Array.from({length:${n}},(_,s)=>XPL.OF.plan(subRng(seedKey(s,'xplan','OF')),{}))`);

test('四樓是選擇卡地點：兩個版本各有自己的路線表，照地理排（門口與休息區→病房→護理站→走廊深處→電梯與樓梯間），固定的卡一定在、順序不變',()=>{const g=setup();
 assert.equal(g.run("isV2('OF')"),true);assert.deepEqual(J(g,'ROUTE.OF.seq'),['O2','OFN','OF9']);assert.equal(g.run("alZ('OF')"),'hospital','和醫院其他樓層共用一個警戒區域');
 for(const [fl,fix,min,max,cond] of [['{ofpre:1}',FULL,5,8,'?OFw'],['{ofempty:1}',GONE,9,11,'?OFv']]){g.run('G.flags='+fl);const qs=plans(g),kinds=new Set();
  for(const q of qs){const m=q.join(',');const pos=fix.map(id=>q.indexOf(id));assert.ok(pos.every(p=>p>=0),'固定的卡都在：'+m);assert.deepEqual([...pos].sort((a,b)=>a-b),pos,'固定的卡順序不變：'+m);
   assert.deepEqual(q.filter(t=>t[0]==='@'),['@a','@b','@n','@c','@e'],'段落照地理：'+m);assert.equal(q.indexOf('O2'),1,'門口是第一張');assert.equal(q.at(-1),'OF9','最後一張是樓梯間');
   const r=q.filter(t=>t==='R').length;assert.ok(r>=min&&r<=max,`抽 ${min}～${max} 張牌庫：`+r);
   const k=q.indexOf(cond);assert.ok(k>q.indexOf('OF5')&&k<q.indexOf('@e'),'吵兩次的條件卡在走廊深處：'+m);
   const other=fix===FULL?['OFs','OFt','OFm','OFc','?OFv']:['OF2','OF3','OFk','OF4b','OF6','OF8','?OFw'];for(const x of other)assert.ok(!q.includes(x),'不該有另一個版本的卡 '+x+'：'+m);
   kinds.add(m)}
  assert.ok(kinds.size>=8,'每局的路線表不一樣：'+kinds.size)}
});

test('四樓的牌庫：22 張，1～7 兩個版本都有、8～14 有病人時、15～22 搬空後；每一段能抽的卡都比最多會抽的張數多，只抽自己那一段、自己那個版本的卡',()=>{const g=setup();
 const deck=J(g,"dkList('OF').map(id=>[id,[].concat(N[id].seg),N[id].dcond||{}])");assert.equal(deck.length,22);
 deck.forEach(([id,seg,d],i)=>{assert.equal(id,'OFD'+(i+1));for(const x of seg)assert.ok('abnce'.includes(x),id+' 的段落 '+x);
  assert.deepEqual(d,i<7?{}:i<14?{hide:'ofempty'}:{need:'ofempty'},id+' 的版本')});
 for(const [fl,no] of [['{ofpre:1}','need'],['{ofempty:1}','hide']]){g.run(`G.flags=${fl}`);const okd=deck.filter(([,,d])=>!d[no]);
  // 每一段最多會抽幾張，那一段至少要有那麼多張可以抽
  const need={};for(const q of plans(g)){let s='',n={};for(const t of q){if(t[0]==='@')s=t[1];else if(t==='R')n[s]=(n[s]||0)+1}for(const k in n)need[k]=Math.max(need[k]||0,n[k])}
  for(const [s,n] of Object.entries(need))assert.ok(okd.filter(([,seg])=>seg.includes(s)).length>=n+1,`${fl} 段落 ${s} 會抽 ${n} 張，可抽的只有 ${okd.filter(([,seg])=>seg.includes(s)).length} 張`);
  g.run("G.lv='OF';G.xp=null;xpSt('OF')");for(const seg of Object.keys(need)){g.run('G.xp.seen=[]');for(let k=0;k<8;k++){g.run('G.xp.k='+k);const id=g.run(`xpDraw('${seg}')`);
   if(id){assert.ok(J(g,`[].concat(N['${id}'].seg)`).includes(seg),id+' 不屬於 '+seg);assert.ok(!J(g,`(N['${id}'].dcond||{})`)[no],id+' 是另一個版本的牌')}}}}
});

test('進門時決定版本：前 7 天有病人；影子期、A.C.R.U. 期被搬空；人在四樓時跨日不會變，再進來一次才照當時的日子',async()=>{const g=setup();
 const enter=async f=>{g.run(`G.flags=${f};G.xp=null;G.node='OTS';G.lv='OT';G.route=['O','OS','OT']`);await g.run("enterNode('O2')")};
 await enter('{}');assert.equal(g.run('G.flags.ofpre'),1);assert.equal(g.run('G.flags.ofempty'),0);assert.match(g.run('LV.OF.rule'),/每張床都有約束帶/);
 g.run('G.flags.shadow=1');assert.equal(g.run('ofGone()'),0,'人還在四樓，不會突然變成空的');assert.match(g.run('N.O2.t'),/門鎖鬆開/);
 await enter('{shadow:1}');assert.equal(g.run('G.flags.ofempty'),1);assert.equal(g.run('ofGone()'),1);assert.match(g.run('LV.OF.rule'),/每一張床都是空的/);assert.match(g.run('N.O2.t'),/門擋/);assert.match(g.run('N.O2.tx()'),/靴印/);
 await enter('{shadow:1,acru:1}');assert.equal(g.run('ofGone()'),1);assert.match(g.run('N.O2.tx()'),/膠帶/);
 // 搬空之後，沒有病人的東西不能再寫有病人在動
 g.run("G.flags={ofempty:1}");for(const id of ['O2','OF1','OF4','OF5','OF7','OF9']){const t=J(g,`[N['${id}'].t,...N['${id}'].c.filter(visible).flatMap(c=>(c.tb||[c.ok,c.ng].filter(Boolean)).filter(r=>(!r.hide||!flagOk(r.hide))&&(!r.need||flagOk(r.need))).map(r=>r.t))]`).join('');assert.doesNotMatch(t,/床欄(跟著)?響|(?<!沒有)床欄的聲音|床欄一間/,id+' 搬空後還有床欄在響')}
});

test('搬空的四樓，每一張看得到的卡、選項、過場都不會寫病人在動（床欄響、約束帶繃緊、別的病房有人）；反向：有病人的版本寫得到',()=>{const g=setup();
 const ALIVE=/床欄[^。，]{0,8}(響|晃|聲音)|約束帶[^。，]{0,4}(繃|扯)|(隔壁|兩邊|別的)[^。]{0,6}病房[^。]{0,10}(響|叫|喊)/g,NO=/沒有[^。]{0,12}$|不[^。]{0,6}$/;
 const texts=fl=>{g.run('G.flags='+fl);const no=/ofempty/.test(fl)?'hide':'need',cond=no==='hide'?['OF2','OF2a','OF2b','OF2c','OF3','OF3b','OFk','OF4b','OF6','OFw','OF8','OFN']:['OFs','OFt','OFm','OFv','OFc','OFN'];
  const ids=J(g,`Object.keys(N).filter(k=>N[k].L==='OF'&&!(N[k].dcond||{}).${no})`).filter(k=>!cond.includes(k));
  const out=ids.map(id=>[id,J(g,`(()=>{const nd=N['${id}'],on=r=>(!r.hide||!flagOk(r.hide))&&(!r.need||flagOk(r.need)),o=[nd.tx?nd.tx():'',nd.t];for(const c of nd.c.filter(on)){o.push(c.l);for(const x of (c.tb||[c.ok,c.ng].filter(Boolean)).filter(on)){o.push(x.t);if(x.hz)o.push(x.hz.t,x.hz.ok.t,x.hz.ng.t);if(x.win)o.push(x.win.t)}}return o})()`)]);
  out.push(['過場',J(g,"['@b','@n','@c','@e'].map(t=>XPL.OF.segIn({},t))")],['規則',[g.run('LV.OF.rule')]]);return out};
 const hits=fl=>texts(fl).flatMap(([id,a])=>a.flatMap(t=>[...t.matchAll(ALIVE)].filter(m=>!NO.test(t.slice(0,m.index))).map(m=>id+'：'+t.slice(Math.max(0,m.index-12),m.index+16))));
 assert.ok(texts('{ofempty:1}').length>=24,'搬空版要掃到全部的卡');assert.deepEqual(hits('{ofempty:1}'),[]);assert.deepEqual(hits('{ofempty:1,shadow:1,acru:1}'),[]);assert.ok(hits('{ofpre:1}').length>=8,'同一個規則在有病人的版本要抓得到：'+hits('{ofpre:1}').length);
});

test('實際照引擎抽牌：有病人每局 5～8 張、搬空 8～11 張（前面的段落先抽走共用的卡，後面偶爾會少一兩張），不重複、每一張都抽得到',()=>{const g=setup();
 for(const [fl,min,max,n] of [['{ofpre:1}',5,8,14],['{ofempty:1}',8,11,15]]){const r=J(g,`(()=>{const o={},all={};let dup=0;for(let s=1;s<=600;s++){G.flags=${fl};G.sd=s;G.lv='OF';G.xp=null;const X=xpSt('OF');X.seen=[];let seg='',c=0,k=0;const got=[];for(const t of XPL.OF.plan(subRng(seedKey(s,'xplan','OF')),{})){if(t[0]==='@')seg=t.slice(1);else if(t==='R'){X.k=k++;const id=xpDraw(seg);if(id){c++;got.push(id);all[id]=1}}}if(new Set(got).size!==got.length)dup++;o[c]=(o[c]||0)+1}return {o,n:Object.keys(all).length,dup}})()`);
  const ks=Object.keys(r.o).map(Number);assert.ok(Math.min(...ks)>=min&&Math.max(...ks)<=max,`${fl} 抽到 ${JSON.stringify(r.o)}`);assert.equal(r.dup,0);assert.equal(r.n,n,fl+' 抽得到的卡')}
});

test('每張卡 3～6 個選項、都有固定代號；牌庫每個選項都有代價；選項小字只寫需要什麼、檢定能力；四樓沒有白目點（主人 2026-12-25）',()=>{const g=setup();
 for(const id of all(g)){const cs=J(g,`N['${id}'].c.map(c=>({id:c.id,s:c.s||'',l:c.l,k:c.k||null,tb:c.tb||null,ok:c.ok||null,ng:c.ng||null}))`);
  if(id!=='OF9')assert.ok(cs.length>=3&&cs.length<=6,id+' 有 '+cs.length+' 個選項');
  for(const c of cs){assert.match(c.id,/^((O2|OF[A-Za-z0-9]*)\.\d+|>OF2[abc])$/,id+' 的代號');assert.ok(!c.s||/^(需要|用掉|敏捷|感知|力量|智力|體質)/.test(c.s),c.id+' 的小字：'+c.s);assert.doesNotMatch(c.l,/危險|苦戰|大戰/,c.id);
   for(const r of resOf(c)){const f=r.fight;assert.ok(!f||(f.n<=2&&!(f.types||[]).includes('predator')),c.id+' 是大戰：四樓不放白目點')}
   if(/^OFD/.test(id)){const pay=r=>!!(r.fight||r.hz||(r.p&&Object.keys(r.p).length)||[].concat((r.r||{}).flag||[]).includes('ofnoise'));
    assert.ok(resOf(c).some(pay),c.id+' 沒有代價')}}}
 const ids=all(g).flatMap(id=>J(g,`N['${id}'].c.map(c=>c.id)`)).filter(x=>x);assert.equal(new Set(ids).size,ids.length,'代號不重複');assert.ok(!ids.includes('OF4.2'),'OF4.2 已退役，管制藥品櫃改用 OFk.0');
});

test('伸手可及：床邊的東西要檢定，沒拿到就被抓住（力量掙脫，掙不開被咬）；床尾、走廊這一側的碰得到',()=>{const g=setup();
 const hz=J(g,"Object.keys(N).filter(k=>N[k].L==='OF').flatMap(k=>N[k].c.filter(c=>c.ng&&c.ng.hz).map(c=>[c.id,c.k,c.ng.hz.st,!!c.ng.hz.ok.t,c.ng.hz.ng.p.hp<0&&c.ng.hz.ng.p.inf>0]))");
 assert.deepEqual(hz.map(x=>x[0]),['OF2a.1','OF2a.2','OF4b.0','OF6.0','OFD8.0','OFD9.0','OFD10.0','OFD11.0']);
 for(const [id,k,st,ok,bite] of hz){assert.equal(k,'AGI',id);assert.equal(st,'STR',id);assert.ok(ok&&bite,id)}
 assert.ok(!g.run('N.OF2a.c[0].k'),'床尾的病歷夾不用檢定');
 assert.deepEqual(J(g,"[N.O2.c.find(c=>c.id==='O2.1').ok.r,N.OFD19.c[0].ok.r.flag]"),[{flag:'ofpeek'},'ofpeek'],'先看清楚、先聽到動靜的人，動作比較穩');
});

test('四樓吵兩次以上：有病人時是扯斷約束帶的病人（OFw），搬空後是上來查看的穿黑色制服的人（OFv）；吵一次還不會',()=>{const g=setup();
 for(const id of ['OFw','OFv']){g.run('G.flags.ofnoise=1');assert.equal(g.run(`flagOk(N.${id}.cond)`),false,id);g.run('G.flags.ofnoise=2');assert.equal(g.run(`flagOk(N.${id}.cond)`),true,id)}
 for(const no of ['need','hide']){const n=J(g,`Object.keys(N).filter(k=>N[k].L==='OF'&&!(N[k].dcond||{}).${no}).flatMap(k=>N[k].c.flatMap(c=>(c.tb||[c.ok,c.ng].filter(Boolean)).filter(r=>[].concat((r.r||{}).flag||[]).includes('ofnoise')).map(()=>k)))`).length;assert.ok(n>=15,'出聲的結果有 '+n+' 個')}
 assert.deepEqual(J(g,"[N.OFv.c.find(c=>c.id==='OFv.1').ok.fight.names]").flat().every(x=>x==='A.C.R.U. 隊員'),true,'敵人名字沿用既有的，配音和數值才對得上');
});

test('407 的丹尼與管制藥品櫃：解開他才有密碼；櫃子換到自己的一張卡，鎖照舊；搬空後他已經被推走',async()=>{const g=setup();
 g.run("G.lv='OF';G.route=['O','OS','OT','OF'];G.flags={ofpre:1}");g.run("G.node='OFk'");assert.equal(g.run("choiceOk(choices().find(c=>c.id==='OFk.0'))"),false,'沒有密碼打不開');
 assert.ok(labels(g).includes('用磨亮的四個鍵一組一組試'));g.run('G.flags.ofkey=1');assert.equal(g.run("choiceOk(choices().find(c=>c.id==='OFk.0'))"),true);assert.ok(!labels(g).includes('用磨亮的四個鍵一組一組試'),'有密碼就不用試');
 g.run('G.flags={ofempty:1}');assert.equal(g.run('flagOk(N.OF3.cond)'),false);assert.equal(g.run('flagOk(N.OFk.cond)'),false);assert.match(g.run('N.OFt.t+N.OFt.n'),/407/);assert.match(g.run("N.OFm.t+N.OFm.c.map(c=>(c.ok||{}).t).join('')+N.OFD17.c[0].ok.t"),/B-128/,'漏掉的老太太和清單對得上');
 // 旅館／研究所那邊寫「你在醫院的病歷裡看過 B-118」（story_acru.js，看 arcfile）：兩個版本拿到 arcfile 的文字都要出現這個號碼
 const arc=J(g,"N.OF4.c.flatMap(c=>(c.tb||[c.ok]).filter(r=>[].concat((r.r||{}).flag||[]).includes('arcfile')).map(r=>r.t))");assert.equal(arc.length,2);for(const t of arc)assert.match(t,/B-118/);
});

test('四樓的撤出點：三條路各有條件和代價，都回街區、都記撤出；吊籃只有一台，三樓用過就沒有；撤出後從地下室回來',async()=>{
 const at=async(f,rt)=>{const g=setup();g.run(`G.lv='OF';G.route=${JSON.stringify(rt||['O','OS','OT','OF'])};G.flags=Object.assign({ofpre:1,hst1:1,hst2:1,hst3:1},${JSON.stringify(f||{})});G.node='OF9'`);await pick(g,'撤出醫院');assert.equal(g.run('G.node'),'OFx');return g};
 let g=await at();assert.deepEqual(labels(g),['原路走回去','下到一樓，推開往停車場的門','把床單綁成繩子，垂到三樓窗外的吊籃','回樓梯間']);assert.equal(g.run('G.flags.ofup'),1);
 await pick(g,'原路走回去',0);assert.equal(g.run('G.node'),'Z0');assert.equal(g.run('G.flags.hspout'),1);assert.equal(g.run("N.OFx.c[0].t"),'m','原路要花時間');
 g=await at();await pick(g,'下到一樓，推開往停車場的門');assert.equal(g.run('G.node'),'Z0');const alarm=J(g,"N.OFx.c[1].tb.map(r=>((r.p||{}).alarm||0)+((r.fight)?1:0)+((r.p||{}).hp?1:0))");assert.ok(alarm.every(x=>x>0),'門一推就響警鈴，每個結果都有代價：'+alarm);
 g=await at();await pick(g,'把床單綁成繩子，垂到三樓窗外的吊籃','ng');assert.equal(g.run('G.node'),'Z0');assert.ok(g.run('G.players[0].hp<G.players[0].max'),'失手會受傷');
 g=await at({hbask:1});assert.ok(!labels(g).includes('把床單綁成繩子，垂到三樓窗外的吊籃'),'三樓撤出時降下去的吊籃停在一樓');
 g=await at();await pick(g,'回樓梯間');assert.equal(g.run('G.node'),'OF9');assert.ok(labels(g).includes('下地下室'));
 const rs=J(g,"N.OFx.c.slice(0,3).flatMap(c=>(c.tb||[c.ok,c.ng].filter(Boolean)).map(r=>[c.id,[].concat((r.r||{}).flag||[]),r.go||c.go]))");assert.ok(rs.length>=8);
 for(const [id,f,go] of rs){assert.ok(f.includes('hspout'),id+' 沒記撤出：'+f);assert.equal(go,'Z0',id)}
 assert.deepEqual(J(g,"['ok','ng'].map(k=>N.OTx.c.find(c=>c.id==='OTx.2')[k].r.flag.includes('hbask'))"),[true,true],'三樓搭吊籃下去要記 hbask');
 // 原路照這次的來路寫：從地下室上來的走回地下室，不會寫到三樓、二樓；去過三樓、後來從地下室上來的也一樣（PR #180 審查抓到）；三樓醒來的病人只擋從三樓上來的人
 const seen=g=>J(g,"N.OFx.c[0].tb.filter(r=>(!r.need||flagOk(r.need))&&(!r.hide||!flagOk(r.hide))).map(r=>r.t)").join('')+g.run('N.OFx.tx()'),gone={ofpre:0,ofempty:1,shadow:1,acru:1,otroam:2};
 for(const rt of [['OB','OF'],['O','OS','OT','OB','OF']]){g=await at(gone,rt);const t=seen(g);assert.match(t,/地下室/,rt.join());assert.doesNotMatch(t,/下到三樓|二樓|急診|三樓醒來|三樓的交誼廳/,rt.join());assert.ok(J(g,"N.OFx.c[0].tb.filter(r=>r.g==='mid'&&(!r.need||flagOk(r.need))&&(!r.hide||!flagOk(r.hide)))").length===1,'剛好一個平安的結果：'+rt.join())}
 g=await at({otroam:1});assert.match(seen(g),/下到三樓/);assert.match(seen(g),/三樓醒來的那些/);assert.match(seen(g),/看到救護車道上的燈/);assert.doesNotMatch(seen(g),/地下室|黑色制服/);
 g=await at({});assert.doesNotMatch(seen(g),/三樓醒來的那些/,'沒吵醒 315 就不會有');
 g=await at(gone);assert.match(seen(g),/下到三樓/);assert.match(seen(g),/兩個穿黑色制服的人/,'A.C.R.U. 期急診門口有人站著（和 Orv.tx 對得上）');assert.doesNotMatch(seen(g),/看到救護車道上的燈/);
 // 撤出後再回來：從救護車後門進地下室
 g=await at();await pick(g,'原路走回去',0);await g.run("enterNode('Orv')");assert.ok(labels(g).includes('繞到後面，從救護車後門進地下室'));for(const l of labels(g))assert.doesNotMatch(l,/^穿過急診/,'上過四樓就不走樓上那條');
});

test('新寫的文字照旅館文字的標準：本文 100～160 字、每個結果 50～80 字（不算空白）；感染者不寫喪屍、殭屍、牠；穿黑色制服的人不寫成 A.C.R.U.',()=>{
 for(const fl of ['{ofpre:1}','{ofempty:1}','{ofempty:1,ofup:1,acru:1,shadow:1}']){const g=setup();g.run('G.flags='+fl);const ids=J(g,"dkList('OF')").concat(NEWFIX);
  const r=J(g,`(()=>{const L=s=>(s||'').replace(/\\s/g,'').length;const out=[];for(const id of ${JSON.stringify(ids)}){const nd=N[id];out.push([id,'本文',L(nd.t),nd.t]);
   for(const c of nd.c)for(const x of (c.tb||[c.ok,c.ng].filter(Boolean))){if(x.hz){out.push([c.id,'被抓住',99,x.t+x.hz.t]);for(const y of [x.hz.ok,x.hz.ng])out.push([c.id,'結果',L(y.t),y.t])}else out.push([c.id,'結果',L(x.t),x.t]);if(x.win)out.push([c.id,'打贏',L(x.win.t),x.win.t])}}return out})()`);
  for(const [id,k,n,t] of r){if(k==='本文')assert.ok(n>=100&&n<=160,id+' 本文 '+n+' 字');else if(k!=='被抓住')assert.ok(n>=50&&n<=80,id+' '+k+' '+n+' 字：'+t)}
  const every=J(g,"Object.keys(N).filter(k=>N[k].L==='OF').map(k=>[k,(N[k].tx?N[k].tx():'')+(N[k].t||'')+JSON.stringify(N[k].c||[])])");for(const [id,t] of every)assert.doesNotMatch(t.replace(/"names":\[[^\]]*\]/g,''),/喪屍|殭屍|牠|A\.C\.R\.U\.|防護衣/,id);
  assert.equal(J(g,"['@b','@n','@c','@e'].map(t=>XPL.OF.segIn({},t))").filter(Boolean).length,4,'換段都有過場')}
});
