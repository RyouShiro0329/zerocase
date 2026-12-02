// 同一個檔案內「定義完再改」的補丁計數（Claude 2026-12-02，主人選定的自動檢查第 3 項；docs/RULES.md 三之二第 1 條）
// 判定方式寫在 tests/helpers/same-file-patches.cjs 開頭。基準 tests/baselines/content/same-file-patches.json：
// 2026-12-02 實測 58 處（chars.js 敵人弱點／抗性 28、qte.js 隨機意外 30），主人定案先鎖成基準、不改遊戲，只能往下改、不能變多。
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs');
const SF=require('./helpers/same-file-patches.cjs');
const {checkSameFile,compareSameFile}=require('../tools/content-snapshot.cjs');

const base=()=>JSON.parse(fs.readFileSync(SF.BASELINE,'utf8'));
const append=(file,extra)=>(f,code)=>f===file?code+'\n'+extra+'\n':code;

test('同檔案補丁沒有增加（棘輪），量測環境的最終內容和一般載入相同',()=>{
 const r=checkSameFile();
 assert.deepEqual(r.msgs,[],r.msgs.join('\n'));
 // 基準檔的數字和清單一致（手改基準加回去會被擋）
 const b=base();
 assert.equal(b.總數,b.清單.length);
 assert.ok(b.總數<=58,'基準只能往下改：2026-12-02 是 58');
 assert.equal(r.rep.總數,b.總數);
});

test('判定：定義字面值裡的 hGet 不算；目前沒有定義完以後才加的 getter',()=>{
 const r=SF.report();
 assert.deepEqual(r.getter補丁,[]);
 assert.ok(!r.清單.some(x=>/^N\.(B2|A6|A4f|R4)\b/.test(x)),'寫在定義裡的 hGet 被誤算成補丁');
 assert.deepEqual(r.m.bypass,[]);
});

test('反向檢查：同一個檔案定義完再改一個欄位，棘輪會失敗並寫出路徑和行號',()=>{
 const r=SF.report({mutate:append('items.js','ITEMS.bandage.w=9;')});
 const msgs=compareSameFile(base(),r);
 assert.ok(msgs.length>0,'沒有抓到');
 assert.match(msgs[0],/ITEMS\.bandage\.w ← items\.js（src\/items\.js:\d+）/);
 assert.ok(msgs.some(m=>/增加到 59/.test(m)));
});

test('反向檢查：陣列加一筆、整項換掉、刪欄位、繞過監聽從參照改，都算',()=>{
 const r=SF.report({mutate:append('chars.js',"FOES.infected.weak.push('x');TALENT[Object.keys(TALENT)[0]]={n:'換掉'};delete WEAP[Object.keys(WEAP)[0]].n;{const __r={n:1};SKILL.__qa=__r;__r.n=2}")});
 const added=r.清單.filter(x=>!base().清單.includes(x));
 assert.ok(added.some(x=>/^FOES\.infected\.weak\[\d+\] ← chars\.js$/.test(x)),'陣列加一筆沒抓到：'+added);
 assert.ok(added.some(x=>/^TALENT\.\w+ ← chars\.js$/.test(x)),'整項換掉沒抓到：'+added);
 assert.ok(added.some(x=>/^WEAP\.\w+\.n ← chars\.js$/.test(x)),'刪欄位沒抓到：'+added);
 assert.ok(added.includes('SKILL.__qa（沒有經過監聽的修改） ← chars.js'),'從參照改沒抓到：'+added);
});

test('反向檢查：定義完以後加 getter 不計數（只列出）；別的檔案改的不算這裡（歸跨檔案棘輪）',()=>{
 const r=SF.report({mutate:(f,code)=>f==='items.js'?code+"\nObject.defineProperty(ITEMS.bandage,'n',{get(){return '繃帶'},enumerable:true,configurable:true});\n":f==='story_hotel.js'?code+'\nITEMS.bandage.w2=1;\n':code});
 assert.deepEqual(compareSameFile(base(),r),[],'getter 或跨檔案的修改被算進同檔案補丁');
 assert.equal(r.getter補丁.length,1);
 assert.match(r.getter補丁[0],/^ITEMS\.bandage\.n ← items\.js/);
});
