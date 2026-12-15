// v0.88.0 醫院 PR 1 的重播對照工具（tools/hospital-1f-diff.cjs，主人 2026-12-15 核准「新增只適用這一版的嚴格說明」，只適用 v0.87.10→v0.88.0）
const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../tools/hospital-1f-diff.cjs'),E=require('../tools/exploration-reading-diff.cjs'),R=require('../tools/replay-compare.cjs');
// 封存成品從 git 紀錄取出（tests/helpers/archive-git.cjs 先驗 chain.json 記的 SHA-256）；本機缺 commit 寫未測試，CI 直接失敗
const AG=require('./helpers/archive-git.cjs'),ARC=AG.load(['v0.87.10/index.html','v0.88.0/index.html','v0.87.9/index.html']);
if(!ARC.ok){test('醫院 PR 1 重播對照工具檢查',{skip:ARC.reason},()=>{});return}
const old=ARC.files['v0.87.10/index.html'],nu=ARC.files['v0.88.0/index.html'];
// 第 20 組：第 3 步走進急診入口（最短的一組），反向案例都從它複製
const cs=R.cases().find(c=>c.id===20);
let fixture;const get=()=>fixture||(fixture=Promise.all([E.capture(cs,old),E.capture(cs,nu)]));
const copy=x=>({rows:x.rows.map(r=>({...r})),record:{...x.record,steps:x.record.steps.slice()}});
const own=(x,i)=>{const r=x.rows[i];r.G=structuredClone(r.G);if(r.ch)r.ch=structuredClone(r.ch);return r};

test('對照工具只記錄不改行為：兩邊的紀錄等於正式重播；第一個不同的步驟停在急診入口、只差 G.xp',async()=>{
 const [a,b]=await get(),r=D.compareCase(cs,a,b);
 assert.deepEqual(a.record,await R.runCase(cs,{html:old}));assert.deepEqual(b.record,await R.runCase(cs,{html:nu}));
 assert.equal(r.第一個差異步驟,3);assert.equal(r.第一步.節點,'O0');assert.deepEqual(r.第一步.新版xp,{L:'O',seen:['O0']});
 const k=r.第一個差異步驟;assert.equal(a.rows[k].G.node,'O0');assert.ok(!a.rows[k].G.xp||a.rows[k].G.xp.L!=='O');
 assert.deepEqual(a.record.steps.slice(0,k),b.record.steps.slice(0,k));
 // 走進急診入口之前的部分：兩邊相同，算「相同的組」
 const cut=(x,n)=>{const st=x.record.steps.slice(0,n);return {rows:x.rows.slice(0,n),record:{...x.record,steps:st,all:require('node:crypto').createHash('sha256').update(st.join('')).digest('hex')}}};
 const s=D.compareCase(cs,cut(a,k),cut(b,k));assert.ok(!('第一個差異步驟' in s));
});

test('反向檢查：規則以外的任何差異都必須失敗',async()=>{
 const [a,b]=await get(),k=3;
 const bad=(name,f,re)=>{const x=copy(a),y=copy(b);f(x,y);assert.throws(()=>D.compareCase(cs,x,y),re||/./,name)};
 bad('第一步沒停在急診入口',(x,y)=>{own(x,k).G.node='Z0';own(y,k).G.node='Z0'},/急診入口/);
 bad('xp 以外的狀態不同（旗標）',(x,y)=>{const r=own(y,k);r.G.flags={...r.G.flags,hst1:1}},/xp 以外/);
 bad('xp 以外的狀態不同（時間）',(x,y)=>{own(y,k).G.clock+=1},/xp 以外/);
 bad('畫面選項不同',(x,y)=>{const r=own(y,k);r.ch=r.ch.slice(1)},/畫面選項/);
 bad('亂數狀態不同',(x,y)=>{y.rows[k].rng=(y.rows[k].rng+1)>>>0},/亂數/);
 bad('動作不同',(x,y)=>{y.rows[k].action='選項 9 別的'},/決策/);
 bad('敘事紀錄不同',(x,y)=>{const o=JSON.parse(y.rows[k].raw);o.LOG.push(['多一行','lore']);y.rows[k].raw=JSON.stringify(o)},/敘事/);
 bad('新版 xp 不是急診的',(x,y)=>{const r=own(y,k);r.G.xp={...r.G.xp,L:'A'}},/不是急診/);
 bad('新版 xp 多走過一張',(x,y)=>{const r=own(y,k);r.G.xp={...r.G.xp,seen:['O0','O1']}},/只走過/);
 bad('舊版已經有急診的 xp',(x,y)=>{const r=own(x,k);r.G.xp=structuredClone(y.rows[k].G.xp)},/xp 以外|舊版不該/);
 bad('走進急診入口之前就不同',(x,y)=>{y.record.steps[k-1]='f'.repeat(64)},/急診入口/);
 bad('一邊先結束',(x,y)=>{y.rows=y.rows.slice(0,k);y.record.steps=y.record.steps.slice(0,k)},/先結束/);
 bad('相同的組結局不同',(x,y)=>{x.rows=x.rows.slice(0,k);x.record.steps=x.record.steps.slice(0,k);y.rows=y.rows.slice(0,k);y.record={...y.record,steps:y.record.steps.slice(0,k),result:'別的結局'}},/結局/);
});

test('只適用 v0.87.10→v0.88.0，而且舊的一邊必須是 v0.87.10 那一份成品',()=>{
 assert.doesNotThrow(()=>D.checkVersions(old,nu));
 assert.throws(()=>D.checkVersions(nu,nu),/只適用/);
 assert.throws(()=>D.checkVersions(ARC.files['v0.87.9/index.html'],nu),/只適用/);
 assert.throws(()=>D.checkVersions(old,old),/只適用/);
});
