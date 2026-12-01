// 量測工具本身的檢查（Claude 2026-12-01，技術債整理第 4 步）：tools/reach-measure.cjs 的少量種子版本要能跑完、
// 記錄鉤子真的有記到東西、而且不影響遊戲（量測時不能讓 N 被改、不能出錯）。完整量測不在這裡跑（要約 20 分鐘）。
const test=require('node:test'),assert=require('node:assert');
const {measure,staticRefs,report}=require('../tools/reach-measure.cjs');

test('量測工具：少量種子能跑完，鉤子有記到節點、選項、事件，且沒有任何一局出錯',async()=>{
 const dyn=await measure({quick:true});
 const rep=report(dyn,staticRefs());
 assert.ok(rep.量測.局數>=20,'局數太少：'+rep.量測.局數);
 assert.deepStrictEqual(rep.量測.錯誤局,[],'量測時有局出錯');
 assert.ok(dyn.nodes.A1&&dyn.nodes.Z0,'起點沒有被記到');
 assert.ok((dyn.calls.doChoice||0)>100,'選項鉤子沒有記到');
 assert.ok(rep.選項.出現過>300&&rep.選項.選過>100,'選項出現／選過的數量不合理');
 assert.ok(rep.隨機事件.抽到過>0,'隨機事件沒有記到');
 assert.ok(rep.節點.總數>300&&rep.節點.走到<rep.節點.總數,'節點數量不合理');
 // 沒走到的節點有列出來：原本用 AK1（技術債第 4 步刪掉了），改用主人定案保留、目前走不到的電梯井「繼續翻」CXQ
 assert.ok(rep.沒走到的節點.some(n=>n.id==='CXQ'),'CXQ 應該在沒走到的清單');
});
