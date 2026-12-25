// v0.92.0 醫院 PR 5 的重播對照工具（tools/hospital-b1-diff.cjs，主人 2026-12-25 核准，比照 PR 3 的 hospital-3f；只適用 v0.91.0→v0.92.0）
const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../tools/hospital-b1-diff.cjs'),E=require('../tools/exploration-reading-diff.cjs'),R=require('../tools/replay-compare.cjs');
// 封存成品從 git 紀錄取出（tests/helpers/archive-git.cjs 先驗 chain.json 記的 SHA-256）；本機缺 commit 寫未測試，CI 直接失敗
const AG=require('./helpers/archive-git.cjs'),ARC=AG.load(['v0.91.0/index.html','v0.92.0/index.html','v0.90.0/index.html']);
if(!ARC.ok){test('醫院 PR 5 重播對照工具檢查',{skip:ARC.reason},()=>{});return}
const old=ARC.files['v0.91.0/index.html'],nu=ARC.files['v0.92.0/index.html'];
// 第 25 組：第 146 步從二樓走到地下室樓梯口；第 12 組：第 86 步走到救護車道、第 99 步選繞到後面。反向案例都從這兩組複製
const c25=R.cases().find(c=>c.id===25),IN=146,c12=R.cases().find(c=>c.id===12),K=86,U=99;
const fx={};const get=cs=>fx[cs.id]||(fx[cs.id]=Promise.all([E.capture(cs,old),E.capture(cs,nu)]));
const copy=x=>({rows:x.rows.map(r=>({...r})),record:{...x.record,steps:x.record.steps.slice()}});
const own=(x,i)=>{const r=x.rows[i];r.G=structuredClone(r.G);return r};
const raw=(x,i,f)=>{const o=JSON.parse(x.rows[i].raw);f(o);x.rows[i].raw=JSON.stringify(o);x.rows[i].G=o.G;x.record.steps[i]=D.stepHash(x.rows[i])};

test('對照工具只記錄不改行為：兩邊的紀錄等於正式重播；走進地下室之前相同（換地圖那一格之後），走進去之後才不同',async()=>{
 for(const [cs,k,u,way] of [[c25,IN,IN,'樓梯口'],[c12,K,U,'救護車後門']]){const [a,b]=await get(cs),r=D.compareCase(cs,a,b);
  assert.deepEqual(a.record,await R.runCase(cs,{html:old}));assert.deepEqual(b.record,await R.runCase(cs,{html:nu}));
  assert.equal(r.第一個差異步驟,k);assert.equal(r.走進去的步驟.步,u);assert.equal(r.走進去的步驟.走法,way);assert.equal(r.換字步數,u-k);
  assert.deepEqual(a.record.steps.slice(0,k),b.record.steps.slice(0,k));for(let i=k;i<u;i++)assert.equal(D.stepHash(D.swap(a.rows[i]).row),b.record.steps[i],'第 '+i+' 步')}
 const [a,b]=await get(c12);assert.equal(D.stepHash(D.swapBack(a.rows[U])),b.record.steps[U],'選繞到後面的那一步，換掉三處之後逐步雜湊相同');
 assert.match(b.rows[U].action,/繞到後面，從救護車後門進地下室/);
});

test('換字只認白名單：從救護車道、醫院正門看到、還沒去過的 OBa；選繞到後面那一步另外三處缺一不可',async()=>{
 const [a]=await get(c12),r=a.rows[K];assert.equal(D.swap(r).used,1);assert.deepEqual(Object.keys(JSON.parse(D.swap(r).row.raw).G.codex.places).filter(k=>/^OB/.test(k)),['OBy']);
 const g=JSON.parse(r.raw),t=p=>{g.G.codex={places:p};return D.swap({...r,raw:JSON.stringify(g)}).used};
 assert.equal(t({OBa:{visited:false,ch:'O0.3',from:'O0'}}),1);assert.equal(t({OBa:{visited:true,from:'Orv'}}),0,'去過的不換');assert.equal(t({OBa:{visited:false,from:'OB6'}}),0,'從別的地方看到的不換');assert.equal(t({OB7:{visited:false,from:'Orv'}}),0);
 const u=a.rows[U];for(const [n,f] of [['去處不是 OBa',o=>{o.G.gw.go='OB7'}],['沒有舊旗標',o=>{delete o.G.flags.hback}],['結果文字不同',o=>{for(const x of o.LOG)if(x[0]===D.B1_BACK_TX[0])x[0]='別的'}]]){const o=JSON.parse(u.raw);f(o);assert.throws(()=>D.swapBack({...u,raw:JSON.stringify(o)}),/舊紀錄這一步/,n)}
});

