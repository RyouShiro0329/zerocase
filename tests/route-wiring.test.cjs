// 單向路線的接線直接寫在節點裡（Claude 2026-12-01，技術債整理第 3c-2 步）
// 第 3c-2 步起 src/engine_c_explore.js 的 buildRoute 不再改節點，只建對照表 RN。路線的接線都寫在各地點檔：
//  - ROUTE[地點].seq 的先後＝每個節點自己的 next（最後一張不檢查）；
//  - ROUTE[地點].search：搜索點 sr:1、房間 next:搜索點、搜索點的選項裡有往每個房間的選項；反過來，有 sr 的節點一定列在某個 search；
//  - ROUTE[地點].lock 已不再套用，只留紀錄：每一筆都要在那個節點找到 lockT 相同的選項（用 lockT 找，不用選項文字），lock、door、nomemo 相同。
// 改了 ROUTE 卻忘了改節點（或反過來），這裡會失敗。
const test=require('node:test'),assert=require('node:assert');
const {load}=require('./helpers/game-vm.cjs');

const CHECK=`(()=>{const bad=[];const dest=c=>c&&(c.go||(c.ok&&c.ok.go));const listed=new Set();
 for(const [L,R] of Object.entries(ROUTE)){
  R.seq.forEach((id,i)=>{const nd=N[id];if(!nd){bad.push(L+'：找不到節點 '+id);return}
   if(nd.L!==L)bad.push(id+'：不在地點 '+L);
   if(RN[id]!==L)bad.push(id+'：RN 不是 '+L);
   if(i<R.seq.length-1&&nd.next!==R.seq[i+1])bad.push(id+'：next 是 '+nd.next+'，路線上下一張是 '+R.seq[i+1])});
  for(const [sid,rooms] of Object.entries(R.search||{})){const nd=N[sid];listed.add(sid);
   if(!nd||!R.seq.includes(sid)){bad.push(sid+'：搜索點不在路線上');continue}
   if(nd.sr!==1)bad.push(sid+'：搜索點沒有 sr:1');
   for(const r of rooms){if(!N[r]||N[r].L!==L){bad.push(sid+'：找不到房間 '+r);continue}
    if(N[r].next!==sid)bad.push(r+'：房間的 next 不是 '+sid);
    if(RN[r]!==L)bad.push(r+'：RN 不是 '+L);
    if(!(nd.c||[]).some(c=>dest(c)===r))bad.push(sid+'：沒有往 '+r+' 的選項')}}
  for(const [k,v] of Object.entries(R.lock||{})){const nid=k.split('|')[0];const hit=((N[nid]||{}).c||[]).filter(c=>c&&c.lockT===v.t);
   if(hit.length!==1){bad.push(k+'：'+nid+' 裡 lockT「'+v.t+'」的選項有 '+hit.length+' 個');continue}
   const c=hit[0];if(c.lock!==v.why)bad.push(k+'：lock 說明不同');if(c.door!==1)bad.push(k+'：沒有 door:1');
   if((c.nomemo||0)!==(v.nomemo?1:0))bad.push(k+'：nomemo 不同')}}
 for(const [id,nd] of Object.entries(N))if(nd&&nd.sr&&!listed.has(id))bad.push(id+'：有 sr 但沒有列在任何 ROUTE.search');
 return bad})()`;

test('路線的 next、搜索點、上鎖選項都直接寫在節點裡，和 ROUTE 一致',()=>{
 const g=load();
 const bad=JSON.parse(g.run(`JSON.stringify(${CHECK})`));
 assert.deepEqual(bad,[]);
 // 確實有東西可查（路線、搜索點、鎖都不是空的）
 const n=JSON.parse(g.run(`JSON.stringify({r:Object.keys(ROUTE).length,s:Object.values(ROUTE).reduce((a,R)=>a+Object.keys(R.search||{}).length,0),k:Object.values(ROUTE).reduce((a,R)=>a+Object.keys(R.lock||{}).length,0)})`));
 assert.ok(n.r>=10&&n.s>=7&&n.k>=6,'路線、搜索點或鎖的數量不對：'+JSON.stringify(n));
});

test('buildRoute 不改任何節點：只建 RN 對照表',()=>{
 const g=load();
 const r=JSON.parse(g.run(`JSON.stringify((()=>{const before=JSON.stringify(N);for(const k of Object.keys(RN))delete RN[k];buildRoute();
  return {same:JSON.stringify(N)===before,rn:Object.keys(RN).length}})())`));
 assert.ok(r.same,'buildRoute 改了節點');
 assert.ok(r.rn>80,'RN 沒有建起來');
});

test('檢查抓得到漏改：改掉一個 next、拿掉一個 sr、拿掉一個房間選項、拿掉一個鎖都會失敗',()=>{
 const cases=[
  ["N.OE5.next='OE7'",/OE5：next/],
  ["delete N.J2s.sr",/J2s：搜索點沒有 sr/],
  ["N.OF2.c.pop()",/OF2：沒有往 OF2c/],
  ["N.OF2a.next='OF3'",/OF2a：房間的 next/],
  ["delete N.A4.c[0].lockT",/A4\|302：有光的那間：A4 裡 lockT/],
  ["N.G4.c[1].nomemo=0",/nomemo 不同/],
  ["N.B2.sr=1",/B2：有 sr 但沒有列/]
 ];
 for(const [code,re] of cases){
  const g=load();g.run(code);
  const bad=JSON.parse(g.run(`JSON.stringify(${CHECK})`));
  assert.ok(bad.some(b=>re.test(b)),code+' 沒被抓到：'+JSON.stringify(bad));
 }
});
