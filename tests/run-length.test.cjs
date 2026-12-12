// 一趟的長度量測工具（露涅希亞 2026-12-12，HANDOFF T-003 醫院 PR 0；主人 Q3 選 A：長度用一趟的選擇次數與遊戲時間比）
// 工具只讀不寫，這裡只確認：兩組都量得到數字、醫院三層都算得到、同樣的種子結果一樣（數字本身不鎖，內容改了會變）。
const {test}=require('node:test'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process'),path=require('node:path');
const TOOL=path.join(__dirname,'../tools/run-length.cjs');
const run=(...a)=>execFileSync(process.execPath,[TOOL,...a],{encoding:'utf8'});

test('醫院：統計行有數字，三層（O、OF、OB）都有被算到選擇次數',()=>{
 const out=run('--seeds','20','--only','hospital');
 assert.match(out,/== 聖瑪莉醫院（起點 O0，20 個種子/);
 assert.match(out,/選擇次數：最少 \d+、中位數 \d+、平均 [\d.]+、最多 \d+/);
 assert.match(out,/遊戲時間：最少 \d+、中位數 \d+、平均 [\d.]+、最多 \d+ 分鐘/);
 for(const L of ['O','OF','OB'])assert.match(out,new RegExp(`各地點的選擇 [^）]*\\b${L} [1-9]`),`醫院的 ${L} 沒有被算到`);
 assert.doesNotMatch(out,/旅館/);
});

test('旅館：從 A1 開始，三樓 A 有被算到；同樣的種子跑兩次結果一樣',()=>{
 const a=run('--seeds','3','--only','hotel'),b=run('--seeds','3','--only','hotel');
 assert.match(a,/== 旅館（起點 A1，3 個種子/);
 assert.match(a,/各地點的選擇 A [1-9]/);
 assert.equal(a,b);
});
