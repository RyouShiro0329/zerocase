// 醫院 PR 5（Claude 2026-12-25，HANDOFF T-003）：地下室改成情境探索＋救護車道回訪
// 主人 2026-12-25 開工時選：不放白目點；A.C.R.U. 期也寫成完整一層；從救護車後門進來的反方向走；A.C.R.U. 期可以從地下室上四樓（docs/DESIGN.md「醫院情境探索與撤出點」）。
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');
function setup(){const g=game();g.run("newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');G.node='Z0';G.lv='Z';G.ev=null;LOG=[];globalThis.FT_LOG=[];startFight=async s=>{FT_LOG.push(s);G.fight={foes:[]};G.phase='fight'};card=async()=>{};chapterCard=async()=>{};hazard=async()=>false;startCd=()=>{};reportEffects=()=>{};reportGround=()=>{};deathCheck=async()=>false;tickAll=async()=>true;qte=async()=>true;check=async()=>({ok:true});FAST=1");return g}
const labels=g=>JSON.parse(g.run('JSON.stringify(choices().filter(visible).map(c=>c.l))'));
const J=(g,s)=>JSON.parse(g.run('JSON.stringify('+s+')'));
async function pick(g,l,res){g.run('G.alarm=0;G.ground=[]');const i=g.run(`choices().findIndex(c=>c.l===${JSON.stringify(l)}&&visible(c))`);assert.ok(i>=0,`${g.run('G.node')} 找不到選項：${l}（${labels(g).join('、')}）`);
 const r=res==null?'c.tb?c.tb.find(r=>r.g!=="bad"&&(!r.need||flagOk(r.need))&&(!r.hide||!flagOk(r.hide)))||c.tb[0]:c.ok':typeof res==='number'?`c.tb[${res}]`:`c.${res}`;
 await g.run(`(async()=>{const c=choices()[${i}];await applyRes(c,${r},G.players[0],false)})()`);if(g.run("G.phase==='gw'&&G.ground.length===0"))await g.run("groundGo(P('p1'))")}
/* 四種路線：旗標、固定的卡（照順序）、段落順序、抽幾張、條件卡、不該有的卡、條件卡在哪兩張之間、過場 */
const PRE_ONLY=['?OBk','OB2','OB2g','?OBw','OB3','OB4b','OB6b','?OBn'],ACRU_ONLY=['OBe','OBl','OBc','?OBp'];
const WAYS=[
 {n:'停電前後・從樓梯下來',fl:'{obpre:1,obacru:0,blackout:1}',fix:['O3','OB1','OB2','OB2g','OB3','OB4','OB4b','OB5','OB6','OB6b','OB7'],seg:['@s','@m','@u','@t'],r:[6,8],cond:'?OBn',at:['OB5','@t'],no:[...ACRU_ONLY,'OBa','OBz']},
 {n:'停電前後・從後門進來',fl:'{obpre:1,obacru:0,blackout:1,v_OBa:1}',fix:['OBa','OB6','OB6b','OB5','OB4b','OB4','OB3','OB2','OB2g','OB1','OBz'],seg:['@t','@u','@m','@s'],r:[5,8],cond:'?OBn',at:['OB4','@m'],no:[...ACRU_ONLY,'O3','OB7']},
 {n:'A.C.R.U. 期・從樓梯下來',fl:'{obpre:0,obacru:1,acru:1,shadow:1,blackout:1}',fix:['O3','OB1','OBe','OB4','OBl','OB5','OB6','OBc','OB7'],seg:['@s','@m','@u','@t'],r:[8,10],cond:'?OBp',at:['OB5','@t'],no:[...PRE_ONLY,'OBa','OBz']},
 {n:'A.C.R.U. 期・從後門進來',fl:'{obpre:0,obacru:1,acru:1,shadow:1,blackout:1,v_OBa:1}',fix:['OBa','OBc','OB6','OB5','OBl','OB4','OBe','OB1','OBz'],seg:['@t','@u','@m','@s'],r:[8,9],cond:'?OBp',at:['OB4','@m'],no:[...PRE_ONLY,'O3','OB7']}];
