// tools/replay-diff.cjs --kind window301、tools/fn-effects-diff.cjs --kind window301 的檢查（v0.78.0 301 窗戶捷徑，主人 2026-12-06 選 A）
// 1. 只適用 v0.78.0：舊的一邊必須是 v0.77.0、新的一邊必須是 v0.78.1，其他版本一律拒絕（函式與命令列都檢查）。
// 2. 反向案例：白名單以外的差異（改一段無關的探索文字、onEnter 多設一個旗標、別的節點的 onEnter 效果）都必須判定為沒有解釋的差異。
// 3. 白名單本身的單元檢查：只動列出的旗標／選項／文字，其他差異原樣保留；分歧那一步不是窗戶選項就不算。
const test=require('node:test'),assert=require('node:assert');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process'),crypto=require('node:crypto');
const D=require('../tools/replay-diff.cjs');
const R=require('../tools/replay-compare.cjs');
const ROOT=path.join(__dirname,'..');
// 2026-12-07（HANDOFF T-013）：封存成品改從 git 紀錄取出（tests/helpers/archive-git.cjs 先驗 chain.json 記的 SHA-256）；本機缺 commit 寫未測試，CI 直接失敗
const AG=require('./helpers/archive-git.cjs'),ARC=AG.load(['v0.77.0/index.html','v0.78.1/index.html','v0.75.11/fn-effects.json']);
if(!ARC.ok){require('node:test')('window301 歷史工具檢查',{skip:ARC.reason},()=>{});return}
// 封存成品：v0.77.0＝git show 8b1a7ad:index.html，v0.78.1＝git show a0b6dec:index.html；先驗證內容，不能藉換檔案讓檢查通過。
const OLD=ARC.files['v0.77.0/index.html'],NEW=ARC.files['v0.78.1/index.html'];
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
assert.equal(sha(OLD),'c7d80830ccc7f1c20d296f10e54d6cc7c22d067ff59c74bfa6cee067499f13c0','v0.77.0 封存成品 SHA-256 不符');
assert.equal(sha(NEW),'99205857042ecb369a495c57e49cf2eb26be8342b054adafad9af3fd1ffd54d6','v0.78.1 封存成品 SHA-256 不符');
const oldHtml=fs.readFileSync(OLD,'utf8'),newHtml=fs.readFileSync(NEW,'utf8');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-w301-'));
const put=(n,s)=>{const p=path.join(tmp,n);fs.writeFileSync(p,s);return p};
const setVer=(h,from,to)=>{const a=`const ZC_VER={"v": "${from}"`;assert.ok(h.includes(a));return h.replace(a,`const ZC_VER={"v": "${to}"`)};
const RD=path.join(ROOT,'tools/replay-diff.cjs'),FD=path.join(ROOT,'tools/fn-effects-diff.cjs'),BASE=ARC.files['v0.75.11/fn-effects.json'];

test('window301 只適用 v0.78.0：其他版本一律拒絕',()=>{
 assert.doesNotThrow(()=>D.checkW301Versions(OLD,NEW));
 assert.throws(()=>D.checkW301Versions(OLD,put('n780.html',setVer(newHtml,'0.78.1','0.78.0'))),/新的一邊必須是 v0\.78\.1/);
 assert.throws(()=>D.checkW301Versions(OLD,put('n790.html',setVer(newHtml,'0.78.1','0.79.0'))),/新的一邊必須是 v0\.78\.1/);
 assert.throws(()=>D.checkW301Versions(put('o762.html',setVer(oldHtml,'0.77.0','0.76.2')),NEW),/舊的一邊必須是 v0\.77\.0/);
 assert.throws(()=>D.checkW301Versions(NEW,OLD),/舊的一邊必須是 v0\.77\.0/);
 // 版本號對、內容不是 v0.78.0 的窗戶捷徑（規則提示沒換）也要拒絕
 assert.throws(()=>D.checkW301Versions(OLD,put('fake.html',setVer(oldHtml,'0.77.0','0.78.1'))),/規則提示對不上/);
 for(const tool of [RD,FD]){
  const r=cp.spawnSync(process.execPath,[tool,'--kind','window301','--old',OLD,'--new',path.join(tmp,'n790.html'),'--base',BASE],{encoding:'utf8'});
  assert.equal(r.status,2,path.basename(tool)+' 命令列沒有擋下 v0.79.0');assert.match(r.stderr,/只適用 v0\.78\.0/);
 }
});

const z0=R.cases().filter(c=>c.startNode==='Z0').map(c=>c.id);

test('對照：起點 Z0 的組在 v0.77.0／v0.78.1 完全相同',async()=>{
 const r=await D.window301Diff({oldHtml:OLD,newHtml:NEW,only:z0});
 assert.deepEqual(r.沒有解釋的差異,[]);for(const g of r.組){assert.equal(g.結果,'完全相同');assert.equal(g.刪除前總雜湊,g.刪除後總雜湊)}
});

test('反向案例：改一段和窗戶無關的探索文字，window301 必須拒絕',async()=>{
 const TXT='你挑了一條還沒走過的巷子，貼著牆慢慢往裡面走。';assert.ok(newHtml.includes(TXT));
 const r=await D.window301Diff({oldHtml:OLD,newHtml:put('explore.html',newHtml.replace(TXT,'你挑了一條還沒走過的巷子。')),only:z0});
 assert.ok(r.沒有解釋的差異.length>0,'改了探索文字，window301 沒有拒絕');assert.match(r.沒有解釋的差異.join('\n'),/套用 v0\.78\.0 白名單之後還是不同/);
});

