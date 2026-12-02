// 每個 src/ 模組不超過 93 KB（Claude 2026-12-02，主人選定的自動檢查第 9 項；docs/RULES.md 三、三之二第 3 條）
// 模組清單以 src/manifest.json 為準（scripts 全部＋head）。93 KB＝93×1024＝95,232 位元組（照檔案實際大小，不是字數）。
// 一個地點超過 93 KB 時，照 N 順序的連續段落切成同一前綴、在 manifest 裡相鄰的檔（RULES 三之二第 3 條）。
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const SRC=path.join(__dirname,'..','src');
const LIMIT=93*1024;

function modules(){
 const mf=JSON.parse(fs.readFileSync(path.join(SRC,'manifest.json'),'utf8'));
 return [mf.head,...mf.scripts].map(f=>({file:f,size:fs.statSync(path.join(SRC,f)).size}));
}
function tooBig(list){return list.filter(m=>m.size>LIMIT).map(m=>`src/${m.file} 有 ${m.size.toLocaleString('en')} 位元組（${(m.size/1024).toFixed(1)} KB），超過 93 KB（${LIMIT.toLocaleString('en')} 位元組）`)}

test('src/manifest.json 列的每個模組都不超過 93 KB',()=>{
 const list=modules();
 assert.ok(list.length>=30,'模組清單太少，manifest 讀錯了');
 const bad=tooBig(list);
 assert.deepEqual(bad,[],bad.join('\n'));
});

test('反向檢查：有一個模組超過 93 KB 就會失敗，並寫出檔名和大小',()=>{
 const list=modules().map(m=>({...m}));
 const k=list.findIndex(m=>m.file==='story_hospital.js');assert.ok(k>=0);
 list[k].size=LIMIT+1;
 const bad=tooBig(list);
 assert.equal(bad.length,1);
 assert.match(bad[0],/src\/story_hospital\.js 有 95,233 位元組/);
 list[k].size=LIMIT;assert.deepEqual(tooBig(list),[],'剛好 93 KB 不算超過');
});