const all=g=>J(g,"Object.keys(N).filter(k=>N[k].L==='OB'&&k!=='OBN')").concat('OBy');
const resOf=c=>c.tb||[c.ok,c.ng].filter(Boolean);
const plans=(g,n=60)=>J(g,`Array.from({length:${n}},(_,s)=>XPL.OB.plan(subRng(seedKey(s,'xplan','OB')),{}))`);
/* 某個版本看得到的全部文字：[代號, [文字…]]（別的版本專用的卡、選項、結果不算） */
function texts(g,fl){g.run('G.flags='+fl);const ac=/obacru:1/.test(fl),skip=(ac?PRE_ONLY:ACRU_ONLY).map(x=>x.replace('?',''));
 const ids=J(g,`Object.keys(N).filter(k=>N[k].L==='OB'&&k!=='OBN'&&dkOk(N[k]))`).filter(k=>!skip.includes(k));
 const out=ids.map(id=>[id,J(g,`(()=>{const nd=N['${id}'],on=r=>(!r.hide||!flagOk(r.hide))&&(!r.need||flagOk(r.need)),o=[nd.tx?nd.tx():'',nd.t];for(const c of nd.c.filter(on)){o.push(c.l);for(const x of (c.tb||[c.ok,c.ng].filter(Boolean)).filter(on)){o.push(x.t);if(x.hz)o.push(x.hz.t,x.hz.ok.t,x.hz.ng.t);if(x.win)o.push(x.win.t);if(x.fight)o.push((x.fight.names||[]).join('、'))}}return o})()`)]);
 out.push(['過場',J(g,"['@s','@m','@u','@t'].map(t=>XPL.OB.segIn({},t)||'')")],['規則',[g.run('LV.OB.rule')]]);return out}

test('地下室是選擇卡地點：兩個版本、兩個方向各有自己的路線表；固定的卡一定在、照地理排，反方向就倒過來走，終點不一樣',()=>{const g=setup();
 assert.equal(g.run("isV2('OB')"),true);assert.deepEqual(J(g,'ROUTE.OB.seq'),['O3','OBN','OB7']);assert.equal(g.run("alZ('OB')"),'hospital','和醫院其他樓層共用一個警戒區域');
 for(const w of WAYS){g.run('G.flags='+w.fl);const kinds=new Set();assert.equal(g.run('XPL.OB.last'),w.fix.at(-1),w.n+' 的終點');
  for(const q of plans(g)){const m=w.n+'：'+q.join(',');const pos=w.fix.map(id=>q.indexOf(id));assert.ok(pos.every(p=>p>=0),'固定的卡都在：'+m);assert.deepEqual([...pos].sort((a,b)=>a-b),pos,'固定的卡順序不變：'+m);
   assert.deepEqual(q.filter(t=>t[0]==='@'),w.seg,'段落照地理：'+m);assert.equal(q.indexOf(w.fix[0]),1,'入口是第一張：'+m);assert.equal(q.at(-1),w.fix.at(-1),'最後一張：'+m);
   const r=q.filter(t=>t==='R').length;assert.ok(r>=w.r[0]&&r<=w.r[1],`抽 ${w.r} 張牌庫：${r}　${m}`);
   const k=q.indexOf(w.cond);assert.ok(k>q.indexOf(w.at[0])&&k<q.indexOf(w.at[1]),'吵兩次的條件卡：'+m);for(const x of w.no)assert.ok(!q.includes(x),'不該有 '+x+'：'+m);kinds.add(m)}
  assert.ok(kinds.size>=(w.r[1]-w.r[0]+1),w.n+' 每局的路線表不一樣：'+kinds.size);
  assert.equal(J(g,"['@s','@m','@u','@t'].map(t=>XPL.OB.segIn({},t))").filter(Boolean).length,3,w.n+' 三個過場（第一段不寫）');assert.equal(g.run(`XPL.OB.segIn({},'${w.seg[0]}')`),null)}
});

