// 旅館文字改寫 PR 3：地下＋捷徑（v0.87.0～v0.87.1，主人 2026-12-09 定案、2026-12-11 開工時再決定；docs/proposals/PROPOSAL_HOTEL_TEXT.md 第二、三、六、九節，HANDOFF T-021、T-023）
// 檢查這次的具體決定：字數、感染者代名詞、L2（頂樓機房是 AT3 那七個人）、L3（四層樓高）、L6（停電中沒有通風扇）、24 個新選項、頂樓敲門認得遞過水的人、ED5.3 改藍色選項。
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {load}=require('./helpers/game-vm.cjs');

function setup(){const g=load();g.run(`newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');G.lv='G';G.ev=null;LOG=[]`);return g}
const L=s=>s.replace(/\s/g,'').length;
const J=(g,x)=>JSON.parse(g.run(`JSON.stringify(${x})`));
const NEW={GD1:'GD1.2',GD3:'GD3.2',GD4:'GD4.3',PD1:'PD1.2',PD2:'PD2.2',PD3:'PD3.3',P1k:'P1k.2',C2:'C2.2',C2x:'C2x.2',D1:'D1.2',R1:'R1.2',R4:'R4.3',RD1:'RD1.2',RD2:'RD2.3',CD1:'CD1.2',CD2:'CD2.2',CD3:'CD3.2',CD4:'CD4.2',CD5:'CD5.2',DD1:'DD1.2',DD2:'DD2.2',DD3:'DD3.2',DD4:'DD4.2',DD5:'DD5.2'};

test('地下、電梯井、消防梯、頂樓與 AT3：每張卡本文 100 字以上、每個結果 50 字以上（三種旗標狀態都量）；新選項的結果在 50～80 字',()=>{
 const g=setup();
 const rows=J(g,`(()=>{const out=[];
  for(const id of Object.keys(N)){const n=N[id];if(!n||!(['G','C','D','R'].includes(n.L)||id==='AT3')||n.xpm)continue;
   for(const fl of [{},{roofjam:1},{roofwater:1}]){G.flags=fl;
    out.push([id,'本文',n.t]);
    for(const c of n.c||[]){const R=(r,k)=>{if(!r)return;out.push([id+' '+c.id,k,r.t]);if(r.hz){R(r.hz.ok,k+'.hz.ok');R(r.hz.ng,k+'.hz.ng')}};
     R(c.ok,'ok');R(c.ng,'ng');(c.tb||[]).forEach((r,i)=>R(r,'tb'+i))}}}
  // 停車場「不再停留」是探索額外給的選項（XPL.G.ch），不在節點的 c 裡
  for(const c of XPL.G.ch({seg:'p',ne:2,seen:[]}))out.push(['XPL.G '+c.id,'ok',c.ok.t]);
  return out})()`);
 const short=rows.filter(([id,k,t])=>typeof t==='string'&&t&&L(t)<(k==='本文'?100:50)).map(([id,k,t])=>`${id} ${k} ${L(t)} 字`);
 assert.deepEqual([...new Set(short)],[],'這些文字比主人定的字數短');
 assert.ok(rows.length>600,'有實際量到地下與捷徑的卡');assert.ok(rows.some(([id])=>id==='XPL.G $run'));
 const newIds=new Set(Object.values(NEW));
 const off=rows.filter(([id,k,t])=>newIds.has(id.split(' ')[1])&&(L(t)<50||L(t)>80)).map(([id,k,t])=>`${id} ${k} ${L(t)} 字`);
 assert.deepEqual([...new Set(off)],[],'新選項的結果要在 50～80 字');
 // R4 本文兩種狀態（一般、撞不開之後）都在 100～160 字
 for(const fl of [{},{roofjam:1}]){g.run(`G.flags=${JSON.stringify(fl)}`);const n=L(g.run('N.R4.t'));assert.ok(n>=100&&n<=160,'R4 本文 '+n+' 字')}
});

// v0.87.3（T-024 第二段，主人 2026-12-11 定案）：圖鑑改成只記選項代號之後，P4.3 的選項文字照原本的計畫改成「它們」，地下檔也沒有「牠」了。
//   原本這一項鎖的是「地下檔只剩 P4.3 一處『牠』、文字維持『丟東西引開牠們』」（PR 3 時改不了，HANDOFF T-024）；現在改成鎖新文字，其餘檢查不變。
test('感染者寫「它」：捷徑檔、地下檔都沒有「牠」；P4.3 的選項文字是「丟東西引開它們」',()=>{
 const rd=f=>fs.readFileSync(path.join(__dirname,'../src',f),'utf8');
 assert.equal((rd('story_hotel_shaft_roof.js').match(/牠/g)||[]).length,0);
 const b1=rd('story_hotel_b1.js');assert.equal((b1.match(/牠/g)||[]).length,0);assert.ok(b1.includes("l:'丟東西引開它們'"));
 const g=setup();assert.equal(g.run(`N.P4.c.find(c=>c.id==='P4.3').l`),'丟東西引開它們');
});

