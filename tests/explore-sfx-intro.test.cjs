// v0.87.4 探索三項修正第一段（主人 2026-12-11 定案，docs/DESIGN.md「搜屍體的聲音」「310 老夫妻先自我介紹」）
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');
const ST='{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2}';
function setup(){
  const g=game();
  g.run(`newRun([{kind:'custom',pid:'p1',name:'甲',st:${ST},load:{}}],{diff:'normal'},'solo');LOG=[];FAST=1;startCd=()=>{};reportEffects=()=>{};spendTime=async()=>false;applyRes=async()=>{};dozeCheck=async()=>{};globalThis.OK=true;check=async()=>({ok:OK,crit:false,fumble:false})`);
  return g;
}
const keys=g=>g.events.filter(e=>e.t==='s').map(e=>e.d[0]);
const SFX=['A4c.0','A4c.3','AD6.1','AD6.2','B2.0','BD3.1','ED8.1','GD3.0','GD3.2','OF7.0','OB5.2'];
const find=id=>`Object.values(N).flatMap(n=>n.c||[]).find(c=>c.id===${JSON.stringify(id)})`;

test('搜屍體、翻人身上的 11 個選項都標 sfx:rummage；全遊戲只有這 11 個有 sfx',()=>{
  const g=setup();
  for(const id of SFX)assert.equal(g.run(`${find(id)}.sfx`),'rummage',id);
  const all=JSON.parse(g.run(`JSON.stringify(Object.values(N).flatMap(n=>n.c||[]).filter(c=>c.sfx!==undefined).map(c=>c.id).sort())`));
  assert.deepEqual(all,[...SFX].sort());
});

test('有 sfx 的選項播 sfx 指定的聲音，不照關鍵字播開櫃子聲（一般、檢定都一樣）',async()=>{
  const g=setup();
  g.run("N.__sfxX={L:'A',n:'測',t:'',c:[]};G.node='__sfxX';G.lv='A';G.ev=null;G.xp=null");
  for(const id of SFX){
    const c=JSON.parse(g.run(`(()=>{const c=${find(id)};return JSON.stringify({l:c.l,k:c.k||null})})()`));
    assert.equal(g.run(`optionFoley(${JSON.stringify(c.l)},'rummage')`),'drawer',id+' 的文字照關鍵字本來是開櫃子聲（關鍵字規則沒有動）');
    g.events.length=0;g.run(`N.__sfxX.c=[Object.assign({},${find(id)},{need:undefined,hide:undefined,blu:undefined,once:undefined})];SEARCH_CACHE.delete(N.__sfxX.c)`);
    await g.run(`${c.k?'doCheck':'doPlain'}(0,G.players[0])`);
    assert.deepEqual(keys(g),['rummage'],id+' '+c.l);
  }
  /* 沒有 sfx 的照舊看關鍵字 */
  for(const [fn,l,want] of [['doPlain','翻抽屜裡的文件','drawer'],['doCheck','搜倉庫的紙箱','drawer'],['doPlain','看看四周','rummage']]){
    g.events.length=0;g.run(`N.__sfxX.c=[{l:${JSON.stringify(l)},k:'STR',d:10,ok:{},ng:{}}];SEARCH_CACHE.delete(N.__sfxX.c)`);await g.run(`${fn}(0,G.players[0])`);
    assert.deepEqual(keys(g),[want],l);
  }
});

test('關鍵字規則維持原樣：A1w.1、ED8.3、BM0.4 照舊播開櫃子聲',()=>{
  const g=setup();
  for(const id of ['A1w.1','ED8.3','BM0.4']){
    assert.equal(g.run(`${find(id)}.sfx`),undefined,id);
    assert.equal(g.run(`optionFoley(${find(id)}.l,'rummage')`),'drawer',id);
  }
});

test('310 老夫妻：旁白用名字之前，老太太先自我介紹；不出現全名「瓊・哈蒙」',()=>{
  const g=setup();
  const A=JSON.parse(g.run(`JSON.stringify(N.A4f.c.map(c=>({id:c.id,l:c.l,t:c.ok.t})))`));
  const by=Object.fromEntries(A.map(c=>[c.id,c]));
  for(const c of A){
    assert.ok(!/哈蒙/.test(c.l+c.t),c.id+' 不出現姓氏');
    assert.ok(!/瓊|華特/.test(c.l),c.id+' 的選項文字（門還沒開）不出現名字');
    /* 第一次出現「瓊」一定在引號裡的自我介紹（我是瓊／我叫瓊） */
    const i=c.t.indexOf('瓊');if(i>=0)assert.ok(/^我(是|叫)瓊/.test(c.t.slice(i-2)),c.id+' 第一次出現「瓊」要是自我介紹');
    const w=c.t.indexOf('華特');if(w>=0)assert.ok(i>=0&&i<w&&/我先生(叫)?華特/.test(c.t),c.id+' 「華特」要先由老太太介紹');
  }
  assert.ok(by['A4f.0'].t.includes('「我是瓊，」她說，「這是我先生華特。」'));
  assert.ok(by['A4f.1'].t.includes('「我叫瓊，我先生叫華特。'));
  assert.equal(by['A4f.3'].l,'先看她先生的腿');
  assert.ok(by['A4f.3'].t.startsWith('門開了。「我是瓊，這是我先生華特。」老太太說。'));
  assert.ok(!/瓊|華特/.test(by['A4f.2'].t),'不出聲走過：不知道名字');
});

test('全旅館：旁白出現瓊、華特的地方，都要先帶著他們或先聽過介紹（elders／elderstay）',()=>{
  const g=setup();
  /* 姓氏只准出現在玩家讀到的值班紀錄 */
  const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
  const lines=src.split('\n').filter(l=>/哈蒙/.test(l)&&!/^\s*(\/\*|\/\/|→)/.test(l.trim())&&!/^\s*\/\*.*\*\/\s*$/.test(l));
  assert.equal(lines.length,1,'「哈蒙」只剩值班紀錄一處：'+lines.map(l=>l.slice(0,40)).join('｜'));
  assert.ok(lines[0].includes('310：「續住，哈蒙先生、太太'));
  /* E6 電話：鎖門路線（聽過介紹）才寫「瓊的聲音」；丟下他們的路線只寫老太太 */
  g.run("G.flags.elderstay=1");assert.ok(g.run(`${find('E6.0')}.ok.t`).includes('是瓊的聲音'));
  g.run("delete G.flags.elderstay;G.flags.elderleft=1");const t=g.run(`${find('E6.0')}.ok.t`);assert.ok(!/瓊/.test(t)&&t.includes('一個老太太在喊'));
  g.run("delete G.flags.elderleft");assert.ok(!/瓊|華特/.test(g.run(`${find('E6.0')}.ok.t`)),'沒遇過：電話裡沒有名字');
  /* 二樓吧台、藥袋：都要 elders（開門時介紹過） */
  assert.equal(g.run(`${find('B2b.3')}.need`),'elders');assert.equal(g.run(`N.AE3.dcond.need`),'elders');
  g.run("delete G.flags.elders");assert.equal(g.run(`N.B2b.tx()`),'');assert.ok(!/瓊|華特/.test(g.run(`${find('B2b.4')}.ok.t`)),'沒帶著他們：吧台往前走的文字沒有名字');
});