test('地下室的牌庫：22 張，1～7 兩個版本都有、8～14 停電前後、15～22 A.C.R.U. 期；每一段能抽的卡都比最多會抽的張數多；實際照引擎抽，不重複、每一張都抽得到',()=>{const g=setup();
 const deck=J(g,"dkList('OB').map(id=>[id,[].concat(N[id].seg),N[id].dcond||{}])");assert.equal(deck.length,22);
 deck.forEach(([id,seg,d],i)=>{assert.equal(id,'OBD'+(i+1));for(const x of seg)assert.ok('smut'.includes(x),id+' 的段落 '+x);assert.deepEqual(d,i<7?{}:i<14?{hide:'obacru'}:{need:'obacru'},id+' 的版本')});
 for(const w of WAYS){g.run('G.flags='+w.fl);const no=/obacru:1/.test(w.fl)?'hide':'need',okd=deck.filter(([,,d])=>!d[no]),need={};
  for(const q of plans(g)){let s='',n={};for(const t of q){if(t[0]==='@')s=t[1];else if(t==='R')n[s]=(n[s]||0)+1}for(const k in n)need[k]=Math.max(need[k]||0,n[k])}
  for(const [s,n] of Object.entries(need))assert.ok(okd.filter(([,seg])=>seg.includes(s)).length>=n+1,`${w.n} 段落 ${s} 會抽 ${n} 張，可抽的不夠`);
  const r=J(g,`(()=>{const o={},all={};let dup=0,wrong=[];for(let s=1;s<=400;s++){G.flags=${w.fl};G.sd=s;G.lv='OB';G.xp=null;const X=xpSt('OB');X.seen=[];let seg='',c=0,k=0;const got=[];for(const t of XPL.OB.plan(subRng(seedKey(s,'xplan','OB')),{})){if(t[0]==='@')seg=t.slice(1);else if(t==='R'){X.k=k++;const id=xpDraw(seg);if(id){c++;got.push(id);all[id]=1;if(![].concat(N[id].seg).includes(seg)||(N[id].dcond||{}).${no})wrong.push(id+seg)}}}if(new Set(got).size!==got.length)dup++;o[c]=(o[c]||0)+1}return {o,n:Object.keys(all).length,dup,wrong}})()`);
  const ks=Object.keys(r.o).map(Number);assert.ok(Math.min(...ks)>=w.r[0]-1&&Math.max(...ks)<=w.r[1],`${w.n} 抽到 ${JSON.stringify(r.o)}`);assert.equal(r.dup,0);assert.deepEqual(r.wrong,[]);assert.equal(r.n,okd.length,w.n+' 抽得到的卡')}
});

test('進門時決定版本：第 10 天起是 A.C.R.U. 期；人在地下室時跨日不會變；舊存檔停在地下室中間的，補記版本',async()=>{const g=setup();
 const enter=async(id,f)=>{g.run(`G.flags=${f};G.xp=null;G.node='OE13';G.lv='O';G.route=['O']`);await g.run(`enterNode('${id}')`);return J(g,'[G.flags.obpre,G.flags.obacru,obAcru(),obBack()]')};
 assert.deepEqual(await enter('O3','{hfront:1,blackout:1}'),[1,0,0,0]);assert.match(g.run('N.O3.t'),/禁止由此進入/);
 g.run('G.flags.acru=1');assert.equal(g.run('obAcru()'),0,'人還在地下室，不會突然變成 A.C.R.U. 期');assert.equal(g.run('hspLit()'),false,'燈也不會突然亮起來');g.run('G.flags.hgen=1');assert.deepEqual(J(g,'[hspGen(),hspLit()]'),[true,true],'開了發電機的人，跨日後發電機還是在轉');g.run('G.flags.hgen=0');assert.doesNotMatch(g.run('N.O3.t'),/門擋/);
 assert.deepEqual(await enter('OBa','{blackout:1}'),[1,0,0,1]);assert.match(g.run('N.OBa.t'),/擔架床/);
 assert.deepEqual(await enter('OBa','{blackout:1,shadow:1,acru:1}'),[0,1,1,1]);assert.match(g.run('N.OBa.t'),/發電車/);assert.equal(g.run('hspLit()'),true);assert.match(g.run('LV.OB.rule'),/電纜/);
 assert.deepEqual(await enter('O3','{hfront:1,blackout:1,shadow:1,acru:1}'),[0,1,1,0]);assert.match(g.run('N.O3.t'),/門擋/);
 // 舊存檔（v0.91.0 以前）停在地下室中間：沒有 obpre／obacru，路線表接著走，走得到盡頭
 for(const [f,v,end] of [["{blackout:1,v_O3:1,v_OB1:1}",[1,0],'OB7'],["{blackout:1,acru:1,v_OBa:1,v_OB1:1}",[0,1],'OBz']]){g.run(`G.flags=${f};G.xp=null;G.lv='OB';G.node='OB1'`);const last=g.run("xpSt('OB').q.at(-1)");assert.equal(last,end);assert.deepEqual(J(g,'[G.flags.obpre,G.flags.obacru]'),v)}
});

