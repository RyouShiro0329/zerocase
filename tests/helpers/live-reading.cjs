// 正式站探索：閱讀確認是原動作的收尾，仍須用真實按鈕完成，不能直接改 G 或略過探索。
const assert=require('node:assert/strict');
const idle=p=>p.waitForFunction(()=>!busy&&!G.busy&&!document.querySelector('#chp').classList.contains('typing'),null,{timeout:30000});
async function finishLiveChoice(p,{from,seed,step}){
 await idle(p);
 const state=await p.evaluate(()=>({node:G.node,phase:G.phase,sd:G.sd,reading:!!(G.gw&&G.gw.reading),go:G.gw&&G.gw.go,ground:(G.ground||[]).length}));
 assert.equal(state.sd,seed,'確認前固定種子必須維持原值');
 if(state.phase!=='gw')return null;
 assert.equal(state.node,from.node,'閱讀或地面物品確認前不能先換場景');
 assert.ok(state.reading||state.ground>0,'等待必須有閱讀結果或地面物品');
 assert.ok(typeof state.go==='string'&&state.go,'等待必須保留前進目的地');
 assert.equal(await p.locator('#choices [data-gwgo]:not([disabled])').count(),1,'只能有一個可按的前進確認');
 assert.equal(await p.locator('#choices [data-open="bag"]').count(),0,'確認區不再顯示重複背包按鈕');
 assert.equal(await p.locator('.topbar [data-open="bag"]').count(),1,'頂列背包必須保留');
 await p.locator('#choices [data-gwgo]:not([disabled])').click();
 await idle(p);
 const end=await p.evaluate(()=>({node:G.node,phase:G.phase,sd:G.sd}));
 assert.equal(end.sd,seed,'確認後固定種子不能改變');
 assert.equal(end.phase,'node','確認後必須回到一般探索畫面');
 assert.notEqual(end.node,from.node,'確認後必須真的前進');
 return {step,from:state.node,to:end.node,kind:state.reading?'reading':'ground'};
}
module.exports={finishLiveChoice};