test('L2 頂樓機房裡是 AT3 那七個人；L3 旅館是三層樓加頂樓；L6 停電中沒有通風扇',()=>{
 const g=setup();
 // L2：R1 機房門關著、裡面有人；門口那個人是被關在門外的；R4 的機房從裡面閂著；撬開、撞開都看得到裡面的人，數值與去向不變
 const r1=g.run('N.R1.t');assert.ok(r1.includes('裡面有人壓低了聲音在說話')&&r1.includes('門口坐著一個人')&&r1.includes('門鏈從這一側'),'R1 本文');
 assert.ok(g.run(`N.R1.c.find(c=>c.id==='R1.0').ok.t`).includes('裡面的人沒有讓他進去'));
 assert.ok(g.run('N.R4.t').includes('機房的門從裡面閂著'));
 const r41=J(g,`N.R4.c.find(c=>c.id==='R4.1')`),r42=J(g,`N.R4.c.find(c=>c.id==='R4.2')`);
 assert.ok(r41.ok.t.includes('七個人')&&r41.ok.go==='H1'&&r41.reqAny===1);
 assert.ok(r42.ok.t.includes('裡面的人')&&r42.ok.go==='H1'&&r42.ok.p.alarm===1&&r42.k==='STR'&&r42.d===13&&r42.ng.go==='R4'&&r42.ng.r.flag==='roofjam'&&r42.hide==='roofjam');
 // AT3 還是說七個人躲在頂樓的機房、304 的女人也在
 const at3=g.run(`N.AT3.c.find(c=>c.id==='AT3.0').tb[0].t`);assert.ok(at3.includes('七個人躲在頂樓的機房裡')&&at3.includes('304'));
 // L3：水塔旁的木板底下是四層樓高；兩個捷徑檔不再有五樓、七層
 assert.ok(g.run('N.R2.t').includes('四層樓高的防火巷'));
 for(const f of ['story_hotel_shaft_roof.js','story_hotel_b1.js'])assert.ok(!/七層|五樓|六樓/.test(fs.readFileSync(path.join(__dirname,'../src',f),'utf8')),f);
 assert.ok(g.run('N.AT2.t').includes('隔壁那棟大樓'),'AT2 是從隔壁大樓跨過來（PR 1 已改）');
 // L6：CD2.0 的聲音是井底維修門被氣流吸放，不是通風扇
 const cd2=g.run(`N.CD2.c.find(c=>c.id==='CD2.0').ok.t`);assert.ok(cd2.includes('維修門')&&!/通風口|扇葉|抽氣/.test(cd2),'L6');
 assert.ok(g.run('N.C4.t').includes('維修門開著一條縫'),'井底真的有那扇門');
 // 文字和拿到的東西一致：配電室工具箱寫鐵衣架（拿到 hanger）
 const box=J(g,`N.G2.c.find(c=>c.id==='G2.1').ok`);assert.ok(box.t.includes('鐵衣架')&&!box.t.includes('電線'));assert.deepEqual(box.r.items,{tape:1,hanger:2});
});

test('24 個新選項：固定代號接在最後面、標時間種類、照「每個選擇都有代價」；原本的選項一個都沒少',()=>{
 const g=setup();
 const cost=r=>!!(r.fight||(r.p&&(r.p.fear>0||r.p.alarm>0||r.p.hp<0||r.p.inf>0)));
 assert.equal(Object.keys(NEW).length,24);
 for(const [n,id] of Object.entries(NEW)){
  const cs=J(g,`N.${n}.c`);const c=cs.at(-1);
  assert.equal(c.id,id,n+' 的新選項接在最後面');assert.ok(['q','m','mv','sd'].includes(c.t)&&c.l,id+' 有時間種類和文字');
  const rs=c.tb||[c.ok,c.ng];assert.ok(rs.length>=2,id+' 至少兩種結果');
  for(const r of rs)assert.ok(cost(r),id+' 的每個結果都有代價');
  if(c.k)assert.ok(/檢定$/.test(c.s),id+' 的小字只寫檢定能力');
  assert.ok(!/[0-9０-９]/.test(c.s||''),id+' 的小字不寫數字');
  assert.ok(!cs.slice(0,-1).some(x=>x.id===id));
 }
 const c=id=>J(g,`N.${id.split('.')[0]}.c.find(c=>c.id==='${id}')`);
 // 搜索點：每個結果警戒至少 +1
 assert.equal(c('GD4.3').t,'sd');for(const r of c('GD4.3').tb)assert.ok(r.p.alarm>=1);
 // 藍色選項（需要手電筒）：沒有壞結果
 assert.deepEqual(c('CD2.2').blu,{item:'flashlight'});assert.ok(!c('CD2.2').tb.some(r=>r.g==='bad'));
 // 需要道具、會用掉：小字寫明；結果真的用掉
 assert.equal(c('GD1.2').req,'cloth');for(const r of c('GD1.2').tb)assert.equal(r.r.use,'cloth');
 assert.equal(c('CD3.2').req,'hanger');for(const r of c('CD3.2').tb)assert.equal(r.r.use,'hanger');
 for(const id of ['GD3.2','DD2.2']){assert.deepEqual(c(id).req,['g:kitchenknife','g:knife']);assert.equal(c(id).s,'需要刀')}
 // 花時間的選項
 for(const id of ['GD1.2','PD1.2','RD1.2','DD3.2','DD5.2'])assert.equal(c(id).t,'m',id);
 // 壞結果打起來
 for(const id of ['PD1.2','PD2.2','P1k.2','C2x.2','DD5.2'])assert.ok(c(id).tb.some(r=>r.g==='bad'&&r.fight),id);
 // 文字寫到的東西和拿到的一致
 assert.deepEqual(c('GD3.2').tb[0].r.items,{tape:1,pliers:1,battery:1});assert.ok(c('GD3.2').tb[1].t.includes('鉗子掉了')&&!c('GD3.2').tb[1].r.items.pliers);
 assert.deepEqual(c('GD4.3').tb[0].r.items,{deadlight:1,tape:1});assert.ok(c('GD4.3').tb[0].t.includes('沒有電池'));
 assert.deepEqual(c('DD4.2').tb.map(r=>r.r.items),[{water:1},{water:1}]);
 // 不扣善惡值
 assert.ok(!g.run(`JSON.stringify(Object.keys(${JSON.stringify(NEW)}).map(n=>N[n].c.at(-1)))`).includes('"mor"'));
});