test('兩個版本的文字不會混在一起：A.C.R.U. 期燈全亮、有人巡邏，沒有柴油味和黑漆漆的走廊；停電前後沒有靴子聲和黑色電纜；共用的卡兩邊都說得通',()=>{const g=setup();
 const DARK=/柴油味|沒有燈|一片黑|摸黑|黑漆漆的走廊|防火門在身後/g,SOLDIER=/靴子|黑色制服|黑色的電纜|無線電|發電車|保溫毯|A\.C\.R\.U\. 隊員/g;
 const hits=(fl,re)=>texts(g,fl).flatMap(([id,a])=>a.flatMap(t=>[...t.matchAll(re)].map(m=>id+'：'+t.slice(Math.max(0,m.index-10),m.index+14))));
 const acru='{obpre:0,obacru:1,acru:1,shadow:1,blackout:1}',back=acru.replace('}',',v_OBa:1}'),pre='{obpre:1,obacru:0,blackout:1}',day1='{obpre:1,obacru:0}';
 for(const f of [acru,back])assert.deepEqual(hits(f,DARK),[],f);for(const f of [pre,day1,pre.replace('}',',v_OBa:1}'),'{obpre:1,obacru:0,blackout:1,hgen:1}'])assert.deepEqual(hits(f,SOLDIER),[],f);
 assert.ok(hits(pre,DARK).length>=5,'同一個規則在停電後抓得到：'+hits(pre,DARK).length);assert.ok(hits(acru,SOLDIER).length>=20,'同一個規則在 A.C.R.U. 期抓得到：'+hits(acru,SOLDIER).length);
 assert.ok(texts(g,acru).length>=26&&texts(g,pre).length>=26,'要掃到全部的卡');
 // 獨立審查（2026-12-25）抓到的矛盾：停電當晚才留下的東西，停電前看不到；過場不能和後面抽到的牌打架
 const SICK=/嘔吐物/g;assert.deepEqual(hits(day1,SICK),[],'赫克特是停電當晚才吐的');assert.ok(hits(pre,SICK).length>=1);
 const seg=(f,k)=>{g.run('G.flags='+f);return g.run(`XPL.OB.segIn({},'${k}')`)};assert.doesNotMatch(seg(back,'@s'),/沒有了|很安靜/,'後面還抽得到接電纜的牌（OBD15）');assert.doesNotMatch(seg(pre,'@u'),/濕/,'走窄道、鋪棧板過去的鞋子沒有濕');
 // 停電前（第 1 天）：機房、進氣井、太平間都還有電
 g.run('G.flags='+day1);assert.match(g.run('N.OB2.t'),/自動待機/);assert.match(g.run("N.OBz.c.find(c=>c.id==='OBz.2').ok.t"),/本來就開著一半/);assert.equal(g.run("N.OBz.c.find(c=>c.id==='OBz.2').d"),10);
 g.run('G.flags='+pre);assert.match(g.run("N.OBz.c.find(c=>c.id==='OBz.2').ok.t"),/關得很死/);assert.equal(g.run("N.OBz.c.find(c=>c.id==='OBz.2').d"),13);
 g.run("G.flags.hgen=1");assert.match(g.run("N.OBz.c.find(c=>c.id==='OBz.2').ok.t"),/發電機一轉/);assert.equal(g.run("N.OBz.c.find(c=>c.id==='OBz.2').d"),10,'發電機開著，百葉自己打開');
});

test('每張卡在每個版本都看得到 3～6 個選項、都有固定代號；牌庫每個選項都有代價；選項小字只寫需要什麼、檢定能力；地下室沒有白目點（主人 2026-12-25）',()=>{const g=setup();
 const retired=['OBa.1','OB2.2','OB2.3','OB2.4','OB6.2','OB7.0','OB7.5'],ids=[];
 for(const id of all(g)){const cs=J(g,`N['${id}'].c.map(c=>({id:c.id,s:c.s||'',l:c.l,k:c.k||null,tb:c.tb||null,ok:c.ok||null,ng:c.ng||null,karma:c.karma||0}))`);
  for(const w of WAYS){g.run(`G.flags=${w.fl};G.lv='${id==='OBy'?'O':'OB'}';G.node='${id}';G.route=['O']`);const only=(/obacru:1/.test(w.fl)?PRE_ONLY:ACRU_ONLY).map(x=>x.replace('?',''));if(!only.includes(id))assert.ok(labels(g).length>=3&&labels(g).length<=6,`${id} 在「${w.n}」看得到 ${labels(g).length} 個選項`)}
  for(const c of cs){ids.push(c.id);assert.match(c.id,/^(O3|OB[A-Za-z0-9]*)\.\d+$/,id+' 的代號');assert.ok(!c.s||/^(需要|用掉|敏捷|感知|力量|智力|體質|統帥)/.test(c.s),c.id+' 的小字：'+c.s);assert.doesNotMatch(c.l,/危險|苦戰|大戰/,c.id);
   for(const r of resOf(c)){const f=r.fight;assert.ok(!f||f.n<=(id==='OBw'?3:2)&&!(f.types||[]).includes('predator'),c.id+' 是大戰：地下室不放白目點');assert.ok(!('karma' in (r.r||{})),c.id+' 動到善惡值，要先問主人')}
   if(/^OBD/.test(id)){const pay=r=>!!(r.fight||r.hz||(r.p&&Object.keys(r.p).length)||(r.r&&r.r.use)||[].concat((r.r||{}).flag||[]).includes('obnoise'));assert.ok(resOf(c).some(pay),c.id+' 沒有代價')}}}
 assert.equal(new Set(ids).size,ids.length,'代號不重複');for(const x of retired)assert.ok(!ids.includes(x),x+' 已退役，不再使用');
});

