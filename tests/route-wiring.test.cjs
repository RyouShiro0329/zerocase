// 單向路線的接線直接寫在節點裡（Claude 2026-12-01，技術債整理第 3c-2 步）
// 第 3c-2 步起 src/engine_c_explore.js 的 buildRoute 不再改節點，只建對照表 RN。路線的接線都寫在各地點檔：
//  - ROUTE[地點].seq 的先後＝每個節點自己的 next（最後一張不檢查）；
//  - 搜索點（ROUTE[地點].search、節點的 sr）的引擎在 v0.95.1 拆掉了（主人 2026-12-25），再寫 search 或 sr 不會有任何作用，寫了就失敗；
//  - 上鎖的選項（技術債第 4 步把只留紀錄的 ROUTE[地點].lock 拿掉了，主人 2026-12-01 定案）：所有節點、隨機事件的選項，只要有 lock、lockT、door 任何一個，
//    就必須三個都有（lock 說明、lockT 備忘錄標題都不是空的、door:1），nomemo 只能是 1 或不寫；
//    原本 ROUTE.lock 記的 6 個鎖（LOCKED，用選項代號找）必須都還在（拿掉其中一個鎖會失敗，和原本的檢查一樣強）。
// 改了 ROUTE 卻忘了改節點（或反過來），這裡會失敗。
const test=require('node:test'),assert=require('node:assert');
const {load}=require('./helpers/game-vm.cjs');

// 原本 ROUTE.lock 的 6 筆（三樓 302、303 的房門、洗衣房布巾架、地下室鐵門、B2-17 的轎車、醫院四樓管制藥品櫃）
// 醫院 PR 4（2026-12-25）：管制藥品櫃從護理站（OF4.2）搬到自己的一張卡，代號改成 OFk.0，還是同一個鎖
const LOCKED=['A4.0','A4d.0','H1.1','G4.1','P4.0','OFk.0'];
const CHECK=`(()=>{const bad=[];
 for(const [L,R] of Object.entries(ROUTE)){
  R.seq.forEach((id,i)=>{const nd=N[id];if(!nd){bad.push(L+'：找不到節點 '+id);return}
   if(nd.L!==L)bad.push(id+'：不在地點 '+L);
   if(RN[id]!==L)bad.push(id+'：RN 不是 '+L);
   if(i<R.seq.length-1&&nd.next!==R.seq[i+1])bad.push(id+'：next 是 '+nd.next+'，路線上下一張是 '+R.seq[i+1])});
  if(R.search)bad.push(L+'：路線還寫著 search（搜索點的引擎拆掉了）');
  }
 const locked=new Set(),opts=[];
 for(const [id,nd] of Object.entries(N)){let cs=[];try{cs=nd.c||[]}catch(e){}if(Array.isArray(cs))for(const c of cs)opts.push([id,c])}
 for(const e of EVPOOL)for(const c of e.c||[])opts.push(['~'+e.id,c]);
 for(const [id,c] of opts){if(!c||(c.lock==null&&c.lockT==null&&c.door==null))continue;const k=id+'|'+(c.id||c.l);locked.add(c.id);
  if(typeof c.lock!=='string'||!c.lock)bad.push(k+'：上鎖選項沒有 lock 說明');
  if(typeof c.lockT!=='string'||!c.lockT)bad.push(k+'：上鎖選項沒有 lockT');
  if(c.door!==1)bad.push(k+'：上鎖選項沒有 door:1');
  if(c.nomemo!=null&&c.nomemo!==1)bad.push(k+'：nomemo 只能是 1')}
 for(const x of ${JSON.stringify(LOCKED)})if(!locked.has(x))bad.push(x+'：原本上鎖的選項沒有鎖了');
 for(const [id,nd] of Object.entries(N))if(nd&&nd.sr)bad.push(id+'：還寫著 sr（搜索點的引擎拆掉了）');
 return bad})()`;

test('路線的 next、上鎖選項都直接寫在節點裡，和 ROUTE 一致；沒有人再寫搜索點',()=>{
 const g=load();
 const bad=JSON.parse(g.run(`JSON.stringify(${CHECK})`));
 assert.deepEqual(bad,[]);
 // 確實有東西可查（路線、鎖都不是空的）
 const n=JSON.parse(g.run(`JSON.stringify({r:Object.keys(ROUTE).length,k:Object.values(N).reduce((a,nd)=>{let cs=[];try{cs=nd.c||[]}catch(e){}return a+(Array.isArray(cs)?cs.filter(c=>c&&c.lock).length:0)},0)})`));
 assert.ok(n.r>=10&&n.k>=6,'路線或鎖的數量不對：'+JSON.stringify(n));
});

test('buildRoute 不改任何節點：只建 RN 對照表',()=>{
 const g=load();
 const r=JSON.parse(g.run(`JSON.stringify((()=>{const before=JSON.stringify(N);for(const k of Object.keys(RN))delete RN[k];buildRoute();
  return {same:JSON.stringify(N)===before,rn:Object.keys(RN).sort(),want:[...new Set(Object.values(ROUTE).flatMap(R=>R.seq))].sort()}})())`));
 assert.ok(r.same,'buildRoute 改了節點');
 /* 醫院 PR 5（2026-12-25）：地下室的 seq 從 12 張變 3 張，總數 82 變 73，原本的「大於 80」不成立了；改成逐一比對 ROUTE 列的每一張（比只看總數嚴格），另外留一個不會是空表的下限 */
 assert.deepEqual(r.rn,r.want,'RN 和 ROUTE 列的不一樣');/* 街區 PR 3：封鎖線、地鐵站的 seq 各從 6 張變 3 張，總數 62 變 56，下限跟著改（逐一比對照舊） */assert.ok(r.rn.length>=50,'RN 沒有建起來：'+r.rn.length);
});

test('檢查抓得到漏改：改掉一個 next、又寫了搜索點、拿掉一個鎖或鎖的欄位都會失敗',()=>{
 const cases=[
  ["N.J1.next='J5'",/J1：next/],
  ["N.QXN.next='Q1'",/QXN：next/],/* 路線中間的一張（不是第一張） */
  ["ROUTE.J.search={J1:[]}",/J：路線還寫著 search/],
  ["delete N.A4.c[0].lockT",/A4\|A4\.0：上鎖選項沒有 lockT/],
  ["N.G4.c[1].nomemo=0",/G4\|G4\.1：nomemo 只能是 1/],
  ["N.H1.c[1].door=0",/H1\|H1\.1：上鎖選項沒有 door:1/],
  ["delete N.P4.c[0].lock",/P4\|P4\.0：上鎖選項沒有 lock 說明/],
  ["for(const k of ['lock','lockT','door','nomemo'])delete N.OFk.c[0][k]",/OFk\.0：原本上鎖的選項沒有鎖了/],
  ["N.B2.sr=1",/B2：還寫著 sr/]
 ];
 for(const [code,re] of cases){
  const g=load();g.run(code);
  const bad=JSON.parse(g.run(`JSON.stringify(${CHECK})`));
  assert.ok(bad.some(b=>re.test(b)),code+' 沒被抓到：'+JSON.stringify(bad));
 }
});
