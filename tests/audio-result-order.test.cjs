// v0.80.0（主人 2026-12-06 說「開始」定案）：事件音效在結果出來之後才播，而且同一件事只播一次。
// 1. 隨機意外：擲閃避之前不播；躲開只播 okA；被打中只播一次撞擊（hs；hs 是空字串才用 audio）。
// 2. 縱火客燃燒瓶、噴火兵噴火：爆炸聲 mimpact 在結果之後、有人被打中才播，一次攻擊一次（不管幾個目標）；全部躲開沒有爆炸聲。
// 3. 攀／爬選項：選項播過 step，接著移動不再補 step；翻找／抽屜＋腳步照舊。
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');
const ST='{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2}';
const log=g=>JSON.parse(g.run('JSON.stringify(SL)'));
function base(np=1){const g=game();const pl=Array.from({length:np},(_,i)=>`{kind:'custom',pid:'p${i+1}',name:'甲${i+1}',st:${ST},load:{}}`).join(',');
 g.run(`newRun([${pl}],{diff:'hard'},'solo');for(const q of G.players){q.max=100;q.hp=100;q.fe=0;q.inf=0;q.wounds={}}globalThis.p=G.players[0];LOG=[];woundImpact=async()=>{};deathCheck=async()=>false;push=()=>{};draw=()=>{};woundDeteriorate=async()=>{};globalThis.SL=[];const _s=sfx;sfx=function(k,v,m){SL.push(k);return _s(k,v,m)}`);return g}

// 每一種意外：[躲開時播的, 被打中時播的]
const HZ_EXPECT={tube:[['whoosh'],['thud']],cart:[['whoosh'],['thud']],floor:[['whoosh'],['thud']],vent:[['whoosh'],['claw']],window:[['whoosh'],['farshotsglass']],
 sign:[['whoosh'],['thud']],truck:[['glassbreak'],['thud']],ac:[['whoosh'],['thud']],pipe:[['whoosh'],['thud']],crow:[['whoosh'],['claw']]};
test('隨機意外：擲閃避前不播；躲開只播躲開聲、被打中只播一次撞擊，10 種都沒有疊音',async()=>{
 const ids=JSON.parse(base().run("JSON.stringify([...HAZ[1],...HAZ[2]].map(h=>h.id))"));
 assert.deepEqual(ids.slice().sort(),Object.keys(HZ_EXPECT).sort());
 for(const id of ids)for(const ok of [true,false]){const g=base();
  g.run(`G.node='A3c';G.lv='A';G.hazCd=0;RNG=()=>0;globalThis.HH=[...HAZ[1],...HAZ[2]].find(h=>h.id==='${id}');hzCands=()=>[HH];globalThis.BEFORE=null;check=async()=>{BEFORE=SL.slice();return {ok:${ok}}}`);
  await g.run('hazard(N.A3c)');
  assert.deepEqual(JSON.parse(g.run('JSON.stringify(BEFORE)')),[],`${id}：擲閃避前不能有聲音`);
  const got=log(g);assert.deepEqual(got,HZ_EXPECT[id][ok?0:1],`${id} ${ok?'躲開':'被打中'}`);
  assert.equal(new Set(got).size,got.length,`${id}：同一個音檔不能播兩次`);
 }
});

async function fire(type,np,ok){const g=base(np);
 g.run(`globalThis.f=newFoe(0,'${type}',1,false);f.n='敵人';f.hp=f.max=99;G.fight={foes:[f],round:1,order:[],cur:null,sl:{},hb:{},bg:{},escaped:[],tUsed:{}};G.phase='fight';G.lv='A';dice=async()=>{};armorOf=()=>0;statEffects=()=>[];foeDmg=async()=>5;globalThis.BEFORE=null;check=async()=>{if(!BEFORE)BEFORE=SL.slice();return {ok:${ok}}};f.charge={m:MOVES.${type}[0],rv:0}`);
 await g.run(type==='arsonist'?'arsAct(f)':`strike(f,MOVES.${type}[0],able())`);
 return {got:log(g),before:JSON.parse(g.run('JSON.stringify(BEFORE)'))}}
