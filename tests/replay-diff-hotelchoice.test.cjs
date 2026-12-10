// tools/replay-diff.cjs --kind hotelchoice 的檢查（v0.86.0 旅館文字改寫 PR 2 加選項；主人 2026-12-10 選 A，docs/proposals/PROPOSAL_HOTEL_TEXT.md 第十節）
// 1. 只適用 v0.86.0，而且舊的一邊必須是「只改文字的那一份」成品（SHA-256 固定）：其他版本、別份成品、兩邊同一份、新的一邊少一個新選項、舊的一邊已經有新選項，一律拒絕（函式與命令列都檢查）。
// 2. 白名單本身的單元檢查：只拿掉白名單代號的選項與徵兆提示，其他差異原樣保留；分歧那一步一定要在「只多了新選項」的畫面上。
// 3. 反向案例：白名單以外的差異（旅館以外的文字、新選項以外的選項文字、獎勵數值、多一個白名單以外的選項）必須判定為沒有解釋的差異。
const test=require('node:test'),assert=require('node:assert');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process'),crypto=require('node:crypto');
const D=require('../tools/replay-diff.cjs');
const ROOT=path.join(__dirname,'..');
// 封存成品從 git 紀錄取出（tests/helpers/archive-git.cjs 先驗 chain.json 記的 SHA-256）；本機缺 commit 寫未測試，CI 直接失敗
const AG=require('./helpers/archive-git.cjs'),ARC=AG.load(['v0.86.0-text/index.html','v0.86.0/index.html']);
if(!ARC.ok){require('node:test')('hotelchoice 工具檢查',{skip:ARC.reason},()=>{});return}
const OLD=ARC.files['v0.86.0-text/index.html'],NEW=ARC.files['v0.86.0/index.html'];
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
assert.equal(sha(OLD),D.HCH_OLD_SHA,'v0.86.0 只改文字的那一份封存成品 SHA-256 不符');
assert.equal(D.HCH_OLD_SHA,'fcd31fda2bff5e0432d8435b697f58271633805f8d50802372caee7294754ec0','綁定的 SHA-256 不准改');
const newHtml=fs.readFileSync(NEW,'utf8'),oldHtml=fs.readFileSync(OLD,'utf8');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-hch-'));
const put=(n,s)=>{const p=path.join(tmp,n);fs.writeFileSync(p,s);return p};
const setVer=(h,from,to)=>{const a=`const ZC_VER={"v": "${from}"`;assert.ok(h.includes(a));return h.replace(a,`const ZC_VER={"v": "${to}"`)};
const rep=(h,a,b)=>{assert.equal(h.split(a).length,2,'要換的字串必須剛好出現一次：'+a.slice(0,30));return h.replace(a,b)};

test('hotelchoice 只適用 v0.86.0、舊的一邊綁成品 SHA-256：其他一律拒絕',()=>{
 assert.doesNotThrow(()=>D.checkHchVersions(OLD,NEW));
 assert.deepEqual(D.HCH_IDS,['BD6.2','E1.2','E2x.2','E1s.2','ED3.3','ED5.3','ED7.3','ED8.3','ED9.2']);
 assert.throws(()=>D.checkHchVersions(OLD,put('n861.html',setVer(newHtml,'0.86.0','0.86.1'))),/兩邊都必須是 v0\.86\.0/);
 assert.throws(()=>D.checkHchVersions(put('o850.html',setVer(oldHtml,'0.86.0','0.85.0')),NEW),/兩邊都必須是 v0\.86\.0/);
 // 舊的一邊版本對、但不是只改文字的那一份（多一個空白）
 assert.throws(()=>D.checkHchVersions(put('o2.html',oldHtml+' '),NEW),/舊的一邊必須是 v0\.86\.0 只改文字的那一份/);
 // 兩邊反過來：舊的一邊變成加了選項的那一份
 assert.throws(()=>D.checkHchVersions(NEW,OLD),/舊的一邊必須是 v0\.86\.0 只改文字的那一份/);
 assert.throws(()=>D.checkHchVersions(OLD,OLD),/同一份成品/);
 // 新的一邊少一個新選項
 assert.throws(()=>D.checkHchVersions(OLD,put('n-no.html',rep(newHtml,"id:'ED9.2'","id:'ED9.9'"))),/新的一邊找不到新增的選項 ED9\.2/);
 const r=cp.spawnSync(process.execPath,[path.join(ROOT,'tools/replay-diff.cjs'),'--kind','hotelchoice','--old',OLD,'--new',path.join(tmp,'n861.html')],{encoding:'utf8'});
 assert.equal(r.status,2,'命令列沒有擋下 v0.86.1');assert.match(r.stderr,/只適用 v0\.86\.0/);
});

