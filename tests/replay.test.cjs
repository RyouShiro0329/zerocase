// 重播比對＋函式效果比對（Claude 2026-12-01，技術債整理第 3 步；主人要求）
// 30 組固定種子讓測試機器人照同樣的策略走，每一步的「動作＋遊戲狀態（存檔內容）＋全部敘事文字＋畫面選項」都要和基準相同；
// 每個節點的 onEnter／tx 在 24 組固定狀態下執行的結果也要和基準相同。
// 基準是在整理補丁之前記的（tests/baselines/replay/）。內容是刻意改的時候才重記：node tools/replay-compare.cjs --record，PR 寫原因。
const test=require('node:test'),assert=require('node:assert');
const fs=require('node:fs');
const R=require('../tools/replay-compare.cjs');
const FE=require('./helpers/fn-equivalence.cjs');

test('重播比對：30 組固定種子，每一步都和基準相同',async()=>{
 const base=JSON.parse(fs.readFileSync(R.BASELINE,'utf8')).紀錄;
 assert.equal(base.length,30,'基準要有 30 組');
 const cur=await R.runAll();
 const msgs=R.compare(base,cur);
 assert.deepEqual(msgs,[],msgs.join('\n'));
 assert.ok(cur.reduce((s,r)=>s+r.steps.length,0)>=3000,'步數太少，比對沒有意義');
});

test('函式效果比對：每個節點的 onEnter／tx 執行結果和基準相同',()=>{
 const base=JSON.parse(fs.readFileSync(R.FE_BASELINE,'utf8')).結果;
 assert.ok(Object.keys(base.函式).length>=100&&base.旗標.length>=100);
 const msgs=FE.verify(undefined,base);
 assert.deepEqual(msgs,[],msgs.join('\n'));
});

test('重播比對抓得到差異：改一個選項的文字、改一個 onEnter 的效果都會失敗',async()=>{
 const path=require('node:path'),os=require('node:os');
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-replay-'));
 // 1. 起點 Z0 的組：改「在附近的街上找找看」的結果文字
 const a=path.join(tmp,'a.html');
 const html2=html.replace('你挑了一條還沒走過的巷子，貼著牆慢慢往裡面走。','你挑了一條還沒走過的巷子。');
 assert.notEqual(html2,html);fs.writeFileSync(a,html2);
 const base=JSON.parse(fs.readFileSync(R.BASELINE,'utf8')).紀錄;
 const ids=R.cases().filter(c=>c.startNode==='Z0').map(c=>c.id);
 const cur=[];for(const c of R.cases().filter(c=>ids.includes(c.id)))cur.push(await R.runCase(c,{html:a}));
 assert.ok(R.compare(base.filter(r=>ids.includes(r.id)),cur).length>0,'改了文字，重播比對沒有抓到');
 // 2. 讓所有 onEnter 多設一個旗標
 const b=path.join(tmp,'b.html');
 const k=html.lastIndexOf('\nlayout();');assert.ok(k>0);
 fs.writeFileSync(b,html.slice(0,k)+'\nN.Y0.onEnter=(f=>function(){f.call(this);G.flags.__x=1})(N.Y0.onEnter);'+html.slice(k));
 const fb=JSON.parse(fs.readFileSync(R.FE_BASELINE,'utf8')).結果;
 assert.ok(FE.verify(b,fb).some(m=>m.startsWith('Y0.onEnter')),'改了 onEnter 的效果，函式效果比對沒有抓到');
});