test('反向案例：A1 的 onEnter 多設一個白名單以外的旗標，window301 必須拒絕',async()=>{
 const k=newHtml.lastIndexOf('\nlayout();');assert.ok(k>0);
 const nu=put('flag.html',newHtml.slice(0,k)+'\nN.A1.onEnter=(f=>function(){if(f)f.call(this);G.flags.__x=1})(N.A1.onEnter);'+newHtml.slice(k));
 const r=await D.window301Diff({oldHtml:OLD,newHtml:nu,only:[21]});
 assert.ok(r.沒有解釋的差異.length>0,'多了白名單以外的旗標，window301 沒有拒絕');
});

test('函式效果 window301：別的節點的 onEnter 效果不同必須拒絕，A6.onEnter 只接受規則提示換句',()=>{
 const ok=cp.spawnSync(process.execPath,[FD,'--kind','window301','--old',OLD,'--new',NEW,'--base',BASE,'--out',path.join(tmp,'fn.json')],{encoding:'utf8'});
 assert.equal(ok.status,0,ok.stderr);const d=JSON.parse(fs.readFileSync(path.join(tmp,'fn.json'),'utf8'));
 assert.deepEqual(d.沒有解釋的差異,[]);assert.deepEqual(Object.entries(d.函式).filter(([,r])=>r.差異.length).map(([k])=>k),['A6.onEnter']);
 const k=newHtml.lastIndexOf('\nlayout();');
 const y0=put('y0.html',newHtml.slice(0,k)+'\nN.Y0.onEnter=(f=>function(){f.call(this);G.flags.__x=1})(N.Y0.onEnter);'+newHtml.slice(k));
 const r=cp.spawnSync(process.execPath,[FD,'--kind','window301','--old',OLD,'--new',y0,'--base',BASE],{encoding:'utf8'});
 assert.equal(r.status,1,'別的節點的 onEnter 不同，沒有拒絕');assert.match(r.stderr,/Y0\.onEnter.*只允許 A6\.onEnter 不同/);
 const a6=put('a6.html',newHtml.slice(0,k)+'\nN.A6.onEnter=(f=>function(){f.call(this);G.flags.__x=1})(N.A6.onEnter);'+newHtml.slice(k));
 const s=cp.spawnSync(process.execPath,[FD,'--kind','window301','--old',OLD,'--new',a6,'--base',BASE],{encoding:'utf8'});
 assert.equal(s.status,1,'A6.onEnter 多了規則提示以外的差異，沒有拒絕');assert.match(s.stderr,/A6\.onEnter.*拿掉 A6 規則提示之後還是不同/);
});

test('白名單單元檢查：只動列出的項目',()=>{
 const pairs=D.w301Texts(OLD,NEW);assert.deepEqual(pairs.map(p=>p.路徑),D.W301_TEXT_PATHS);
 const rec=(flags,LOG,ch,G2)=>({i:0,a:'x',node:'A1',phase:'node',state:{G:Object.assign({flags},G2||{}),LOG,ch}});
 // 新增 sawfireescape、rd_rwin 0→1：套用後相同
 let r=D.w301Norm(rec({rd_rwin:0},[],[]),rec({rd_rwin:1,sawfireescape:1},[],[]),pairs);assert.ok(r.一致);
 // rd_rwin 反方向（舊 1、新 0）或其他旗標：不動
 assert.ok(!D.w301Norm(rec({rd_rwin:1},[],[]),rec({rd_rwin:0},[],[]),pairs).一致);
 assert.ok(!D.w301Norm(rec({},[],[]),rec({sawfireescape:1,other:1},[],[]),pairs).一致);
 assert.ok(!D.w301Norm(rec({sawfireescape:1},[],[]),rec({sawfireescape:1,x:2},[],[]),pairs).一致);
 // 文字：只接受四段改寫的配對，同一段文字配錯位置或別的文字不算
 const p0=pairs[0];
 assert.ok(D.w301Norm(rec({},[[p0.舊,'']],[]),rec({},[[p0.新,'']],[]),pairs).一致);
 assert.ok(!D.w301Norm(rec({},[[p0.舊,'']],[]),rec({},[[p0.新+'。','']],[]),pairs).一致);
 assert.ok(!D.w301Norm(rec({},[[p0.舊,'']],[]),rec({},[[pairs[1].新,'']],[]),pairs).一致);
 assert.ok(!D.w301Norm(rec({},[[p0.舊,'']],[]),rec({},[[p0.新,'sys']],[]),pairs).一致);
 // 選項：只拿掉窗戶選項代號，其他選項不同照樣不同
 assert.ok(D.w301Norm(rec({},[],[['A1w.0','a']]),rec({},[],[['A1w.0','a'],['A1w.3','b']]),pairs).一致);
 assert.ok(!D.w301Norm(rec({},[],[['A1w.0','a']]),rec({},[],[['A1w.0','a'],['A1w.9','b']]),pairs).一致);
 // 徵兆：只拿掉指向窗戶選項的那一條
 const ch=[['A1w.0','a'],['A1w.3','b']];
 assert.ok(D.w301Norm(rec({},[],ch.slice(0,1),{hint:{}}),rec({},[],ch,{hint:{p3:{1:'h'}}}),pairs).一致);
 assert.ok(!D.w301Norm(rec({},[],ch.slice(0,1),{hint:{}}),rec({},[],ch,{hint:{p3:{0:'h'}}}),pairs).一致);
 // 分歧那一步：選的是窗戶選項才算
 const B=[{a:'x',state:{ch:[['A1w.0','看'],['A1w.3','砸']]}},{a:'選項 1 砸',state:{}},{a:'選項 0 看',state:{}}];
 assert.equal(D.w301Pick(B,1).是窗戶選項,true);assert.equal(D.w301Pick(B,2).是窗戶選項,false);
 assert.equal(D.w301Pick([B[0],{a:'選項 1 別的字',state:{}}],1),null,'選項文字對不上不算');
});
