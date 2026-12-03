// 重播比對＋函式效果比對（Claude 2026-12-01，技術債整理第 3 步；主人要求）
// 30 組固定種子讓測試機器人照同樣的策略走，每一步的「動作＋遊戲狀態（存檔內容）＋全部敘事文字＋畫面選項」都要和基準相同；
// 每個節點的 onEnter／tx 在 24 組固定狀態下執行的結果也要和基準相同。
// 基準是在整理補丁之前記的（tests/baselines/replay/）。內容是刻意改的時候才重記：node tools/replay-compare.cjs --record，PR 寫原因。
// 主人 2026-12-01 定案：重記只限差異已逐項解釋清楚的情況；舊基準封存在 tests/baselines/replay/archive/（不覆蓋），差異說明用 tools/replay-diff.cjs 產生，
// 記在 archive/chain.json，這裡檢查舊基準 → 差異說明 → 新基準的總雜湊接得上（每段的「種類」：drop 拿掉看不到的選項、ev-id 事件編號換成代號、seed 事件子種子改用代號、drop-field 遊戲狀態少了沒有用的欄位、combat-rule v0.76.0 骰子與連擊規則（只適用 v0.76.0、只能有一段），見 tools/replay-diff.cjs）。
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

test('重記過的重播基準接得上舊基準：每一段的差異都有逐步說明，沒有解釋不了的差異',()=>{
 const path=require('node:path'),dir=path.dirname(R.BASELINE);
 const chain=JSON.parse(fs.readFileSync(path.join(dir,'archive/chain.json'),'utf8')).紀錄;
 assert.ok(chain.length>=1);
 for(const c of chain){
  const rd=p=>JSON.parse(fs.readFileSync(path.join(dir,p),'utf8'));
  const old=rd(c.舊基準).紀錄,nu=rd(c.新基準).紀錄,d=rd(c.差異);
  assert.deepEqual(d.沒有解釋的差異,[],c.差異+' 有沒有解釋的差異');
  assert.equal(d.組.length,30);assert.equal(old.length,30);assert.equal(nu.length,30);
  for(const r of d.組){const o=old.find(x=>x.id===r.id),n=nu.find(x=>x.id===r.id);
   assert.equal(r.刪除前總雜湊,o.all,c.差異+' 第 '+r.id+' 組接不上舊基準');assert.equal(r.刪除後總雜湊,n.all,c.差異+' 第 '+r.id+' 組接不上新基準');
   assert.deepEqual(r.刪除前逐步雜湊,o.steps);assert.deepEqual(r.刪除後逐步雜湊,n.steps);
   const kind=c.種類||'drop';assert.equal(d.種類||'drop',kind,c.差異+' 的種類和 chain.json 不同');
   if(kind==='reading-pace'){
    assert.equal(c.適用版本,'v0.76.2');assert.equal(d.適用版本,'v0.76.2');assert.equal(d.舊版本,'v0.76.1');assert.equal(d.新版本,'v0.76.2');
    assert.equal(r.逐步證明.length,o.steps.length);let cursor=0,added=0;
    for(const [i,s] of r.逐步證明.entries()){
     assert.equal(s.舊步,i);assert.equal(s.舊雜湊,o.steps[i]);assert.equal(s.新步[0],cursor);
     assert.equal(s.新步[1]-s.新步[0],s.閱讀確認?1:0);assert.deepEqual(s.新雜湊,n.steps.slice(s.新步[0],s.新步[1]+1));
     for(const k of ['狀態雜湊','選項雜湊','敘述雜湊']){assert.match(s[k][0],/^[a-f0-9]{64}$/);assert.equal(s[k][0],s[k][1],`第 ${r.id} 組第 ${i} 步 ${k} 不同`)}
     assert.equal(s.亂數狀態[0],s.亂數狀態[1]);assert.equal(s.閱讀提示數,s.閱讀確認?1:0);assert.ok(Number.isInteger(s.標題數)&&s.標題數>=0);
     if(s.閱讀確認)added++;cursor=s.新步[1]+1;
    }
    assert.equal(added,r.閱讀確認數);assert.equal(cursor,n.steps.length);assert.equal(n.steps.length,o.steps.length+added);
    const crypto=require('node:crypto');
    for(const [p,hash] of [[c.舊成品,d.舊成品SHA256],[c.新成品,d.新成品SHA256]])assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(dir,p))).digest('hex'),hash);
    assert.equal(d.舊成品SHA256,'e95df50d9364ca89f5a8acdf4adc731c173b5639fd835c110c3dfc31223b4716');
    continue;
   }
   if(kind==='seed'){
    // 事件子種子改用代號（技術債第 4 步刪除 PR（二））：同一份遊戲，對照組對正式版。第一個不同的步驟之前逐步相同，那一步一定是在事件裡做選擇
    if(r.刪除前總雜湊===r.刪除後總雜湊){assert.equal(r.子種子,null);assert.equal(r.相同步數,o.steps.length);continue}
    assert.ok(r.子種子&&r.子種子.在事件裡做選擇,'第 '+r.id+' 組第一個不同的步驟不是在事件裡做選擇');
    const k=r.子種子.第一個不同的步驟;assert.equal(r.相同步數,k);
    assert.deepEqual(o.steps.slice(0,k),n.steps.slice(0,k),'第 '+r.id+' 組在第一次在事件裡做選擇之前就不同');assert.notEqual(o.steps[k],n.steps[k]);
    continue}
   if(kind==='combat-rule'){
    // v0.76.0 骰子與連擊規則：相同、只差負血量（換回 0 後等於舊的那一步），第一個實質差異的那一步新版實際觸發第 2、3、4 條
    const k=r.第一個規則差異?r.第一個規則差異.步:o.steps.length;
    assert.equal(r.相同步數+r.負血量步驟.length,k,'第 '+r.id+' 組在第一個實質差異之前的步數對不上');
    for(let i=0;i<k;i++)if(o.steps[i]!==n.steps[i]){const s=r.負血量步驟.find(x=>x.步===i);assert.ok(s&&s.一致&&s.換回0後雜湊===o.steps[i]&&s.負血量.length&&s.負血量.every(x=>x.血量<0),'第 '+r.id+' 組第 '+i+' 步不是只差負血量')}
    if(r.第一個規則差異){assert.ok(r.第一個規則差異.觸發.length&&r.第一個規則差異.觸發.every(e=>[2,3,4].includes(e.條)),'第 '+r.id+' 組第一個實質差異沒有實際觸發第 2、3、4 條');assert.notEqual(o.steps[k],n.steps[k])}
    else assert.equal(o.steps.length,n.steps.length);
    continue}
   assert.equal(r.相同步數+r.差異步驟.length,o.steps.length,'第 '+r.id+' 組步數對不上');
   for(const s of r.差異步驟){
    if(kind==='ev-id'){assert.ok(s.一致,'第 '+r.id+' 組第 '+s.步+' 步事件編號換成代號後仍不同');assert.ok(s.換成代號&&(s.換成代號.ev||s.換成代號.evSeen))}
    else if(kind==='drop-field'){assert.ok(s.一致,'第 '+r.id+' 組第 '+s.步+' 步拿掉欄位後仍不同');assert.ok(s.拿掉的欄位&&Object.keys(s.拿掉的欄位).length&&Object.keys(s.拿掉的欄位).every(k=>c.拿掉的欄位.includes(k)),'第 '+r.id+' 組第 '+s.步+' 步拿掉的欄位不在 chain.json 列的範圍裡')}
    else{assert.ok(s.一致,'第 '+r.id+' 組第 '+s.步+' 步拿掉後仍不同');assert.ok(s.拿掉看不到的選項.length>0)}}}}
 // 子種子那一段（沒辦法逐步列出差異）前面一定要緊接著「事件編號換成代號」那一段，而且那一段的新基準就是子種子那一段的舊基準（對照組）
 chain.forEach((c,i)=>{if((c.種類||'drop')==='seed'){const p=chain[i-1];assert.ok(p&&p.種類==='ev-id'&&p.新基準===c.舊基準,'子種子那一段前面沒有接對照組的證明')}});
 // combat-rule 只適用 v0.76.0：全部只能有一段，綁定版本，以後不能沿用
 const cr=chain.filter(c=>c.種類==='combat-rule');assert.ok(cr.length<=1,'combat-rule 只能用一次（v0.76.0）');
 for(const c of cr){const d=JSON.parse(fs.readFileSync(path.join(dir,c.差異),'utf8'));assert.equal(c.適用版本,'v0.76.0');assert.equal(d.適用版本,'v0.76.0');assert.equal(d.新版本,'v0.76.0');assert.equal(d.舊版本,'v0.75.11')}
 // 最後一段的新基準就是現在用的 replay.json
 assert.equal(chain.at(-1).新基準,'replay.json');
 // drop-field 那一段：差異說明允許拿掉的欄位就是 chain.json 列的
 for(const c of chain.filter(c=>c.種類==='drop-field')){const d=JSON.parse(fs.readFileSync(path.join(dir,c.差異),'utf8'));assert.ok(Array.isArray(c.拿掉的欄位)&&c.拿掉的欄位.length);assert.deepEqual(d.允許拿掉的欄位,c.拿掉的欄位)}
 // 函式效果基準重記過的段：舊基準 → 差異說明 → 新基準接得上（旗標清單相同、每一筆差異都只是拿掉列出的欄位）
 const fc=chain.filter(c=>c.函式效果差異);
 for(const c of fc){const rd=p=>JSON.parse(fs.readFileSync(path.join(dir,p),'utf8'));const old=rd(c.函式效果舊基準).結果,nu=rd(c.函式效果新基準==='fn-effects.json'?'fn-effects.json':c.函式效果新基準).結果,d=rd(c.函式效果差異);
  assert.deepEqual(d.沒有解釋的差異,[],c.函式效果差異+' 有沒有解釋的差異');assert.deepEqual(d.允許拿掉的欄位,c.拿掉的欄位);assert.deepEqual(nu.旗標,old.旗標,'旗標清單要沿用舊基準');
  assert.deepEqual(Object.keys(d.函式).sort(),Object.keys(old.函式).sort());assert.deepEqual(Object.keys(nu.函式).sort(),Object.keys(old.函式).sort());
  for(const [k,r] of Object.entries(d.函式)){assert.deepEqual(r.刪除前,old.函式[k].結果,k+' 接不上函式效果舊基準');assert.deepEqual(r.刪除後,nu.函式[k].結果,k+' 接不上函式效果新基準');
   assert.equal(r.差異.length,r.刪除前.filter((h,i)=>h!==r.刪除後[i]).length,k+' 差異筆數對不上');for(const s of r.差異){assert.ok(s.一致,k+' 第 '+s.組+' 組拿掉欄位後仍不同');assert.ok(Object.keys(s.拿掉的欄位).length)}}}
 if(fc.length)assert.equal(fc.at(-1).函式效果新基準,'fn-effects.json','最後一次重記的函式效果新基準就是現在用的 fn-effects.json');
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
