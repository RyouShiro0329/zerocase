// 遊戲進行中不准寫共用劇情資料（Claude 2026-12-02，主人選定的自動檢查第 1 項；docs/RULES.md 三之二第 2 條）
// 照重播基準的 30 組（單人、三人多人、戰鬥、搜索、隨機事件、跨地點）一模一樣跑一次，
// 開局後、每一局跑完，N、LV、ROUTE、END、XPL、EVPOOL、ITEMS 等共用資料表都要和剛載入時逐項相同。
// 表的清單和理由寫在 tests/helpers/runtime-tables.cjs 開頭。有差異時寫出哪一局、哪一步、哪個路徑。
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs');
const RT=require('./helpers/runtime-tables.cjs');
const R=require('../tools/replay-compare.cjs');

test('重播基準的 30 局跑完，共用資料表都和剛載入時相同',async()=>{
 const {rows,msgs}=await RT.checkAll();
 assert.deepEqual(msgs,[],'遊戲進行中改了共用資料表（這一局要記的狀態請放存檔 G）：\n'+msgs.join('\n'));
 // 跑的就是重播基準那 30 局：每一組步數都和基準相同
 const base=JSON.parse(fs.readFileSync(R.BASELINE,'utf8')).紀錄;
 assert.equal(rows.length,30);
 for(const r of rows)assert.equal(r.steps,base.find(b=>b.id===r.id).steps.length,`第 ${r.id} 組步數和重播基準不同，跑的不是同一局`);
 assert.ok(rows.some(r=>r.players>1),'要有多人局');
 assert.ok(RT.tableList().length>=23&&['N','LV','ROUTE','END','XPL','EVPOOL','ITEMS'].every(n=>RT.tableList().includes(n)));
});

test('反向檢查：遊戲進行中改了節點文字、加了道具，都會失敗並寫出哪一局、哪一步、哪個路徑',async()=>{
 // 第 2 組（起點 Z0）：第 5 次寫敘事文字時改 Z0 的名字（巢狀欄位）
 const inject1="{let __k=0;const __o=out;out=function(t,k){if(++__k===5)N.Z0.n+='＊';return __o(t,k)}}";
 const a=await RT.checkAll({inject:inject1,only:[2]});
 assert.equal(a.msgs.length,1,'改了 N.Z0.n 沒有抓到');
 assert.match(a.msgs[0],/第 2 組（起點 Z0，1 人）第 \d+ 步/);
 assert.match(a.msgs[0],/N\.Z0\.n/);
 assert.ok(a.rows[0].first&&a.rows[0].first.步>=0);
 // 第 3 組（三人多人）：開局就在 ITEMS 加一項
 const b=await RT.checkAll({inject:"ITEMS.__qa={n:'測試'}",only:[3]});
 assert.equal(b.msgs.length,1,'加了 ITEMS 一項沒有抓到');
 assert.match(b.msgs[0],/第 3 組（起點 J1，3 人）第 0 步/);
 assert.match(b.msgs[0],/ITEMS\.__qa/);
 // 沒有注入時同一組通過（還原）
 assert.deepEqual((await RT.checkAll({only:[2,3]})).msgs,[]);
});
