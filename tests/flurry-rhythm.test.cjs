// 麥琪「趁勝追擊」四連擊的播放節奏（主人 2026-12-11 定案，docs/DESIGN.md「趁勝追擊的連打節奏」）。
// 用虛擬時鐘跑真正的 attack()：wait(ms) 只把時鐘往前撥，所以每一拳的開始時間、撞擊點可以精確比對。
// 數值（命中、傷害、耐久、格鬥節奏、亂數順序）由 maggie-remake、combat-characterization、replay 幾個既有測試鎖住，這裡只補「有畫面和沒畫面兩條路結果相同」。
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');
const VWAIT='const wait=ms=>{globalThis.__NOW=(globalThis.__NOW||0)+Math.max(0,ms||0);return Promise.resolve()};';
/* screen=true：有畫面（走固定拍子）；false：沒有 requestAnimationFrame（測試、背景分頁走的快速路） */
function setup({seq=[15,15,15,15],hp=100,screen=true}={}){
  const g=game({wait:VWAIT});
  g.run(`newRun([{kind:'maggie',pid:'p1',name:'甲',load:{}}],{diff:'normal',cd:'off'},'solo');
    globalThis.p=G.players[0];globalThis.M=[];out=t=>M.push(String(t));dice=async()=>{};push=()=>{};showDice=async()=>{};
    G.fight={foes:[Object.assign(newFoe(0,'infected',1,false),{n:'測試敵人',hp:${hp},max:100})],musicId:'t',first:false,noise:null,round:1,order:[],pend:{}};
    globalThis.SEQ=${JSON.stringify(seq)};globalThis.RI=0;r2=()=>{const a=SEQ[RI++%SEQ.length];return {a,s:a}};Math.random=()=>.5;
    globalThis.__NOW=1000;globalThis.performance={now:()=>__NOW};globalThis.S=[];const _sfx=sfx;sfx=function(k,...r){S.push([__NOW,k]);return _sfx(k,...r)};
    ${screen?'globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{};':''}p.rhy=3;`);
  return g;
}
const flurry=g=>g.run("execAct(p,{a:'atk',h:'R',t:0,sk:'m_flurry'})");
const fx=g=>JSON.parse(g.run('JSON.stringify(FLURRY.fx.map(x=>[x.t,x.hit?1:0,x.right]))'));
const gaps=a=>a.slice(1).map((x,i)=>x-a[i]);
const realMs=ms=>new Promise(r=>setTimeout(r,ms));

for(const [name,seq] of [['沒中、沒中、中、中',[2,2,15,15]],['中、沒中、中、沒中',[15,2,15,2]],['四下全中',[15,15,15,15]],['四下全空',[2,2,2,2]],['大失敗夾在中間',[15,1,15,15]]])
  test(`固定拍子：${name}，四下的間隔都等於 FLURRY.beat，左右交替，沒中也有一拳`,async()=>{
    const g=setup({seq});const beat=g.run('FLURRY.beat');await flurry(g);const F=fx(g);
    if(g.run("p.gear.some(x=>x.id==='knuckles'&&!x.drop)")){/* 大失敗可能讓指虎脫手，那是原本的規則，脫手後就不再出拳 */
      assert.equal(F.length,4,'四下都要有演出');
      assert.deepEqual(gaps(F.map(x=>x[0])),[beat,beat,beat]);
      assert.deepEqual(F.map(x=>x[2]),[0,1,0,1],'左、右、左、右');
      assert.deepEqual(F.map(x=>x[1]),seq.map(a=>a>=10?1:0),'每一拳的命中、沒中照骰子');}
    else assert.deepEqual(gaps(F.map(x=>x[0])),Array(F.length-1).fill(beat));
    const ev=g.events.filter(e=>e.t==='flurry');assert.equal(ev.length,F.length,'連線：每一下送一個 flurry 事件');
    assert.deepEqual(ev.map(e=>[e.d.s,e.d.hit,e.d.n,e.d.beat]),F.map((x,i)=>[i,x[1],4,beat]));
    assert.equal(g.events.filter(e=>e.t==='blunt').length,0,'不再走單下鈍擊演出');
    await realMs(180);const S=JSON.parse(g.run('JSON.stringify(S)'));
    assert.equal(S.filter(x=>x[1]==='fist').length,F.filter(x=>x[1]).length,'命中的每一拳一聲拳擊');
    assert.equal(S.filter(x=>x[1]==='miss').length,F.filter(x=>!x[1]).length,'沒中的每一拳一聲揮空');
    assert.deepEqual(S.filter(x=>x[1]==='fist').map(x=>x[0]),F.filter(x=>x[1]).map(x=>x[0]),'拳擊聲在出拳那一刻播（撞擊段在 200 毫秒，和血條更新同時）');
  });
