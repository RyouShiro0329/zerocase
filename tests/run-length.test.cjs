// 一趟的長度量測工具（露涅希亞 2026-12-12，HANDOFF T-003 醫院 PR 0；主人 Q3 選 A：長度用一趟的選擇次數與遊戲時間比）
// 工具只讀不寫，這裡只確認：三組都量得到數字、醫院五層與街區六段都算得到、同樣的種子結果一樣（數字本身不鎖，內容改了會變）。
const {test}=require('node:test'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process'),path=require('node:path');
const TOOL=path.join(__dirname,'../tools/run-length.cjs');
const run=(...a)=>execFileSync(process.execPath,[TOOL,...a],{encoding:'utf8'});
// 每個種子一行：選擇次數、其他動作、結束原因、各地點的選擇（工具的輸出格式）
const seeds=out=>[...out.matchAll(/種子 \d+：選擇 (\d+) 次、其他動作 (\d+) 次、遊戲時間 -?\d+ 分鐘（([^；]+)；各地點的選擇 ([^）；]*)/g)].map(m=>({c:+m[1],o:+m[2],why:m[3],lv:m[4]?m[4].split('、').map(x=>x.split(' ')[0]):[]}));
// 主人 Q3 的長度定義：只算劇情節點上的選擇、記到第一次離開那棟建築（審查員 2026-12-12 指出原本的測試沒有鎖這兩件事）
function core(out,allowed){
 const rows=seeds(out);assert.ok(rows.length>0,'沒有讀到任何種子');
 for(const r of rows){
  assert.equal(r.why,'離開',`結束原因應該是離開：${JSON.stringify(r)}`);
  for(const L of r.lv)assert.ok(allowed.includes(L),`各地點的選擇出現建築外的地點 ${L}：記到離開以後了`);
 }
 assert.ok(rows.some(r=>r.o>0&&r.c>r.o),'選擇次數應該只算劇情節點：至少一個種子有其他動作（戰鬥、撿東西），而且選擇比其他動作多');
}

test('醫院：統計行有數字，五層（O、OS、OT、OF、OB）都有被算到選擇次數（醫院 PR 2 多了二樓 OS、PR 3 多了三樓 OT）',()=>{
 const out=run('--seeds','40','--only','hospital');/* 醫院 PR 3（2026-12-17）：多了三樓以後，20 個種子裡走到四樓的機器人剛好是 0 個（隨機走法：走到三樓的 2 個都下了地下室），改成 40 個種子（有 2 個走到四樓），要求的五層一層都沒少 */
 assert.match(out,/== 聖瑪莉醫院（起點 O0，40 個種子/);
 assert.match(out,/選擇次數：最少 \d+、中位數 \d+、平均 [\d.]+、最多 \d+/);
 assert.match(out,/遊戲時間：最少 \d+、中位數 \d+、平均 [\d.]+、最多 \d+ 分鐘/);
 for(const L of ['O','OS','OT','OF','OB'])assert.match(out,new RegExp(`各地點的選擇 [^）]*\\b${L} [1-9]`),`醫院的 ${L} 沒有被算到`);
 assert.doesNotMatch(out,/旅館/);
 core(out,['O','OS','OT','OF','OB']);
});

test('旅館：從 A1 開始，三樓 A 有被算到；同樣的種子跑兩次結果一樣',()=>{
 const a=run('--seeds','3','--only','hotel'),b=run('--seeds','3','--only','hotel');
 assert.match(a,/== 旅館（起點 A1，3 個種子/);
 assert.match(a,/各地點的選擇 A [1-9]/);
 assert.equal(a,b);
 core(a,['A','B','C','D','E','F','G','H','I','P','R']);
});

// 街區 PR 0（2026-12-25，HANDOFF T-003）：第三組。起點 J1，走到街區中樞 Z0 就算離開；六段（J、K、M、Q、U、V）每一段都要算得到
test('街區：統計行有數字，六段（J、K、M、Q、U、V）都有被算到選擇次數，每一局都從前街走到十字路口才離開',()=>{
 const out=run('--seeds','12','--only','street');
 assert.match(out,/== 街區（起點 J1，12 個種子/);
 assert.match(out,/選擇次數：最少 \d+、中位數 \d+、平均 [\d.]+、最多 \d+/);
 for(const L of ['J','K','M','Q','U','V'])assert.match(out,new RegExp(`各地點的選擇 [^）]*\\b${L} [1-9]`),`街區的 ${L} 沒有被算到`);
 assert.doesNotMatch(out,/旅館|醫院/);
 core(out,['J','K','M','Q','U','V']);
 for(const r of seeds(out)){assert.equal(r.lv[0],'J',JSON.stringify(r));assert.ok(r.lv.includes('V'),`沒有走到十字路口就離開：${JSON.stringify(r)}`)}
});
