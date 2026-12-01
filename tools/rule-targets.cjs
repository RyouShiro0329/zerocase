#!/usr/bin/env node
// 規則檔會改到哪些節點（Claude 2026-12-01，技術債整理第 3a 步；主人要求規則檔開頭列出清單，由工具產生）
// 目前只有 src/rules_sleep.js（睡覺統一轉換）：會改到「載入到這個檔案時，選項裡有睡覺（t:'sleep'）的節點」。
// 用法：node tools/rule-targets.cjs          檢查開頭那一行和實際一致
//       node tools/rule-targets.cjs --write  重寫開頭那一行
const fs=require('node:fs'),path=require('node:path');
const L=require('../tests/helpers/content-vm.cjs');
const FILE=path.join(__dirname,'../src/rules_sleep.js');
const MARK=/(\n   會改到：)([^\n]*?)( \*\/\n)/;

// 照 manifest 逐檔載入，在 rules_sleep.js 執行之前停下來，列出有睡覺選項的節點
function targets(){
 const vm=require('node:vm');
 const {makeContext}=require('../tests/helpers/game-vm.cjs');
 const c=makeContext();
 for(const p of L.parts()){
  if(p.file==='rules_sleep.js')return vm.runInContext(`Object.keys(N).filter(id=>Array.isArray(N[id].c)&&N[id].c.some(c=>c&&c.t==='sleep'))`,c);
  new vm.Script(L.neutralize(p.code),{filename:'src/'+p.file}).runInContext(c);
 }
 throw new Error('manifest 裡沒有 rules_sleep.js');
}
if(require.main===module){
 const t=[...targets()].join(' ');
 const src=fs.readFileSync(FILE,'utf8');const m=src.match(MARK);
 if(!m){console.error('rules_sleep.js 開頭找不到「會改到：」那一行');process.exit(2)}
 if(process.argv.includes('--write')){fs.writeFileSync(FILE,src.replace(MARK,`$1${t}$3`));console.log('已更新：'+t);process.exit(0)}
 if(m[2]!==t){console.error(`rules_sleep.js 開頭的清單和實際不同：\n  寫的：${m[2]}\n  實際：${t}\n  → node tools/rule-targets.cjs --write`);process.exit(1)}
 console.log('rules_sleep.js 開頭的清單正確：'+t);
}
module.exports={targets,MARK,FILE};
