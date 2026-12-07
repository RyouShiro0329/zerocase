// 三欄介面（v0.83.0，主人 2026-12-08 定案，docs/DESIGN.md「三欄介面」）的 Node 檢查：
// 1. 手機直拿轉向（#stage.r90）時，手指位移換算成區塊內捲動：手指往右＝內容往下（scrollTop += dx），手指往下＝內容往左（scrollLeft -= dy）。
//    移動不到 R90_DRAG_MIN（6 px）不算拖曳、不攔；拖曳後吃掉那次點擊；沒轉向時完全不攔。真的觸控拖曳在瀏覽器裡由 tests/r90-drag.cjs 檢查。
// 2. 設定裡的「戰鬥友軍角色卡」開關和 UI.partyCards 已拿掉，舊的本機存放鍵 zc-battle-party 載入時清掉。
// 3. 戰鬥底列五顆按鈕只有大字；普通攻擊清單「詳情」在最上方；返回在清單最後一個（固定在最下面靠 CSS）。
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {load}=require('./helpers/game-vm.cjs');

function rig(rot){const g=load();
 g.run(`globalThis.__st={classList:{contains:k=>k==='r90'&&${rot}}};
  globalThis.__log={id:'log',scrollTop:100,scrollLeft:50,scrollHeight:900,clientHeight:300,scrollWidth:300,clientWidth:300,parentElement:null};
  globalThis.__btn={id:'',parentElement:__log};
  globalThis.getComputedStyle=e=>e===__log?{overflowY:'auto',overflowX:'hidden'}:{overflowY:'visible',overflowX:'visible'};
  document.querySelector=s=>s==='#stage'?__st:null;
  globalThis.__ev=(x,y,extra)=>({target:__btn,touches:[{clientX:x,clientY:y}],cancelable:true,prevented:false,preventDefault(){this.prevented=true},stopped:false,stopPropagation(){this.stopped=true},...(extra||{})});`);
 return g}

test('轉向時拖曳：手指往右捲內容往下、往下捲內容往左；不到 6 px 不算拖曳',()=>{const g=rig(true);
 assert.equal(g.run('R90_DRAG_MIN'),6);
 g.run('r90TouchStart(__ev(200,200))');
 assert.equal(g.run('R90_T.el===__log'),true,'找到可以捲的祖先 #log');
 g.run('globalThis.m1=__ev(203,202);r90TouchMove(m1)');
 assert.equal(g.run('m1.prevented'),false,'5 px 以內不攔');assert.equal(g.run('__log.scrollTop'),100);
 g.run('globalThis.m2=__ev(230,190);r90TouchMove(m2)');
 assert.equal(g.run('m2.prevented'),true,'超過門檻就攔下瀏覽器預設動作');
 assert.equal(g.run('__log.scrollTop'),130,'手指往右 30 px，內容往下 30');
 assert.equal(g.run('__log.scrollLeft'),60,'手指往上 10 px，scrollLeft 加 10');
 g.run('r90TouchMove(__ev(220,190))');assert.equal(g.run('__log.scrollTop'),120,'接著從上一個位置算，往回 10');
 g.run('r90TouchEnd()');g.run('globalThis.c=__ev(0,0);r90Click(c)');
 assert.equal(g.run('c.stopped&&c.prevented'),true,'拖曳後那次點擊被吃掉');assert.equal(g.run('R90_T'),null);
 g.run('globalThis.c2=__ev(0,0);r90Click(c2)');assert.equal(g.run('c2.stopped'),false,'只吃一次');
});

test('轉向時只是點按（沒移動）：點擊照常；沒轉向時完全不攔',()=>{const g=rig(true);
 g.run('r90TouchStart(__ev(10,10));r90TouchEnd();globalThis.c=__ev(10,10);r90Click(c)');
 assert.equal(g.run('c.stopped'),false);
 const h=rig(false);h.run('r90TouchStart(__ev(200,200));globalThis.m=__ev(260,260);r90TouchMove(m);globalThis.c=__ev(0,0);r90Click(c)');
 assert.equal(h.run('R90_T'),null);assert.equal(h.run('m.prevented'),false);assert.equal(h.run('__log.scrollTop'),100);assert.equal(h.run('c.stopped'),false);
 const k=rig(true);k.run('r90TouchStart(__ev(1,1,{touches:[{clientX:1,clientY:1},{clientX:2,clientY:2}]}))');assert.equal(k.run('R90_T'),null,'兩指（縮放）不攔');
});

test('拿掉「戰鬥友軍角色卡」開關：沒有 UI.partyCards，舊存放鍵清掉，設定畫面沒有這一項',()=>{
 const removed=[];const g=load(undefined,{beforeRun:c=>{c.localStorage={getItem:k=>k==='zc-battle-party'?'0':null,setItem(){},removeItem:k=>removed.push(k)}}});
 assert.equal(g.run('"partyCards" in UI'),false);assert.deepEqual(removed,['zc-battle-party']);
 const src=fs.readFileSync(path.join(__dirname,'../src/ui_panels.js'),'utf8');
 assert.ok(!src.includes('戰鬥友軍角色卡')&&!src.includes('partyCards'),'設定畫面沒有開關');
 for(const f of fs.readdirSync(path.join(__dirname,'../src')).filter(f=>f.endsWith('.js')))assert.ok(!fs.readFileSync(path.join(__dirname,'../src',f),'utf8').includes('partyCards'),f+' 還有 partyCards');
});

test('戰鬥底列只有大字；普通攻擊「詳情」在最上方；返回在清單最後',()=>{const g=load();
 g.run(`newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},tal:'keen',sk:'aid',load:{'g:knife':1}}],{diff:'normal'},'solo');MYPID='p1';
  const f=newFoe(0,'infected',1,false);G.phase='fight';G.fight={foes:[f],order:[{k:'p',id:'p1',init:15},{k:'f',id:0,init:8}],turn:0,round:1,pend:{},group:['p1'],cur:null,tUsed:{},sl:{},hb:{},bg:{},P:1,loot:[],site:null,first:false};`);
 const main=g.run('FTAB=null;fightMenu(me())');
 assert.equal((main.match(/class="ch /g)||[]).length,5,'五顆按鈕');assert.ok(!main.includes('class="cm"'),'沒有副標小字');
 for(const t of ['普通攻擊','技能','對策','物品','行動'])assert.ok(main.includes(`<span class="cl">${t}</span>`),t);
 const atk=g.run("FTAB='atk';fightMenu(me())");
 assert.ok(atk.startsWith('<p class="note">'),'詳情在最上方');assert.ok(atk.indexOf('data-dt')<atk.indexOf('data-fa="atk"'),'詳情在武器前面');
 const back=g.run('backBtn()');assert.ok(back.includes('返回'));
 for(const t of ['atk','skill','tact','other'])assert.ok(g.run(`FTAB='${t}';fightMenu(me())`).endsWith(back),t+' 返回在最後');
});
