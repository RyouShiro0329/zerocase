// T-027（主人 2026-12-11）：連線時分頭做（xpSplitResolve）的每個人各播一聲選項動作音，規則和單人相同
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');
const ST={STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2};
const TWO=[{kind:'custom',pid:'p1',name:'甲',st:ST,load:{}},{kind:'custom',pid:'p2',name:'乙',st:ST,load:{}}];
const FOLEY=['drawer','rummage','dooropen','doorclose','woodknock','step'];
// wait 換成記錄毫秒的替身；snd 換成記錄（每一聲回報 400 毫秒），不靠真的音訊
function setup(){const g=game({wait:'const wait=ms=>{(globalThis.WL=globalThis.WL||[]).push(ms);return Promise.resolve()};'});
 g.run(`newRun(${JSON.stringify(TWO)},{diff:'normal'},'mp');LOG=[];globalThis.SL=[];globalThis.WL=[];snd=(k,v,max)=>{SL.push(k);return 400};sfx=(k)=>{return 0};startFight=async()=>{};card=async()=>{};chapterCard=async()=>{};hazard=async()=>false;startCd=()=>{};reportEffects=()=>{};reportGround=()=>{};deathCheck=async()=>false;tickAll=async()=>true;qte=async()=>true;groundWait=async()=>false;dice=async()=>{};FAST=1`);return g}
function at(g,node,lv,pre){g.run(`G.lv='${lv}';G.sd=21;delete G.xp;xpSt();${pre||''}G.node='${node}';G.ev=null;G.phase='node';G.votes={};G.players.forEach(p=>p.items={});SL.length=0;WL.length=0`);assert.equal(g.run('xpSplit()'),true,node+' 是分頭做的房間')}
const idx=(g,id)=>{const i=g.run(`choices().findIndex(c=>c.id===${JSON.stringify(id)})`);assert.ok(i>=0,'找得到 '+id);return i};
const foley=g=>JSON.parse(g.run('JSON.stringify(SL)')).filter(k=>FOLEY.includes(k));

test('兩個人分頭翻：各播一聲、照隊伍順序，每一聲後面都有等待',async()=>{
 const g=setup();at(g,'A4b','A',"G.xp.seg='w';G.xp.k=4;");
 g.run(`G.votes.p1=${idx(g,'A4b.1')};G.votes.p2=${idx(g,'A4b.0')}`);await g.run('xpSplitResolve()');
 const sl=JSON.parse(g.run('JSON.stringify(SL)'));
 assert.deepEqual(sl.filter(k=>FOLEY.includes(k)&&k!=='step'),['drawer','drawer'],'兩個人各一聲：'+sl.join());
 const a=sl.indexOf('drawer'),b=sl.lastIndexOf('drawer'),pk=sl.indexOf('pickup');assert.ok(a<pk&&pk<b,'甲的動作音在甲的取得之前，乙的在之後：'+sl.join());
 const wl=JSON.parse(g.run('JSON.stringify(WL)'));assert.ok(wl.filter(ms=>Math.abs(ms-400*.5*Math.max(.4,g.run('UI.spd')))<1e-6).length>=2,'每一聲播完等半聲：'+wl.join());
 assert.equal(g.run('FOLEY_STEP'),0);
});
test('各自的聲音照各自的選項：開門的播開門聲、選項資料標 sfx 的照資料',async()=>{
 const g=setup();at(g,'B2','B');
 g.run(`G.votes.p1=${idx(g,'B2.1')};G.votes.p2=${idx(g,'B2.0')}`);await g.run('xpSplitResolve()');
 assert.deepEqual(foley(g).filter(k=>k!=='step'),['dooropen','rummage']);
});
test('檢定的選項擲完骰才播；沒有動作關鍵字的檢定選項不播（和單人相同）',async()=>{
 const g=setup();at(g,'B2p','B');g.run("globalThis.ORD=[];const _c=check;check=async(...a)=>{ORD.push('check');return _c(...a)};const _s=snd;snd=(k,v,m)=>{ORD.push(k);return _s(k,v,m)}");
 g.run(`G.votes.p1=${idx(g,'B2p.2')};G.votes.p2=${idx(g,'B2p.0')}`);await g.run('xpSplitResolve()');
 assert.deepEqual(foley(g).filter(k=>k!=='step'),['rummage'],'看交班簿（檢定、沒有關鍵字）不播，看監視器照單人退回翻找聲');
 const h=setup();at(h,'A4c','A',"G.xp.seg='w';");h.run("globalThis.ORD=[];const _c=check;check=async(...a)=>{const r=await _c(...a);ORD.push('check');return r};const _s=snd;snd=(k,v,m)=>{ORD.push(k);return _s(k,v,m)}");
 h.run(`G.votes.p1=${idx(h,'A4c.0')}`);await h.run('xpSplitResolve()');/* 只有甲動手：這一聲一定是翻屍體的 */
 const o=JSON.parse(h.run('JSON.stringify(ORD)')).filter(k=>k==='check'||FOLEY.includes(k)&&k!=='step');assert.deepEqual(o,['check','rummage'],'翻屍體：先擲骰再播：'+o.join());
});
test('門聲只在成功時播；敲、撬成敗都播',async()=>{
 const g=setup();
 await g.run("xpSoloFoley({l:'推開門',k:'STR'},true)");assert.deepEqual(foley(g),[]);
 await g.run("xpSoloFoley({l:'推開門',k:'STR'},false)");assert.deepEqual(foley(g),['dooropen']);
 g.run('SL.length=0');await g.run("xpSoloFoley({l:'用鐵撬撬開門',k:'STR'},true)");assert.deepEqual(foley(g),['woodknock']);
});
test('一個人分頭做、一個人投全隊的選項：分頭做的只播一聲，全隊的選項照原本的流程',async()=>{
 const g=setup();at(g,'B2p','B');const gi=idx(g,'B2p.3');
 g.run(`G.votes.p1=${idx(g,'B2p.1')};G.votes.p2=${gi};globalThis.DC=[];doChoice=async(i)=>{DC.push(i)}`);await g.run('xpSplitResolve()');
 assert.deepEqual(foley(g),['drawer']);assert.deepEqual(JSON.parse(g.run('JSON.stringify(DC)')),[gi]);
});