test('拍子可調而且真的被用到：改成 240 毫秒，間隔跟著變',async()=>{const g=setup({seq:[2,15,2,15]});g.run('FLURRY.beat=240');await flurry(g);assert.deepEqual(gaps(fx(g).map(x=>x[0])),[240,240,240])});
test('預設拍子是主人定案的數值',()=>{const g=setup();assert.equal(g.run('FLURRY.beat'),320);assert.equal(g.run('FLURRY.impact'),g.run('BLUNT_TIMING.impact'))});
test('中途打死：不停下來等倒地，剩下的拳照拍子補在牠身上（血量照實扣成負數）',async()=>{
  const g=setup({hp:3});const beat=g.run('FLURRY.beat');await flurry(g);const F=fx(g);
  assert.equal(F.length,4);assert.deepEqual(gaps(F.map(x=>x[0])),[beat,beat,beat]);
  assert.equal(g.run('G.fight.foes[0].dead'),1);assert.ok(g.run('G.fight.foes[0].hp')<-3,'後面的拳繼續扣');
  assert.equal(g.run('flurryLive()'),false,'整招結束後要關掉，之後打死敵人照舊等倒地演出');
});
test('整招的長度：最後一拳的圖播完才結束（3 拍＋最後一拳的長度）',async()=>{
  const g=setup();const t0=g.run('__NOW');await flurry(g);assert.equal(g.run('__NOW')-t0,3*g.run('FLURRY.beat')+g.run('BLUNT_TIMING.total'));
  const m=setup({seq:[15,15,15,2]});const t1=m.run('__NOW');await flurry(m);assert.equal(m.run('__NOW')-t1,3*m.run('FLURRY.beat')+m.run('FLURRY.whiff'));
});
for(const [name,seq,hp] of [['有中有空',[15,2,15,2],100],['全空',[2,2,2,2],100],['中途打死',[15,15,15,15],3],['大失敗',[1,15,1,15],100]])
  test(`數值不受演出影響：${name}，有畫面和沒畫面的結果、紀錄文字一樣`,async()=>{
    const a=setup({seq,hp,screen:true}),b=setup({seq,hp,screen:false});await flurry(a);await flurry(b);
    const st=g=>g.run("JSON.stringify({hp:G.fight.foes[0].hp,dead:G.fight.foes[0].dead||0,mc:G.fight.foes[0].mc||0,rhy:p.rhy,acc:p.rhyAcc,gear:p.gear.map(x=>[x.id,x.dur,x.drop||'']),ri:RI,log:M})");
    assert.equal(st(a),st(b));assert.equal(fx(b).length,0,'沒畫面時不排演出');
  });
