// 旅館文字改寫 PR 1：三樓（v0.85.0，主人 2026-12-09 定案；Claude 專案 zerocase/PROPOSAL_HOTEL_TEXT.md，倉庫 HANDOFF T-021）
// 檢查這次的具體決定：字數、感染者代名詞、檢定能力、萬用房卡只有一張、新選項、前後矛盾的修正。
const test=require('node:test'),assert=require('node:assert/strict');
const {load}=require('./helpers/game-vm.cjs');

function setup(){const g=load();g.run(`newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');G.lv='A';G.ev=null;LOG=[]`);return g}
const L=s=>s.replace(/\s/g,'').length;

// AT3 往頂樓的門：主人 2026-12-09 決定這次只改 AT3.1 的遞水方式，其他文字和頂樓那七個人在 PR 3 處理
const LATER=new Set(['AT3']);

test('三樓每張卡本文至少 100 字、每個結果至少 50 字（AT3 留到 PR 3）',()=>{
 const g=setup();
 const rows=JSON.parse(g.run(`(()=>{const out=[];const rms=[];for(const k of ['foe','empty','surv'])for(const v of [0,1])for(const h of [0,2])rms.push({k,v,n:'311',heard:h,lk:1});
  for(const id of Object.keys(N)){const n0=N[id];if(!n0||n0.L!=='A'||n0.xpm)continue;
   for(const rm of (/^AU/.test(id)?rms:[null])){if(rm)G.xp={rm};G.flags={};const n=N[id];
    out.push([id,'本文',n.t]);
    for(const c of n.c||[]){const R=(r,k)=>{if(!r)return;out.push([id+' '+c.id,k,r.t]);if(r.win)out.push([id+' '+c.id,k+'.win',r.win.t]);if(r.hz){R(r.hz.ok,k+'.hz.ok');R(r.hz.ng,k+'.hz.ng')}};
     R(c.ok,'ok');R(c.ng,'ng');(c.tb||[]).forEach((r,i)=>R(r,'tb'+i))}}}
  return JSON.stringify(out)})()`));
 const short=rows.filter(([id,k,t])=>typeof t==='string'&&!LATER.has(id.split(' ')[0])&&L(t)<(k==='本文'?100:50)).map(([id,k,t])=>`${id} ${k} ${L(t)} 字`);
 assert.deepEqual([...new Set(short)],[],'這些文字比主人定的字數短');
 assert.ok(rows.length>400,'有實際走過三樓的卡');
});

test('感染者寫「它」：三樓不再出現「牠」，用語修正都在',()=>{
 const fs=require('node:fs'),path=require('node:path');
 for(const f of ['story_hotel_3f.js','story_hotel_3f_deck.js','story_hotel_3f_scenes.js']){
  const s=fs.readFileSync(path.join(__dirname,'../src',f),'utf8');
  assert.equal((s.match(/牠/g)||[]).length,0,f+' 還有「牠」');
  assert.ok(!s.includes('主人大概有嚴重過敏'),'A4.2 的「主人」改成「這個人」');
  assert.ok(!/l:'[^']*對方/.test(s)&&!/t:'[^']*對方/.test(s),f+' 未知客房的住客要寫她／他，不寫「對方」');
 }
 const g=setup();
 assert.ok(g.run(`N.A6e.c.find(c=>c.id==='A6e.3').ok.t`).includes('腳尖抵著牆，腳跟朝外'),'L1：面壁站是腳尖抵牆');
 assert.ok(g.run(`END.END_main.t`).includes('就在你住的那一層'),'L8：門診包的房不在 301 隔壁');
 assert.ok(!g.run(`JSON.stringify(N.AW4)`).includes('日光燈'),'L5：停電中沒有日光燈');
 assert.ok(g.run(`N.AW1.c[0].tb[0].t`).includes('20:30')&&g.run(`N.AW1.c[0].tb[0].t`).includes('半小時之後'),'L10：送餐單 20:30');
 assert.ok(!g.run(`N.AE1.c[0].tb[1].t`).includes('門縫底下推進去'),'L4：一瓶水塞不進門縫');
 assert.ok(!g.run(`N.AT3.c.find(c=>c.id==='AT3.1').ok.t`).includes('門縫底下推'),'L4：AT3.1 也不從門縫底下推水');
 assert.ok(g.run(`N.A4b.t`).includes('穿睡衣的女人'),'L9：302 有 AO5 那個女人留下的痕跡');
 assert.ok(g.run(`N.AT2.t`).includes('隔壁那棟大樓')&&!g.run(`JSON.stringify(N.AT2)`).includes('五樓'),'旅館是三層樓加頂樓：西裝男從隔壁大樓跨過來');
 assert.ok(!g.run(`JSON.stringify(N.A6)+JSON.stringify(N.A6e)`).includes('綠色的'),'L7：東側樓梯的燈統一紅色');
 assert.ok(g.run(`XPL.A.segIn({seg:'e'},'@e')`).includes('紅色的逃生燈'),'L7：東段過場也是紅色');
});

