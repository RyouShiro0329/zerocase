// v0.76.0 骰子序列演出與連打規則（主人 2026-11-30 定案於 PR #101，2026-12-02 搬到新版）：
// 1. 單體連打（一招打同一個敵人好幾下）：N 顆骰一次擲完、放進同一個面板；鎖定同一隻，目標中途倒下也繼續打在牠身上
//    （照樣造成傷害、血量照實扣成負數），彈藥照扣，不轉移、不中止。
// 2. 左右開弓是兩次各自判定的攻擊：第一下打倒目標，第二下隨機轉打其他活著的敵人；沒有活著的敵人就停。
// 3. 敵人的多段攻擊也一次擲完、一個面板。
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');

function setup(gun,foes,extra=''){
  const g=game();
  g.run(`newRun([{kind:'custom',pid:'p1',name:'測試',tal:'keen',sk:'vital',st:{STR:3,AGI:2,CON:2,PER:3,INT:1,CHA:0},load:{}}],{diff:'normal',cd:'off'},'solo');
    globalThis.p=G.players[0];globalThis.__outs=[];globalThis.DS=[];out=(t)=>{__outs.push(String(t))};dice=async s=>{DS.push(s)};push=()=>{};
    ${gun?`globalThis.weapon=newGear('${gun}');weapon.mag=30;p.gear.push(weapon);p.hand.R=weapon.u;`:''}
    G.fight={foes:${JSON.stringify(foes)}.map((o,i)=>Object.assign(newFoe(i,'infected',1,false),{n:o.n,hp:o.hp,max:200,stun:99})),first:false,round:1,order:[],pend:{}};
    r2=()=>({a:16,b:16,s:16});Math.random=()=>.5;${extra}`);
  return g;
}

test('單體連打：目標第二下就死了，其餘照樣打在同一隻身上（血量扣成負數、彈藥照扣、不轉移、一個面板）',async()=>{
  const g=setup('mp5',[{n:'甲',hp:10},{n:'乙',hp:200}]);
  await g.run("attack(p,'R','auto5',0)");
  assert.equal(g.run('DS.length'),1,'五連發只開一個骰面板');
  assert.equal(g.run('DS[0].dice.length'),5,'面板有五顆骰');
  assert.ok(g.run('DS[0].dice.every(d=>d.t&&d.eq&&d.cls)'),'每顆骰都有結果徽章、算式與骰面顏色');
  const hp=g.run('G.fight.foes[0].hp');
  assert.ok(hp<0,`死亡後繼續打，血量照實顯示負數（實際 ${hp}）`);
  assert.equal((10-hp)%5,0,'五下傷害相同，全部算在甲身上');
  assert.equal(g.run('G.fight.foes[1].hp'),200,'沒有轉去打乙');
  assert.equal(g.run('weapon.mag'),25,'五發子彈都照扣');
  assert.equal(g.run('G.kills'),1,'只算擊殺一次');
  assert.equal(g.run('G.fight.foes[0].dead'),1);
});

test('單體連打：面板上的命中與落空就是實際結果（第 2 下落空就是真的沒打中）',async()=>{
  const g=setup('mp5',[{n:'甲',hp:200}],'let n=0;const seq=[16,2,16,16,16];r2=()=>{const a=seq[n++%5];return {a,b:a,s:a}};');
  await g.run("attack(p,'R','auto5',0)");
  assert.deepEqual(g.run('JSON.stringify(DS[0].dice.map(d=>d.t))'),JSON.stringify(['命中','落空','命中','命中','命中']));
  const hits=g.run("__outs.filter(t=>/傷害/.test(t)&&/擲骰/.test(t)).length");
  assert.equal(hits,4,'四下命中各寫一行傷害，落空那下沒有');
});

test('左右開弓：第一下打倒目標，第二下隨機轉打其他活著的敵人（兩個面板、各自判定）',async()=>{
  const g=setup(null,[{n:'甲',hp:1},{n:'乙',hp:200},{n:'丙',hp:200}],
    "const k1=newGear('knife'),k2=newGear('knife');p.gear.push(k1,k2);p.hand.R=k1.u;p.hand.L=k2.u;");
  assert.equal(g.run('canDual(p)'),true);
  await g.run("execAct(p,{a:'dual',h:'R',t:0})");
  assert.equal(g.run('DS.length'),2,'兩下各開一個面板');
  assert.equal(g.run('G.fight.foes[0].dead'),1);
  const l2=g.run('DS[1].label');
  assert.ok(/乙|丙/.test(l2)&&!/甲/.test(l2),`第二下轉打其他敵人（${l2}）`);
  assert.ok(g.run('G.fight.foes[1].hp<200||G.fight.foes[2].hp<200'),'另一隻確實受傷');
  const d1=g.run('1-G.fight.foes[0].hp');assert.ok(d1>=1&&d1<=4,'甲只挨了第一下');
});