test('反向檢查：規則以外的任何差異都必須失敗',async()=>{
 const P={};P[25]=await get(c25);P[12]=await get(c12);
 const bad=(cs,name,f,re)=>{const [a,b]=P[cs.id],x=copy(a),y=copy(b);f(x,y);assert.throws(()=>D.compareCase(cs,x,y),re,name)};
 // 從樓梯口走進去的那一步
 bad(c25,'敘事多一行',(x,y)=>raw(y,IN,o=>o.LOG.push(['多一行','lore'])),/敘事紀錄不同/);
 bad(c25,'別的旗標不同',(x,y)=>raw(y,IN,o=>{o.G.flags.hgen=1}),/以外的遊戲狀態不同/);
 bad(c25,'時間不同',(x,y)=>raw(y,IN,o=>{o.G.clock+=1}),/以外的遊戲狀態不同/);
 bad(c25,'亂數不同',(x,y)=>{y.rows[IN].rng=(y.rows[IN].rng||0)+1},/亂數狀態不同/);
 bad(c25,'兩個版本旗標同時成立',(x,y)=>raw(y,IN,o=>{o.G.flags.obacru=1}),/剛好記一個版本旗標/);
 bad(c25,'少記版本旗標',(x,y)=>raw(y,IN,o=>{delete o.G.flags.obacru}),/剛好記一個版本旗標/);
 bad(c25,'新版 xp 已經走過別張卡',(x,y)=>raw(y,IN,o=>{o.G.xp.seen.push('OB1')}),/只走過 O3/);
 bad(c25,'舊版已經有地下室的 xp',(x,y)=>raw(x,IN,o=>{o.G.xp={L:'OB',seen:['O3']}}),/舊版不該有/);
 bad(c25,'動作不同',(x,y)=>{y.rows[IN].action='選項 9 別的'},/決策改變/);
 bad(c25,'去處不是地下室',(x,y)=>{own(x,IN).G.node='OS7';own(y,IN).G.node='OS7'},/不是走進地下室樓梯口/);
 bad(c25,'走進去之前就不同',(x,y)=>{y.record.steps[IN-1]='f'.repeat(20)},/不是走進地下室樓梯口|決策改變/);
 bad(c25,'一邊先結束',(x,y)=>{for(const z of [y]){z.rows=z.rows.slice(0,IN);z.record.steps=z.record.steps.slice(0,IN)}},/先結束/);
 bad(c25,'雜湊相同卻已經在地下室',(x,y)=>{y.record.steps[IN]=x.record.steps[IN]},/沒有錄到地下室的內容/);
 // 救護車道換地圖那一格的範圍、選繞到後面的那一步
 bad(c12,'換字範圍內時間不同',(x,y)=>raw(y,K+2,o=>{o.G.clock+=1}),/不是走進地下室樓梯口/);
 bad(c12,'換字範圍內畫面選項多一個',(x,y)=>raw(y,K,o=>{(o.ch=o.ch||[]).push(['Orv.9','別的','','',true,true,''])}),/不是走進地下室樓梯口/);
 bad(c12,'繞到後面那一步多扣體力',(x,y)=>raw(y,U,o=>{o.G.players[0].hp-=1}),/換掉結果文字、去處、舊旗標之後還是不同/);
 bad(c12,'繞到後面那一步選的是別的選項',(x,y)=>{x.rows[U].action=y.rows[U].action='選項 2 回街區'},/也不是在救護車道選/);
 bad(c12,'沒走進去的組結局不同',(x,y)=>{for(const z of [x,y]){z.rows=z.rows.slice(0,U);z.record.steps=z.record.steps.slice(0,U)}y.record.result='別的結局'},/結局/);
 bad(c12,'沒走進去的組多一個錯誤',(x,y)=>{for(const z of [x,y]){z.rows=z.rows.slice(0,U);z.record.steps=z.record.steps.slice(0,U)}y.record.errors=['壞了']},/結局或錯誤/);
});

test('地下室節點的判斷：O3 和 OB 開頭的算地下室，別的醫院樓層、救護車道不算（OBy 停車場只在新版出現）',()=>{
 for(const id of ['O3','OBa','OB1','OB7','OBz','OBD22'])assert.ok(D.isB1(id),id);
 for(const id of ['O0','O2','OE13','OS0','OT0','OF9','Orv','',null,undefined])assert.ok(!D.isB1(id),String(id));
});

test('只適用 v0.91.0→v0.92.0，而且舊的一邊必須是 v0.91.0 那一份成品',()=>{
 assert.doesNotThrow(()=>D.checkVersions(old,nu));
 assert.throws(()=>D.checkVersions(nu,nu),/只適用/);assert.throws(()=>D.checkVersions(old,old),/只適用/);
 assert.throws(()=>D.checkVersions(ARC.files['v0.90.0/index.html'],nu),/只適用/);
 // 版本號對、內容被改過：SHA-256 擋下
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),p=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'hb1-')),'x.html');
 fs.writeFileSync(p,fs.readFileSync(old,'utf8')+'\n');
 try{assert.throws(()=>D.checkVersions(p,nu),/必須是 v0\.91\.0 的成品/)}finally{fs.rmSync(path.dirname(p),{recursive:true,force:true})}
});
