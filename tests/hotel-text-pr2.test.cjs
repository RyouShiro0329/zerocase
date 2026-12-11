// 旅館文字改寫 PR 2：二樓＋一樓（v0.86.0～v0.86.1，主人 2026-12-09 定案、2026-12-10 再決定；docs/proposals/PROPOSAL_HOTEL_TEXT.md 第二、三、六、十節，HANDOFF T-021）
// 檢查這次的具體決定：字數、感染者代名詞、L11～L14、H1.1、H2 夜班、H2.1 筆、E2s.2 改力量、9 個新選項。
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {load}=require('./helpers/game-vm.cjs');

function setup(){const g=load();g.run(`newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');G.lv='E';G.ev=null;LOG=[]`);return g}
const L=s=>s.replace(/\s/g,'').length;
const J=(g,x)=>JSON.parse(g.run(`JSON.stringify(${x})`));

// H2.5「小睡一下」是共用規則檔 rules_sleep.js 的 napC（所有地點同一句，44 字）：主人 2026-12-10 決定這次不動，另記待辦
const LATER=new Set(['H2 H2.5']);

test('二樓、一樓每張卡本文 100 字以上、每個結果 50 字以上；H1 本文兩種狀態都在 160 字內',()=>{
 const g=setup();
 const rows=J(g,`(()=>{const out=[];
  for(const id of Object.keys(N)){const n=N[id];if(!n||!['B','E','I'].includes(n.L)||n.xpm)continue;
   for(const fl of [{},{chute:1}]){G.flags=fl;
    out.push([id,'本文',n.t]);
    for(const c of n.c||[]){const R=(r,k)=>{if(!r)return;out.push([id+' '+c.id,k,r.t]);if(r.win)out.push([id+' '+c.id,k+'.win',r.win.t]);if(r.hz){R(r.hz.ok,k+'.hz.ok');R(r.hz.ng,k+'.hz.ng')}};
     R(c.ok,'ok');R(c.ng,'ng');(c.tb||[]).forEach((r,i)=>R(r,'tb'+i))}}}
  return out})()`);
 const short=rows.filter(([id,k,t])=>typeof t==='string'&&t&&!LATER.has(id)&&L(t)<(k==='本文'?100:50)).map(([id,k,t])=>`${id} ${k} ${L(t)} 字`);
 assert.deepEqual([...new Set(short)],[],'這些文字比主人定的字數短');
 assert.ok(rows.length>500,'有實際走過二樓、一樓的卡');
 // 共用的小睡還是 44 字（改了共用文字就把 LATER 拿掉）
 assert.ok(rows.some(([id,k,t])=>id==='H2 H2.5'&&L(t)<50),'H2.5 已經補到 50 字的話，把 LATER 這一項拿掉');
 const h1=fl=>{g.run(`G.flags=${JSON.stringify(fl)}`);return g.run('N.H1.t')};
 assert.ok(L(h1({}))>=100&&L(h1({}))<=160,'H1 本文（沒碰過滑槽）'+L(h1({}))+' 字');
 assert.ok(L(h1({chute:1}))>=100&&L(h1({chute:1}))<=160,'H1 本文（碰過滑槽）'+L(h1({chute:1}))+' 字');
});

test('感染者寫「它」：二樓、一樓不再出現「牠」',()=>{
 for(const f of ['story_hotel_1f.js','story_hotel_2f.js']){
  const s=fs.readFileSync(path.join(__dirname,'../src',f),'utf8');
  assert.equal((s.match(/牠/g)||[]).length,0,f+' 還有「牠」');
 }
});

test('L11～L14、H1.1、H2 夜班、H2.1 筆',()=>{
 const g=setup();
 // L11：冷藏室門上的手印不再暗示有小孩（主人 P2-Q2 選 B：整句刪掉）
 assert.ok(g.run('N.F2x.t').includes('門上有手印')&&!g.run('JSON.stringify(N.F2x)').includes('離地很近'),'L11');
 // L12：人在一樓，不說「樓下一出事」
 const e3d=g.run(`N.E3d.c.find(c=>c.id==='E3d.1').ok.t`);assert.ok(e3d.includes('大廳一出事')&&!e3d.includes('樓下一出事'),'L12');
 // L13：手槍是被拿走的（槍套空了），工具袋裡是槍油，和實際拿到的 gunoil 一致；不寫扯斷、火藥
 const b2=J(g,`N.B2.c.find(c=>c.id==='B2.0').ok`);
 assert.ok(b2.t.includes('槍套是空的')&&b2.t.includes('槍油')&&!b2.t.includes('滑套')&&!b2.t.includes('裝填火藥'),'L13');assert.deepEqual(b2.r.items,{gunoil:1});
 // L14：在三樓布巾滑槽和樓下的男員工說過話（AW4 的旗標 chute）才多一句推車；滑槽出口本來就在
 const h1=fl=>{g.run(`G.flags=${JSON.stringify(fl)}`);return g.run('N.H1.t')};
 assert.ok(h1({}).includes('布巾滑槽的出口')&&!h1({}).includes('推車'),'L14：沒碰過那個男員工就沒有推車那一句');
 assert.ok(h1({chute:1}).includes('推車被人從裡面推開了一道縫'),'L14：碰過才多一句');
 assert.equal(g.run(`N.AW4.c.find(c=>c.id==='AW4.1').tb.find(r=>r.r&&r.r.flag==='chute')?'ok':''`),'ok','旗標 chute 是 AW4.1 給的');
 // H1.1：洗衣房是布巾架，不是三樓的布巾室
 assert.ok(!g.run(`JSON.stringify(N.H1.c.find(c=>c.id==='H1.1'))`).includes('布巾室'),'H1.1');
 // H2：白天的班都打了勾，23:00～07:00 夜班那一欄還空著（主人 P2-Q3 選 A）
 const h2=g.run('N.H2.t');assert.ok(h2.includes('早班和晚班的名字旁邊都打了勾')&&h2.includes('夜班還空著'),'H2 夜班');
 // H2.1：凱文用自己的筆（主人 2026-12-10 改定：宿舍沒有櫃台），不預設玩家有筆
 const h21=g.run(`JSON.stringify(N.H2.c.find(c=>c.id==='H2.1'))`);assert.ok(h21.includes('從背心口袋裡摸出一支原子筆')&&!h21.includes('你的筆'),'H2.1');
});