test('「翻○○」搜一次就搜完：地下室沒有停留選項、沒有重複可選的選項；做完一件事就往前走',async()=>{const g=setup();
 assert.deepEqual(J(g,"Object.keys(N).filter(k=>N[k].L==='OB').flatMap(k=>N[k].c.filter(c=>c.stay||c.once||resStay(c)).map(c=>c.id));function resStay(c){return (c.tb||[c.ok,c.ng].filter(Boolean)).some(r=>r.stay)}".replace(/^(.*);function (.*)$/,"(()=>{function $2;return $1})()")),[]);
 g.run("G.flags={hfront:1,blackout:1};G.lv='O';G.node='OE13';G.route=['O'];G.sd=5");await g.run("enterNode('O3')");
 const seen=['O3'];for(let k=0;k<30&&g.run('G.node')!=='OB7';k++){g.run('G.players[0].items={}');await pick(g,labels(g).find(l=>/^(往前走|順著黃線走)$/.test(l))||labels(g).at(-1));const id=g.run('G.node');if(g.run('G.phase')==='fight')break;assert.ok(!seen.includes(id),'又回到 '+id+'：'+seen.join('→'));seen.push(id)}
 assert.ok(seen.length>=10,seen.join('→'));
});

test('地下室吵兩次以上：停電前後是跟在後面的人（OBn），A.C.R.U. 期是過來查看的穿黑色制服的人（OBp）；吵一次還不會',()=>{const g=setup();
 for(const id of ['OBn','OBp']){g.run('G.flags.obnoise=1');assert.equal(g.run(`flagOk(N.${id}.cond)`),false,id);g.run('G.flags.obnoise=2');assert.equal(g.run(`flagOk(N.${id}.cond)`),true,id);assert.equal(g.run(`N.${id}.c.length`),3,id)}
 for(const w of [WAYS[0],WAYS[2]]){g.run('G.flags='+w.fl);const n=J(g,`Object.keys(N).filter(k=>N[k].L==='OB'&&dkOk(N[k])).flatMap(k=>N[k].c.flatMap(c=>(c.tb||[c.ok,c.ng].filter(Boolean)).filter(r=>[].concat((r.r||{}).flag||[]).includes('obnoise')).map(()=>k)))`).length;assert.ok(n>=15,w.n+' 出聲的結果有 '+n+' 個')}
 assert.deepEqual(J(g,"Object.keys(N).filter(k=>N[k].L==='OB'||k==='OBy').flatMap(k=>N[k].c.flatMap(c=>(c.tb||[c.ok,c.ng].filter(Boolean)).filter(r=>r.fight).flatMap(r=>r.fight.names))).filter(n=>/黑色|制服|隊員|A\\.C/.test(n)&&n!=='A.C.R.U. 隊員')"),[],'敵人名字沿用既有的，配音和數值才對得上');
});

test('發電機：停電後才有這張卡；先修排風機就沒有廢氣，直接開會有；急診吵過兩次的，病人會從防火門下來；漏電的水與關掉發電機',async()=>{
 const at=async(f)=>{const g=setup();g.run(`G.sd=3;G.flags=Object.assign({hfront:1,obpre:1,obacru:0},${f});G.route=['O'];G.lv='O';G.node='OE13'`);await g.run("enterNode('OB2')");await pick(g,'往前走',0);return g};
 let g=await at('{}');assert.equal(g.run('G.node'),'OB3','停電前不會有發電機那張卡');
 g=await at('{blackout:1}');assert.equal(g.run('G.node'),'OB2g');await pick(g,'先修排風機，再把發電機開起來');assert.deepEqual(J(g,'[G.flags.hvent,G.flags.hgen,G.flags.hgenw||0,hspGen(),hspLit()]'),[1,1,0,true,true]);assert.equal(g.run('G.node'),'OB3');
 assert.ok(labels(g).includes('回機房拉掉這一段的電')&&labels(g).includes('回機房把發電機停掉'));await pick(g,'回機房把發電機停掉');assert.equal(g.run('hspGen()'),false);
 g=await at('{blackout:1}');await pick(g,'直接把發電機開起來');assert.equal(g.run('G.flags.hvent'),undefined);assert.equal(g.run('hspGen()'),true);
 g=await at('{blackout:1,ernoise:2}');await pick(g,'直接把發電機開起來');assert.equal(g.run('G.node'),'OBw');assert.equal(g.run("N.OBw.c[0].ok.fight.n"),3,'原本就有的那場戰鬥，隻數不變');
 g=await at('{blackout:1,ernoise:2}');await pick(g,'照膠帶上寫的，不要開',0);assert.equal(g.run('G.node'),'OB3');assert.ok(!labels(g).includes('回機房把發電機停掉'),'沒開就沒得關');
 g.run('G.flags.hgen=0');const wet=g.run("N.OB3.c[0].ng.p.hp");g.run('G.flags.hgen=1');assert.ok(g.run("N.OB3.c[0].ng.p.hp")<wet,'通了電，踩水更痛');
});

