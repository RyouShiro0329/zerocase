const test=require('node:test'),assert=require('node:assert/strict');
const {finishLiveChoice}=require('./helpers/live-reading.cjs');
const seed=1161320155,from={node:'A1',phase:'node',sd:seed};
function page({state={},end={},counts={}}={}){
 let clicked=0,waits=0;
 const before={node:'A1',phase:'gw',sd:seed,reading:true,go:'A1w',ground:0,...state};
 const after={node:'A1w',phase:'node',sd:seed,...end};
 return {evaluate:async()=>clicked?after:before,waitForFunction:async()=>{waits++},locator:s=>({count:async()=>(counts[s]??(s==='#choices [data-open="bag"]'?0:1)),click:async()=>{clicked++}}),stats:()=>({clicked,waits})};
}
test('正式站閱讀確認：實際按既有前進按鈕一次，種子與三個原探索動作不被取代',async()=>{
 const p=page(),r=await finishLiveChoice(p,{from,seed,step:1});
 assert.deepEqual(r,{step:1,from:'A1',to:'A1w',kind:'reading'});assert.deepEqual(p.stats(),{clicked:1,waits:2});
});
test('一般畫面或戰鬥不會被當成確認步驟按掉',async()=>{
 for(const phase of ['node','fight']){const p=page({state:{phase}});assert.equal(await finishLiveChoice(p,{from,seed,step:1}),null);assert.equal(p.stats().clicked,0)}
});
test('反向檢查：錯種子、假等待、缺目的地、提早移動、重複按鈕、無背包或確認後未前進都失敗',async()=>{
 const variants=[
  {state:{sd:seed+1}},
  {state:{reading:false,ground:0}},
  {state:{go:null}},
  {state:{node:'A1w'}},
  {counts:{'#choices [data-gwgo]:not([disabled])':2}},
  {counts:{'#choices [data-open="bag"]':1}},
  {counts:{'.topbar [data-open="bag"]':0}},
  {end:{node:'A1'}},
  {end:{sd:seed+1}},
  {end:{phase:'fight'}}
 ];
 for(const variant of variants)await assert.rejects(()=>finishLiveChoice(page(variant),{from,seed,step:1}));
});