test('左右開弓：轉打的對象是隨機挑的（亂數壓到最大挑最後一隻，壓到最小挑第一隻）',async()=>{
  for(const [rv,want] of [[.99,'丙'],[0,'乙']]){
    const g=setup(null,[{n:'甲',hp:1},{n:'乙',hp:200},{n:'丙',hp:200}],"const k1=newGear('knife'),k2=newGear('knife');p.gear.push(k1,k2);p.hand.R=k1.u;p.hand.L=k2.u;");
    g.run(`globalThis.__rv=${rv};RNG=()=>__rv`);
    await g.run("execAct(p,{a:'dual',h:'R',t:0})");
    assert.ok(g.run('DS[1].label').includes(want),`亂數 ${rv} 應該轉打${want}（${g.run('DS[1].label')}）`);
  }
});

test('左右開弓：第一下打倒目標、場上沒有其他敵人就停下（不開第二個面板）',async()=>{
  const g=setup(null,[{n:'甲',hp:1}],"const k1=newGear('knife'),k2=newGear('knife');p.gear.push(k1,k2);p.hand.R=k1.u;p.hand.L=k2.u;");
  await g.run("execAct(p,{a:'dual',h:'R',t:0})");
  assert.equal(g.run('DS.length'),1);
});

test('左右開弓：第一下沒打倒目標，第二下照樣打同一隻',async()=>{
  const g=setup(null,[{n:'甲',hp:200},{n:'乙',hp:200}],"const k1=newGear('knife'),k2=newGear('knife');p.gear.push(k1,k2);p.hand.R=k1.u;p.hand.L=k2.u;");
  await g.run("execAct(p,{a:'dual',h:'R',t:0})");
  assert.equal(g.run('DS.length'),2);
  assert.ok(g.run('DS[1].label').includes('甲'));assert.equal(g.run('G.fight.foes[1].hp'),200);
});

test('敵人連擊：三發骰一次擲完，放在同一個面板（玩家倒下才中止後面的結算）',async()=>{
  const g=setup(null,[{n:'甲',hp:200}]);
  g.run("hurt=()=>{};r2=()=>({a:12,b:12,s:12});globalThis.f=G.fight.foes[0]");
  await g.run("foeHit(f,MOVES.infected[0],p,3)");
  assert.equal(g.run('DS.length'),1,'三發只開一個面板');
  assert.equal(g.run('DS[0].dice.length'),3);
  assert.ok(g.run('DS[0].dice.every(d=>d.foe&&d.t&&d.eq)'));
  assert.equal(g.run("__outs.filter(t=>/擲骰/.test(t)&&/d20/.test(t)).length"),3,'三發各寫一行紀錄');
});

test('敵人單發攻擊與單顆檢定仍保留算式＋結果欄（v0.31.2 規則）',async()=>{
  const g=setup(null,[{n:'甲',hp:200}]);
  g.run("hurt=()=>{};r2=()=>({a:12,b:12,s:12});globalThis.f=G.fight.foes[0]");
  await g.run("foeHit(f,MOVES.infected[0],p,1)");
  assert.equal(g.run('DS.length'),1);
  assert.match(g.run('DS[0].result'),/12 \+ \d+ = \d+<\/span>/);
});

test('左右開弓的完整規則在詳情視窗看得到（v0.76.0，窄畫面按鈕小字會被截掉）；拿不了雙持時不顯示',()=>{
  const g=setup(null,[{n:'甲',hp:200}],"const k1=newGear('knife'),k2=newGear('knife');p.gear.push(k1,k2);p.hand.R=k1.u;p.hand.L=k2.u;");
  const h=g.run("dtBody(p,'hw')");
  assert.ok(h.includes('左右開弓'),'詳情沒有左右開弓');
  assert.ok(h.includes('第一下打倒目標時，第二下隨機轉打其他敵人；沒有其他敵人就停。'),'詳情沒寫轉移規則');
  const g2=setup('mp5',[{n:'甲',hp:200}]);
  assert.ok(!g2.run("dtBody(p,'hw')").includes('左右開弓'),'不能雙持時不該出現');
});