test('縱火客燃燒瓶：爆炸聲在結果之後，一次攻擊只播一次（單人、兩個目標都一樣）；全部躲開沒有爆炸聲',async()=>{
 for(const np of [1,2]){
  const hit=await fire('arsonist',np,false);
  assert.ok(!hit.before.includes('mimpact'),'擲閃避前不能有爆炸聲');
  assert.equal(hit.got.filter(k=>k==='mimpact').length,1,np+' 個目標被打中：爆炸聲剛好一次');
  assert.equal(hit.got[0],'mthrow','丟出去的聲音照舊在前面');
  const dodge=await fire('arsonist',np,true);
  assert.ok(!dodge.got.includes('mimpact'),np+' 個目標全部躲開：沒有爆炸聲');
  assert.equal(dodge.got.filter(k=>k==='whoosh').length,np,'每個躲開的人照舊播一次閃避聲');
 }
});
test('噴火兵噴火：爆炸聲在結果之後播一次（成功也只是部分命中，照樣被火掃到）',async()=>{
 for(const np of [1,2])for(const ok of [true,false]){const r=await fire('acru_flamer',np,ok);
  assert.ok(!r.before.includes('mimpact'),'擲閃避前不能有爆炸聲');
  assert.equal(r.got.filter(k=>k==='mimpact').length,1,`${np} 人 ${ok?'部分命中':'命中'}：一次`)}
});
test('縱火客丟向敵對陣營：命中也只播一次爆炸聲，不再播抓咬聲',async()=>{
 const g=base();g.run(`globalThis.f=newFoe(0,'arsonist',1,false);f.n='縱火客';f.hp=f.max=99;const a=newFoe(1,'infected',1,false);const b=newFoe(2,'infected',1,false);a.hp=a.max=b.hp=b.max=99;G.fight={foes:[f,a,b],round:1,order:[],cur:null,sl:{},hb:{},bg:{},escaped:[],tUsed:{}};G.phase='fight';dice=async()=>{};foeDmg=async()=>5;kill=async()=>{};r2=()=>({a:20,s:20});f.charge={m:MOVES.arsonist[0],rv:1}`);
 await g.run('arsAct(f)');const got=log(g);
 assert.equal(got.filter(k=>k==='mimpact').length,1);assert.ok(!got.includes('claw'));
});

function walker(){const g=base();g.run("FAST=1;card=async()=>{};chapterCard=async()=>{};hazard=async()=>false;startCd=()=>{};reportEffects=()=>{};reportGround=()=>{};tickAll=async()=>true;groundWait=async()=>false;spendTime=async()=>false;dozeCheck=async()=>{};evCands=()=>[]");return g}
test('攀爬選項：選項的 step 和移動的 step 合成一次；換節點的一般選項照舊播 rummage＋step',async()=>{
 // 同層：D2x「往上爬到頂樓」
 let g=walker();const L=g.run('N.D2x.L');
 g.run(`G.node='D2x';G.lv='${L}';G.lvSeen=['${L}'];G.flags['v_D2x']=1`);const c={i:g.run("choices().findIndex(c=>c.l==='往上爬到頂樓')")};assert.ok(c.i>=0,'找得到攀爬選項');
 SLreset(g);await g.run(`doPlain(${c.i},p)`);
 assert.equal(log(g).filter(k=>k==='step'||k==='stairs').length,1,'攀爬＋移動只有一次 step：'+log(g).join(','));
 // 一般移動：A3c → A4（直接 enterNode，沒有攀爬）照舊一次 step
 g=walker();g.run("G.node='A3c';G.lv='A';G.lvSeen=['A'];G.flags['v_A3c']=1");SLreset(g);await g.run("enterNode('A4')");
 assert.deepEqual(log(g).filter(k=>k==='step'),['step']);
 // 攀爬選項沒有移動、之後別的移動：step 不能被吃掉
 g=walker();g.run("G.node='A3c';G.lv='A';G.lvSeen=['A'];G.flags['v_A3c']=1;foleyPlay('step')");g.run("FOLEY_STEP=0");SLreset(g);await g.run("enterNode('A4')");
 assert.deepEqual(log(g).filter(k=>k==='step'),['step']);
 // 翻找＋腳步（v0.71.2）照舊兩個不同的聲音
 g=walker();g.run("G.node='A3c';G.lv='A';G.lvSeen=['A'];G.flags['v_A3c']=1");SLreset(g);g.run("foleyPlay('rummage')");await g.run("enterNode('A4')");
 assert.deepEqual(log(g).filter(k=>k==='rummage'||k==='step'),['rummage','step']);
});
function SLreset(g){g.run('SL.length=0')}
