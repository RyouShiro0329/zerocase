const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {game}=require('./helpers/audio-game.cjs');
const DIR=path.join(__dirname,'fixtures/saves');
function migrate(f){const g=game();g.run(`G=JSON.parse(${JSON.stringify(JSON.stringify(f.G))});G=migrateG(G)`);return {g,state:JSON.parse(g.run('JSON.stringify(G)'))}}
for(const file of fs.readdirSync(DIR).filter(f=>f.endsWith('.json'))){const fixture=JSON.parse(fs.readFileSync(path.join(DIR,file)));
 test('跨版本存檔 '+fixture.provenance.version+'：轉換、保留資料、重複載入',()=>{const {g,state:s}=migrate(fixture);
  assert.equal(s.node,fixture.expected.node);assert.equal(s.lv,fixture.expected.lv);assert.equal(s.flags.qa_preserve,1);assert.equal(s.clock,123);
  assert.equal(s.players[0].pid,fixture.G.players[0].pid);assert.deepEqual(s.players[0].items,fixture.G.players[0].items);assert.equal(s.players[0].hp,fixture.G.players[0].hp);assert.deepEqual(s.opts,fixture.G.opts);
  assert.ok(Number.isFinite(s.sd));assert.ok(Number.isFinite(s.stp));assert.ok(s.dk);assert.equal(s.stg,undefined);
  /* 技術債第 4 步（主人 2026-12-01 選 1）：v0.59 的選路格、v0.62 的走廊轉換刪掉了，原本這裡檢查 0.59.0 轉出 xp、清掉 dk.on.A、dk.ret，0.62.0 轉出 xp.mig，跟著拿掉；
     樣本改停在現在還有的節點（產生器 tests/fixtures/generate-saves.cjs），其他檢查照舊 */
  if(s.fight){assert.equal(s.fight.foes[0].fdmgTotal,0);assert.equal(s.fight.sneak,0);assert.deepEqual(s.fight.pend,{});assert.deepEqual(s.fight.order,[])}
  const again=JSON.parse(g.run('G=migrateG(G);JSON.stringify(G)'));assert.deepEqual(again,s,'重複轉換不得再次改變狀態');
  assert.equal(g.run('!!N[G.node]'),true,'轉換後節點必須存在');
 });
}
// 停在已經刪掉的節點的舊存檔（主人 2026-12-01：不做轉換，但不能當機或空白，要提示存檔太舊、請開新局）
test('舊存檔停在已刪除的節點（AK4、AH、A1r、舊事件格）：選單不給讀、讀檔與多人開房都擋下來並提示開新局',()=>{
 for(const [node,after] of [['AK4',null],['AH',null],['A1r',null],['B3',null],['A3','AH'],['E4',null]]){const g=game();
  const G0=JSON.parse(g.run("newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');JSON.stringify(G)"));
  Object.assign(G0,{node,lv:'A',after});const sv={G:G0,LOG:[['舊存檔','sys']]};
  assert.equal(g.run(`saveGone(${JSON.stringify(JSON.stringify(G0))}&&JSON.parse(${JSON.stringify(JSON.stringify(G0))}))`),true,node+' 應該被認出來');
  g.run(`globalThis.__t='';globalThis.__menu=0;globalThis.__game=0;toast=m=>{__t=m};showGame=()=>{__game++};globalThis.__sv=${JSON.stringify(JSON.stringify(sv))};LS.get=k=>k==='zc7-save'||k==='zc7-mpsave'?JSON.parse(__sv):null;globalThis.__h='';scr=h=>{__h=h};const hm=$('.hmain');if(hm&&!hm.children)hm.children=[]`);/* 測試環境沒有真的畫面：選單的 HTML 直接攔下來看（假的元素補上 children） */
  // 選單：讀取存檔的按鈕停用，寫明是舊版本的存檔
  const h=g.run("showMenu();__h");assert.ok(!/data-m="resume"/.test(h),node+'：選單不該給讀');assert.match(h,/舊版本的存檔，請重新開一局/);
  // 直接呼叫讀檔：不進遊戲、不丟錯、提示開新局，遊戲狀態不被換掉
  g.run("globalThis.__g0=G;showMenu=()=>{__menu++};resumeSolo()");assert.equal(g.run('__game'),0,node+'：不該進遊戲');assert.equal(g.run('__menu'),1);assert.match(g.run('__t'),/存檔停在已經拿掉的舊內容.*請重新開一局/);assert.equal(g.run('G===__g0'),true);
  // 多人開房讀存檔：一樣擋下來
  g.run("globalThis.__t='';LOBBY.load=null;showLobby=()=>{};onScr({},{m:'loadmp'})");assert.equal(g.run('LOBBY.load'),null,node+'：多人存檔不該被載入');assert.match(g.run('__t'),/存檔停在已經拿掉的舊內容/)}
 // 正常的存檔照常可以讀
 const g=game();const G0=JSON.parse(g.run("newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');G.node='A3';G.lv='A';JSON.stringify(G)"));
 assert.equal(g.run(`saveGone(JSON.parse(${JSON.stringify(JSON.stringify(G0))}))`),false);
 g.run(`globalThis.__game=0;showGame=()=>{__game++};globalThis.__sv=${JSON.stringify(JSON.stringify({G:G0,LOG:[]}))};LS.get=k=>k==='zc7-save'?JSON.parse(__sv):null;globalThis.__h='';scr=h=>{__h=h};const hm=$('.hmain');if(hm&&!hm.children)hm.children=[]`);
 assert.match(g.run("showMenu();__h"),/data-m="resume"/);g.run("run=()=>{};resumeSolo()");assert.equal(g.run('__game'),1);assert.equal(g.run('G.node'),'A3');
});
// 技術債第 4 步刪除 PR（二）（主人 2026-12-01 定案：不轉換，比照上面）：停在事件中途、G.ev 還是「第幾張」的舊存檔，或停在已經拿掉的事件，一樣擋下來
test('舊存檔停在事件中途（G.ev 是舊格式的第幾張，或事件代號已經不存在）：選單不給讀、讀檔與多人開房都擋下來並提示開新局；新格式照常讀',()=>{
 const base=()=>{const g=game();return {g,G0:JSON.parse(g.run("newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');JSON.stringify(G)"))}};
 for(const [tag,ev] of [['舊格式 18',18],['舊格式 0',0],['已拿掉的事件代號','lights_gone_test']]){const {g,G0}=base();
  Object.assign(G0,{node:'Y1',lv:'Y',ev,evSeen:[ev]});const sv={G:G0,LOG:[['舊存檔','sys']]};
  assert.equal(g.run(`saveGone(JSON.parse(${JSON.stringify(JSON.stringify(G0))}))`),true,tag+' 應該被認出來');
  g.run(`globalThis.__t='';globalThis.__menu=0;globalThis.__game=0;toast=m=>{__t=m};showGame=()=>{__game++};globalThis.__sv=${JSON.stringify(JSON.stringify(sv))};LS.get=k=>k==='zc7-save'||k==='zc7-mpsave'?JSON.parse(__sv):null;globalThis.__h='';scr=h=>{__h=h};const hm=$('.hmain');if(hm&&!hm.children)hm.children=[]`);
  const h=g.run("showMenu();__h");assert.ok(!/data-m="resume"/.test(h),tag+'：選單不該給讀');assert.match(h,/舊版本的存檔，請重新開一局/);
  g.run("globalThis.__g0=G;showMenu=()=>{__menu++};resumeSolo()");assert.equal(g.run('__game'),0,tag+'：不該進遊戲');assert.equal(g.run('__menu'),1);assert.match(g.run('__t'),/存檔停在已經拿掉的舊內容.*請重新開一局/);assert.equal(g.run('G===__g0'),true);
  g.run("globalThis.__t='';LOBBY.load=null;showLobby=()=>{};onScr({},{m:'loadmp'})");assert.equal(g.run('LOBBY.load'),null,tag+'：多人存檔不該被載入');assert.match(g.run('__t'),/存檔停在已經拿掉的舊內容/)}
 // 新格式（事件代號）停在事件中途：照常讀，事件內容對得上
 const {g,G0}=base();Object.assign(G0,{node:'Y1',lv:'Y',ev:'yh1a',evSeen:['yh1a']});
 assert.equal(g.run(`saveGone(JSON.parse(${JSON.stringify(JSON.stringify(G0))}))`),false);
 g.run(`globalThis.__game=0;showGame=()=>{__game++};globalThis.__sv=${JSON.stringify(JSON.stringify({G:G0,LOG:[]}))};LS.get=k=>k==='zc7-save'?JSON.parse(__sv):null;globalThis.__h='';scr=h=>{__h=h};const hm=$('.hmain');if(hm&&!hm.children)hm.children=[]`);
 assert.match(g.run("showMenu();__h"),/data-m="resume"/);g.run("run=()=>{};resumeSolo()");assert.equal(g.run('__game'),1);assert.equal(g.run('curNode().id'),'yh1a');
});
module.exports={migrate};
// 技術債第 4 步刪除 PR（三）（主人 2026-12-02 定案：不轉換）：停用的區域系統（v0.24.0～v0.38）拿掉了，「停在區域畫面的存檔換回出口節點」的轉換也一起拿掉。
// 停在區域畫面（Ah、Eh…）或 after 指到區域畫面的存檔由 saveGone 擋下；沒有 dl 的 v0.24～v0.40 存檔讀檔時本來就提示開新局。
// 區域系統留下的欄位（zv、zd、zc、zb、zevGo、zmove、旗標 zd_*）讀檔時直接忽略：存檔照常可以讀，不會被搬到別的地方。
test('區域系統的舊存檔：停在區域畫面的擋下來、提示開新局；沒有 dl 的提示舊版本；只帶著舊欄位的照常讀',()=>{
 const base=()=>{const g=game();return {g,G0:JSON.parse(g.run("newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');JSON.stringify(G)"))}};
 const env=(g,sv)=>g.run(`globalThis.__t='';globalThis.__menu=0;globalThis.__game=0;toast=m=>{__t=m};showGame=()=>{__game++};globalThis.__sv=${JSON.stringify(JSON.stringify(sv))};LS.get=k=>k==='zc7-save'||k==='zc7-mpsave'?JSON.parse(__sv):null;globalThis.__h='';scr=h=>{__h=h};const hm=$('.hmain');if(hm&&!hm.children)hm.children=[]`);
 for(const [node,lv,after] of [['Eh','E',null],['Ah','A',null],['A3','A','Ah']]){const {g,G0}=base();
  Object.assign(G0,{node,lv,after,zv:1,zd:{[lv]:1},zc:{[lv]:1},zevGo:null});const sv={G:G0,LOG:[['舊存檔','sys']]};
  assert.equal(g.run(`saveGone(JSON.parse(${JSON.stringify(JSON.stringify(G0))}))`),true,node+'／'+after+' 應該被認出來');env(g,sv);
  const h=g.run("showMenu();__h");assert.ok(!/data-m="resume"/.test(h),node+'：選單不該給讀');assert.match(h,/舊版本的存檔，請重新開一局/);
  g.run("globalThis.__g0=G;showMenu=()=>{__menu++};resumeSolo()");assert.equal(g.run('__game'),0);assert.match(g.run('__t'),/存檔停在已經拿掉的舊內容.*請重新開一局/);assert.equal(g.run('G===__g0'),true);
  g.run("globalThis.__t='';LOBBY.load=null;showLobby=()=>{};onScr({},{m:'loadmp'})");assert.equal(g.run('LOBBY.load'),null);assert.match(g.run('__t'),/存檔停在已經拿掉的舊內容/)}
 // v0.38 那時候的存檔沒有 dl：讀檔、多人開房都提示是舊版本
 {const {g,G0}=base();delete G0.dl;Object.assign(G0,{node:'A6',lv:'A',zv:1,zd:{},zc:{}});env(g,{G:G0,LOG:[]});
  assert.ok(!/data-m="resume"/.test(g.run("showMenu();__h")));g.run("showMenu=()=>{__menu++};resumeSolo()");assert.equal(g.run('__game'),0);assert.match(g.run('__t'),/舊版本的存檔/);
  g.run("globalThis.__t='';LOBBY.load=null;showLobby=()=>{};onScr({},{m:'loadmp'})");assert.equal(g.run('LOBBY.load'),null);assert.match(g.run('__t'),/舊版本的多人存檔/)}
 // 只帶著區域系統留下的欄位、停在現在還有的節點：照常讀，節點不變，舊欄位原樣留著沒人讀
 {const {g,G0}=base();Object.assign(G0,{node:'A6',lv:'A',zv:1,zd:{A:1},zc:{A:2},zb:{A6:2},zevGo:null,zmove:'A4'});G0.flags.zd_A=1;
  assert.equal(g.run(`saveGone(JSON.parse(${JSON.stringify(JSON.stringify(G0))}))`),false);env(g,{G:G0,LOG:[]});
  assert.match(g.run("showMenu();__h"),/data-m="resume"/);g.run("run=()=>{};resumeSolo()");assert.equal(g.run('__game'),1);assert.equal(g.run('G.node'),'A6','不會被搬到三樓走廊');
  assert.equal(g.run('G.zmove'),'A4','舊欄位直接忽略，不轉換也不刪');assert.ok(g.run("choices().filter(visible).length")>0,'畫面有選項，不會空白')}
});