test('兩個出口：從樓梯下來的在救護車後門出去；從後門進來的走到防火門，折回去離開；A.C.R.U. 期可以上四樓；離開都記撤出、都有代價或條件',async()=>{const g=setup();
 const see=(id,fl)=>{g.run(`G.flags=${fl};G.lv='OB';G.node='${id}';G.route=['O','OB'];G.players[0].items={};if(N.${id}.onEnter)N.${id}.onEnter()`);return labels(g)};
 assert.deepEqual(see('OB7',WAYS[0].fl),['拉手動鏈條','撞開邊門','發動救護車，撞開鐵捲門']);assert.deepEqual(see('OB7','{obpre:1,obacru:0,blackout:1,hgen:1,obdoorkey:1}'),['按按鈕把鐵捲門打開','拉手動鏈條','用赫克特的鑰匙開邊門','發動救護車，撞開鐵捲門']);
 assert.deepEqual(see('OB7',WAYS[2].fl),['趁他們推輪床上車，從鐵捲門底下溜出去','躲在走廊，等他們裝完這一車','丟東西到廂型車另一邊','折回樓梯間，上四樓']);
 assert.deepEqual(see('OBz',WAYS[1].fl),['照原路走回卸貨區','從機房的進氣井爬上去','一口氣跑回卸貨區']);assert.deepEqual(see('OBz',WAYS[3].fl.replace('}',',obdoorkey:1}')),['從樓梯上四樓','照原路走回卸貨區','走回去，用赫克特的鑰匙開邊門','推一張空輪床，低著頭走出去']);
 const rs=J(g,"['OB7','OBz'].flatMap(id=>N[id].c.flatMap(c=>(c.tb||[c.ok,c.ng].filter(Boolean)).map(r=>[c.id,[].concat((r.r||{}).flag||[]),r.go||c.go])))");assert.ok(rs.length>=19);
 for(const [id,f,go] of rs){if(id==='OBz.0'||id==='OB7.10'){assert.equal(go,'O2');assert.ok(!f.includes('hspout'),'上四樓還沒離開醫院')}else{assert.ok(f.includes('hspout'),id+' 沒記撤出');assert.equal(go,'Z0',id)}}
 // 原路走回去：兩個版本都剛好一個平安、一個遇到人
 for(const w of [WAYS[1],WAYS[3]]){g.run('G.flags='+w.fl);const t=J(g,"N.OBz.c.find(c=>c.id==='OBz.1').tb.filter(r=>(!r.need||flagOk(r.need))&&(!r.hide||!flagOk(r.hide))).map(r=>[r.g,!!r.fight,(r.fight||{names:['']}).names[0]])");assert.deepEqual(t.map(x=>x.slice(0,2)),[['mid',false],['bad',true]],w.n);assert.equal(t[1][2]==='A.C.R.U. 隊員',w===WAYS[3])}
 // 從樓梯上四樓
 const h=setup();h.run(`G.flags=${WAYS[3].fl};G.route=['O','OB'];G.lv='OB';G.node='OBz'`);await pick(h,'從樓梯上四樓');assert.equal(h.run('G.node'),'O2');assert.equal(h.run('G.flags.ofempty'),1);
 const k=setup();k.run(`G.flags=${WAYS[2].fl};G.route=['O','OB'];G.lv='OB';G.node='OB7'`);await pick(k,'折回樓梯間，上四樓');assert.equal(k.run('G.node'),'O2');assert.equal(k.run('G.flags.ofempty'),1);
 // 從四樓下來的已經去過四樓，防火門開著也不會再出現
 const m=setup();m.run("G.flags={hfront:1,blackout:1,shadow:1,acru:1};G.route=['O','OS','OT','OF'];G.lv='OF';G.node='OF9'");await m.run("enterNode('O3')");m.run("G.node='OB7'");assert.ok(!labels(m).includes('折回樓梯間，上四樓'));m.run("G.node='OBz'");assert.ok(!labels(m).includes('從樓梯上四樓'));
});

