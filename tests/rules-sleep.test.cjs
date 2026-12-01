// 規則檔 src/rules_sleep.js 開頭的「會改到」清單必須和實際一致（Claude 2026-12-01，技術債整理第 3a 步；主人要求）
// 讀到某個節點的睡覺選項的人，要能從規則檔知道它會被轉換。清單錯了：node tools/rule-targets.cjs --write
const test=require('node:test'),assert=require('node:assert');
const fs=require('node:fs');
const R=require('../tools/rule-targets.cjs');
test('rules_sleep.js 開頭列出的節點＝載入到規則時有睡覺選項的節點',()=>{
 const m=fs.readFileSync(R.FILE,'utf8').match(R.MARK);
 assert.ok(m,'找不到「會改到：」那一行');
 const t=[...R.targets()];
 assert.ok(t.length>=5,'睡覺節點太少，工具可能壞了');
 assert.equal(m[2],t.join(' '));
});