test('單元：只拿掉白名單代號的選項與徵兆，其他差異照樣算不同；分歧那一步一定要在只多了新選項的畫面上',()=>{
 const WL=new Set(['ED8.3']);
 const scr=(ch,G={})=>({i:0,a:'x',node:'ED8',phase:'node',state:{G,LOG:[['t','']],ch}}),act=(a,G={})=>({i:1,a,node:'ED8',phase:'node',state:{G,LOG:[['t','']],ch:null}});
 const oldCh=[['ED8.1','翻掛著的制服口袋'],['ED8.2','從燙衣間門口走過']],newCh=[...oldCh,['ED8.3','只拿工作台上的針線盒和膠帶，不翻口袋']];
 // 畫面只多了白名單選項：拿掉後相同
 const r=D.hchNorm([scr(oldCh)],[scr(newCh)],0,WL);assert.equal(r.一致,true);assert.deepEqual(r.used.選項,['ED8.3']);
 // 原本的選項文字被改：不同
 assert.equal(D.hchNorm([scr(oldCh)],[scr([['ED8.1','改過的字'],oldCh[1],newCh[2]])],0,WL).一致,false);
 // 遊戲狀態多一個旗標：不同
 assert.equal(D.hchNorm([scr(oldCh)],[scr(newCh,{flags:{x:1}})],0,WL).一致,false);
 // 多了白名單以外的選項：不同
 assert.equal(D.hchNorm([scr(oldCh)],[scr([...newCh,['ED8.4','別的']])],0,WL).一致,false);
 // 分歧：新版選了白名單選項 → 解釋得了
 const p1=D.hchPick([scr(oldCh),act('選項 1 從燙衣間門口走過')],[scr(newCh),act('選項 2 只拿工作台上的針線盒和膠帶，不翻口袋')],1,WL);
 assert.equal(p1.解釋得了,true);assert.equal(p1.新版是白名單,true);assert.deepEqual(p1.新增的選項,['ED8.3']);
 // 分歧：畫面多了新選項，機器人抽到另一個舊選項 → 解釋得了
 assert.equal(D.hchPick([scr(oldCh),act('選項 0 翻掛著的制服口袋')],[scr(newCh),act('選項 1 從燙衣間門口走過')],1,WL).解釋得了,true);
 // 畫面上沒有新選項，選得不一樣：不算
 assert.equal(D.hchPick([scr(oldCh),act('選項 0 a')],[scr(oldCh),act('選項 1 b')],1,WL).解釋得了,false);
 // 畫面除了新選項還差別的（原本的選項少一個、或順序不同）：不算
 assert.equal(D.hchPick([scr(oldCh),act('選項 0 a')],[scr([oldCh[1],newCh[2]]),act('選項 1 b')],1,WL).解釋得了,false);
 assert.equal(D.hchPick([scr(oldCh),act('選項 0 a')],[scr([oldCh[1],oldCh[0],newCh[2]]),act('選項 2 b')],1,WL).解釋得了,false);
 // 舊的一邊畫面已經有白名單選項：不算
 assert.equal(D.hchPick([scr(newCh),act('選項 0 a')],[scr(newCh),act('選項 2 b')],1,WL).解釋得了,false);
 // 兩邊選了同一個舊選項、結果卻不同（例如獎勵被改）：不算
 assert.equal(D.hchPick([scr(oldCh),act('選項 0 翻掛著的制服口袋')],[scr(newCh),act('選項 0 翻掛著的制服口袋')],1,WL).解釋得了,false);
 // 不是選選項的步驟先不同：不算
 assert.equal(D.hchPick([scr(oldCh),act('離開掉落物')],[scr(newCh),act('離開掉落物')],1,WL).解釋得了,false);
});

test('正向與反向：第 21 組在 ED8 多了 ED8.3 的畫面分岔；白名單以外的改動一定判定為沒有解釋的差異',async()=>{
 const ok=await D.hotelChoiceDiff({oldHtml:OLD,newHtml:NEW,only:[21]});
 assert.deepEqual(ok.沒有解釋的差異,[],'沒竄改時要通過');
 const g=ok.組[0];assert.ok(g.分歧&&g.分歧.解釋得了,'第 21 組應該有分歧');assert.deepEqual(g.分歧.新增的選項,['ED8.3']);assert.equal(g.分歧.新版選項,'ED8.3');assert.ok(g.白名單步驟.length>=1,'分歧之前有只多了新選項的畫面');
 // checkHchVersions 只在命令列與這裡各自呼叫；下面的竄改直接丟給 hotelChoiceDiff 之前先確認版本檢查會擋「改過的新成品以外」的情況不影響反向
 const bads={
  // 1. 旅館二樓原本的選項文字被改（第 21 組在分歧前會看到 BD6 的畫面）
  '原本的選項文字':rep(newHtml,"l:'立刻趴下，等它過去'","l:'立刻趴下，等它過去（改）'"),
  // 2. 多一個白名單以外的選項（把 BD6.2 的代號改掉：新的一邊少 BD6.2，版本檢查先擋）
  '新選項的代號不在白名單':rep(newHtml,"id:'BD6.2'","id:'BD6.7'"),
  // 3. 分歧前經過的卡，本文被改
  '分歧前的本文':rep(newHtml,"二樓走廊・直升機',deck:'B'","二樓走廊・直升機（改）',deck:'B'")};
 for(const [name,h] of Object.entries(bads)){const p=put('bad-'+Object.keys(bads).indexOf(name)+'.html',h);
  let blocked=false;
  try{D.checkHchVersions(OLD,p);const r=await D.hotelChoiceDiff({oldHtml:OLD,newHtml:p,only:[21]});blocked=r.沒有解釋的差異.length>0}catch(e){blocked=/hotelchoice/.test(e.message)}
  assert.ok(blocked,'竄改「'+name+'」卻沒有擋下')}
});

test('反向：旅館以外的文字改了一句，一定判定為沒有解釋的差異',async()=>{
 const R=require('../tools/replay-compare.cjs');const id=R.cases().find(c=>c.startNode==='Z0').id;
 const m=newHtml.match(/Z0:\{L:'Z',n:'([^']+)'/);assert.ok(m,'找不到 Z0');
 const bad=put('badz.html',newHtml.replace(m[0],m[0].replace(m[1],m[1]+'（改）')));
 const ok=await D.hotelChoiceDiff({oldHtml:OLD,newHtml:NEW,only:[id]});assert.deepEqual(ok.沒有解釋的差異,[],'沒竄改時要通過');
 const r=await D.hotelChoiceDiff({oldHtml:OLD,newHtml:bad,only:[id]});
 assert.ok(r.沒有解釋的差異.length>0,'改了旅館以外的文字卻沒有擋下');
});