test('檢定換成合理的能力、難度不變：A4c.0 力量、A3.2 感知',()=>{
 const g=setup();
 const a=JSON.parse(g.run(`JSON.stringify(N.A4c.c.find(c=>c.id==='A4c.0'))`)),b=JSON.parse(g.run(`JSON.stringify(N.A3.c.find(c=>c.id==='A3.2'))`));
 assert.equal(a.k,'STR');assert.equal(a.s,'力量檢定');assert.equal(a.d,11);
 assert.equal(b.k,'PER');assert.equal(b.d,12);
});

test('萬用房卡只有一張：已經拿到房卡，推車上的識別證套子是空的',()=>{
 const g=setup();
 const view=f=>{g.run(`G.flags=${JSON.stringify(f)};G.node='A3c';G.phase='node'`);return {ids:JSON.parse(g.run(`JSON.stringify(choices().filter(visible).map(c=>c.id))`)),t:g.run('N.A3c.t'),roster:g.run(`N.A3c.c.find(c=>c.id==='A3c.4').ok.t`)}};
 const before=view({}),after=view({mkey:1});
 assert.ok(before.ids.includes('A3c.0'),'還沒拿到房卡時可以拿');
 assert.ok(!after.ids.includes('A3c.0'),'已經有房卡就不出現「拿房卡」');
 assert.ok(!before.t.includes('塑膠套是空的')&&after.t.includes('塑膠套是空的'));
 assert.ok(before.roster.includes('房卡在')&&after.roster.includes('套子是空的'));
 // 反向：拿到房卡的效果照舊（推車還是會給 mkey，布巾室在有房卡時照舊不抽）
 assert.deepEqual(JSON.parse(g.run(`JSON.stringify(N.AE1.dcond)`)),{hide:'mkey'});
});

test('AD4、AD7 新選項：固定代號、標時間種類、照「每個選擇都有代價」',()=>{
 const g=setup();
 const c4=JSON.parse(g.run(`JSON.stringify(N.AD4.c.find(c=>c.id==='AD4.2'))`)),c7=JSON.parse(g.run(`JSON.stringify(N.AD7.c.find(c=>c.id==='AD7.2'))`));
 assert.equal(c4.t,'m','清推車要花時間');assert.deepEqual(c4.tb.map(r=>r.g),['mid','bad']);assert.equal(c4.tb[1].p.alarm,1);
 assert.equal(c7.t,'q');assert.equal(c7.k,'PER');assert.deepEqual(c7.tb.map(r=>r.g),['mid','bad']);
 assert.ok(c7.tb[0].p.fear>0,'通過也有代價');assert.ok(c7.tb[1].fight,'壞結果：真的有東西');
 // 新選項接在最後面，原本的選項順序不變
 assert.deepEqual(JSON.parse(g.run(`JSON.stringify(N.AD4.c.map(c=>c.id))`)),['AD4.0','AD4.1','AD4.2']);
 assert.deepEqual(JSON.parse(g.run(`JSON.stringify(N.AD7.c.map(c=>c.id))`)),['AD7.0','AD7.1','AD7.2']);
});
