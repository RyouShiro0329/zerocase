// tools/replay-diff.cjs --kind hotelchoice 第二組（v0.87.0→v0.87.1，旅館文字改寫 PR 3 加選項；主人 2026-12-11：比照 PR 2，改成查表 HCH_PAIRS）
// 1. 查表後第一組（PR 2）的數值一個都沒變；第二組只適用 v0.87.0→v0.87.1，舊的一邊綁「只改文字的那一份」成品的 SHA-256。
//    兩組不能混用（PR 2 的舊成品配 PR 3 的新成品、版本對調、別份成品、少一個新選項、舊的一邊已經有新選項，一律拒絕）。
// 2. 正向：第 1 組在 R1 多了 R1.2 的畫面分岔、第 21 組在 D1 選了新選項 D1.2。
// 3. 反向：原本的選項文字、新選項代號不在白名單、分歧前的本文、旅館以外的文字、既有選項的數值，改了都要擋下。
// PR 2 那一組原本的檢查在 tests/replay-diff-hotelchoice.test.cjs，這次沒有改它。
const test=require('node:test'),assert=require('node:assert');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process'),crypto=require('node:crypto');
const D=require('../tools/replay-diff.cjs');
const ROOT=path.join(__dirname,'..');
const AG=require('./helpers/archive-git.cjs'),ARC=AG.load(['v0.87.0-text/index.html','v0.87.1/index.html','v0.86.0-text/index.html','v0.86.0/index.html']);
if(!ARC.ok){test('hotelchoice 第二組工具檢查',{skip:ARC.reason},()=>{});return}
const OLD=ARC.files['v0.87.0-text/index.html'],NEW=ARC.files['v0.87.1/index.html'],OLD2=ARC.files['v0.86.0-text/index.html'],NEW2=ARC.files['v0.86.0/index.html'];
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const newHtml=fs.readFileSync(NEW,'utf8'),oldHtml=fs.readFileSync(OLD,'utf8');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-hch3-'));
const put=(n,s)=>{const p=path.join(tmp,n);fs.writeFileSync(p,s);return p};
const setVer=(h,from,to)=>{const a=`const ZC_VER={"v": "${from}"`;assert.ok(h.includes(a));return h.replace(a,`const ZC_VER={"v": "${to}"`)};
const rep=(h,a,b)=>{assert.equal(h.split(a).length,2,'要換的字串必須剛好出現一次：'+a.slice(0,30));return h.replace(a,b)};
const IDS=['GD1.2','GD3.2','GD4.3','PD1.2','PD2.2','PD3.3','P1k.2','C2.2','C2x.2','D1.2','R1.2','R4.3','RD1.2','RD2.3','CD1.2','CD2.2','CD3.2','CD4.2','CD5.2','DD1.2','DD2.2','DD3.2','DD4.2','DD5.2'];

test('查表：第一組（PR 2）原樣不動；第二組綁版本與舊成品 SHA-256；兩組不能混用',()=>{
 assert.equal(D.HCH_PAIRS.length,2,'再加一組要主人另外核准');
 assert.deepEqual(D.HCH_PAIRS[0],{舊:'0.86.0',新:'0.86.0',舊成品SHA256:'fcd31fda2bff5e0432d8435b697f58271633805f8d50802372caee7294754ec0',代號:['BD6.2','E1.2','E2x.2','E1s.2','ED3.3','ED5.3','ED7.3','ED8.3','ED9.2'],說明:D.HCH_PAIRS[0].說明});
 assert.equal(D.HCH_PAIRS[0].代號,D.HCH_IDS);assert.equal(D.HCH_PAIRS[0].舊成品SHA256,D.HCH_OLD_SHA);assert.equal(D.HCH_VER,'0.86.0');
 const p=D.HCH_PAIRS[1];assert.deepEqual([p.舊,p.新,p.代號],['0.87.0','0.87.1',IDS]);
 assert.equal(p.舊成品SHA256,'8dded63a4014821bd8f753b3a565fa97c201ab2d96feecf3ca50812683c611b1','綁定的 SHA-256 不准改');assert.equal(sha(OLD),p.舊成品SHA256);
 assert.equal(D.checkHchVersions(OLD,NEW).p,p);assert.equal(D.checkHchVersions(OLD2,NEW2).p,D.HCH_PAIRS[0]);
 // 兩組混用、版本對調、別的版本
 assert.throws(()=>D.checkHchVersions(OLD2,NEW),/hotelchoice 只適用/);
 assert.throws(()=>D.checkHchVersions(OLD,NEW2),/hotelchoice 只適用/);
 assert.throws(()=>D.checkHchVersions(NEW,OLD),/hotelchoice 只適用/);
 assert.throws(()=>D.checkHchVersions(OLD,put('n872.html',setVer(newHtml,'0.87.1','0.87.2'))),/hotelchoice 只適用/);
 assert.throws(()=>D.checkHchVersions(put('o861.html',setVer(oldHtml,'0.87.0','0.86.1')),NEW),/hotelchoice 只適用/);
 // 版本對、舊的一邊不是只改文字的那一份（多一個空白；或拿加了選項的那一份改版本號冒充）
 assert.throws(()=>D.checkHchVersions(put('o2.html',oldHtml+' '),NEW),/舊的一邊必須是 v0\.87\.0 只改文字的那一份/);
 assert.throws(()=>D.checkHchVersions(put('o3.html',setVer(newHtml,'0.87.1','0.87.0')),NEW),/舊的一邊必須是 v0\.87\.0 只改文字的那一份/);
 // 新的一邊少一個新選項
 assert.throws(()=>D.checkHchVersions(OLD,put('n-no.html',rep(newHtml,"id:'DD5.2'","id:'DD5.9'"))),/新的一邊找不到新增的選項 DD5\.2/);
 const r=cp.spawnSync(process.execPath,[path.join(ROOT,'tools/replay-diff.cjs'),'--kind','hotelchoice','--old',OLD,'--new',path.join(tmp,'n872.html')],{encoding:'utf8'});
 assert.equal(r.status,2,'命令列沒有擋下 v0.87.2');assert.match(r.stderr,/只適用/);
});

