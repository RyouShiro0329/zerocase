// 最終內容快照＋跨檔案修改棘輪（Claude 2026-12-01，技術債整理第 1 步，主人定案 zerocase/PROPOSAL_TECH_DEBT.md）
// 1. 所有資料表的最終內容必須和 tests/baselines/content/snapshot.json 一字不差（整理補丁時證明玩家看到的東西沒變）。
// 2. 跨檔案修改（A 檔案定義、B 檔案回頭改）只能減少、不能增加；減少了要更新基準，把棘輪往下鎖。
// 3. 逐檔載入（用來判斷出處）的最終結果必須和 index.html 整份載入完全相同，證明出處判斷可信。
// 改內容是刻意的：node tools/content-snapshot.cjs --update-snapshot，並在 PR 寫原因。
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const path=require('node:path');
const {checkSnapshot,checkLayers}=require('../tools/content-snapshot.cjs');
const {load}=require('./helpers/game-vm.cjs');
const {loadStaged,fp,TABLES}=require('./helpers/content-vm.cjs');
const S=require('./helpers/content-snapshot.cjs');

// 跨檔案修改數的上限：第 1 步開始時（v0.75.0）是 398，技術債整理第 3c-2 步歸零；
// 2026-12-02 主人定案（第 5 步規則改版）上限改成 0，基準檔也不能被改回任何一筆（docs/RULES.md 三之二第 1 條）
const CEILING=0;

test('最終內容和基準一字不差',()=>{
  const r=checkSnapshot();
  assert.ok(r.ok,r.msgs.join('\n'));
});

test('跨檔案修改沒有增加（棘輪）',()=>{
  const r=checkLayers();
  assert.ok(r.ok,r.msgs.join('\n'));
  assert.ok(r.base.總數<=CEILING,`棘輪基準 ${r.base.總數} 超過上限 ${CEILING}：跨檔案修改只能維持 0`);
  assert.equal(r.base.清單.length,r.base.總數,'棘輪基準的總數和清單筆數不一致（不要手改基準）');
});

test('逐檔載入的最終結果和 index.html 整份載入完全相同',()=>{
  const st=loadStaged();
  const g=load();
  const diffs=[];
  for(const name of TABLES){
    const a=g.run(`typeof ${name}==='undefined'?undefined:${name}`);
    const b=require('node:vm').runInContext(`typeof ${name}==='undefined'?undefined:${name}`,st.c);
    if(fp(a)!==fp(b))diffs.push(name);
  }
  assert.deepEqual(diffs,[],'這些資料表逐檔載入和整份載入結果不同：'+diffs.join('、'));
});

test('快照會抓到內容改動：改一個字、換選項順序、改 getter 都會被發現',()=>{
  const base=S.snapshot();
  const clone=()=>JSON.parse(JSON.stringify(base));
  const a=clone();a.表.N.A1.t=a.表.N.A1.t+'。';
  assert.ok(S.diff(base,a).some(d=>d.路徑==='表.N.A1.t'));
  const b=clone();const c=b.表.N.A1.c;[c[0],c[1]]=[c[1],c[0]];
  assert.ok(S.diff(base,b).length>0);
  const k=Object.keys(base.表.N);const e=clone();const n={};for(const x of [k[1],k[0],...k.slice(2)])n[x]=e.表.N[x];e.表.N=n;
  assert.ok(S.diff(base,e).some(d=>/欄位順序/.test(d.基準)),'節點順序變了要被發現（抽牌順序會跟著變）');
  // getter 在三組固定狀態都有算出結果
  assert.deepEqual(Object.keys(base.表.EVPOOL.find(x=>x.id==='atm').t.值),S.STATES.map(s=>s[0]));
  assert.ok(!JSON.stringify(base).includes('"錯誤"'),'有 getter 在固定狀態下算不出來');
});

test('show-node 列出節點的定義與修改出處',()=>{
  const out=execFileSync(process.execPath,[path.join(__dirname,'../tools/show-node.cjs'),'A1','--brief'],{encoding:'utf8'});
  assert.match(out,/定義：src\/story_hotel_3f\.js:\d+/);
  // 技術債第 3c-1 步起 A1 的音效標記直接寫在定義裡，沒有別的檔案再改它
  assert.match(out,/沒有被其他檔案修改/);
  assert.match(out,/選項（c）：/);
  // 技術債第 3c-2 步起路線接線也直接寫在定義裡（跨檔案修改歸零）：
  // 原本用 OF2（四樓病房走廊）的 next、sr、往房間的選項；醫院 PR 4（2026-12-25）四樓改成情境探索後 OF2 不再是搜索點，改用同一批接線的 J2s（街角的報攤，搜索點）和 OF2 往 401／403／405 的選項；街區 PR 1（2026-12-25）報攤改成牌庫的卡，搜索點改用後巷的 K1s（披薩店後門）；街區 PR 2 後巷也改了，再改用封鎖線的 Q2s（補給棧板）；街區 PR 3 之後遊戲裡沒有搜索點了，改用地鐵站的 U2s（失物招領）看 next 和 hold
  const out2=execFileSync(process.execPath,[path.join(__dirname,'../tools/show-node.cjs'),'OF2','--brief'],{encoding:'utf8'});
  assert.match(out2,/定義：src\/story_hospital_4f\.js:\d+/);
  assert.match(out2,/沒有被其他檔案修改/);
  const out3=execFileSync(process.execPath,[path.join(__dirname,'../tools/show-node.cjs'),'U2s','--brief'],{encoding:'utf8'});
  assert.match(out3,/定義：src\/story_street_end\.js:\d+/);
  assert.match(out3,/沒有被其他檔案修改/);
  assert.match(out3,/next：定義 src\/story_street_end\.js\n/);
  assert.match(out3,/hold：定義 src\/story_street_end\.js\n/);
  assert.doesNotMatch(out3,/engine_c_explore/);
  assert.match(out2,/\[0\] 401：白板寫著「觀察第 9 日」：加入 src\/story_hospital_4f\.js:\d+/);
  assert.doesNotMatch(out2,/engine_c_explore/);
});
