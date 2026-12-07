// docs/MODULE_MAP.md：只寫「函式在哪個檔案」，不寫行號（主人 2026-12-07 定案）
// 檢查本身在 tools/audit_deps.cjs 的 checkModuleMap（tests/data-schema.test.cjs、node tools/audit_deps.cjs --check-map 也用同一份）：
//   第二欄反引號裡的名稱必須是那個檔案的頂層宣告；第三欄的劇情代號必須是那個檔案第一次定義的；第三欄以外不准寫行號。
// 這裡另外做反向檢查：把文件在記憶體裡改壞一份，每一種都必須失敗；遊戲代號 L0～L3 寫在第三欄不能被當成行號。
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const AD=require('../tools/audit_deps.cjs');
const ROOT=path.join(__dirname,'..');
const MD=fs.readFileSync(path.join(ROOT,'docs/MODULE_MAP.md'),'utf8');
const audit=AD.analyzeRepo(ROOT),owners=AD.storyOwners(ROOT);
const check=md=>AD.checkModuleMap(ROOT,audit,md,owners).errors;
// 改某個檔案那一列的第 col 欄（1＝用途與主要函式、資料，2＝節點與地點）
function editRow(md,file,col,f){
 const lines=md.split('\n');const i=lines.findIndex(l=>l.startsWith('| `src/'+file+'` |'));
 assert.ok(i>=0,'找不到 '+file+' 那一列');
 const cells=lines[i].split('|');cells[col+1]=' '+f(cells[col+1].trim())+' ';lines[i]=cells.join('|');return lines.join('\n');
}
const fails=(md,re,why)=>{const e=check(md);assert.ok(e.length>0,why+'：應該失敗卻通過');if(re)assert.ok(e.some(x=>re.test(x)),why+'：錯誤訊息不對：'+e.join('；'))};

test('現在的 MODULE_MAP 通過：列出的函式都在它寫的檔案、劇情代號定義在那個檔案、沒有行號',()=>{
 assert.deepEqual(check(MD),[]);
 // 有實際檢查到東西（不是解析壞掉而全部略過）
 const rows=MD.split('\n').filter(l=>/^\| `src\//.test(l));
 assert.equal(rows.length,['version.json','manifest.json',audit.mf.head,...audit.mf.scripts].length,'每個檔案一列');
 const syms=rows.flatMap(l=>[...l.split('|')[2].matchAll(/`([A-Za-z_$][A-Za-z0-9_$]*)`/g)].map(x=>x[1]));
 assert.ok(syms.length>=150,'列出的函式太少，解析可能壞了：'+syms.length);
});

test('反向：列一個不存在的函式、把真的函式寫到錯的檔案、前綴對不到，都失敗',()=>{
 fails(editRow(MD,'engine_b.js',1,c=>c+'、`notAFunctionXyz`'),/notAFunctionXyz/,'不存在的函式');
 fails(editRow(MD,'engine_b.js',1,c=>c+'、`weatherState`'),/錯置.*weatherState.*engine_c_surv\.js/,'真的函式寫到錯的檔案');
 fails(editRow(MD,'engine_d_combat.js',1,c=>c+'、`zzqq*`'),/zzqq\*/,'前綴對不到');
});

test('反向：只出現在註解、字串、參數或物件欄位裡、不是頂層宣告的名稱，失敗（舊檢查會放過）',()=>{
 const src=fs.readFileSync(path.join(ROOT,'src/engine_b.js'),'utf8');assert.match(src,/\bkeepThunder\b/,'前提：keepThunder 在 engine_b.js 裡出現過（參數）');
 fails(editRow(MD,'engine_b.js',1,c=>c+'、`keepThunder`'),/keepThunder/,'函式參數');
 const a=fs.readFileSync(path.join(ROOT,'src/engine_a.js'),'utf8');assert.match(a,/\bbuildGraph\b/,'前提：buildGraph 在 engine_a.js 裡出現過（載入器裡的方法）');
 fails(editRow(MD,'engine_a.js',1,c=>c+'、`buildGraph`'),/buildGraph/,'物件裡的方法');
});

test('反向：寫回行號一律失敗（L74、L120-135、L120～135、檔名:數字），第三欄的遊戲代號 L1 不算行號',()=>{
 fails(editRow(MD,'engine_c_surv.js',1,c=>'L74 '+c),/行號「L74」/,'L74');
 fails(editRow(MD,'engine_c_surv.js',1,c=>c+'（L120-135）'),/行號「L120-135」/,'L120-135');
 fails(editRow(MD,'engine_c_surv.js',1,c=>c+'（L120～135）'),/行號「L120～135」/,'L120～135');
 fails(editRow(MD,'engine_b.js',1,c=>c+'（見 `src/engine_b.js:58`）'),/行號/,'反引號裡的檔名:數字');
 fails(MD.replace('## 零、架構現況','## 零、架構現況（engine_a.js L19）'),/行號「L19」/,'表格外的說明文字');
 // 遊戲代號：警察局節點 L0～L3 在第三欄
 assert.match(MD.split('\n').find(l=>l.startsWith('| `src/story_city.js` |')).split('|')[3],/`L1`/,'前提：story_city.js 的第三欄有 L1');
 const withL=editRow(MD,'story_city.js',2,c=>c+'、`L1`');
 assert.ok(!check(withL).some(e=>/行號/.test(e)),'第三欄的 L1 被誤判成行號：'+check(withL).join('；'));
 assert.deepEqual(check(withL),[],'第三欄多列一次 L1 也要通過');
});

test('反向：舊的行數、大小欄位，少列或多列檔案，失敗',()=>{
 fails(MD.replace(/\| 檔案 \| 用途與主要函式、資料 \| 節點與地點 \|/,'| 檔案 | 行數 | 大小 | 用途 |'),/欄位要是/,'舊表頭');
 fails(editRow(MD,'qte.js',1,c=>c+' | 178'),/三欄/,'多一欄行數');
 fails(MD.split('\n').filter(l=>!l.startsWith('| `src/qte.js` |')).join('\n'),/缺少檔案列：src\/qte\.js/,'少列檔案');
 fails(MD.replace('| `src/scr.js` |','| `src/nope.js` | x | — |\n| `src/scr.js` |'),/nope\.js/,'列不存在的檔案');
});

test('反向：節點欄寫別的檔案定義的代號、不存在的代號、對不到的前綴、非劇情檔寫代號，失敗',()=>{
 fails(editRow(MD,'story_city.js',2,c=>c+'、`A1`'),/A1.*story_hotel_3f\.js/,'別的檔案定義的節點');
 fails(editRow(MD,'story_city.js',2,c=>c+'、`ZZ9`'),/ZZ9.*找不到/,'不存在的代號');
 fails(editRow(MD,'story_city.js',2,c=>c+'、`QQ*`'),/QQ\*/,'對不到的前綴');
 fails(editRow(MD,'story_city.js',2,c=>c+'、`LV.A`'),/LV\.A/,'別的檔案的地點規則');
 fails(editRow(MD,'engine_b.js',2,()=>'`A1`'),/不是|沒有定義/,'非劇情檔寫代號');
 fails(editRow(MD,'story_hospital.js',2,()=>'—'),/至少列一個/,'劇情檔沒寫代號');
});
