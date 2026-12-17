// v0.90.0 醫院 PR 3 的重播對照工具（tools/hospital-3f-diff.cjs，主人 2026-12-17 核准，比照 PR 2 的 hospital-2f；只適用 v0.89.0→v0.90.0）
const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../tools/hospital-3f-diff.cjs'),E=require('../tools/exploration-reading-diff.cjs'),R=require('../tools/replay-compare.cjs');
// 封存成品從 git 紀錄取出（tests/helpers/archive-git.cjs 先驗 chain.json 記的 SHA-256）；本機缺 commit 寫未測試，CI 直接失敗
const AG=require('./helpers/archive-git.cjs'),ARC=AG.load(['v0.89.0/index.html','v0.90.0/index.html','v0.88.0/index.html']);
if(!ARC.ok){test('醫院 PR 3 重播對照工具檢查',{skip:ARC.reason},()=>{});return}
const old=ARC.files['v0.89.0/index.html'],nu=ARC.files['v0.90.0/index.html'];
// 第 22 組：第 137 步走到二樓的主樓梯間、第 142 步往上走（唯一往上的組），反向案例都從它複製
const cs=R.cases().find(c=>c.id===22),K=137,U=142;
let fixture;const get=()=>fixture||(fixture=Promise.all([E.capture(cs,old),E.capture(cs,nu)]));
const copy=x=>({rows:x.rows.map(r=>({...r})),record:{...x.record,steps:x.record.steps.slice()}});
const own=(x,i)=>{const r=x.rows[i];r.G=structuredClone(r.G);if(r.ch)r.ch=structuredClone(r.ch);return r};
const raw=(x,i,f)=>{const o=JSON.parse(x.rows[i].raw);f(o);x.rows[i].raw=JSON.stringify(o);x.record.steps[i]=D.stepHash(x.rows[i])};

test('對照工具只記錄不改行為：兩邊的紀錄等於正式重播；從走到二樓的主樓梯間起換字後相同，往上走那一步之後才不同',async()=>{
 const [a,b]=await get(),r=D.compareCase(cs,a,b);
 assert.deepEqual(a.record,await R.runCase(cs,{html:old}));assert.deepEqual(b.record,await R.runCase(cs,{html:nu}));
 assert.equal(r.第一個差異步驟,K);assert.equal(a.rows[K].G.node,'OSS');assert.ok(r.換字步數>=1);assert.ok(r.用到的換字.選項>=1);
 assert.equal(r.往上的步驟.步,U);assert.equal(r.往上的步驟.地點,'OSS');assert.match(r.往上的步驟.動作,/上三樓/);
 assert.deepEqual(a.record.steps.slice(0,K),b.record.steps.slice(0,K));
 // 換字範圍內，換過的舊紀錄逐步雜湊等於新紀錄
 for(let i=K;i<U;i++)assert.equal(D.stepHash(D.swap(a.rows[i]).row),b.record.steps[i],'第 '+i+' 步');
});

