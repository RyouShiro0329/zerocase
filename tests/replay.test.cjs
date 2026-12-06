// 重播比對＋函式效果比對（Claude 2026-12-01，技術債整理第 3 步；主人要求）
// 30 組固定種子讓測試機器人照同樣的策略走，每一步的「動作＋遊戲狀態（存檔內容）＋全部敘事文字＋畫面選項」都要和基準相同；
// 每個節點的 onEnter／tx 在 24 組固定狀態下執行的結果也要和基準相同。
// 基準是在整理補丁之前記的（tests/baselines/replay/）。內容是刻意改的時候才重記：node tools/replay-compare.cjs --record，PR 寫原因。
// 主人 2026-12-01 定案：重記只限差異已逐項解釋清楚的情況；舊基準封存在 tests/baselines/replay/archive/（不覆蓋），差異說明用 tools/replay-diff.cjs 產生，
// 記在 archive/chain.json，這裡檢查舊基準 → 差異說明 → 新基準的總雜湊接得上（每段的「種類」：drop 拿掉看不到的選項、ev-id 事件編號換成代號、seed 事件子種子改用代號、drop-field 遊戲狀態少了沒有用的欄位、combat-rule v0.76.0 骰子與連擊規則（只適用 v0.76.0、只能有一段）、window301 v0.78.0 301 窗戶捷徑（只適用 v0.78.0、只能有一段），見 tools/replay-diff.cjs）。
// 函式效果基準（fn-effects.json）只在技術債第 4 步刪除 PR（三）重記過一次（主人 2026-12-02 選 1B，條件同重播）：那一段另外寫「函式效果舊基準／函式效果差異／函式效果新基準」（tools/fn-effects-diff.cjs），這裡一樣檢查接得上。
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

// 2026-12-07（主人定案，HANDOFF T-013）：舊基準與舊成品改成指向 git 紀錄、差異說明檔瘦身，斷言原樣搬到 tests/helpers/archive-chain.cjs。
// 分兩層：每個 PR 跑整條鏈的結構＋最新一段；每一段的完整驗證、瘦身檔＝從完整版推出來的、每個 commit 都是 main 的祖先，交給每週排程 tests/archive-chain-full.cjs。
test('重記過的重播基準接得上舊基準：整條鏈的結構，以及最新一段的差異都有逐步說明，沒有解釋不了的差異',t=>{
 const AG=require('./helpers/archive-git.cjs'),CH=require('./helpers/archive-chain.cjs');
 const ch=AG.chain();
 CH.structure(ch);
 const last=ch.紀錄.at(-1);
 try{CH.segment(last);if(last.函式效果差異)CH.fnSegment(last)}
 catch(e){if(e instanceof AG.Missing&&!AG.inCI()){t.skip('未測試：'+e.message);return}throw e}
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