test('頂樓敲門（Q1）：三樓遞過水（AT3.1 的旗標 roofwater）他們認得你；R4.3 遞過水就開門、被拒絕一次就不再出現',()=>{
 const g=setup();
 assert.deepEqual(J(g,`N.AT3.c.find(c=>c.id==='AT3.1').ok.r.flag`),['roofno','roofwater']);
 const pick=(fl,j)=>{g.run(`G.flags=${JSON.stringify(fl)};G.lv='R'`);return J(g,`pickRes(N.R1.c.find(c=>c.id==='R1.2'),${JSON.stringify(j)},null)`)};
 for(let i=0;i<20;i++){const r=pick({roofwater:1},null);assert.equal(r.g,'good');assert.ok(r.t.includes('樓下遞水的那個'));assert.deepEqual(r.r.items,{cookie:1})}
 for(let i=0;i<20;i++){const r=pick({},null);assert.ok(['mid','bad'].includes(r.g)&&!r.t.includes('遞水'))}
 // R4.3：出口卡的每個選項都要有去向；沒遞過水難度 12、遞過水難度 1；失敗留在 R4 並記旗標，之後不再出現
 const c=fl=>{g.run(`G.flags=${JSON.stringify(fl)}`);return J(g,`(()=>{const c=N.R4.c.find(c=>c.id==='R4.3');return {k:c.k,d:c.d,s:c.s,hide:c.hide,ok:{t:c.ok.t,go:c.ok.go},ng:{go:c.ng.go,flag:c.ng.r.flag}}})()`)};
 assert.deepEqual({...c({}),ok:undefined},{k:'CHA',d:12,s:'統帥檢定',hide:'roofshut',ok:undefined,ng:{go:'R4',flag:'roofshut'}});
 assert.equal(c({roofwater:1}).d,1);assert.ok(c({roofwater:1}).ok.t.includes('樓下遞水的那個')&&!c({}).ok.t.includes('遞水'));assert.equal(c({}).ok.go,'H1');
 g.run(`G.flags={roofshut:1};G.node='R4';G.lv='R';G.ev=null`);
 assert.equal(g.run(`choices().filter(visible).some(c=>c.id==='R4.3')`),false,'被拒絕之後不再出現');
 g.run(`G.flags={}`);assert.equal(g.run(`choices().filter(visible).some(c=>c.id==='R4.3')`),true);
});

test('T-023：一樓 ED5.3 是藍色選項：有手電筒才看得到，不再是灰字的「需要手電筒」',()=>{
 const g=setup();
 const c=J(g,`N.ED5.c.find(c=>c.id==='ED5.3')`);
 assert.deepEqual(c.blu,{item:'flashlight'});assert.equal(c.req,undefined);assert.equal(c.s,undefined);
 assert.deepEqual(J(g,`N.AW2.c.find(c=>c.blu&&c.blu.item==='flashlight').blu`),c.blu,'和三樓同類選項同一種寫法');
 g.run(`G.lv='E';G.node='ED5';G.ev=null;G.players[0].items={}`);
 assert.equal(g.run(`choices().filter(visible).some(c=>c.id==='ED5.3')`),false,'沒有手電筒看不到');
 g.run(`G.players[0].items={flashlight:1}`);
 assert.equal(g.run(`choices().filter(visible).some(c=>c.id==='ED5.3')`),true,'有手電筒看得到');
});