test('正向與反向：第 1 組在 R1、第 21 組在 D1 分岔；白名單以外的改動一定判定為沒有解釋的差異',async()=>{
 const ok=await D.hotelChoiceDiff({oldHtml:OLD,newHtml:NEW,only:[1,21]});
 assert.deepEqual(ok.沒有解釋的差異,[],'沒竄改時要通過');assert.deepEqual(ok.允許的選項代號,IDS);
 const [g1,g21]=ok.組;
 assert.ok(g1.分歧.解釋得了);assert.deepEqual(g1.分歧.新增的選項,['R1.2']);assert.deepEqual([g1.分歧.舊版選項,g1.分歧.新版選項],['R1.0','R1.1']);assert.ok(g1.白名單步驟.length>=2);
 assert.ok(g21.分歧.解釋得了);assert.deepEqual(g21.分歧.新增的選項,['D1.2']);assert.equal(g21.分歧.新版選項,'D1.2');assert.equal(g21.分歧.新版是白名單,true);
 const bads={
  '原本的選項文字':rep(newHtml,"l:'不看，專心踩穩'","l:'不看，專心踩穩（改）'"),
  '新選項的代號不在白名單':rep(newHtml,"id:'D1.2'","id:'D1.7'"),
  '分歧前的本文':rep(newHtml,"你爬出窗戶。風從兩棟大樓之間灌進來","你爬出窗戶。風從兩棟大樓之間灌進來（改）"),
  // 第 1 組在分歧前選了 D1.1、抽到普通結果：幫這個結果偷加壓力
  '既有選項的數值（D1.1 普通結果多了壓力）':rep(newHtml,"連你自己的喘氣都聽不見。'}","連你自己的喘氣都聽不見。',p:{fear:1}}")};
 for(const [name,h] of Object.entries(bads)){const p=put('bad-'+Object.keys(bads).indexOf(name)+'.html',h);
  let blocked=false;
  try{D.checkHchVersions(OLD,p);const r=await D.hotelChoiceDiff({oldHtml:OLD,newHtml:p,only:[1,21]});blocked=r.沒有解釋的差異.length>0}catch(e){blocked=/hotelchoice/.test(e.message)}
  assert.ok(blocked,'竄改「'+name+'」卻沒有擋下')}
});

test('反向：旅館以外的文字改了一句，一定判定為沒有解釋的差異',async()=>{
 const R=require('../tools/replay-compare.cjs');const id=R.cases().find(c=>c.startNode==='Z0').id;
 const m=newHtml.match(/Z0:\{L:'Z',n:'([^']+)'/);assert.ok(m,'找不到 Z0');
 const bad=put('badz.html',newHtml.replace(m[0],m[0].replace(m[1],m[1]+'（改）')));
 const r=await D.hotelChoiceDiff({oldHtml:OLD,newHtml:bad,only:[id]});
 assert.ok(r.沒有解釋的差異.length>0,'改了旅館以外的文字卻沒有擋下');
});