/* 獨立審查（2026-12-25）抓到：入口原本有「不進去，從樓梯上四樓」，選了就不進地下室，後面的四樓撤出、救護車道卻都當作走過。改成走到兩頭才上得去 */
test('A.C.R.U. 期上四樓的路只在走完整層的兩頭：沒走過地下室不能抄近路，後面的文字和路才對得上',async()=>{const g=setup();
 assert.deepEqual(J(g,"Object.keys(N).filter(k=>N[k].L==='OB').flatMap(k=>N[k].c.filter(c=>(c.go||(c.ok||{}).go)==='O2').map(c=>c.id))").sort(),['OB7.10','OBz.0'],'上四樓的選項');
 g.run("G.flags={hfront:1,blackout:1,shadow:1,acru:1};G.route=['O','OS','OT'];G.lv='OT';G.node='OTS';G.sd=5");await g.run("enterNode('O3')");assert.deepEqual(labels(g),['聽走廊深處的聲音','往前走','看門底下那個門擋']);
 const seen=['O3'];for(let k=0;k<30&&g.run('G.node')!=='OB7';k++){if(g.run('G.phase')==='fight'){g.run("G.fight=null;G.phase='node'");await g.run("enterNode(G.after||N[G.node].next||'OBN')");seen.push(g.run('G.node'));continue}
  g.run('G.players[0].items={}');await pick(g,labels(g).at(-1));if(g.run('G.phase')!=='fight')seen.push(g.run('G.node'))}
 assert.equal(g.run('G.node'),'OB7',seen.join('→'));assert.ok(seen.length>=15,'走了 '+seen.length+' 張：'+seen.join('→'));
 await pick(g,'折回樓梯間，上四樓');assert.deepEqual(J(g,'G.route'),['O','OS','OT','OB','OF']);
 g.run("G.node='OF9'");assert.deepEqual(labels(g),['撤出醫院'],'地下室走過了');await pick(g,'撤出醫院');assert.equal(g.run('G.node'),'OFx');assert.match(g.run('N.OFx.tx()'),/走回地下室/);
 await g.run("enterNode('Orv')");assert.ok(!labels(g).includes('繞到後面，從救護車後門進地下室'));assert.match(g.run('N.Orv.t'),/已經走過一趟了/);
});

test('救護車道回訪：先穿過後面的停車場（OBy），退回去不算進過地下室；進去過的，救護車道不再有這條路，本文會寫；A.C.R.U. 期從正門旁邊也走這條',async()=>{
 const g=setup();g.run("G.flags={blackout:1,hspout:1};G.route=['O']");await g.run("enterNode('Orv')");assert.match(g.run('N.Orv.t'),/從裡面堵的/);assert.doesNotMatch(g.run('N.Orv.t'),/走過一趟/);
 await pick(g,'繞到後面，從救護車後門進地下室');assert.equal(g.run('G.node'),'OBy');assert.equal(g.run('G.lv'),'O');await pick(g,'退回去，回街區');assert.equal(g.run('G.node'),'Z0');assert.deepEqual(J(g,'G.route'),['O']);
 await g.run("enterNode('Orv')");await pick(g,'繞到後面，從救護車後門進地下室');await pick(g,'壓低身子，一口氣跑過去','ng');assert.equal(g.run('G.node'),'OBa');assert.deepEqual(J(g,'G.route'),['O','OB']);
 g.run("G.flags.hspout=1");await g.run("enterNode('Orv')");assert.ok(!labels(g).includes('繞到後面，從救護車後門進地下室'));assert.match(g.run('N.Orv.t'),/後面的卸貨區，你們也已經走過一趟了/);assert.deepEqual(labels(g),['走到隔壁的警察局','回街區']);
 // 停車場遇到誰看日子：A.C.R.U. 期是穿黑色制服的人，其他時候是感染者；兩邊都剛好兩種結果
 const h=setup();for(const [f,who] of [['{}','車子裡的病人'],['{acru:1}','A.C.R.U. 隊員']]){h.run('G.flags='+f);assert.deepEqual(J(h,"N.OBy.c[0].tb.filter(r=>(!r.need||flagOk(r.need))&&(!r.hide||!flagOk(r.hide))).map(r=>(r.fight||{names:['']}).names[0])"),['',who])}
 h.run("G.flags={acru:1,shadow:1,blackout:1};G.route=[]");await h.run("enterNode('O0')");await pick(h,'繞到後面，從救護車後門進地下室');assert.equal(h.run('G.node'),'OBy');await pick(h,'退回去，回街區');await h.run("enterNode('O0')");assert.ok(labels(h).includes('繞到後面，從救護車後門進地下室'),'退回去之後還能再來');
 for(const id of ['O0.3','Orv.0'])assert.equal(h.run(`(N.O0.c.concat(N.Orv.c)).find(c=>c.id==='${id}').ok.go`),'OBy');
});

