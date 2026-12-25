// 本次固定情境驗收：真實 DOM 按鈕、空地閱讀、背包撿取、三種尺寸與移動停頓。
// 僅隔離隨機意外／警戒，未宣稱實測 Firebase 或 Android。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..');
const OUT=path.join(ROOT,'test-results/exploration-reading');fs.mkdirSync(OUT,{recursive:true});
const {chromium}=require('playwright');
const BE=require(ROOT+'/tests/helpers/browser-errors.cjs');
const {prepare}=require(ROOT+'/tests/helpers/fixed-scenes.cjs');
const {inspectLayout}=require(ROOT+'/tests/helpers/ui-contract.cjs');
(async()=>{
 const b=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{} )});const report=[];
 try{for(const [width,height] of [[844,390],[393,690],[1280,720]]){
  const ctx=await b.newContext({viewport:{width,height},hasTouch:true,locale:'zh-TW',timezoneId:'Asia/Taipei',serviceWorkers:'block'});await prepare(ctx);
  process.env.QA_SERVE='route';await BE.serve(ctx,'http://qa.invalid',ROOT);
  const p=await ctx.newPage(),errors=BE.watch(p,'http://qa.invalid');await p.goto('http://qa.invalid/index.html');
  await p.evaluate(async()=>{
   BOOTED=true;UI.snd=0;UI.bgm=0;UI.spd=1;$('#gate').hidden=true;
   ROLE='solo';MYPID='p1';newRun([{kind:'custom',pid:'p1',name:'了白',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');
   G.sd=777;G.node='J1';G.lv='J';G.ev=null;LOG=[];hazard=async()=>false;alarmCheck=async()=>false;showGame();layout();
   XPL.J.plan=()=>['J1','J2','J2s','J4','J5'];/* 街區 PR 1（2026-12-25）：前街改成情境探索，把路線表固定成藥局的下一張是報攤（和原本一樣），要驗的閱讀停點、版面不變 */
   await run(()=>enterNode('J2'));
  });
  await p.locator('#choices [data-ch]').filter({hasText:'不要靠近'}).click();
  await p.waitForFunction(()=>G.phase==='gw'&&!G.busy&&!busy);
  assert.equal(await p.evaluate(()=>G.node),'J2');
  assert.match(await p.locator('#log').innerText(),/【街角藥局】/);
  assert.equal(await p.locator('#choices [data-gwgo]').count(),1);
  assert.equal(await p.locator('#choices [data-gwgo]').innerText(),'繼續行動');
  assert.equal(await p.locator('#choices [data-open="bag"]').count(),0);
  assert.equal(await p.locator('#choices button').count(),1);
  assert.ok(!(await p.locator('#log').innerText()).includes('準備好了，再按「繼續往前」。'));
  await p.evaluate(()=>renderLog());
  assert.ok(!(await p.locator('#log').innerText()).includes('準備好了，再按「繼續往前」。'));
  assert.ok(!(await p.locator('#choices').innerText()).includes('地上有：'));
  let layout=await p.evaluate(inspectLayout,['.topbar','#logp','#chp']);assert.deepEqual(layout.issues,[]);
  await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:path.join(OUT,`${width}x${height}-reading.png`)});
  await p.locator('.topbar [data-open="bag"]').click();await p.waitForFunction(()=>!$('#ov').hidden);
  assert.equal(await p.evaluate(()=>G.node),'J2');await p.locator('[data-close]').click();
  await p.evaluate(()=>{window.__readingTrace=[];const old=snd;snd=(k,...a)=>{if(k==='step')__readingTrace.push({k,t:performance.now()});return old(k,...a)};const hd0=sceneHeading;sceneHeading=nd=>{__readingTrace.push({k:'heading',t:performance.now()});hd0(nd)}});
  await p.locator('#choices [data-gwgo]').click();
  await p.waitForFunction(()=>G.node==='J2s'&&G.phase==='node'&&!G.busy&&!busy&&!$('#chp').classList.contains('typing'));
  const trace=await p.evaluate(()=>__readingTrace);assert.ok(trace.find(x=>x.k==='heading').t-trace.find(x=>x.k==='step').t>=900);
  assert.match(await p.locator('#log').innerText(),/【街角的報攤】/);
  layout=await p.evaluate(inspectLayout,['.topbar','#logp','#chp']);assert.deepEqual(layout.issues,[]);
  await p.screenshot({path:path.join(OUT,`${width}x${height}-arrival.png`)});
  assert.ok(!/undefined|NaN/.test(await p.locator('#stage').innerText()));
  await p.evaluate(async()=>{G.node='J2';G.ev=null;G.ground=[{k:'bandage',q:1}];await run(()=>groundWait('J2s',true))});
  assert.match(await p.locator('#chTitle').innerText(),/地上還有東西/);
  assert.equal(await p.locator('#choices [data-open="bag"]').count(),0);
  assert.equal(await p.locator('#choices [data-gwgo]').innerText(),'繼續行動');
  assert.match(await p.locator('#log').innerText(),/好了再按「繼續行動」/);
  assert.ok(await p.evaluate(()=>LOG.some(([h,c])=>c==='sys'&&h.includes('好了再按「繼續往前」'))),'內部紀錄保留');
  await p.evaluate(()=>renderLog());assert.match(await p.locator('#log').innerText(),/好了再按「繼續行動」/);
  assert.ok(!(await p.locator('#log').innerText()).includes('好了再按「繼續往前」'));
  await p.screenshot({path:path.join(OUT,`${width}x${height}-ground.png`)});
  await p.locator('.topbar [data-open="bag"]').click();
  const pick=p.locator('[data-pick]');assert.ok(await pick.count()>0);await pick.first().click();
  await p.waitForFunction(()=>G.ground.length===0&&!busy);await p.locator('[data-close]').click();
  assert.match(await p.locator('#chTitle').innerText(),/準備往前走/);
  await p.locator('#choices [data-gwgo]').click();await p.waitForFunction(()=>G.node==='J2s'&&G.phase==='node'&&!busy&&!G.busy&&!$('#chp').classList.contains('typing'));
  // 多人仍須全員確認：同一個確認畫面只顯示一個行動按鈕，頂列背包可使用。
  await p.evaluate(async()=>{ROLE='host';MYPID='p1';newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}},{kind:'custom',pid:'p2',name:'乙',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'mp');G.node='J2';G.lv='J';G.ev=null;LOG=[];showGame();await run(()=>groundWait('J2s',true));draw()});
  await p.waitForFunction(()=>G.phase==='gw'&&!busy&&!G.busy);
  assert.equal(await p.locator('#choices button').count(),1);
  assert.match(await p.locator('#choices [data-gwgo]').innerText(),/^繼續行動/);
  assert.equal(await p.locator('#choices [data-open="bag"]').count(),0);
  await p.screenshot({path:path.join(OUT,`${width}x${height}-multiplayer.png`)});
  await p.locator('#choices [data-gwgo]').click();await p.waitForFunction(()=>G.gw&&G.gw.ready.p1);
  assert.equal(await p.evaluate(()=>G.node),'J2');assert.equal(await p.locator('[data-gwgo]').isDisabled(),true);
  await p.evaluate(async()=>run(()=>groundGo(P('p2'))));await p.waitForFunction(()=>G.node==='J2s'&&G.phase==='node'&&!busy&&!G.busy);
  assert.equal(errors.required.length,0,JSON.stringify(errors.required));
  report.push({width,height,status:'通過',movementMs:trace.find(x=>x.k==='heading').t-trace.find(x=>x.k==='step').t,layout,errors});await ctx.close();
 }}finally{await b.close()}
 fs.writeFileSync(path.join(OUT,'browser-results.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report.map(x=>({width:x.width,height:x.height,status:x.status,movementMs:x.movementMs}))));
})().catch(e=>{console.error(e);process.exitCode=1});