test('換字只認白名單：OSS.0／OSS.1 兩個代號、從 OSS／OSC 看到還沒去過的 O2、救護車道最後那一格看不到的 Orv.5',async()=>{
 const [a]=await get(),r=a.rows[K];
 const s=D.swap(r);assert.ok(s.used.選項>=1);assert.doesNotMatch(JSON.stringify(JSON.parse(s.row.raw).ch),/"OSS\.0","上四樓"/);
 // 別的代號就算文字是「上四樓」也不換
 const x={...r,raw:JSON.stringify({...JSON.parse(r.raw),ch:[['OE13.0','上四樓','','',true,true,'']]})};assert.equal(D.swap(x).used.選項,0);
 // 從別的地方看到的 O2（例如地下室 A.C.R.U. 期的出口）不換；去過的不換；從 OSS、OSC 看到的換
 const g=JSON.parse(r.raw);g.G.codex={places:{O2:{visited:false,ch:'OB7.5',from:'OB7'}}};assert.equal(D.swap({...r,raw:JSON.stringify(g)}).used.地圖,0);
 g.G.codex={places:{O2:{visited:true,from:'OSS'}}};assert.equal(D.swap({...r,raw:JSON.stringify(g)}).used.地圖,0,'去過的不換');
 for(const from of ['OSS','OSC']){g.G.codex={places:{O2:{visited:false,from}}};const o=JSON.parse(D.swap({...r,raw:JSON.stringify(g)}).row.raw);assert.deepEqual(Object.keys(o.G.codex.places),['OT0'],from)}
 // Orv.5 只加在救護車道的選項最後面（舊版最後一格是 Orv.4）
 const v=JSON.parse(r.raw);v.ch=[['Orv.0','a','','',true,true,''],['Orv.2','回街區','','',true,true,''],['Orv.4','b','','',false,false,'']];const o=JSON.parse(D.swap({...r,raw:JSON.stringify(v)}).row.raw);assert.deepEqual(o.ch.at(-1),D.H3_HIDDEN);
 v.ch=[['Orv.0','a','','',true,true,''],['Orv.4','b','','',false,false,''],['Orv.2','回街區','','',true,true,'']];assert.equal(D.swap({...r,raw:JSON.stringify(v)}).used.隱藏選項,0,'最後一格不是 Orv.4 就不加');
});

test('反向檢查：規則以外的任何差異都必須失敗',async()=>{
 const [a,b]=await get();
 const bad=(name,f,re)=>{const x=copy(a),y=copy(b);f(x,y);assert.throws(()=>D.compareCase(cs,x,y),re||/./,name)};
 bad('第一個不同的步驟沒停在換字的地方',(x,y)=>{own(x,K).G.node='OS7';own(y,K).G.node='OS7'},/救護車道 Orv、二樓的主樓梯間/);
 bad('換字範圍內多一行敘事',(x,y)=>{raw(y,K+1,o=>o.LOG.push(['多一行','lore']))},/往上/);
 bad('換字範圍內旗標不同',(x,y)=>{raw(y,K,o=>{o.G.flags.hup2c=1})},/往上|換字/);
 bad('換字範圍內時間不同',(x,y)=>{raw(y,K+1,o=>{o.G.clock+=1})},/往上/);
 bad('換字範圍內畫面選項多一個',(x,y)=>{raw(y,K,o=>{o.ch.push(['OSS.9','別的','','',true,true,''])})},/往上|換字/);
 bad('往上那一步選的不是往上的選項',(x,y)=>{x.rows[U].action='選項 3 下地下室';y.rows[U].action='選項 3 下地下室'},/往上的選項/);
 bad('往上那一步新版去處不對',(x,y)=>{const r=own(y,U);r.G.node='O2';r.G.phase='node';r.G.fight=null;const s=own(x,U);s.G.fight=null;s.G.phase='node'},/去處|到三樓|原地/);
 bad('往上那一步動作不同',(x,y)=>{y.rows[U].action='選項 9 別的'},/動作/);
 bad('走到主樓梯間之前就不同',(x,y)=>{y.record.steps[K-1]='f'.repeat(20)},/救護車道 Orv、二樓的主樓梯間|往上/);
 bad('一邊先結束',(x,y)=>{y.rows=y.rows.slice(0,K+2);y.record.steps=y.record.steps.slice(0,K+2)},/先結束/);
 bad('沒往上的組結局不同',(x,y)=>{for(const z of [x,y]){z.rows=z.rows.slice(0,U);z.record={...z.record,steps:z.record.steps.slice(0,U)}}y.record.result='別的結局'},/結局/);
});

test('只適用 v0.89.0→v0.90.0，而且舊的一邊必須是 v0.89.0 那一份成品',()=>{
 assert.doesNotThrow(()=>D.checkVersions(old,nu));
 assert.throws(()=>D.checkVersions(nu,nu),/只適用/);
 assert.throws(()=>D.checkVersions(ARC.files['v0.88.0/index.html'],nu),/只適用/);
 assert.throws(()=>D.checkVersions(old,old),/只適用/);
});