test('線索接得起來：丹尼（解開他的人才會遇到；A.C.R.U. 期他被裝進屍袋）、對名單的人少誰、赫克特的紀錄、平面圖與鐵捲門鏈條',()=>{const g=setup();
 g.run('G.flags={obpre:1}');assert.equal(g.run('flagOk(N.OBk.cond)'),false);g.run('G.flags.b124free=1');assert.equal(g.run('flagOk(N.OBk.cond)'),true);
 g.run(`G.flags=${WAYS[2].fl}`);const list=()=>g.run("N.OBD18.c.find(c=>c.id==='OBD18.0').ok.t");assert.match(list(),/B-128/);assert.doesNotMatch(list(),/124/);assert.equal(g.run('N.OBl.tx()'),'');
 g.run('G.flags.b124free=1');assert.match(list(),/B-124/);assert.match(list(),/B-128/);assert.match(g.run('N.OBl.tx()'),/B-124/);
 assert.match(g.run('N.OFm.t+N.OFm.c.map(c=>(c.ok||{}).t).join("")'),/B-128/,'和四樓床底下的老太太對得上');
 g.run('G.flags={obpre:1,blackout:1}');for(const [id,k,f] of [['OB2.1','ok','hlog'],['OB5.1','ok','hlog'],['OBD6.1','ok','hlog'],['OBD10.0','ok','nursetip'],['OB1.0','tb','nursetip'],['OB1.0','tb','obmap']])assert.ok([].concat(g.run(`JSON.stringify([].concat(Object.values(N).flatMap(n=>n.c||[]).find(c=>c.id==='${id}').${k==='tb'?'tb[0]':k}.r.flag))`).match(/\w+/g)).includes(f),id+' 沒有 '+f);
 for(const [id,b] of [['OB2g.0','hlog'],['OB7.2','nursetip'],['OBz.2','obmap'],['OB6b.0','oblisten'],['OB7.6','obpeek'],['OBp.0','obpeek']])assert.equal(g.run(`Object.values(N).flatMap(n=>n.c||[]).find(c=>c.id==='${id}').bonusFlag`),b,id+' 的加成');
});

test('新寫的文字照旅館文字的標準：本文 100～160 字、每個結果 50～80 字（不算空白）；感染者不寫喪屍、殭屍、牠；穿黑色制服的人不寫成 A.C.R.U.',()=>{
 for(const w of [...WAYS,{fl:'{obpre:1,obacru:0}'},{fl:'{obpre:1,obacru:0,blackout:1,hgen:1}'},{fl:'{obpre:0,obacru:1,acru:1,b124free:1}'}]){const g=setup();g.run('G.flags='+w.fl);
  const r=J(g,`(()=>{const L=s=>(s||'').replace(/\\s/g,'').length;const out=[];for(const id of ${JSON.stringify(all(g))}){const nd=N[id];out.push([id,'本文',L(nd.t),nd.t]);
   for(const c of nd.c)for(const x of (c.tb||[c.ok,c.ng].filter(Boolean))){if(x.hz){out.push([c.id,'被抓住',99,x.t+x.hz.t]);for(const y of [x.hz.ok,x.hz.ng])out.push([c.id,'結果',L(y.t),y.t])}else out.push([c.id,'結果',L(x.t),x.t]);if(x.win)out.push([c.id,'打贏',L(x.win.t),x.win.t])}}return out})()`);
  for(const [id,k,n,t] of r){if(k==='本文')assert.ok(n>=100&&n<=160,id+' 本文 '+n+' 字');else if(k!=='被抓住')assert.ok(n>=50&&n<=80,id+' '+k+' '+n+' 字：'+t)}
  const every=J(g,"Object.keys(N).filter(k=>N[k].L==='OB'||k==='OBy').map(k=>[k,(N[k].tx?N[k].tx():'')+(N[k].t||'')+JSON.stringify(N[k].c||[])])").concat([['規則',g.run('LV.OB.rule')],['過場',g.run("['@s','@m','@u','@t'].map(t=>XPL.OB.segIn({},t)).join('')")]]);for(const [id,t] of every)assert.doesNotMatch(t.replace(/"names":\[[^\]]*\]/g,''),/喪屍|殭屍|牠|A\.C\.R\.U\.|防護衣/,id)}
});