test('E2s.2 掰開屍體的手改力量檢定、難度不變',()=>{
 const g=setup();const c=J(g,`N.E2s.c.find(c=>c.id==='E2s.2')`);
 assert.equal(c.k,'STR');assert.equal(c.s,'力量檢定');assert.equal(c.d,10);
});

test('9 個新選項：固定代號接在最後面、標時間種類、照「每個選擇都有代價」',()=>{
 const g=setup();
 const NEW={BD6:'BD6.2',E1:'E1.2',E2x:'E2x.2',E1s:'E1s.2',ED3:'ED3.3',ED5:'ED5.3',ED7:'ED7.3',ED8:'ED8.3',ED9:'ED9.2'};
 const cost=r=>!!(r.fight||(r.p&&(r.p.fear>0||r.p.alarm>0||r.p.hp<0)));
 for(const [n,id] of Object.entries(NEW)){
  const cs=J(g,`N.${n}.c`);const c=cs.at(-1);
  assert.equal(c.id,id,n+' 的新選項接在最後面');assert.ok(c.t&&c.l,id+' 有時間種類和文字');
  assert.ok(Array.isArray(c.tb)&&c.tb.length>=2,id+' 是結果表');
  for(const r of c.tb)assert.ok(cost(r),id+' 的每個結果都有代價（'+r.g+'）');
  if(c.k)assert.ok(/檢定$/.test(c.s),id+' 的小字只寫檢定能力');
  assert.ok(!/[0-9０-９]/.test(c.s||''),id+' 的小字不寫數字');
 }
 const c=id=>J(g,`N.${id.split('.')[0]}.c.find(c=>c.id==='${id}')`);
 // 搜索點：每個結果警戒至少 +1
 for(const id of ['ED3.3','ED5.3','ED7.3']){assert.equal(c(id).t,'sd');for(const r of c(id).tb)assert.ok(r.p.alarm>=1,id+' 警戒至少 +1')}
 // ED5.3 藍色（需要手電筒）：沒有壞結果，「好」拿得比「普通」多（v0.86.1 改正分級）
 /* v0.87.1（T-023，主人 2026-12-11 決定 PR 3 一起修）：req:'flashlight' 改成藍色選項 blu，這一行原本檢查 e5.req==='flashlight' */const e5=c('ED5.3');assert.deepEqual(e5.blu,{item:'flashlight'});assert.equal(e5.req,undefined);assert.deepEqual(e5.tb.map(r=>r.g),['mid','good']);
 const cnt=r=>Object.values(r.r.items).reduce((a,b)=>a+b,0);assert.ok(cnt(e5.tb[1])>cnt(e5.tb[0])&&!(e5.tb[1].p.fear>0)&&e5.tb[0].p.fear>0,'ED5.3 好結果拿得多、沒有壓力');
 // ED8.3 只拿針線盒和膠帶：一定比翻口袋最好的結果少，警戒照樣 +1
 const e8=c('ED8.3'),best=c('ED8.1').tb.find(r=>r.g==='good');
 for(const r of e8.tb){assert.deepEqual(r.r.items,{sewing:1,tape:1});assert.ok(r.p.alarm>=1)}
 assert.ok(Object.keys(best.r.items).length>2&&best.r.usd>0,'翻口袋最好的結果拿得比較多');
 // E2x.2 好結果聽得出是男人（呼應 E3d），不揭露是不是還活著
 const e2=c('E2x.2');assert.equal(e2.k,'CHA');assert.equal(e2.s,'統帥檢定');
 assert.ok(e2.tb[0].g==='good'&&e2.tb[0].t.includes('男人的嗓子')&&!/哭|救|感染/.test(e2.tb[0].t),'E2x.2 好結果');
 // E1.2、BD6.2 花時間；E1s.2 好結果他還是人、給瓦斯總閥的情報（和 E1g.1 的地圖一致）
 assert.equal(c('E1.2').t,'m');assert.equal(c('BD6.2').t,'m');assert.ok(c('BD6.2').tb.some(r=>r.fight),'BD6.2 壞結果：房裡有東西');
 const s2=c('E1s.2');assert.equal(s2.k,'PER');assert.ok(s2.tb[0].t.includes('總閥在後門旁邊，紅色的')&&g.run(`N.E1g.c.find(c=>c.id==='E1g.1').ok.t`).includes('瓦斯總閥（紅色）・廚房後門'));
 assert.ok(L(s2.tb[0].t)<=80,'E1s.2 好結果在 80 字內');
 // ED9.2 從床單底下看腳：壞結果打起來
 assert.ok(c('ED9.2').tb.some(r=>r.fight));
});
