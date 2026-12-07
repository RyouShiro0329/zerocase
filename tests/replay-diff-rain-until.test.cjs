// tools/replay-diff.cjs --kind rain-until（只適用 v0.82.1，主人 2026-12-07 定案：事件雨從 90 分鐘改成 360 分鐘）
// 整段跑 30 組的比對在 v0.82.1 做過一次（tests/baselines/replay/archive/v0.82.1-rain-until-diff.json，接進 chain.json），
// 這裡只測判斷本身：只認事件雨、只加 270 分鐘、版本綁死；反向：差 271 分鐘、不是事件雨、別的版本都不算。
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const RD=require('../tools/replay-diff.cjs');

test('rain-until：只把事件雨的結束時間加 270 分鐘，其他狀態原樣',()=>{
 const st={G:{rid:'x',clock:500,weatherOverride:{kind:'rain',until:1325},flags:{a:1}},ch:[['J1.0','走',1,0,true]]};
 const {st:n,ch}=RD.rainUntil(st);
 assert.equal(RD.RAIN_EXT,270);assert.deepEqual(ch,[{種類:'rain',舊:1325,新:1595}]);
 assert.equal(n.G.weatherOverride.until,1595);assert.equal(st.G.weatherOverride.until,1325,'不改原本的紀錄');
 assert.deepEqual({...n,G:{...n.G,weatherOverride:null}},{...st,G:{...st.G,weatherOverride:null}},'其他欄位相同');
 // 反向：不是事件雨、沒有覆蓋，都不調整（差異會留著算沒有解釋）
 for(const o of [{kind:'thunder',until:9},{kind:'clear',until:9},null,undefined]){const s={G:{weatherOverride:o}};assert.deepEqual(RD.rainUntil(s).ch,[]);assert.equal(RD.rainUntil(s).st,s)}
});

test('rain-until：版本綁死 v0.82.0 → v0.82.1',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zc-ru-'));
 const mk=(n,v)=>{const p=path.join(dir,n);fs.writeFileSync(p,`<script>const ZC_VER={"v": "${v}","b": 1};</script>`);return p};
 try{
  assert.doesNotThrow(()=>RD.checkRuVersions(mk('a.html','0.82.0'),mk('b.html','0.82.1')));
  assert.throws(()=>RD.checkRuVersions(mk('c.html','0.81.1'),mk('d.html','0.82.1')),/舊的一邊必須是 v0\.82\.0/);
  assert.throws(()=>RD.checkRuVersions(mk('e.html','0.82.0'),mk('f.html','0.82.2')),/新的一邊必須是 v0\.82\.1/);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
