// 真實DOM：查看窗外、工具、破窗成功／失敗與折返；不更新任何畫面基準。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {prepare,settled}=require('./helpers/fixed-scenes.cjs');
const BE=require('./helpers/browser-errors.cjs');
const ROOT=path.resolve(__dirname,'..'),OUT=path.join(ROOT,'docs/qa/window301');
(async()=>{fs.mkdirSync(OUT,{recursive:true});process.env.QA_SERVE='route';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const report=[];
try{for(const [width,height] of [[844,390],[393,690]]){
const ctx=await browser.newContext({viewport:{width,height},hasTouch:true,locale:'zh-TW',timezoneId:'Asia/Taipei',serviceWorkers:'block'});await prepare(ctx);await BE.serve(ctx,'http://qa.invalid',ROOT);
const p=await ctx.newPage();const errors=BE.watch(p,'http://qa.invalid');await p.goto('http://qa.invalid/index.html');await settled(p);await p.locator('#gateNo').click();await p.locator('[data-cat="story"]').waitFor({state:'visible',timeout:20000});await p.locator('#zc-asset-panel').waitFor({state:'hidden'});p.setDefaultTimeout(15000);
async function reset(){await p.evaluate(()=>{ROLE='solo';MYPID='p1';newRun([{kind:'custom',pid:'p1',name:'測試角色',st:{STR:2,AGI:1,CON:2,PER:1,INT:1,CHA:1},load:{}}],{diff:'normal'},'solo');G.sd=777;G.node='A1';G.lv='A';G.phase='node';G.busy=0;busy=false;G.op={n:0,ev:0,k:0,done:1};G.alarm=0;LOG=[];showGame();layout();draw()})}
async function choice(id){console.log(width,height,id);const i=await p.evaluate(id=>choices().findIndex(c=>c.id===id),id);assert(i>=0,id);await p.locator(`[data-ch="${i}"]`).click();await p.waitForFunction(()=>G.phase==='gw'||G.over||G.fight||(!busy&&!G.busy&&G.phase==='node'));}
async function onward(){if(await p.evaluate(()=>G.phase==='gw')){await p.locator('[data-gwgo]').click();await p.waitForFunction(()=>G.phase==='node'&&!G.busy&&!busy)}}
async function shot(name){await settled(p);const filename=`${width}x${height}-${name}.png`;await p.screenshot({path:path.join(OUT,filename)});return filename}
await reset();await choice('A1.0');await onward();assert.equal(await p.evaluate(()=>G.node),'A1w');assert.equal(await p.evaluate(()=>G.flags.sawfireescape),1);
const smash=p.locator('.ch.red');assert.equal(await smash.count(),1);assert.match(await smash.locator('.cl').evaluate(el=>getComputedStyle(el).color),/200, 106, 99/);
const noTools=await shot('window');
for(const [die,damage,name] of [[20,5,'success'],[1,7,'failure']]){
 await reset();await choice('A1.0');await onward();await p.evaluate(d=>{r2=()=>({a:d,s:d})},die);const hp=await p.evaluate(()=>G.players[0].hp);await choice('A1w.3');assert.equal(await p.evaluate(()=>G.players[0].hp),hp-damage);assert.equal(await p.evaluate(()=>G.alarm),3);assert.equal(await p.evaluate(()=>G.players[0].bleed),0);const resultShot=await shot(name);await onward();assert.equal(await p.evaluate(()=>G.node),'D1');report.push({width,height,case:name,result:'通過',damage,alarm:3,screenshot:resultShot});
}
await reset();await choice('A1.0');await onward();await p.evaluate(()=>{G.players[0].gear.push(newGear('crowbar'));draw()});const toolShot=await shot('tool');const hp=await p.evaluate(()=>G.players[0].hp);await choice('A1w.2');await onward();assert.equal(await p.evaluate(()=>G.node),'D1');assert.equal(await p.evaluate(()=>G.players[0].hp),hp);assert.equal(await p.evaluate(()=>G.alarm),0);
await reset();await choice('A1.0');await onward();await choice('A1w.0');await onward();await choice('A1d.0');await onward();await choice('A1r.0');await onward();
assert.equal(await p.evaluate(()=>G.node),'A3');
// A3 是固定戰鬥，折返只在其後的西段出現；此專項直接進下一張既有場景，不測戰鬥。
await p.evaluate(async()=>{await enterNode('A4');draw()});assert.equal(await p.locator('.ch.red').count(),1);await p.locator('.ch.red').scrollIntoViewIfNeeded();const backShot=await shot('return');
assert.equal(errors.required.length,0,JSON.stringify(errors.required));report.push({width,height,case:'發現、工具、折返',result:'通過',screenshots:[noTools,toolShot,backShot],requiredErrors:errors.required});await ctx.close();
}}finally{await browser.close()}
fs.writeFileSync(OUT+'/report.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
})().catch(e=>{console.error(e);process.exitCode=1});