test('別的招式不受影響：普通攻擊、破勢重擊照舊走單下鈍擊演出',async()=>{
  const g=setup();await g.run("execAct(p,{a:'atk',h:'R',t:0})");g.run('p.rhy=3');await g.run("execAct(p,{a:'atk',h:'R',t:0,sk:'m_break'})");
  assert.equal(g.events.filter(e=>e.t==='blunt').length,2);assert.equal(g.events.filter(e=>e.t==='flurry').length,0);assert.equal(fx(g).length,0);
});
/* ---- 隊友端：房主每一下送一個事件，隊友照自己的時鐘排 ---- */
function remote(arrivals,o={}){
  const g=setup();
  g.run(`ROLE='client';setG=s=>{G=s};SLASH_VFX.stateSeq=0;FLURRY.fx=[];globalThis.FASTSET=v=>{FAST=v};
    globalThis.feed=async(list)=>{const t0=__NOW;let seq=10;for(const [s,at,hit] of list){__NOW=Math.max(__NOW,t0+at);await playFlurryBeat({id:0,s,hit,n:4,beat:${o.beat||280},state:JSON.parse(JSON.stringify(G))},true,++seq)}}`);
  return g.run(`feed(${JSON.stringify(arrivals)})`).then(()=>g);
}
test('隊友端：事件晚到 0～110 毫秒（緩衝內），四下間隔仍然等於拍子',async()=>{
  const g=await remote([[0,0,1],[1,280+90,0],[2,560+20,1],[3,840+110,1]]);const F=fx(g);
  assert.deepEqual(gaps(F.map(x=>x[0])),[280,280,280]);assert.deepEqual(F.map(x=>x[2]),[0,1,0,1]);assert.deepEqual(F.map(x=>x[1]),[1,0,1,1]);
  assert.equal(F[0][0],1000+g.run('FLURRY.buffer'),'第一下延後一個緩衝起拍');
});
test('隊友端：照房主送來的拍子播，不是照自己的預設',async()=>{const g=await remote([[0,0,1],[1,240,1],[2,480,1],[3,720,1]],{beat:240});assert.deepEqual(gaps(fx(g).map(x=>x[0])),[240,240,240])});
test('隊友端：晚到超過緩衝的那一下收到就播，不會排到過去的時間',async()=>{
  const g=await remote([[0,0,1],[1,280+400,1],[2,960,1],[3,1240,1]]);const t=fx(g).map(x=>x[0]);
  assert.equal(t[1],1000+680,'晚到的那一下在收到的時間播');assert.ok(t[2]>=t[1]&&t[3]>t[2]);
});
test('隊友端：重複或過期的事件（序號不比目前新）不播',async()=>{
  const g=await remote([[0,0,1]]);const n=fx(g).length;await g.run("playFlurryBeat({id:0,s:1,hit:1,n:4,beat:280,state:JSON.parse(JSON.stringify(G))},true,5)");assert.equal(fx(g).length,n);
});
/* ---- 特效圖：先載好、讀圖範圍 ---- */
test('進戰鬥就先載鈍擊特效圖：隊伍裡有人帶冠軍指虎才載，同一場只叫一次；startFight 和隊友收到狀態都會叫',()=>{
  const g=setup();g.run('globalThis.Image=function(){};globalThis.LOADS=0;loadBluntVfx=()=>{LOADS++;return Promise.resolve(null)};FLURRY.pre=null');
  g.run('flurryPreload();flurryPreload()');assert.equal(g.run('LOADS'),1);
  g.run("G.fight={foes:[],musicId:'next'};flurryPreload()");assert.equal(g.run('LOADS'),2,'下一場戰鬥再確認一次');
  g.run("G.fight={foes:[],musicId:'no'};p.gear=[];flurryPreload()");assert.equal(g.run('LOADS'),2,'沒有人帶指虎就不載');
  assert.match(g.run('String(startFight)'),/flurryPreload\(\)/);assert.match(g.run('String(setG)'),/flurryPreload\(\)/);
});
test('畫圖：命中播完整 12 格、沒中只用前 4 格（揮拳弧線）而且會淡出；右拳是左右鏡射；讀圖不超出鈍擊圖',()=>{
  const g=setup();
  const r=JSON.parse(g.run(`(()=>{const calls=[];let scale=null,alpha=1;const ctx={save(){},restore(){},translate(){},scale(x){scale=x},set globalAlpha(v){alpha=v},get globalAlpha(){return alpha},drawImage(im,sx,sy,sw,sh){calls.push({sx,sy,sw,sh,scale,alpha,key:cur})}};let cur='';
    BLUNT_VFX.image={naturalWidth:1};const out={shake:{}};
    for(const reduced of [false,true])for(const hit of [true,false])for(const right of [0,1])for(let ms=0;ms<560;ms+=5){cur=[reduced?'r':'n',hit?'hit':'miss',right].join('|');const s=flurryDraw(ctx,{hit,right},ms,100,40,.5,220,reduced);if(s)out.shake[cur]=(out.shake[cur]||0)+Math.abs(s)}
    out.calls=calls;out.sheet=BLUNT_SHEET;return JSON.stringify(out)})()`));
  const S=r.sheet,frames=k=>new Set(r.calls.filter(c=>c.key===k).map(c=>c.sx/S.cw+4*(c.sy/S.ch)));
  for(const c of r.calls){assert.ok(c.sx>=0&&c.sy>=0&&c.sx+c.sw<=4*S.cw&&c.sy+c.sh<=3*S.ch,'讀圖超出 4×3 格');assert.equal(c.sw,S.cw);assert.equal(c.sh,S.ch)}
  assert.deepEqual([...frames('n|hit|0')].sort((a,b)=>a-b),[0,1,2,3,4,5,6,7,8,9,10,11]);
  assert.deepEqual([...frames('n|miss|0')].sort((a,b)=>a-b),[0,1,2,3],'沒中不能播到撞擊的格子');
  assert.ok(r.calls.filter(c=>c.key==='n|miss|0').some(c=>c.alpha<.5),'揮空要淡出');
  assert.ok(r.calls.filter(c=>c.key==='n|hit|0').every(c=>c.scale===1)&&r.calls.filter(c=>c.key==='n|hit|1').every(c=>c.scale===-1),'左拳原圖、右拳鏡射');
  assert.ok(r.shake['n|hit|0']>0&&r.shake['n|hit|1']>0,'命中敵人卡會晃');assert.equal(r.shake['n|miss|0'],undefined,'沒中敵人卡不晃');
  assert.equal(r.shake['r|hit|0'],undefined,'減少動態：不晃');assert.deepEqual([...frames('r|hit|0')],[5]);assert.deepEqual([...frames('r|miss|1')],[3]);
});
